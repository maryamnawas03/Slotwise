package dev.slotwise.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import dev.slotwise.support.Accounts;
import dev.slotwise.support.Accounts.Account;
import dev.slotwise.support.Api;
import dev.slotwise.support.IntegrationTest;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@IntegrationTest
class DashboardApiTest {

    static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    Account owner;
    LocalDate thisWeek = LocalDate.now(COLOMBO).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));

    @BeforeEach
    void signUp() {
        owner = Accounts.owner(mvc, "owner@example.com", "Cinnamon Salon");
    }

    @Test
    void summarisesTheWeekRevenueBusyHoursAndNoShows() {
        insert(thisWeek, "10:00", "confirmed", 3500);
        insert(thisWeek, "12:00", "cancelled", 9999);
        insert(thisWeek.plusDays(2), "11:00", "no_show", 1800);
        insert(thisWeek.minusWeeks(1), "10:00", "completed", 3500);
        insert(thisWeek.minusWeeks(2).plusDays(1), "18:00", "no_show", 1800);
        insert(thisWeek.minusWeeks(2).plusDays(1), "19:00", "completed", 1800);

        var result = Api.send(mvc, owner, "GET", "/api/v1/business/dashboard", null);

        assertThat(result).hasStatus(HttpStatus.OK);
        var json = assertThat(result).bodyJson();
        json.extractingPath("$.week.length()").isEqualTo(7);
        json.extractingPath("$.week[0].date").isEqualTo(thisWeek.toString());
        json.extractingPath("$.week[0].bookings").isEqualTo(1);
        json.extractingPath("$.week[0].lastWeek").isEqualTo(1);
        json.extractingPath("$.week[2].bookings").isEqualTo(1);
        json.extractingPath("$.expectedRevenue").isEqualTo(3500.0);
        json.extractingPath("$.noShows.length()").isEqualTo(8);
        json.extractingPath("$.noShows[6].weekStart").isEqualTo(thisWeek.minusWeeks(2).toString());
        json.extractingPath("$.noShows[6].missed").isEqualTo(1);
        json.extractingPath("$.noShows[6].finished").isEqualTo(2);
        // Tuesday 18:00 local, once in eight weeks.
        json.extractingPath("$.busiestHours[?(@.weekday == 2 && @.hour == 18)].averageBookings")
                .asArray()
                .containsExactly(0.125);
    }

    @Test
    void onlyOwnersSeeIt() {
        Account customer = Accounts.customer(mvc, "customer@example.com");

        assertThat(Api.send(mvc, customer, "GET", "/api/v1/business/dashboard", null)).hasStatus(HttpStatus.FORBIDDEN);
    }

    private void insert(LocalDate date, String time, String status, int price) {
        OffsetDateTime start = date.atTime(LocalTime.parse(time)).atZone(COLOMBO).toOffsetDateTime();
        jdbc.sql("""
                        insert into bookings (business_id, staff_id, staff_name, service_id, service_name, duration_min,
                            price, starts_at, ends_at, status, customer_name, customer_email, manage_token_hash)
                        values (?, ?, 'Nimal', ?, 'Haircut', 60, ?, ?, ?, ?, 'Kavya', 'kavya@example.com', ?)""")
                .params(
                        UUID.fromString(owner.businessId()),
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        price,
                        start,
                        start.plusHours(1),
                        status,
                        "0".repeat(64))
                .update();
    }
}
