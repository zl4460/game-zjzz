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
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-part-growth-network-'));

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
    const { NetworkManager } = require(path.join(output, 'managers/NetworkManager.js'));

    const storageMap = new Map();
    const storage = {
        getItem: (key) => storageMap.get(key) ?? null,
        setItem: (key, value) => storageMap.set(key, value),
    };
    const requests = [];
    const fetchImpl = async (url, init) => {
        const pathname = new URL(url).pathname;
        const body = init.body ? JSON.parse(init.body) : null;
        requests.push({ pathname, method: init.method, body });
        if (pathname.endsWith('/auth/dev')) {
            return json({
                data: {
                    accessToken: 'growth-token',
                    expiresIn: 7200,
                    player: { id: 1, nickname: '成长机师' },
                },
                requestId: 'login',
            });
        }
        if (pathname.endsWith('/parts/core-r2/upgrade')) {
            return json({
                data: {
                    wallet: { metal: 960, crystal: 100, version: 1 },
                    itemInventory: { calibration_chip: 11 },
                    partLevels: { 'core-r2': 2 },
                    partSockets: {},
                    message: 'R2 高功率反应堆强化至 Lv.2',
                },
                requestId: 'upgrade',
            });
        }
        if (pathname.endsWith('/parts/core-r2/sockets/0') && init.method === 'PUT') {
            return json({
                data: {
                    wallet: { metal: 960, crystal: 100, version: 1 },
                    itemInventory: { 'chip-energy-common': 1 },
                    partLevels: { 'core-r2': 3 },
                    partSockets: { 'core-r2': { 0: body.chipId } },
                    message: '已嵌入 能源芯片·普通',
                },
                requestId: 'socket-put',
            });
        }
        if (pathname.endsWith('/parts/core-r2/sockets/0') && init.method === 'DELETE') {
            return json({
                data: {
                    wallet: { metal: 960, crystal: 100, version: 1 },
                    itemInventory: { 'chip-energy-common': 2 },
                    partLevels: { 'core-r2': 3 },
                    partSockets: {},
                    message: '已卸下 能源芯片·普通',
                },
                requestId: 'socket-delete',
            });
        }
        throw new Error(`未模拟接口：${init.method} ${pathname}`);
    };

    const network = new NetworkManager(storage, {
        baseUrl: 'http://test.local/api/v1',
        fetchImpl,
    });
    const upgraded = await network.upgradePart('core-r2');
    assert.equal(upgraded.partLevels['core-r2'], 2);
    assert.equal(upgraded.itemInventory.calibration_chip, 11);

    const equipped = await network.equipChip(
        'core-r2',
        0,
        'chip-energy-common',
    );
    assert.equal(equipped.partSockets['core-r2']['0'], 'chip-energy-common');
    assert.equal(equipped.itemInventory['chip-energy-common'], 1);

    const removed = await network.removeChip('core-r2', 0);
    assert.equal(removed.partSockets['core-r2'], undefined);
    assert.equal(removed.itemInventory['chip-energy-common'], 2);
    assert.ok(requests.some((request) => (
        request.pathname.endsWith('/sockets/0')
        && request.method === 'PUT'
        && request.body.chipId === 'chip-energy-common'
    )));
    assert.ok(requests.some((request) => (
        request.pathname.endsWith('/sockets/0') && request.method === 'DELETE'
    )));

    console.log('部件强化与芯片槽客户端网络契约校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}

function json(body) {
    return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
    });
}
