package dev.slotwise.business;

import static org.assertj.core.api.Assertions.assertThat;

import dev.slotwise.support.Accounts;
import dev.slotwise.support.Accounts.Account;
import dev.slotwise.support.Api;
import dev.slotwise.support.IntegrationTest;
import dev.slotwise.support.Json;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@IntegrationTest
class SetupApiTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    Account owner;

    @BeforeEach
    void signUp() {
        owner = Accounts.owner(mvc, "owner@example.com", "Cinnamon Salon");
    }

    @Test
    void ownerReadsAndUpdatesTheBusiness() {
        var updated = send(owner, "PUT", "/api/v1/business", """
                {"name":"Cinnamon Studio","tagline":"Cuts and colour","address":"24 Ward Place",
                 "phone":"011 555 0142","timeZone":"Europe/London","currency":"gbp","cancellationNoticeHours":12}""");

        assertThat(updated).hasStatus(HttpStatus.OK);
        assertThat(updated).bodyJson().extractingPath("$.name").isEqualTo("Cinnamon Studio");
        assertThat(updated).bodyJson().extractingPath("$.currency").isEqualTo("GBP");
        assertThat(updated).bodyJson().extractingPath("$.slug").isEqualTo("cinnamon-salon");
        assertThat(send(owner, "GET", "/api/v1/business", null))
                .bodyJson()
                .extractingPath("$.cancellationNoticeHours")
                .isEqualTo(12);
    }

    @Test
    void customersCannotReachBusinessRoutes() {
        Account customer = Accounts.customer(mvc, "customer@example.com");

        var result = send(customer, "GET", "/api/v1/business/services", null);

        assertThat(result).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("forbidden");
    }

    @Test
    void createsServicesAndAssignsThemToStaff() {
        String service = createService("Haircut", 45, "3500");
        String nimal = createStaff("Nimal", service);
        String other = createService("Beard trim", 30, "1800.50");

        var assigned = send(owner, "PUT", "/api/v1/business/services/" + other, """
                {"name":"Beard trim","description":"Hot towel","durationMin":30,"price":1800.5,"staffIds":["%s"]}"""
                .formatted(nimal));

        assertThat(assigned).hasStatus(HttpStatus.OK);
        assertThat(assigned).bodyJson().extractingPath("$.description").isEqualTo("Hot towel");
        List<String> serviceIds = Json.read(send(owner, "GET", "/api/v1/business/staff", null), "$[0].serviceIds");
        assertThat(serviceIds).containsExactlyInAnyOrder(service, other);
        assertThat(send(owner, "GET", "/api/v1/business/services", null))
                .bodyJson()
                .extractingPath("$[*].name")
                .asArray()
                .containsExactly("Haircut", "Beard trim");
    }

    @Test
    void deletingAServiceTakesItOffEveryone() {
        String service = createService("Haircut", 45, "3500");
        String keep = createService("Beard trim", 30, "1800");
        createStaff("Nimal", service, keep);

        assertThat(send(owner, "DELETE", "/api/v1/business/services/" + service, null))
                .hasStatus(HttpStatus.NO_CONTENT);

        List<String> serviceIds = Json.read(send(owner, "GET", "/api/v1/business/staff", null), "$[0].serviceIds");
        assertThat(serviceIds).containsExactly(keep);
    }

    @Test
    void rejectsAnInvalidService() {
        var result = send(owner, "POST", "/api/v1/business/services", """
                {"name":"Marathon","description":"","durationMin":481,"price":10,"staffIds":[]}""");

        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(result).bodyJson().extractingPath("$.detail").isEqualTo("Use 480 minutes or less");
    }

    @Test
    void newStaffWorkOfficeHoursOnWeekdays() {
        String service = createService("Haircut", 45, "3500");

        var created = send(owner, "POST", "/api/v1/business/staff", """
                {"name":"Nimal Perera","title":"Senior stylist","serviceIds":["%s"]}""".formatted(service));

        assertThat(created).hasStatus(HttpStatus.CREATED);
        assertThat(created).bodyJson().extractingPath("$.weeklyHours.length()").isEqualTo(7);
        assertThat(created).bodyJson().extractingPath("$.weeklyHours[0].windows[0].start").isEqualTo("09:00");
        assertThat(created).bodyJson().extractingPath("$.weeklyHours[0].windows[0].end").isEqualTo("17:00");
        assertThat(created).bodyJson().extractingPath("$.weeklyHours[6].windows").asArray().isEmpty();
    }

    @Test
    void savesASplitShiftAndRejectsOverlaps() {
        String nimal = createStaff("Nimal", createService("Haircut", 45, "3500"));
        String split = week("""
                [{"start":"09:00","end":"13:00"},{"start":"14:00","end":"18:00"}]""");
        String overlapping = week("""
                [{"start":"09:00","end":"13:00"},{"start":"12:00","end":"18:00"}]""");

        var saved = send(owner, "PUT", "/api/v1/business/staff/" + nimal + "/hours", split);
        var rejected = send(owner, "PUT", "/api/v1/business/staff/" + nimal + "/hours", overlapping);

        assertThat(saved).hasStatus(HttpStatus.OK);
        assertThat(saved).bodyJson().extractingPath("$.weeklyHours[1].windows[1].start").isEqualTo("14:00");
        assertThat(rejected).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(rejected).bodyJson().extractingPath("$.detail").isEqualTo("Overlaps the shift before it");
    }

    @Test
    void timeOffCoversWholeDaysInTheBusinessTimeZone() {
        String nimal = createStaff("Nimal", createService("Haircut", 45, "3500"));

        var created = send(owner, "POST", "/api/v1/business/staff/" + nimal + "/time-off", """
                {"from":"2026-12-24","to":"2026-12-26","reason":"Holiday"}""");

        assertThat(created).hasStatus(HttpStatus.CREATED);
        // Midnight in Colombo (UTC+05:30).
        assertThat(created).bodyJson().extractingPath("$.startsAt").isEqualTo("2026-12-23T18:30:00Z");
        assertThat(created).bodyJson().extractingPath("$.endsAt").isEqualTo("2026-12-26T18:30:00Z");
        String id = Json.read(created, "$.id");
        assertThat(send(owner, "GET", "/api/v1/business/time-off", null))
                .bodyJson()
                .extractingPath("$[0].reason")
                .isEqualTo("Holiday");
        assertThat(send(owner, "DELETE", "/api/v1/business/time-off/" + id, null)).hasStatus(HttpStatus.NO_CONTENT);
    }

    @Test
    void rejectsTimeOffThatEndsBeforeItStarts() {
        String nimal = createStaff("Nimal", createService("Haircut", 45, "3500"));

        var result = send(owner, "POST", "/api/v1/business/staff/" + nimal + "/time-off", """
                {"from":"2026-12-26","to":"2026-12-24","reason":""}""");

        assertThat(result).bodyJson().extractingPath("$.detail").isEqualTo("The last day can’t be before the first");
    }

    @Test
    void staffManageOnlyTheirOwnHours() {
        String service = createService("Haircut", 45, "3500");
        String nimal = createStaff("Nimal", service);
        String amaya = createStaff("Amaya", service);
        Account staff = staffLogin("nimal@example.com", nimal);
        String hours = week("[]");

        assertThat(send(staff, "GET", "/api/v1/business/staff", null)).hasStatus(HttpStatus.OK);
        assertThat(send(staff, "PUT", "/api/v1/business/staff/" + nimal + "/hours", hours)).hasStatus(HttpStatus.OK);
        assertThat(send(staff, "PUT", "/api/v1/business/staff/" + amaya + "/hours", hours))
                .hasStatus(HttpStatus.NOT_FOUND);
        assertThat(send(staff, "POST", "/api/v1/business/services", """
                {"name":"X","description":"","durationMin":30,"price":0,"staffIds":[]}"""))
                .hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    void oneBusinessCannotTouchAnother() {
        String service = createService("Haircut", 45, "3500");
        String nimal = createStaff("Nimal", service);
        Account rival = Accounts.owner(mvc, "rival@example.com", "Rival Salon");

        assertThat(send(rival, "PUT", "/api/v1/business/services/" + service, """
                {"name":"Stolen","description":"","durationMin":30,"price":0,"staffIds":[]}"""))
                .hasStatus(HttpStatus.NOT_FOUND);
        assertThat(send(rival, "DELETE", "/api/v1/business/staff/" + nimal, null)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(send(rival, "POST", "/api/v1/business/staff", """
                {"name":"Spy","title":"","serviceIds":["%s"]}""".formatted(service)))
                .hasStatus(HttpStatus.NOT_FOUND);
        assertThat(send(rival, "GET", "/api/v1/business/services", null))
                .bodyJson()
                .extractingPath("$")
                .asArray()
                .isEmpty();
    }

    @Test
    void removingStaffRemovesTheirTimeOff() {
        String nimal = createStaff("Nimal", createService("Haircut", 45, "3500"));
        send(owner, "POST", "/api/v1/business/staff/" + nimal + "/time-off", """
                {"from":"2026-12-24","to":"2026-12-24","reason":""}""");

        assertThat(send(owner, "DELETE", "/api/v1/business/staff/" + nimal, null)).hasStatus(HttpStatus.NO_CONTENT);

        assertThat(jdbc.sql("select count(*) from time_off").query(Long.class).single()).isZero();
    }

    private String createService(String name, int minutes, String price) {
        var result = send(owner, "POST", "/api/v1/business/services", """
                {"name":"%s","description":"","durationMin":%d,"price":%s,"staffIds":[]}"""
                .formatted(name, minutes, price));
        assertThat(result).hasStatus(HttpStatus.CREATED);
        return Json.read(result, "$.id");
    }

    private String createStaff(String name, String... serviceIds) {
        var result = send(owner, "POST", "/api/v1/business/staff", """
                {"name":"%s","title":"","serviceIds":["%s"]}""".formatted(name, String.join("\",\"", serviceIds)));
        assertThat(result).hasStatus(HttpStatus.CREATED);
        return Json.read(result, "$.id");
    }

    /** There is no invite flow yet, so a staff login is inserted directly. */
    private Account staffLogin(String email, String staffId) {
        jdbc.sql("""
                        insert into users (email, name, password_hash, role, business_id, staff_id)
                        select ?, 'Staff', password_hash, 'staff', business_id, ? from users where id = ?""")
                .params(email, UUID.fromString(staffId), UUID.fromString(owner.userId()))
                .update();
        return Accounts.login(mvc, email);
    }

    private static String week(String tuesday) {
        StringBuilder days = new StringBuilder("[");
        for (int weekday = 1; weekday <= 7; weekday++) {
            days.append("{\"weekday\":%d,\"windows\":%s}".formatted(weekday, weekday == 2 ? tuesday : "[]"));
            days.append(weekday < 7 ? "," : "]");
        }
        return days.toString();
    }

    private MvcTestResult send(Account account, String method, String uri, String body) {
        return Api.send(mvc, account, method, uri, body);
    }
}
