package com.zjzz.server.model;

public final class LoadoutCompatibilityIssue {

    private final String code;
    private final String message;
    private final String suggestion;

    public LoadoutCompatibilityIssue(
            String code,
            String message,
            String suggestion
    ) {
        this.code = code;
        this.message = message;
        this.suggestion = suggestion;
    }

    public String getCode() {
        return code;
    }

    public String getMessage() {
        return message;
    }

    public String getSuggestion() {
        return suggestion;
    }
}
