package dev.slotwise.booking;

import dev.slotwise.business.UpcomingBookings;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
class BookingConflicts implements UpcomingBookings {

    private final BookingRepository bookings;
    private final Clock clock;

    BookingConflicts(BookingRepository bookings, Clock clock) {
        this.bookings = bookings;
        this.clock = clock;
    }

    @Override
    public long countUpcoming(UUID staffId) {
        return bookings.countByStaffIdAndStatusAndEndsAtAfter(staffId, BookingStatus.CONFIRMED, clock.instant());
    }

    @Override
    public long countUpcomingBetween(UUID staffId, Instant from, Instant to) {
        Instant now = clock.instant();
        return bookings.countConfirmed(staffId, from.isAfter(now) ? from : now, to);
    }
}
