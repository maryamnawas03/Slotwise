package dev.slotwise.support;

import dev.slotwise.support.Accounts.Account;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** Sends a JSON request as someone, or as a guest when the account is null. */
public final class Api {

    private Api() {}

    public static MvcTestResult send(MockMvcTester mvc, Account account, String method, String uri, String body) {
        var request = mvc.method(HttpMethod.valueOf(method)).uri(uri);
        if (account != null) {
            request = request.header("Authorization", account.bearer());
        }
        if (body != null) {
            request = request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return request.exchange();
    }
}
