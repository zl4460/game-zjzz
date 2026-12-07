package com.zjzz.server.api;

import java.util.Map;

public class ApiErrorResponse {

    private final String code;
    private final String message;
    private final Map<String, Object> details;
    private final String requestId;

    public ApiErrorResponse(
            String code,
            String message,
            Map<String, Object> details,
            String requestId
    ) {
        this.code = code;
        this.message = message;
        this.details = details;
        this.requestId = requestId;
    }

    public String getCode() {
        return code;
    }

    public String getMessage() {
        return message;
    }

    public Map<String, Object> getDetails() {
        return details;
    }

    public String getRequestId() {
        return requestId;
    }
}
