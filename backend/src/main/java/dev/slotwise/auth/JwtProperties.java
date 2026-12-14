package dev.slotwise.auth;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("slotwise.jwt")
record JwtProperties(String secret, Duration ttl) {

    JwtProperties {
        if (secret == null || secret.length() < 32) {
            throw new IllegalArgumentException("slotwise.jwt.secret must be at least 32 characters");
        }
    }
}
