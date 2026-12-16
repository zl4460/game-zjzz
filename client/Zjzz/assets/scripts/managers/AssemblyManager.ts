import {
    AssemblyStats,
    AssemblyValidation,
    BlueprintSelection,
    EMPTY_ASSEMBLY_STATS,
    MechBlueprintModel,
} from '../models/BlueprintModel';
import { PartCategory, PartModel, WeaponSlot } from '../models/PartModel';
import { PartGrowthSnapshot } from '../models/PartGrowthModel';
import { CatalogManager } from './CatalogManager';
import {
    effectivePartArmor,
    effectivePartCarryCapacity,
    effectivePartEnergyCapacity,
    effectivePartEnergyRegen,
    effectivePartFirepower,
    effectivePartHp,
    effectivePartSpeed,
    getChipDefinition,
    slotFor,
    slotLevel,
} from './PartGrowthRules';

/**
 * 拼装管理类。
 * 负责槽位、库存、接口、载重和能源校验，属性只在这里计算。
 */
export class AssemblyManager {
    constructor(private readonly catalog: CatalogManager) {}

    validate(
        blueprint: MechBlueprintModel,
        ownedPartIds?: ReadonlySet<string>,
        growth?: PartGrowthSnapshot,
    ): AssemblyValidation {
        const selection = blueprint.selection;
        const errors: string[] = [];
        const chosen: PartModel[] = [];

        this.requirePart(selection.core, 'CORE', '核心', chosen, errors);
        this.requirePart(selection.upper, 'UPPER', '上身', chosen, errors);
        this.requirePart(selection.lower, 'LOWER', '下身', chosen, errors);
        this.requireWeapon(selection.primaryWeapon, 'PRIMARY', '主武器', chosen, errors);
        this.optionalWeapon(selection.secondaryWeapon, 'SECONDARY', '副武器', chosen, errors);
        this.optionalPart(selection.aux, 'AUX', '辅助', chosen, errors);

        const partIds = chosen.map((part) => part.id);
        if (new Set(partIds).size !== partIds.length) {
            errors.push('同一部件不能占用多个槽位');
        }
        if (ownedPartIds) {
            for (const partId of partIds) {
                if (!ownedPartIds.has(partId)) {
                    errors.push(`未拥有部件：${partId}`);
                }
            }
        }

        const stats = this.resolveStats(chosen, growth);
        const lower = chosen.find((part) => part.category === 'LOWER');
        const core = chosen.find((part) => part.category === 'CORE');

        const carryCapacity = lower
            ? effectivePartCarryCapacity(
                lower,
                slotLevel(growth?.slotLevels ?? {}, 'lower'),
            )
            : 0;
        if (lower && stats.mass > carryCapacity) {
            errors.push(`超载：${stats.mass} / ${carryCapacity}`);
        }
        if (core && stats.energyDemand > stats.energyCapacity) {
            errors.push(`能源不足：${stats.energyDemand} / ${stats.energyCapacity}`);
        }

        const upper = this.catalog.get(selection.upper ?? '');
        const frameInterfaceLevel = Math.min(
            upper?.interfaceLevel ?? 0,
            lower?.interfaceLevel ?? 0,
        );
        for (const part of chosen) {
            if ((part.category === 'WEAPON' || part.category === 'AUX')
                && part.interfaceLevel > frameInterfaceLevel) {
                errors.push(`${part.name} 需要接口等级 ${part.interfaceLevel}`);
            }
        }

        return {
            valid: errors.length === 0,
            errors,
            stats,
            partIds,
        };
    }

    private requirePart(
        partId: string | null,
        category: PartCategory,
        label: string,
        chosen: PartModel[],
        errors: string[],
    ): void {
        if (!partId) {
            errors.push(`缺少${label}`);
            return;
        }
        this.pushPart(partId, category, label, chosen, errors);
    }

    private requireWeapon(
        partId: string | null,
        slot: WeaponSlot,
        label: string,
        chosen: PartModel[],
        errors: string[],
    ): void {
        this.optionalWeapon(partId, slot, label, chosen, errors, true);
    }

    private optionalWeapon(
        partId: string | null | undefined,
        slot: WeaponSlot,
        label: string,
        chosen: PartModel[],
        errors: string[],
        required = false,
    ): void {
        if (!partId) {
            if (required) {
                errors.push(`缺少${label}`);
            }
            return;
        }
        const part = this.catalog.get(partId);
        if (!part || part.category !== 'WEAPON' || part.weaponType !== slot) {
            errors.push(`${label}槽位无效：${partId}`);
            return;
        }
        chosen.push(part);
    }

    private optionalPart(
        partId: string | null | undefined,
        category: PartCategory,
        label: string,
        chosen: PartModel[],
        errors: string[],
    ): void {
        if (!partId) {
            return;
        }
        this.pushPart(partId, category, label, chosen, errors);
    }

    private pushPart(
        partId: string,
        category: PartCategory,
        label: string,
        chosen: PartModel[],
        errors: string[],
    ): void {
        const part = this.catalog.get(partId);
        if (!part || part.category !== category) {
            errors.push(`${label}槽位无效：${partId}`);
            return;
        }
        chosen.push(part);
    }

    private resolveStats(
        parts: readonly PartModel[],
        growth?: PartGrowthSnapshot,
    ): AssemblyStats {
        const stats: AssemblyStats = { ...EMPTY_ASSEMBLY_STATS };
        for (const part of parts) {
            const level = slotLevel(
                growth?.slotLevels ?? {},
                slotFor(part),
            );
            stats.hp += effectivePartHp(part, level);
            stats.armor += effectivePartArmor(part, level);
            stats.mass += part.mass;
            stats.firepower += effectivePartFirepower(part, level);
            stats.energyCapacity += effectivePartEnergyCapacity(part, level);
            stats.energyRegen += effectivePartEnergyRegen(part, level);
            stats.energyDemand += part.energyDemand;
            if (part.category === 'LOWER') {
                stats.speed = effectivePartSpeed(part, level);
            }
        }
        for (const part of parts) {
            const sockets = growth?.partSockets[part.id];
            if (!sockets) {
                continue;
            }
            for (const socketKey of Object.keys(sockets)) {
                const chipId = sockets[socketKey];
                const chip = getChipDefinition(chipId);
                if (chip) {
                    this.applyChip(stats, chip);
                }
            }
        }
        return stats;
    }

    private applyChip(
        stats: AssemblyStats,
        chip: NonNullable<ReturnType<typeof getChipDefinition>>,
    ): void {
        switch (chip.stat) {
            case 'firepower':
                stats.firepower += Math.round(chip.value);
                break;
            case 'armor':
                stats.armor += Math.round(chip.value);
                break;
            case 'hp':
                stats.hp += Math.round(chip.value);
                break;
            case 'energyCapacity':
                stats.energyCapacity += Math.round(chip.value);
                break;
            case 'energyRegen':
                stats.energyRegen += Math.round(chip.value);
                break;
            case 'speed':
                stats.speed += chip.value;
                break;
            default:
                break;
        }
    }
}
