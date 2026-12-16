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
    'assets/resources/ui/Common/UiStateView.prefab',
);
const hubRoot = path.join(projectRoot, 'assets/resources/ui/MainHubV2');

const template = JSON.parse(fs.readFileSync(templatePath, 'utf8'));
const nodeTemplate = template.find(
    (entry) => entry.__type__ === 'cc.Node' && entry._name === 'Background',
);
const transformTemplate = template.find(
    (entry) => entry.__type__ === 'cc.UITransform' && entry.node?.__id__ === template.indexOf(nodeTemplate),
);
const spriteTemplate = template.find((entry) => entry.__type__ === 'cc.Sprite');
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
    info: spriteFrameUuid(path.join(hubRoot, 'icon_info_32.png.meta')),
    error: spriteFrameUuid(path.join(hubRoot, 'icon_error_32.png.meta')),
    warning: spriteFrameUuid(path.join(hubRoot, 'icon_warning_32.png.meta')),
    buttonSecondary: spriteFrameUuid(path.join(hubRoot, 'button_secondary.png.meta')),
};

const prefabAsset = structuredClone(template[0]);
prefabAsset._name = 'UiStateView';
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

const root = addNode(null, 'UiStateView', { size: [460, 250] });
for (const [name, frame, tint, active] of [
    ['StateEmpty', assets.info, color(135, 160, 178, 210), true],
    ['StateError', assets.error, color(255, 255, 255, 255), false],
    ['StateOffline', assets.warning, color(255, 255, 255, 255), false],
    ['StateLoading', assets.info, color(124, 231, 255, 255), false],
]) {
    addNode(root, name, {
        size: [48, 48],
        position: [0, 72],
        active,
        sprite: { frame, color: tint },
    });
}
addNode(root, 'StateTitle', {
    size: [360, 32],
    position: [0, 24],
    label: {
        text: '暂无内容',
        fontSize: 20,
        color: color(234, 243, 249),
    },
});
addNode(root, 'StateDescription', {
    size: [400, 64],
    position: [0, -20],
    label: {
        text: '这里还没有可显示的数据',
        fontSize: 14,
        lineHeight: 22,
        color: color(155, 180, 198),
        wrap: true,
    },
});
const retryButton = addNode(root, 'RetryButton', {
    size: [180, 46],
    position: [0, -86],
    sprite: { frame: assets.buttonSecondary, sliced: true },
});
addNode(retryButton, 'RetryLabel', {
    size: [160, 30],
    label: {
        text: '刷新',
        fontSize: 16,
        color: color(205, 228, 232),
    },
});

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${JSON.stringify(data, null, 2)}\n`);
console.log(`Built ${outputPath}`);
