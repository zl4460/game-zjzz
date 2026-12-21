import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
    mkdtempSync,
    readFileSync,
    rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-mission-runtime-'));
const missionRoot = path.join(
    projectRoot,
    'assets/resources/config/stages/mission-v1',
);
try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/MissionBattleManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/MissionStageManager.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { MissionBattleManager } = require(
        path.join(output, 'managers/MissionBattleManager.js'),
    );
    const { MissionStageManager } = require(
        path.join(output, 'managers/MissionStageManager.js'),
    );
    const { resolveLoadoutStats } = require(
        path.join(output, 'managers/LoadoutRules.js'),
    );
    const load = (name) => JSON.parse(readFileSync(
        path.join(missionRoot, name),
        'utf8',
    ));
    const runtimeFor = (mission) => JSON.parse(readFileSync(
        path.join(
            projectRoot,
            'assets/resources',
            mission.runtimeMapFile.replace(/\.json$/, '') + '.json',
        ),
        'utf8',
    ));
    const checkpointConfig = load('chapter-1-01-highway-checkpoint.json');
    const relayConfig = load('chapter-1-02-wasteland-relay.json');
    const checkpointRuntime = runtimeFor(checkpointConfig);
    const loadoutCatalog = JSON.parse(readFileSync(
        path.join(projectRoot, 'assets/config/loadout.p0.json'),
        'utf8',
    ));
    const controlArmor = loadoutCatalog.armors.find(
        (item) => item.id === 'armor-track-test',
    );
    const controlWeapon = loadoutCatalog.weapons.find(
        (item) => item.id === 'weapon-cannon-test',
    );
    const controlEffective = resolveLoadoutStats(
        controlArmor,
        controlWeapon,
        {
            slotLevels: { armor: 1, weapon: 1 },
            itemSockets: {},
        },
    );

    const checkpointMission = MissionStageManager.create(
        checkpointConfig,
        checkpointRuntime,
    );
    const checkpoint = new MissionBattleManager(checkpointMission);
    assert.equal(checkpoint.battlefield.mode, 'MISSION');
    assert.equal(
        [...checkpoint.battlefield.units.values()]
            .filter((unit) => unit.faction === 'PLAYER').length,
        13,
        '1-1 应生成1台主机甲和12台自动小兵',
    );
    for (const unit of checkpoint.battlefield.units.values()) {
        if (unit.id.startsWith('E-checkpoint_garrison-')) {
            unit.hp = 0;
            unit.state = 'DEAD';
        }
    }
    checkpoint.update(0.1);
    assert.equal(checkpoint.battlefield.missionPhase, 'RESULT_PENDING');
    assert.equal(checkpoint.result, null, '完成后必须等待1秒再结算');
    checkpoint.update(1.0);
    assert.equal(checkpoint.result?.winner, 'PLAYER');

    const controlMission = MissionStageManager.create(
        checkpointConfig,
        checkpointRuntime,
    );
    const controlBattle = new MissionBattleManager(controlMission, {
        loadoutCombat: {
            armor: controlArmor,
            weapon: controlWeapon,
            effective: controlEffective,
        },
    });
    const controlCommander = controlBattle.battlefield.units.get('P-COMMANDER');
    assert.ok(controlCommander);
    const beforeControl = { ...controlCommander.position };
    controlBattle.update(
        0.25,
        { moveX: 1, moveY: 0, fireHeld: false },
        true,
    );
    assert.ok(
        controlCommander.position.x > beforeControl.x + 1,
        '碰撞分离修复不得冻结玩家对主机甲的正常移动控制',
    );
    assert.equal(controlCommander.state, 'MOVE');

    const autoTarget = [...controlBattle.battlefield.units.values()].find(
        (unit) => unit.faction === 'ENEMY'
            && unit.alive
            && !unit.isStructure,
    );
    assert.ok(autoTarget);
    for (const unit of controlBattle.battlefield.units.values()) {
        if (unit.faction === 'ENEMY') {
            unit.position.x = controlCommander.position.x + 5000;
            unit.position.y = controlCommander.position.y;
        }
    }
    autoTarget.position = {
        x: controlCommander.position.x + 40,
        y: controlCommander.position.y,
    };
    controlBattle.update(
        0.1,
        { moveX: 0, moveY: 0, fireHeld: false },
        true,
    );
    assert.equal(
        controlCommander.targetId,
        autoTarget.id,
        '手动移动模式下主机甲也必须自动索敌攻击',
    );
    assert.equal(controlCommander.state, 'ATTACK');
    assert.equal(controlCommander.loadoutCombat.weaponAttackActive, true);
    assert.equal(controlCommander.loadoutCombat.weaponDirection, 'E');

    autoTarget.hp = 0;
    autoTarget.state = 'DEAD';
    controlBattle.update(
        0.25,
        { moveX: 0, moveY: 1, fireHeld: false },
        true,
    );
    assert.equal(
        controlCommander.loadoutCombat.weaponAttackActive,
        true,
        '目标死亡后的 500ms 宽限期内仍保持攻击瞄准',
    );
    assert.equal(controlCommander.loadoutCombat.direction, 'N');
    assert.equal(
        controlCommander.loadoutCombat.weaponDirection,
        'E',
        '攻击宽限期内车体转向时武器继续保持在原瞄准方向',
    );
    controlBattle.update(
        0.3,
        { moveX: 0, moveY: 0, fireHeld: false },
        true,
    );
    assert.equal(controlCommander.loadoutCombat.weaponAttackActive, false);
    assert.equal(
        controlCommander.loadoutCombat.weaponDirection,
        'N',
        '500ms 后仍无敌人时武器必须与车体方向一致',
    );

    const leashMission = MissionStageManager.create(
        checkpointConfig,
        checkpointRuntime,
    );
    const leashBattle = new MissionBattleManager(leashMission);
    const guard = leashBattle.battlefield.units.get('E-checkpoint_garrison-01');
    assert.ok(guard, '检查站驻军应已生成');
    for (let index = 0; index < 30; index += 1) {
        leashBattle.update(0.1, { moveX: 0, moveY: 0, fireHeld: false }, true);
    }
    const guardHome = checkpointRuntime.markers.enemy_command;
    assert.ok(
        Math.hypot(
            guard.position.x - guardHome.x,
            guard.position.y - guardHome.y,
        ) < 30,
        '玩家在警戒范围外时，驻军不得追离锚点',
    );
    const leashCommander = leashBattle.battlefield.units.get('P-COMMANDER');
    leashCommander.position.x = guardHome.x - 240;
    leashCommander.position.y = guardHome.y;
    leashBattle.update(0.1, { moveX: 0, moveY: 0, fireHeld: false }, true);
    assert.ok(
        [...leashBattle.battlefield.units.values()].some(
            (unit) => unit.id.startsWith('E-checkpoint_garrison-')
                && unit.targetId?.startsWith('P-'),
        ),
        '玩家进入警戒范围后，驻军应自动索敌',
    );

    const timeoutConfig = structuredClone(
        checkpointConfig,
    );
    timeoutConfig.failure.timeLimitSeconds = 0.5;
    const timeout = new MissionBattleManager(
        MissionStageManager.create(timeoutConfig, runtimeFor(timeoutConfig)),
    );
    timeout.update(0.6);
    assert.equal(timeout.battlefield.missionPhase, 'DEFEAT');
    assert.equal(timeout.result?.winner, 'ENEMY');
    assert.match(timeout.result?.reason ?? '', /超时/);

    const defenseConfig = structuredClone(checkpointConfig);
    defenseConfig.objectives = [{
        id: 'hold_checkpoint',
        type: 'DEFEND_TARGET',
        required: true,
        targetId: 'checkpoint_core',
        durationSeconds: 1.5,
        description: '守住检查站核心',
    }];
    defenseConfig.enemyGroups = [];
    defenseConfig.interactables = [{
        id: 'checkpoint_core',
        markerId: 'checkpoint_gate',
        type: 'RELAY',
        displayName: '检查站核心',
        maxHp: 1800,
        armor: 18,
        radius: 34,
    }];
    defenseConfig.completion.requiredObjectives = ['hold_checkpoint'];
    defenseConfig.failure.protectedTargetIds = ['checkpoint_core'];
    const defenseMission = MissionStageManager.create(
        defenseConfig,
        runtimeFor(defenseConfig),
    );
    const defense = new MissionBattleManager(defenseMission);
    const defenseTarget = defense.battlefield.units.get('D-checkpoint_core');
    assert.ok(defenseTarget?.isStructure, '防守目标必须作为固定战场对象存在');
    assert.equal(defenseTarget.hp, 1800);
    assert.equal(defense.defendTargetStates[0].displayName, '检查站核心');
    assert.equal(defense.battlefield.aliveCount('PLAYER'), 13);
    defense.update(1.0);
    assert.equal(defense.battlefield.missionPhase, 'ACTIVE');
    assert.equal(defense.objectiveStates[0].progress, 1);
    assert.match(defense.battlefield.missionStatusText, /目标 100%/);
    defense.update(0.6);
    assert.equal(defense.battlefield.missionPhase, 'RESULT_PENDING');
    assert.equal(defense.objectiveStates[0].complete, true);
    defense.update(1.0);
    assert.equal(defense.result?.winner, 'PLAYER');

    const attackedDefenseConfig = structuredClone(defenseConfig);
    attackedDefenseConfig.objectives[0].durationSeconds = 30;
    attackedDefenseConfig.enemyGroups = [{
        id: 'checkpoint_raiders',
        behavior: 'GARRISON',
        spawn: 'wave_3_spawn',
        aggroRadius: 500,
        maxChaseDistance: 500,
        units: [{ role: 'ASSAULT', count: 1 }],
    }];
    const attackedDefense = new MissionBattleManager(
        MissionStageManager.create(
            attackedDefenseConfig,
            runtimeFor(attackedDefenseConfig),
        ),
    );
    for (let index = 0; index < 50; index += 1) {
        attackedDefense.update(0.1);
    }
    const attackedTarget = attackedDefense.battlefield.units.get(
        'D-checkpoint_core',
    );
    assert.ok(
        attackedTarget.hp < attackedTarget.maxHp,
        '敌人应能索敌并伤害固定防守目标',
    );

    const destroyedDefense = new MissionBattleManager(
        MissionStageManager.create(
            structuredClone(defenseConfig),
            runtimeFor(defenseConfig),
        ),
    );
    const destroyedTarget = destroyedDefense.battlefield.units.get(
        'D-checkpoint_core',
    );
    destroyedTarget.hp = 0;
    destroyedTarget.state = 'DEAD';
    destroyedDefense.update(0.1);
    assert.equal(destroyedDefense.battlefield.missionPhase, 'DEFEAT');
    assert.equal(destroyedDefense.result?.winner, 'ENEMY');
    assert.match(destroyedDefense.result?.reason ?? '', /防守目标被摧毁/);

    const relayMission = MissionStageManager.create(
        relayConfig,
        runtimeFor(relayConfig),
    );
    const relay = new MissionBattleManager(relayMission);
    assert.equal(
        [...relay.battlefield.units.values()]
            .some((unit) => unit.id.startsWith('E-relay_guards-')),
        false,
        '区域触发器敌人组不应在开场生成',
    );
    const commander = relay.battlefield.units.get('P-COMMANDER');
    const relayRuntime = runtimeFor(relayConfig);
    const zone = relayRuntime.markers.checkpoint_area;
    commander.position.x = zone.x;
    commander.position.y = zone.y;
    relay.update(0.1, { moveX: 0, moveY: 0, fireHeld: false }, true);
    assert.equal(
        [...relay.battlefield.units.values()]
            .some((unit) => unit.id.startsWith('E-relay_guards-')),
        true,
        '进入区域后必须生成守卫组',
    );
    for (const unit of relay.battlefield.units.values()) {
        if (unit.id.startsWith('E-relay_guards-')) {
            unit.hp = 0;
            unit.state = 'DEAD';
        }
    }
    const terminal = relayRuntime.markers.checkpoint_gate;
    commander.position.x = terminal.x;
    commander.position.y = terminal.y;
    relay.update(2.1, { moveX: 0, moveY: 0, fireHeld: false }, true);
    assert.equal(relay.battlefield.missionPhase, 'RESULT_PENDING');
    relay.update(1.0);
    assert.equal(relay.result?.winner, 'PLAYER');

    console.log('任务战斗运行逻辑通过：动态部署、警戒/脱战、防守目标受击/摧毁、超时失败、目标推进和1秒结算正常');
} finally {
    rmSync(output, { recursive: true, force: true });
}
