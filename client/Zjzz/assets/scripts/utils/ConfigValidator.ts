import {
    PartCatalogJson,
    PartCategory,
    PartDefinitionJson,
    PartQuality,
    PartTier,
    WeaponSlot,
} from '../models/PartModel';

const CATEGORIES = new Set<PartCategory>([
    'CORE',
    'UPPER',
    'LOWER',
    'WEAPON',
    'AUX',
]);

const WEAPON_SLOTS = new Set<WeaponSlot>([
    'PRIMARY',
    'SECONDARY',
]);

const PART_QUALITIES = new Set<PartQuality>([
    'STANDARD',
    'IMPROVED',
    'REFINED',
    'ADVANCED',
    'PROTOTYPE',
]);

const PART_TIERS = new Set<PartTier>(['I', 'II', 'III']);

/**
 * 配置不符合运行时契约时抛出，调用方可直接展示完整问题列表。
 */
export class ConfigValidationError extends Error {
    constructor(readonly issues: readonly string[]) {
        super(`部件配置校验失败：\n${issues.map((issue) => `- ${issue}`).join('\n')}`);
        this.name = 'ConfigValidationError';
    }
}

/**
 * 校验 JSON 配置的运行时字段、数值和槽位约束。
 * TypeScript 类型不会检查外部 JSON，因此不能直接信任 JSON.parse 的结果。
 */
export class ConfigValidator {
    static validatePartCatalog(value: unknown): PartCatalogJson {
        const issues: string[] = [];
        if (!isRecord(value)) {
            throw new ConfigValidationError(['根节点必须是对象']);
        }
        if (!isNonEmptyString(value.version)) {
            issues.push('version 必须是非空字符串');
        }
        if (!Array.isArray(value.parts) || value.parts.length === 0) {
            issues.push('parts 必须是非空数组');
            throw new ConfigValidationError(issues);
        }

        const partIds = new Set<string>();
        value.parts.forEach((part, index) => {
            const path = `parts[${index}]`;
            if (!isRecord(part)) {
                issues.push(`${path} 必须是对象`);
                return;
            }
            const id = readId(part, path, issues);
            if (id) {
                if (partIds.has(id)) {
                    issues.push(`${path}.id 重复：${id}`);
                }
                partIds.add(id);
            }
            if (!isNonEmptyString(part.name)) {
                issues.push(`${path}.name 必须是非空字符串`);
            }
            if (!PART_QUALITIES.has(part.quality as PartQuality)) {
                issues.push(`${path}.quality 无效：${String(part.quality)}`);
            }
            if (!PART_TIERS.has(part.tier as PartTier)) {
                issues.push(`${path}.tier 无效：${String(part.tier)}`);
            }
            const category = readCategory(part, path, issues);
            readNumber(part, 'interfaceLevel', path, issues);
            readNumber(part, 'mass', path, issues);
            readNumber(part, 'hp', path, issues);
            readNumber(part, 'armor', path, issues);
            const optionalNumberFields = [
                'carryCapacity',
                'speed',
                'firepower',
                'energyCapacity',
                'energyRegen',
                'energyDemand',
                'heatRate',
            ] as const;
            for (const field of optionalNumberFields) {
                readOptionalNumber(part, field, path, issues);
            }
            if (!Array.isArray(part.tags)
                || part.tags.some((tag) => !isNonEmptyString(tag))) {
                issues.push(`${path}.tags 必须是字符串数组`);
            }
            validateCategoryFields(part, category, path, issues);
        });

        if (issues.length > 0) {
            throw new ConfigValidationError(issues);
        }
        return value as unknown as PartCatalogJson;
    }
}

function validateCategoryFields(
    part: Record<string, unknown>,
    category: PartCategory | null,
    path: string,
    issues: string[],
): void {
    if (category === 'WEAPON') {
        if (!WEAPON_SLOTS.has(part.weaponType as WeaponSlot)) {
            issues.push(`${path}.weaponType 必须是 PRIMARY 或 SECONDARY`);
        }
        return;
    }
    if (part.weaponType !== undefined) {
        issues.push(`${path}.weaponType 只能用于 WEAPON`);
    }
    if (category === 'LOWER') {
        readNumber(part, 'carryCapacity', path, issues);
        readNumber(part, 'speed', path, issues);
    }
}

function readId(
    part: Record<string, unknown>,
    path: string,
    issues: string[],
): string | null {
    if (!isNonEmptyString(part.id)) {
        issues.push(`${path}.id 必须是非空字符串`);
        return null;
    }
    return part.id;
}

function readCategory(
    part: Record<string, unknown>,
    path: string,
    issues: string[],
): PartCategory | null {
    if (!CATEGORIES.has(part.category as PartCategory)) {
        issues.push(`${path}.category 无效：${String(part.category)}`);
        return null;
    }
    return part.category as PartCategory;
}

function readNumber(
    part: Record<string, unknown>,
    field: keyof PartDefinitionJson,
    path: string,
    issues: string[],
): void {
    const value = part[field];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        issues.push(`${path}.${field} 必须是非负有限数值`);
    }
}

function readOptionalNumber(
    part: Record<string, unknown>,
    field: keyof PartDefinitionJson,
    path: string,
    issues: string[],
): void {
    const value = part[field];
    if (value === undefined) {
        return;
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        issues.push(`${path}.${field} 必须是非负有限数值`);
    }
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0;
}
