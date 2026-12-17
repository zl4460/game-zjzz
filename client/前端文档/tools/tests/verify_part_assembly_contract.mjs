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
    const iconRoot = path.join(
        projectRoot,
        'assets/resources/ui/PartIcons',
    );
    for (const part of catalog.all) {
        const png = readFileSync(path.join(iconRoot, `${part.id}.png`));
        assert.equal(png.subarray(1, 4).toString('ascii'), 'PNG');
        assert.equal(png.readUInt32BE(16), 256, `${part.id} Icon 必须是 256×256`);
        assert.equal(png.readUInt32BE(20), 256, `${part.id} Icon 必须是 256×256`);
        assert.equal(png[25], 6, `${part.id} Icon 必须是 RGBA 透明 PNG`);
        const meta = JSON.parse(readFileSync(
            path.join(iconRoot, `${part.id}.png.meta`),
            'utf8',
        ));
        assert.equal(meta.userData.hasAlpha, true);
    }
    const spriteRoot = path.join(
        projectRoot,
        'assets/resources/ui/PartAssembly',
    );
    for (const part of catalog.all) {
        const png = readFileSync(path.join(spriteRoot, `${part.id}.png`));
        assert.equal(png.subarray(1, 4).toString('ascii'), 'PNG');
        assert.equal(png.readUInt32BE(16), 512, `${part.id} 装配图必须是 512×512`);
        assert.equal(png.readUInt32BE(20), 512, `${part.id} 装配图必须是 512×512`);
        assert.equal(png[25], 6, `${part.id} 装配图必须是 RGBA 透明 PNG`);
        const meta = JSON.parse(readFileSync(
            path.join(spriteRoot, `${part.id}.png.meta`),
            'utf8',
        ));
        assert.equal(meta.userData.hasAlpha, true);
    }
    for (const entry of entries) {
        assert.equal(entry.assetState, 'READY');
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
    assert.deepEqual(
        assembly.PART_ASSEMBLY_SLOT_ORDER
            .map((slot) => assembly.PART_ASSEMBLY_SLOT_RULES[slot].zIndex)
            .sort((left, right) => left - right),
        [10, 20, 30, 40, 50, 60],
    );
    assert.equal(
        assembly.PART_ASSEMBLY_SLOT_RULES.secondaryWeapon.zIndex,
        30,
        '副武器必须压在上身后面，避免炮管遮住机体',
    );
    assert.equal(
        assembly.PART_ASSEMBLY_SLOT_RULES.primaryWeapon.zIndex,
        60,
        '主武器必须位于最前层',
    );
    assert.deepEqual(
        entries
            .filter((entry) =>
                entry.requires.length > 0
                || entry.requiresClear.length > 0
                || entry.occupies.length > 0)
            .map((entry) => entry.partId)
            .sort(),
        ['aux-radar', 'upper-command', 'upper-heavy', 'weapon-energy'],
        '26 个部件中只允许这四个部件带显式装配限制',
    );
    assert.equal(assembly.getPartAssemblyEntry('core-r1').sizeClass, 'S');
    assert.equal(assembly.getPartAssemblyEntry('core-r2').sizeClass, 'M');
    assert.equal(assembly.getPartAssemblyEntry('upper-heavy').sizeClass, 'L');
    assert.equal(
        assembly.getPartAssemblyEntry('weapon-energy').mountCapacity,
        'HEAVY',
    );
    assert.equal(
        assembly.getPartAssemblyEntry('upper-command').mountClass,
        'COMMAND_TURRET',
    );
    assert.equal(
        assembly.getPartAssemblyEntry('lower-quad').mountClass,
        'HUMANOID_CHASSIS',
    );
    assert.ok(
        assembly.getPartAssemblyEntry('lower-quad').provides.includes('waist-ring'),
    );
    const universalSelection = {
        core: 'core-r2',
        upper: 'upper-heavy',
        lower: 'lower-track',
        primaryWeapon: 'weapon-cannon',
        secondaryWeapon: 'weapon-missile',
        aux: 'aux-repair',
    };
    assert.deepEqual(
        [...assembly.validatePartAssemblyCompatibility(universalSelection)],
        [],
        '默认通用部件只受原有槽位、接口、载重和能源限制',
    );
    const heavyUpperOnWheel = assembly.validatePartAssemblyCompatibility({
        ...universalSelection,
        lower: 'lower-wheel',
    });
    assert.ok(
        heavyUpperOnWheel.some(
            (issue) =>
                issue.partId === 'upper-heavy'
                && issue.code === 'MOUNT_REQUIREMENT'
                && issue.suggestion.includes('lower-track'),
        ),
        '大型上身必须拒绝普通轮式底盘并给出替换建议',
    );
    const commandTurretOnTrack = assembly.validatePartAssemblyCompatibility({
        ...universalSelection,
        upper: 'upper-command',
    });
    assert.equal(commandTurretOnTrack.length, 1);
    assert.equal(commandTurretOnTrack[0].code, 'MOUNT_REQUIREMENT');
    assert.match(commandTurretOnTrack[0].message, /waist-ring/);
    assert.match(commandTurretOnTrack[0].suggestion, /lower-quad/);
    assert.deepEqual(
        [...assembly.validatePartAssemblyCompatibility({
            ...universalSelection,
            upper: 'upper-command',
            lower: 'lower-quad',
        })],
        [],
        '四足下身的腰环允许指挥炮塔上身',
    );
    const heavyOnCommand = assembly.validatePartAssemblyCompatibility({
        ...universalSelection,
        upper: 'upper-command',
        lower: 'lower-quad',
        primaryWeapon: 'weapon-energy',
    });
    assert.ok(
        heavyOnCommand.some(
            (issue) =>
                issue.partId === 'weapon-energy'
                && issue.message.includes('heavy-primary-socket'),
        ),
        '重武器接口冲突必须给出具体原因',
    );
    const radarOnCommand = assembly.validatePartAssemblyCompatibility({
        ...universalSelection,
        upper: 'upper-command',
        lower: 'lower-quad',
        aux: 'aux-radar',
    });
    assert.ok(
        radarOnCommand.some(
            (issue) =>
                issue.code === 'MOUNT_OCCUPIED'
                && issue.partId === 'aux-radar'
                && issue.otherPartId === 'upper-command',
        ),
        '顶部辅助位冲突必须指出占用部件',
    );
    assert.deepEqual(
        [...assembly.validatePartAssemblyCompatibility({
            ...universalSelection,
            upper: 'upper-reactive',
            primaryWeapon: 'weapon-energy',
        })],
        [],
        '通用上身必须继续兼容重武器',
    );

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
            'secondaryWeapon',
            'upper',
            'core',
            'primaryWeapon',
        ],
        '模块必须按固定层级组合',
    );
    for (const module of plan.modules) {
        assert.equal(module.usesFallback, false);
        assert.equal(
            module.spritePath,
            `ui/PartAssembly/${module.partId}/spriteFrame`,
        );
        assert.equal(module.scale, 1, '不得对单个部件自动拉伸填框');
        assert.equal(module.flipX, true);
    }
    assert.equal(
        plan.compatibilityIssues.length,
        2,
        '指挥炮塔组合应同时报告重武器接口不足与顶部辅助位冲突',
    );

    const serverAssembly = JSON.parse(readFileSync(
        path.resolve(
            projectRoot,
            '../../server/ZjzzServer/src/main/resources/content/'
                + 'part-assembly.p0.json',
        ),
        'utf8',
    ));
    assert.equal(serverAssembly.version, 'p0.1');
    assert.deepEqual(
        serverAssembly.parts
            .map((entry) => ({
                partId: entry.partId,
                sizeClass: entry.sizeClass,
                mountCapacity: entry.mountCapacity,
                mountClass: entry.mountClass,
                provides: entry.provides,
                requires: entry.requires,
                occupies: entry.occupies,
                requiresClear: entry.requiresClear,
                clearanceZones: entry.clearanceZones,
            }))
            .sort((left, right) => left.partId.localeCompare(right.partId)),
        entries
            .map((entry) => ({
                partId: entry.partId,
                sizeClass: entry.sizeClass,
                mountCapacity: entry.mountCapacity,
                mountClass: entry.mountClass,
                provides: [...entry.provides],
                requires: [...entry.requires],
                occupies: [...entry.occupies],
                requiresClear: [...entry.requiresClear],
                clearanceZones: [...entry.clearanceZones],
            }))
            .sort((left, right) => left.partId.localeCompare(right.partId)),
        '服务端装配目录必须与客户端 26 项兼容契约逐项一致',
    );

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
    assert.doesNotMatch(
        commanderSource,
        /primaryPivot\.angle|secondaryPivot\.angle/,
        '所有部件统一朝右后，战斗不得再把武器旋转成上下颠倒',
    );
    assert.match(
        commanderSource,
        /primarySprite\?\.node\.setScale\(this\.facing/,
        '战斗向左时主武器必须水平镜像',
    );
    execFileSync('python3', [
        path.join(import.meta.dirname, 'verify_part_assembly_sprites.py'),
    ], {
        input: JSON.stringify(entries.map((entry) => ({
            partId: entry.partId,
            slot: entry.slot,
            sizeClass: entry.sizeClass,
            mount: entry.mount,
            allowedBounds: entry.allowedBounds,
        }))),
        stdio: ['pipe', 'pipe', 'inherit'],
    });
    console.log('26 部件装配契约、512 共画布、挂点层级和共享视图回退校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}

function catalogueIssues(issues) {
    return [...issues];
}
