import {
    PART_ASSEMBLY_CANVAS_EXTENT,
    PartAssemblyBounds,
    PartAssemblyEntry,
    PartMountCapacity,
    PartMountClass,
    PartAssemblyPoint,
    PartAssemblySlotRule,
    PartSizeClass,
} from '../models/PartAssemblyModel';
import { GrowthSlot } from '../models/PartGrowthModel';
import { PartModel } from '../models/PartModel';

export interface PartAssemblyCompatibilityIssue {
    readonly code: 'MOUNT_REQUIREMENT' | 'MOUNT_OCCUPIED';
    readonly partId: string;
    readonly otherPartId?: string;
    readonly message: string;
    readonly suggestion: string;
}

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
        zIndex: 40,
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
        zIndex: 50,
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
        mount: Object.freeze({ x: 104, y: 53 }),
        anchor: CENTER_ANCHOR,
        zIndex: 60,
        allowedBounds: Object.freeze({
            minX: -20,
            minY: -60,
            maxX: 250,
            maxY: 200,
        }),
        usesWeaponPivot: true,
    }),
    secondaryWeapon: Object.freeze({
        slot: 'secondaryWeapon',
        label: '副武器',
        mount: Object.freeze({ x: 40, y: 100 }),
        anchor: CENTER_ANCHOR,
        zIndex: 30,
        allowedBounds: Object.freeze({
            minX: -80,
            minY: -20,
            maxX: 160,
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
    const compatibility = compatibilityFor(partId, slot);
    return Object.freeze({
        partId,
        slot,
        mount: rule.mount,
        anchor: rule.anchor,
        zIndex: rule.zIndex,
        allowedBounds: rule.allowedBounds,
        spritePath: `ui/PartAssembly/${partId}/spriteFrame`,
        iconPath: `ui/PartIcons/${partId}/spriteFrame`,
        assetState: 'READY',
        ...compatibility,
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
        for (const [label, values] of [
            ['provides', entry.provides],
            ['requires', entry.requires],
            ['occupies', entry.occupies],
            ['requiresClear', entry.requiresClear],
        ] as const) {
            if (new Set(values).size !== values.length) {
                issues.push(`${entry.partId}.${label} 存在重复标签`);
            }
            if (values.some((value) => value.trim().length === 0)) {
                issues.push(`${entry.partId}.${label} 存在空标签`);
            }
        }
        const expectedClearance = entry.occupies
            .concat(entry.requiresClear)
            .filter((value, index, all) => all.indexOf(value) === index);
        if (
            expectedClearance.length !== entry.clearanceZones.length
            || expectedClearance.some(
                (zone) => entry.clearanceZones.indexOf(zone) < 0,
            )
        ) {
            issues.push(`${entry.partId}.clearanceZones 与占位标签不一致`);
        }
    }
    for (const partId of expectedIds) {
        if (!seen.has(partId)) {
            issues.push(`部件目录缺少装配契约：${partId}`);
        }
    }
    return issues;
}

export function validatePartAssemblyCompatibility(
    selection: Partial<Record<GrowthSlot, string | null>>,
): readonly PartAssemblyCompatibilityIssue[] {
    const selected: PartAssemblyEntry[] = [];
    for (const slot of PART_ASSEMBLY_SLOT_ORDER) {
        const entry = getPartAssemblyEntry(selection[slot]);
        if (entry) {
            selected.push(entry);
        }
    }
    const issues: PartAssemblyCompatibilityIssue[] = [];
    for (const entry of selected) {
        for (const requirement of entry.requires) {
            if (!selected.some((candidate) =>
                candidate.provides.indexOf(requirement) >= 0)) {
                issues.push({
                    code: 'MOUNT_REQUIREMENT',
                    partId: entry.partId,
                    message: `${entry.partId} 需要装配能力：${requirement}`,
                    suggestion: requirementSuggestion(requirement),
                });
            }
        }
        for (const zone of entry.requiresClear) {
            const blocking = selected.find((candidate) =>
                candidate.partId !== entry.partId
                && candidate.occupies.indexOf(zone) >= 0);
            if (blocking) {
                issues.push({
                    code: 'MOUNT_OCCUPIED',
                    partId: entry.partId,
                    otherPartId: blocking.partId,
                    message: `${entry.partId} 需要空置区域 ${zone}，已被 ${blocking.partId} 占用`,
                    suggestion: `移除 ${blocking.partId}，或更换不占用 ${zone} 的部件`,
                });
            }
        }
    }
    return issues;
}

function compatibilityFor(partId: string, slot: GrowthSlot): Pick<
    PartAssemblyEntry,
    | 'sizeClass'
    | 'mountCapacity'
    | 'mountClass'
    | 'provides'
    | 'requires'
    | 'occupies'
    | 'requiresClear'
    | 'clearanceZones'
> {
    let mountClass: PartMountClass = 'UTILITY';
    let provides: string[] = [];
    const requires: string[] = [];
    const occupies: string[] = [];
    const requiresClear: string[] = [];
    if (slot === 'core') {
        mountClass = 'POWER_CORE';
    } else if (slot === 'upper') {
        mountClass = 'TURRET';
        provides = ['universal-upper', 'heavy-primary-socket'];
    } else if (slot === 'lower') {
        mountClass = 'CHASSIS';
    } else if (slot === 'primaryWeapon' || slot === 'secondaryWeapon') {
        mountClass = 'WEAPON';
    }
    if (partId === 'upper-command') {
        mountClass = 'COMMAND_TURRET';
        provides = ['command-turret'];
        requires.push('waist-ring');
        occupies.push('top-aux');
    }
    if (partId === 'upper-heavy') {
        requires.push('heavy-chassis-socket');
    }
    if (partId === 'lower-track' || partId === 'lower-quad') {
        provides.push('heavy-chassis-socket');
    }
    if (partId === 'lower-quad') {
        mountClass = 'HUMANOID_CHASSIS';
        provides.push('waist-ring', 'hip-ring');
    }
    if (partId === 'weapon-energy') {
        mountClass = 'HEAVY_WEAPON';
        requires.push('heavy-primary-socket');
    }
    if (partId === 'aux-radar') {
        mountClass = 'TOP_SENSOR';
        requiresClear.push('top-aux');
    }
    const sizeClass = sizeClassFor(partId);
    const clearanceZones = occupies
        .concat(requiresClear)
        .filter((value, index, all) => all.indexOf(value) === index);
    return {
        sizeClass,
        mountCapacity: mountCapacityFor(sizeClass),
        mountClass,
        provides: Object.freeze(provides),
        requires: Object.freeze(requires),
        occupies: Object.freeze(occupies),
        requiresClear: Object.freeze(requiresClear),
        clearanceZones: Object.freeze(clearanceZones),
    };
}

function sizeClassFor(partId: string): PartSizeClass {
    if (
        partId === 'upper-heavy'
        || partId === 'lower-quad'
        || partId === 'weapon-energy'
    ) {
        return 'L';
    }
    if (
        partId === 'core-r1'
        || partId === 'upper-light'
        || partId === 'lower-hover'
        || partId === 'weapon-mg'
        || partId === 'weapon-flame'
        || partId === 'secondary-laser'
        || partId === 'secondary-flame'
        || partId === 'aux-repair'
        || partId === 'aux-ammo'
        || partId === 'aux-radar'
    ) {
        return 'S';
    }
    return 'M';
}

function mountCapacityFor(sizeClass: PartSizeClass): PartMountCapacity {
    if (sizeClass === 'L') {
        return 'HEAVY';
    }
    return sizeClass === 'S' ? 'LIGHT' : 'STANDARD';
}

function requirementSuggestion(requirement: string): string {
    if (requirement === 'hip-ring') {
        return '请搭配 lower-quad 四足底盘，或改用普通炮塔式上身';
    }
    if (requirement === 'waist-ring') {
        return '请搭配 lower-quad 四足底盘，或改用普通炮塔式上身';
    }
    if (requirement === 'heavy-chassis-socket') {
        return '请搭配 lower-track 履带底盘或 lower-quad 四足底盘';
    }
    if (requirement === 'heavy-primary-socket') {
        return '请改用普通炮塔式上身，或更换轻中型主武器';
    }
    return '请更换提供对应接口的部件';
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
