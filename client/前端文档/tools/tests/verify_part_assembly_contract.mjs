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
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-part-assembly-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/CatalogManager.ts'),
        path.join(projectRoot, 'assets/scripts/views/PartAssemblyView.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { CatalogManager } = require(
        path.join(output, 'managers/CatalogManager.js'),
    );
    const assembly = require(
        path.join(output, 'managers/PartAssemblyCatalog.js'),
    );
    const assemblyModel = require(
        path.join(output, 'models/PartAssemblyModel.js'),
    );
    const { PartAssemblyView } = require(
        path.join(output, 'views/PartAssemblyView.js'),
    );

    const catalog = new CatalogManager();
    catalog.load(JSON.parse(readFileSync(
        path.join(projectRoot, 'assets/config/parts.p0.json'),
        'utf8',
    )));
    assert.deepEqual(
        catalogueIssues(assembly.validatePartAssemblyCatalog(catalog.all)),
        [],
        '26 个部件应完整通过装配契约校验',
    );

    const entries = assembly.PART_ASSEMBLY_ENTRIES;
    assert.equal(entries.length, 26);
    assert.equal(assemblyModel.PART_ASSEMBLY_CANVAS_SIZE, 512);
    assert.equal(
        new Set(entries.map((entry) => entry.partId)).size,
        26,
        '装配契约不得重复部件',
    );
    assert.deepEqual(
        entries.map((entry) => entry.partId).sort(),
        catalog.all.map((part) => part.id).sort(),
        '装配契约必须精确覆盖部件目录',
    );
    for (const entry of entries) {
        assert.equal(entry.assetState, 'PENDING');
        assert.deepEqual(entry.anchor, { x: 0.5, y: 0.5 });
        assert.equal(
            entry.spritePath,
            `ui/PartAssembly/${entry.partId}/spriteFrame`,
        );
        assert.equal(
            entry.iconPath,
            `ui/PartIcons/${entry.partId}/spriteFrame`,
        );
        assert.ok(
            entry.mount.x >= entry.allowedBounds.minX
                && entry.mount.x <= entry.allowedBounds.maxX
                && entry.mount.y >= entry.allowedBounds.minY
                && entry.mount.y <= entry.allowedBounds.maxY,
            `${entry.partId} 挂点必须位于允许轮廓内`,
        );
        assert.ok(
            entry.allowedBounds.minX >= -256
                && entry.allowedBounds.maxX <= 256
                && entry.allowedBounds.minY >= -256
                && entry.allowedBounds.maxY <= 256,
            `${entry.partId} 轮廓不得越出 512×512 共画布`,
        );
    }

    assert.equal(
        assembly.PART_ASSEMBLY_SLOT_RULES.primaryWeapon.usesWeaponPivot,
        true,
    );
    assert.equal(
        assembly.PART_ASSEMBLY_SLOT_RULES.secondaryWeapon.usesWeaponPivot,
        true,
    );
    assert.equal(assembly.PART_ASSEMBLY_SLOT_RULES.upper.usesWeaponPivot, false);

    const view = new PartAssemblyView();
    const plan = view.resolve({
        core: 'core-h1',
        upper: 'upper-command',
        lower: 'lower-quad',
        primaryWeapon: 'weapon-energy',
        secondaryWeapon: 'secondary-laser',
        aux: 'aux-radar',
    }, -1, 'enemy1');
    assert.deepEqual(
        plan.modules.map((module) => module.slot),
        [
            'lower',
            'aux',
            'upper',
            'core',
            'primaryWeapon',
            'secondaryWeapon',
        ],
        '模块必须按固定层级组合',
    );
    for (const module of plan.modules) {
        assert.equal(module.usesFallback, true);
        const spriteSlot = module.slot === 'primaryWeapon'
            ? 'primary'
            : module.slot === 'secondaryWeapon'
                ? 'secondary'
                : module.slot;
        assert.equal(
            module.spritePath,
            `ui/hero/xiongying_enemy1_${spriteSlot}_0/spriteFrame`,
        );
        assert.equal(module.scale, 1, '不得对单个部件自动拉伸填框');
        assert.equal(module.flipX, true);
    }

    const missing = assembly.validatePartAssemblyCatalog(catalog.all.slice(1));
    assert.ok(
        missing.length > 0,
        '部件目录与任一装配契约不一致时必须验证失败',
    );

    const commanderSource = readFileSync(
        path.join(
            projectRoot,
            'assets/scripts/views/prefabs/BattleCommanderPrefab.ts',
        ),
        'utf8',
    );
    assert.match(
        commanderSource,
        /partAssemblyView\.resolve/,
        '机库与战斗共用的 BattlerCommander 必须使用装配视图计划',
    );
    console.log('26 部件装配契约、512 共画布、挂点层级和共享视图回退校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}

function catalogueIssues(issues) {
    return [...issues];
}
