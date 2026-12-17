import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-slot-milestones-'));
let BattleUnitModel;
let WeaponCatalog;
let BattlefieldModel;
let CombatManager;

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/models/SlotMilestoneModel.ts'),
        path.join(projectRoot, 'assets/scripts/managers/CombatManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/UnitManager.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const {
        activeSlotMilestoneCount,
        resolveSlotMilestoneTiers,
        SLOT_MILESTONES,
    } = require(path.join(
        output,
        'models/SlotMilestoneModel.js',
    ));
    ({ CombatManager } = require(
        path.join(output, 'managers/CombatManager.js'),
    ));
    const { UnitManager } = require(
        path.join(output, 'managers/UnitManager.js'),
    );
    ({ BattlefieldModel } = require(
        path.join(output, 'models/BattlefieldModel.js'),
    ));
    ({ BattleUnitModel } = require(
        path.join(output, 'models/BattleUnitModel.js'),
    ));
    ({ WeaponCatalog } = require(
        path.join(output, 'managers/WeaponCatalog.js'),
    ));

    const selection = {
        core: 'core-r2',
        upper: 'upper-reactive',
        lower: 'lower-track',
        primaryWeapon: 'weapon-cannon',
        secondaryWeapon: 'weapon-missile',
        aux: 'aux-repair',
    };
    const tiers = resolveSlotMilestoneTiers({
        core: 3,
        upper: 5,
        lower: 2,
        primaryWeapon: 5,
        secondaryWeapon: 3,
        aux: 4,
    }, selection);
    assert.deepEqual(tiers, {
        core: 3,
        upper: 5,
        lower: 0,
        primaryWeapon: 5,
        secondaryWeapon: 3,
        aux: 3,
    });
    assert.equal(
        activeSlotMilestoneCount(tiers),
        7,
        'Lv.5 必须同时计入 Lv.3 与 Lv.5 两项里程碑',
    );
    const withoutOptional = resolveSlotMilestoneTiers({
        secondaryWeapon: 5,
        aux: 5,
    }, { ...selection, secondaryWeapon: null, aux: null });
    assert.equal(withoutOptional.secondaryWeapon, 0);
    assert.equal(withoutOptional.aux, 0);
    for (const slot of Object.keys(SLOT_MILESTONES)) {
        assert.equal(SLOT_MILESTONES[slot].length, 2);
        assert.deepEqual(
            SLOT_MILESTONES[slot].map((entry) => entry.level),
            [3, 5],
        );
    }

    const loadout = {
        selection,
        slotLevels: {
            core: 3,
            upper: 5,
            lower: 3,
            primaryWeapon: 5,
            secondaryWeapon: 3,
            aux: 5,
        },
        stats: {
            hp: 100,
            armor: 20,
            mass: 100,
            speed: 3,
            firepower: 80,
            energyCapacity: 60,
            energyRegen: 5,
            energyDemand: 20,
        },
    };
    const playerUnits = new UnitManager().createCampaignPlayerArmy(loadout);
    const commander = playerUnits.find((unit) => unit.id === 'P-COMMANDER');
    assert.deepEqual(
        commander.weapons.map((weapon) => weapon.definition.kind),
        ['SHELL', 'MISSILE'],
        '主机甲必须实例化蓝图选择的主武器和副武器',
    );
    assert.deepEqual(
        commander.weapons.map((weapon) => weapon.mountSlot),
        ['primaryWeapon', 'secondaryWeapon'],
    );
    assert.equal(commander.milestones.lower, 3);
    assert.ok(
        Math.abs(commander.moveSpeed - (34 + 3 * 3) * 1.1) < 0.001,
        '下身 Lv.3 必须提高主机甲移动速度 10%',
    );

    const primaryField = new BattlefieldModel();
    const primaryShooter = addUnit(primaryField, {
        id: 'P-PRIMARY',
        attack: 100,
        weapons: [WeaponCatalog.get('SHELL')],
        weaponSlots: ['primaryWeapon'],
        milestones: { core: 3, primaryWeapon: 5 },
        targetId: 'E-PRIMARY',
    });
    addUnit(primaryField, {
        id: 'E-PRIMARY',
        faction: 'ENEMY',
        x: 200,
        maxHp: 100000,
    });
    const primaryCombat = new CombatManager();
    const primaryDamages = [];
    for (let index = 0; index < 4; index += 1) {
        primaryShooter.weapons[0].cooldown = 0;
        primaryCombat.update(primaryField, 0.01);
        primaryDamages.push(
            primaryField.projectiles[
                primaryField.projectiles.length - 1
            ].damage,
        );
    }
    assert.ok(Math.abs(primaryDamages[0] - 212.8) < 0.001);
    assert.ok(Math.abs(primaryDamages[3] - 340.48) < 0.001);
    assert.ok(
        Math.abs(primaryShooter.weapons[0].cooldown - 1.3 * 0.92) < 0.001,
        '核心 Lv.3 必须缩短全部武器冷却 8%',
    );

    const secondaryField = new BattlefieldModel();
    addUnit(secondaryField, {
        id: 'P-SECONDARY',
        attack: 100,
        weapons: [WeaponCatalog.get('SHELL')],
        weaponSlots: ['secondaryWeapon'],
        milestones: { secondaryWeapon: 5 },
        targetId: 'E-SECONDARY',
    });
    addUnit(secondaryField, {
        id: 'E-SECONDARY',
        faction: 'ENEMY',
        x: 200,
        maxHp: 100000,
    });
    new CombatManager().update(secondaryField, 0.01);
    assert.equal(
        secondaryField.projectiles.length,
        2,
        '副武器 Lv.5 每次开火必须额外生成一枚弹丸',
    );
    assert.ok(
        Math.abs(
            secondaryField.projectiles[1].damage
                / secondaryField.projectiles[0].damage
                - 0.55,
        ) < 0.001,
    );
    assert.ok(
        secondaryField.projectiles[0].origin.x
            !== secondaryField.projectiles[1].origin.x
            || secondaryField.projectiles[0].origin.y
                !== secondaryField.projectiles[1].origin.y,
        '额外弹丸必须使用独立弹道起点',
    );
    assert.ok(
        Math.abs(
            secondaryField.units.get('P-SECONDARY')
                .weapons[0].cooldown
                - 1.3 * 0.85,
        ) < 0.001,
    );

    const chargeField = new BattlefieldModel();
    const chargeShooter = addUnit(chargeField, {
        id: 'P-CHARGE',
        attack: 100,
        weapons: [WeaponCatalog.get('BULLET')],
        weaponSlots: ['primaryWeapon'],
        milestones: { lower: 5 },
    });
    const chargeCombat = new CombatManager();
    for (let step = 0; step < 3; step += 1) {
        chargeShooter.position.x += 10;
        chargeCombat.update(chargeField, 1);
    }
    assert.equal(chargeShooter.lowerChargedShotReady, true);
    addUnit(chargeField, {
        id: 'E-CHARGE',
        faction: 'ENEMY',
        x: chargeShooter.position.x + 100,
        maxHp: 100000,
    });
    chargeShooter.targetId = 'E-CHARGE';
    chargeShooter.weapons[0].cooldown = 0;
    chargeCombat.update(chargeField, 0.01);
    assert.ok(
        Math.abs(
            chargeField.projectiles[
                chargeField.projectiles.length - 1
            ].damage - 125,
        ) < 0.001,
        '下身 Lv.5 蓄能后下一发伤害必须提高 25%',
    );
    assert.equal(chargeShooter.lowerChargedShotReady, false);

    const defenseField = new BattlefieldModel();
    addUnit(defenseField, {
        id: 'P-DEFENSE-ATTACKER',
        attack: 200,
        targetId: 'P-DEFENSE',
    });
    const armored = addUnit(defenseField, {
        id: 'P-DEFENSE',
        maxHp: 1000,
        milestones: { upper: 3 },
    });
    new CombatManager().update(defenseField, 0.01);
    assert.ok(Math.abs(armored.hp - (1000 - 200 * 0.92)) < 0.001);

    const emergencyField = new BattlefieldModel();
    addUnit(emergencyField, {
        id: 'P-EMERGENCY-ATTACKER',
        attack: 30,
        targetId: 'P-EMERGENCY',
    });
    const emergency = addUnit(emergencyField, {
        id: 'P-EMERGENCY',
        maxHp: 100,
        milestones: { upper: 5 },
    });
    emergency.hp = 30;
    const emergencyEvents = new CombatManager().update(emergencyField, 0.01);
    assert.ok(emergency.hp > 0);
    assert.ok(Math.abs(emergency.shield - 20) < 0.001);
    assert.equal(emergency.shieldSeconds, 8);
    assert.ok(emergencyEvents.some((event) => event.type === 'SHIELD'));

    const repairField = new BattlefieldModel();
    const repair = addUnit(repairField, {
        id: 'P-REPAIR',
        maxHp: 100,
        milestones: { aux: 3 },
    });
    repair.hp = 50;
    const repairEvents = new CombatManager().update(repairField, 8);
    assert.equal(repair.hp, 52);
    assert.ok(repairEvents.some((event) => event.type === 'HEAL'));

    const auxFiveField = new BattlefieldModel();
    const auxFive = addUnit(auxFiveField, {
        id: 'P-AUX-FIVE',
        maxHp: 100,
        milestones: { aux: 5 },
    });
    auxFive.hp = 40;
    const auxFiveEvents = new CombatManager().update(auxFiveField, 6);
    assert.equal(auxFive.hp, 43);
    assert.equal(auxFive.shield, 6);
    assert.equal(auxFive.shieldSeconds, 4);
    assert.ok(auxFiveEvents.some((event) => event.type === 'HEAL'));
    assert.ok(auxFiveEvents.some((event) => event.type === 'SHIELD'));

    const normalKill = simulateKill(3);
    const refundKill = simulateKill(5);
    assert.ok(
        Math.abs(
            normalKill.weaponCooldown - refundKill.weaponCooldown - 0.45,
        ) < 0.01,
        '核心 Lv.5 击杀后必须立即减少 0.45 秒武器冷却',
    );

    console.log('六槽位十二项里程碑全部进入战斗逻辑并通过回归');
} finally {
    rmSync(output, { recursive: true, force: true });
}

function addUnit(field, overrides) {
    const faction = overrides.faction ?? 'PLAYER';
    const unit = new BattleUnitModel({
        id: overrides.id,
        faction,
        role: 'COMMANDER',
        displayName: overrides.id,
        x: overrides.x ?? 0,
        y: overrides.y ?? 0,
        maxHp: overrides.maxHp ?? 1000,
        armor: overrides.armor ?? 0,
        attack: overrides.attack ?? 1,
        attackRange: overrides.attackRange ?? 500,
        moveSpeed: 0,
        aggroRange: 500,
        attackInterval: 1,
        radius: 8,
        initialCooldown: 0,
        weapons: overrides.weapons ?? [],
        weaponSlots: overrides.weaponSlots ?? [],
        milestones: overrides.milestones ?? {},
    });
    unit.targetId = overrides.targetId ?? null;
    field.units.set(unit.id, unit);
    return unit;
}

function simulateKill(coreTier) {
    const field = new BattlefieldModel();
    const shooter = addUnit(field, {
        id: `P-KILL-${coreTier}`,
        attack: 20,
        weapons: [WeaponCatalog.get('BULLET')],
        weaponSlots: ['primaryWeapon'],
        milestones: { core: coreTier },
        targetId: `E-KILL-${coreTier}`,
    });
    const target = addUnit(field, {
        id: `E-KILL-${coreTier}`,
        faction: 'ENEMY',
        x: 50,
        maxHp: 1,
    });
    const combat = new CombatManager();
    for (let tick = 0; tick < 100 && target.alive; tick += 1) {
        combat.update(field, 0.01);
    }
    assert.equal(target.alive, false);
    return {
        weaponCooldown: shooter.weapons[0].cooldown,
    };
}
