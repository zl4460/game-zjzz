package com.zjzz.server.manager;

import com.zjzz.server.model.ArmorDefinition;
import com.zjzz.server.model.ArmorWeaponDefinition;
import com.zjzz.server.model.StageProgressResponse;
import com.zjzz.server.repository.ProgressRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class LoadoutUnlockManager {

    private static final String STARTER = "STARTER";
    private static final Map<String, String> REQUIREMENT_BY_ITEM = Map.ofEntries(
            Map.entry("armor-track-test", STARTER),
            Map.entry("weapon-cannon-test", STARTER),
            Map.entry("armor-wheel-dart", "p0-01-highway-checkpoint"),
            Map.entry("weapon-autocannon-vulcan", "p0-01-highway-checkpoint"),
            Map.entry("weapon-flame-bellows", "p0-01-highway-checkpoint"),
            Map.entry("armor-track-badger", "p0-01-highway-checkpoint"),
            Map.entry("armor-hover-kite", "p1-01-wasteland-relay"),
            Map.entry("weapon-missile-swarm", "p1-01-wasteland-relay"),
            Map.entry("weapon-laser-helix", "p1-01-wasteland-relay"),
            Map.entry("weapon-cannon-rail", "p1-01-wasteland-relay"),
            Map.entry("armor-track-bulwark", "p1-02-supply-recovery"),
            Map.entry("weapon-energy-breaker", "p1-02-supply-recovery")
    );
    private static final Map<String, String> REQUIREMENT_LABELS = Map.of(
            STARTER, "基础配置",
            "p0-01-highway-checkpoint", "通关 1-1 公路检查站解锁",
            "p1-01-wasteland-relay", "通关 1-2 废土中继站解锁",
            "p1-02-supply-recovery", "通关 1-3 物资回收解锁"
    );

    private final ProgressRepository progress;
    private final LoadoutCatalogManager catalog;

    public LoadoutUnlockManager(
            ProgressRepository progress,
            LoadoutCatalogManager catalog
    ) {
        this.progress = progress;
        this.catalog = catalog;
        validateCatalogCoverage();
    }

    public Access load(long playerId) {
        return resolve(progress.loadStages(playerId));
    }

    public Access resolve(Map<String, StageProgressResponse> stages) {
        Set<String> completed = new LinkedHashSet<>();
        for (Map.Entry<String, StageProgressResponse> entry : stages.entrySet()) {
            if (entry.getValue().getCompletions() > 0) {
                completed.add(entry.getKey());
            }
        }
        List<String> unlocked = new ArrayList<>();
        Map<String, String> lockedReasons = new LinkedHashMap<>();
        for (String itemId : catalogItemIds()) {
            String requirement = REQUIREMENT_BY_ITEM.get(itemId);
            boolean isUnlocked = STARTER.equals(requirement)
                    || completed.contains(requirement);
            if (isUnlocked) {
                unlocked.add(itemId);
            } else {
                lockedReasons.put(
                        itemId,
                        REQUIREMENT_LABELS.get(requirement)
                );
            }
        }
        return new Access(
                List.copyOf(unlocked),
                new LinkedHashMap<>(lockedReasons)
        );
    }

    private void validateCatalogCoverage() {
        for (ArmorDefinition armor : catalog.catalog().getArmors()) {
            if (!REQUIREMENT_BY_ITEM.containsKey(armor.getId())) {
                throw new IllegalStateException(
                        "两槽位装甲缺少解锁规则：" + armor.getId()
                );
            }
        }
        for (ArmorWeaponDefinition weapon : catalog.catalog().getWeapons()) {
            if (!REQUIREMENT_BY_ITEM.containsKey(weapon.getId())) {
                throw new IllegalStateException(
                        "两槽位武器缺少解锁规则：" + weapon.getId()
                );
            }
        }
    }

    private List<String> catalogItemIds() {
        List<String> result = new ArrayList<>();
        for (ArmorDefinition armor : catalog.catalog().getArmors()) {
            result.add(armor.getId());
        }
        for (ArmorWeaponDefinition weapon : catalog.catalog().getWeapons()) {
            result.add(weapon.getId());
        }
        return result;
    }

    public static class Access {
        private final List<String> unlockedItemIds;
        private final Map<String, String> lockedReasons;

        public Access(
                List<String> unlockedItemIds,
                Map<String, String> lockedReasons
        ) {
            this.unlockedItemIds = unlockedItemIds;
            this.lockedReasons = lockedReasons;
        }

        public List<String> getUnlockedItemIds() {
            return unlockedItemIds;
        }

        public Map<String, String> getLockedReasons() {
            return lockedReasons;
        }

        public boolean isUnlocked(String itemId) {
            return unlockedItemIds.contains(itemId);
        }

        public String lockedReason(String itemId) {
            return lockedReasons.get(itemId);
        }
    }
}
