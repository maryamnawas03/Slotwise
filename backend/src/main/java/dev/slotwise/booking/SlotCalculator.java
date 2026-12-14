package dev.slotwise.booking;

import dev.slotwise.business.WorkingWindow;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Free slots for one person on one day. Pure: no clock, storage or server time zone, so it is
 * the same function as calculateSlots in the frontend and is tested the same way.
 */
public final class SlotCalculator {

    private SlotCalculator() {}

    /** A start time and everyone who could take it. */
    public record StaffSlot(Instant startsAt, Instant endsAt, List<UUID> staffIds) {}

    /**
     * Window edges are converted to instants first, then the grid advances in elapsed time, so a
     * slot always lasts {@code durationMin} real minutes, even across a daylight-saving change. A
     * wall-clock time skipped by the change moves forward by the gap; a repeated one uses its
     * first occurrence (java.time does both).
     */
    public static List<Interval> calculate(
            LocalDate date,
            ZoneId zone,
            List<WorkingWindow> windows,
            List<Interval> busy,
            int durationMin,
            int stepMin,
            Instant now) {
        if (durationMin <= 0 || stepMin <= 0) {
            return List.of();
        }
        Duration duration = Duration.ofMinutes(durationMin);
        Duration step = Duration.ofMinutes(stepMin);
        List<Interval> slots = new ArrayList<>();
        windows.stream()
                .map(window -> new Interval(
                        date.atTime(window.start()).atZone(zone).toInstant(),
                        date.atTime(window.end()).atZone(zone).toInstant()))
                .sorted(Comparator.comparing(Interval::startsAt))
                .forEach(window -> {
                    for (Instant start = window.startsAt();
                            !start.plus(duration).isAfter(window.endsAt());
                            start = start.plus(step)) {
                        Interval slot = new Interval(start, start.plus(duration));
                        boolean free = busy.stream().noneMatch(slot::overlaps);
                        if (!start.isBefore(now) && free) {
                            slots.add(slot);
                        }
                    }
                });
        return slots;
    }

    /** Combines per-person slots for "anyone available", keeping who could take each one. */
    public static List<StaffSlot> merge(Map<UUID, List<Interval>> slotsByStaff) {
        Map<Instant, StaffSlot> byStart = new LinkedHashMap<>();
        slotsByStaff.forEach((staffId, slots) -> slots.forEach(slot -> byStart
                .computeIfAbsent(
                        slot.startsAt(), start -> new StaffSlot(start, slot.endsAt(), new ArrayList<>()))
                .staffIds()
                .add(staffId)));
        return byStart.values().stream()
                .sorted(Comparator.comparing(StaffSlot::startsAt))
                .toList();
    }
}
