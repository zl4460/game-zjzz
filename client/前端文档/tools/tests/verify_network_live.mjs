import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const baseUrl = process.env.ZJZZ_LIVE_SERVER;
if (!baseUrl) {
    console.error('请设置 ZJZZ_LIVE_SERVER，例如 http://127.0.0.1:8080/api/v1');
    process.exit(2);
}

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-live-network-'));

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
    const { BattleResultModel } = require(path.join(output, 'models/BattleResultModel.js'));

    const storageMap = new Map();
    const storage = {
        getItem: (key) => storageMap.get(key) ?? null,
        setItem: (key, value) => storageMap.set(key, value),
    };
    const network = new NetworkManager(storage, {
        baseUrl,
        playerKey: `live-${Date.now()}`,
        nickname: 'Cocos联调机师',
    });
    const state = await network.loadPlayerState();
    assert.equal(state.configVersion, 'p0.1');
    assert.ok(state.blueprint?.id, '开发账号必须获得默认蓝图');

    const saved = await network.saveBlueprint(
        stateToBlueprint(state),
        state.configVersion,
    );
    assert.equal(saved.version, 1);

    const sync = new BattleSyncManager(
        network,
        new BattleSessionStore(storage),
    );
    const context = {
        stageId: 'p0-01-highway-checkpoint',
        blueprintId: saved.id,
        configVersion: state.configVersion,
    };
    await sync.beginOrResume(context);
    await sync.beginOrResume(context);

    const result = new BattleResultModel(
        'PLAYER',
        '真实 HTTP 联调胜利',
        71,
        15,
        9,
    );
    const first = await sync.settle(result, 3, true);
    const second = await sync.settle(result, 3, true);
    assert.deepEqual(first, second);

    const after = await network.loadPlayerState();
    assert.equal(after.wallet.metal, 100);
    assert.equal(after.wallet.crystal, 10);
    console.log(
        `真实服务端联调通过：player=${after.id} blueprint=v${saved.version} `
        + `battle=${first.battleId} metal=${after.wallet.metal}`,
    );
} finally {
    rmSync(output, { recursive: true, force: true });
}

function stateToBlueprint(state) {
    return {
        id: state.blueprint.id,
        name: 'Cocos联调蓝图',
        selection: state.blueprint.selection,
        version: state.blueprint.version,
        authoritativeStats: state.blueprint.stats,
    };
}
