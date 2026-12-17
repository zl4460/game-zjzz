import { BattleFaction, BattlePoint } from './BattleUnitModel';
import { WeaponKind } from './WeaponModel';

export type BattleEventType =
    | 'MUZZLE'
    | 'HIT'
    | 'DEATH'
    | 'TRAIL'
    | 'HEAL'
    | 'SHIELD';

export interface BattleEventModel {
    type: BattleEventType;
    faction: BattleFaction;
    position: BattlePoint;
    strength: number;
    weaponKind?: WeaponKind;
}
