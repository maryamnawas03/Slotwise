package dev.slotwise.demo;

import static org.assertj.core.api.Assertions.assertThat;

import dev.slotwise.auth.UserRepository;
import dev.slotwise.business.BusinessRepository;
import dev.slotwise.business.ServiceRepository;
import dev.slotwise.business.StaffRepository;
import dev.slotwise.support.Api;
import dev.slotwise.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.transaction.support.TransactionTemplate;

@IntegrationTest
class DemoDataTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    @Autowired
    TransactionTemplate transactions;

    @Autowired
    BusinessRepository businesses;

    @Autowired
    ServiceRepository services;

    @Autowired
    StaffRepository staff;

    @Autowired
    UserRepository users;

    @Autowired
    PasswordEncoder passwords;

    @Test
    void seedsTheSalonTheFrontendDemoLoginsExpectOnce() {
        DemoData demo = new DemoData(businesses, services, staff, users, passwords);

        transactions.executeWithoutResult(status -> demo.run(null));
        transactions.executeWithoutResult(status -> demo.run(null));

        assertThat(jdbc.sql("select count(*) from businesses").query(Long.class).single()).isOne();
        var page = Api.send(mvc, null, "GET", "/api/v1/public/businesses/cinnamon-salon", null);
        assertThat(page).bodyJson().extractingPath("$.services.length()").isEqualTo(4);
        assertThat(page).bodyJson().extractingPath("$.staff.length()").isEqualTo(3);
        for (String email : new String[] {"owner@slotwise.example", "nimal@slotwise.example", "sanduni@slotwise.example"}) {
            var login = Api.send(mvc, null, "POST", "/api/v1/auth/login", """
                    {"email":"%s","password":"slotwise-demo"}""".formatted(email));
            assertThat(login).hasStatus(HttpStatus.OK);
        }
    }
}
