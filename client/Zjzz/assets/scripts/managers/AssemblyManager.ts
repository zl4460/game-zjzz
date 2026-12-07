import {
    AssemblyStats,
    AssemblyValidation,
    BlueprintSelection,
    EMPTY_ASSEMBLY_STATS,
    MechBlueprintModel,
} from '../models/BlueprintModel';
import { PartCategory, PartModel, WeaponSlot } from '../models/PartModel';
import { CatalogManager } from './CatalogManager';

/**
 * 拼装管理类。
 * 负责槽位、库存、接口、载重和能源校验，属性只在这里计算。
 */
export class AssemblyManager {
    constructor(private readonly catalog: CatalogManager) {}

    validate(
        blueprint: MechBlueprintModel,
        ownedPartIds?: ReadonlySet<string>,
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

        const stats = this.resolveStats(chosen);
        const lower = chosen.find((part) => part.category === 'LOWER');
        const core = chosen.find((part) => part.category === 'CORE');

        if (lower && stats.mass > lower.carryCapacity) {
            errors.push(`超载：${stats.mass} / ${lower.carryCapacity}`);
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

    private resolveStats(parts: readonly PartModel[]): AssemblyStats {
        const stats: AssemblyStats = { ...EMPTY_ASSEMBLY_STATS };
        for (const part of parts) {
            stats.hp += part.hp;
            stats.armor += part.armor;
            stats.mass += part.mass;
            stats.firepower += part.firepower;
            stats.energyCapacity += part.energyCapacity;
            stats.energyDemand += part.energyDemand;
            if (part.category === 'LOWER') {
                stats.speed = part.speed;
            }
        }
        return stats;
    }
}
