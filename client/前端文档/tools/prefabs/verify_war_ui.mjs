import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../../..');
const clientRoot = path.join(root, 'Zjzz');
const prefabRoot = path.join(clientRoot, 'assets/resources/ui');
const heroAnimations = JSON.parse(await readFile(
    path.join(prefabRoot, 'hero/hero_animations.json'),
    'utf8',
));
const soldierAnimations = JSON.parse(await readFile(
    path.join(prefabRoot, 'soldier/soldier_animations.json'),
    'utf8',
));

for (const relative of [
    'WarHUD/WarHUD',
    'WarJoystick/WarJoystick',
    'BattleCommander/BattleCommander',
    'BattleMinion/BattleMinion',
    'BattleBoss/BattleBoss',
    'HangarUI/HangarUI',
    'MainUI/MainUI',
]) {
    const prefabPath = path.join(prefabRoot, `${relative}.prefab`);
    const prefabText = await readFile(prefabPath, 'utf8');
    const objects = JSON.parse(prefabText);
    assert.ok(Array.isArray(objects) && objects.length > 10, `${relative} 预制体为空`);
    assert.equal(objects[0].__type__, 'cc.Prefab', `${relative} 根资源类型错误`);
    assert.ok(
        objects.some(
            (object) =>
                typeof object.__type__ === 'string'
                && !object.__type__.startsWith('cc.'),
        ),
        `${relative} 未挂载 Prefab 绑定组件`,
    );
    assert.deepEqual(
        prefabText.match(/"(?:node|comp):[^"]+"/g) ?? [],
        [],
        `${relative} 存在未解析的脚本属性引用`,
    );
    const meta = JSON.parse(await readFile(`${prefabPath}.meta`, 'utf8'));
    assert.match(meta.uuid, /^[a-f0-9-]{36}$/);
}

for (const [relative, childName] of [
    ['WarProjectile/WarProjectile', 'Sprite'],
    ['WarCombatFx/WarCombatFx', 'Glow'],
]) {
    const prefabPath = path.join(prefabRoot, `${relative}.prefab`);
    const objects = JSON.parse(await readFile(prefabPath, 'utf8'));
    assert.equal(objects[0].__type__, 'cc.Prefab', `${relative} 根资源类型错误`);
    const nodes = objects.filter((object) => object.__type__ === 'cc.Node');
    assert.ok(
        nodes.some((node) => node._name === childName),
        `${relative} 缺少 ${childName} 节点`,
    );
    assert.ok(
        objects.some((object) => object.__type__ === 'cc.Sprite'),
        `${relative} 缺少 Sprite 渲染组件`,
    );
}

const commander = JSON.parse(
    await readFile(
        path.join(prefabRoot, 'BattleCommander/BattleCommander.prefab'),
        'utf8',
    ),
);
const commanderNodes = new Set(
    commander.filter((object) => object.__type__ === 'cc.Node').map((node) => node._name),
);
for (const requiredNode of [
    'Lower',
    'Upper',
    'Core',
    'PrimaryPivot',
    'PrimaryWeapon',
    'SecondaryPivot',
    'SecondaryWeapon',
    'Aux',
]) {
    assert.ok(commanderNodes.has(requiredNode), `BattleCommander 缺少模块 ${requiredNode}`);
}
assert.ok(
    !commander.some((object) => object.__type__ === 'cc.Graphics'),
    'BattleCommander 不应再使用 Graphics 组装',
);
assert.ok(
    commander
        .filter((object) => object.__type__ === 'cc.ProgressBar')
        .every((progressBar) => progressBar._barSprite),
    'BattleCommander 血条未绑定 barSprite',
);
const commanderBinding = commander.find(
    (object) =>
        typeof object.__type__ === 'string'
        && !object.__type__.startsWith('cc.'),
);
const publicRoot = path.join(prefabRoot, 'public');
const spriteMeta = async (name, folder = 'public') =>
    JSON.parse(
        await readFile(path.join(prefabRoot, folder, `${name}.png.meta`), 'utf8'),
    );
const spriteFrameUuid = async (name, folder = 'public') => (
    await spriteMeta(name, folder)
).subMetas.f9941.uuid;
for (const [property, assetName] of [
    ['playerLowerFrame', 'xiongying_enemy0_lower_0'],
    ['playerUpperFrame', 'xiongying_enemy0_upper_0'],
    ['playerCoreFrame', 'xiongying_enemy0_core_0'],
    ['playerPrimaryFrame', 'xiongying_enemy0_primary_0'],
    ['playerSecondaryFrame', 'xiongying_enemy0_secondary_0'],
    ['playerAuxFrame', 'xiongying_enemy0_aux_0'],
    ['enemyLowerFrame', 'xiongying_enemy1_lower_0'],
    ['enemyUpperFrame', 'xiongying_enemy1_upper_0'],
    ['enemyCoreFrame', 'xiongying_enemy1_core_0'],
    ['enemyPrimaryFrame', 'xiongying_enemy1_primary_0'],
    ['enemySecondaryFrame', 'xiongying_enemy1_secondary_0'],
    ['enemyAuxFrame', 'xiongying_enemy1_aux_0'],
]) {
    assert.equal(
        commanderBinding[property]?.__uuid__,
        await spriteFrameUuid(assetName, 'hero'),
        `BattleCommander.${property} 未绑定 ${assetName}`,
    );
    const layout = heroAnimations.animations[assetName].textures['0'];
    const userData = (await spriteMeta(assetName, 'hero')).subMetas.f9941.userData;
    assert.equal(layout.sourceWidth, 512, `${assetName} 原始宽度不是 512`);
    assert.equal(layout.sourceHeight, 512, `${assetName} 原始高度不是 512`);
    assert.ok(userData.width < layout.sourceWidth, `${assetName} 未裁掉透明留白`);
}

const minion = JSON.parse(
    await readFile(
        path.join(prefabRoot, 'BattleMinion/BattleMinion.prefab'),
        'utf8',
    ),
);
const minionNodes = new Set(
    minion.filter((object) => object.__type__ === 'cc.Node').map((node) => node._name),
);
for (const requiredNode of ['Shadow', 'Body', 'WeaponPivot', 'Weapon', 'HealthBar']) {
    assert.ok(minionNodes.has(requiredNode), `BattleMinion 缺少节点 ${requiredNode}`);
}
const minionBinding = minion.find(
    (object) =>
        typeof object.__type__ === 'string'
        && !object.__type__.startsWith('cc.'),
);
for (const [property, assetName] of [
    ['playerAssaultFrame', 'tuji_enemy0_0'],
    ['playerCannonFrame', 'zhongpao_enemy0_0'],
    ['playerMissileFrame', 'daodan_enemy0_0'],
    ['playerLaserFrame', 'jiguang_enemy0_0'],
    ['enemyAssaultFrame', 'tuji_enemy1_0'],
    ['enemyCannonFrame', 'zhongpao_enemy1_0'],
    ['enemyMissileFrame', 'daodan_enemy1_0'],
    ['enemyLaserFrame', 'jiguang_enemy1_0'],
]) {
    assert.equal(
        minionBinding[property]?.__uuid__,
        await spriteFrameUuid(assetName, 'soldier'),
        `BattleMinion.${property} 未绑定 ${assetName}`,
    );
    const key = assetName.replace(/_0$/, '');
    const layout = soldierAnimations.animations[key].textures['0'];
    const userData = (await spriteMeta(assetName, 'soldier')).subMetas.f9941.userData;
    assert.equal(layout.sourceWidth, 64, `${assetName} 原始宽度不是 64`);
    assert.equal(layout.sourceHeight, 64, `${assetName} 原始高度不是 64`);
    assert.ok(userData.width <= layout.sourceWidth, `${assetName} 裁切宽度异常`);
}
assert.ok(minionBinding.bodyNode, 'BattleMinion 未绑定 Body 翻转节点');
const weaponPivot = minion.find(
    (object) => object.__type__ === 'cc.Node' && object._name === 'WeaponPivot',
);
assert.equal(
    weaponPivot._active,
    false,
    'BattleMinion 的完整机身图已经包含武器，旧 WeaponPivot 必须隐藏',
);
assert.ok(
    !minion.some((object) => object.__type__ === 'cc.Graphics'),
    'BattleMinion 不应再使用 Graphics 组装',
);
assert.equal(
    existsSync(path.join(clientRoot, 'assets/scripts/views/UnitView.ts')),
    false,
    '旧 UnitView 组装代码仍然存在',
);

const hud = JSON.parse(
    await readFile(
        path.join(prefabRoot, 'WarHUD/WarHUD.prefab'),
        'utf8',
    ),
);
const hudNodes = new Map(
    hud
        .filter((object) => object.__type__ === 'cc.Node')
        .map((node) => [node._name, node]),
);
for (const requiredNode of [
    'TopStatusPanel',
    'DebugPanel',
    'PauseButton',
    'SpeedButton',
    'ResetButton',
    'HangarButton',
    'MainButton',
    'ManualButton',
    'FormationButton',
    'JoystickAnchor',
    'FireButton',
    'StatusLabel',
    'ResultPanel',
]) {
    assert.ok(hudNodes.has(requiredNode), `WarHUD 缺少节点 ${requiredNode}`);
}
const hudBinding = hud.find(
    (object) =>
        typeof object.__type__ === 'string'
        && !object.__type__.startsWith('cc.'),
);
for (const property of [
    'titleLabel',
    'statsLabel',
    'debugLabel',
    'statusLabel',
    'formationLabel',
    'pauseButton',
    'speedButton',
    'resetButton',
    'hangarButton',
    'mainButton',
    'manualButton',
    'formationButton',
    'fireButton',
    'joystickAnchor',
    'resultPanel',
    'resultLabel',
]) {
    assert.ok(hudBinding?.[property], `WarHUD 未绑定 ${property}`);
}
const nodeSpriteUuid = (nodeName) => {
    const node = hudNodes.get(nodeName);
    assert.ok(node, `WarHUD 缺少 Sprite 节点 ${nodeName}`);
    const sprite = node._components
        .map((reference) => hud[reference.__id__])
        .find((component) => component?.__type__ === 'cc.Sprite');
    assert.ok(sprite?._spriteFrame?.__uuid__, `WarHUD.${nodeName} 未绑定 SpriteFrame`);
    return sprite._spriteFrame.__uuid__;
};
for (const [nodeName, assetName] of [
    ['TopStatusPanel', 'panel_dark'],
    ['DebugPanel', 'panel_dark'],
    ['PauseBg', 'button_dark'],
    ['SpeedBg', 'button_amber'],
    ['ResetBg', 'button_blue'],
    ['ManualButton', 'button_blue'],
    ['FormationButton', 'button_blue'],
    ['FireButton', 'button_coral'],
    ['ResultPanel', 'panel_alert'],
]) {
    assert.equal(
        nodeSpriteUuid(nodeName),
        await spriteFrameUuid(assetName),
        `WarHUD.${nodeName} 未绑定 ${assetName}`,
    );
}
for (const [assetName, border] of [
    ['panel_dark', 40],
    ['panel_alert', 40],
    ['button_dark', 24],
    ['button_blue', 24],
    ['button_amber', 24],
    ['button_coral', 24],
]) {
    const userData = (await spriteMeta(assetName)).subMetas.f9941.userData;
    assert.equal(userData.borderTop, border, `${assetName} 顶边九宫格宽度错误`);
    assert.equal(userData.borderBottom, border, `${assetName} 底边九宫格宽度错误`);
    assert.equal(userData.borderLeft, border, `${assetName} 左边九宫格宽度错误`);
    assert.equal(userData.borderRight, border, `${assetName} 右边九宫格宽度错误`);
}
for (const [assetName, size] of [
    ['joystick_base', [224, 224]],
    ['joystick_thumb', [96, 96]],
]) {
    const userData = (await spriteMeta(assetName)).subMetas.f9941.userData;
    assert.deepEqual(
        [userData.width, userData.height],
        size,
        `${assetName} 尺寸错误`,
    );
}
const hudCode = await readFile(
    path.join(clientRoot, 'assets/scripts/views/prefabs/WarHUDPrefab.ts'),
    'utf8',
);
assert.match(hudCode, /bindPressFeedback/, 'WarHUD 缺少按钮按压反馈');
assert.match(hudCode, /drawCalls/, 'WarHUD 未显示运行时 DrawCall');

const nodeSpriteUuidFrom = (objects, nodeName) => {
    const node = objects.find(
        (object) => object.__type__ === 'cc.Node' && object._name === nodeName,
    );
    assert.ok(node, `预制体缺少 Sprite 节点 ${nodeName}`);
    const sprite = node._components
        .map((reference) => objects[reference.__id__])
        .find((component) => component?.__type__ === 'cc.Sprite');
    assert.ok(sprite?._spriteFrame?.__uuid__, `${nodeName} 未绑定 SpriteFrame`);
    return sprite._spriteFrame.__uuid__;
};

const boss = JSON.parse(await readFile(
    path.join(prefabRoot, 'BattleBoss/BattleBoss.prefab'),
    'utf8',
));
const bossBinding = boss.find(
    (object) => typeof object.__type__ === 'string' && !object.__type__.startsWith('cc.'),
);
assert.ok(bossBinding?.bodySprite, 'BattleBoss 未绑定 bodySprite');
assert.ok(bossBinding?.bodyNode, 'BattleBoss 未绑定 bodyNode');
assert.ok(bossBinding?.healthBar, 'BattleBoss 未绑定 healthBar');
assert.equal(
    nodeSpriteUuidFrom(boss, 'Body'),
    await spriteFrameUuid('chiyan_enemy1_boss_0', 'hero'),
    'BattleBoss.Body 未绑定 chiyan_enemy1_boss_0',
);

for (const [folder, atlasName] of [
    ['public', 'public'],
    ['hero', 'hero'],
    ['soldier', 'soldier'],
    ['bullet', 'bullet'],
    ['bullet_effect', 'bullet_effect'],
]) {
    const atlasMeta = JSON.parse(await readFile(
        path.join(prefabRoot, folder, `${atlasName}.pac.meta`),
        'utf8',
    ));
    assert.equal(atlasMeta.importer, 'auto-atlas', `${folder} 缺少 Auto Atlas`);
}

const hangar = JSON.parse(await readFile(
    path.join(prefabRoot, 'HangarUI/HangarUI.prefab'),
    'utf8',
));
const hangarBinding = hangar.find(
    (object) => typeof object.__type__ === 'string' && !object.__type__.startsWith('cc.'),
);
for (const property of [
    'blueprintLabel',
    'slotLabel',
    'partLabel',
    'candidateLabel',
    'statsLabel',
    'validationLabel',
    'statusLabel',
    'previewAnchor',
    'coreButton',
    'upperButton',
    'lowerButton',
    'primaryButton',
    'secondaryButton',
    'auxButton',
    'previousButton',
    'nextButton',
    'saveButton',
    'mainButton',
]) {
    assert.ok(hangarBinding?.[property], `HangarUI 未绑定 ${property}`);
}
const hangarNodes = new Set(
    hangar
        .filter((object) => object.__type__ === 'cc.Node')
        .map((object) => object._name),
);
for (const nodeName of [
    'BaseFill',
    'TopBar',
    'BlueprintLabel',
    'LeftColumn',
    'CoreButton',
    'UpperButton',
    'LowerButton',
    'PrimaryButton',
    'SecondaryButton',
    'AuxButton',
    'PreviewAnchor',
    'PreviewGlow',
    'PreviewPanel',
    'RightPanel',
    'TabRow',
    'TabParts',
    'TabUpgrade',
    'TabChips',
    'PartsTab',
    'UpgradeTab',
    'ChipsTab',
    'CandidateRow',
    'CandidateCard1',
    'CandidateCard2',
    'CandidateCard3',
    'CardIcon',
    'PartDetailPanel',
    'Title',
    'Meta',
    'Stats',
    'Reason',
    'ConfirmButton',
    'CancelButton',
    'DeltaPositiveLabel',
    'DeltaNegativeLabel',
    'UpgradeLevelLabel',
    'UpgradeCostLabel',
    'UpgradeButton',
    'Socket0',
    'Socket1',
    'RemoveChipButton',
    'ConfirmChipButton',
    'ChipHintLabel',
    'ChipDetailIcon',
    'ChipDetailTitle',
    'ChipDetailMeta',
    'ChipDetailCurrent',
    'ChipDeltaPositive',
    'ChipDeltaNegative',
    'ChipActionReason',
    'ChipCard1',
    'ChipCard4',
    'ChipIcon',
    'ChipPreviousButton',
    'ChipPageLabel',
    'ChipNextButton',
    'ValidationLabel',
    'StatusLabel',
    'BottomBar',
    'SaveButton',
    'MainButton',
]) {
    assert.ok(hangarNodes.has(nodeName), `HangarUI 缺少节点 ${nodeName}`);
}
assert.equal(hangarNodes.has('Background'), false, '机库不应再使用背景图节点');
assert.equal(hangarNodes.has('BattleButton'), false, '机库不得保留战斗入口');
const hangarNode = (name) => hangar.find(
    (object) => object.__type__ === 'cc.Node' && object._name === name,
);
const hangarTransform = (name) => {
    const node = hangarNode(name);
    return hangar.find(
        (object) => object.__type__ === 'cc.UITransform'
            && object.node?.__id__ === hangar.indexOf(node),
    );
};
assert.ok(
    hangarNode('PreviewPanel')._children.some(
        (reference) => hangar[reference.__id__]?._name === 'PreviewAnchor',
    ),
    'PreviewAnchor 必须位于 PreviewPanel 内，机甲不能挂到全屏根节点',
);
assert.equal(hangarTransform('TopBar')._contentSize.width, 1302);
assert.equal(hangarTransform('BottomBar')._contentSize.width, 1302);
assert.equal(hangarNode('TopBar')._lpos.y, 336);
assert.equal(hangarNode('BottomBar')._lpos.y, -336);
assert.equal(hangarNode('LeftColumn')._lpos.x, -541);
assert.equal(hangarNode('PreviewPanel')._lpos.x, -125);
assert.equal(hangarNode('RightPanel')._lpos.x, 416);
assert.equal(hangarNode('ConfirmChipButton')._lpos.x, -105);
assert.equal(hangarNode('ConfirmChipButton')._lpos.y, -134);
assert.equal(hangarNode('RemoveChipButton')._lpos.x, 105);
assert.equal(hangarNode('RemoveChipButton')._lpos.y, -134);
assert.ok(
    hangarNode('ChipDetailTitle')._lpos.y
        > hangarNode('ChipDetailMeta')._lpos.y
        && hangarNode('ChipDetailMeta')._lpos.y
            > hangarNode('ChipActionReason')._lpos.y
        && hangarNode('ChipActionReason')._lpos.y
            > hangarNode('ConfirmChipButton')._lpos.y,
    '芯片详情与确认按钮必须纵向分离，避免文字覆盖操作区',
);
assert.ok(
    hangarNode('Title')._lpos.y
        > hangarNode('Meta')._lpos.y
        && hangarNode('Meta')._lpos.y > hangarNode('Stats')._lpos.y
        && hangarNode('Stats')._lpos.y > hangarNode('Reason')._lpos.y
        && hangarNode('Reason')._lpos.y
            > hangarNode('ConfirmButton')._lpos.y,
    '部件详情与确认按钮必须纵向分离，避免冲突说明覆盖操作区',
);
assert.deepEqual(
    [
        hangarTransform('Reason')._contentSize.width,
        hangarTransform('Reason')._contentSize.height,
    ],
    [360, 24],
    '冲突说明必须保留两行可读空间',
);
const reasonLabel = hangar.find(
    (object) => object.__type__ === 'cc.Label'
        && object.node?.__id__ === hangar.indexOf(hangarNode('Reason')),
);
assert.equal(reasonLabel._enableWrapText, true);
assert.equal(reasonLabel._overflow, 1);
assert.ok(reasonLabel._fontSize >= 10, '冲突说明字号不得被压到不可读');
for (const label of hangar.filter((object) =>
    object.__type__ === 'cc.Label'
    && object.node
    && hangar[object.node.__id__]?._name === 'CardMeta')) {
    assert.equal(
        label._overflow,
        2,
        '候选卡元信息必须缩放适配卡宽，不能溢出到相邻卡片',
    );
}
for (const buttonName of [
    'CoreButton',
    'UpperButton',
    'LowerButton',
    'PrimaryButton',
    'SecondaryButton',
    'AuxButton',
]) {
    const button = hangarNode(buttonName);
    const buttonTransform = hangarTransform(buttonName);
    for (const labelName of ['Label', 'PartLabel', 'LevelLabel', 'SocketLabel']) {
        const child = button._children
            .map((reference) => hangar[reference.__id__])
            .find((node) => node._name === labelName);
        assert.ok(child, `${buttonName} 缺少 ${labelName}`);
        const childTransform = hangar.find(
            (object) => object.__type__ === 'cc.UITransform'
                && object.node?.__id__ === hangar.indexOf(child),
        );
        const left = child._lpos.x - childTransform._contentSize.width / 2;
        const right = child._lpos.x + childTransform._contentSize.width / 2;
        assert.ok(
            left >= -buttonTransform._contentSize.width / 2
                && right <= buttonTransform._contentSize.width / 2,
            `${buttonName}/${labelName} 超出按钮左右边界`,
        );
    }
}
const hangarUiCode = await readFile(
    path.join(clientRoot, 'assets/scripts/views/LoadoutHangarScreen.ts'),
    'utf8',
);
const hangarAppCode = await readFile(
    path.join(clientRoot, 'assets/scripts/HangarApp.ts'),
    'utf8',
);
assert.match(hangarUiCode, /renderCandidates/);
assert.match(hangarUiCode, /renderPartPreview/);
assert.match(hangarUiCode, /loadLoadoutSprite/);
assert.match(hangarUiCode, /selectCandidate/);
assert.match(hangarUiCode, /renderTabs/);
assert.match(hangarUiCode, /renderUpgrade/);
assert.match(hangarUiCode, /renderChips/);
assert.match(hangarUiCode, /changeChipPage/);
assert.doesNotMatch(
    hangarUiCode,
    /battleButton|actions\.launch/,
    '机库界面不得绑定战斗按钮',
);
assert.doesNotMatch(
    hangarAppCode,
    /confirmLaunch|launchBattle|loadScene\('WarTest'\)/,
    '机库不得直接进入战斗，只能返回主城出击',
);
assert.match(hangarAppCode, /openMain/);
assert.match(hangarAppCode, /LoadoutStore/);
assert.match(
    hangarAppCode,
    /getChildByPath\('PreviewPanel\/PreviewAnchor'\)/,
    '机库机甲必须挂到 PreviewPanel 下的预览锚点，不能落到全屏根节点',
);
assert.match(hangarAppCode, /controller\?\.save/);
assert.match(hangarAppCode, /selectCandidate/);
assert.match(hangarAppCode, /upgradeActiveSlot/);
assert.match(hangarAppCode, /confirmChip/);
assert.match(
    hangarUiCode,
    /loadItemIcon/,
    '机库芯片卡与详情应加载已有正式图标资源',
);
assert.match(hangarAppCode, /removeChip/);

const mainUi = JSON.parse(await readFile(
    path.join(prefabRoot, 'MainUI/MainUI.prefab'),
    'utf8',
));
const mainBinding = mainUi.find(
    (object) => typeof object.__type__ === 'string' && !object.__type__.startsWith('cc.'),
);
for (const property of [
    'commanderLabel',
    'walletLabel',
    'hullLabel',
    'progressLabel',
    'missionLabel',
    'statusLabel',
    'mainProgressBar',
    'hangarButton',
    'campaignButton',
    'expeditionButton',
    'arenaButton',
    'deployButton',
    'repairButton',
    'supplyButton',
    'upgradeButton',
    'arenaPanel',
    'opponent1Button',
    'opponent2Button',
    'opponent3Button',
]) {
    assert.ok(mainBinding?.[property], `MainUI 未绑定 ${property}`);
}
const mainProgress = mainUi.find(
    (object) => object.__type__ === 'cc.ProgressBar',
);
assert.ok(mainProgress?._barSprite, 'MainUI 主进度条未绑定 barSprite');
assert.equal(mainProgress._totalLength, 190, 'MainUI 当前任务进度条长度错误');
const mainNode = (name) => mainUi.find((object) => (
    object.__type__ === 'cc.Node' && object._name === name
));
for (const nodeName of [
    'TitleLabel',
    'CommanderLabel',
    'TopLevelCaption',
    'TopLevelValue',
    'TopProgressCaption',
    'TopProgressValue',
    'TopMetalCaption',
    'TopMetalValue',
    'TopCrystalCaption',
    'TopCrystalValue',
    'TopHullCaption',
    'TopHullValue',
    'TopBarFrame',
    'MissionPanelFrame',
    'MissionPreviewBorder',
    'MissionPreview',
    'DeployGlow',
    'NavGlow',
    'MissionProgressPlate',
    'MissionProgressTitle',
    'MissionProgressValue',
    'MissionRewardTitle',
    'MissionRewardValue',
    'MissionTaskRow1',
    'MissionTaskRow2',
    'MissionTaskRow3',
    'WarehouseButton',
    'WarehouseLabel',
    'WarehouseStateLabel',
    'WarehouseDot',
    'SupplyStateLabel',
    'RepairStateLabel',
    'UpgradeStateLabel',
]) {
    assert.ok(mainNode(nodeName), `MainUI 缺少主城 v2 节点：${nodeName}`);
}
for (const topBarNodeName of [
    'TitleLabel',
    'CommanderLabel',
    'TopLevelValue',
    'TopProgressValue',
    'TopMetalValue',
    'TopCrystalValue',
    'TopHullValue',
]) {
    assert.equal(
        mainNode(topBarNodeName)?._parent?.__id__,
        mainUi.indexOf(mainNode('TopBar')),
        `${topBarNodeName} 应挂在顶栏节点下`,
    );
}
const labelString = (nodeName) => {
    const node = mainNode(nodeName);
    const label = node?._components
        .map((reference) => mainUi[reference.__id__])
        .find((component) => component?.__type__ === 'cc.Label');
    assert.ok(label, `${nodeName} 缺少 Label 组件`);
    return label._string;
};
assert.notEqual(labelString('TitleLabel'), '装甲战争', '顶栏左上角应显示玩家名');
assert.equal(
    labelString('CommanderLabel'),
    '主城 / 作战指挥中心',
    '顶栏副标题错误',
);
for (const hiddenLabel of ['WalletLabel', 'HullLabel', 'ProgressLabel']) {
    assert.equal(
        mainNode(hiddenLabel)?._active,
        false,
        `旧单行顶栏标签 ${hiddenLabel} 应隐藏`,
    );
}
assert.equal(mainNode('MechAnchor')?._active, false, '主城不应显示旧大型机甲');
assert.equal(mainNode('StatusLabel')?._active, false, '基地状态文字默认应隐藏');
assert.equal(
    mainNode('MissionStrip')?._parent?.__id__,
    mainUi.indexOf(mainNode('ServicePanel')),
    '任务列表必须位于右侧当前任务面板内',
);
for (const rowName of ['MissionTaskRow1', 'MissionTaskRow2', 'MissionTaskRow3']) {
    assert.equal(
        mainNode(rowName)?._parent?.__id__,
        mainUi.indexOf(mainNode('MissionStrip')),
        `${rowName} 必须属于任务列表`,
    );
}
assert.equal(mainNode('MissionTaskRow3')?._active, false, '第三个任务行默认隐藏');
for (const nodeName of ['SupplyButton', 'RepairButton', 'UpgradeButton']) {
    assert.equal(
        mainNode(nodeName)?._parent?.__id__,
        mainUi.indexOf(mainNode('MainUI')),
        `${nodeName} 应直接挂载在主城根节点`,
    );
}
assert.equal(
    mainNode('WarehouseButton')?._parent?.__id__,
    mainUi.indexOf(mainNode('MainUI')),
    '仓库按钮应直接挂载在主城根节点',
);
assert.equal(mainNode('WarehouseDot')?._active, false, '仓库红点默认隐藏');
for (const [nodeName, assetName] of [
    ['SupplyButton', 'icon_button_supply_48'],
    ['RepairButton', 'icon_button_repair_48'],
    ['UpgradeButton', 'icon_button_upgrade_48'],
]) {
    assert.equal(
        nodeSpriteUuidFrom(mainUi, nodeName),
        await spriteFrameUuid(assetName, 'MainHubV2'),
        `MainUI.${nodeName} 未绑定 ${assetName}`,
    );
}

const mainHubAssetRoot = path.join(prefabRoot, 'MainHubV2');
const mainHubFiles = await readdir(mainHubAssetRoot);
assert.ok(
    !mainHubFiles.some((file) => /preview/i.test(file)),
    'MainHubV2 运行资源目录不应包含预览图',
);
const expectedCompactPngs = new Map([
    ['nav_button_normal.png', [48, 24, 10]],
    ['nav_button_selected.png', [48, 24, 10]],
    ['nav_button_disabled.png', [48, 24, 10]],
    ['button_primary.png', [48, 24, 10]],
    ['button_primary_pressed.png', [48, 24, 10]],
    ['button_secondary.png', [48, 24, 10]],
    ['button_secondary_selected.png', [48, 24, 10]],
    ['button_disabled.png', [48, 24, 10]],
    ['button_danger.png', [48, 24, 10]],
    ['button_ghost.png', [48, 24, 10]],
    ['button_inner_plate_9slice.png', [36, 18, 8]],
    ['task_row_normal_9slice.png', [48, 20, 8]],
    ['task_row_selected_9slice.png', [48, 20, 8]],
    ['tab_normal_9slice.png', [40, 20, 8]],
    ['tab_selected_9slice.png', [40, 20, 8]],
    ['stage_card_normal_9slice.png', [48, 24, 10]],
    ['stage_card_selected_9slice.png', [48, 24, 10]],
    ['stage_card_locked_9slice.png', [48, 24, 10]],
    ['stage_card_completed_9slice.png', [48, 24, 10]],
    ['panel_frame_9slice.png', [48, 48, 14]],
    ['mission_panel_frame_9slice.png', [48, 48, 14]],
    ['toast_bg_9slice.png', [40, 20, 8]],
    ['progress_track_9slice.png', [32, 12, 4]],
    ['progress_fill_cyan_9slice.png', [16, 12, 4]],
    ['progress_fill_orange_9slice.png', [16, 12, 4]],
    ['progress_label_plate_9slice.png', [32, 14, 5]],
    ['glow_cyan_9slice.png', [56, 56, 24]],
    ['glow_orange_9slice.png', [56, 56, 24]],
    ['icon_button_supply_48.png', [48, 48, 0]],
    ['icon_button_repair_48.png', [48, 48, 0]],
    ['icon_button_upgrade_48.png', [48, 48, 0]],
]);
const pngSize = async (assetName) => {
    const bytes = await readFile(path.join(mainHubAssetRoot, assetName));
    assert.equal(bytes.subarray(1, 4).toString('ascii'), 'PNG', `${assetName} 不是 PNG`);
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
};
for (const file of mainHubFiles.filter((entry) => entry.endsWith('.png'))) {
    const size = await pngSize(file);
    assert.ok(
        size[0] <= 56 && size[1] <= 56,
        `${file} 源尺寸 ${size.join('x')} 过大，九宫格运行资源不得超过 56x56`,
    );
    const meta = JSON.parse(await readFile(path.join(mainHubAssetRoot, `${file}.meta`), 'utf8'));
    const userData = Object.values(meta.subMetas ?? {})
        .find((entry) => entry.importer === 'sprite-frame')?.userData;
    assert.ok(userData, `${file} 缺少 SpriteFrame metadata`);
    if (userData.borderTop || userData.borderBottom) {
        assert.ok(
            userData.borderTop + userData.borderBottom < size[1],
            `${file} 九宫格上下边框没有留下可拉伸中间区`,
        );
    }
    if (userData.borderLeft || userData.borderRight) {
        assert.ok(
            userData.borderLeft + userData.borderRight < size[0],
            `${file} 九宫格左右边框没有留下可拉伸中间区`,
        );
    }
}
for (const [file, [width, height, border]] of expectedCompactPngs) {
    assert.deepEqual(await pngSize(file), [width, height], `${file} 紧凑源尺寸错误`);
    const meta = JSON.parse(await readFile(path.join(mainHubAssetRoot, `${file}.meta`), 'utf8'));
    const userData = Object.values(meta.subMetas ?? {})
        .find((entry) => entry.importer === 'sprite-frame')?.userData;
    assert.equal(userData.borderTop, border, `${file} 九宫格上边界错误`);
    assert.equal(userData.borderBottom, border, `${file} 九宫格下边界错误`);
    assert.equal(userData.borderLeft, border, `${file} 九宫格左边界错误`);
    assert.equal(userData.borderRight, border, `${file} 九宫格右边界错误`);
}
for (const legacyIcon of ['icon_supply', 'icon_repair', 'icon_upgrade']) {
    assert.equal(
        existsSync(path.join(mainHubAssetRoot, `${legacyIcon}.png`)),
        false,
        `旧截图裁切图标 ${legacyIcon}.png 仍留在运行资源目录`,
    );
}
const mainUiCode = await readFile(
    path.join(clientRoot, 'assets/scripts/views/prefabs/MainUIPrefab.ts'),
    'utf8',
);
assert.match(mainUiCode, /renderMissionRows/);
assert.match(mainUiCode, /MissionProgressValue/);
assert.match(mainUiCode, /MissionRewardValue/);
assert.match(mainUiCode, /cacheTopBarNodes/);
assert.match(mainUiCode, /TopLevelValue/);
assert.match(mainUiCode, /formatAmount/);
assert.match(mainUiCode, /evaluateServiceStates/);
assert.match(mainUiCode, /renderServiceStates/);
assert.match(mainUiCode, /SupplyStateLabel/);
assert.match(mainUiCode, /openWarehouse/);
assert.match(mainUiCode, /WarehouseStateLabel/);
assert.match(mainUiCode, /setWarehouseAlert/);
assert.doesNotMatch(mainUiCode, /装甲战争/);
assert.match(mainUiCode, /width \/ 1334/);
assert.doesNotMatch(mainUiCode, /showTaskProgress|ChapterStageManager/);
assert.doesNotMatch(mainUiCode, /width \/ 1400/);
const mainAppCode = await readFile(
    path.join(clientRoot, 'assets/scripts/MainApp.ts'),
    'utf8',
);
assert.doesNotMatch(mainAppCode, /BattleCommander|MechAnchor/, '主城不应再实例化大型机甲');
assert.match(mainAppCode, /ui\/WarehouseUI\/WarehousePanel/);
assert.match(mainAppCode, /openWarehouse/);
assert.match(mainAppCode, /WAREHOUSE_SEEN_KEY/);

const projectileCode = await readFile(
    path.join(clientRoot, 'assets/scripts/views/ProjectileView.ts'),
    'utf8',
);
assert.doesNotMatch(projectileCode, /\bGraphics\b/, 'ProjectileView 不应再使用 Graphics');
assert.match(projectileCode, /getChildByName\('Sprite'\)/, 'ProjectileView 未复用弹道预制体 Sprite');
const effectCode = await readFile(
    path.join(clientRoot, 'assets/scripts/views/BattleEffectView.ts'),
    'utf8',
);
assert.match(effectCode, /ObjectPool/, '命中特效未使用对象池');
assert.doesNotMatch(effectCode, /addComponent\(Graphics\)/, '命中特效不应运行时创建 Graphics');
const minionCode = await readFile(
    path.join(clientRoot, 'assets/scripts/views/prefabs/BattleMinionPrefab.ts'),
    'utf8',
);
assert.match(minionCode, /getChildByName\('Shadow'\)/, '小兵未关闭独立阴影渲染');
assert.match(minionCode, /healthBar\.node\.active = false/, '小兵未关闭血条渲染');

const scene = JSON.parse(
    await readFile(path.join(clientRoot, 'assets/scenes/WarTest.scene'), 'utf8'),
);
const canvas = scene.find(
    (object) => object.__type__ === 'cc.Node' && object._name === 'WarTestCanvas',
);
assert.ok(canvas, 'WarTest.scene 缺少 WarTestCanvas');
const canvasTransform = scene[canvas._components[0].__id__];
assert.equal(canvasTransform.__type__, 'cc.UITransform');
assert.equal(canvasTransform._contentSize.width, 1334);
assert.equal(canvasTransform._contentSize.height, 750);
assert.ok(
    scene.some((object) => object.__type__ === '7d90d4ibopK2qNXZZpV7G5h'),
    'WarTest.scene 未挂载 GameApp',
);
const hangarScene = JSON.parse(
  await readFile(path.join(clientRoot, 'assets/scenes/Hangar.scene'), 'utf8'),
);
assert.ok(
  hangarScene.some((object) => object.__type__ === '29343XJm2RFdLWxPGr/G2Yo'),
  'Hangar.scene 未挂载 HangarApp',
);
const mainScene = JSON.parse(
  await readFile(path.join(clientRoot, 'assets/scenes/Main.scene'), 'utf8'),
);
assert.ok(
  mainScene.some((object) => object.__type__ === 'a6d8bhUXXBN6LdaQegbihAB'),
  'Main.scene 未挂载 MainApp',
);

const gameApp = await readFile(
    path.join(clientRoot, 'assets/scripts/GameApp.ts'),
    'utf8',
);
assert.match(gameApp, /ResolutionPolicy\.FIXED_HEIGHT/);
assert.match(
    gameApp,
    /resolveLoadoutStats\(\s*armor,\s*weapon,\s*loadoutGrowthOf\(state\.profile\),?\s*\)/s,
    '战斗场景必须按两槽位共享强化与芯片重算属性',
);
assert.match(
    gameApp,
    /network\.loadLoadoutState\(\)/,
    '战斗场景必须优先读取服务端两槽位权威状态',
);
assert.match(
    gameApp,
    /loadoutProfileFromServer\(remote,\s*catalog\)/,
    '服务端两槽位状态必须映射为客户端战斗配置',
);
assert.doesNotMatch(
    gameApp,
    /BlueprintStore|AssemblyManager|blueprintFromServer/,
    '两槽位战斗入口不能回退旧六部位蓝图链路',
);

const projectSettings = JSON.parse(
    await readFile(
        path.join(clientRoot, 'settings/v2/packages/project.json'),
        'utf8',
    ),
);
assert.deepEqual(projectSettings.general.designResolution, {
    width: 1334,
    height: 750,
    fitHeight: true,
    fitWidth: false,
});
assert.equal(
    projectSettings.general.startScene,
    'db://assets/scenes/Main.scene',
    '项目启动场景不是 Main.scene',
);

console.log('WarTest UI 预制体、1334×750 场景和 Fit Height 配置校验通过');
