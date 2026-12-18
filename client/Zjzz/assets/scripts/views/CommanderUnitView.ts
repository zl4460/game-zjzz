import {
    instantiate,
    Node,
    Prefab,
    Vec3,
} from 'cc';
import { BattleUnitModel } from '../models/BattleUnitModel';
import { BattleMath } from '../utils/BattleMath';
import { BattleCommanderPrefab } from './prefabs/BattleCommanderPrefab';

/**
 * 主机甲预制体实例适配层。
 * 只负责位置插值、朝向、血量和受击缩放，不拼装模块节点。
 */
export class CommanderUnitView {
    readonly node: Node;
    private readonly prefab: BattleCommanderPrefab;
    private lastHealthRatio = -1;

    constructor(parent: Node, prefab: Prefab, unit: BattleUnitModel) {
        this.node = instantiate(prefab);
        this.node.parent = parent;
        const component = this.node.getComponent(BattleCommanderPrefab);
        if (!component) {
            throw new Error('BattleCommander 预制体缺少 BattleCommanderPrefab');
        }
        this.prefab = component;
        this.prefab.setFaction(unit.faction);
        if (unit.loadoutCombat) {
            this.prefab.applyLoadoutAppearance(unit.loadoutCombat);
        } else if (unit.appearance) {
            this.prefab.applyPartAppearance(unit.appearance);
        }
        this.sync(unit, 1);
    }

    sync(unit: BattleUnitModel, deltaSeconds: number): void {
        const position = this.node.position;
        const blend = Math.min(1, deltaSeconds * 22);
        this.node.setPosition(new Vec3(
            BattleMath.lerp(position.x, unit.position.x, blend),
            BattleMath.lerp(position.y, unit.position.y, blend),
            0,
        ));
        const flashScale = unit.hitFlashSeconds > 0 ? 1.06 : 1;
        this.node.setScale(flashScale, flashScale, 1);
        this.node.active = unit.alive;
        if (unit.loadoutCombat) {
            this.prefab.setLoadoutState(
                unit.loadoutCombat.direction,
                unit.loadoutCombat.weaponAimRadians,
            );
        } else {
            this.prefab.setFacing(unit.facingRadians);
        }
        const ratio = unit.hp / unit.maxHp;
        if (Math.abs(ratio - this.lastHealthRatio) > 0.001) {
            this.lastHealthRatio = ratio;
            this.prefab.setHealth(ratio);
        }
    }
}
