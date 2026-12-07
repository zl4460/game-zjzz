package com.zjzz.server.auth;

import com.zjzz.server.api.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;

@Component
public class AuthTokenManager {

    private static final String HMAC_ALGORITHM = "HmacSHA256";

    private final byte[] secret;
    private final long tokenTtlSeconds;

    public AuthTokenManager(
            @Value("${app.dev-auth.secret}") String secret,
            @Value("${app.dev-auth.token-ttl-seconds}") long tokenTtlSeconds
    ) {
        if (secret == null || secret.length() < 16) {
            throw new IllegalStateException("DEV_AUTH_SECRET 至少需要 16 个字符");
        }
        if (tokenTtlSeconds <= 0) {
            throw new IllegalStateException("开发令牌有效期必须大于 0");
        }
        this.secret = secret.getBytes(StandardCharsets.UTF_8);
        this.tokenTtlSeconds = tokenTtlSeconds;
    }

    public String issue(long playerId) {
        long expiresAt = Instant.now().getEpochSecond() + tokenTtlSeconds;
        String payload = playerId + ":" + expiresAt;
        String encoded = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(payload.getBytes(StandardCharsets.UTF_8));
        return encoded + "." + sign(encoded);
    }

    public long verify(String token) {
        if (token == null || token.isEmpty()) {
            throw invalidToken();
        }
        String[] segments = token.split("\\.", -1);
        if (segments.length != 2) {
            throw invalidToken();
        }
        byte[] expected = sign(segments[0]).getBytes(StandardCharsets.US_ASCII);
        byte[] supplied = segments[1].getBytes(StandardCharsets.US_ASCII);
        if (!MessageDigest.isEqual(expected, supplied)) {
            throw invalidToken();
        }
        try {
            String payload = new String(
                    Base64.getUrlDecoder().decode(segments[0]),
                    StandardCharsets.UTF_8
            );
            String[] fields = payload.split(":", -1);
            if (fields.length != 2) {
                throw invalidToken();
            }
            long playerId = Long.parseLong(fields[0]);
            long expiresAt = Long.parseLong(fields[1]);
            if (expiresAt < Instant.now().getEpochSecond()) {
                throw new ApiException(
                        HttpStatus.UNAUTHORIZED,
                        "AUTH_TOKEN_EXPIRED",
                        "访问令牌已过期"
                );
            }
            return playerId;
        } catch (ApiException error) {
            throw error;
        } catch (RuntimeException error) {
            throw invalidToken();
        }
    }

    public long getTokenTtlSeconds() {
        return tokenTtlSeconds;
    }

    private String sign(String value) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(secret, HMAC_ALGORITHM));
            return Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(mac.doFinal(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception error) {
            throw new IllegalStateException("无法签发访问令牌", error);
        }
    }

    private ApiException invalidToken() {
        return new ApiException(
                HttpStatus.UNAUTHORIZED,
                "AUTH_TOKEN_INVALID",
                "访问令牌无效"
        );
    }
}
