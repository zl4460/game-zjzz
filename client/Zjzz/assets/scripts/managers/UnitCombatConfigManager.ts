import {
    JsonAsset,
    resources,
} from 'cc';
import {
    UnitCombatConfig,
    UnitCombatConfigStore,
} from './UnitCombatConfig';

export class UnitCombatConfigManager {
    static async load(): Promise<void> {
        const config = await new Promise<UnitCombatConfig>((resolve, reject) => {
            resources.load('config/unit-combat.p0', JsonAsset, (error, asset) => {
                if (error || !asset) {
                    reject(error ?? new Error('单位战斗配置加载失败'));
                    return;
                }
                resolve(asset.json as unknown as UnitCombatConfig);
            });
        });
        UnitCombatConfigStore.replace(config);
    }
}
