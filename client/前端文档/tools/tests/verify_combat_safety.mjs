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
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-combat-safety-test-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/CombatManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/BattleManager.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { CombatManager } = require(
        path.join(output, 'managers/CombatManager.js'),
    );
    const { BattleManager } = require(
        path.join(output, 'managers/BattleManager.js'),
    );
    const { BattlefieldModel } = require(
        path.join(output, 'models/BattlefieldModel.js'),
    );
    const { BattleUnitModel } = require(
        path.join(output, 'models/BattleUnitModel.js'),
    );
    const { BattleProjectileModel } = require(
        path.join(output, 'models/BattleProjectileModel.js'),
    );
    const { WeaponCatalog } = require(
        path.join(output, 'managers/WeaponCatalog.js'),
    );

    const combat = new CombatManager();
    const field = new BattlefieldModel();
    const unit = (id, faction, x, y, hp = 1000, targetId = null) => {
        const model = new BattleUnitModel({
            id,
            faction,
            role: 'ASSAULT',
            displayName: id,
            x,
            y,
            maxHp: hp,
            armor: 0,
            attack: 20,
            attackRange: 120,
            moveSpeed: 0,
            aggroRange: 120,
            attackInterval: 1,
            radius: 8,
            initialCooldown: 0,
            weapons: [WeaponCatalog.get('BULLET')],
        });
        model.targetId = targetId;
        field.units.set(model.id, model);
        return model;
    };
    const first = unit('P-01', 'PLAYER', 0, 0, 1000, 'E-01');
    const second = unit('P-02', 'PLAYER', 0, 20, 1000, 'E-01');
    const target = unit('E-01', 'ENEMY', 50, 10, 10);

    let deathEvents = 0;
    for (let tick = 0; tick < 20; tick += 1) {
        deathEvents += combat.update(field, 1 / 15)
            .filter((event) => event.type === 'DEATH').length;
    }
    assert.equal(target.alive, false);
    assert.equal(
        first.kills + second.kills,
        1,
        '同一目标被同帧超杀时只能记一次击杀',
    );
    assert.equal(deathEvents, 1, '同一目标被同帧超杀时只能播放一次死亡');

    const missileCombat = new CombatManager();
    const missileField = new BattlefieldModel();
    const missileShooter = new BattleUnitModel({
        id: 'P-MISSILE',
        faction: 'PLAYER',
        role: 'MISSILE',
        displayName: '导弹测试机',
        x: 0,
        y: 0,
        maxHp: 1000,
        armor: 0,
        attack: 20,
        attackRange: 380,
        moveSpeed: 0,
        aggroRange: 380,
        attackInterval: 1.8,
        radius: 8,
        initialCooldown: 0,
        weapons: [WeaponCatalog.get('MISSILE')],
    });
    missileShooter.targetId = 'E-MISSILE-TARGET';
    const missileTarget = new BattleUnitModel({
        id: 'E-MISSILE-TARGET',
        faction: 'ENEMY',
        role: 'ASSAULT',
        displayName: '导弹目标',
        x: 300,
        y: 0,
        maxHp: 10000,
        armor: 0,
        attack: 1,
        attackRange: 1,
        moveSpeed: 0,
        aggroRange: 1,
        attackInterval: 1,
        radius: 8,
    });
    missileField.units.set(missileShooter.id, missileShooter);
    missileField.units.set(missileTarget.id, missileTarget);
    const firstMissileEvents = missileCombat.update(missileField, 1 / 15);
    const missile = missileField.projectiles[0];
    assert.ok(missile, '导弹单位应生成弹道');
    assert.ok(missile.speed > 120, '导弹首帧开始加速');
    assert.equal(missile.launchActive, true, '导弹应先进入上抛发射阶段');
    assert.ok(
        Math.sin(missile.facingRadians) > 0.5,
        '导弹发射初期必须带明显向上角度',
    );
    assert.ok(
        !firstMissileEvents.some((event) => event.type === 'TRAIL'),
        '导弹发射首帧不立即生成尾烟',
    );
    let previousSpeed = missile.speed;
    let previousFacing = missile.facingRadians;
    let trailEvents = 0;
    let launchTicks = 0;
    while (missile.launchActive && launchTicks < 20) {
        const events = missileCombat.update(missileField, 1 / 15);
        trailEvents += events.filter((event) => event.type === 'TRAIL').length;
        assert.ok(missile.speed >= previousSpeed, '导弹速度不能下降');
        let angleDelta = missile.facingRadians - previousFacing;
        while (angleDelta > Math.PI) {
            angleDelta -= Math.PI * 2;
        }
        while (angleDelta < -Math.PI) {
            angleDelta += Math.PI * 2;
        }
        assert.ok(
            Math.abs(angleDelta) < 1.2,
            '导弹上抛阶段不能突然翻转朝向',
        );
        const targetAngle = 0;
        assert.ok(
            missile.facingRadians >= targetAngle - 0.001
                && missile.facingRadians <= Math.PI / 2 + 0.001,
            '导弹转向必须从朝上单调过渡到目标方向',
        );
        previousSpeed = missile.speed;
        previousFacing = missile.facingRadians;
        launchTicks += 1;
    }
    assert.equal(missile.launchActive, false, '导弹上抛阶段必须按时结束');
    assert.ok(missile.position.y > 0, '导弹上抛阶段必须产生可见弧线');
    assert.ok(
        missile.position.y <= missile.launchRiseLimit + 0.001,
        '导弹上抛阶段不能超过配置的最高点',
    );
    assert.ok(trailEvents > 0, '导弹飞行期间必须生成池化尾烟事件');

    const handoff = { ...missile.lastTargetPosition };
    missileTarget.position = { x: 220, y: 240 };
    missileCombat.update(missileField, 1 / 15);
    assert.deepEqual(
        missile.lastTargetPosition,
        handoff,
        '导弹进入直射阶段后必须保持交接点，不再追踪移动目标',
    );
    missileTarget.state = 'DEAD';
    for (let tick = 0; tick < 4; tick += 1) {
        missileCombat.update(missileField, 1 / 15);
    }
    assert.equal(
        missile.alive,
        true,
        '导引目标死亡后导弹仍须飞完剩余路径，不能在半途消失',
    );
    for (let tick = 0; tick < 20 && missile.alive; tick += 1) {
        missileCombat.update(missileField, 1 / 15);
        assert.ok(missile.speed >= previousSpeed, '导弹速度不能下降');
        previousSpeed = missile.speed;
    }
    assert.ok(missile.speed <= 430, '导弹速度不能超过上限');

    const laserCombat = new CombatManager();
    const laserField = new BattlefieldModel();
    const laserShooter = new BattleUnitModel({
        id: 'P-LASER',
        faction: 'PLAYER',
        role: 'LASER',
        displayName: '激光测试机',
        x: 0,
        y: 0,
        maxHp: 1000,
        armor: 0,
        attack: 20,
        attackRange: 330,
        moveSpeed: 0,
        aggroRange: 330,
        attackInterval: 0.9,
        radius: 8,
        initialCooldown: 0,
        weapons: [WeaponCatalog.get('LASER')],
    });
    laserShooter.targetId = 'E-LASER-TARGET';
    const laserTarget = new BattleUnitModel({
        id: 'E-LASER-TARGET',
        faction: 'ENEMY',
        role: 'ASSAULT',
        displayName: '激光目标',
        x: 200,
        y: 0,
        maxHp: 20,
        armor: 0,
        attack: 1,
        attackRange: 1,
        moveSpeed: 0,
        aggroRange: 1,
        attackInterval: 1,
        radius: 8,
    });
    laserField.units.set(laserShooter.id, laserShooter);
    laserField.units.set(laserTarget.id, laserTarget);
    laserCombat.update(laserField, 1 / 15);
    const laserBeam = laserField.projectiles.find(
        (projectile) => projectile.kind === 'LASER',
    );
    assert.ok(laserBeam, '激光单位应生成持续光束');
    const hpAfterLaserHit = laserTarget.hp;
    assert.equal(laserTarget.alive, false, '低血量敌人应被激光击杀');
    assert.ok(
        laserShooter.actionLockSeconds >= 0.7,
        '激光释放后射手必须锁定动作',
    );
    laserShooter.targetId = null;
    for (let tick = 0; tick < 10; tick += 1) {
        laserCombat.update(laserField, 1 / 15);
    }
    assert.equal(laserBeam.alive, true, '激光显示时间应接近 800 毫秒');
    assert.equal(laserTarget.hp, hpAfterLaserHit, '激光只能结算一次伤害');
    for (let tick = 0; tick < 2; tick += 1) {
        laserCombat.update(laserField, 1 / 15);
    }
    assert.equal(laserBeam.alive, false, '激光显示 800 毫秒后必须回收');

    const straightCombat = new CombatManager();
    const straightField = new BattlefieldModel();
    const straightShooter = new BattleUnitModel({
        id: 'P-STRAIGHT',
        faction: 'PLAYER',
        role: 'ASSAULT',
        displayName: '直射测试机',
        x: 0,
        y: 0,
        maxHp: 1000,
        armor: 0,
        attack: 20,
        attackRange: 250,
        moveSpeed: 0,
        aggroRange: 250,
        attackInterval: 1,
        radius: 8,
        initialCooldown: 0,
        weapons: [WeaponCatalog.get('BULLET')],
    });
    straightShooter.targetId = 'E-STRAIGHT';
    const straightTarget = new BattleUnitModel({
        id: 'E-STRAIGHT',
        faction: 'ENEMY',
        role: 'ASSAULT',
        displayName: '直射靶',
        x: 100,
        y: 0,
        maxHp: 1000,
        armor: 0,
        attack: 1,
        attackRange: 1,
        moveSpeed: 0,
        aggroRange: 1,
        attackInterval: 1,
        radius: 8,
    });
    straightField.units.set(straightShooter.id, straightShooter);
    straightField.units.set(straightTarget.id, straightTarget);
    straightCombat.update(straightField, 1 / 15);
    const straightShot = straightField.projectiles[0];
    assert.equal(straightShot.facingRadians, 0, '右向目标发射角必须为 0');
    straightTarget.position = { x: 100, y: 80 };
    straightCombat.update(straightField, 1 / 15);
    assert.deepEqual(
        straightShot.lastTargetPosition,
        { x: 100, y: 0 },
        '普通弹必须保持发射瞬间的直线瞄准点',
    );

    const battle = new BattleManager('CAMPAIGN');
    const battleField = battle.battlefield;
    battleField.projectiles.push(new BattleProjectileModel({
        id: 'RESULT-LEAK',
        ownerId: 'P-COMMANDER',
        faction: 'PLAYER',
        targetId: 'E-COMMANDER',
        x: 0,
        y: 0,
        targetX: 100,
        targetY: 0,
        speed: 100,
        damage: 1,
        radius: 1,
        maxAge: 10,
        kind: 'ENERGY',
        weaponId: 'weapon-energy',
        homingTurnRate: 0,
    }));
    const commander = battleField.units.get('P-COMMANDER');
    commander.hp = 0;
    commander.state = 'DEAD';
    battle.update(1 / 15);
    assert.equal(battle.result?.winner, 'ENEMY');
    assert.equal(
        battleField.projectiles.length,
        0,
        '战斗结束后必须清理冻结弹道',
    );

    const coordinateUnit = new BattleUnitModel({
        id: 'COORDINATE-UNIT',
        faction: 'PLAYER',
        role: 'CANNON',
        displayName: '坐标测试机',
        x: 100,
        y: 50,
        maxHp: 100,
        armor: 0,
        attack: 10,
        attackRange: 200,
        moveSpeed: 0,
        aggroRange: 200,
        attackInterval: 1,
        radius: 8,
        initialCooldown: 0,
        weapons: [WeaponCatalog.get('SHELL')],
        muzzleOffsets: {
            SHELL: { x: 20, y: 4 },
        },
        hitOffset: { x: 0, y: 2 },
    });
    assert.deepEqual(
        coordinateUnit.muzzlePoint('SHELL'),
        { x: 120, y: 54 },
        '朝右时发射点必须位于炮口坐标',
    );
    assert.deepEqual(
        coordinateUnit.hitPoint(),
        { x: 100, y: 52 },
        '朝右时受击点必须使用配置坐标',
    );
    coordinateUnit.facingRadians = Math.PI;
    assert.deepEqual(
        coordinateUnit.muzzlePoint('SHELL'),
        { x: 80, y: 46 },
        '朝左时发射点必须镜像旋转',
    );
    coordinateUnit.facingRadians = 0;
    coordinateUnit.targetId = 'COORDINATE-TARGET';
    const coordinateTarget = new BattleUnitModel({
        id: 'COORDINATE-TARGET',
        faction: 'ENEMY',
        role: 'ASSAULT',
        displayName: '坐标靶',
        x: 200,
        y: 50,
        maxHp: 100,
        armor: 0,
        attack: 1,
        attackRange: 1,
        moveSpeed: 0,
        aggroRange: 1,
        attackInterval: 1,
        radius: 8,
        hitOffset: { x: 0, y: 3 },
    });
    const coordinateField = new BattlefieldModel();
    coordinateField.units.set(coordinateUnit.id, coordinateUnit);
    coordinateField.units.set(coordinateTarget.id, coordinateTarget);
    const coordinateEvents = new CombatManager().update(
        coordinateField,
        1 / 15,
    );
    const coordinateMuzzle = coordinateEvents.find(
        (event) => event.type === 'MUZZLE',
    );
    assert.deepEqual(
        coordinateMuzzle?.position,
        { x: 120, y: 54 },
        '炮口事件必须从配置的发射坐标生成',
    );
    assert.deepEqual(
        coordinateField.projectiles[0]?.origin,
        { x: 120, y: 54 },
        '弹道起点必须使用炮口坐标',
    );
    assert.deepEqual(
        coordinateField.projectiles[0]?.lastTargetPosition,
        { x: 200, y: 53 },
        '弹道落点必须使用目标受击坐标',
    );

    console.log('战斗超杀去重与结束弹道清理校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
