package dev.slotwise.booking;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface BookingRepository extends JpaRepository<Booking, UUID> {

    /** Everything that blocks these people somewhere in [from, to). */
    @Query("""
            select b from Booking b
            where b.staffId in :staffIds and b.status <> dev.slotwise.booking.BookingStatus.CANCELLED
              and b.startsAt < :to and b.endsAt > :from""")
    List<Booking> findBlocking(Collection<UUID> staffIds, Instant from, Instant to);

    /** The business calendar: anything not cancelled that overlaps [from, to). */
    @Query("""
            select b from Booking b
            where b.businessId = :businessId and b.status <> dev.slotwise.booking.BookingStatus.CANCELLED
              and b.startsAt < :to and b.endsAt > :from
            order by b.startsAt""")
    List<Booking> findCalendar(UUID businessId, Instant from, Instant to);

    List<Booking> findByCustomerUserIdOrderByStartsAt(UUID customerUserId);

    @Query("""
            select count(b) from Booking b
            where b.staffId = :staffId and b.status = dev.slotwise.booking.BookingStatus.CONFIRMED
              and b.startsAt < :to and b.endsAt > :from""")
    long countConfirmed(UUID staffId, Instant from, Instant to);

    long countByStaffIdAndStatusAndEndsAtAfter(UUID staffId, BookingStatus status, Instant after);
}
