package dev.slotwise.booking;

import static org.assertj.core.api.Assertions.assertThat;

import dev.slotwise.business.WorkingWindow;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** The same cases as frontend/src/domain/slots.test.ts, so both sides agree. */
class SlotCalculatorTest {

    static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");
    static final LocalDate DATE = LocalDate.parse("2026-12-15");
    static final Instant LONG_AGO = Instant.parse("2026-11-30T18:30:00Z");

    @Test
    void fillsTheWindowAndNeverRunsPastClosing() {
        assertThat(starts(query())).containsExactly("09:00", "09:30", "10:00", "10:30", "11:00");
    }

    @Test
    void returnsNothingOnADayOffOrWhenTheServiceDoesNotFit() {
        assertThat(starts(query().windows(List.of()))).isEmpty();
        assertThat(starts(query().duration(181))).isEmpty();
        assertThat(starts(query().duration(180))).containsExactly("09:00");
    }

    @Test
    void removesStartsThatOverlapABookingButAllowsBackToBack() {
        assertThat(starts(query().busy(block("10:00", "10:45")))).containsExactly("09:00", "11:00");
        assertThat(starts(query().busy(block("10:00", "11:00")))).containsExactly("09:00", "11:00");
    }

    @Test
    void handlesBlocksThatOverlapEncloseOrTouchTheWindow() {
        assertThat(starts(query().busy(block("09:00", "10:30"), block("10:00", "11:00"))))
                .containsExactly("11:00");
        assertThat(starts(query().busy(block("08:00", "13:00")))).isEmpty();
        assertThat(starts(query().busy(block("08:00", "09:00"), block("12:00", "13:00")))).hasSize(5);
    }

    @Test
    void treatsALunchBreakAsTwoWindowsInTimeOrder() {
        assertThat(starts(query().windows(window("13:00", "15:00"), window("10:00", "12:00"))))
                .containsExactly("10:00", "10:30", "11:00", "13:00", "13:30", "14:00");
    }

    @Test
    void hidesPastStarts() {
        assertThat(starts(query().now(at("09:40")))).containsExactly("10:00", "10:30", "11:00");
        assertThat(starts(query().now(at("10:00")))).contains("10:00");
    }

    @Test
    void opensAtTheSameWallClockTimeInSummerAndWinter() {
        ZoneId london = ZoneId.of("Europe/London");
        Query winter = query().zone(london).date("2026-01-15").now(Instant.EPOCH);
        Query summer = query().zone(london).date("2026-07-15").now(Instant.EPOCH);

        assertThat(starts(winter).getFirst()).isEqualTo("09:00");
        assertThat(starts(summer).getFirst()).isEqualTo("09:00");
    }

    @Test
    void keepsRealDurationsWhenClocksChangeInsideTheWindow() {
        Query night = query()
                .zone(ZoneId.of("America/New_York"))
                .windows(window("00:00", "04:00"))
                .duration(60)
                .step(60)
                .now(Instant.EPOCH);

        // Four wall-clock hours hold three real hours in spring and five in autumn.
        assertThat(starts(night.date("2026-03-08"))).containsExactly("00:00", "01:00", "03:00");
        assertThat(starts(night.date("2026-11-01"))).containsExactly("00:00", "01:00", "01:00", "02:00", "03:00");
    }

    @Test
    void rejectsANonPositiveDurationOrStepInsteadOfLooping() {
        assertThat(starts(query().duration(0))).isEmpty();
        assertThat(starts(query().step(0))).isEmpty();
    }

    @Test
    void intervalsAreHalfOpen() {
        assertThat(block("09:00", "10:00").overlaps(block("10:00", "11:00"))).isFalse();
        assertThat(block("09:00", "10:01").overlaps(block("10:00", "11:00"))).isTrue();
    }

    @Test
    void mergeJoinsEqualStartsAndKeepsWhoIsFree() {
        UUID a = UUID.randomUUID();
        UUID b = UUID.randomUUID();
        Map<UUID, List<Interval>> perStaff = new LinkedHashMap<>();
        perStaff.put(a, List.of(block("10:00", "11:00"), block("11:00", "12:00")));
        perStaff.put(b, List.of(block("09:00", "10:00"), block("10:00", "11:00")));

        assertThat(SlotCalculator.merge(perStaff))
                .extracting(SlotCalculator.StaffSlot::staffIds)
                .containsExactly(List.of(b), List.of(a, b), List.of(a));
    }

    private static Instant at(String time) {
        return DATE.atTime(LocalTime.parse(time)).atZone(COLOMBO).toInstant();
    }

    private static Interval block(String start, String end) {
        return new Interval(at(start), at(end));
    }

    private static WorkingWindow window(String start, String end) {
        return new WorkingWindow(2, LocalTime.parse(start), LocalTime.parse(end));
    }

    private static Query query() {
        return new Query(DATE, COLOMBO, List.of(window("09:00", "12:00")), List.of(), 60, 30, LONG_AGO);
    }

    private static List<String> starts(Query query) {
        return SlotCalculator.calculate(
                        query.date, query.zone, query.windows, query.busy, query.duration, query.step, query.now)
                .stream()
                .map(slot -> LocalTime.ofInstant(slot.startsAt(), query.zone).toString())
                .toList();
    }

    record Query(
            LocalDate date,
            ZoneId zone,
            List<WorkingWindow> windows,
            List<Interval> busy,
            int duration,
            int step,
            Instant now) {

        Query windows(WorkingWindow... value) {
            return windows(List.of(value));
        }

        Query windows(List<WorkingWindow> value) {
            return new Query(date, zone, value, busy, duration, step, now);
        }

        Query busy(Interval... value) {
            return new Query(date, zone, windows, List.of(value), duration, step, now);
        }

        Query duration(int value) {
            return new Query(date, zone, windows, busy, value, step, now);
        }

        Query step(int value) {
            return new Query(date, zone, windows, busy, duration, value, now);
        }

        Query now(Instant value) {
            return new Query(date, zone, windows, busy, duration, step, value);
        }

        Query zone(ZoneId value) {
            return new Query(date, value, windows, busy, duration, step, now);
        }

        Query date(String value) {
            return new Query(LocalDate.parse(value), zone, windows, busy, duration, step, now);
        }
    }
}
