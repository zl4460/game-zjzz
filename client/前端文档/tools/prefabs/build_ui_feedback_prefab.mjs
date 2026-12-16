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
    'assets/resources/ui/Common/UiFeedback.prefab',
);
const uiRoot = path.join(projectRoot, 'assets/resources/ui');
const hubRoot = path.join(uiRoot, 'MainHubV2');
const publicRoot = path.join(uiRoot, 'public');

const template = JSON.parse(fs.readFileSync(templatePath, 'utf8'));
const nodeTemplate = template.find(
    (entry) => entry.__type__ === 'cc.Node' && entry._name === 'Background',
);
const transformTemplate = template.find(
    (entry) => entry.__type__ === 'cc.UITransform' && entry.node?.__id__ === template.indexOf(nodeTemplate),
);
const spriteTemplate = template.find(
    (entry) => entry.__type__ === 'cc.Sprite',
);
const labelNodeTemplate = template.find(
    (entry) => entry.__type__ === 'cc.Node' && entry._name === 'TitleLabel',
);
const labelTemplate = template.find(
    (entry) => entry.__type__ === 'cc.Label' && entry.node?.__id__ === template.indexOf(labelNodeTemplate),
);
const compPrefabTemplate = template.find(
    (entry) => entry.__type__ === 'cc.CompPrefabInfo',
);
const prefabInfoTemplate = template.find(
    (entry) => entry.__type__ === 'cc.PrefabInfo',
);

if (
    !nodeTemplate
    || !transformTemplate
    || !spriteTemplate
    || !labelTemplate
    || !compPrefabTemplate
    || !prefabInfoTemplate
) {
    throw new Error('MainUI.prefab 缺少可复用的节点模板');
}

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
    return {
        __type__: 'cc.Color',
        r,
        g,
        b,
        a,
    };
}

function stableFileId(seed) {
    return crypto.createHash('sha256').update(seed).digest('base64').slice(0, 22);
}

const assets = {
    mask: spriteFrameUuid(path.join(publicRoot, 'bar_white.png.meta')),
    panelFill: spriteFrameUuid(path.join(hubRoot, 'panel_fill_9slice.png.meta')),
    panelFrame: spriteFrameUuid(path.join(hubRoot, 'mission_panel_frame_9slice.png.meta')),
    close: spriteFrameUuid(path.join(hubRoot, 'icon_close_x_32.png.meta')),
    buttonSecondary: spriteFrameUuid(path.join(hubRoot, 'button_secondary.png.meta')),
    buttonPrimary: spriteFrameUuid(path.join(hubRoot, 'button_primary.png.meta')),
    toastBg: spriteFrameUuid(path.join(hubRoot, 'toast_bg_9slice.png.meta')),
    iconSuccess: spriteFrameUuid(path.join(hubRoot, 'icon_check_32.png.meta')),
    iconInfo: spriteFrameUuid(path.join(hubRoot, 'icon_info_32.png.meta')),
    iconWarning: spriteFrameUuid(path.join(hubRoot, 'icon_warning_32.png.meta')),
    iconError: spriteFrameUuid(path.join(hubRoot, 'icon_error_32.png.meta')),
    taskRowNormal: spriteFrameUuid(path.join(hubRoot, 'task_row_normal_9slice.png.meta')),
    itemSlot: spriteFrameUuid(path.join(hubRoot, 'item_slot_20.png.meta')),
};

const prefabAsset = structuredClone(template[0]);
prefabAsset._name = 'UiFeedback';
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
    transform._anchorPoint.x = options.anchor?.[0] ?? 0.5;
    transform._anchorPoint.y = options.anchor?.[1] ?? 0.5;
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
        label._verticalAlign = options.label.verticalAlign ?? 1;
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

const root = addNode(null, 'UiFeedback', {
    size: [1334, 750],
});
const modalRoot = addNode(root, 'ModalRoot', {
    size: [1334, 750],
    active: false,
});
addNode(modalRoot, 'Mask', {
    size: [1334, 750],
    sprite: {
        frame: assets.mask,
        color: color(0, 0, 0, 185),
    },
});
const dialog = addNode(modalRoot, 'Dialog', {
    size: [560, 320],
});
addNode(dialog, 'DialogFill', {
    size: [560, 320],
    sprite: { frame: assets.panelFill, sliced: true },
});
addNode(dialog, 'DialogFrame', {
    size: [560, 320],
    sprite: { frame: assets.panelFrame, sliced: true },
});
addNode(dialog, 'TitleLabel', {
    size: [400, 38],
    position: [-54, 112],
    label: {
        text: '确认操作',
        fontSize: 22,
        color: color(124, 231, 255),
        align: 0,
    },
});
addNode(dialog, 'CloseButton', {
    size: [40, 40],
    position: [238, 112],
    sprite: { frame: assets.close },
});
addNode(dialog, 'Divider', {
    size: [484, 2],
    position: [0, 82],
    sprite: {
        frame: assets.mask,
        color: color(58, 178, 211, 150),
    },
});
addNode(dialog, 'MessageLabel', {
    size: [484, 112],
    position: [0, 16],
    label: {
        text: '确认执行当前操作吗？',
        fontSize: 17,
        lineHeight: 25,
        color: color(208, 227, 238),
        align: 0,
        wrap: true,
    },
});
const rewardRoot = addNode(dialog, 'RewardRoot', {
    size: [484, 126],
    position: [0, 14],
    active: false,
});
for (let index = 1; index <= 3; index += 1) {
    const row = addNode(rewardRoot, `RewardRow${index}`, {
        size: [460, 38],
        position: [0, 44 - (index - 1) * 44],
        active: false,
        sprite: { frame: assets.taskRowNormal, sliced: true },
    });
    addNode(row, 'RewardSlot', {
        size: [30, 30],
        position: [-205, 0],
        sprite: { frame: assets.itemSlot },
    });
    addNode(row, 'RewardName', {
        size: [260, 28],
        position: [-48, 0],
        label: {
            text: '奖励',
            fontSize: 15,
            color: color(234, 243, 249),
            align: 0,
        },
    });
    addNode(row, 'RewardAmount', {
        size: [100, 28],
        position: [178, 0],
        label: {
            text: '+0',
            fontSize: 16,
            color: color(255, 206, 105),
            align: 2,
        },
    });
}
const cancelButton = addNode(dialog, 'CancelButton', {
    size: [180, 48],
    position: [-102, -112],
    sprite: { frame: assets.buttonSecondary, sliced: true },
});
addNode(cancelButton, 'CancelLabel', {
    size: [160, 32],
    label: {
        text: '取消',
        fontSize: 18,
        color: color(205, 228, 232),
    },
});
const confirmButton = addNode(dialog, 'ConfirmButton', {
    size: [180, 48],
    position: [102, -112],
    sprite: { frame: assets.buttonPrimary, sliced: true },
});
addNode(confirmButton, 'ConfirmLabel', {
    size: [160, 32],
    label: {
        text: '确认',
        fontSize: 18,
        color: color(35, 24, 13),
        outline: false,
    },
});

const toastRoot = addNode(root, 'ToastRoot', {
    size: [1334, 750],
    active: false,
});
const toastPanel = addNode(toastRoot, 'ToastPanel', {
    size: [540, 56],
    position: [0, 300],
});
addNode(toastPanel, 'ToastBg', {
    size: [540, 56],
    sprite: { frame: assets.toastBg, sliced: true },
});
addNode(toastPanel, 'ToastAccent', {
    size: [5, 36],
    position: [-262, 0],
    sprite: {
        frame: assets.mask,
        color: color(124, 231, 255, 255),
    },
});
for (const [name, frame, active] of [
    ['ToastSuccess', assets.iconSuccess, false],
    ['ToastInfo', assets.iconInfo, true],
    ['ToastWarning', assets.iconWarning, false],
    ['ToastError', assets.iconError, false],
]) {
    addNode(toastPanel, name, {
        size: [24, 24],
        position: [-232, 0],
        active,
        sprite: { frame },
    });
}
addNode(toastPanel, 'ToastLabel', {
    size: [430, 36],
    position: [20, 0],
    label: {
        text: '提示',
        fontSize: 16,
        color: color(234, 243, 249),
        align: 0,
    },
});

const loadingRoot = addNode(root, 'LoadingRoot', {
    size: [1334, 750],
    active: false,
});
addNode(loadingRoot, 'LoadingMask', {
    size: [1334, 750],
    sprite: {
        frame: assets.mask,
        color: color(0, 0, 0, 170),
    },
});
const loadingPanel = addNode(loadingRoot, 'LoadingPanel', {
    size: [360, 136],
});
addNode(loadingPanel, 'LoadingFill', {
    size: [360, 136],
    sprite: { frame: assets.panelFill, sliced: true },
});
addNode(loadingPanel, 'LoadingFrame', {
    size: [360, 136],
    sprite: { frame: assets.panelFrame, sliced: true },
});
addNode(loadingPanel, 'LoadingIcon', {
    size: [28, 28],
    position: [-128, 28],
    sprite: { frame: assets.iconInfo },
});
addNode(loadingPanel, 'LoadingTitle', {
    size: [220, 30],
    position: [2, 28],
    label: {
        text: '处理中',
        fontSize: 18,
        color: color(124, 231, 255),
        align: 0,
    },
});
addNode(loadingPanel, 'LoadingMessage', {
    size: [280, 34],
    position: [0, -20],
    label: {
        text: '正在处理，请稍候...',
        fontSize: 14,
        color: color(208, 227, 238),
        align: 1,
    },
});

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${JSON.stringify(data, null, 2)}\n`);
console.log(`Built ${outputPath}`);
