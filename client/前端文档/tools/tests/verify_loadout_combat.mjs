import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-loadout-combat-'));

function closeTo(actual, expected, message, epsilon = 0.001) {
    assert.ok(
        Math.abs(actual - expected) < epsilon,
        `${message}：期望 ${expected}，实际 ${actual}`,
    );
}

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/LoadoutCatalogManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/LoadoutRules.ts'),
        path.join(projectRoot, 'assets/scripts/models/LoadoutCombatModel.ts'),
        path.join(projectRoot, 'assets/scripts/managers/UnitManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/CombatManager.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { LoadoutCatalogManager } = require(
        path.join(output, 'managers/LoadoutCatalogManager.js'),
    );
    const { resolveLoadoutStats } = require(
        path.join(output, 'managers/LoadoutRules.js'),
    );
    const {
        LoadoutCombatModel,
        loadoutArmorFacing,
        quantizeLoadoutDirection,
        quantizeLoadoutDirectionWithHysteresis,
        loadoutDirectionRadians,
        loadoutWeaponRotationRadians,
    } = require(path.join(output, 'models/LoadoutCombatModel.js'));
    const { UnitManager } = require(
        path.join(output, 'managers/UnitManager.js'),
    );
    const { CombatManager } = require(
        path.join(output, 'managers/CombatManager.js'),
    );
    const { BattlefieldModel } = require(
        path.join(output, 'models/BattlefieldModel.js'),
    );
    const { BattleUnitModel } = require(
        path.join(output, 'models/BattleUnitModel.js'),
    );

    const catalog = new LoadoutCatalogManager();
    catalog.load(JSON.parse(readFileSync(
        path.join(projectRoot, 'assets/config/loadout.p0.json'),
        'utf8',
    )));
    const armor = catalog.findArmor('armor-track-test');
    const weapon = catalog.findWeapon('weapon-cannon-test');
    const railWeapon = catalog.findWeapon('weapon-cannon-rail');
    const flameWeapon = catalog.findWeapon('weapon-flame-bellows');
    const laserWeapon = catalog.findWeapon('weapon-laser-helix');
    const vulcanWeapon = catalog.findWeapon('weapon-autocannon-vulcan');
    const missileWeapon = catalog.findWeapon('weapon-missile-swarm');
    const energyBreakerWeapon = catalog.findWeapon('weapon-energy-breaker');
    assert.ok(armor);
    assert.ok(weapon);
    assert.ok(railWeapon);
    assert.ok(flameWeapon);
    assert.ok(laserWeapon);
    assert.ok(vulcanWeapon);
    assert.ok(missileWeapon);
    assert.ok(energyBreakerWeapon);
    assert.equal(weapon.visual.renderMode, 'EIGHT_DIR');
    assert.equal(railWeapon.visual.renderMode, 'EIGHT_DIR');
    assert.equal(flameWeapon.visual.renderMode, 'EIGHT_DIR');
    assert.equal(laserWeapon.visual.renderMode, 'EIGHT_DIR');
    assert.equal(vulcanWeapon.visual.renderMode, 'EIGHT_DIR');
    assert.equal(missileWeapon.visual.renderMode, 'EIGHT_DIR');
    assert.equal(energyBreakerWeapon.visual.renderMode, 'EIGHT_DIR');
    assert.ok(railWeapon.visual.directionFrames);
    assert.ok(railWeapon.visual.directionMuzzleOffsets);
    const growth = {
        slotLevels: { armor: 1, weapon: 1 },
        itemSockets: {},
    };
    const effective = resolveLoadoutStats(armor, weapon, growth);
    const input = { armor, weapon, effective };

    assert.equal(quantizeLoadoutDirection(-Math.PI / 2), 'S');
    assert.equal(quantizeLoadoutDirection(-Math.PI / 4), 'SE');
    assert.equal(quantizeLoadoutDirection(0), 'E');
    assert.equal(quantizeLoadoutDirection(Math.PI / 4), 'NE');
    assert.equal(quantizeLoadoutDirection(Math.PI / 2), 'N');
    assert.equal(quantizeLoadoutDirection(3 * Math.PI / 4), 'NW');
    assert.equal(quantizeLoadoutDirection(Math.PI), 'W');
    assert.equal(quantizeLoadoutDirection(-3 * Math.PI / 4), 'SW');
    closeTo(loadoutDirectionRadians('SE'), -Math.PI / 4, 'SE 角度');
    closeTo(loadoutDirectionRadians('N'), Math.PI / 2, 'N 角度');
    const degrees = (value) => value * Math.PI / 180;
    assert.equal(
        quantizeLoadoutDirectionWithHysteresis(degrees(20), 'NE'),
        'NE',
        '瞄准角未越过迟滞区时武器不得闪回相邻方向帧',
    );
    assert.equal(
        quantizeLoadoutDirectionWithHysteresis(degrees(10), 'NE'),
        'E',
        '瞄准角越过迟滞区后必须切换武器方向帧',
    );

    const combat = new LoadoutCombatModel(input);
    assert.equal(combat.direction, 'S');
    assert.equal(combat.setMovementVector(1, -1), true);
    assert.equal(combat.direction, 'SE');
    closeTo(combat.bodyFacingRadians, -Math.PI / 4, '车体 SE 朝向');
    combat.aimAt({ x: 0, y: 0 }, { x: 100, y: 100 });
    closeTo(combat.weaponAimRadians, Math.PI / 4, '炮塔 NE 瞄准');
    assert.equal(combat.direction, 'SE', '炮塔瞄准不能改动车体方向');
    closeTo(
        combat.weaponRotationRadians,
        0,
        '八方向默认武器节点不得旋转',
    );
    const muzzle = combat.muzzlePoint({ x: 0, y: 0 });
    closeTo(muzzle.x, 16.76, 'NE 炮口 X', 0.05);
    closeTo(muzzle.y, 19.76, 'NE 炮口 Y', 0.05);

    const rotatingWeapon = {
        ...weapon,
        visual: {
            ...weapon.visual,
            renderMode: 'ROTATING',
        },
    };
    const rotatingEffective = resolveLoadoutStats(
        armor,
        rotatingWeapon,
        growth,
    );
    const rotatingCombat = new LoadoutCombatModel({
        armor,
        weapon: rotatingWeapon,
        effective: rotatingEffective,
    });
    rotatingCombat.aimAt({ x: 0, y: 0 }, { x: 100, y: 100 });
    closeTo(
        rotatingCombat.weaponRotationRadians,
        loadoutWeaponRotationRadians(Math.PI / 4),
        '兼容旋转武器仍需保持连续旋转',
    );

    const railEffective = resolveLoadoutStats(armor, railWeapon, growth);
    const railCombat = new LoadoutCombatModel({
        armor,
        weapon: railWeapon,
        effective: railEffective,
    });
    assert.equal(railCombat.weaponDirection, 'S');
    assert.equal(
        railCombat.weaponRotationRadians,
        0,
        '八方向武器节点不得再连续旋转',
    );
    const railSouthMuzzle = railCombat.muzzlePoint({ x: 0, y: 0 });
    closeTo(railSouthMuzzle.x, 0, '磁轨炮 S 炮口 X', 0.02);
    closeTo(railSouthMuzzle.y, -25.64, '磁轨炮 S 炮口 Y', 0.03);
    railCombat.aimAt({ x: 0, y: 0 }, { x: 100, y: 100 });
    assert.equal(railCombat.weaponDirection, 'NE');
    assert.equal(railCombat.weaponRotationRadians, 0);
    const railNorthEastMuzzle = railCombat.muzzlePoint({ x: 0, y: 0 });
    closeTo(railNorthEastMuzzle.x, 20.74, '磁轨炮 NE 炮口 X', 0.03);
    closeTo(railNorthEastMuzzle.y, 18.58, '磁轨炮 NE 炮口 Y', 0.03);
    const laserMuzzleEffective = resolveLoadoutStats(
        armor,
        laserWeapon,
        growth,
    );
    const laserMuzzleCombat = new LoadoutCombatModel({
        armor,
        weapon: laserWeapon,
        effective: laserMuzzleEffective,
    });
    assert.equal(laserMuzzleCombat.weaponDirection, 'S');
    assert.equal(laserMuzzleCombat.weaponRotationRadians, 0);
    laserMuzzleCombat.aimAt({ x: 0, y: 0 }, { x: 100, y: 100 });
    assert.equal(laserMuzzleCombat.weaponDirection, 'NE');
    assert.equal(laserMuzzleCombat.weaponRotationRadians, 0);
    const laserNorthEastMuzzle = laserMuzzleCombat.muzzlePoint({ x: 0, y: 0 });
    closeTo(
        laserNorthEastMuzzle.x,
        18.66,
        '激光炮 NE 炮口 X',
        0.03,
    );
    closeTo(
        laserNorthEastMuzzle.y,
        20.09,
        '激光炮 NE 炮口 Y',
        0.03,
    );
    const vulcanEffective = resolveLoadoutStats(
        armor,
        vulcanWeapon,
        growth,
    );
    const vulcanCombat = new LoadoutCombatModel({
        armor,
        weapon: vulcanWeapon,
        effective: vulcanEffective,
    });
    assert.equal(vulcanCombat.weaponDirection, 'S');
    assert.equal(vulcanCombat.weaponRotationRadians, 0);
    vulcanCombat.aimAt({ x: 0, y: 0 }, { x: 100, y: 100 });
    assert.equal(vulcanCombat.weaponDirection, 'NE');
    assert.equal(vulcanCombat.weaponRotationRadians, 0);
    const vulcanNorthEastMuzzle = vulcanCombat.muzzlePoint({ x: 0, y: 0 });
    closeTo(
        vulcanNorthEastMuzzle.x,
        21.07,
        '火神机炮 NE 炮口 X',
        0.03,
    );
    closeTo(
        vulcanNorthEastMuzzle.y,
        22.61,
        '火神机炮 NE 炮口 Y',
        0.03,
    );
    const missileEffective = resolveLoadoutStats(
        armor,
        missileWeapon,
        growth,
    );
    const missileCombat = new LoadoutCombatModel({
        armor,
        weapon: missileWeapon,
        effective: missileEffective,
    });
    assert.equal(missileCombat.weaponDirection, 'S');
    assert.equal(missileCombat.weaponRotationRadians, 0);
    missileCombat.aimAt({ x: 0, y: 0 }, { x: 100, y: 100 });
    assert.equal(missileCombat.weaponDirection, 'NE');
    assert.equal(missileCombat.weaponRotationRadians, 0);
    const missileNorthEastMuzzle = missileCombat.muzzlePoint({ x: 0, y: 0 });
    closeTo(
        missileNorthEastMuzzle.x,
        21.12,
        '导弹舱 NE 发射口 X',
        0.03,
    );
    closeTo(
        missileNorthEastMuzzle.y,
        14.24,
        '导弹舱 NE 发射口 Y',
        0.03,
    );
    const energyBreakerEffective = resolveLoadoutStats(
        armor,
        energyBreakerWeapon,
        growth,
    );
    const energyBreakerCombat = new LoadoutCombatModel({
        armor,
        weapon: energyBreakerWeapon,
        effective: energyBreakerEffective,
    });
    assert.equal(energyBreakerCombat.weaponDirection, 'S');
    assert.equal(energyBreakerCombat.weaponRotationRadians, 0);
    energyBreakerCombat.aimAt({ x: 0, y: 0 }, { x: 100, y: 100 });
    assert.equal(energyBreakerCombat.weaponDirection, 'NE');
    assert.equal(energyBreakerCombat.weaponRotationRadians, 0);
    const energyBreakerNorthEastMuzzle = energyBreakerCombat.muzzlePoint({
        x: 0,
        y: 0,
    });
    closeTo(
        energyBreakerNorthEastMuzzle.x,
        19.31,
        '破城能量炮 NE 炮口 X',
        0.03,
    );
    closeTo(
        energyBreakerNorthEastMuzzle.y,
        21.48,
        '破城能量炮 NE 炮口 Y',
        0.03,
    );
    assert.equal(railCombat.weaponAttackActive, true);
    railCombat.setMovementVector(1, 0);
    assert.equal(railCombat.direction, 'E');
    assert.equal(
        railCombat.weaponDirection,
        'NE',
        '攻击状态移动时武器必须继续对准敌人',
    );
    railCombat.tick(0.49, false);
    assert.equal(
        railCombat.weaponAttackActive,
        true,
        '射程内无敌人 500ms 内仍保持攻击瞄准',
    );
    assert.equal(railCombat.weaponDirection, 'NE');
    railCombat.tick(0.02, false);
    assert.equal(railCombat.weaponAttackActive, false);
    assert.equal(
        railCombat.weaponDirection,
        'E',
        '退出攻击状态后武器方向必须与车体方向一致',
    );
    railCombat.setMovementVector(0, 1);
    assert.equal(railCombat.direction, 'N');
    assert.equal(railCombat.weaponDirection, 'N');
    railCombat.aimAt({ x: 0, y: 0 }, { x: 100, y: 0 });
    railCombat.tick(0.4, false);
    railCombat.aimAt({ x: 0, y: 0 }, { x: 100, y: -100 });
    railCombat.tick(0.4, false);
    assert.equal(
        railCombat.weaponAttackActive,
        true,
        '500ms 宽限期内重新发现敌人必须延续攻击状态',
    );

    assert.equal(combat.energy, 100);
    assert.equal(combat.beginShot(), 1);
    closeTo(combat.energy, 80, '首发射击后能量');
    combat.tick(1);
    closeTo(combat.energy, 92, '1 秒回能后能量');
    combat.energy = 0;
    assert.equal(combat.beginShot(), null, '能量不足不能开火');
    assert.equal(combat.shotCount, 1, '能量不足不能推进四发计数');

    closeTo(
        new LoadoutCombatModel(input).mitigateIncomingDamage(50, 0),
        38.46,
        '基础装甲减伤',
    );
    const directional = new LoadoutCombatModel(input);
    directional.setMovementVector(0, 1);
    assert.equal(directional.direction, 'N');
    assert.equal(
        loadoutArmorFacing(Math.PI / 2, -Math.PI / 2),
        'FRONT',
    );
    assert.equal(
        loadoutArmorFacing(Math.PI / 2, Math.PI),
        'SIDE',
    );
    assert.equal(
        loadoutArmorFacing(Math.PI / 2, Math.PI / 2),
        'REAR',
    );
    const frontDamage = directional.mitigateIncomingDamage(50, 0, -Math.PI / 2);
    const sideDamage = directional.mitigateIncomingDamage(50, 0, Math.PI);
    const rearDamage = directional.mitigateIncomingDamage(50, 0, Math.PI / 2);
    closeTo(frontDamage, 36.36, '正面受击减伤');
    closeTo(sideDamage, 38.46, '侧面受击减伤');
    closeTo(rearDamage, 39.84, '背面受击减伤');
    assert.ok(
        rearDamage / frontDamage >= 1.08,
        '正背面受击差异必须达到可感知阈值',
    );
    assert.equal(directional.lastIncomingFacing, 'REAR');
    const levelFiveStats = resolveLoadoutStats(armor, weapon, {
        slotLevels: { armor: 5, weapon: 5 },
        itemSockets: {},
    });
    const levelFive = new LoadoutCombatModel({
        armor,
        weapon,
        effective: levelFiveStats,
    });
    assert.deepEqual(
        levelFive.tryActivateEmergencyShield(340, 1000),
        { ratio: 0.2, seconds: 8 },
    );
    assert.equal(
        levelFive.tryActivateEmergencyShield(300, 1000),
        null,
        '应急护盾每场只能触发一次',
    );

    const units = new UnitManager();
    const army = units.createCampaignPlayerArmy({ loadoutCombat: input });
    const commander = army[0];
    assert.equal(commander.id, 'P-COMMANDER');
    assert.ok(commander.loadoutCombat);
    assert.equal(commander.appearance, null);
    assert.equal(commander.maxHp, 1000);
    assert.equal(commander.armor, 30);
    assert.equal(commander.attack, 90);
    closeTo(commander.moveSpeed, 48, '战斗移动速度');
    assert.equal(commander.weapons.length, 1);
    closeTo(commander.weapons[0].definition.attackInterval, 1.2, '射击间隔');
    assert.equal(commander.weapons[0].definition.damageScale, 1);
    assert.equal(commander.weapons[0].mountSlot, null);

    commander.position = { x: 0, y: 0 };
    commander.setMoveFacing(1, -1);
    assert.equal(commander.loadoutCombat.direction, 'SE');
    closeTo(commander.facingRadians, -Math.PI / 4, '单位车体朝向');
    commander.faceTowards({ x: 100, y: 100 });
    closeTo(commander.loadoutCombat.weaponAimRadians, Math.PI / 4, '单位炮塔瞄准');
    assert.equal(commander.loadoutCombat.direction, 'SE');

    const field = new BattlefieldModel();
    const enemy = new BattleUnitModel({
        id: 'E-TARGET',
        faction: 'ENEMY',
        role: 'CANNON',
        displayName: '靶机',
        x: 200,
        y: 0,
        maxHp: 10000,
        armor: 50,
        attack: 1,
        attackRange: 1,
        moveSpeed: 0,
        aggroRange: 0,
        attackInterval: 10,
        radius: 8,
    });
    field.units.set(commander.id, commander);
    field.units.set(enemy.id, enemy);
    commander.targetId = enemy.id;
    commander.weapons[0].cooldown = 0;
    commander.faceTowards(enemy.position);
    const expectedMuzzle = commander.muzzlePoint('SHELL');
    const combatManager = new CombatManager();
    const firstEvents = combatManager.update(field, 0.01);
    assert.equal(field.projectiles.length, 1, '有能量时必须发射一枚弹丸');
    closeTo(field.projectiles[0].damage, 72, '穿甲和装甲减伤后的伤害');
    closeTo(field.projectiles[0].origin.x, expectedMuzzle.x, '弹丸起点 X');
    closeTo(field.projectiles[0].origin.y, expectedMuzzle.y, '弹丸起点 Y');
    closeTo(commander.loadoutCombat.energy, 80, '射击消耗能量');
    closeTo(commander.weapons[0].cooldown, 1.2, '炮塔冷却读取新武器间隔');
    assert.ok(firstEvents.some((event) => event.type === 'MUZZLE'));

    commander.loadoutCombat.energy = 0;
    commander.weapons[0].cooldown = 0;
    field.projectiles.length = 0;
    combatManager.update(field, 0.01);
    assert.equal(field.projectiles.length, 0, '能量不足时不能发射');
    closeTo(commander.weapons[0].cooldown, 0, '能量不足时不进入冷却');

    assert.ok(laserWeapon, '第二批必须提供棱镜激光炮');
    const laserEffective = resolveLoadoutStats(armor, laserWeapon, growth);
    const laserInput = {
        armor,
        weapon: laserWeapon,
        effective: laserEffective,
    };
    const laserCommander = units
        .createCampaignPlayerArmy({ loadoutCombat: laserInput })[0];
    const laserTarget = new BattleUnitModel({
        id: 'E-LASER-TARGET',
        faction: 'ENEMY',
        role: 'BOSS',
        displayName: '激光靶机',
        x: Math.max(40, laserEffective.weapon.attackRange - 20),
        y: 0,
        maxHp: 12000,
        armor: 32,
        attack: 1,
        attackRange: 1,
        moveSpeed: 0,
        aggroRange: 0,
        attackInterval: 10,
        radius: 24,
        initialCooldown: 999,
    });
    const laserField = new BattlefieldModel();
    laserCommander.position = { x: 0, y: 0 };
    laserCommander.targetId = laserTarget.id;
    laserCommander.weapons[0].cooldown = 0;
    laserField.units.set(laserCommander.id, laserCommander);
    laserField.units.set(laserTarget.id, laserTarget);
    const laserCombat = new CombatManager();
    laserCombat.update(laserField, 0.01);
    closeTo(
        laserCommander.weapons[0].cooldown,
        0.28,
        '两槽位激光必须按 attackInterval 射击',
    );
    closeTo(
        laserCommander.actionLockSeconds,
        0,
        '两槽位激光不得套用旧版长光束动作锁',
    );
    for (let index = 0; index < 600; index += 1) {
        laserCombat.update(laserField, 1 / 15);
    }
    assert.ok(
        laserCommander.loadoutCombat.telemetrySnapshot()
            .energyBlockedSeconds > 0,
        '棱镜激光连续射击必须形成真实空能等待',
    );

    const dustField = new BattlefieldModel();
    const dustUnit = units.createCampaignPlayerArmy({ loadoutCombat: input })[0];
    dustUnit.loadoutCombat.energy = 0;
    dustUnit.targetId = null;
    dustUnit.position = { x: 0, y: 0 };
    dustField.units.set(dustUnit.id, dustUnit);
    const dustCombat = new CombatManager();
    dustCombat.update(dustField, 0.01);
    dustUnit.position.x = 1;
    dustUnit.state = 'MOVE';
    const dustEvents = dustCombat.update(dustField, 0.18);
    assert.ok(
        dustEvents.some(
            (event) => event.type === 'TRAIL' && event.faction === 'PLAYER',
        ),
        '履带移动必须产生独立尘土事件',
    );

    const directionField = new BattlefieldModel();
    const directionPlayer = units
        .createCampaignPlayerArmy({ loadoutCombat: input })[0];
    directionPlayer.targetId = null;
    directionPlayer.position = { x: 0, y: 0 };
    directionPlayer.loadoutCombat.energy = 0;
    directionPlayer.setMoveFacing(0, 1);
    const northAttacker = new BattleUnitModel({
        id: 'E-NORTH',
        faction: 'ENEMY',
        role: 'CANNON',
        displayName: '正面靶机',
        x: 0,
        y: 100,
        maxHp: 100,
        armor: 0,
        attack: 50,
        attackRange: 200,
        moveSpeed: 0,
        aggroRange: 200,
        attackInterval: 10,
        radius: 5,
        initialCooldown: 0,
    });
    northAttacker.targetId = directionPlayer.id;
    directionField.units.set(directionPlayer.id, directionPlayer);
    directionField.units.set(northAttacker.id, northAttacker);
    new CombatManager().update(directionField, 0.01);
    closeTo(directionPlayer.hp, 963.64, '战斗管理器必须按来袭方向结算正面护甲');
    assert.equal(directionPlayer.loadoutCombat.lastIncomingFacing, 'FRONT');

    console.log('两槽位战斗模型、独立炮塔、能量、减伤与履带尘土校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
