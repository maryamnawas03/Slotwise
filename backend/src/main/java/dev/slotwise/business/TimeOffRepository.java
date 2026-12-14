package dev.slotwise.business;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TimeOffRepository extends JpaRepository<TimeOff, UUID> {

    List<TimeOff> findByBusinessIdOrderByStartsAt(UUID businessId);

    Optional<TimeOff> findByIdAndBusinessId(UUID id, UUID businessId);

    /** Entries that overlap [from, to), half-open like bookings. */
    List<TimeOff> findByStaffIdAndStartsAtLessThanAndEndsAtGreaterThan(UUID staffId, Instant to, Instant from);
}
