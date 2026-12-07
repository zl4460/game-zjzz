package com.zjzz.server.model;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class AssemblyValidationResult {

    private final boolean valid;
    private final List<String> errors;
    private final AssemblyStats stats;
    private final List<String> partIds;

    public AssemblyValidationResult(
            boolean valid,
            List<String> errors,
            AssemblyStats stats,
            List<String> partIds
    ) {
        this.valid = valid;
        this.errors = Collections.unmodifiableList(new ArrayList<>(errors));
        this.stats = stats;
        this.partIds = Collections.unmodifiableList(new ArrayList<>(partIds));
    }

    public boolean isValid() {
        return valid;
    }

    public List<String> getErrors() {
        return errors;
    }

    public AssemblyStats getStats() {
        return stats;
    }

    public List<String> getPartIds() {
        return partIds;
    }
}
