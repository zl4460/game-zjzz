import {
    PartCatalogJson,
    PartCategory,
    PartModel,
} from '../models/PartModel';
import {
    ConfigValidationError,
    ConfigValidator,
} from '../utils/ConfigValidator';
import { validatePartAssemblyCatalog } from './PartAssemblyCatalog';

/**
 * 部件定义目录管理器。
 * 负责一次性装载、去重和查询静态部件，不决定玩家是否拥有部件。
 */
export class CatalogManager {
    private readonly parts = new Map<string, PartModel>();
    private loadedVersion = '';

    get version(): string {
        return this.loadedVersion;
    }

    get all(): readonly PartModel[] {
        return [...this.parts.values()];
    }

    load(catalog: PartCatalogJson): void {
        const validated = ConfigValidator.validatePartCatalog(catalog);
        const next = new Map<string, PartModel>();
        for (const definition of validated.parts) {
            next.set(definition.id, new PartModel(definition));
        }
        const assemblyIssues = validatePartAssemblyCatalog([...next.values()]);
        if (assemblyIssues.length > 0) {
            throw new ConfigValidationError(assemblyIssues);
        }
        this.parts.clear();
        for (const [id, part] of next) {
            this.parts.set(id, part);
        }
        this.loadedVersion = validated.version;
    }

    get(partId: string): PartModel | null {
        return this.parts.get(partId) ?? null;
    }

    byCategory(category: PartCategory): PartModel[] {
        return this.all.filter((part) => part.category === category);
    }
}
