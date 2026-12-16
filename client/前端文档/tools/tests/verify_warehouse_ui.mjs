import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(root, 'Zjzz');
const prefabPath = path.join(
    projectRoot,
    'assets/resources/ui/WarehouseUI/WarehousePanel.prefab',
);
const prefabMetaPath = `${prefabPath}.meta`;
const scriptPath = path.join(
    projectRoot,
    'assets/scripts/views/WarehousePanel.ts',
);
const mainUiPath = path.join(
    projectRoot,
    'assets/resources/ui/MainUI/MainUI.prefab',
);
const mainAppPath = path.join(projectRoot, 'assets/scripts/MainApp.ts');

assert.ok(existsSync(prefabPath), '缺少仓库面板预制体');
assert.ok(existsSync(prefabMetaPath), '缺少仓库面板 meta');
assert.ok(existsSync(scriptPath), '缺少 WarehousePanel 脚本');

const prefab = JSON.parse(await readFile(prefabPath, 'utf8'));
assert.equal(prefab[0].__type__, 'cc.Prefab');
assert.equal(prefab[1]._name, 'WarehousePanel');
assert.equal(prefab[1]._active, false, '仓库面板默认应隐藏');
const nodeByName = new Map(
    prefab
        .filter((entry) => entry.__type__ === 'cc.Node')
        .map((entry) => [entry._name, entry]),
);
for (const name of [
    'Mask',
    'Panel',
    'PanelFill',
    'PanelFrame',
    'TitleLabel',
    'SummaryLabel',
    'CloseButton',
    'TabRow',
    'TabAll',
    'TabMaterial',
    'TabChip',
    'TabConsumable',
    'TabFragment',
    'TabMedal',
    'ItemGrid',
    'ItemCard1',
    'ItemCard20',
    'CardIcon',
    'EmptyItemsLabel',
    'GridCountLabel',
    'PagePrevButton',
    'PageNextButton',
    'PageLabel',
    'DetailPane',
    'DetailSlot',
    'DetailIcon',
    'DetailName',
    'DetailCount',
    'DetailCategory',
    'DetailDescription',
    'DetailSource',
    'DetailUsage',
    'EmptyDetail',
]) {
    assert.ok(nodeByName.has(name), `仓库面板缺少节点 ${name}`);
}
const componentOf = (node, type) => node?._components
    .map((reference) => prefab[reference.__id__])
    .find((component) => component?.__type__ === type);
assert.ok(componentOf(nodeByName.get('Mask'), 'cc.Sprite'), '仓库遮罩缺少 Sprite');
    assert.ok(
        componentOf(nodeByName.get('DetailIcon'), 'cc.Sprite'),
        '仓库详情缺少正式图标 Sprite',
    );
    assert.ok(
        componentOf(nodeByName.get('CardIcon'), 'cc.Sprite'),
        '仓库物品卡缺少正式图标 Sprite',
    );
    assert.equal(
        nodeByName.get('DetailGlyph'),
        undefined,
        '仓库详情不应继续保留汉字占位',
    );
    assert.equal(
        nodeByName.get('CardGlyph'),
        undefined,
        '仓库物品卡不应继续保留汉字占位',
    );
assert.ok(componentOf(nodeByName.get('DetailPane'), 'cc.UITransform'), '详情面板缺少 UITransform');
assert.ok(componentOf(nodeByName.get('ItemCard1'), 'cc.UITransform'), '物品卡缺少 UITransform');

const script = await readFile(scriptPath, 'utf8');
for (const token of [
    'WarehouseCategory',
    'BlockInputEvents',
    'CALIBRATION_CHIP_ID',
    'ItemCatalogManager',
    'configure',
    'changePage',
    'TabAll',
    'TabMaterial',
    'TabChip',
    'TabConsumable',
    'TabFragment',
    'TabMedal',
    'ItemCard',
    'CardIcon',
    'loadItemIcon',
]) {
    assert.ok(script.includes(token), `WarehousePanel 缺少 ${token}`);
}

const mainApp = await readFile(mainAppPath, 'utf8');
assert.match(mainApp, /WarehousePanel/);
assert.match(mainApp, /itemInventory/);
assert.match(mainApp, /config\/items\.p0/);
assert.match(mainApp, /ItemCatalogManager/);
assert.match(mainApp, /WAREHOUSE_SEEN_KEY/);
assert.match(mainApp, /setWarehouseAlert/);

const mainUi = JSON.parse(await readFile(mainUiPath, 'utf8'));
const warehouseButton = mainUi.find((entry) => (
    entry.__type__ === 'cc.Node' && entry._name === 'WarehouseButton'
));
assert.ok(warehouseButton, '主城缺少 WarehouseButton');
const warehouseSprite = warehouseButton._components
    .map((reference) => mainUi[reference.__id__])
    .find((component) => component?.__type__ === 'cc.Sprite');
const iconMeta = JSON.parse(await readFile(
    path.join(
        projectRoot,
        'assets/resources/ui/MainHubV2/icon_button_warehouse_48.png.meta',
    ),
    'utf8',
));
assert.equal(
    warehouseSprite?._spriteFrame?.__uuid__,
    iconMeta.subMetas.f9941.uuid,
    '仓库按钮未绑定 icon_button_warehouse_48',
);

console.log('主城仓库入口、覆盖面板与物品详情 UI 校验通过');
