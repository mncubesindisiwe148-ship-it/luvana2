package com.luvana;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.luvana.config.JwtService;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

    @Test
    void roundTripsUserId() {
        JwtService jwt = new JwtService("x".repeat(40), 1);
        UUID id = UUID.randomUUID();
        assertThat(jwt.parse(jwt.issue(id))).isEqualTo(id);
    }

    @Test
    void rejectsTamperedToken() {
        JwtService jwt = new JwtService("x".repeat(40), 1);
        String token = jwt.issue(UUID.randomUUID());
        assertThatThrownBy(() -> jwt.parse(token + "a")).isInstanceOf(RuntimeException.class);
    }

    @Test
    void refusesShortSecret() {
        assertThatThrownBy(() -> new JwtService("short", 1)).isInstanceOf(IllegalStateException.class);
    }
}
