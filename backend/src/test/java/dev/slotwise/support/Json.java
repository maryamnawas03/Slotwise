package dev.slotwise.support;

import com.jayway.jsonpath.JsonPath;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** Reads a value from a response body. */
public final class Json {

    private Json() {}

    public static <T> T read(MvcTestResult result, String path) {
        return JsonPath.read(Accounts.body(result), path);
    }
}
