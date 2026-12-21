import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-loadout-network-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/LoadoutNetworkBackend.ts'),
        path.join(projectRoot, 'assets/scripts/controllers/LoadoutHangarController.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { LoadoutCatalogManager } = require(
        path.join(output, 'managers/LoadoutCatalogManager.js'),
    );
    const { LoadoutNetworkBackend } = require(
        path.join(output, 'managers/LoadoutNetworkBackend.js'),
    );
    const { NetworkManager } = require(
        path.join(output, 'managers/NetworkManager.js'),
    );

    const catalog = new LoadoutCatalogManager();
    catalog.load(JSON.parse(readFileSync(
        path.join(projectRoot, 'assets/config/loadout.p0.json'),
        'utf8',
    )));
    const storageMap = new Map();
    const storage = {
        getItem: (key) => storageMap.get(key) ?? null,
        setItem: (key, value) => storageMap.set(key, value),
    };
    const requests = [];
    const baseState = {
        id: 9,
        nickname: '网络测试机师',
        configVersion: 'p0.3',
        wallet: { metal: 600, crystal: 20, version: 0 },
        calibrationChips: 30,
        chipInventory: {
            'chip-armor-hp-common': 2,
            'chip-weapon-rate-common': 2,
        },
        unlockedItemIds: [
            'armor-track-test',
            'weapon-cannon-test',
        ],
        equipmentLockReasons: {
            'armor-track-bulwark': '通关 1-3 物资回收解锁',
        },
        blueprint: {
            id: 71,
            name: '服务端两槽位主机甲',
            configVersion: 'p0.3',
            version: 3,
            selection: {
                armorId: 'armor-track-test',
                weaponId: 'weapon-cannon-test',
            },
            growth: {
                slotLevels: { armor: 3, weapon: 1 },
                itemSockets: {
                    'armor-track-test': ['chip-armor-hp-common', null],
                },
            },
            stats: {
                armor: {},
                weapon: {},
                milestones: {},
            },
            updatedAt: '2026-12-18T00:00:00Z',
        },
    };

    const fetchImpl = async (url, init) => {
        const pathname = new URL(url).pathname;
        const headers = new Headers(init.headers);
        const body = init.body ? JSON.parse(init.body) : null;
        requests.push({
            pathname,
            method: init.method,
            headers,
            body,
        });
        if (pathname.endsWith('/auth/dev')) {
            return json({
                data: {
                    accessToken: 'token-loadout',
                    expiresIn: 7200,
                    player: { id: 9, nickname: '网络测试机师' },
                },
                requestId: 'login',
            });
        }
        if (pathname.endsWith('/loadout/state')) {
            return json({ data: baseState, requestId: 'state' });
        }
        if (pathname.endsWith('/loadout/blueprints/71')) {
            assert.equal(headers.get('If-Match'), '3');
            assert.equal(body.configVersion, 'p0.3');
            assert.equal(body.selection.armorId, 'armor-track-test');
            assert.equal(body.selection.weaponId, 'weapon-cannon-test');
            return json({
                data: {
                    ...baseState,
                    blueprint: {
                        ...baseState.blueprint,
                        version: 4,
                    },
                    message: '两槽位蓝图层已保存',
                },
                requestId: 'save',
            });
        }
        if (pathname.endsWith('/loadout/slots/weapon/upgrade')) {
            return json({
                data: {
                    ...baseState,
                    wallet: { metal: 540, crystal: 20, version: 1 },
                    calibrationChips: 29,
                    blueprint: {
                        ...baseState.blueprint,
                        growth: {
                            ...baseState.blueprint.growth,
                            slotLevels: { armor: 3, weapon: 2 },
                        },
                    },
                    message: '武器共享强化至 Lv.2',
                },
                requestId: 'upgrade',
            });
        }
        if (pathname.endsWith(
            '/loadout/items/armor-track-test/sockets/0',
        )) {
            if (init.method === 'DELETE') {
                return json({
                    data: {
                        ...baseState,
                        chipInventory: {
                            ...baseState.chipInventory,
                            'chip-armor-hp-common': 3,
                        },
                        blueprint: {
                            ...baseState.blueprint,
                            growth: {
                                ...baseState.blueprint.growth,
                                itemSockets: {},
                            },
                        },
                    },
                    requestId: 'remove-chip',
                });
            }
            assert.equal(body.chipId, 'chip-armor-energy-common');
            return json({
                data: {
                    ...baseState,
                    chipInventory: {
                        ...baseState.chipInventory,
                        'chip-armor-energy-common': 1,
                        'chip-armor-hp-common': 3,
                    },
                    blueprint: {
                        ...baseState.blueprint,
                        growth: {
                            ...baseState.blueprint.growth,
                            itemSockets: {
                                'armor-track-test': [
                                    'chip-armor-energy-common',
                                    null,
                                ],
                            },
                        },
                    },
                },
                requestId: 'equip-chip',
            });
        }
        throw new Error(`未模拟两槽位接口：${init.method} ${pathname}`);
    };

    const network = new NetworkManager(storage, {
        baseUrl: 'http://127.0.0.1:8080/api/v1',
        fetchImpl,
    });
    const backend = new LoadoutNetworkBackend(network, catalog);
    const loaded = await backend.load();
    assert.equal(loaded.profile.blueprint.id, 71);
    assert.equal(loaded.profile.blueprint.version, 3);
    assert.equal(loaded.profile.slotLevels.armor, 3);
    assert.equal(
        loaded.profile.itemSockets['armor-track-test'][0],
        'chip-armor-hp-common',
    );
    assert.equal(loaded.profile.wallet.metal, 600);
    assert.equal(loaded.profile.calibrationChips, 30);
    assert.deepEqual(loaded.profile.unlockedItemIds, [
        'armor-track-test',
        'weapon-cannon-test',
    ]);
    assert.equal(
        loaded.profile.equipmentLockReasons['armor-track-bulwark'],
        '通关 1-3 物资回收解锁',
    );

    const saved = await backend.saveSelection(
        'armor',
        'armor-track-test',
        loaded.profile,
    );
    assert.equal(saved.profile.blueprint.version, 4);
    assert.match(saved.message, /保存/);

    const upgraded = await backend.upgrade('weapon');
    assert.equal(upgraded.profile.slotLevels.weapon, 2);
    assert.equal(upgraded.profile.wallet.metal, 540);
    assert.equal(upgraded.profile.calibrationChips, 29);

    const equipped = await backend.equipChip(
        'armor-track-test',
        0,
        'chip-armor-energy-common',
    );
    assert.equal(
        equipped.profile.itemSockets['armor-track-test'][0],
        'chip-armor-energy-common',
    );
    assert.equal(equipped.profile.chipInventory['chip-armor-hp-common'], 3);

    const removed = await backend.removeChip('armor-track-test', 0);
    assert.equal(removed.profile.itemSockets['armor-track-test'], undefined);
    assert.equal(removed.profile.chipInventory['chip-armor-hp-common'], 3);

    assert.ok(requests.some((request) => (
        request.method === 'PUT'
        && request.pathname === '/api/v1/loadout/blueprints/71'
    )));
    assert.ok(requests.some((request) => (
        request.method === 'POST'
        && request.pathname === '/api/v1/loadout/slots/weapon/upgrade'
    )));
    assert.ok(requests.some((request) => (
        request.method === 'DELETE'
        && request.pathname
            === '/api/v1/loadout/items/armor-track-test/sockets/0'
    )));
    console.log('两槽位服务端状态映射、保存、强化与芯片网络链路校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}

function json(body, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}
