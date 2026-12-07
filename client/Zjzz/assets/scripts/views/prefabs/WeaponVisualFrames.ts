import { SpriteFrame } from 'cc';
import { BattleFaction } from '../../models/BattleUnitModel';
import { WeaponKind } from '../../models/WeaponModel';

export type WeaponFrameMap = Record<
    BattleFaction,
    Partial<Record<WeaponKind, SpriteFrame>>
>;

export type FactionSpriteFrameMap = Partial<Record<BattleFaction, SpriteFrame>>;
