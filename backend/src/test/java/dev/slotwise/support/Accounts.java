package dev.slotwise.support;

import static org.assertj.core.api.Assertions.assertThat;

import com.jayway.jsonpath.JsonPath;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** Signs people up through the real API and hands back what tests need. */
public final class Accounts {

    public static final String PASSWORD = "correct-horse";

    private Accounts() {}

    public record Account(String token, String userId, String businessId, String slug) {

        public String bearer() {
            return "Bearer " + token;
        }
    }

    public static Account owner(MockMvcTester mvc, String email, String businessName) {
        return signup(mvc, """
                {"role":"owner","name":"Owner","email":"%s","password":"%s",
                 "businessName":"%s","timeZone":"Asia/Colombo"}"""
                .formatted(email, PASSWORD, businessName));
    }

    public static Account customer(MockMvcTester mvc, String email) {
        return signup(mvc, """
                {"role":"customer","name":"Customer","email":"%s","password":"%s"}"""
                .formatted(email, PASSWORD));
    }

    public static Account login(MockMvcTester mvc, String email) {
        MvcTestResult result = mvc.post()
                .uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, PASSWORD))
                .exchange();
        assertThat(result).hasStatus(HttpStatus.OK);
        return read(mvc, result);
    }

    private static Account signup(MockMvcTester mvc, String body) {
        MvcTestResult result = mvc.post()
                .uri("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .exchange();
        assertThat(result).hasStatus(HttpStatus.CREATED);
        return read(mvc, result);
    }

    private static Account read(MockMvcTester mvc, MvcTestResult result) {
        String json = body(result);
        String token = JsonPath.read(json, "$.token");
        String businessId = JsonPath.read(json, "$.user.businessId");
        String slug = null;
        if (businessId != null) {
            slug = JsonPath.read(
                    body(mvc.get().uri("/api/v1/business").header("Authorization", "Bearer " + token).exchange()),
                    "$.slug");
        }
        return new Account(token, JsonPath.read(json, "$.user.id"), businessId, slug);
    }

    public static String body(MvcTestResult result) {
        try {
            return result.getResponse().getContentAsString();
        } catch (java.io.UnsupportedEncodingException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
