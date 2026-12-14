package dev.slotwise.business;

import dev.slotwise.auth.Role;
import dev.slotwise.business.Members.Member;
import dev.slotwise.business.SetupApi.TimeOffInput;
import dev.slotwise.business.SetupApi.TimeOffView;
import dev.slotwise.shared.AvailabilityChanged;
import dev.slotwise.shared.ProblemException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class TimeOffCalendar {

    private final Members members;
    private final StaffRepository staff;
    private final TimeOffRepository timeOff;
    private final UpcomingBookings upcoming;
    private final ApplicationEventPublisher events;

    TimeOffCalendar(
            Members members,
            StaffRepository staff,
            TimeOffRepository timeOff,
            UpcomingBookings upcoming,
            ApplicationEventPublisher events) {
        this.members = members;
        this.staff = staff;
        this.timeOff = timeOff;
        this.upcoming = upcoming;
        this.events = events;
    }

    @Transactional(readOnly = true)
    List<TimeOffView> list() {
        UUID businessId = members.require(Role.OWNER, Role.STAFF).business().getId();
        return timeOff.findByBusinessIdOrderByStartsAt(businessId).stream()
                .map(TimeOffView::of)
                .toList();
    }

    /** Whole days in the business's calendar: from midnight on the first to midnight after the last. */
    @Transactional
    TimeOffView create(UUID staffId, TimeOffInput input) {
        Member caller = members.require(Role.OWNER, Role.STAFF);
        Business business = caller.business();
        Staff member = staff.findByIdAndBusinessId(staffId, business.getId())
                .filter(found -> caller.canManage(found.getId()))
                .orElseThrow(() -> ProblemException.notFound("staff member"));
        LocalDate from = day(input.from(), "Choose the first day");
        LocalDate to = day(input.to(), "Choose the last day");
        if (to.isBefore(from)) {
            throw ProblemException.invalid("The last day can’t be before the first");
        }
        Instant startsAt = from.atStartOfDay(business.zone()).toInstant();
        Instant endsAt = to.plusDays(1).atStartOfDay(business.zone()).toInstant();
        long conflicts = upcoming.countUpcomingBetween(member.getId(), startsAt, endsAt);
        if (conflicts > 0) {
            throw StaffDirectory.hasBookings(member.getName() + " has " + StaffDirectory.bookings(conflicts)
                    + " in this period. Move or cancel those first.");
        }
        String reason = input.reason() == null ? "" : input.reason().trim();
        TimeOff entry = timeOff.save(new TimeOff(business.getId(), member.getId(), startsAt, endsAt, reason));
        events.publishEvent(new AvailabilityChanged(business.getSlug()));
        return TimeOffView.of(entry);
    }

    @Transactional
    void delete(UUID id) {
        Member caller = members.require(Role.OWNER, Role.STAFF);
        TimeOff entry = timeOff.findByIdAndBusinessId(id, caller.business().getId())
                .filter(found -> caller.canManage(found.getStaffId()))
                .orElseThrow(() -> ProblemException.notFound("day off"));
        timeOff.delete(entry);
        events.publishEvent(new AvailabilityChanged(caller.business().getSlug()));
    }

    private static LocalDate day(String value, String missing) {
        if (value == null || value.isBlank()) {
            throw ProblemException.invalid(missing);
        }
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException invalid) {
            throw ProblemException.invalid(missing);
        }
    }
}
