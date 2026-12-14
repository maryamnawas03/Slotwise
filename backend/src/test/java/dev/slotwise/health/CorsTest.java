package dev.slotwise.health;

import static org.assertj.core.api.Assertions.assertThat;

import dev.slotwise.auth.SecurityConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@WebMvcTest(controllers = HealthController.class, properties = "slotwise.cors.allowed-origins=https://slotwise.vercel.app,https://slotwise-*.vercel.app")
@Import(SecurityConfig.class)
/** CORS is set up in SecurityConfig; the health route is just a cheap one to send preflights to. */
class CorsTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void allowsTheProductionOrigin() {
        assertThat(preflight("https://slotwise.vercel.app"))
                .hasStatus(HttpStatus.OK)
                .hasHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://slotwise.vercel.app");
    }

    @Test
    void allowsPreviewDeploysThroughAPattern() {
        assertThat(preflight("https://slotwise-git-feature-akram.vercel.app"))
                .hasStatus(HttpStatus.OK)
                .hasHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://slotwise-git-feature-akram.vercel.app");
    }

    @Test
    void refusesOtherOrigins() {
        assertThat(preflight("https://evil.example")).hasStatus(HttpStatus.FORBIDDEN);
    }

    private MockMvcTester.MockMvcRequestBuilder preflight(String origin) {
        return mvc.options().uri("/api/v1/health")
                .header(HttpHeaders.ORIGIN, origin)
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET");
    }
}
