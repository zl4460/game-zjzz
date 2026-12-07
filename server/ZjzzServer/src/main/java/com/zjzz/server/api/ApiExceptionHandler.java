package com.zjzz.server.api;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import javax.servlet.http.HttpServletRequest;
import java.util.Collections;

@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger LOGGER = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ApiErrorResponse> handleApi(
            ApiException error,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(error.getStatus()).body(new ApiErrorResponse(
                error.getCode(),
                error.getMessage(),
                error.getDetails(),
                ApiResponses.requestId(request)
        ));
    }

    @ExceptionHandler({
            HttpMessageNotReadableException.class,
            MethodArgumentNotValidException.class,
            IllegalArgumentException.class,
    })
    public ResponseEntity<ApiErrorResponse> handleBadRequest(
            Exception error,
            HttpServletRequest request
    ) {
        return ResponseEntity.badRequest().body(new ApiErrorResponse(
                "REQUEST_INVALID",
                "请求参数不合法",
                Collections.emptyMap(),
                ApiResponses.requestId(request)
        ));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiErrorResponse> handleUnexpected(
            Exception error,
            HttpServletRequest request
    ) {
        LOGGER.error("Unhandled API error", error);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                new ApiErrorResponse(
                        "INTERNAL_ERROR",
                        "服务器内部错误",
                        Collections.emptyMap(),
                        ApiResponses.requestId(request)
                )
        );
    }
}
