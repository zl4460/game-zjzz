import {
    instantiate,
    Node,
    Prefab,
    Vec3,
} from 'cc';
import { BattleUnitModel } from '../models/BattleUnitModel';
import { BattleMath } from '../utils/BattleMath';
import { BattleBossPrefab } from './prefabs/BattleBossPrefab';

export class BossUnitView {
    readonly node: Node;
    private readonly prefab: BattleBossPrefab;
    private lastHealthRatio = -1;

    constructor(parent: Node, prefab: Prefab, unit: BattleUnitModel) {
        this.node = instantiate(prefab);
        this.node.parent = parent;
        const component = this.node.getComponent(BattleBossPrefab);
        if (!component) {
            throw new Error('BattleBoss 预制体缺少 BattleBossPrefab');
        }
        this.prefab = component;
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
        const flashScale = unit.hitFlashSeconds > 0 ? 1.04 : 1;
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
