package dev.slotwise.business;

import java.time.Instant;
import java.util.UUID;

/**
 * What setup needs to know about bookings, without depending on the booking module. The booking
 * module implements it, so the dependency points one way only.
 */
public interface UpcomingBookings {

    /** Confirmed bookings for this person that have not ended yet. */
    long countUpcoming(UUID staffId);

    /** Confirmed, not yet ended bookings for this person that overlap [from, to). */
    long countUpcomingBetween(UUID staffId, Instant from, Instant to);
}
