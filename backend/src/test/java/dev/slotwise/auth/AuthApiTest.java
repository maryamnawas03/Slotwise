package dev.slotwise.auth;

import static org.assertj.core.api.Assertions.assertThat;

import dev.slotwise.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@IntegrationTest
class AuthApiTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    @Test
    void ownerSignupCreatesTheirBusiness() {
        var result = signup("""
                {"role":"owner","name":" Ruwani ","email":"Owner@Example.com","password":"long-enough",
                 "businessName":"Cinnamon Salon","timeZone":"Asia/Colombo"}""");

        assertThat(result).hasStatus(HttpStatus.CREATED);
        assertThat(result).bodyJson().extractingPath("$.token").asString().isNotBlank();
        assertThat(result).bodyJson().extractingPath("$.user.name").isEqualTo("Ruwani");
        assertThat(result).bodyJson().extractingPath("$.user.email").isEqualTo("owner@example.com");
        assertThat(result).bodyJson().extractingPath("$.user.role").isEqualTo("owner");
        assertThat(result).bodyJson().extractingPath("$.user.staffId").isNull();

        var business = jdbc.sql("select slug, currency, slot_step_min from businesses").query().singleRow();
        assertThat(business)
                .containsEntry("slug", "cinnamon-salon")
                .containsEntry("currency", "LKR")
                .containsEntry("slot_step_min", 30);
    }

    @Test
    void secondBusinessWithTheSameNameGetsItsOwnSlug() {
        signup(owner("a@example.com", "Cinnamon Salon"));
        signup(owner("b@example.com", "Cinnamon Salon!"));

        assertThat(jdbc.sql("select slug from businesses order by slug").query(String.class).list())
                .containsExactly("cinnamon-salon", "cinnamon-salon-2");
    }

    @Test
    void customerSignupHasNoBusiness() {
        var result = signup("""
                {"role":"customer","name":"Sanduni","email":"sanduni@example.com","password":"long-enough"}""");

        assertThat(result).hasStatus(HttpStatus.CREATED);
        assertThat(result).bodyJson().extractingPath("$.user.businessId").isNull();
        assertThat(result).bodyJson().extractingPath("$.user.role").isEqualTo("customer");
    }

    @Test
    void rejectsATakenEmailWhateverItsCase() {
        signup(owner("owner@example.com", "First"));

        var result = signup(owner("OWNER@example.com", "Second"));

        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("email-taken");
    }

    @Test
    void explainsWhatIsWrongWithTheForm() {
        var shortPassword = signup("""
                {"role":"customer","name":"Sanduni","email":"sanduni@example.com","password":"short"}""");
        var badZone = signup("""
                {"role":"owner","name":"A","email":"a@example.com","password":"long-enough",
                 "businessName":"A","timeZone":"Mars/Olympus"}""");
        var noBusiness = signup("""
                {"role":"owner","name":"A","email":"a@example.com","password":"long-enough",
                 "businessName":"  ","timeZone":"Asia/Colombo"}""");

        assertThat(shortPassword).bodyJson().extractingPath("$.detail").isEqualTo("Use at least 8 characters");
        assertThat(badZone).bodyJson().extractingPath("$.detail").isEqualTo("Choose a time zone");
        assertThat(noBusiness).bodyJson().extractingPath("$.detail").isEqualTo("Enter your business name");
    }

    @Test
    void logsInWithTheRightPasswordOnly() {
        signup(owner("owner@example.com", "Salon"));

        var good = login("Owner@Example.com", "long-enough");
        var wrong = login("owner@example.com", "not-the-password");
        var unknown = login("nobody@example.com", "long-enough");

        assertThat(good).hasStatus(HttpStatus.OK);
        assertThat(good).bodyJson().extractingPath("$.user.role").isEqualTo("owner");
        for (var failed : new MvcTestResult[] {wrong, unknown}) {
            assertThat(failed).hasStatus(HttpStatus.UNAUTHORIZED);
            assertThat(failed).bodyJson().extractingPath("$.type").isEqualTo("invalid-credentials");
        }
    }

    @Test
    void privateRoutesNeedAValidToken() {
        var missing = mvc.get().uri("/api/v1/business").exchange();
        var forged = mvc.get().uri("/api/v1/business").header("Authorization", "Bearer not.a.jwt").exchange();

        for (var result : new MvcTestResult[] {missing, forged}) {
            assertThat(result).hasStatus(HttpStatus.UNAUTHORIZED);
            assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("unauthenticated");
        }
    }

    @Test
    void neverReturnsThePasswordHash() {
        var result = signup(owner("owner@example.com", "Salon"));

        assertThat(result).bodyJson().doesNotHavePath("$.user.passwordHash");
        assertThat(jdbc.sql("select password_hash from users").query(String.class).single())
                .startsWith("$2")
                .doesNotContain("long-enough");
    }

    private static String owner(String email, String businessName) {
        return """
                {"role":"owner","name":"Owner","email":"%s","password":"long-enough",
                 "businessName":"%s","timeZone":"Asia/Colombo"}""".formatted(email, businessName);
    }

    private MvcTestResult signup(String body) {
        return mvc.post().uri("/api/v1/auth/signup").contentType(MediaType.APPLICATION_JSON).content(body).exchange();
    }

    private MvcTestResult login(String email, String password) {
        return mvc.post()
                .uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password))
                .exchange();
    }
}
