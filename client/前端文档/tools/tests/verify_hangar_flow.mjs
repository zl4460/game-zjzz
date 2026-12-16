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
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-hangar-test-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/controllers/HangarController.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { HangarController } = require(path.join(output, 'controllers/HangarController.js'));
    const { CatalogManager } = require(path.join(output, 'managers/CatalogManager.js'));
    const { AssemblyManager } = require(path.join(output, 'managers/AssemblyManager.js'));
    const { PlayerManager } = require(path.join(output, 'managers/PlayerManager.js'));
    const { PlayerModel } = require(path.join(output, 'models/PlayerModel.js'));
    const { MechBlueprintModel } = require(path.join(output, 'models/BlueprintModel.js'));
    const { BlueprintStore } = require(path.join(output, 'managers/BlueprintStore.js'));

    const catalog = new CatalogManager();
    catalog.load(JSON.parse(readFileSync(
        path.join(projectRoot, 'assets/config/parts.p0.json'),
        'utf8',
    )));
    const player = new PlayerModel(1, '测试机师');
    const inventory = {};
    for (const part of catalog.all) {
        inventory[part.id] = 1;
    }
    player.replaceInventory(inventory);
    player.replaceItemInventory({
        'chip-energy-common': 1,
        'chip-firepower-common': 1,
    });
    const players = new PlayerManager();
    players.replace(player);

    const data = new Map();
    const storage = {
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
    };
    const renders = [];
    const statuses = [];
    const view = {
        render: (model) => renders.push(model),
        showValidation: (errors) => renders[renders.length - 1].errors = [...errors],
        showSaveStatus: (message) => statuses.push(message),
    };
    const initial = new MechBlueprintModel('测试蓝图', {
        core: 'core-r2',
        upper: 'upper-heavy',
        lower: 'lower-track',
        primaryWeapon: 'weapon-cannon',
        secondaryWeapon: 'weapon-missile',
        aux: 'aux-repair',
    }, 42, 3);
    const store = new BlueprintStore(storage);
    const controller = new HangarController(
        catalog,
        new AssemblyManager(catalog),
        players,
        view,
        initial,
        store,
    );
    controller.initialize();
    assert.equal(renders.at(-1).stats.hp, 433);
    assert.equal(renders.at(-1).selectedPartMeta, '改良 · II 等阶');
    assert.equal(
        renders.at(-1).candidates.find((candidate) => candidate.selected)
            ?.qualityLabel,
        '改良',
    );
    assert.equal(renders.at(-1).candidates.length, 4);
    assert.equal(renders.at(-1).slotSummaries.length, 6);
    assert.equal(renders.at(-1).slotLevel, 1);
    assert.equal(renders.at(-1).sockets.length, 2);
    assert.equal(renders.at(-1).sockets[0].unlocked, false);
    assert.equal(renders.at(-1).upgradeCost.metal, 40);
    assert.equal(renders.at(-1).upgradeAffordable, false);
    assert.match(renders.at(-1).upgradeReason, /材料不足/);
    assert.equal(renders.at(-1).chipOptions.length, 1);
    assert.equal(
        renders.at(-1).candidates.find((candidate) => candidate.selected)?.id,
        'core-r2',
    );
    assert.equal(renders.at(-1).comparison, null);
    assert.equal(controller.save(), true);
    assert.ok(storage.getItem('zjzz.blueprint.v1'));

    controller.selectSlot('lower');
    controller.cyclePart(1);
    assert.equal(controller.currentBlueprint.selection.lower, 'lower-hover');
    assert.ok(renders.at(-1).errors.some((error) => error.includes('超载')));
    assert.equal(
        renders.at(-1).candidates.find((candidate) => candidate.selected)?.id,
        'lower-hover',
    );
    assert.ok(renders.at(-1).comparison.positive.length > 0);
    assert.ok(renders.at(-1).comparison.negative.length > 0);
    assert.equal(controller.save(), false);
    controller.cyclePart(1);
    assert.equal(controller.currentBlueprint.selection.lower, 'lower-wheel');
    controller.selectCandidate('lower-track');
    assert.equal(controller.currentBlueprint.selection.lower, 'lower-track');
    assert.equal(controller.save(), true);

    const restored = store.load();
    assert.equal(restored.id, 42);
    assert.equal(restored.version, 3);
    assert.equal(restored.selection.lower, 'lower-track');
    assert.equal(restored.selection.primaryWeapon, 'weapon-cannon');
    assert.ok(statuses.includes('蓝图已保存到本地'));

    controller.selectSlot('core');
    controller.selectCandidate('core-r1');
    assert.equal(controller.currentBlueprint.selection.core, 'core-r1');
    assert.equal(controller.isValid(), true);
    controller.selectCandidate('core-r2');
    assert.equal(controller.currentBlueprint.selection.core, 'core-r2');
    assert.equal(controller.isValid(), true);

    player.setSlotLevel('core', 3);
    controller.currentBlueprint.authoritativeStats = {
        hp: 1,
        armor: 1,
        mass: 1,
        speed: 1,
        firepower: 1,
        energyCapacity: 1,
        energyRegen: 1,
        energyDemand: 1,
    };
    controller.refreshView();
    assert.equal(controller.currentBlueprint.authoritativeStats, null);
    assert.equal(renders.at(-1).stats.energyCapacity, 82);
    assert.equal(renders.at(-1).sockets[0].unlocked, true);
    assert.equal(renders.at(-1).chipOptions.length, 1);

    player.setSlotLevel('upper', 3);
    controller.selectSlot('upper');
    assert.equal(
        renders.at(-1).slotSummaries.find((summary) => summary.slot === 'upper')
            ?.level,
        3,
        '同槽位全部上身部件应共享强化等级',
    );
    assert.equal(renders.at(-1).sockets[0].unlocked, true);
    controller.selectSlot('core');

    controller.selectSlot('primaryWeapon');
    assert.equal(renders.at(-1).candidates.length, 6);

    const categoryCounts = {
        CORE: 0,
        UPPER: 0,
        LOWER: 0,
        PRIMARY: 0,
        SECONDARY: 0,
        AUX: 0,
    };
    for (const part of catalog.all) {
        if (part.category === 'WEAPON') {
            categoryCounts[part.weaponType]++;
        } else {
            categoryCounts[part.category]++;
        }
    }
    for (const count of Object.values(categoryCounts)) {
        assert.ok(count >= 3, '每个机库槽位至少需要 3 个部件');
    }

    const candidatesBySlot = {
        core: catalog.byCategory('CORE'),
        upper: catalog.byCategory('UPPER'),
        lower: catalog.byCategory('LOWER'),
        primaryWeapon: catalog.byCategory('WEAPON')
            .filter((part) => part.weaponType === 'PRIMARY'),
        secondaryWeapon: catalog.byCategory('WEAPON')
            .filter((part) => part.weaponType === 'SECONDARY'),
        aux: catalog.byCategory('AUX'),
    };
    const assembly = new AssemblyManager(catalog);
    const usablePartIds = new Set();
    for (const core of candidatesBySlot.core) {
        for (const upper of candidatesBySlot.upper) {
            for (const lower of candidatesBySlot.lower) {
                for (const primary of candidatesBySlot.primaryWeapon) {
                    for (const secondary of candidatesBySlot.secondaryWeapon) {
                        for (const aux of candidatesBySlot.aux) {
                            const blueprint = new MechBlueprintModel('全目录可用性', {
                                core: core.id,
                                upper: upper.id,
                                lower: lower.id,
                                primaryWeapon: primary.id,
                                secondaryWeapon: secondary.id,
                                aux: aux.id,
                            });
                            if (!assembly.validate(blueprint).valid) {
                                continue;
                            }
                            for (const partId of blueprint.selectedPartIds) {
                                usablePartIds.add(partId);
                            }
                        }
                    }
                }
            }
        }
    }
    assert.deepEqual(
        [...usablePartIds].sort(),
        catalog.all.map((part) => part.id).sort(),
        '26 个部件中的每一个都必须能出现在至少一套合法蓝图里',
    );
    console.log('机库槽位切换、属性刷新、非法拦截和本地蓝图保存校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
