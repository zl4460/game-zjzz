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
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-loadout-hangar-'));

class MemoryStorage {
    values = new Map();
    getItem(key) {
        return this.values.get(key) ?? null;
    }
    setItem(key, value) {
        this.values.set(key, value);
    }
}

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/controllers/LoadoutHangarController.ts'),
        path.join(projectRoot, 'assets/scripts/managers/LoadoutStore.ts'),
        path.join(projectRoot, 'assets/scripts/managers/LoadoutCatalogManager.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { LoadoutHangarController } = require(
        path.join(output, 'controllers/LoadoutHangarController.js'),
    );
    const { LoadoutStore } = require(
        path.join(output, 'managers/LoadoutStore.js'),
    );
    const { LoadoutCatalogManager } = require(
        path.join(output, 'managers/LoadoutCatalogManager.js'),
    );
    const { getLoadoutChipDefinition } = require(
        path.join(output, 'managers/LoadoutRules.js'),
    );
    const { cloneLoadoutProfile } = require(
        path.join(output, 'models/LoadoutProfileModel.js'),
    );

    const raw = JSON.parse(readFileSync(
        path.join(projectRoot, 'assets/config/loadout.p0.json'),
        'utf8',
    ));
    const catalog = new LoadoutCatalogManager();
    catalog.load(raw);
    const storage = new MemoryStorage();
    const store = new LoadoutStore(storage);
    const profile = store.load(catalog);
    assert.equal(profile.armorId, 'armor-track-test');
    assert.equal(profile.weaponId, 'weapon-cannon-test');
    assert.deepEqual(profile.slotLevels, { armor: 1, weapon: 1 });
    assert.deepEqual(profile.wallet, { metal: 600, crystal: 20 });
    assert.equal(profile.calibrationChips, 30);
    assert.deepEqual(profile.unlockedItemIds, [
        'armor-track-test',
        'weapon-cannon-test',
    ]);
    assert.equal(
        profile.equipmentLockReasons['armor-track-bulwark'],
        '通关 1-3 物资回收解锁',
    );
    assert.equal(
        Object.values(profile.chipInventory).reduce((sum, count) => sum + count, 0),
        12,
        '默认应配发 6 类制式芯片各 2 枚',
    );

    let lastModel = null;
    const statuses = [];
    const pendingStates = [];
    let preview = null;
    const view = {
        render(model) {
            lastModel = model;
        },
        showStatus(message) {
            statuses.push(message);
        },
        showPending(pending, message) {
            pendingStates.push({ pending, message });
        },
    };
    const controller = new LoadoutHangarController(
        catalog,
        profile,
        store,
        view,
        (armor, weapon, effective) => {
            preview = { armor, weapon, effective };
        },
    );
    controller.initialize();
    assert.equal(lastModel.activeSlot, 'armor');
    assert.equal(lastModel.candidates.length, 4);
    assert.match(lastModel.statsLines.join('\n'), /耐久 1000/);
    assert.equal(lastModel.upgrade.level, 1);
    assert.equal(lastModel.upgrade.cost.metal, 60);
    assert.equal(lastModel.upgrade.affordable, true);
    assert.equal(lastModel.sockets[0].unlocked, false);
    assert.equal(preview.armor.id, 'armor-track-test');

    controller.selectCandidate('armor-wheel-dart');
    assert.equal(lastModel.partPreview.canConfirm, false);
    assert.match(lastModel.partPreview.reason, /炮塔座|承载/);
    assert.equal(await controller.confirmCandidate(), false);

    controller.selectCandidate('armor-track-bulwark');
    assert.equal(lastModel.partPreview.canConfirm, true);
    assert.equal(await controller.confirmCandidate(), true);
    assert.equal(controller.currentProfile.armorId, 'armor-track-bulwark');
    assert.equal(preview.armor.id, 'armor-track-bulwark');

    controller.selectSlot('armor');
    assert.equal(await controller.upgradeActiveSlot(), true);
    assert.equal(controller.currentProfile.slotLevels.armor, 2);
    assert.equal(controller.currentProfile.wallet.metal, 540);
    assert.equal(controller.currentProfile.calibrationChips, 29);
    assert.equal(await controller.upgradeActiveSlot(), true);
    assert.equal(controller.currentProfile.slotLevels.armor, 3);
    assert.equal(controller.currentProfile.wallet.metal, 420);
    assert.equal(controller.currentProfile.calibrationChips, 27);
    assert.equal(lastModel.sockets[0].unlocked, true);

    controller.selectTab('chips');
    const hpChip = getLoadoutChipDefinition('chip-armor-hp-common');
    assert.ok(hpChip);
    controller.selectChip(hpChip.id);
    assert.equal(lastModel.chipDetail.canConfirm, true);
    assert.equal(await controller.confirmChip(), true);
    assert.equal(
        controller.currentProfile.itemSockets['armor-track-bulwark'][0],
        hpChip.id,
    );
    assert.equal(controller.currentProfile.chipInventory[hpChip.id], 1);
    assert.match(lastModel.statsLines[0], /耐久 2341\.79/);
    assert.equal(await controller.removeChip(), true);
    assert.equal(controller.currentProfile.chipInventory[hpChip.id], 2);
    assert.equal(controller.currentProfile.itemSockets['armor-track-bulwark'][0], null);

    controller.selectChip(hpChip.id);
    assert.equal(await controller.confirmChip(), true);
    assert.equal(await controller.save(), true);

    const restored = new LoadoutStore(storage).load(catalog);
    assert.equal(restored.armorId, 'armor-track-bulwark');
    assert.equal(restored.slotLevels.armor, 3);
    assert.equal(restored.itemSockets['armor-track-bulwark'][0], hpChip.id);
    assert.equal(restored.chipInventory[hpChip.id], 1);
    assert.ok(statuses.some((message) => message.includes('保存')));

    const remoteStorage = new MemoryStorage();
    const remoteStore = new LoadoutStore(remoteStorage);
    const remoteProfile = cloneLoadoutProfile(restored);
    remoteProfile.blueprint = {
        id: 88,
        name: '服务端权威蓝图',
        version: 2,
        configVersion: 'p0.2',
    };
    let backendSaveCalls = 0;
    const backend = {
        async load() {
            return { profile: remoteProfile, message: '已同步' };
        },
        async refresh() {
            return { profile: remoteProfile, message: '已同步' };
        },
        async saveSelection(slot, itemId, current) {
            backendSaveCalls += 1;
            const next = cloneLoadoutProfile(current);
            if (slot === 'armor') {
                next.armorId = itemId;
            } else {
                next.weaponId = itemId;
            }
            next.blueprint = {
                ...next.blueprint,
                version: next.blueprint.version + 1,
            };
            return { profile: next, message: '服务端装备已保存' };
        },
        async upgrade(slot) {
            const next = cloneLoadoutProfile(remoteProfile);
            next.slotLevels[slot] = 2;
            next.wallet.metal = 550;
            return { profile: next, message: '服务端强化已保存' };
        },
        async equipChip() {
            return { profile: remoteProfile, message: '服务端芯片已保存' };
        },
        async removeChip() {
            return { profile: remoteProfile, message: '服务端芯片已卸下' };
        },
    };
    const remoteController = new LoadoutHangarController(
        catalog,
        remoteProfile,
        remoteStore,
        view,
        () => {},
        backend,
        false,
    );
    remoteController.initialize();
    remoteController.selectSlot('weapon');
    remoteController.selectCandidate('weapon-energy-breaker');
    assert.equal(lastModel.partPreview.canConfirm, false);
    assert.match(lastModel.partPreview.reason, /1-3 物资回收/);
    assert.equal(await remoteController.confirmCandidate(), false);
    assert.equal(backendSaveCalls, 0);
    remoteController.selectSlot('armor');
    remoteController.selectCandidate('armor-track-test');
    assert.equal(await remoteController.confirmCandidate(), true);
    assert.ok(
        pendingStates.some((state) => state.pending === true),
        '服务端请求开始时必须进入可见同步态',
    );
    assert.ok(
        pendingStates.some((state) => state.pending === false),
        '服务端请求结束后必须恢复按钮状态',
    );
    assert.equal(backendSaveCalls, 1);
    assert.equal(remoteController.currentProfile.armorId, 'armor-track-test');
    assert.equal(remoteController.currentProfile.blueprint.version, 3);
    remoteController.selectSlot('armor');
    assert.equal(await remoteController.upgradeActiveSlot(), true);
    assert.equal(remoteController.currentProfile.wallet.metal, 550);
    assert.equal(
        remoteStore.load(catalog).slotLevels.armor,
        2,
        '服务端返回结果必须写入本地只读缓存',
    );

    const prefab = JSON.parse(readFileSync(
        path.join(
            projectRoot,
            'assets/resources/ui/HangarUI/HangarUI.prefab',
        ),
        'utf8',
    ));
    const paths = prefabNodePaths(prefab);
    for (const required of [
        'TopBar/TitleLabel',
        'TopBar/BlueprintLabel',
        'LeftColumn/UpperButton/Label',
        'LeftColumn/UpperButton/PartLabel',
        'LeftColumn/PrimaryButton/SocketLabel',
        'PreviewPanel/PreviewHint',
        'RightPanel/SlotLabel',
        'RightPanel/PartsTab/CandidateRow/CandidateCard1/CardIcon',
        'RightPanel/PartsTab/CandidateRow/CandidateCard1/CardBg',
        'RightPanel/PartsTab/CandidateRow/CandidateCard2/CardMeta',
        'RightPanel/PartsTab/CandidateRow/CandidateCard3/CardStats',
        'RightPanel/PartsTab/PartDetailPanel/ConfirmButton/Label',
        'RightPanel/PartsTab/PartDetailPanel/CancelButton',
        'RightPanel/UpgradeTab/UpgradeButton/Label',
        'RightPanel/ChipsTab/Socket0/SocketChip',
        'RightPanel/ChipsTab/Socket1/SocketChip',
        'RightPanel/ChipsTab/ChipCard1/ChipName',
        'RightPanel/ChipsTab/ChipCard4/ChipCount',
        'RightPanel/ChipsTab/ConfirmChipButton/Label',
        'RightPanel/ChipsTab/RemoveChipButton/Label',
        'BottomBar/PreviousButton/Label',
        'BottomBar/NextButton/Label',
        'BottomBar/SaveButton/Label',
        'BottomBar/MainButton/Label',
    ]) {
        assert.ok(paths.has(required), `HangarUI 缺少节点路径：${required}`);
    }

    console.log('两槽位机库、共享强化、芯片槽与本地档案校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}

function prefabNodePaths(prefab) {
    const nodes = new Map();
    for (const entry of prefab) {
        if (entry?.__type__ === 'cc.Node') {
            nodes.set(entry.__id__ ?? prefab.indexOf(entry), entry);
        }
    }
    const paths = new Set();
    function walk(node, prefix) {
        const name = node._name ?? '';
        const current = prefix
            ? `${prefix}/${name}`
            : name === 'HangarUI' ? '' : name;
        paths.add(current);
        for (const child of node._children ?? []) {
            const childNode = nodes.get(child.__id__);
            if (childNode) {
                walk(childNode, current);
            }
        }
    }
    for (const node of nodes.values()) {
        if (!node._parent) {
            walk(node, '');
        }
    }
    return paths;
}
