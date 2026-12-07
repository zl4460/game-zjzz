import { BattleFaction, BattlePoint } from './BattleUnitModel';
import { WeaponKind } from './WeaponModel';

export type BattleEventType = 'MUZZLE' | 'HIT' | 'DEATH' | 'TRAIL';

export interface BattleEventModel {
    type: BattleEventType;
    faction: BattleFaction;
    position: BattlePoint;
    strength: number;
    weaponKind?: WeaponKind;
}
