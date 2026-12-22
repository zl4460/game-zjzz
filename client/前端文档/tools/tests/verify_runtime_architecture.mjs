import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const scriptsRoot = path.join(clientRoot, 'Zjzz/assets/scripts');
const read = (relativePath) => readFileSync(
    path.join(scriptsRoot, relativePath),
    'utf8',
);

const gameApp = read('GameApp.ts');
const stageAssets = read('managers/StageAssetManager.ts');
const controller = read('controllers/WarTestController.ts');
const warHud = read('views/prefabs/WarHUDPrefab.ts');
const loadoutHangarScreen = read('views/LoadoutHangarScreen.ts');
const loadoutHangarController = read(
    'controllers/LoadoutHangarController.ts',
);
const loadoutCombatModel = read('models/LoadoutCombatModel.ts');
const battleCommanderPrefab = read(
    'views/prefabs/BattleCommanderPrefab.ts',
);
const missionBattleManager = read('managers/MissionBattleManager.ts');
const selectionStore = read('managers/StageSelectionStore.ts');
const legacyStage = read('managers/StageManager.ts');
const legacyBattle = read('managers/BattleManager.ts');

assert.match(gameApp, /MissionBattleManager/);
assert.match(
    gameApp,
    /BattleTelemetryStore/,
    '每局结算必须把两槽位构筑与战斗采样写入本地遥测仓库',
);
assert.doesNotMatch(
    gameApp,
    /from ['"]\.\/managers\/BattleManager['"]/,
    'GameApp 不得再回退旧版 BattleManager',
);
assert.doesNotMatch(
    gameApp,
    /loadedStage|CAMPAIGN/,
    'WarTest 运行入口必须只使用 mission-v1 关卡',
);

assert.match(stageAssets, /MissionStageManager/);
assert.doesNotMatch(
    stageAssets,
    /from ['"]\.\/StageManager['"]|loadP0|kind:\s*['"]legacy['"]/,
    'StageAssetManager 不得再加载旧版 Stage 配置',
);
assert.match(
    stageAssets,
    /DEFAULT_STAGE_SELECTION/,
    '正式关卡加载失败时只能回退默认 mission-v1 关卡',
);

assert.doesNotMatch(
    controller,
    /from ['"]\.\.\/managers\/BattleManager['"]/,
    'WarTestController 必须显式接收 BattleRuntime，不能创建旧版战役',
);
assert.match(
    selectionStore,
    /ChapterStageManager\.findByConfigPath/,
    '本地关卡选择必须校验为已登记的 mission-v1 配置',
);
assert.match(
    controller,
    /pendingExit/,
    '战斗离场必须经过二次确认状态',
);
assert.match(
    controller,
    /setPaused\(true\)/,
    '进入离场确认时必须暂停战斗，避免确认期间继续掉血',
);
assert.match(
    warHud,
    /commanderTelemetry/,
    '战斗 HUD 必须常驻显示主机甲耐久、能量和里程碑',
);
assert.match(
    warHud,
    /createPauseMenu/,
    '暂停必须显示正式操作面板',
);
assert.match(
    warHud,
    /再次点击确认返回主城/,
    '暂停面板离场必须保留二次确认',
);
assert.match(
    warHud,
    /drawTelemetryBar/,
    '战斗耐久与能量必须使用真实状态条',
);
assert.match(
    warHud,
    /touchSize = 88/,
    '战斗顶部触控区必须提升到 88 逻辑像素并保持间距',
);
assert.match(
    loadoutHangarScreen,
    /ensureTouchHeight\([\s\S]*?88/,
    '机库底部核心动作必须有 88 高的触控区',
);
assert.match(
    loadoutHangarScreen,
    /moveCandidateNavigationToRow/,
    '候选翻页必须移动到候选卡片区两侧',
);
assert.match(
    loadoutHangarController,
    /compactConflictLabel/,
    '候选卡必须直接显示承载或能量冲突类型',
);
assert.match(
    loadoutCombatModel,
    /weaponVisual\.directionMuzzleOffsets\[this\.weaponDirection\]/,
    '战斗模型必须无条件按当前八方向帧读取炮口偏移',
);
assert.match(
    battleCommanderPrefab,
    /loadoutWeaponFrames/,
    '战斗视图必须缓存并应用武器八方向 SpriteFrame',
);
assert.doesNotMatch(
    loadoutCombatModel,
    /renderMode\s*===/,
    'ROTATING 清理后战斗模型不得再读取武器视觉模式',
);
assert.doesNotMatch(
    battleCommanderPrefab,
    /loadoutWeaponRenderMode/,
    'ROTATING 清理后战斗视图不得保留连续旋转分支',
);
assert.match(
    loadoutCombatModel,
    /LOADOUT_WEAPON_ATTACK_RELEASE_SECONDS = 0\.5/,
    '无目标退出攻击状态必须保留 500ms 宽限期',
);
assert.match(
    loadoutCombatModel,
    /quantizeLoadoutDirectionWithHysteresis/,
    '八方向武器必须使用方向切换迟滞，避免边界闪帧',
);
assert.doesNotMatch(
    missionBattleManager,
    /if \(!input\.fireHeld\)/,
    '手动移动模式的主机甲攻击不得依赖开火键',
);
assert.doesNotMatch(
    controller,
    /isFireHeld/,
    '正式自动攻击主机甲不得继续读取已失效的开火按钮',
);
assert.match(
    warHud,
    /hideLegacyFireButton/,
    '自动攻击启用后必须隐藏旧开火按钮',
);

assert.match(legacyStage, /@deprecated/);
assert.match(legacyBattle, /@deprecated/);

console.log('运行时关卡架构校验通过：正式入口仅使用 mission-v1');
