package dev.slotwise.shared;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import dev.slotwise.auth.SecurityConfig;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@WebMvcTest(ApiExceptionHandlerTest.FailingController.class)
@Import({ApiExceptionHandlerTest.FailingController.class, SecurityConfig.class})
class ApiExceptionHandlerTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void answersAProblemWithTheFrontendCode() {
        var result = mvc.get().uri("/test/taken").exchange();

        assertThat(result).hasStatus(HttpStatus.CONFLICT).hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("slot-taken");
        assertThat(result).bodyJson().extractingPath("$.detail").isEqualTo("Pick another time.");
    }

    @Test
    void reportsTheFirstInvalidFieldAsValidation() {
        var result = mvc.post()
                .uri("/test/form")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\" \"}")
                .exchange();

        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("validation");
        assertThat(result).bodyJson().extractingPath("$.detail").isEqualTo("Enter a name");
    }

    @Test
    void treatsUnreadableJsonAsValidation() {
        var result = mvc.post()
                .uri("/test/form")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{oops")
                .exchange();

        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("validation");
    }

    @Test
    void hidesUnexpectedErrors() {
        var result = mvc.get().uri("/test/boom").exchange();

        assertThat(result).hasStatus(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("unknown");
        assertThat(result).bodyJson().extractingPath("$.detail").asString().doesNotContain("secret");
    }

    record Form(@NotBlank(message = "Enter a name") String name) {}

    @RestController
    static class FailingController {

        @GetMapping("/test/taken")
        void taken() {
            throw new ProblemException("slot-taken", HttpStatus.CONFLICT, "Slot taken", "Pick another time.");
        }

        @PostMapping("/test/form")
        void form(@Valid @RequestBody Form form) {}

        @GetMapping("/test/boom")
        void boom() {
            throw new IllegalStateException("secret internals");
        }
    }
}
