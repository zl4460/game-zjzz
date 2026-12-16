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
const mainUiRoot = path.join(uiRoot, 'MainUI');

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
    background: spriteFrameUuid(path.join(mainUiRoot, 'main_base_v2.png.meta')),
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

    if (options.sprite) {
        const spriteId = data.length;
        const sprite = structuredClone(spriteTemplate);
        sprite.node = { __id__: nodeId };
        sprite.__prefab = { __id__: spriteId + 1 };
        sprite._spriteFrame = {
            __uuid__: options.sprite.frame,
            __expectedType__: 'cc.SpriteFrame',
        };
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
addNode(root, 'Background', {
    size: [1334, 750],
    sprite: { frame: assets.background },
});
addNode(root, 'PreviewGlow', {
    size: [500, 360],
    position: [-310, 35],
    sprite: {
        frame: assets.glow,
        sliced: true,
        color: color(255, 255, 255, 115),
    },
});
addNode(root, 'PreviewAnchor', {
    size: [560, 500],
    position: [-310, 35],
});

const header = addNode(root, 'HeaderPanel', {
    size: [1270, 60],
    position: [0, 332],
});
addNode(header, 'HeaderFill', {
    size: [1270, 60],
    sprite: { frame: assets.panelFill, sliced: true },
});
addNode(header, 'HeaderFrame', {
    size: [1270, 60],
    sprite: { frame: assets.panelFrame, sliced: true },
});
addNode(header, 'TitleLabel', {
    size: [300, 34],
    position: [-461, 0],
    label: {
        text: '机库 / 装配中心',
        fontSize: 22,
        color: color(124, 231, 255),
        align: 0,
    },
});
addNode(header, 'BlueprintLabel', {
    size: [400, 28],
    position: [411, 0],
    label: {
        text: 'P0 标准主机甲',
        fontSize: 15,
        color: color(205, 228, 232),
        align: 2,
    },
});

const detail = addNode(root, 'DetailPanel', {
    size: [460, 480],
    position: [390, 25],
});
addNode(detail, 'DetailFill', {
    size: [460, 480],
    sprite: { frame: assets.panelFill, sliced: true },
});
addNode(detail, 'DetailFrame', {
    size: [460, 480],
    sprite: { frame: assets.missionFrame, sliced: true },
});
addNode(detail, 'SlotLabel', {
    size: [400, 26],
    position: [0, 205],
    label: {
        text: '当前槽位：核心',
        fontSize: 15,
        color: color(124, 231, 255),
        align: 0,
    },
});
addNode(detail, 'PartLabel', {
    size: [400, 36],
    position: [0, 169],
    label: {
        text: 'R2 高功率反应堆',
        fontSize: 22,
        color: color(234, 243, 249),
        align: 0,
        overflow: 2,
    },
});
addNode(detail, 'CandidateLabel', {
    size: [400, 20],
    position: [0, 141],
    label: {
        text: '候选 1/2',
        fontSize: 12,
        color: color(155, 180, 198),
        align: 0,
    },
});
addNode(detail, 'StatsLabel', {
    size: [400, 86],
    position: [0, 89],
    label: {
        text: '耐久 430    装甲 34\n重量 142    速度 3.2\n火力 82    能源 32/65',
        fontSize: 15,
        lineHeight: 25,
        color: color(205, 228, 232),
        align: 0,
    },
});
addNode(detail, 'DeltaPositiveLabel', {
    size: [400, 22],
    position: [0, 26],
    label: {
        text: '切换部件后显示属性变化',
        fontSize: 13,
        color: color(155, 180, 198),
        align: 0,
    },
});
addNode(detail, 'DeltaNegativeLabel', {
    size: [400, 22],
    position: [0, 2],
    label: {
        text: '',
        fontSize: 13,
        color: color(255, 180, 96),
        align: 0,
    },
});
addNode(detail, 'ValidationLabel', {
    size: [400, 36],
    position: [0, -43],
    label: {
        text: '蓝图合法',
        fontSize: 12,
        lineHeight: 16,
        color: color(125, 232, 183),
        align: 0,
        wrap: true,
    },
});
addNode(detail, 'StatusLabel', {
    size: [400, 22],
    position: [0, -74],
    label: {
        text: '',
        fontSize: 12,
        color: color(155, 180, 198),
        align: 0,
    },
});
const candidateRow = addNode(detail, 'CandidateRow', {
    size: [440, 112],
    position: [0, -142],
});
for (let index = 1; index <= 3; index += 1) {
    const card = addNode(candidateRow, `CandidateCard${index}`, {
        size: [140, 106],
        position: [-150 + (index - 1) * 150, 0],
    });
    addNode(card, 'CandidateGlow', {
        size: [154, 120],
        active: false,
        sprite: {
            frame: assets.glow,
            sliced: true,
            color: color(255, 255, 255, 175),
        },
    });
    addNode(card, 'CardBg', {
        size: [140, 106],
        sprite: { frame: assets.cardNormal, sliced: true },
    });
    addNode(card, 'CardName', {
        size: [126, 24],
        position: [0, 30],
        label: {
            text: '部件',
            fontSize: 13,
            color: color(238, 245, 251),
            align: 1,
            overflow: 2,
        },
    });
    addNode(card, 'CardMeta', {
        size: [126, 14],
        position: [0, 8],
        label: {
            text: '接口 Lv.1 · 已拥有',
            fontSize: 10,
            color: color(155, 180, 198),
        },
    });
    addNode(card, 'CardStats', {
        size: [126, 26],
        position: [0, -16],
        label: {
            text: '耐久 0 · 装甲 0',
            fontSize: 10,
            lineHeight: 13,
            color: color(205, 228, 232),
            wrap: true,
        },
    });
    addNode(card, 'CardState', {
        size: [126, 16],
        position: [0, -39],
        label: {
            text: '可装配',
            fontSize: 10,
            color: color(124, 231, 255),
        },
    });
    addNode(card, 'LockIcon', {
        size: [20, 20],
        position: [56, 39],
        active: false,
        sprite: { frame: assets.lock },
    });
}

const slotRow = addNode(root, 'SlotRow', {
    size: [960, 48],
    position: [0, -248],
});
for (const [name, text, x] of [
    ['CoreButton', '核心', -355],
    ['UpperButton', '上身', -213],
    ['LowerButton', '下身', -71],
    ['PrimaryButton', '主武器', 71],
    ['SecondaryButton', '副武器', 213],
    ['AuxButton', '辅助', 355],
]) {
    const button = addNode(slotRow, name, {
        size: [128, 42],
        position: [x, 0],
        sprite: { frame: assets.tabNormal, sliced: true },
    });
    addNode(button, 'Highlight', {
        size: [128, 42],
        active: false,
        sprite: { frame: assets.tabSelected, sliced: true },
    });
    addNode(button, 'Label', {
        size: [112, 28],
        label: {
            text,
            fontSize: 14,
            color: color(185, 210, 222),
        },
    });
}

const previousButton = addNode(root, 'PreviousButton', {
    size: [150, 42],
    position: [-485, -182],
    sprite: { frame: assets.buttonSecondary, sliced: true },
});
addNode(previousButton, 'Label', {
    size: [134, 28],
    label: {
        text: '上一部件',
        fontSize: 14,
        color: color(205, 228, 232),
    },
});
const nextButton = addNode(root, 'NextButton', {
    size: [150, 42],
    position: [-325, -182],
    sprite: { frame: assets.buttonSecondary, sliced: true },
});
addNode(nextButton, 'Label', {
    size: [134, 28],
    label: {
        text: '下一部件',
        fontSize: 14,
        color: color(205, 228, 232),
    },
});
const mainButton = addNode(root, 'MainButton', {
    size: [140, 50],
    position: [-540, -320],
    sprite: { frame: assets.buttonSecondary, sliced: true },
});
addNode(mainButton, 'Label', {
    size: [126, 30],
    label: {
        text: '返回主城',
        fontSize: 15,
        color: color(205, 228, 232),
    },
});
const saveButton = addNode(root, 'SaveButton', {
    size: [170, 50],
    position: [190, -320],
    sprite: { frame: assets.buttonSecondary, sliced: true },
});
addNode(saveButton, 'Label', {
    size: [154, 30],
    label: {
        text: '保存蓝图',
        fontSize: 16,
        color: color(205, 228, 232),
    },
});
const battleButton = addNode(root, 'BattleButton', {
    size: [200, 54],
    position: [395, -320],
    sprite: { frame: assets.buttonPrimary, sliced: true },
});
addNode(battleButton, 'Label', {
    size: [180, 32],
    label: {
        text: '开始战斗',
        fontSize: 19,
        color: color(35, 24, 13),
        outline: false,
    },
});

const customId = data.length;
const custom = structuredClone(customTemplate);
custom.node = { __id__: 1 };
custom.__prefab = { __id__: customId + 1 };
custom._id = '';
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
    battleButton: 'BattleButton',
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
