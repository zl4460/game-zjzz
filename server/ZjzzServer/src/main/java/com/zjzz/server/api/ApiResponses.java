package com.zjzz.server.api;

import javax.servlet.http.HttpServletRequest;
import java.util.UUID;
import java.util.regex.Pattern;

public final class ApiResponses {

    private static final Pattern SAFE_REQUEST_ID = Pattern.compile("[A-Za-z0-9._:-]{1,80}");

    private ApiResponses() {
    }

    public static <T> ApiSuccessResponse<T> success(T data, HttpServletRequest request) {
        return new ApiSuccessResponse<>(data, requestId(request));
    }

    public static String requestId(HttpServletRequest request) {
        String supplied = request == null
                ? null
                : request.getHeader("X-Request-Id");
        if (supplied != null && SAFE_REQUEST_ID.matcher(supplied).matches()) {
            return supplied;
        }
        return UUID.randomUUID().toString();
    }
}
