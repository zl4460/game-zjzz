#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const templatePath = path.join(
    projectRoot,
    'assets/resources/ui/MainUI/MainUI.prefab',
);
const outputPath = path.join(
    projectRoot,
    'assets/resources/ui/WarehouseUI/WarehousePanel.prefab',
);
const uiRoot = path.join(projectRoot, 'assets/resources/ui');
const hubRoot = path.join(uiRoot, 'MainHubV2');
const publicRoot = path.join(uiRoot, 'public');

const template = JSON.parse(fs.readFileSync(templatePath, 'utf8'));
const nodeTemplate = template.find(
    (entry) => entry.__type__ === 'cc.Node' && entry._name === 'Background',
);
const transformTemplate = template.find(
    (entry) => entry.__type__ === 'cc.UITransform'
        && entry.node?.__id__ === template.indexOf(nodeTemplate),
);
const spriteTemplate = template.find((entry) => entry.__type__ === 'cc.Sprite');
const labelNodeTemplate = template.find(
    (entry) => entry.__type__ === 'cc.Node' && entry._name === 'TitleLabel',
);
const labelTemplate = template.find(
    (entry) => entry.__type__ === 'cc.Label'
        && entry.node?.__id__ === template.indexOf(labelNodeTemplate),
);
const compPrefabTemplate = template.find(
    (entry) => entry.__type__ === 'cc.CompPrefabInfo',
);
const prefabInfoTemplate = template.find(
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
    white: spriteFrameUuid(path.join(publicRoot, 'bar_white.png.meta')),
    panelFill: spriteFrameUuid(path.join(hubRoot, 'panel_fill_9slice.png.meta')),
    panelFrame: spriteFrameUuid(path.join(hubRoot, 'panel_frame_9slice.png.meta')),
    missionFrame: spriteFrameUuid(path.join(hubRoot, 'mission_panel_frame_9slice.png.meta')),
    tabNormal: spriteFrameUuid(path.join(hubRoot, 'tab_normal_9slice.png.meta')),
    tabSelected: spriteFrameUuid(path.join(hubRoot, 'tab_selected_9slice.png.meta')),
    close: spriteFrameUuid(path.join(hubRoot, 'icon_close_x_32.png.meta')),
    itemSlot: spriteFrameUuid(path.join(hubRoot, 'item_slot_20.png.meta')),
    card: spriteFrameUuid(path.join(hubRoot, 'stage_card_normal_9slice.png.meta')),
    glow: spriteFrameUuid(path.join(hubRoot, 'glow_cyan_9slice.png.meta')),
};

const prefabAsset = structuredClone(template[0]);
prefabAsset._name = 'WarehousePanel';
const data = [prefabAsset];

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
    }

    if (parentId !== null) {
        data[parentId]._children.push({ __id__: nodeId });
    }
    return nodeId;
}

const root = addNode(null, 'WarehousePanel', {
    size: [1334, 750],
    active: false,
});
addNode(root, 'Mask', {
    size: [1334, 750],
    sprite: {
        frame: assets.white,
        color: color(0, 0, 0, 185),
    },
});
const panel = addNode(root, 'Panel', {
    size: [1100, 640],
});
addNode(panel, 'PanelFill', {
    size: [1100, 640],
    sprite: { frame: assets.panelFill, sliced: true },
});
addNode(panel, 'PanelFrame', {
    size: [1100, 640],
    sprite: { frame: assets.missionFrame, sliced: true },
});
addNode(panel, 'TitleLabel', {
    size: [260, 38],
    position: [-445, 285],
    label: {
        text: '仓库 / 物资',
        fontSize: 24,
        color: color(124, 231, 255),
        align: 0,
    },
});
addNode(panel, 'SummaryLabel', {
    size: [560, 32],
    position: [235, 285],
    label: {
        text: '金属 0   晶体 0   校准芯片 0   战术芯片 0',
        fontSize: 14,
        color: color(205, 228, 232),
        align: 2,
    },
});
addNode(panel, 'CloseButton', {
    size: [40, 40],
    position: [505, 285],
    sprite: { frame: assets.close },
});

const tabRow = addNode(panel, 'TabRow', {
    size: [920, 42],
    position: [0, 230],
});
for (const [nodeName, text, x, active] of [
    ['TabAll', '全部', -365, true],
    ['TabMaterial', '材料', -219, false],
    ['TabChip', '芯片', -73, false],
    ['TabConsumable', '消耗品', 73, false],
    ['TabFragment', '碎片', 219, false],
    ['TabMedal', '勋章', 365, false],
]) {
    const tab = addNode(tabRow, nodeName, {
        size: [136, 38],
        position: [x, 0],
        sprite: { frame: assets.tabNormal, sliced: true },
    });
    addNode(tab, 'Highlight', {
        size: [136, 38],
        active,
        sprite: { frame: assets.tabSelected, sliced: true },
    });
    addNode(tab, 'Label', {
        size: [120, 26],
        label: {
            text,
            fontSize: 14,
            color: color(205, 228, 232),
        },
    });
}

const grid = addNode(panel, 'ItemGrid', {
    size: [620, 430],
    position: [-185, -35],
});
const columns = [-232, -116, 0, 116, 232];
const rows = [144, 48, -48, -144];
for (let index = 1; index <= 20; index += 1) {
    const column = (index - 1) % 5;
    const row = Math.floor((index - 1) / 5);
    const card = addNode(grid, `ItemCard${index}`, {
        size: [108, 88],
        position: [columns[column], rows[row]],
    });
    addNode(card, 'CardGlow', {
        size: [120, 100],
        active: false,
        sprite: {
            frame: assets.glow,
            sliced: true,
            color: color(255, 255, 255, 165),
        },
    });
    addNode(card, 'CardBg', {
        size: [108, 88],
        sprite: { frame: assets.card, sliced: true },
    });
    addNode(card, 'CardSlot', {
        size: [32, 32],
        position: [0, 14],
        sprite: { frame: assets.itemSlot },
    });
    addNode(card, 'CardGlyph', {
        size: [32, 32],
        position: [0, 14],
        label: {
            text: '材',
            fontSize: 17,
            color: color(124, 231, 255),
        },
    });
    addNode(card, 'CardName', {
        size: [96, 18],
        position: [0, -13],
        label: {
            text: '物品名称',
            fontSize: 11,
            color: color(238, 245, 251),
            overflow: 2,
        },
    });
    addNode(card, 'CardCategory', {
        size: [48, 14],
        position: [-28, -31],
        label: {
            text: '材料',
            fontSize: 9,
            color: color(155, 180, 198),
            align: 0,
        },
    });
    addNode(card, 'CardCount', {
        size: [40, 14],
        position: [30, -31],
        label: {
            text: '×0',
            fontSize: 10,
            color: color(234, 243, 249),
            align: 2,
        },
    });
}
addNode(grid, 'EmptyItemsLabel', {
    size: [400, 40],
    active: false,
    label: {
        text: '该分类暂无物品',
        fontSize: 16,
        color: color(155, 180, 198),
    },
});
addNode(grid, 'GridCountLabel', {
    size: [260, 20],
    position: [-140, -202],
    label: {
        text: '共 0 项',
        fontSize: 11,
        color: color(155, 180, 198),
        align: 0,
    },
});
const pagePrevious = addNode(grid, 'PagePrevButton', {
    size: [56, 24],
    position: [110, -202],
    sprite: { frame: assets.tabNormal, sliced: true },
});
addNode(pagePrevious, 'Label', {
    size: [50, 18],
    label: {
        text: '上一页',
        fontSize: 10,
        color: color(205, 228, 232),
    },
});
addNode(grid, 'PageLabel', {
    size: [44, 20],
    position: [170, -202],
    label: {
        text: '1/1',
        fontSize: 11,
        color: color(124, 231, 255),
    },
});
const pageNext = addNode(grid, 'PageNextButton', {
    size: [56, 24],
    position: [230, -202],
    sprite: { frame: assets.tabNormal, sliced: true },
});
addNode(pageNext, 'Label', {
    size: [50, 18],
    label: {
        text: '下一页',
        fontSize: 10,
        color: color(205, 228, 232),
    },
});

const detail = addNode(panel, 'DetailPane', {
    size: [350, 430],
    position: [300, -35],
});
addNode(detail, 'DetailFill', {
    size: [350, 430],
    sprite: { frame: assets.panelFill, sliced: true },
});
addNode(detail, 'DetailFrame', {
    size: [350, 430],
    sprite: { frame: assets.panelFrame, sliced: true },
});
addNode(detail, 'DetailSlot', {
    size: [72, 72],
    position: [0, 140],
    sprite: { frame: assets.itemSlot },
});
addNode(detail, 'DetailGlyph', {
    size: [72, 72],
    position: [0, 140],
    label: {
        text: '材',
        fontSize: 30,
        color: color(124, 231, 255),
    },
});
addNode(detail, 'DetailName', {
    size: [310, 32],
    position: [0, 80],
    label: {
        text: '校准芯片',
        fontSize: 20,
        color: color(238, 245, 251),
        overflow: 2,
    },
});
addNode(detail, 'DetailCount', {
    size: [310, 22],
    position: [0, 50],
    label: {
        text: '数量：0',
        fontSize: 14,
        color: color(124, 231, 255),
    },
});
addNode(detail, 'DetailCategory', {
    size: [310, 20],
    position: [0, 24],
    label: {
        text: '分类：材料',
        fontSize: 12,
        color: color(155, 180, 198),
    },
});
addNode(detail, 'DetailDescription', {
    size: [300, 70],
    position: [0, -35],
    label: {
        text: '物品说明',
        fontSize: 13,
        lineHeight: 20,
        color: color(205, 228, 232),
        align: 0,
        wrap: true,
    },
});
addNode(detail, 'DetailSource', {
    size: [300, 46],
    position: [0, -100],
    label: {
        text: '来源',
        fontSize: 11,
        lineHeight: 17,
        color: color(155, 180, 198),
        align: 0,
        wrap: true,
    },
});
addNode(detail, 'DetailUsage', {
    size: [300, 32],
    position: [0, -150],
    label: {
        text: '用途',
        fontSize: 12,
        color: color(255, 206, 105),
        align: 0,
        wrap: true,
    },
});
addNode(detail, 'EmptyDetail', {
    size: [260, 32],
    position: [0, -40],
    active: false,
    label: {
        text: '选择物品查看详情',
        fontSize: 15,
        color: color(155, 180, 198),
    },
});

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${JSON.stringify(data, null, 2)}\n`);
console.log(`Built ${outputPath}`);
