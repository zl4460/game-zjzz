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
const statePrefabPath = path.join(
    projectRoot,
    'assets/resources/ui/Common/UiStateView.prefab',
);
const statePrefabMetaPath = `${statePrefabPath}.meta`;
const stateScriptPath = path.join(
    projectRoot,
    'assets/scripts/views/UiStateView.ts',
);
const mainAppPath = path.join(projectRoot, 'assets/scripts/MainApp.ts');
const hangarAppPath = path.join(projectRoot, 'assets/scripts/HangarApp.ts');

assert.ok(existsSync(prefabPath), '缺少通用 UiFeedback 预制体');
assert.ok(existsSync(prefabMetaPath), '缺少 UiFeedback 预制体 meta');
assert.ok(existsSync(scriptPath), '缺少 UiFeedback 脚本');
assert.ok(existsSync(statePrefabPath), '缺少通用 UiStateView 预制体');
assert.ok(existsSync(statePrefabMetaPath), '缺少 UiStateView 预制体 meta');
assert.ok(existsSync(stateScriptPath), '缺少 UiStateView 脚本');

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
    'RewardRoot',
    'RewardRow1',
    'RewardRow2',
    'RewardRow3',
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
    'LoadingRoot',
    'LoadingMask',
    'LoadingPanel',
    'LoadingTitle',
    'LoadingMessage',
]) {
    assert.ok(nodeByName.has(name), `UiFeedback 缺少节点 ${name}`);
}
assert.equal(nodeByName.get('ModalRoot')._active, false, '弹窗默认应隐藏');
assert.equal(nodeByName.get('ToastRoot')._active, false, 'Toast 默认应隐藏');
assert.equal(nodeByName.get('LoadingRoot')._active, false, '加载态默认应隐藏');
assert.equal(nodeByName.get('RewardRoot')._active, false, '奖励区默认应隐藏');
assert.equal(nodeByName.get('RewardRow1')._active, false, '奖励行默认应隐藏');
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
assert.match(script, /showDetail\(/);
assert.match(script, /showRewards\(/);
assert.match(script, /showLoading\(/);
assert.match(script, /hideLoading\(/);
assert.match(script, /toast\(/);
assert.match(script, /BlockInputEvents/);
assert.match(script, /TOAST_COLORS/);

const mainApp = await readFile(mainAppPath, 'utf8');
assert.match(mainApp, /ui\/Common\/UiFeedback/);
assert.match(mainApp, /confirmProgressAction/);
assert.match(mainApp, /feedback\.toast/);
assert.match(mainApp, /showConfirm/);
assert.match(mainApp, /showLoading/);
assert.match(mainApp, /hideLoading/);

const loadoutHangarScreen = await readFile(
    path.join(projectRoot, 'assets/scripts/views/LoadoutHangarScreen.ts'),
    'utf8',
);
const loadoutHangarController = await readFile(
    path.join(projectRoot, 'assets/scripts/controllers/LoadoutHangarController.ts'),
    'utf8',
);
assert.match(loadoutHangarScreen, /showStatus\(/);
assert.match(loadoutHangarScreen, /render\(/);
assert.match(loadoutHangarController, /showStatus\(/);

const statePrefab = JSON.parse(await readFile(statePrefabPath, 'utf8'));
assert.equal(statePrefab[0].__type__, 'cc.Prefab');
assert.equal(statePrefab[1]._name, 'UiStateView');
const stateNodes = new Map(
    statePrefab
        .filter((entry) => entry.__type__ === 'cc.Node')
        .map((entry) => [entry._name, entry]),
);
for (const name of [
    'StateEmpty',
    'StateError',
    'StateOffline',
    'StateLoading',
    'StateTitle',
    'StateDescription',
    'RetryButton',
    'RetryLabel',
]) {
    assert.ok(stateNodes.has(name), `UiStateView 缺少节点 ${name}`);
}
const stateScript = await readFile(stateScriptPath, 'utf8');
assert.match(stateScript, /empty/);
assert.match(stateScript, /error/);
assert.match(stateScript, /offline/);
assert.match(stateScript, /loading/);
assert.match(stateScript, /onAction/);

console.log('通用弹窗、奖励框、加载态、状态视图与 Toast 校验通过');
