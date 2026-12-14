package dev.slotwise.business;

import dev.slotwise.auth.Role;
import dev.slotwise.business.Members.Member;
import dev.slotwise.business.SetupApi.StaffInput;
import dev.slotwise.business.SetupApi.StaffView;
import dev.slotwise.business.SetupApi.TimeWindow;
import dev.slotwise.business.SetupApi.WorkingDay;
import dev.slotwise.shared.AvailabilityChanged;
import dev.slotwise.shared.ProblemException;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class StaffDirectory {

    private static final String TIME = "([01]\\d|2[0-3]):[0-5]\\d";

    private final Members members;
    private final StaffRepository staff;
    private final ServiceRepository services;
    private final UpcomingBookings upcoming;
    private final ApplicationEventPublisher events;

    StaffDirectory(
            Members members,
            StaffRepository staff,
            ServiceRepository services,
            UpcomingBookings upcoming,
            ApplicationEventPublisher events) {
        this.members = members;
        this.staff = staff;
        this.services = services;
        this.upcoming = upcoming;
        this.events = events;
    }

    @Transactional(readOnly = true)
    List<StaffView> list() {
        UUID businessId = members.require(Role.OWNER, Role.STAFF).business().getId();
        return staff.findByBusinessIdOrderByCreatedAt(businessId).stream()
                .map(StaffView::of)
                .toList();
    }

    /** New people start on 09:00 to 17:00, Monday to Friday. */
    @Transactional
    StaffView create(StaffInput input) {
        Business business = members.require(Role.OWNER).business();
        Staff member = new Staff(business.getId());
        member.update(input.name().trim(), input.title().trim(), ownServices(business, input.serviceIds()));
        List<WorkingWindow> office = new ArrayList<>();
        for (int weekday = 1; weekday <= 5; weekday++) {
            office.add(new WorkingWindow(weekday, LocalTime.of(9, 0), LocalTime.of(17, 0)));
        }
        member.setHours(office);
        staff.save(member);
        changed(business);
        return StaffView.of(member);
    }

    @Transactional
    StaffView update(UUID id, StaffInput input) {
        Business business = members.require(Role.OWNER).business();
        Staff member = find(id, business);
        member.update(input.name().trim(), input.title().trim(), ownServices(business, input.serviceIds()));
        changed(business);
        return StaffView.of(member);
    }

    @Transactional
    void delete(UUID id) {
        Business business = members.require(Role.OWNER).business();
        Staff member = find(id, business);
        long count = upcoming.countUpcoming(member.getId());
        if (count > 0) {
            throw hasBookings(member.getName() + " still has " + bookings(count)
                    + " coming up. Move or cancel those first.");
        }
        staff.delete(member);
        changed(business);
    }

    @Transactional
    StaffView setHours(UUID id, List<WorkingDay> week) {
        Member caller = members.require(Role.OWNER, Role.STAFF);
        Staff member = find(id, caller.business());
        if (!caller.canManage(member.getId())) {
            throw ProblemException.notFound("staff member");
        }
        member.setHours(validWeek(week));
        changed(caller.business());
        return StaffView.of(member);
    }

    static ProblemException hasBookings(String detail) {
        return new ProblemException("has-bookings", HttpStatus.CONFLICT, "Has bookings", detail);
    }

    static String bookings(long count) {
        return count == 1 ? "1 booking" : count + " bookings";
    }

    private Staff find(UUID id, Business business) {
        return staff.findByIdAndBusinessId(id, business.getId())
                .orElseThrow(() -> ProblemException.notFound("staff member"));
    }

    private Set<UUID> ownServices(Business business, List<UUID> serviceIds) {
        Set<UUID> own = services.findByBusinessIdOrderByCreatedAt(business.getId()).stream()
                .map(dev.slotwise.business.Service::getId)
                .collect(Collectors.toSet());
        Set<UUID> wanted = new HashSet<>(serviceIds);
        if (!own.containsAll(wanted)) {
            throw ProblemException.notFound("service");
        }
        return wanted;
    }

    /** The same rules as weeklyHoursSchema in the frontend contract. */
    static List<WorkingWindow> validWeek(List<WorkingDay> week) {
        if (week == null || week.size() != 7) {
            throw ProblemException.invalid("Set hours for all seven days.");
        }
        Set<Integer> seen = new HashSet<>();
        List<WorkingWindow> windows = new ArrayList<>();
        for (WorkingDay day : week) {
            if (day == null || day.weekday() < 1 || day.weekday() > 7 || !seen.add(day.weekday())) {
                throw ProblemException.invalid("Set hours for all seven days.");
            }
            List<TimeWindow> shifts = day.windows() == null ? List.of() : day.windows();
            if (shifts.size() > 4) {
                throw ProblemException.invalid("Use at most four shifts a day.");
            }
            LocalTime previousEnd = null;
            for (TimeWindow shift : shifts) {
                if (shift == null || shift.start() == null || shift.end() == null
                        || !shift.start().matches(TIME) || !shift.end().matches(TIME)) {
                    throw ProblemException.invalid("Use a time like 09:30");
                }
                LocalTime start = LocalTime.parse(shift.start());
                LocalTime end = LocalTime.parse(shift.end());
                if (!end.isAfter(start)) {
                    throw ProblemException.invalid("End must be after start");
                }
                if (previousEnd != null && start.isBefore(previousEnd)) {
                    throw ProblemException.invalid("Overlaps the shift before it");
                }
                previousEnd = end;
                windows.add(new WorkingWindow(day.weekday(), start, end));
            }
        }
        return windows;
    }

    private void changed(Business business) {
        events.publishEvent(new AvailabilityChanged(business.getSlug()));
    }
}
