import { GrowthSlot } from './PartGrowthModel';

export type PartAssemblyAssetState = 'PENDING' | 'READY';
export type PartSizeClass = 'S' | 'M' | 'L';
export type PartMountCapacity = 'LIGHT' | 'STANDARD' | 'HEAVY';
export type PartMountClass =
    | 'POWER_CORE'
    | 'TURRET'
    | 'CHASSIS'
    | 'COMMAND_TURRET'
    | 'HUMANOID_CHASSIS'
    | 'HUMANOID_UPPER'
    | 'WEAPON'
    | 'HEAVY_WEAPON'
    | 'UTILITY'
    | 'TOP_SENSOR';

export interface PartAssemblyPoint {
    readonly x: number;
    readonly y: number;
}

export interface PartAssemblyBounds {
    readonly minX: number;
    readonly minY: number;
    readonly maxX: number;
    readonly maxY: number;
}

export interface PartAssemblySlotRule {
    readonly slot: GrowthSlot;
    readonly label: string;
    readonly mount: PartAssemblyPoint;
    readonly anchor: PartAssemblyPoint;
    readonly zIndex: number;
    readonly allowedBounds: PartAssemblyBounds;
    readonly usesWeaponPivot: boolean;
}

export interface PartAssemblyEntry {
    readonly partId: string;
    readonly slot: GrowthSlot;
    readonly mount: PartAssemblyPoint;
    readonly anchor: PartAssemblyPoint;
    readonly zIndex: number;
    readonly allowedBounds: PartAssemblyBounds;
    readonly spritePath: string;
    readonly iconPath: string;
    readonly assetState: PartAssemblyAssetState;
    readonly sizeClass: PartSizeClass;
    readonly mountCapacity: PartMountCapacity;
    readonly mountClass: PartMountClass;
    readonly provides: readonly string[];
    readonly requires: readonly string[];
    readonly occupies: readonly string[];
    readonly requiresClear: readonly string[];
    readonly clearanceZones: readonly string[];
}

export const PART_ASSEMBLY_CANVAS_SIZE = 512;
export const PART_ASSEMBLY_CANVAS_EXTENT = PART_ASSEMBLY_CANVAS_SIZE / 2;
