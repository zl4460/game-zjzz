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
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-part-growth-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/PartGrowthRules.ts'),
        path.join(projectRoot, 'assets/scripts/managers/AssemblyManager.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const rules = require(path.join(output, 'managers/PartGrowthRules.js'));
    const { AssemblyManager } = require(path.join(output, 'managers/AssemblyManager.js'));
    const { CatalogManager } = require(path.join(output, 'managers/CatalogManager.js'));
    const { MechBlueprintModel } = require(path.join(output, 'models/BlueprintModel.js'));

    const catalog = new CatalogManager();
    catalog.load(JSON.parse(readFileSync(
        path.join(projectRoot, 'assets/config/parts.p0.json'),
        'utf8',
    )));

    assert.deepEqual(rules.getUpgradeCost(2), {
        targetLevel: 2,
        metal: 40,
        crystal: 0,
        calibrationChips: 1,
    });
    assert.deepEqual(rules.getUpgradeCost(5), {
        targetLevel: 5,
        metal: 260,
        crystal: 3,
        calibrationChips: 7,
    });
    assert.deepEqual(rules.getUpgradeCost(6), {
        targetLevel: 6,
        metal: 350,
        crystal: 3,
        calibrationChips: 8,
    });
    assert.equal(rules.getUpgradeCost(9999)?.targetLevel, 9999);
    assert.equal(rules.getUpgradeCost(10000), null);
    assert.equal(rules.getSocketUnlockLevel(0), 3);
    assert.equal(rules.getSocketUnlockLevel(1), 5);
    assert.equal(rules.getSocketUnlockLevel(2), -1);
    assert.equal(rules.getChipDefinitions().length, 18);

    assert.equal(rules.getChipDefinition('chip-firepower-common').value, 10);
    assert.equal(rules.getChipDefinition('chip-firepower-fine').value, 15);
    assert.equal(rules.getChipDefinition('chip-firepower-rare').value, 20);
    assert.equal(rules.getChipDefinition('chip-armor-common').value, 2);
    assert.equal(rules.getChipDefinition('chip-regen-common').value, 2);
    assert.equal(rules.getChipDefinition('chip-speed-common').value, 0.3);
    assert.equal(rules.getChipDefinition('chip-speed-fine').value, 0.45);
    assert.equal(rules.getChipDefinition('chip-speed-rare').value, 0.6);

    const core = catalog.get('core-r2');
    const upper = catalog.get('upper-heavy');
    const lower = catalog.get('lower-track');
    const weapon = catalog.get('weapon-cannon');
    const aux = catalog.get('aux-repair');
    const fireChip = rules.getChipDefinition('chip-firepower-common');
    const armorChip = rules.getChipDefinition('chip-armor-common');
    const energyChip = rules.getChipDefinition('chip-energy-common');
    const speedChip = rules.getChipDefinition('chip-speed-common');

    assert.equal(rules.acceptsChip(core, energyChip), true);
    assert.equal(rules.acceptsChip(core, fireChip), false);
    assert.equal(rules.acceptsChip(upper, armorChip), true);
    assert.equal(rules.acceptsChip(upper, energyChip), false);
    assert.equal(rules.acceptsChip(weapon, fireChip), true);
    assert.equal(rules.acceptsChip(weapon, energyChip), true);
    assert.equal(rules.acceptsChip(weapon, armorChip), false);
    assert.equal(rules.acceptsChip(lower, speedChip), true);
    assert.equal(rules.acceptsChip(lower, armorChip), false);
    assert.equal(rules.acceptsChip(aux, armorChip), true);
    assert.equal(rules.acceptsChip(aux, energyChip), true);
    assert.equal(rules.acceptsChip(aux, fireChip), false);

    assert.equal(rules.effectivePartHp(upper, 2), 170);
    assert.equal(rules.effectivePartArmor(upper, 2), 19);
    assert.equal(rules.effectivePartHp(lower, 2), 126);
    assert.equal(rules.effectivePartCarryCapacity(lower, 2), 166);
    assert.equal(rules.effectivePartEnergyCapacity(core, 3), 72);
    assert.equal(rules.effectivePartEnergyRegen(core, 3), 6);
    assert.equal(rules.effectivePartFirepower(weapon, 3), 55);
    assert.equal(rules.effectivePartEnergyCapacity(core, 6), 79);
    assert.equal(rules.effectivePartEnergyRegen(core, 6), 7);
    assert.equal(rules.effectivePartFirepower(weapon, 6), 62);
    assert.equal(rules.effectivePartHp(aux, 6), 18);

    const blueprint = new MechBlueprintModel('成长测试', {
        core: 'core-r2',
        upper: 'upper-heavy',
        lower: 'lower-track',
        primaryWeapon: 'weapon-cannon',
        secondaryWeapon: 'weapon-missile',
        aux: 'aux-repair',
    });
    const assembly = new AssemblyManager(catalog);
    const validation = assembly.validate(
        blueprint,
        undefined,
        {
            slotLevels: {
                core: 3,
                upper: 2,
                lower: 2,
            },
            partSockets: {
                'core-r2': { 0: 'chip-energy-common' },
            },
        },
    );
    assert.equal(validation.valid, true);
    assert.equal(validation.stats.hp, 385);
    assert.equal(validation.stats.armor, 30);
    assert.equal(validation.stats.energyCapacity, 80);
    assert.equal(validation.stats.energyRegen, 6);
    assert.equal(validation.stats.firepower, 82);

    console.log('客户端部件强化、芯片槽与属性计算规则校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
