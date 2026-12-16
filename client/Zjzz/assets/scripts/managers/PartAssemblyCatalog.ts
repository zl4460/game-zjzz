import {
    PART_ASSEMBLY_CANVAS_EXTENT,
    PartAssemblyBounds,
    PartAssemblyEntry,
    PartAssemblyPoint,
    PartAssemblySlotRule,
} from '../models/PartAssemblyModel';
import { GrowthSlot } from '../models/PartGrowthModel';
import { PartModel } from '../models/PartModel';

const CENTER_ANCHOR: PartAssemblyPoint = Object.freeze({ x: 0.5, y: 0.5 });

export const PART_ASSEMBLY_SLOT_RULES: Readonly<
    Record<GrowthSlot, PartAssemblySlotRule>
> = Object.freeze({
    lower: Object.freeze({
        slot: 'lower',
        label: '下身',
        mount: Object.freeze({ x: -75.5, y: -88 }),
        anchor: CENTER_ANCHOR,
        zIndex: 10,
        allowedBounds: Object.freeze({
            minX: -250,
            minY: -250,
            maxX: 170,
            maxY: 150,
        }),
        usesWeaponPivot: false,
    }),
    aux: Object.freeze({
        slot: 'aux',
        label: '辅助',
        mount: Object.freeze({ x: -90, y: 127 }),
        anchor: CENTER_ANCHOR,
        zIndex: 20,
        allowedBounds: Object.freeze({
            minX: -250,
            minY: 20,
            maxX: 100,
            maxY: 250,
        }),
        usesWeaponPivot: false,
    }),
    upper: Object.freeze({
        slot: 'upper',
        label: '上身',
        mount: Object.freeze({ x: -42, y: 44 }),
        anchor: CENTER_ANCHOR,
        zIndex: 30,
        allowedBounds: Object.freeze({
            minX: -235,
            minY: -80,
            maxX: 140,
            maxY: 235,
        }),
        usesWeaponPivot: false,
    }),
    core: Object.freeze({
        slot: 'core',
        label: '核心',
        mount: Object.freeze({ x: -4.5, y: 26.5 }),
        anchor: CENTER_ANCHOR,
        zIndex: 40,
        allowedBounds: Object.freeze({
            minX: -100,
            minY: -60,
            maxX: 100,
            maxY: 130,
        }),
        usesWeaponPivot: false,
    }),
    primaryWeapon: Object.freeze({
        slot: 'primaryWeapon',
        label: '主武器',
        mount: Object.freeze({ x: 124, y: 53 }),
        anchor: CENTER_ANCHOR,
        zIndex: 50,
        allowedBounds: Object.freeze({
            minX: 0,
            minY: -60,
            maxX: 250,
            maxY: 200,
        }),
        usesWeaponPivot: true,
    }),
    secondaryWeapon: Object.freeze({
        slot: 'secondaryWeapon',
        label: '副武器',
        mount: Object.freeze({ x: -164.5, y: 54.5 }),
        anchor: CENTER_ANCHOR,
        zIndex: 60,
        allowedBounds: Object.freeze({
            minX: -250,
            minY: -60,
            maxX: 40,
            maxY: 200,
        }),
        usesWeaponPivot: true,
    }),
});

export const PART_ASSEMBLY_SLOT_ORDER: readonly GrowthSlot[] = Object.freeze(
    [
        'lower',
        'aux',
        'upper',
        'core',
        'primaryWeapon',
        'secondaryWeapon',
    ],
);

const PART_IDS_BY_SLOT: Readonly<Record<GrowthSlot, readonly string[]>> = {
    core: ['core-r1', 'core-r2', 'core-c1', 'core-h1'],
    upper: ['upper-light', 'upper-heavy', 'upper-reactive', 'upper-command'],
    lower: ['lower-track', 'lower-hover', 'lower-wheel', 'lower-quad'],
    primaryWeapon: [
        'weapon-mg',
        'weapon-cannon',
        'weapon-laser',
        'weapon-energy',
        'weapon-missile-main',
        'weapon-flame',
    ],
    secondaryWeapon: [
        'weapon-missile',
        'secondary-grenade',
        'secondary-laser',
        'secondary-flame',
    ],
    aux: ['aux-repair', 'aux-shield', 'aux-ammo', 'aux-radar'],
};

function createEntry(partId: string, slot: GrowthSlot): PartAssemblyEntry {
    const rule = PART_ASSEMBLY_SLOT_RULES[slot];
    return Object.freeze({
        partId,
        slot,
        mount: rule.mount,
        anchor: rule.anchor,
        zIndex: rule.zIndex,
        allowedBounds: rule.allowedBounds,
        spritePath: `ui/PartAssembly/${partId}/spriteFrame`,
        iconPath: `ui/PartIcons/${partId}/spriteFrame`,
        assetState: 'PENDING',
    });
}

const entries: PartAssemblyEntry[] = [];
for (const slot of PART_ASSEMBLY_SLOT_ORDER) {
    for (const partId of PART_IDS_BY_SLOT[slot]) {
        entries.push(createEntry(partId, slot));
    }
}
export const PART_ASSEMBLY_ENTRIES: readonly PartAssemblyEntry[] =
    Object.freeze(entries);

export function getPartAssemblyEntry(
    partId: string | null | undefined,
): PartAssemblyEntry | null {
    return PART_ASSEMBLY_ENTRIES.find((entry) => entry.partId === partId)
        ?? null;
}

export function validatePartAssemblyCatalog(
    parts: readonly PartModel[],
): readonly string[] {
    const issues: string[] = [];
    const expectedIds = new Set(parts.map((part) => part.id));
    const seen = new Set<string>();
    if (PART_ASSEMBLY_ENTRIES.length !== 26) {
        issues.push(`装配契约必须包含 26 个部件，当前为 ${PART_ASSEMBLY_ENTRIES.length}`);
    }
    for (const entry of PART_ASSEMBLY_ENTRIES) {
        if (seen.has(entry.partId)) {
            issues.push(`装配契约部件 ID 重复：${entry.partId}`);
        }
        seen.add(entry.partId);
        const part = parts.find((candidate) => candidate.id === entry.partId);
        if (!part) {
            issues.push(`装配契约引用未知部件：${entry.partId}`);
            continue;
        }
        const expectedSlot = slotForPart(part);
        if (entry.slot !== expectedSlot) {
            issues.push(
                `${entry.partId} 应属于 ${expectedSlot}，契约配置为 ${entry.slot}`,
            );
        }
        const rule = PART_ASSEMBLY_SLOT_RULES[entry.slot];
        if (
            entry.mount.x !== rule.mount.x
            || entry.mount.y !== rule.mount.y
            || entry.anchor.x !== 0.5
            || entry.anchor.y !== 0.5
            || entry.zIndex !== rule.zIndex
        ) {
            issues.push(`${entry.partId} 必须继承所属槽位的挂点、锚点和层级`);
        }
        if (
            entry.mount.x < entry.allowedBounds.minX
            || entry.mount.x > entry.allowedBounds.maxX
            || entry.mount.y < entry.allowedBounds.minY
            || entry.mount.y > entry.allowedBounds.maxY
        ) {
            issues.push(`${entry.partId} 的挂点超出允许轮廓范围`);
        }
        assertBoundsInsideCanvas(entry.allowedBounds, entry.partId, issues);
        if (
            entry.spritePath !== `ui/PartAssembly/${entry.partId}/spriteFrame`
            || entry.iconPath
                !== `ui/PartIcons/${entry.partId}/spriteFrame`
        ) {
            issues.push(`${entry.partId} 的资源路径不符合共享装配契约`);
        }
    }
    for (const partId of expectedIds) {
        if (!seen.has(partId)) {
            issues.push(`部件目录缺少装配契约：${partId}`);
        }
    }
    return issues;
}

function slotForPart(part: PartModel): GrowthSlot {
    if (part.category === 'CORE') {
        return 'core';
    }
    if (part.category === 'UPPER') {
        return 'upper';
    }
    if (part.category === 'LOWER') {
        return 'lower';
    }
    if (part.category === 'AUX') {
        return 'aux';
    }
    return part.weaponType === 'PRIMARY'
        ? 'primaryWeapon'
        : 'secondaryWeapon';
}

function assertBoundsInsideCanvas(
    bounds: PartAssemblyBounds,
    partId: string,
    issues: string[],
): void {
    if (
        bounds.minX < -PART_ASSEMBLY_CANVAS_EXTENT
        || bounds.maxX > PART_ASSEMBLY_CANVAS_EXTENT
        || bounds.minY < -PART_ASSEMBLY_CANVAS_EXTENT
        || bounds.maxY > PART_ASSEMBLY_CANVAS_EXTENT
        || bounds.minX >= bounds.maxX
        || bounds.minY >= bounds.maxY
    ) {
        issues.push(`${partId} 的允许轮廓超出 512×512 共画布`);
    }
}
