package dev.slotwise.shared;

import org.springframework.http.HttpStatus;

/**
 * Ends a request with an RFC 9457 problem body. The code becomes the problem's {@code type},
 * which is the value the frontend switches on (see problemCodes in the frontend contract).
 */
public class ProblemException extends RuntimeException {

    private final String code;
    private final HttpStatus status;
    private final String title;

    public ProblemException(String code, HttpStatus status, String title, String detail) {
        super(detail);
        this.code = code;
        this.status = status;
        this.title = title;
    }

    /** The same answer for "missing" and "not yours", so ids from other tenants can't be probed. */
    public static ProblemException notFound(String what) {
        return new ProblemException(
                "not-found", HttpStatus.NOT_FOUND, "Not found", "We couldn’t find that " + what + ".");
    }

    public static ProblemException invalid(String detail) {
        return new ProblemException("validation", HttpStatus.BAD_REQUEST, "Invalid request", detail);
    }

    public static ProblemException unauthenticated() {
        return new ProblemException(
                "unauthenticated", HttpStatus.UNAUTHORIZED, "Signed out", "Log in again to continue.");
    }

    public static ProblemException forbidden() {
        return new ProblemException(
                "forbidden", HttpStatus.FORBIDDEN, "Not allowed", "Your account can’t do this.");
    }

    public String code() {
        return code;
    }

    public HttpStatus status() {
        return status;
    }

    public String title() {
        return title;
    }
}
