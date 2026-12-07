import {
    instantiate,
    Node,
    Prefab,
    Vec3,
} from 'cc';
import { BattleUnitModel } from '../models/BattleUnitModel';
import { BattleMath } from '../utils/BattleMath';
import { BattleMinionPrefab } from './prefabs/BattleMinionPrefab';

/**
 * 小兵预制体实例适配层。
 * 只负责位置插值、朝向、血量和受击缩放。
 */
export class MinionUnitView {
    readonly node: Node;
    private readonly prefab: BattleMinionPrefab;
    private lastHealthRatio = -1;

    constructor(parent: Node, prefab: Prefab, unit: BattleUnitModel) {
        this.node = instantiate(prefab);
        this.node.parent = parent;
        const component = this.node.getComponent(BattleMinionPrefab);
        if (!component) {
            throw new Error('BattleMinion 预制体缺少 BattleMinionPrefab');
        }
        this.prefab = component;
        this.prefab.setFactionAndRole(unit.faction, unit.role);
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
        const flashScale = unit.hitFlashSeconds > 0 ? 1.1 : 1;
        this.node.setScale(flashScale, flashScale, 1);
        this.node.active = unit.alive;
        this.prefab.setFacing(unit.facingRadians);
        const ratio = unit.hp / unit.maxHp;
        if (Math.abs(ratio - this.lastHealthRatio) > 0.001) {
            this.lastHealthRatio = ratio;
            this.prefab.setHealth(ratio);
        }
    }
}
