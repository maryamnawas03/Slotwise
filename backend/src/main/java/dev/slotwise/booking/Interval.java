package dev.slotwise.booking;

import java.time.Instant;

/** A half-open span of time: one ending at 10:00 does not overlap one starting at 10:00. */
public record Interval(Instant startsAt, Instant endsAt) {

    public boolean overlaps(Interval other) {
        return startsAt.isBefore(other.endsAt) && other.startsAt.isBefore(endsAt);
    }
}
