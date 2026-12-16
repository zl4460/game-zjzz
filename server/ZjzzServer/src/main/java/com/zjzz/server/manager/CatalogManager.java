package com.zjzz.server.manager;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.model.ItemCatalog;
import com.zjzz.server.model.ItemDefinition;
import com.zjzz.server.model.PartCatalog;
import com.zjzz.server.model.PartDefinition;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 静态部件目录的唯一服务端入口。
 * 当前从 classpath JSON 读取，后续可替换为配置平台而不影响 Controller。
 */
@Service
public class CatalogManager {

    private final PartCatalog catalog;
    private final ItemCatalog itemCatalog;
    private final Map<String, PartDefinition> partsById = new LinkedHashMap<>();
    private final Map<String, ItemDefinition> itemsById = new LinkedHashMap<>();

    public CatalogManager(ObjectMapper objectMapper) {
        ClassPathResource resource = new ClassPathResource("content/parts.p0.json");
        try (InputStream input = resource.getInputStream()) {
            this.catalog = objectMapper.readValue(input, PartCatalog.class);
        } catch (IOException error) {
            throw new IllegalStateException("无法加载部件目录", error);
        }
        ClassPathResource itemResource = new ClassPathResource(
                "content/items.p0.json"
        );
        try (InputStream input = itemResource.getInputStream()) {
            this.itemCatalog = objectMapper.readValue(input, ItemCatalog.class);
        } catch (IOException error) {
            throw new IllegalStateException("无法加载物品目录", error);
        }
        for (PartDefinition part : catalog.getParts()) {
            if (!PartGrowthRules.isPartQuality(part.getQuality())) {
                throw new IllegalStateException(
                        "部件品质无效：" + part.getId()
                );
            }
            if (!PartGrowthRules.isPartTier(part.getTier())) {
                throw new IllegalStateException(
                        "部件等阶无效：" + part.getId()
                );
            }
            PartDefinition previous = partsById.put(part.getId(), part);
            if (previous != null) {
                throw new IllegalStateException("部件 ID 重复：" + part.getId());
            }
        }
        for (ItemDefinition item : itemCatalog.getItems()) {
            if (item.getId() == null || item.getId().trim().isEmpty()) {
                throw new IllegalStateException("物品定义缺少 ID");
            }
            if (item.getIcon() == null || item.getIcon().trim().isEmpty()) {
                throw new IllegalStateException(
                        "物品定义缺少图标：" + item.getId()
                );
            }
            ItemDefinition previous = itemsById.put(item.getId(), item);
            if (previous != null) {
                throw new IllegalStateException("物品 ID 重复：" + item.getId());
            }
        }
    }

    public PartCatalog catalog() {
        return catalog;
    }

    public ItemCatalog itemCatalog() {
        return itemCatalog;
    }

    public PartDefinition find(String partId) {
        return partId == null ? null : partsById.get(partId);
    }

    public ItemDefinition findItem(String itemId) {
        return itemId == null ? null : itemsById.get(itemId);
    }
}
