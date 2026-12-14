package dev.slotwise.shared;

import java.net.URI;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/** Turns every failure into the problem shape the frontend client parses. */
@RestControllerAdvice
class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);
    private static final String CHECK_FORM = "Check the form and try again.";

    static ProblemDetail problem(String code, HttpStatus status, String title, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create(code));
        problem.setTitle(title);
        return problem;
    }

    @ExceptionHandler
    ProblemDetail handle(ProblemException error) {
        return problem(error.code(), error.status(), error.title(), error.getMessage());
    }

    @ExceptionHandler
    ProblemDetail handle(MethodArgumentNotValidException error) {
        FieldError field = error.getBindingResult().getFieldError();
        return invalid(field != null ? field.getDefaultMessage() : CHECK_FORM);
    }

    @ExceptionHandler
    ProblemDetail handle(HandlerMethodValidationException error) {
        return invalid(error.getAllErrors().stream()
                .findFirst()
                .map(result -> result.getDefaultMessage())
                .orElse(CHECK_FORM));
    }

    @ExceptionHandler({
        HttpMessageNotReadableException.class,
        MethodArgumentTypeMismatchException.class,
        MissingServletRequestParameterException.class,
        MissingRequestHeaderException.class
    })
    ProblemDetail handleUnreadable(Exception error) {
        return invalid(CHECK_FORM);
    }

    @ExceptionHandler
    ProblemDetail handle(NoResourceFoundException error) {
        return problem("not-found", HttpStatus.NOT_FOUND, "Not found", "We couldn’t find that page.");
    }

    @ExceptionHandler
    ProblemDetail handle(HttpRequestMethodNotSupportedException error) {
        return problem(
                "unknown", HttpStatus.METHOD_NOT_ALLOWED, "Method not allowed", "This action isn’t supported.");
    }

    @ExceptionHandler
    ProblemDetail handleUnexpected(Exception error) {
        log.error("Unexpected error", error);
        return problem(
                "unknown",
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Server error",
                "Something went wrong on our side. Try again shortly.");
    }

    private static ProblemDetail invalid(String detail) {
        return problem("validation", HttpStatus.BAD_REQUEST, "Invalid request", detail);
    }
}
