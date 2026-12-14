package dev.slotwise.booking;

import static org.assertj.core.api.Assertions.assertThat;

import dev.slotwise.support.Accounts;
import dev.slotwise.support.Accounts.Account;
import dev.slotwise.support.Api;
import dev.slotwise.support.IntegrationTest;
import dev.slotwise.support.Json;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@IntegrationTest
class BookingApiTest {

    static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    Account owner;
    String slug;
    String haircut;
    String nimal;
    /** A Monday at least a week away, inside everyone's default 09:00 to 17:00 hours. */
    LocalDate monday = LocalDate.now(COLOMBO).plusDays(7).with(TemporalAdjusters.next(DayOfWeek.MONDAY));

    @BeforeEach
    void setUpSalon() {
        owner = Accounts.owner(mvc, "owner@example.com", "Cinnamon Salon");
        slug = owner.slug();
        haircut = Json.read(send(owner, "POST", "/api/v1/business/services", """
                {"name":"Haircut","description":"","durationMin":60,"price":3500,"staffIds":[]}"""), "$.id");
        nimal = staff("Nimal", haircut);
    }

    @Test
    void publicPageOnlyOffersServicesSomeoneDoes() {
        send(owner, "POST", "/api/v1/business/services", """
                {"name":"Nobody does this","description":"","durationMin":30,"price":0,"staffIds":[]}""");

        var page = send(null, "GET", "/api/v1/public/businesses/" + slug, null);

        assertThat(page).hasStatus(HttpStatus.OK);
        assertThat(page).bodyJson().extractingPath("$.services[*].name").asArray().containsExactly("Haircut");
        assertThat(page).bodyJson().extractingPath("$.staff[0].name").isEqualTo("Nimal");
        assertThat(send(null, "GET", "/api/v1/public/businesses/nope", null)).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void listsEveryStartTimeInsideWorkingHours() {
        var result = availability(null, 1);

        assertThat(result).hasStatus(HttpStatus.OK);
        List<String> starts = Json.read(result, "$.days[0].slots[*].startsAt");
        // 09:00 to 16:00 every 30 minutes for a 60 minute service.
        assertThat(starts).hasSize(15).first().isEqualTo(at("09:00").toString());
        assertThat(result).bodyJson().extractingPath("$.days[0].date").isEqualTo(monday.toString());
    }

    @Test
    void bookingTakesTheSlotAwayFromEveryoneElse() {
        var booked = book(nimal, "10:00");

        assertThat(booked).hasStatus(HttpStatus.CREATED);
        assertThat(booked).bodyJson().extractingPath("$.manageToken").asString().hasSizeGreaterThan(30);
        assertThat(booked).bodyJson().extractingPath("$.booking.status").isEqualTo("confirmed");
        assertThat(booked).bodyJson().extractingPath("$.booking.staffName").isEqualTo("Nimal");
        assertThat(booked).bodyJson().extractingPath("$.booking.serviceName").isEqualTo("Haircut");

        var again = book(nimal, "10:30");
        assertThat(again).hasStatus(HttpStatus.CONFLICT);
        assertThat(again).bodyJson().extractingPath("$.type").isEqualTo("slot-taken");
        List<String> starts = Json.read(availability(null, 1), "$.days[0].slots[*].startsAt");
        assertThat(starts).doesNotContain(at("09:30").toString(), at("10:00").toString(), at("10:30").toString());
    }

    @Test
    void refusesATimeOutsideWorkingHours() {
        var result = book(nimal, "20:00");

        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("slot-unavailable");
    }

    @Test
    void anyoneGoesToThePersonWithFewerBookingsThatDay() {
        String amaya = staff("Amaya", haircut);
        book(nimal, "09:00");

        var result = book(null, "11:00");

        assertThat(result).bodyJson().extractingPath("$.booking.staffId").isEqualTo(amaya);
    }

    @Test
    void onlyOneOfManySimultaneousRequestsGetsTheSlot() throws Exception {
        int attempts = 8;
        var ready = new java.util.concurrent.CountDownLatch(attempts);
        try (var pool = java.util.concurrent.Executors.newFixedThreadPool(attempts)) {
            var results = new java.util.ArrayList<java.util.concurrent.Future<MvcTestResult>>();
            for (int i = 0; i < attempts; i++) {
                results.add(pool.submit(() -> {
                    ready.countDown();
                    ready.await();
                    return book(nimal, "14:00");
                }));
            }
            int created = 0;
            for (var future : results) {
                var result = future.get();
                if (result.getResponse().getStatus() == 201) {
                    created++;
                } else {
                    assertThat(result).hasStatus(HttpStatus.CONFLICT);
                    assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("slot-taken");
                }
            }
            assertThat(created).isEqualTo(1);
        }
        assertThat(jdbc.sql("select count(*) from bookings").query(Long.class).single()).isOne();
    }

    @Test
    void theDatabaseRefusesOverlapsEvenWithoutTheApp() {
        book(nimal, "10:00");

        var copy = org.assertj.core.api.Assertions.catchThrowable(() -> jdbc.sql("""
                        insert into bookings (business_id, staff_id, staff_name, service_id, service_name,
                            duration_min, price, starts_at, ends_at, customer_name, customer_email, manage_token_hash)
                        select business_id, staff_id, staff_name, service_id, service_name, duration_min, price,
                            starts_at + interval '30 minutes', ends_at + interval '30 minutes',
                            'Sneaky', 'sneaky@example.com', manage_token_hash
                        from bookings""").update());

        assertThat(copy).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class)
                .hasMessageContaining("bookings_no_overlap");
    }

    @Test
    void theManageLinkLetsAGuestViewAndCancel() {
        var booked = book(nimal, "10:00");
        String id = Json.read(booked, "$.booking.id");
        String token = Json.read(booked, "$.manageToken");

        var detail = manage("GET", id, token, null);
        assertThat(detail).hasStatus(HttpStatus.OK);
        assertThat(detail).bodyJson().extractingPath("$.canChange").isEqualTo(true);
        assertThat(detail).bodyJson().extractingPath("$.business.slug").isEqualTo(slug);
        assertThat(manage("GET", id, "wrong-token", null)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(manage("GET", id, null, null)).hasStatus(HttpStatus.NOT_FOUND);

        var cancelled = manage("POST", id + "/cancel", token, null);
        assertThat(cancelled).bodyJson().extractingPath("$.status").isEqualTo("cancelled");
        assertThat(book(nimal, "10:00")).hasStatus(HttpStatus.CREATED);
    }

    @Test
    void rescheduleMovesTheBookingToAnotherFreeTime() {
        var booked = book(nimal, "10:00");
        String id = Json.read(booked, "$.booking.id");
        String token = Json.read(booked, "$.manageToken");
        // Its own time stays on offer while it is being moved.
        List<String> starts = Json.read(
                manage("GET", id + "/availability?from=" + monday + "&days=1", token, null),
                "$.days[0].slots[*].startsAt");
        assertThat(starts).contains(at("10:00").toString());

        var moved = manage("POST", id + "/reschedule", token, """
                {"startsAt":"%s","staffId":null}""".formatted(at("10:30")));

        assertThat(moved).hasStatus(HttpStatus.OK);
        assertThat(moved).bodyJson().extractingPath("$.startsAt").isEqualTo(at("10:30").toString());
        assertThat(moved).bodyJson().extractingPath("$.endsAt").isEqualTo(at("11:30").toString());
    }

    @Test
    void customersSeeTheirBookingsInTheirAccount() {
        Account customer = Accounts.customer(mvc, "sanduni@example.com");
        String id = Json.read(book(customer, nimal, "10:00"), "$.booking.id");

        var mine = send(customer, "GET", "/api/v1/me/bookings", null);

        assertThat(mine).bodyJson().extractingPath("$[0].booking.id").isEqualTo(id);
        assertThat(send(customer, "GET", "/api/v1/bookings/" + id, null)).hasStatus(HttpStatus.OK);
        assertThat(send(Accounts.customer(mvc, "other@example.com"), "GET", "/api/v1/bookings/" + id, null))
                .hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void customersCannotChangeABookingInsideTheNoticePeriod() {
        var booked = book(nimal, "10:00");
        String id = Json.read(booked, "$.booking.id");
        startIn(id, "1 hour");

        var result = manage("POST", id + "/cancel", Json.read(booked, "$.manageToken"), null);

        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("too-late");
        // The business can still change it.
        assertThat(send(owner, "POST", "/api/v1/bookings/" + id + "/cancel", null)).hasStatus(HttpStatus.OK);
    }

    @Test
    void ownersSeeTheCalendarAndRecordAttendanceAfterTheStart() {
        String id = Json.read(book(nimal, "10:00"), "$.booking.id");

        var calendar = send(owner, "GET", "/api/v1/business/bookings?from=" + monday + "&days=1", null);
        assertThat(calendar).bodyJson().extractingPath("$[0].id").isEqualTo(id);
        assertThat(calendar).bodyJson().extractingPath("$[0].customer.name").isEqualTo("Kavya");

        var early = send(owner, "PUT", "/api/v1/business/bookings/" + id + "/attendance", "{\"status\":\"completed\"}");
        assertThat(early).hasStatus(HttpStatus.CONFLICT);

        startIn(id, "-1 hour");
        var done = send(owner, "PUT", "/api/v1/business/bookings/" + id + "/attendance", "{\"status\":\"no_show\"}");
        assertThat(done).bodyJson().extractingPath("$.status").isEqualTo("no_show");
    }

    @Test
    void anotherBusinessCannotSeeTheBooking() {
        String id = Json.read(book(nimal, "10:00"), "$.booking.id");
        Account rival = Accounts.owner(mvc, "rival@example.com", "Rival");

        assertThat(send(rival, "GET", "/api/v1/bookings/" + id, null)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(send(rival, "PUT", "/api/v1/business/bookings/" + id + "/attendance", "{\"status\":\"completed\"}"))
                .hasStatus(HttpStatus.NOT_FOUND);
        assertThat(send(rival, "GET", "/api/v1/business/bookings?from=" + monday, null))
                .bodyJson()
                .extractingPath("$")
                .asArray()
                .isEmpty();
    }

    @Test
    void timeOffRemovesThoseDaysFromAvailability() {
        send(owner, "POST", "/api/v1/business/staff/" + nimal + "/time-off", """
                {"from":"%s","to":"%s","reason":"Holiday"}""".formatted(monday, monday));

        assertThat(availability(null, 1)).bodyJson().extractingPath("$.days[0].slots").asArray().isEmpty();
    }

    @Test
    void staffWithUpcomingBookingsStayUntilThoseAreMoved() {
        String id = Json.read(book(nimal, "10:00"), "$.booking.id");

        var removal = send(owner, "DELETE", "/api/v1/business/staff/" + nimal, null);
        var holiday = send(owner, "POST", "/api/v1/business/staff/" + nimal + "/time-off", """
                {"from":"%s","to":"%s","reason":""}""".formatted(monday, monday));

        assertThat(removal).hasStatus(HttpStatus.CONFLICT);
        assertThat(removal).bodyJson().extractingPath("$.type").isEqualTo("has-bookings");
        assertThat(removal).bodyJson().extractingPath("$.detail")
                .isEqualTo("Nimal still has 1 booking coming up. Move or cancel those first.");
        assertThat(holiday).bodyJson().extractingPath("$.detail")
                .isEqualTo("Nimal has 1 booking in this period. Move or cancel those first.");

        send(owner, "POST", "/api/v1/bookings/" + id + "/cancel", null);
        assertThat(send(owner, "DELETE", "/api/v1/business/staff/" + nimal, null)).hasStatus(HttpStatus.NO_CONTENT);
    }

    @Test
    void validatesCustomerDetails() {
        var result = send(null, "POST", "/api/v1/public/businesses/" + slug + "/bookings", """
                {"serviceId":"%s","staffId":null,"startsAt":"%s",
                 "customer":{"name":"Kavya","email":"kavya@example.com","phone":"call me"}}"""
                .formatted(haircut, at("10:00")));

        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(result).bodyJson().extractingPath("$.detail").isEqualTo("Enter a phone number, digits only");
    }

    private Instant at(String time) {
        return monday.atTime(LocalTime.parse(time)).atZone(COLOMBO).toInstant();
    }

    private String staff(String name, String serviceId) {
        return Json.read(send(owner, "POST", "/api/v1/business/staff", """
                {"name":"%s","title":"","serviceIds":["%s"]}""".formatted(name, serviceId)), "$.id");
    }

    private MvcTestResult availability(String staffId, int days) {
        return send(null, "GET", "/api/v1/public/businesses/%s/availability?serviceId=%s&from=%s&days=%d%s"
                .formatted(slug, haircut, monday, days, staffId == null ? "" : "&staffId=" + staffId), null);
    }

    private MvcTestResult book(String staffId, String time) {
        return book(null, staffId, time);
    }

    private MvcTestResult book(Account account, String staffId, String time) {
        return send(account, "POST", "/api/v1/public/businesses/" + slug + "/bookings", """
                {"serviceId":"%s","staffId":%s,"startsAt":"%s",
                 "customer":{"name":"Kavya","email":"kavya@example.com","phone":"077 555 0199"}}"""
                .formatted(haircut, staffId == null ? "null" : "\"" + staffId + "\"", at(time)));
    }

    private MvcTestResult manage(String method, String path, String token, String body) {
        var request = mvc.method(org.springframework.http.HttpMethod.valueOf(method)).uri("/api/v1/bookings/" + path);
        if (token != null) {
            request = request.header("X-Manage-Token", token);
        }
        if (body != null) {
            request = request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return request.exchange();
    }

    private void startIn(String bookingId, String offset) {
        jdbc.sql("""
                        update bookings set starts_at = now() + cast(? as interval),
                            ends_at = now() + cast(? as interval) + interval '1 hour'
                        where id = ?""")
                .params(offset, offset, UUID.fromString(bookingId))
                .update();
    }

    private MvcTestResult send(Account account, String method, String uri, String body) {
        return Api.send(mvc, account, method, uri, body);
    }
}
