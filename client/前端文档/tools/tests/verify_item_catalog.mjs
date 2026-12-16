import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-item-catalog-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/ItemCatalogManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/PartGrowthRules.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { ItemCatalogManager } = require(
        path.join(output, 'managers/ItemCatalogManager.js'),
    );
    const growth = require(path.join(output, 'managers/PartGrowthRules.js'));

    const clientJson = JSON.parse(readFileSync(
        path.join(projectRoot, 'assets/config/items.p0.json'),
        'utf8',
    ));
    const runtimeJson = JSON.parse(readFileSync(
        path.join(projectRoot, 'assets/resources/config/items.p0.json'),
        'utf8',
    ));
    const serverJson = JSON.parse(readFileSync(
        path.resolve(
            projectRoot,
            '../../server/ZjzzServer/src/main/resources/content/items.p0.json',
        ),
        'utf8',
    ));

    assert.deepEqual(runtimeJson, clientJson, '运行资源与客户端物品目录必须一致');
    assert.deepEqual(serverJson, clientJson, '服务端物品目录必须与客户端一致');

    const catalog = new ItemCatalogManager();
    catalog.load(clientJson);
    assert.equal(catalog.version, 'p0.1');
    assert.equal(catalog.all.length, 44);
    assert.equal(catalog.byCategory('material').length, 5);
    assert.equal(catalog.byCategory('chip').length, 30);
    assert.equal(catalog.byCategory('consumable').length, 4);
    assert.equal(catalog.byCategory('fragment').length, 4);
    assert.equal(catalog.byCategory('medal').length, 1);
    assert.ok(
        catalog.all.every((item) => item.starterQuantity > 0),
        '验收期每项物品都应配发至少 1 个，确保仓库能看到',
    );

    const chipIds = catalog.byCategory('chip')
        .map((item) => item.id)
        .sort();
    const ruleChipIds = growth.getChipDefinitions()
        .map((chip) => chip.id)
        .sort();
    assert.deepEqual(chipIds, ruleChipIds, '物品目录中的芯片必须覆盖全部 30 种规则芯片');
    for (const item of catalog.byCategory('chip')) {
        const chip = growth.getChipDefinition(item.id);
        assert.equal(
            item.icon,
            chip.icon,
            `${item.id} 的图标必须与芯片规则家族一致`,
        );
        const value = chip.stat === 'speed'
            ? chip.value.toFixed(2)
            : String(chip.value);
        assert.ok(
            item.description.includes(`+${value}`),
            `${item.id} 的说明数值必须与规则芯片一致`,
        );
    }
    assert.ok(
        catalog.all.every(
            (item) => typeof item.icon === 'string' && item.icon.trim().length > 0,
        ),
        '每项正式物品都必须配置 icon',
    );
    assert.ok(
        clientJson.items.every(
            (item) => !('glyph' in item) && !('accent' in item),
        ),
        '正式物品目录不得继续保留 glyph/accent 占位字段',
    );
    const iconIds = [...new Set(catalog.all.map((item) => item.icon))].sort();
    assert.equal(
        iconIds.length,
        20,
        '44 项物品应由 6 个芯片家族和 14 个普通物品图标覆盖',
    );
    const iconRoot = path.join(projectRoot, 'assets/resources/ui/ItemIcons');
    for (const iconId of iconIds) {
        const png = readFileSync(path.join(iconRoot, `${iconId}.png`));
        assert.equal(png.subarray(1, 4).toString('ascii'), 'PNG');
        assert.equal(png.readUInt32BE(16), 256, `${iconId} 必须是 256×256`);
        assert.equal(png.readUInt32BE(20), 256, `${iconId} 必须是 256×256`);
        assert.equal(png[25], 6, `${iconId} 必须是 RGBA 透明 PNG`);
        const meta = JSON.parse(readFileSync(
            path.join(iconRoot, `${iconId}.png.meta`),
            'utf8',
        ));
        assert.equal(meta.userData.hasAlpha, true, `${iconId} 的导入配置必须保留透明通道`);
    }

    const duplicate = structuredClone(clientJson);
    duplicate.items.push({ ...duplicate.items[0] });
    assert.throws(
        () => catalog.load(duplicate),
        /物品 ID 重复/,
    );

    console.log('正式物品目录、三端同步、20 个透明图标和五档 30 种芯片覆盖校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
