package dev.slotwise.booking;

import dev.slotwise.booking.BookingApi.AvailabilityView;
import dev.slotwise.booking.BookingApi.DayView;
import dev.slotwise.booking.BookingApi.SlotView;
import dev.slotwise.booking.SlotCalculator.StaffSlot;
import dev.slotwise.business.Business;
import dev.slotwise.business.Staff;
import dev.slotwise.business.TimeOffRepository;
import dev.slotwise.shared.ProblemException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/** Free slots for a set of people, and the decision of who takes a requested time. */
@Component
class Availability {

    static final int MAX_DAYS = 14;

    /** What is being booked: by whom, for how long, and which booking is being moved, if any. */
    record Offer(Business business, List<Staff> staff, int durationMin, UUID movingBookingId) {}

    record Claim(Staff staff, Interval slot) {}

    private final BookingRepository bookings;
    private final TimeOffRepository timeOff;
    private final Clock clock;

    Availability(BookingRepository bookings, TimeOffRepository timeOff, Clock clock) {
        this.bookings = bookings;
        this.timeOff = timeOff;
        this.clock = clock;
    }

    AvailabilityView find(Offer offer, LocalDate from, int days) {
        int length = Math.clamp(days, 1, MAX_DAYS);
        ZoneId zone = offer.business().zone();
        Busy busy = busy(offer, from.atStartOfDay(zone).toInstant(), from.plusDays(length + 1).atStartOfDay(zone).toInstant());
        Instant now = clock.instant();
        List<DayView> result = new ArrayList<>();
        for (int index = 0; index < length; index++) {
            LocalDate date = from.plusDays(index);
            Map<UUID, List<Interval>> perStaff = new LinkedHashMap<>();
            for (Staff member : offer.staff()) {
                perStaff.put(member.getId(), slots(offer, member, date, busy, now));
            }
            result.add(new DayView(date, SlotCalculator.merge(perStaff).stream().map(Availability::view).toList()));
        }
        return new AvailabilityView(result);
    }

    /**
     * Picks who takes a start time, or refuses it. With "anyone", the person with the fewest
     * bookings that day gets it. Two requests can still pass this check at once; the exclusion
     * constraint on bookings then lets only the first one save.
     */
    Claim claim(Offer offer, Instant startsAt) {
        ZoneId zone = offer.business().zone();
        LocalDate date = LocalDate.ofInstant(startsAt, zone);
        Busy busy = busy(offer, date.atStartOfDay(zone).toInstant(), date.plusDays(1).atStartOfDay(zone).toInstant());
        Instant now = clock.instant();
        Optional<Claim> winner = offer.staff().stream()
                .flatMap(member -> slots(offer, member, date, busy, now).stream()
                        .filter(slot -> slot.startsAt().equals(startsAt))
                        .map(slot -> new Claim(member, slot)))
                .min(Comparator.comparingLong(claim -> busy.bookingCount(claim.staff().getId())));
        if (winner.isPresent()) {
            return winner.get();
        }
        Interval wanted = new Interval(startsAt, startsAt.plusSeconds(offer.durationMin() * 60L));
        boolean taken = busy.bookings().stream().anyMatch(booking -> booking.interval().overlaps(wanted));
        throw taken ? slotTaken() : new ProblemException(
                "slot-unavailable",
                HttpStatus.CONFLICT,
                "Slot unavailable",
                "This time is no longer offered. Pick another one to continue.");
    }

    static ProblemException slotTaken() {
        return new ProblemException(
                "slot-taken",
                HttpStatus.CONFLICT,
                "Slot taken",
                "Someone else just booked this time. Pick another one to continue.");
    }

    private List<Interval> slots(Offer offer, Staff member, LocalDate date, Busy busy, Instant now) {
        return SlotCalculator.calculate(
                date,
                offer.business().zone(),
                member.windowsOn(date.getDayOfWeek().getValue()),
                busy.of(member.getId()),
                offer.durationMin(),
                offer.business().getSlotStepMin(),
                now);
    }

    private Busy busy(Offer offer, Instant from, Instant to) {
        List<UUID> staffIds = offer.staff().stream().map(Staff::getId).toList();
        if (staffIds.isEmpty()) {
            return new Busy(List.of(), Map.of());
        }
        List<Booking> blocking = bookings.findBlocking(staffIds, from, to).stream()
                .filter(booking -> !booking.getId().equals(offer.movingBookingId()))
                .toList();
        Map<UUID, List<Interval>> perStaff = new LinkedHashMap<>();
        staffIds.forEach(id -> perStaff.put(id, new ArrayList<>()));
        blocking.forEach(booking -> perStaff.get(booking.getStaffId()).add(booking.interval()));
        staffIds.forEach(id -> timeOff.findByStaffIdAndStartsAtLessThanAndEndsAtGreaterThan(id, to, from)
                .forEach(entry -> perStaff.get(id).add(new Interval(entry.getStartsAt(), entry.getEndsAt()))));
        return new Busy(blocking, perStaff);
    }

    private record Busy(List<Booking> bookings, Map<UUID, List<Interval>> perStaff) {

        List<Interval> of(UUID staffId) {
            return perStaff.getOrDefault(staffId, List.of());
        }

        long bookingCount(UUID staffId) {
            return bookings.stream().filter(booking -> booking.getStaffId().equals(staffId)).count();
        }
    }

    private static SlotView view(StaffSlot slot) {
        return new SlotView(slot.startsAt(), slot.endsAt(), slot.staffIds());
    }
}
