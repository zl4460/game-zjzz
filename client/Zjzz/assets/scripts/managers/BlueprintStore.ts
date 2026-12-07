import {
    BlueprintSelection,
    MechBlueprintModel,
} from '../models/BlueprintModel';

export interface KeyValueStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

/**
 * 本地蓝图草稿存储。只持久化槽位选择，属性仍由 AssemblyManager 重算。
 */
export class BlueprintStore {
    constructor(
        private readonly storage: KeyValueStorage,
        private readonly key = 'zjzz.blueprint.v1',
    ) {}

    save(blueprint: MechBlueprintModel): void {
        this.storage.setItem(this.key, JSON.stringify({
            id: blueprint.id,
            name: blueprint.name,
            selection: blueprint.selection,
            version: blueprint.version,
        }));
    }

    load(): MechBlueprintModel | null {
        const raw = this.storage.getItem(this.key);
        if (!raw) {
            return null;
        }
        try {
            const saved = JSON.parse(raw) as {
                id?: unknown;
                name?: unknown;
                selection?: Partial<BlueprintSelection>;
                version?: unknown;
            };
            if (typeof saved.name !== 'string' || !saved.selection) {
                return null;
            }
            return new MechBlueprintModel(
                saved.name,
                {
                    core: nullableString(saved.selection.core),
                    upper: nullableString(saved.selection.upper),
                    lower: nullableString(saved.selection.lower),
                    primaryWeapon: nullableString(saved.selection.primaryWeapon),
                    secondaryWeapon: nullableString(saved.selection.secondaryWeapon),
                    aux: nullableString(saved.selection.aux),
                },
                typeof saved.id === 'number' ? saved.id : null,
                typeof saved.version === 'number' ? saved.version : 0,
            );
        } catch {
            return null;
        }
    }
}

function nullableString(value: unknown): string | null {
    return typeof value === 'string' && value.length > 0 ? value : null;
}
