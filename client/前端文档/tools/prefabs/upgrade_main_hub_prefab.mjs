#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const prefabPath = path.join(projectRoot, 'assets/resources/ui/MainUI/MainUI.prefab');
const uiRoot = path.join(projectRoot, 'assets/resources/ui/MainHubV2');
const mainUiRoot = path.join(projectRoot, 'assets/resources/ui/MainUI');
const publicRoot = path.join(projectRoot, 'assets/resources/ui/public');
const groundMeta = path.join(
    projectRoot,
    'assets/resources/maps/p0-highway-checkpoint-2d/ground.jpg.meta',
);

const data = JSON.parse(fs.readFileSync(prefabPath, 'utf8'));

function spriteFrameUuid(metaPath) {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const spriteFrame = Object.values(meta.subMetas ?? {})
        .find((entry) => entry.importer === 'sprite-frame');
    if (!spriteFrame) {
        throw new Error(`No sprite-frame meta in ${metaPath}`);
    }
    return spriteFrame.uuid;
}

const assets = {
    background: spriteFrameUuid(path.join(mainUiRoot, 'main_hub_background_v2.jpg.meta')),
    ground: spriteFrameUuid(groundMeta),
    warehouseDot: spriteFrameUuid(path.join(publicRoot, 'bar_white.png.meta')),
};
for (const name of [
    'panel_frame_9slice',
    'panel_fill_9slice',
    'mission_panel_frame_9slice',
    'nav_button_normal',
    'nav_button_selected',
    'nav_button_disabled',
    'button_primary',
    'button_primary_pressed',
    'button_secondary',
    'button_secondary_selected',
    'button_disabled',
    'progress_track_9slice',
    'progress_fill_cyan_9slice',
    'progress_label_plate_9slice',
    'task_row_normal_9slice',
    'task_row_selected_9slice',
    'glow_cyan_9slice',
    'glow_orange_9slice',
    'icon_close_x_32',
    'icon_button_warehouse_48',
    'icon_button_supply_48',
    'icon_button_repair_48',
    'icon_button_upgrade_48',
]) {
    assets[name] = spriteFrameUuid(path.join(uiRoot, `${name}.png.meta`));
}

function nodeByName(name) {
    const index = data.findIndex((entry) => entry.__type__ === 'cc.Node' && entry._name === name);
    if (index < 0) {
        throw new Error(`Node not found: ${name}`);
    }
    return index;
}

function componentIndex(nodeId, type) {
    const component = data[nodeId]._components
        .map((entry) => entry.__id__)
        .find((id) => data[id].__type__ === type);
    if (component === undefined) {
        throw new Error(`${data[nodeId]._name} has no ${type}`);
    }
    return component;
}

function setNodePosition(nodeId, x, y) {
    data[nodeId]._lpos.x = x;
    data[nodeId]._lpos.y = y;
}

function setNodeSize(nodeId, width, height) {
    const transform = data[componentIndex(nodeId, 'cc.UITransform')];
    transform._contentSize.width = width;
    transform._contentSize.height = height;
}

function setNodeAnchor(nodeId, x, y) {
    const transform = data[componentIndex(nodeId, 'cc.UITransform')];
    transform._anchorPoint.x = x;
    transform._anchorPoint.y = y;
}

function color(r, g, b, a = 255) {
    return {
        __type__: 'cc.Color',
        r,
        g,
        b,
        a,
    };
}

function setSprite(nodeId, frameUuid, options = {}) {
    const sprite = data[componentIndex(nodeId, 'cc.Sprite')];
    sprite._spriteFrame = {
        __uuid__: frameUuid,
        __expectedType__: 'cc.SpriteFrame',
    };
    sprite._type = options.sliced ? 1 : 0;
    sprite._sizeMode = 0;
    if (options.color) {
        sprite._color = options.color;
    }
    if (options.enabled !== undefined) {
        sprite._enabled = options.enabled;
    }
    if (options.size) {
        setNodeSize(nodeId, options.size[0], options.size[1]);
    }
    if (options.position) {
        setNodePosition(nodeId, options.position[0], options.position[1]);
    }
}

function setLabel(nodeId, options) {
    const label = data[componentIndex(nodeId, 'cc.Label')];
    if (options.text !== undefined) {
        label._string = options.text;
    }
    if (options.fontSize !== undefined) {
        label._fontSize = options.fontSize;
        label._lineHeight = options.lineHeight ?? Math.round(options.fontSize * 1.25);
    }
    if (options.color) {
        label._color = options.color;
    }
    if (options.align !== undefined) {
        label._horizontalAlign = options.align;
        label._verticalAlign = 1;
    }
    if (options.wrap !== undefined) {
        label._enableWrapText = options.wrap;
    }
    if (options.overflow !== undefined) {
        label._overflow = options.overflow;
    }
    if (options.outline !== false) {
        label._enableOutline = true;
        label._outlineColor = color(3, 9, 15, 230);
        label._outlineWidth = 1;
    }
    if (options.size) {
        setNodeSize(nodeId, options.size[0], options.size[1]);
    }
    if (options.position) {
        setNodePosition(nodeId, options.position[0], options.position[1]);
    }
}

function stableFileId(seed) {
    return crypto.createHash('sha256').update(seed).digest('base64').slice(0, 22);
}

function detachNode(nodeId) {
    const parentId = data[nodeId]._parent.__id__;
    const parent = data[parentId];
    parent._children = parent._children.filter((entry) => entry.__id__ !== nodeId);
}

function attachNode(nodeId, parentId, index = null) {
    detachNode(nodeId);
    const parent = data[parentId];
    data[nodeId]._parent = { __id__: parentId };
    if (index === null || index >= parent._children.length) {
        parent._children.push({ __id__: nodeId });
    } else {
        parent._children.splice(index, 0, { __id__: nodeId });
    }
}

function addSpriteNode(parentId, name, options) {
    const nodeTemplate = structuredClone(data[nodeByName('Background')]);
    const transformTemplate = structuredClone(data[componentIndex(nodeByName('Background'), 'cc.UITransform')]);
    const spriteTemplate = structuredClone(data[componentIndex(nodeByName('Background'), 'cc.Sprite')]);
    const compPrefabTemplate = structuredClone(data[9]);
    const prefabInfoTemplate = structuredClone(data[10]);

    const nodeId = data.length;
    const transformId = nodeId + 1;
    const transformPrefabId = nodeId + 2;
    const prefabInfoId = nodeId + 3;
    const spriteId = nodeId + 4;
    const spritePrefabId = nodeId + 5;

    nodeTemplate._name = name;
    nodeTemplate._parent = { __id__: parentId };
    nodeTemplate._children = [];
    nodeTemplate._components = [{ __id__: transformId }, { __id__: spriteId }];
    nodeTemplate._prefab = { __id__: prefabInfoId };
    nodeTemplate._lpos = {
        __type__: 'cc.Vec3',
        x: options.position?.[0] ?? 0,
        y: options.position?.[1] ?? 0,
        z: 0,
    };
    nodeTemplate._active = options.active !== false;

    transformTemplate.node = { __id__: nodeId };
    transformTemplate._contentSize.width = options.size?.[0] ?? 128;
    transformTemplate._contentSize.height = options.size?.[1] ?? 128;
    transformTemplate.__prefab = { __id__: transformPrefabId };

    const transformPrefab = structuredClone(compPrefabTemplate);
    transformPrefab.fileId = stableFileId(`${name}:transform`);

    const prefabInfo = structuredClone(prefabInfoTemplate);
    prefabInfo.root = { __id__: 1 };
    prefabInfo.asset = { __id__: 0 };
    prefabInfo.fileId = stableFileId(`${name}:node`);

    spriteTemplate.node = { __id__: nodeId };
    spriteTemplate.__prefab = { __id__: spritePrefabId };
    spriteTemplate._spriteFrame = {
        __uuid__: options.frameUuid,
        __expectedType__: 'cc.SpriteFrame',
    };
    spriteTemplate._type = options.sliced ? 1 : 0;
    spriteTemplate._sizeMode = 0;
    spriteTemplate._color = options.color ?? color(255, 255, 255, 255);
    spriteTemplate._enabled = options.enabled !== false;

    const spritePrefab = structuredClone(compPrefabTemplate);
    spritePrefab.fileId = stableFileId(`${name}:sprite`);

    data.push(
        nodeTemplate,
        transformTemplate,
        transformPrefab,
        prefabInfo,
        spriteTemplate,
        spritePrefab,
    );
    const parent = data[parentId];
    const insertAt = options.insertAt ?? null;
    if (insertAt === null || insertAt >= parent._children.length) {
        parent._children.push({ __id__: nodeId });
    } else {
        parent._children.splice(insertAt, 0, { __id__: nodeId });
    }
    return nodeId;
}

function addLabelNode(parentId, name, options) {
    const templateNodeId = nodeByName('StatusLabel');
    const templateLabelId = componentIndex(templateNodeId, 'cc.Label');
    const nodeTemplate = structuredClone(data[templateNodeId]);
    const transformTemplate = structuredClone(data[componentIndex(templateNodeId, 'cc.UITransform')]);
    const labelTemplate = structuredClone(data[templateLabelId]);
    const compPrefabTemplate = structuredClone(data[9]);
    const prefabInfoTemplate = structuredClone(data[10]);

    const nodeId = data.length;
    const transformId = nodeId + 1;
    const transformPrefabId = nodeId + 2;
    const prefabInfoId = nodeId + 3;
    const labelId = nodeId + 4;
    const labelPrefabId = nodeId + 5;

    nodeTemplate._name = name;
    nodeTemplate._parent = { __id__: parentId };
    nodeTemplate._children = [];
    nodeTemplate._components = [{ __id__: transformId }, { __id__: labelId }];
    nodeTemplate._prefab = { __id__: prefabInfoId };
    nodeTemplate._active = options.active !== false;
    nodeTemplate._lpos = {
        __type__: 'cc.Vec3',
        x: options.position?.[0] ?? 0,
        y: options.position?.[1] ?? 0,
        z: 0,
    };

    transformTemplate.node = { __id__: nodeId };
    transformTemplate._contentSize.width = options.size?.[0] ?? 240;
    transformTemplate._contentSize.height = options.size?.[1] ?? 36;
    transformTemplate.__prefab = { __id__: transformPrefabId };

    const transformPrefab = structuredClone(compPrefabTemplate);
    transformPrefab.fileId = stableFileId(`${name}:transform`);

    const prefabInfo = structuredClone(prefabInfoTemplate);
    prefabInfo.root = { __id__: 1 };
    prefabInfo.asset = { __id__: 0 };
    prefabInfo.fileId = stableFileId(`${name}:node`);

    labelTemplate.node = { __id__: nodeId };
    labelTemplate.__prefab = { __id__: labelPrefabId };
    labelTemplate._string = options.text ?? '';
    labelTemplate._fontSize = options.fontSize ?? 16;
    labelTemplate._lineHeight = options.lineHeight ?? Math.round((options.fontSize ?? 16) * 1.3);
    labelTemplate._color = options.color ?? color(220, 232, 240);
    labelTemplate._horizontalAlign = options.align ?? 1;
    labelTemplate._verticalAlign = 1;
    labelTemplate._enableWrapText = options.wrap === true;
    labelTemplate._overflow = options.overflow ?? (options.wrap ? 1 : 0);
    labelTemplate._enableOutline = options.outline !== false;
    labelTemplate._outlineColor = color(3, 9, 15, 230);
    labelTemplate._outlineWidth = 1;

    const labelPrefab = structuredClone(compPrefabTemplate);
    labelPrefab.fileId = stableFileId(`${name}:label`);

    data.push(
        nodeTemplate,
        transformTemplate,
        transformPrefab,
        prefabInfo,
        labelTemplate,
        labelPrefab,
    );
    const parent = data[parentId];
    const insertAt = options.insertAt ?? null;
    if (insertAt === null || insertAt >= parent._children.length) {
        parent._children.push({ __id__: nodeId });
    } else {
        parent._children.splice(insertAt, 0, { __id__: nodeId });
    }
    return nodeId;
}

if (data.some((entry) => entry.__type__ === 'cc.Node' && entry._name === 'TopBarFrame')) {
    throw new Error('MainUI.prefab is already upgraded to main-hub v2');
}

const root = nodeByName('MainUI');
const background = nodeByName('Background');
const topBar = nodeByName('TopBar');
const titleLabel = nodeByName('TitleLabel');
const commanderLabel = nodeByName('CommanderLabel');
const walletLabel = nodeByName('WalletLabel');
const hullLabel = nodeByName('HullLabel');
const progressLabel = nodeByName('ProgressLabel');
const statusLabelNode = nodeByName('StatusLabel');
const leftNav = nodeByName('LeftNav');
const missionStrip = nodeByName('MissionStrip');
const missionLabel = nodeByName('MissionLabel');
const pathLabel = nodeByName('PathLabel');
const mechAnchor = nodeByName('MechAnchor');
const servicePanel = nodeByName('ServicePanel');
const serviceTitle = nodeByName('ServiceTitle');
const serviceHint = nodeByName('ServiceHint');
const repairButton = nodeByName('RepairButton');
const repairLabel = nodeByName('RepairLabel');
const supplyButton = nodeByName('SupplyButton');
const supplyLabel = nodeByName('SupplyLabel');
const upgradeButton = nodeByName('UpgradeButton');
const upgradeLabel = nodeByName('UpgradeLabel');
const deployButton = nodeByName('DeployButton');
const deployLabel = nodeByName('DeployLabel');
const progressPanel = nodeByName('ProgressPanel');
const mainProgressTrack = nodeByName('MainProgressTrack');
const mainProgressFill = nodeByName('MainProgressFill');
const arenaPanel = nodeByName('ArenaPanel');

// Background and top command bar.
setSprite(background, assets.background, {
    position: [0, 0],
    size: [1334, 750],
});
setNodePosition(topBar, 0, 332);
setSprite(topBar, assets.panel_fill_9slice, {
    sliced: true,
    size: [1310, 66],
});
const topBarFrame = addSpriteNode(topBar, 'TopBarFrame', {
    frameUuid: assets.panel_frame_9slice,
    size: [1310, 66],
    sliced: true,
    insertAt: 0,
});

attachNode(titleLabel, topBar);
attachNode(commanderLabel, topBar);
setLabel(titleLabel, {
    text: '开发机师',
    fontSize: 32,
    color: color(234, 243, 249),
    align: 0,
    size: [180, 44],
    position: [-543, -3],
    overflow: 2,
});
setLabel(commanderLabel, {
    text: '主城 / 作战指挥中心',
    fontSize: 17,
    color: color(124, 231, 255),
    align: 0,
    size: [240, 26],
    position: [-333, -4],
    overflow: 1,
});

const topStats = [
    ['Level', '指挥等级', 'Lv.01', -67, 160, color(124, 231, 255)],
    ['Progress', '主进度', '0%', 107, 140, color(124, 231, 255)],
    ['Metal', '金属', '0', 249, 120, color(255, 206, 105)],
    ['Crystal', '晶体', '0', 372, 90, color(124, 231, 255)],
    ['Hull', '完整度', '100%', 530, 150, color(128, 235, 172)],
];
const topStatNodes = [];
for (const [key, caption, value, x, width, valueColor] of topStats) {
    const captionNode = addLabelNode(topBar, `Top${key}Caption`, {
        text: caption,
        fontSize: 12,
        color: color(155, 180, 198),
        align: 0,
        size: [width, 18],
        position: [x, 12],
        overflow: 1,
    });
    const valueNode = addLabelNode(topBar, `Top${key}Value`, {
        text: value,
        fontSize: 19,
        color: valueColor,
        align: 0,
        size: [width, 28],
        position: [x, -12],
        overflow: 1,
    });
    topStatNodes.push(captionNode, valueNode);
}
for (const legacyLabel of [walletLabel, hullLabel, progressLabel]) {
    attachNode(legacyLabel, topBar);
    data[legacyLabel]._active = false;
}
data[topBar]._children = [
    topBarFrame,
    titleLabel,
    commanderLabel,
    ...topStatNodes,
    walletLabel,
    hullLabel,
    progressLabel,
].map((id) => ({ __id__: id }));

// Navigation: clean bases, selected glow as a separate child.
setNodePosition(leftNav, 0, 0);
setNodeSize(leftNav, 1334, 750);
setSprite(leftNav, assets.panel_fill_9slice, { enabled: false });
for (const hiddenName of ['SelectedNavLine', 'NavTitle', 'NavHint', 'NavCode']) {
    data[nodeByName(hiddenName)]._active = false;
}

const navItems = [
    ['CampaignButton', 'CampaignLabel', assets.nav_button_selected, 206, '主城战役', color(242, 249, 253)],
    ['HangarButton', 'HangarLabel', assets.nav_button_normal, 136, '机库', color(164, 188, 205)],
    ['ExpeditionButton', 'ExpeditionLabel', assets.nav_button_normal, 66, '探索', color(164, 188, 205)],
    ['ArenaButton', 'ArenaLabel', assets.nav_button_normal, -4, '竞技', color(164, 188, 205)],
];
for (const [buttonName, labelName, frame, y, text, labelColor] of navItems) {
    const button = nodeByName(buttonName);
    setSprite(button, frame, {
        sliced: true,
        size: [170, 56],
        position: [-562, y],
    });
    setLabel(nodeByName(labelName), {
        text,
        fontSize: 18,
        color: labelColor,
        align: 1,
        size: [150, 44],
        position: [0, 0],
    });
}
const campaignButton = nodeByName('CampaignButton');
addSpriteNode(leftNav, 'NavGlow', {
    frameUuid: assets.glow_cyan_9slice,
    size: [190, 68],
    position: [-562, 206],
    sliced: true,
    color: color(255, 255, 255, 190),
    insertAt: 0,
});

// Right mission panel.
setSprite(servicePanel, assets.panel_fill_9slice, {
    sliced: true,
    size: [244, 454],
    position: [524, 44],
});
const missionPanelFrame = addSpriteNode(servicePanel, 'MissionPanelFrame', {
    frameUuid: assets.mission_panel_frame_9slice,
    size: [244, 454],
    sliced: true,
    insertAt: 0,
});
const missionPreviewBorder = addSpriteNode(servicePanel, 'MissionPreviewBorder', {
    frameUuid: assets.progress_fill_cyan_9slice,
    size: [202, 112],
    position: [0, 125],
    sliced: true,
    insertAt: 1,
});
const missionPreview = addSpriteNode(servicePanel, 'MissionPreview', {
    frameUuid: assets.ground,
    size: [198, 108],
    position: [0, 125],
    insertAt: 2,
});
setLabel(serviceTitle, {
    text: '当前任务',
    fontSize: 19,
    color: color(112, 220, 247),
    align: 0,
    size: [140, 30],
    position: [-30, 201],
    overflow: 1,
});
attachNode(statusLabelNode, root);
setLabel(statusLabelNode, {
    text: '基地在线',
    fontSize: 14,
    color: color(167, 190, 205),
    align: 1,
    wrap: false,
    size: [700, 28],
    position: [-180, -342],
});
data[statusLabelNode]._active = false;
data[serviceHint]._active = false;

for (const [buttonName, labelName, frame, x, text, stateText] of [
    ['SupplyButton', 'SupplyLabel', assets.icon_button_supply_48, 208, '补给', '40金+1晶'],
    ['RepairButton', 'RepairLabel', assets.icon_button_repair_48, 281, '维修', '已完好'],
    ['UpgradeButton', 'UpgradeLabel', assets.icon_button_upgrade_48, 354, '升级', '缺100金2晶'],
]) {
    const button = nodeByName(buttonName);
    setSprite(button, frame, {
        size: [48, 48],
        position: [x, -299],
    });
    setLabel(nodeByName(labelName), {
        text,
        fontSize: 12,
        color: color(165, 190, 207),
        align: 1,
        size: [72, 20],
        position: [0, -40],
    });
    addLabelNode(button, `${buttonName.replace(/Button$/, '')}StateLabel`, {
        text: stateText,
        fontSize: 10,
        color: color(155, 180, 198),
        align: 1,
        size: [116, 16],
        position: [0, -57],
        overflow: 1,
    });
    attachNode(button, root);
}

const warehouseButton = addSpriteNode(root, 'WarehouseButton', {
    frameUuid: assets.icon_button_warehouse_48,
    size: [48, 48],
    position: [135, -299],
});
addLabelNode(warehouseButton, 'WarehouseLabel', {
    text: '仓库',
    fontSize: 12,
    color: color(165, 190, 207),
    align: 1,
    size: [72, 20],
    position: [0, -40],
});
addLabelNode(warehouseButton, 'WarehouseStateLabel', {
    text: '物资',
    fontSize: 10,
    color: color(155, 180, 198),
    align: 1,
    size: [116, 16],
    position: [0, -57],
    overflow: 1,
});
addSpriteNode(warehouseButton, 'WarehouseDot', {
    frameUuid: assets.warehouseDot,
    size: [10, 10],
    position: [20, 20],
    color: color(255, 106, 106, 255),
    active: false,
});

// MissionStrip becomes the task list inside the right panel.
attachNode(missionStrip, servicePanel);
setSprite(missionStrip, assets.panel_fill_9slice, { enabled: false });
setNodePosition(missionStrip, 0, 0);
setNodeSize(missionStrip, 220, 210);
setLabel(missionLabel, {
    text: '1-1 公路检查站',
    fontSize: 20,
    color: color(238, 245, 251),
    align: 0,
    size: [198, 28],
    position: [0, 43],
    overflow: 1,
});
data[pathLabel]._active = false;

const missionTaskRow1 = addSpriteNode(missionStrip, 'MissionTaskRow1', {
    frameUuid: assets.task_row_selected_9slice,
    size: [198, 38],
    position: [0, -4],
    sliced: true,
});
addLabelNode(missionTaskRow1, 'MissionTaskRow1Label', {
    text: '消灭检查站驻军 (0/1)',
    fontSize: 13,
    color: color(236, 247, 252),
    align: 0,
    size: [174, 32],
    position: [5, 0],
    overflow: 2,
});
const missionTaskRow2 = addSpriteNode(missionStrip, 'MissionTaskRow2', {
    frameUuid: assets.task_row_normal_9slice,
    size: [198, 38],
    position: [0, -50],
    sliced: true,
});
addLabelNode(missionTaskRow2, 'MissionTaskRow2Label', {
    text: '可选：消灭侧翼巡逻队 (0/1)',
    fontSize: 13,
    color: color(205, 228, 232),
    align: 0,
    size: [174, 32],
    position: [5, 0],
    overflow: 2,
});
const missionTaskRow3 = addSpriteNode(missionStrip, 'MissionTaskRow3', {
    frameUuid: assets.task_row_normal_9slice,
    size: [198, 29],
    position: [0, -32],
    sliced: true,
    active: false,
});
addLabelNode(missionTaskRow3, 'MissionTaskRow3Label', {
    text: '另有任务目标',
    fontSize: 12,
    color: color(185, 210, 220),
    align: 0,
    size: [174, 25],
    position: [5, 0],
    overflow: 2,
});
data[missionStrip]._children = [
    missionLabel,
    missionTaskRow1,
    missionTaskRow2,
    missionTaskRow3,
    pathLabel,
].map((id) => ({ __id__: id }));

const missionProgressPlate = addSpriteNode(servicePanel, 'MissionProgressPlate', {
    frameUuid: assets.progress_label_plate_9slice,
    size: [104, 26],
    position: [-46, -104],
    sliced: true,
});
const missionProgressTitle = addLabelNode(servicePanel, 'MissionProgressTitle', {
    text: '当前进度',
    fontSize: 13,
    color: color(155, 180, 198),
    align: 1,
    size: [104, 26],
    position: [-46, -104],
    overflow: 1,
});
attachNode(mainProgressTrack, servicePanel);
setSprite(mainProgressTrack, assets.progress_track_9slice, {
    sliced: true,
    size: [198, 20],
    position: [0, -139],
});
setSprite(mainProgressFill, assets.progress_fill_cyan_9slice, {
    sliced: true,
    size: [190, 12],
    position: [-95, 0],
});
setNodeAnchor(mainProgressFill, 0, 0.5);
const progressComponent = data[componentIndex(mainProgressTrack, 'cc.ProgressBar')];
progressComponent._totalLength = 190;
progressComponent._progress = 0;
const missionProgressValue = addLabelNode(servicePanel, 'MissionProgressValue', {
    text: '0 / 2',
    fontSize: 13,
    color: color(234, 243, 249),
    align: 1,
    size: [120, 20],
    position: [0, -139],
    overflow: 1,
});
const missionRewardTitle = addLabelNode(servicePanel, 'MissionRewardTitle', {
    text: '首次通关奖励',
    fontSize: 12,
    color: color(155, 180, 198),
    align: 0,
    size: [198, 20],
    position: [0, -171],
    overflow: 1,
});
const missionRewardValue = addLabelNode(servicePanel, 'MissionRewardValue', {
    text: '金属 +80   晶体 +2',
    fontSize: 14,
    color: color(255, 206, 105),
    align: 0,
    size: [198, 20],
    position: [0, -193],
    overflow: 1,
});
data[servicePanel]._children = [
    missionPanelFrame,
    missionPreviewBorder,
    missionPreview,
    serviceTitle,
    missionStrip,
    missionProgressPlate,
    missionProgressTitle,
    mainProgressTrack,
    missionProgressValue,
    missionRewardTitle,
    missionRewardValue,
    serviceHint,
].map((id) => ({ __id__: id }));

// Bottom action button and separate glow.
setSprite(deployButton, assets.button_primary, {
    sliced: true,
    size: [208, 58],
    position: [514, -322],
});
setLabel(deployLabel, {
    text: '出击',
    fontSize: 25,
    color: color(35, 24, 13),
    align: 1,
    size: [190, 48],
    position: [0, 0],
});
const deployGlow = addSpriteNode(root, 'DeployGlow', {
    frameUuid: assets.glow_orange_9slice,
    size: [224, 70],
    position: [514, -322],
    sliced: true,
    color: color(255, 255, 255, 185),
});

// The legacy progress overlay remains hidden; current mission progress now
// lives directly inside the right-hand mission panel.
data[progressPanel]._active = false;
setSprite(progressPanel, assets.panel_fill_9slice, { enabled: false });

// The arena panel remains an overlay but shares the same frame language.
setSprite(arenaPanel, assets.panel_fill_9slice, {
    sliced: true,
    size: [780, 318],
});
addSpriteNode(arenaPanel, 'ArenaPanelFrame', {
    frameUuid: assets.mission_panel_frame_9slice,
    size: [780, 318],
    sliced: true,
    insertAt: 0,
});

// Hide the old main-hub mech. The hangar remains the mech presentation page.
data[mechAnchor]._active = false;

// Explicit root order guarantees backgrounds render before labels and panels.
data[root]._children = [
    background,
    topBar,
    leftNav,
    servicePanel,
    warehouseButton,
    supplyButton,
    repairButton,
    upgradeButton,
    deployGlow,
    deployButton,
    progressPanel,
    arenaPanel,
    statusLabelNode,
    mechAnchor,
].map((id) => ({ __id__: id }));

fs.writeFileSync(prefabPath, `${JSON.stringify(data, null, 2)}\n`);
console.log(`Upgraded ${prefabPath}`);
console.log(`Sprites: ${Object.keys(assets).length}`);
