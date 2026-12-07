package com.zjzz.server.auth;

import com.zjzz.server.api.ApiException;
import com.zjzz.server.api.ApiResponses;
import com.zjzz.server.api.ApiSuccessResponse;
import com.zjzz.server.manager.DevAuthManager;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/v1/auth")
public class DevAuthController {

    private final boolean enabled;
    private final DevAuthManager authManager;

    public DevAuthController(
            @Value("${app.dev-auth.enabled}") boolean enabled,
            DevAuthManager authManager
    ) {
        this.enabled = enabled;
        this.authManager = authManager;
    }

    @PostMapping("/dev")
    public ApiSuccessResponse<LoginResponse> login(
            @RequestBody DevLoginRequest body,
            HttpServletRequest request
    ) {
        if (!enabled) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "AUTH_DEV_DISABLED",
                    "开发身份登录未开启"
            );
        }
        return ApiResponses.success(authManager.login(body), request);
    }
}
