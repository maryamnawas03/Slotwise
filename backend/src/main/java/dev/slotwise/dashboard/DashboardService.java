package dev.slotwise.dashboard;

import dev.slotwise.auth.Role;
import dev.slotwise.business.Business;
import dev.slotwise.business.Members;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The owner dashboard, aggregated in SQL. Dates and hours are on the business's wall clock, so
 * "Monday 9am" means the same thing in Colombo and in London.
 */
@Service
class DashboardService {

    static final int TREND_WEEKS = 8;

    record Day(LocalDate date, long bookings, long lastWeek) {}

    record BusyHour(int weekday, int hour, double averageBookings) {}

    record NoShowWeek(LocalDate weekStart, long finished, long missed) {}

    record Dashboard(List<Day> week, BigDecimal expectedRevenue, List<BusyHour> busiestHours, List<NoShowWeek> noShows) {}

    private final Members members;
    private final JdbcClient jdbc;
    private final Clock clock;

    DashboardService(Members members, JdbcClient jdbc, Clock clock) {
        this.members = members;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    Dashboard build() {
        Business business = members.require(Role.OWNER).business();
        ZoneId zone = business.zone();
        LocalDate thisWeek = LocalDate.now(clock.withZone(zone)).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate historyStart = thisWeek.minusWeeks(TREND_WEEKS);
        return new Dashboard(
                week(business, thisWeek),
                expectedRevenue(business, thisWeek),
                busiestHours(business, historyStart, thisWeek),
                noShows(business, historyStart, thisWeek));
    }

    /** Bookings per day this week, next to the same weekday last week. */
    private List<Day> week(Business business, LocalDate thisWeek) {
        Map<LocalDate, Long> perDay = jdbc.sql("""
                        select (starts_at at time zone :zone)::date as day, count(*) as total
                        from bookings
                        where business_id = :business and status <> 'cancelled'
                          and starts_at >= :from and starts_at < :to
                        group by day""")
                .param("zone", business.getTimeZone())
                .param("business", business.getId())
                .param("from", start(thisWeek.minusWeeks(1), business))
                .param("to", start(thisWeek.plusWeeks(1), business))
                .query((row, index) -> Map.entry(row.getObject("day", LocalDate.class), row.getLong("total")))
                .list()
                .stream()
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
        List<Day> days = new ArrayList<>();
        for (int offset = 0; offset < 7; offset++) {
            LocalDate date = thisWeek.plusDays(offset);
            days.add(new Day(date, perDay.getOrDefault(date, 0L), perDay.getOrDefault(date.minusWeeks(1), 0L)));
        }
        return days;
    }

    /** What this week's bookings are worth, leaving out cancellations and no-shows. */
    private BigDecimal expectedRevenue(Business business, LocalDate thisWeek) {
        return jdbc.sql("""
                        select coalesce(sum(price), 0) from bookings
                        where business_id = :business and status not in ('cancelled', 'no_show')
                          and starts_at >= :from and starts_at < :to""")
                .param("business", business.getId())
                .param("from", start(thisWeek, business))
                .param("to", start(thisWeek.plusWeeks(1), business))
                .query(BigDecimal.class)
                .single();
    }

    /** Average bookings per weekday and hour over the last eight full weeks. */
    private List<BusyHour> busiestHours(Business business, LocalDate historyStart, LocalDate thisWeek) {
        return jdbc.sql("""
                        select extract(isodow from local_start)::int as weekday,
                               extract(hour from local_start)::int as hour,
                               count(*) as total
                        from (select starts_at at time zone :zone as local_start
                              from bookings
                              where business_id = :business and status <> 'cancelled'
                                and starts_at >= :from and starts_at < :to) history
                        group by weekday, hour
                        order by weekday, hour""")
                .param("zone", business.getTimeZone())
                .param("business", business.getId())
                .param("from", start(historyStart, business))
                .param("to", start(thisWeek, business))
                .query((row, index) -> new BusyHour(
                        row.getInt("weekday"), row.getInt("hour"), row.getLong("total") / (double) TREND_WEEKS))
                .list();
    }

    /** Finished and missed appointments for each of the last eight full weeks. */
    private List<NoShowWeek> noShows(Business business, LocalDate historyStart, LocalDate thisWeek) {
        Map<LocalDate, NoShowWeek> perWeek = jdbc.sql("""
                        select date_trunc('week', starts_at at time zone :zone)::date as week_start,
                               count(*) filter (where status = 'no_show') as missed,
                               count(*) filter (where status in ('no_show', 'completed')) as finished
                        from bookings
                        where business_id = :business and starts_at >= :from and starts_at < :to
                        group by week_start""")
                .param("zone", business.getTimeZone())
                .param("business", business.getId())
                .param("from", start(historyStart, business))
                .param("to", start(thisWeek, business))
                .query((row, index) -> new NoShowWeek(
                        row.getObject("week_start", LocalDate.class), row.getLong("finished"), row.getLong("missed")))
                .list()
                .stream()
                .collect(Collectors.toMap(NoShowWeek::weekStart, week -> week));
        List<NoShowWeek> weeks = new ArrayList<>();
        for (int index = 0; index < TREND_WEEKS; index++) {
            LocalDate weekStart = historyStart.plusWeeks(index);
            weeks.add(perWeek.getOrDefault(weekStart, new NoShowWeek(weekStart, 0, 0)));
        }
        return weeks;
    }

    private static OffsetDateTime start(LocalDate date, Business business) {
        return date.atStartOfDay(business.zone()).toOffsetDateTime();
    }
}
