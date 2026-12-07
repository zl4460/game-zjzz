import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-p1-client-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/NetworkManager.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { NetworkManager } = require(
        path.join(output, 'managers/NetworkManager.js'),
    );
    const storageMap = new Map();
    const storage = {
        getItem: (key) => storageMap.get(key) ?? null,
        setItem: (key, value) => storageMap.set(key, value),
    };
    const requests = [];
    const fetchImpl = async (url, init) => {
        const parsed = new URL(url);
        const body = init.body ? JSON.parse(init.body) : null;
        requests.push({ path: parsed.pathname, method: init.method, body });
        if (parsed.pathname.endsWith('/auth/dev')) {
            return json({
                data: {
                    accessToken: 'test-token',
                    expiresIn: 7200,
                    player: { id: 1, nickname: 'P1机师' },
                },
                requestId: 'login',
            });
        }
        if (parsed.pathname.endsWith('/player/state')) {
            return json({
                data: {
                    id: 1,
                    nickname: 'P1机师',
                    configVersion: 'p0.1',
                    wallet: { metal: 30, crystal: 1, version: 1 },
                    inventory: {},
                    blueprint: null,
                    progress: {
                        level: 1,
                        xp: 15,
                        xpToNext: 180,
                        hullCondition: 82,
                        mainProgress: 3,
                        arenaRating: 990,
                        supplyReadyAt: new Date(0).toISOString(),
                        stages: {},
                    },
                },
                requestId: 'state',
            });
        }
        if (parsed.pathname.endsWith('/progress/supply')) {
            return json({
                data: {
                    wallet: { metal: 55, crystal: 1, version: 2 },
                    progress: {
                        level: 1,
                        xp: 15,
                        xpToNext: 180,
                        hullCondition: 82,
                        mainProgress: 3,
                        arenaRating: 990,
                        supplyReadyAt: new Date(Date.now() + 180_000).toISOString(),
                        stages: {},
                    },
                    message: '补给已入库',
                },
                requestId: 'supply',
            });
        }
        if (parsed.pathname.endsWith('/arena/opponents')) {
            return json({
                data: {
                    arenaRating: 990,
                    opponents: [{
                        id: 'sentinel',
                        nickname: '边境哨兵',
                        rating: 965,
                        power: 383,
                        stageId: 'p1-arena-sentinel',
                        rewardMetal: 45,
                        rewardCrystal: 2,
                    }],
                },
                requestId: 'arena',
            });
        }
        throw new Error(`未模拟接口：${parsed.pathname}`);
    };

    const network = new NetworkManager(storage, {
        baseUrl: 'http://test.local/api/v1',
        fetchImpl,
    });
    const state = await network.loadPlayerState();
    assert.equal(state.progress.level, 1);
    assert.equal(state.progress.hullCondition, 82);

    const supply = await network.claimSupply();
    assert.equal(supply.wallet.metal, 55);
    assert.equal(supply.message, '补给已入库');

    const arena = await network.loadArenaOpponents();
    assert.equal(arena.arenaRating, 990);
    assert.equal(arena.opponents[0].stageId, 'p1-arena-sentinel');
    assert.equal(
        requests.filter((request) => request.path.endsWith('/auth/dev')).length,
        1,
        '同一会话只应登录一次',
    );
    console.log('P1 玩家状态、补给和异步竞技客户端契约校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}

function json(body) {
    return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
    });
}
