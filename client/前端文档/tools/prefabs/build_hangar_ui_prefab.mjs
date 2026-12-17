#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const mainTemplatePath = path.join(
    projectRoot,
    'assets/resources/ui/MainUI/MainUI.prefab',
);
const hangarPath = path.join(
    projectRoot,
    'assets/resources/ui/HangarUI/HangarUI.prefab',
);
const uiRoot = path.join(projectRoot, 'assets/resources/ui');
const hubRoot = path.join(uiRoot, 'MainHubV2');

const mainTemplate = JSON.parse(fs.readFileSync(mainTemplatePath, 'utf8'));
const currentHangar = JSON.parse(fs.readFileSync(hangarPath, 'utf8'));
const customTemplate = currentHangar.find(
    (entry) => typeof entry.__type__ === 'string'
        && !entry.__type__.startsWith('cc.'),
);
if (!customTemplate) {
    throw new Error('HangarUI.prefab 缺少 HangarScreenPrefab 脚本组件模板');
}

const nodeTemplate = mainTemplate.find(
    (entry) => entry.__type__ === 'cc.Node' && entry._name === 'Background',
);
const transformTemplate = mainTemplate.find(
    (entry) => entry.__type__ === 'cc.UITransform'
        && entry.node?.__id__ === mainTemplate.indexOf(nodeTemplate),
);
const spriteTemplate = mainTemplate.find(
    (entry) => entry.__type__ === 'cc.Sprite',
);
const labelNodeTemplate = mainTemplate.find(
    (entry) => entry.__type__ === 'cc.Node' && entry._name === 'TitleLabel',
);
const labelTemplate = mainTemplate.find(
    (entry) => entry.__type__ === 'cc.Label'
        && entry.node?.__id__ === mainTemplate.indexOf(labelNodeTemplate),
);
const compPrefabTemplate = mainTemplate.find(
    (entry) => entry.__type__ === 'cc.CompPrefabInfo',
);
const prefabInfoTemplate = mainTemplate.find(
    (entry) => entry.__type__ === 'cc.PrefabInfo',
);

function spriteFrameUuid(metaPath) {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const frame = Object.values(meta.subMetas ?? {})
        .find((entry) => entry.importer === 'sprite-frame');
    if (!frame) {
        throw new Error(`No sprite-frame meta: ${metaPath}`);
    }
    return frame.uuid;
}

function color(r, g, b, a = 255) {
    return { __type__: 'cc.Color', r, g, b, a };
}

function stableFileId(seed) {
    return crypto.createHash('sha256').update(seed).digest('base64').slice(0, 22);
}

const assets = {
    panelFill: spriteFrameUuid(path.join(hubRoot, 'panel_fill_9slice.png.meta')),
    panelFrame: spriteFrameUuid(path.join(hubRoot, 'panel_frame_9slice.png.meta')),
    missionFrame: spriteFrameUuid(path.join(hubRoot, 'mission_panel_frame_9slice.png.meta')),
    glow: spriteFrameUuid(path.join(hubRoot, 'glow_cyan_9slice.png.meta')),
    tabNormal: spriteFrameUuid(path.join(hubRoot, 'tab_normal_9slice.png.meta')),
    tabSelected: spriteFrameUuid(path.join(hubRoot, 'tab_selected_9slice.png.meta')),
    cardNormal: spriteFrameUuid(path.join(hubRoot, 'stage_card_normal_9slice.png.meta')),
    buttonSecondary: spriteFrameUuid(path.join(hubRoot, 'button_secondary.png.meta')),
    buttonPrimary: spriteFrameUuid(path.join(hubRoot, 'button_primary.png.meta')),
    lock: spriteFrameUuid(path.join(hubRoot, 'icon_lock_32.png.meta')),
    taskRowNormal: spriteFrameUuid(path.join(hubRoot, 'task_row_normal_9slice.png.meta')),
    itemSlot: spriteFrameUuid(path.join(hubRoot, 'item_slot_20.png.meta')),
};

const prefabAsset = structuredClone(mainTemplate[0]);
prefabAsset._name = 'HangarUI';
const data = [prefabAsset];
const nodeIds = new Map();
const labelComponentIds = new Map();

function addNode(parentId, name, options = {}) {
    const nodeId = data.length;
    const node = structuredClone(nodeTemplate);
    node._name = name;
    node._parent = parentId === null ? null : { __id__: parentId };
    node._children = [];
    node._components = [];
    node._active = options.active !== false;
    node._prefab = { __id__: nodeId + 3 };
    node._lpos = {
        __type__: 'cc.Vec3',
        x: options.position?.[0] ?? 0,
        y: options.position?.[1] ?? 0,
        z: 0,
    };
    node._lscale = {
        __type__: 'cc.Vec3',
        x: options.scale?.[0] ?? 1,
        y: options.scale?.[1] ?? 1,
        z: 1,
    };

    const transform = structuredClone(transformTemplate);
    transform.node = { __id__: nodeId };
    transform._contentSize.width = options.size?.[0] ?? 100;
    transform._contentSize.height = options.size?.[1] ?? 100;
    transform.__prefab = { __id__: nodeId + 2 };

    const transformPrefab = structuredClone(compPrefabTemplate);
    transformPrefab.fileId = stableFileId(`${name}:transform`);
    const prefabInfo = structuredClone(prefabInfoTemplate);
    prefabInfo.root = { __id__: 1 };
    prefabInfo.asset = { __id__: 0 };
    prefabInfo.fileId = stableFileId(`${name}:node`);
    node._components.push({ __id__: nodeId + 1 });
    data.push(node, transform, transformPrefab, prefabInfo);
    nodeIds.set(name, nodeId);

    if (options.sprite !== undefined) {
        const spriteId = data.length;
        const sprite = structuredClone(spriteTemplate);
        sprite.node = { __id__: nodeId };
        sprite.__prefab = { __id__: spriteId + 1 };
        sprite._spriteFrame = options.sprite.frame
            ? {
                __uuid__: options.sprite.frame,
                __expectedType__: 'cc.SpriteFrame',
            }
            : null;
        sprite._type = options.sprite.sliced ? 1 : 0;
        sprite._sizeMode = 0;
        sprite._color = options.sprite.color ?? color(255, 255, 255, 255);
        sprite._enabled = options.sprite.enabled !== false;
        const spritePrefab = structuredClone(compPrefabTemplate);
        spritePrefab.fileId = stableFileId(`${name}:sprite`);
        data.push(sprite, spritePrefab);
        node._components.push({ __id__: spriteId });
    }

    if (options.label) {
        const labelId = data.length;
        const label = structuredClone(labelTemplate);
        label.node = { __id__: nodeId };
        label.__prefab = { __id__: labelId + 1 };
        label._string = options.label.text ?? '';
        label._fontSize = options.label.fontSize ?? 16;
        label._lineHeight = options.label.lineHeight
            ?? Math.round((options.label.fontSize ?? 16) * 1.35);
        label._color = options.label.color ?? color(234, 243, 249);
        label._horizontalAlign = options.label.align ?? 1;
        label._verticalAlign = 1;
        label._enableWrapText = options.label.wrap === true;
        label._overflow = options.label.overflow ?? 1;
        label._enableOutline = options.label.outline !== false;
        label._outlineColor = color(3, 9, 15, 230);
        label._outlineWidth = 1;
        const labelPrefab = structuredClone(compPrefabTemplate);
        labelPrefab.fileId = stableFileId(`${name}:label`);
        data.push(label, labelPrefab);
        node._components.push({ __id__: labelId });
        labelComponentIds.set(name, labelId);
    }

    if (parentId !== null) {
        data[parentId]._children.push({ __id__: nodeId });
    }
    return nodeId;
}

const root = addNode(null, 'HangarUI', { size: [1334, 750] });
addNode(root, 'BaseFill', {
    size: [1334, 750],
    sprite: { frame: assets.panelFill, sliced: true },
});

const topBar = addNode(root, 'TopBar', {
    size: [1302, 54],
    position: [0, 336],
});
addNode(topBar, 'TopFill', {
    size: [1302, 54],
    sprite: { frame: assets.panelFill, sliced: true },
});
addNode(topBar, 'TopFrame', {
    size: [1302, 54],
    sprite: { frame: assets.panelFrame, sliced: true },
});
addNode(topBar, 'TitleLabel', {
    size: [300, 34],
    position: [-485, 0],
    label: {
        text: '机库 / 装配中心',
        fontSize: 22,
        color: color(124, 231, 255),
        align: 0,
    },
});
addNode(topBar, 'BlueprintLabel', {
    size: [560, 28],
    position: [350, 0],
    label: {
        text: 'P0 标准主机甲',
        fontSize: 15,
        color: color(205, 228, 232),
        align: 2,
    },
});

const leftColumn = addNode(root, 'LeftColumn', {
    size: [220, 600],
    position: [-541, 0],
});
addNode(leftColumn, 'LeftFill', {
    size: [220, 600],
    sprite: { frame: assets.panelFill, sliced: true },
});
addNode(leftColumn, 'LeftFrame', {
    size: [220, 600],
    sprite: { frame: assets.missionFrame, sliced: true },
});
addNode(leftColumn, 'ColumnTitle', {
    size: [188, 26],
    position: [0, 268],
    label: {
        text: '机体部位',
        fontSize: 17,
        color: color(124, 231, 255),
        align: 0,
    },
});
const slotNodes = [];
for (const [name, text, y] of [
    ['CoreButton', '核心', 202],
    ['UpperButton', '上身', 120],
    ['LowerButton', '下身', 38],
    ['PrimaryButton', '主武器', -44],
    ['SecondaryButton', '副武器', -126],
    ['AuxButton', '辅助', -208],
]) {
    const button = addNode(leftColumn, name, {
        size: [188, 72],
        position: [0, y],
        sprite: { frame: assets.tabNormal, sliced: true },
    });
    addNode(button, 'Highlight', {
        size: [188, 72],
        active: false,
        sprite: { frame: assets.tabSelected, sliced: true },
    });
    addNode(button, 'Label', {
        size: [80, 22],
        position: [-44, 18],
        label: {
            text,
            fontSize: 14,
            color: color(205, 228, 232),
            align: 0,
        },
    });
    addNode(button, 'PartLabel', {
        size: [126, 20],
        position: [-21, -9],
        label: {
            text: '未选择',
            fontSize: 11,
            color: color(155, 180, 198),
            align: 0,
            overflow: 2,
        },
    });
    addNode(button, 'LevelLabel', {
        size: [44, 18],
        position: [64, 19],
        label: {
            text: 'Lv.1',
            fontSize: 11,
            color: color(124, 231, 255),
            align: 2,
        },
    });
    addNode(button, 'SocketLabel', {
        size: [36, 16],
        position: [66, -10],
        label: {
            text: 'A×B×',
            fontSize: 10,
            color: color(155, 180, 198),
            align: 2,
        },
    });
    slotNodes.push(button);
}
addNode(leftColumn, 'SlotHint', {
    size: [188, 20],
    position: [0, -270],
    label: {
        text: '点击槽位切换部件',
        fontSize: 10,
        color: color(155, 180, 198),
    },
});

const previewPanel = addNode(root, 'PreviewPanel', {
    size: [596, 600],
    position: [-125, 0],
});
addNode(previewPanel, 'PreviewFill', {
    size: [596, 600],
    sprite: { frame: assets.panelFill, sliced: true },
});
addNode(previewPanel, 'PreviewFrame', {
    size: [596, 600],
    sprite: { frame: assets.missionFrame, sliced: true },
});
addNode(previewPanel, 'PreviewTitle', {
    size: [220, 26],
    position: [-168, 272],
    label: {
        text: '主机甲展示',
        fontSize: 17,
        color: color(124, 231, 255),
        align: 0,
    },
});
addNode(previewPanel, 'PreviewGlow', {
    size: [520, 380],
    position: [0, -10],
    sprite: {
        frame: assets.glow,
        sliced: true,
        color: color(255, 255, 255, 145),
    },
});
addNode(previewPanel, 'PreviewAnchor', {
    size: [560, 480],
    position: [0, 10],
});
addNode(previewPanel, 'PreviewHint', {
    size: [420, 20],
    position: [0, -274],
    label: {
        text: '部件品质、等阶与芯片已计入出击属性',
        fontSize: 11,
        color: color(155, 180, 198),
    },
});

const rightPanel = addNode(root, 'RightPanel', {
    size: [470, 600],
    position: [416, 0],
});
addNode(rightPanel, 'RightFill', {
    size: [470, 600],
    sprite: { frame: assets.panelFill, sliced: true },
});
addNode(rightPanel, 'RightFrame', {
    size: [470, 600],
    sprite: { frame: assets.missionFrame, sliced: true },
});
addNode(rightPanel, 'SlotLabel', {
    size: [420, 24],
    position: [0, 276],
    label: {
        text: '当前槽位：核心',
        fontSize: 14,
        color: color(124, 231, 255),
        align: 0,
    },
});
addNode(rightPanel, 'PartLabel', {
    size: [420, 30],
    position: [0, 246],
    label: {
        text: 'R2 高功率反应堆',
        fontSize: 22,
        color: color(234, 243, 249),
        align: 0,
        overflow: 2,
    },
});
addNode(rightPanel, 'StatsLabel', {
    size: [420, 48],
    position: [0, 198],
    label: {
        text: '耐久 430  装甲 34  重量 142\n速度 3.2  火力 82\n能源 32/65  回能 6',
        fontSize: 11,
        lineHeight: 17,
        color: color(205, 228, 232),
        align: 0,
    },
});
const tabRow = addNode(rightPanel, 'TabRow', {
    size: [420, 40],
    position: [0, 150],
});
for (const [name, text, x, active] of [
    ['TabParts', '部件', -139, true],
    ['TabUpgrade', '强化', 0, false],
    ['TabChips', '芯片', 139, false],
]) {
    const tab = addNode(tabRow, name, {
        size: [132, 38],
        position: [x, 0],
        sprite: { frame: assets.tabNormal, sliced: true },
    });
    addNode(tab, 'Highlight', {
        size: [132, 38],
        active,
        sprite: { frame: assets.tabSelected, sliced: true },
    });
    addNode(tab, 'Label', {
        size: [116, 26],
        label: {
            text,
            fontSize: 15,
            color: color(205, 228, 232),
        },
    });
}

const partsTab = addNode(rightPanel, 'PartsTab', {
    size: [430, 300],
    position: [0, -35],
});
addNode(partsTab, 'CandidateLabel', {
    size: [420, 20],
    position: [0, 130],
    label: {
        text: '候选 1/2',
        fontSize: 12,
        color: color(155, 180, 198),
        align: 0,
    },
});
const candidateRow = addNode(partsTab, 'CandidateRow', {
    size: [420, 112],
    position: [0, 62],
});
for (let index = 1; index <= 3; index += 1) {
    const card = addNode(candidateRow, `CandidateCard${index}`, {
        size: [132, 104],
        position: [-136 + (index - 1) * 136, 0],
    });
    addNode(card, 'CandidateGlow', {
        size: [144, 116],
        active: false,
        sprite: {
            frame: assets.glow,
            sliced: true,
            color: color(255, 255, 255, 175),
        },
    });
    addNode(card, 'CardBg', {
        size: [132, 104],
        sprite: { frame: assets.cardNormal, sliced: true },
    });
    addNode(card, 'CardSlot', {
        size: [52, 52],
        position: [0, 24],
        sprite: { frame: assets.itemSlot },
    });
    addNode(card, 'CardIcon', {
        size: [50, 50],
        position: [0, 24],
        sprite: { frame: null },
    });
    addNode(card, 'CardName', {
        size: [122, 18],
        position: [0, -8],
        label: {
            text: '部件',
            fontSize: 12,
            color: color(238, 245, 251),
            overflow: 2,
        },
    });
    addNode(card, 'CardMeta', {
        size: [122, 16],
        position: [0, -21],
        label: {
            text: '制式 I · 接口1 · 可替换',
            fontSize: 9,
            color: color(155, 180, 198),
            overflow: 2,
        },
    });
    addNode(card, 'CardStats', {
        size: [122, 14],
        position: [0, -39],
        label: {
            text: '耐久 0 · 装甲 0',
            fontSize: 9,
            color: color(205, 228, 232),
            overflow: 2,
        },
    });
    addNode(card, 'LockIcon', {
        size: [18, 18],
        position: [52, 40],
        active: false,
        sprite: { frame: assets.lock },
    });
}
const partDetail = addNode(partsTab, 'PartDetailPanel', {
    size: [400, 116],
    position: [0, -42],
    active: false,
    sprite: { frame: assets.panelFill, sliced: true },
});
addNode(partDetail, 'Title', {
    size: [360, 18],
    position: [0, 40],
    label: {
        text: '候选部件',
        fontSize: 11,
        color: color(238, 245, 251),
        align: 0,
    },
});
addNode(partDetail, 'Meta', {
    size: [360, 16],
    position: [0, 26],
    label: {
        text: 'M 型 · TURRET',
        fontSize: 9,
        color: color(124, 231, 255),
        align: 0,
    },
});
addNode(partDetail, 'Stats', {
    size: [360, 16],
    position: [0, 12],
    label: {
        text: '耐久 0 · 装甲 0',
        fontSize: 9,
        color: color(205, 228, 232),
        align: 0,
    },
});
addNode(partDetail, 'Reason', {
    size: [360, 24],
    position: [0, -8],
    label: {
        text: '',
        fontSize: 10,
        color: color(155, 180, 198),
        align: 0,
        wrap: true,
        overflow: 1,
    },
});
const confirmPartButton = addNode(partDetail, 'ConfirmButton', {
    size: [150, 26],
    position: [-96, -42],
    sprite: { frame: assets.buttonPrimary, sliced: true },
});
addNode(confirmPartButton, 'Label', {
    size: [136, 20],
    label: {
        text: '替换当前部件',
        fontSize: 11,
        color: color(35, 24, 13),
        outline: false,
    },
});
const cancelPartButton = addNode(partDetail, 'CancelButton', {
    size: [110, 26],
    position: [70, -42],
    sprite: { frame: assets.buttonSecondary, sliced: true },
});
addNode(cancelPartButton, 'Label', {
    size: [96, 20],
    label: {
        text: '取消',
        fontSize: 11,
        color: color(205, 228, 232),
    },
});
addNode(partsTab, 'DeltaPositiveLabel', {
    size: [420, 22],
    position: [0, -12],
    label: {
        text: '切换部件后显示属性变化',
        fontSize: 13,
        color: color(155, 180, 198),
        align: 0,
    },
});
addNode(partsTab, 'DeltaNegativeLabel', {
    size: [420, 22],
    position: [0, -38],
    label: {
        text: '',
        fontSize: 13,
        color: color(255, 180, 96),
        align: 0,
    },
});
addNode(partsTab, 'PartsHint', {
    size: [420, 20],
    position: [0, -132],
    label: {
        text: '点击图标查看详情，确认后替换当前部件',
        fontSize: 11,
        color: color(155, 180, 198),
    },
});

const upgradeTab = addNode(rightPanel, 'UpgradeTab', {
    size: [430, 300],
    position: [0, -35],
    active: false,
});
addNode(upgradeTab, 'UpgradeLevelLabel', {
    size: [420, 28],
    position: [0, 112],
    label: {
        text: '核心槽当前等级 Lv.1',
        fontSize: 18,
        color: color(238, 245, 251),
        align: 0,
    },
});
addNode(upgradeTab, 'UpgradePipsLabel', {
    size: [420, 24],
    position: [0, 78],
    label: {
        text: '强化对当前槽位全部部件生效 · Lv.3 槽A · Lv.5 槽B',
        fontSize: 11,
        color: color(124, 231, 255),
        align: 0,
    },
});
addNode(upgradeTab, 'UpgradeNextLabel', {
    size: [420, 22],
    position: [0, 42],
    label: {
        text: '下一等级 Lv.2',
        fontSize: 13,
        color: color(155, 180, 198),
        align: 0,
    },
});
addNode(upgradeTab, 'UpgradeDeltaPositive', {
    size: [420, 22],
    position: [0, 6],
    label: {
        text: '',
        fontSize: 13,
        color: color(128, 235, 172),
        align: 0,
    },
});
addNode(upgradeTab, 'UpgradeDeltaNegative', {
    size: [420, 22],
    position: [0, -18],
    label: {
        text: '',
        fontSize: 13,
        color: color(255, 180, 96),
        align: 0,
    },
});
addNode(upgradeTab, 'UpgradeCostLabel', {
    size: [420, 24],
    position: [0, -58],
    label: {
        text: '金属 40 · 校准芯片 1',
        fontSize: 14,
        color: color(234, 243, 249),
        align: 0,
    },
});
addNode(upgradeTab, 'UpgradeReasonLabel', {
    size: [420, 20],
    position: [0, -86],
    label: {
        text: '',
        fontSize: 11,
        color: color(155, 180, 198),
        align: 0,
    },
});
const upgradeButton = addNode(upgradeTab, 'UpgradeButton', {
    size: [200, 48],
    position: [0, -122],
    sprite: { frame: assets.buttonPrimary, sliced: true },
});
addNode(upgradeButton, 'Label', {
    size: [180, 32],
    label: {
        text: '强化',
        fontSize: 18,
        color: color(35, 24, 13),
        outline: false,
    },
});

const chipsTab = addNode(rightPanel, 'ChipsTab', {
    size: [430, 300],
    position: [0, -35],
    active: false,
});
for (const [name, labelText, x] of [
    ['Socket0', '芯片槽 A', -104],
    ['Socket1', '芯片槽 B', 104],
]) {
    const socket = addNode(chipsTab, name, {
        size: [172, 68],
        position: [x, 104],
        sprite: { frame: assets.cardNormal, sliced: true },
    });
    addNode(socket, 'Highlight', {
        size: [172, 68],
        active: false,
        sprite: { frame: assets.tabSelected, sliced: true },
    });
    addNode(socket, 'SocketName', {
        size: [150, 20],
        position: [0, 14],
        label: {
            text: labelText,
            fontSize: 13,
            color: color(124, 231, 255),
        },
    });
    addNode(socket, 'SocketChip', {
        size: [150, 22],
        position: [0, -13],
        label: {
            text: 'Lv.3 解锁',
            fontSize: 12,
            color: color(205, 228, 232),
        },
    });
}
const removeChipButton = addNode(chipsTab, 'RemoveChipButton', {
    size: [170, 28],
    position: [105, -134],
    sprite: { frame: assets.buttonSecondary, sliced: true },
});
addNode(removeChipButton, 'Label', {
    size: [150, 20],
    label: {
        text: '卸下',
        fontSize: 12,
        color: color(205, 228, 232),
    },
});
const confirmChipButton = addNode(chipsTab, 'ConfirmChipButton', {
    size: [170, 28],
    position: [-105, -134],
    sprite: { frame: assets.buttonPrimary, sliced: true },
});
addNode(confirmChipButton, 'Label', {
    size: [150, 20],
    label: {
        text: '选择芯片',
        fontSize: 12,
        color: color(35, 24, 13),
        outline: false,
    },
});
addNode(chipsTab, 'ChipHintLabel', {
    size: [420, 18],
    position: [0, 68],
    label: {
        text: '芯片槽 A · 当前：空槽',
        fontSize: 11,
        color: color(155, 180, 198),
        align: 0,
    },
});
addNode(chipsTab, 'ChipDetailIcon', {
    size: [58, 58],
    position: [-174, -68],
    sprite: { frame: null },
});
addNode(chipsTab, 'ChipDetailTitle', {
    size: [320, 18],
    position: [35, -36],
    label: {
        text: '选择下方芯片查看详情',
        fontSize: 13,
        color: color(238, 245, 251),
        align: 0,
        overflow: 2,
    },
});
addNode(chipsTab, 'ChipDetailMeta', {
    size: [320, 16],
    position: [35, -51],
    label: {
        text: '',
        fontSize: 10,
        color: color(124, 231, 255),
        align: 0,
    },
});
addNode(chipsTab, 'ChipDetailCurrent', {
    size: [320, 16],
    position: [35, -65],
    label: {
        text: '',
        fontSize: 10,
        color: color(205, 228, 232),
        align: 0,
        overflow: 2,
    },
});
addNode(chipsTab, 'ChipDeltaPositive', {
    size: [320, 16],
    position: [35, -80],
    label: {
        text: '',
        fontSize: 10,
        color: color(128, 235, 172),
        align: 0,
    },
});
addNode(chipsTab, 'ChipDeltaNegative', {
    size: [320, 16],
    position: [35, -94],
    label: {
        text: '',
        fontSize: 10,
        color: color(255, 180, 96),
        align: 0,
    },
});
addNode(chipsTab, 'ChipActionReason', {
    size: [320, 16],
    position: [35, -108],
    label: {
        text: '',
        fontSize: 10,
        color: color(255, 180, 96),
        align: 0,
    },
});
for (let index = 1; index <= 4; index += 1) {
    const column = (index - 1) % 2;
    const row = Math.floor((index - 1) / 2);
    const card = addNode(chipsTab, `ChipCard${index}`, {
        size: [188, 28],
        position: [-98 + column * 196, 40 - row * 30],
        sprite: { frame: assets.taskRowNormal, sliced: true },
    });
    addNode(card, 'ChipIcon', {
        size: [22, 22],
        position: [-83, 0],
        sprite: { frame: null },
    });
    addNode(card, 'ChipName', {
        size: [70, 22],
        position: [-35, 0],
        label: {
            text: '芯片',
            fontSize: 11,
            color: color(238, 245, 251),
            align: 0,
            overflow: 2,
        },
    });
    addNode(card, 'ChipValue', {
        size: [62, 20],
        position: [34, 0],
        label: {
            text: '+0',
            fontSize: 10,
            color: color(124, 231, 255),
        },
    });
    addNode(card, 'ChipCount', {
        size: [24, 20],
        position: [78, 0],
        label: {
            text: '×0',
            fontSize: 10,
            color: color(234, 243, 249),
            align: 2,
        },
    });
}
const chipPreviousButton = addNode(chipsTab, 'ChipPreviousButton', {
    size: [64, 24],
    position: [-150, -20],
    sprite: { frame: assets.tabNormal, sliced: true },
});
addNode(chipPreviousButton, 'Label', {
    size: [56, 18],
    label: {
        text: '上一页',
        fontSize: 10,
        color: color(205, 228, 232),
    },
});
addNode(chipsTab, 'ChipPageLabel', {
    size: [80, 20],
    position: [0, -20],
    label: {
        text: '1/1',
        fontSize: 11,
        color: color(124, 231, 255),
    },
});
const chipNextButton = addNode(chipsTab, 'ChipNextButton', {
    size: [64, 24],
    position: [150, -20],
    sprite: { frame: assets.tabNormal, sliced: true },
});
addNode(chipNextButton, 'Label', {
    size: [56, 18],
    label: {
        text: '下一页',
        fontSize: 10,
        color: color(205, 228, 232),
    },
});
addNode(chipsTab, 'ChipEmptyLabel', {
    size: [400, 30],
    position: [0, -78],
    active: false,
    label: {
        text: '当前部件暂无可用芯片',
        fontSize: 13,
        color: color(155, 180, 198),
    },
});
addNode(rightPanel, 'ValidationLabel', {
    size: [420, 36],
    position: [0, -218],
    label: {
        text: '蓝图合法',
        fontSize: 12,
        lineHeight: 16,
        color: color(125, 232, 183),
        align: 0,
        wrap: true,
    },
});
addNode(rightPanel, 'StatusLabel', {
    size: [420, 22],
    position: [0, -252],
    label: {
        text: '',
        fontSize: 12,
        color: color(155, 180, 198),
        align: 0,
    },
});

const bottomBar = addNode(root, 'BottomBar', {
    size: [1302, 54],
    position: [0, -336],
});
addNode(bottomBar, 'BottomFill', {
    size: [1302, 54],
    sprite: { frame: assets.panelFill, sliced: true },
});
addNode(bottomBar, 'BottomFrame', {
    size: [1302, 54],
    sprite: { frame: assets.panelFrame, sliced: true },
});
const mainButton = addNode(bottomBar, 'MainButton', {
    size: [150, 44],
    position: [-271, 0],
    sprite: { frame: assets.buttonSecondary, sliced: true },
});
addNode(mainButton, 'Label', {
    size: [134, 28],
    label: {
        text: '返回主城',
        fontSize: 15,
        color: color(205, 228, 232),
    },
});
const previousButton = addNode(bottomBar, 'PreviousButton', {
    size: [160, 44],
    position: [-100, 0],
    sprite: { frame: assets.buttonSecondary, sliced: true },
});
addNode(previousButton, 'Label', {
    size: [144, 28],
    label: {
        text: '上一部件',
        fontSize: 14,
        color: color(205, 228, 232),
    },
});
const nextButton = addNode(bottomBar, 'NextButton', {
    size: [160, 44],
    position: [76, 0],
    sprite: { frame: assets.buttonSecondary, sliced: true },
});
addNode(nextButton, 'Label', {
    size: [144, 28],
    label: {
        text: '下一部件',
        fontSize: 14,
        color: color(205, 228, 232),
    },
});
const saveButton = addNode(bottomBar, 'SaveButton', {
    size: [174, 44],
    position: [259, 0],
    sprite: { frame: assets.buttonPrimary, sliced: true },
});
addNode(saveButton, 'Label', {
    size: [158, 28],
    label: {
        text: '保存蓝图',
        fontSize: 15,
        color: color(35, 24, 13),
        outline: false,
    },
});

const customId = data.length;
const custom = structuredClone(customTemplate);
custom.node = { __id__: 1 };
custom.__prefab = { __id__: customId + 1 };
custom._id = '';
delete custom.battleButton;
const labelBindings = {
    blueprintLabel: 'BlueprintLabel',
    slotLabel: 'SlotLabel',
    partLabel: 'PartLabel',
    candidateLabel: 'CandidateLabel',
    statsLabel: 'StatsLabel',
    validationLabel: 'ValidationLabel',
    statusLabel: 'StatusLabel',
};
for (const [property, nodeName] of Object.entries(labelBindings)) {
    custom[property] = { __id__: labelComponentIds.get(nodeName) };
}
const nodeBindings = {
    previewAnchor: 'PreviewAnchor',
    coreButton: 'CoreButton',
    upperButton: 'UpperButton',
    lowerButton: 'LowerButton',
    primaryButton: 'PrimaryButton',
    secondaryButton: 'SecondaryButton',
    auxButton: 'AuxButton',
    previousButton: 'PreviousButton',
    nextButton: 'NextButton',
    saveButton: 'SaveButton',
    mainButton: 'MainButton',
};
for (const [property, nodeName] of Object.entries(nodeBindings)) {
    custom[property] = { __id__: nodeIds.get(nodeName) };
}
const customPrefab = structuredClone(compPrefabTemplate);
customPrefab.fileId = stableFileId('HangarUI:HangarScreenPrefab');
data.push(custom, customPrefab);
data[1]._components.push({ __id__: customId });

fs.writeFileSync(hangarPath, `${JSON.stringify(data, null, 2)}\n`);
console.log(`Built ${hangarPath}`);
