package com.zjzz.server.api;

public class ApiSuccessResponse<T> {

    private final T data;
    private final String requestId;

    public ApiSuccessResponse(T data, String requestId) {
        this.data = data;
        this.requestId = requestId;
    }

    public T getData() {
        return data;
    }

    public String getRequestId() {
        return requestId;
    }
}
