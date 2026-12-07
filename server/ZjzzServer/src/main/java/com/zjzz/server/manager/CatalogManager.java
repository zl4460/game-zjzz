package com.zjzz.server.manager;

import com.fasterxml.jackson.databind.ObjectMapper;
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
    private final Map<String, PartDefinition> partsById = new LinkedHashMap<>();

    public CatalogManager(ObjectMapper objectMapper) {
        ClassPathResource resource = new ClassPathResource("content/parts.p0.json");
        try (InputStream input = resource.getInputStream()) {
            this.catalog = objectMapper.readValue(input, PartCatalog.class);
        } catch (IOException error) {
            throw new IllegalStateException("无法加载部件目录", error);
        }
        for (PartDefinition part : catalog.getParts()) {
            PartDefinition previous = partsById.put(part.getId(), part);
            if (previous != null) {
                throw new IllegalStateException("部件 ID 重复：" + part.getId());
            }
        }
    }

    public PartCatalog catalog() {
        return catalog;
    }

    public PartDefinition find(String partId) {
        return partId == null ? null : partsById.get(partId);
    }
}
