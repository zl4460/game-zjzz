package com.zjzz.server.manager;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.model.ArmorDefinition;
import com.zjzz.server.model.ArmorVisualDefinition;
import com.zjzz.server.model.ArmorWeaponDefinition;
import com.zjzz.server.model.LoadoutCatalog;
import com.zjzz.server.model.LoadoutVisualPoint;
import com.zjzz.server.model.LoadoutWeaponVisualDefinition;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 两槽位装甲战斗目录。旧六部位目录继续独立运行，直到界面迁移完成。
 */
@Service
public class LoadoutCatalogManager {

    private static final Set<String> MOVEMENT_TYPES = Set.of(
            "TRACKED",
            "WHEELED",
            "FLYING",
            "BIPED"
    );
    private static final Set<String> MOUNT_MODES = Set.of(
            "ROTATING",
            "FIXED_EIGHT_DIR"
    );
    private static final Set<String> MOUNT_CAPACITIES = Set.of(
            "LIGHT",
            "STANDARD",
            "HEAVY"
    );
    private static final Set<String> WEAPON_KINDS = Set.of(
            "BULLET",
            "SHELL",
            "MISSILE",
            "LASER",
            "ENERGY",
            "FLAME"
    );
    private static final List<String> DIRECTION_ORDER = List.of(
            "S",
            "SE",
            "E",
            "NE",
            "N",
            "NW",
            "W",
            "SW"
    );
    private static final Set<String> ASSET_STATES = Set.of(
            "PLANNED",
            "READY"
    );

    private final LoadoutCatalog catalog;
    private final Map<String, ArmorDefinition> armors = new LinkedHashMap<>();
    private final Map<String, ArmorWeaponDefinition> weapons =
            new LinkedHashMap<>();

    public LoadoutCatalogManager(ObjectMapper objectMapper) {
        ClassPathResource resource = new ClassPathResource(
                "content/loadout.p0.json"
        );
        try (InputStream input = resource.getInputStream()) {
            this.catalog = objectMapper.readValue(input, LoadoutCatalog.class);
        } catch (IOException error) {
            throw new IllegalStateException("无法加载两槽位装备目录", error);
        }
        validateCatalog();
    }

    public LoadoutCatalog catalog() {
        return catalog;
    }

    public ArmorDefinition findArmor(String armorId) {
        return armorId == null ? null : armors.get(armorId);
    }

    public ArmorWeaponDefinition findWeapon(String weaponId) {
        return weaponId == null ? null : weapons.get(weaponId);
    }

    private void validateCatalog() {
        if (!hasText(catalog.getVersion())) {
            throw new IllegalStateException("两槽位装备目录缺少版本");
        }
        if (catalog.getArmors().isEmpty() || catalog.getWeapons().isEmpty()) {
            throw new IllegalStateException(
                    "两槽位装备目录必须包含装甲和武器"
            );
        }
        for (ArmorDefinition armor : catalog.getArmors()) {
            validateArmor(armor);
            if (armors.put(armor.getId(), armor) != null
                    || weapons.containsKey(armor.getId())) {
                throw new IllegalStateException("装备 ID 重复：" + armor.getId());
            }
        }
        for (ArmorWeaponDefinition weapon : catalog.getWeapons()) {
            validateWeapon(weapon);
            if (weapons.put(weapon.getId(), weapon) != null
                    || armors.containsKey(weapon.getId())) {
                throw new IllegalStateException("装备 ID 重复：" + weapon.getId());
            }
        }
    }

    private void validateArmor(ArmorDefinition armor) {
        String path = armor == null ? "armor" : armor.getId();
        if (armor == null) {
            throw new IllegalStateException("装甲定义不能为空");
        }
        if (!hasText(armor.getId()) || !hasText(armor.getName())) {
            throw new IllegalStateException("装甲缺少 ID 或名称");
        }
        if (!"ARMOR".equals(armor.getKind())) {
            throw new IllegalStateException("装甲 kind 无效：" + path);
        }
        if (!LoadoutRules.isQuality(armor.getQuality())) {
            throw new IllegalStateException("装甲品质无效：" + path);
        }
        if (!LoadoutRules.isTier(armor.getTier())) {
            throw new IllegalStateException("装甲等阶无效：" + path);
        }
        if (!MOVEMENT_TYPES.contains(armor.getMovementType())) {
            throw new IllegalStateException("装甲移动类型无效：" + path);
        }
        if (!MOUNT_MODES.contains(armor.getWeaponMountMode())) {
            throw new IllegalStateException("装甲炮塔模式无效：" + path);
        }
        if (!MOUNT_CAPACITIES.contains(armor.getMountCapacity())) {
            throw new IllegalStateException("装甲承载等级无效：" + path);
        }
        ArmorDefinition.BaseStats base = armor.getBase();
        requirePositive(base.getMaxHp(), path + ".base.maxHp");
        requireNonNegative(base.getArmorRating(), path + ".base.armorRating");
        requirePositive(base.getMoveSpeed(), path + ".base.moveSpeed");
        requirePositive(
                base.getEnergyCapacity(),
                path + ".base.energyCapacity"
        );
        requireNonNegative(
                base.getEnergyRegen(),
                path + ".base.energyRegen"
        );
        validateArmorVisual(armor.getVisual(), path + ".visual");
    }

    private void validateWeapon(ArmorWeaponDefinition weapon) {
        String path = weapon == null ? "weapon" : weapon.getId();
        if (weapon == null) {
            throw new IllegalStateException("武器定义不能为空");
        }
        if (!hasText(weapon.getId()) || !hasText(weapon.getName())) {
            throw new IllegalStateException("武器缺少 ID 或名称");
        }
        if (!"WEAPON".equals(weapon.getKind())) {
            throw new IllegalStateException("武器 kind 无效：" + path);
        }
        if (!LoadoutRules.isQuality(weapon.getQuality())) {
            throw new IllegalStateException("武器品质无效：" + path);
        }
        if (!LoadoutRules.isTier(weapon.getTier())) {
            throw new IllegalStateException("武器等阶无效：" + path);
        }
        if (!WEAPON_KINDS.contains(weapon.getWeaponKind())) {
            throw new IllegalStateException("武器类型无效：" + path);
        }
        if (!MOUNT_CAPACITIES.contains(weapon.getRequiredMount())) {
            throw new IllegalStateException("武器承载要求无效：" + path);
        }
        ArmorWeaponDefinition.BaseStats base = weapon.getBase();
        requirePositive(base.getDamage(), path + ".base.damage");
        requirePositive(
                base.getAttackInterval(),
                path + ".base.attackInterval"
        );
        requirePositive(base.getAttackRange(), path + ".base.attackRange");
        requireNonNegative(base.getPenetration(), path + ".base.penetration");
        requirePositive(
                base.getEnergyCostPerShot(),
                path + ".base.energyCostPerShot"
        );
        requirePositive(
                base.getProjectileSpeed(),
                path + ".base.projectileSpeed"
        );
        requirePositive(
                base.getProjectileRadius(),
                path + ".base.projectileRadius"
        );
        validateWeaponVisual(weapon.getVisual(), path + ".visual");
    }

    private void validateArmorVisual(
            ArmorVisualDefinition visual,
            String path
    ) {
        requireAssetState(visual.getAssetState(), path + ".assetState");
        requireText(visual.getDisplaySouth(), path + ".displaySouth");
        requireText(
                visual.getEightDirectionAtlas(),
                path + ".eightDirectionAtlas"
        );
        if (!DIRECTION_ORDER.equals(visual.getDirectionOrder())) {
            throw new IllegalStateException(
                    path + ".directionOrder 必须为固定八方向顺序"
            );
        }
        if (!visual.getDirectionFrames().keySet().containsAll(DIRECTION_ORDER)) {
            throw new IllegalStateException(
                    path + ".directionFrames 缺少方向帧"
            );
        }
        for (String direction : DIRECTION_ORDER) {
            requireText(
                    visual.getDirectionFrames().get(direction),
                    path + ".directionFrames." + direction
            );
        }
        requirePositive(
                visual.getFrameWidth(),
                path + ".frameWidth"
        );
        requirePositive(
                visual.getFrameHeight(),
                path + ".frameHeight"
        );
        requireNormalizedPoint(visual.getBodyPivot(), path + ".bodyPivot");
        requireNormalizedPoint(
                visual.getTurretPivot(),
                path + ".turretPivot"
        );
        requirePositive(
                visual.getFootprintRadius(),
                path + ".footprintRadius"
        );
    }

    private void validateWeaponVisual(
            LoadoutWeaponVisualDefinition visual,
            String path
    ) {
        requireAssetState(visual.getAssetState(), path + ".assetState");
        String renderMode = visual.getRenderMode();
        if (!"ROTATING".equals(renderMode)
                && !"EIGHT_DIR".equals(renderMode)) {
            throw new IllegalStateException(path + ".renderMode 无效");
        }
        requireText(visual.getSouthSprite(), path + ".southSprite");
        requirePositive(visual.getFrameSize(), path + ".frameSize");
        requireNormalizedPoint(visual.getPivot(), path + ".pivot");
        requirePoint(visual.getMuzzleOffset(), path + ".muzzleOffset");
        requirePositive(visual.getDisplayScale(), path + ".displayScale");
        if ("EIGHT_DIR".equals(renderMode)) {
            requireText(
                    visual.getEightDirectionAtlas(),
                    path + ".eightDirectionAtlas"
            );
            if (!DIRECTION_ORDER.equals(visual.getDirectionOrder())) {
                throw new IllegalStateException(
                        path + ".directionOrder 必须为固定八方向顺序"
                );
            }
            if (!visual.getDirectionFrames().keySet()
                    .containsAll(DIRECTION_ORDER)) {
                throw new IllegalStateException(
                        path + ".directionFrames 缺少方向帧"
                );
            }
            if (!visual.getDirectionMuzzleOffsets().keySet()
                    .containsAll(DIRECTION_ORDER)) {
                throw new IllegalStateException(
                        path + ".directionMuzzleOffsets 缺少炮口偏移"
                );
            }
            for (String direction : DIRECTION_ORDER) {
                requireText(
                        visual.getDirectionFrames().get(direction),
                        path + ".directionFrames." + direction
                );
                requirePoint(
                        visual.getDirectionMuzzleOffsets().get(direction),
                        path + ".directionMuzzleOffsets." + direction
                );
            }
        }
    }

    private void requireAssetState(String value, String path) {
        if (!ASSET_STATES.contains(value)) {
            throw new IllegalStateException(
                    path + " 必须是 PLANNED 或 READY"
            );
        }
    }

    private void requireNormalizedPoint(LoadoutVisualPoint point, String path) {
        requirePoint(point, path);
        if (point.getX() < 0 || point.getX() > 1
                || point.getY() < 0 || point.getY() > 1) {
            throw new IllegalStateException(path + " 必须是 0..1 归一化坐标");
        }
    }

    private void requirePoint(LoadoutVisualPoint point, String path) {
        if (point == null
                || !Double.isFinite(point.getX())
                || !Double.isFinite(point.getY())) {
            throw new IllegalStateException(path + " 必须是有限坐标");
        }
    }

    private boolean hasText(String value) {
        return value != null && !value.trim().isEmpty();
    }

    private void requireText(String value, String path) {
        if (!hasText(value)) {
            throw new IllegalStateException(path + " 不能为空");
        }
    }

    private void requirePositive(double value, String path) {
        if (!Double.isFinite(value) || value <= 0) {
            throw new IllegalStateException(path + " 必须是正数");
        }
    }

    private void requireNonNegative(double value, String path) {
        if (!Double.isFinite(value) || value < 0) {
            throw new IllegalStateException(path + " 必须是非负数");
        }
    }
}
