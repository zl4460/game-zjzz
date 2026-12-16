import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(root, 'Zjzz');
const prefabPath = path.join(
    projectRoot,
    'assets/resources/ui/Common/UiFeedback.prefab',
);
const prefabMetaPath = `${prefabPath}.meta`;
const scriptPath = path.join(
    projectRoot,
    'assets/scripts/views/UiFeedback.ts',
);
const mainAppPath = path.join(projectRoot, 'assets/scripts/MainApp.ts');
const hangarAppPath = path.join(projectRoot, 'assets/scripts/HangarApp.ts');

assert.ok(existsSync(prefabPath), '缺少通用 UiFeedback 预制体');
assert.ok(existsSync(prefabMetaPath), '缺少 UiFeedback 预制体 meta');
assert.ok(existsSync(scriptPath), '缺少 UiFeedback 脚本');

const prefab = JSON.parse(await readFile(prefabPath, 'utf8'));
assert.equal(prefab[0].__type__, 'cc.Prefab');
const rootNode = prefab[1];
assert.equal(rootNode.__type__, 'cc.Node');
assert.equal(rootNode._name, 'UiFeedback');

const nodeByName = new Map(
    prefab
        .filter((entry) => entry.__type__ === 'cc.Node')
        .map((entry) => [entry._name, entry]),
);
const componentOf = (node, type) => node?._components
    .map((reference) => prefab[reference.__id__])
    .find((component) => component?.__type__ === type);

for (const name of [
    'ModalRoot',
    'Mask',
    'Dialog',
    'DialogFill',
    'DialogFrame',
    'TitleLabel',
    'MessageLabel',
    'ConfirmButton',
    'ConfirmLabel',
    'CancelButton',
    'CancelLabel',
    'CloseButton',
    'ToastRoot',
    'ToastPanel',
    'ToastBg',
    'ToastAccent',
    'ToastSuccess',
    'ToastInfo',
    'ToastWarning',
    'ToastError',
    'ToastLabel',
]) {
    assert.ok(nodeByName.has(name), `UiFeedback 缺少节点 ${name}`);
}
assert.equal(nodeByName.get('ModalRoot')._active, false, '弹窗默认应隐藏');
assert.equal(nodeByName.get('ToastRoot')._active, false, 'Toast 默认应隐藏');
assert.ok(componentOf(nodeByName.get('Mask'), 'cc.Sprite'), '遮罩缺少 Sprite');
assert.ok(componentOf(nodeByName.get('ToastBg'), 'cc.Sprite'), 'Toast 背景缺少 Sprite');
assert.ok(componentOf(nodeByName.get('TitleLabel'), 'cc.Label'), '弹窗标题缺少 Label');
assert.ok(componentOf(nodeByName.get('MessageLabel'), 'cc.Label'), '弹窗正文缺少 Label');
assert.ok(componentOf(nodeByName.get('ToastLabel'), 'cc.Label'), 'Toast 文本缺少 Label');

const errorMeta = JSON.parse(await readFile(
    path.join(
        projectRoot,
        'assets/resources/ui/MainHubV2/icon_error_32.png.meta',
    ),
    'utf8',
));
assert.equal(
    componentOf(nodeByName.get('ToastError'), 'cc.Sprite')._spriteFrame.__uuid__,
    errorMeta.subMetas.f9941.uuid,
    'Toast 错误状态未绑定 icon_error_32',
);

const script = await readFile(scriptPath, 'utf8');
assert.match(script, /showConfirm\(/);
assert.match(script, /async message\(/);
assert.match(script, /toast\(/);
assert.match(script, /BlockInputEvents/);
assert.match(script, /TOAST_COLORS/);

const mainApp = await readFile(mainAppPath, 'utf8');
assert.match(mainApp, /ui\/Common\/UiFeedback/);
assert.match(mainApp, /confirmProgressAction/);
assert.match(mainApp, /feedback\.toast/);
assert.match(mainApp, /showConfirm/);

const hangarApp = await readFile(hangarAppPath, 'utf8');
assert.match(hangarApp, /ui\/Common\/UiFeedback/);
assert.match(hangarApp, /feedback\?\.toast/);

console.log('通用弹窗、遮罩与四态 Toast 校验通过');
