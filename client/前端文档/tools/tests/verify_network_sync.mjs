import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-network-test-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/NetworkManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/BattleSyncManager.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { NetworkManager } = require(path.join(output, 'managers/NetworkManager.js'));
    const { BattleSyncManager } = require(path.join(output, 'managers/BattleSyncManager.js'));
    const { BattleSessionStore } = require(path.join(output, 'managers/BattleSessionStore.js'));
    const { MechBlueprintModel } = require(path.join(output, 'models/BlueprintModel.js'));
    const { BattleResultModel } = require(path.join(output, 'models/BattleResultModel.js'));

    const storageMap = new Map();
    const storage = {
        getItem: (key) => storageMap.get(key) ?? null,
        setItem: (key, value) => storageMap.set(key, value),
    };
    const requests = [];
    let loginCount = 0;
    let stateCount = 0;
    let settleCount = 0;
    const stats = {
        hp: 369,
        armor: 90,
        mass: 40,
        speed: 100,
        firepower: 60,
        energyCapacity: 100,
        energyDemand: 55,
    };

    const fetchImpl = async (url, init) => {
        const pathname = new URL(url).pathname;
        const headers = new Headers(init.headers);
        requests.push({
            pathname,
            method: init.method,
            headers,
            body: init.body ? JSON.parse(init.body) : null,
        });
        if (pathname.endsWith('/auth/dev')) {
            loginCount += 1;
            return json({
                data: {
                    accessToken: `token-${loginCount}`,
                    expiresIn: 7200,
                    player: { id: 7, nickname: '测试机师' },
                },
                requestId: `login-${loginCount}`,
            });
        }
        if (pathname === '/api/v1/catalog/battle-rewards') {
            return json({
                data: {
                    version: 'p0.4',
                    rules: [
                        {
                            prefix: '',
                            victory: {
                                metal: 100,
                                crystal: 10,
                                calibrationChips: 1,
                            },
                            defeat: {
                                metal: 30,
                                crystal: 0,
                                calibrationChips: 0,
                            },
                        },
                    ],
                },
                requestId: 'rewards',
            });
        }
        if (pathname.endsWith('/player/state')) {
            stateCount += 1;
            if (stateCount === 1) {
                return json({
                    code: 'AUTH_TOKEN_EXPIRED',
                    message: '访问令牌已过期',
                    requestId: 'expired',
                }, 401);
            }
            assert.equal(headers.get('Authorization'), 'Bearer token-2');
            return json({
                data: {
                    id: 7,
                    nickname: '测试机师',
                    configVersion: 'p0.1',
                    wallet: { metal: 0, crystal: 0, version: 0 },
                    inventory: { 'core-r2': 1 },
                    blueprint: {
                        id: 42,
                        name: '服务端蓝图',
                        configVersion: 'p0.1',
                        version: 3,
                        selection: {
                            core: 'core-r2',
                            upper: 'upper-heavy',
                            lower: 'lower-track',
                            primaryWeapon: 'weapon-cannon',
                            secondaryWeapon: 'weapon-missile',
                            aux: 'aux-repair',
                        },
                        stats,
                        updatedAt: '2026-12-08T00:00:00Z',
                    },
                },
                requestId: 'state',
            });
        }
        if (pathname.endsWith('/blueprints/42')) {
            assert.equal(headers.get('If-Match'), '3');
            return json({
                data: {
                    id: 42,
                    name: init.body ? JSON.parse(init.body).name : '蓝图',
                    configVersion: 'p0.1',
                    version: 4,
                    selection: JSON.parse(init.body).selection,
                    stats,
                },
                requestId: 'blueprint',
            });
        }
        if (pathname === '/api/v1/loadout/battles') {
            return json({
                data: {
                    battleId: 'battle-1',
                    seed: 9,
                    configVersion: 'p0.1',
                    rulesVersion: 'p0-rules-2',
                    expiresAt: new Date(Date.now() + 60_000).toISOString(),
                },
                requestId: 'battle',
            });
        }
        if (pathname.endsWith('/battles/battle-1/settle')) {
            settleCount += 1;
            return json({
                data: {
                    battleId: 'battle-1',
                    result: 'VICTORY',
                    rewards: {
                        metal: 100,
                        crystal: 10,
                        calibrationChips: 1,
                    },
                    settledAt: '2026-12-08T00:01:00Z',
                },
                requestId: 'settle',
            });
        }
        throw new Error(`未模拟接口：${pathname}`);
    };

    const network = new NetworkManager(storage, {
        baseUrl: 'http://127.0.0.1:8080/api/v1',
        fetchImpl,
    });
    const rewardCatalog = await network.loadBattleRewardCatalog();
    assert.equal(rewardCatalog.version, 'p0.4');
    assert.equal(rewardCatalog.rules[0].victory.calibrationChips, 1);
    assert.equal(
        requests.at(-1).headers.get('Authorization'),
        null,
        '公开奖励目录不应要求先登录',
    );
    const state = await network.loadPlayerState();
    assert.equal(loginCount, 2, '401 后必须重新登录一次');
    assert.equal(state.blueprint.id, 42);

    const blueprint = new MechBlueprintModel(
        '本地草稿',
        { ...state.blueprint.selection },
        42,
        3,
    );
    const saved = await network.saveBlueprint(blueprint, 'p0.1');
    assert.equal(saved.version, 4);

    const sync = new BattleSyncManager(
        network,
        new BattleSessionStore(storage),
    );
    const context = {
        stageId: 'p0-01-highway-checkpoint',
        blueprintId: 42,
        configVersion: 'p0.1',
        loadoutSignature: 'armor-1-weapon-1-empty',
    };
    await sync.beginOrResume(context);
    await sync.beginOrResume(context);
    const battleStarts = requests.filter((request) => (
        request.pathname === '/api/v1/loadout/battles'
        && request.method === 'POST'
    ));
    assert.equal(
        battleStarts.length,
        1,
        '同一蓝图和关卡必须复用两槽位服务端战斗会话',
    );
    await sync.beginOrResume({
        ...context,
        loadoutSignature: 'armor-2-weapon-1-empty',
    });
    assert.equal(
        requests.filter((request) => (
            request.pathname === '/api/v1/loadout/battles'
            && request.method === 'POST'
        )).length,
        2,
        '共享强化或芯片变化后不能复用旧战斗快照',
    );

    const result = new BattleResultModel(
        'PLAYER',
        '测试胜利',
        70,
        15,
        9,
    );
    const first = await sync.settle(result, 3, true);
    const second = await sync.settle(result, 3, true);
    assert.equal(settleCount, 1, '本地缓存必须阻止重复结算请求');
    assert.deepEqual(first, second);
    assert.equal(first.rewards.metal, 100);
    assert.equal(first.rewards.calibrationChips, 1);

    const settleRequest = requests.find((request) => (
        request.pathname.endsWith('/battles/battle-1/settle')
    ));
    assert.equal(settleRequest.body.result, 'VICTORY');
    assert.equal(settleRequest.body.durationMs, 70_000);
    assert.equal(settleRequest.body.waveReached, 3);
    assert.equal(settleRequest.body.bossDefeated, true);
    assert.match(settleRequest.body.clientDigest, /^sha256:[0-9a-f]{16}$/);

    console.log('网络登录、401 重认证、两槽位开战复用和幂等结算校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}

function json(body, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}
