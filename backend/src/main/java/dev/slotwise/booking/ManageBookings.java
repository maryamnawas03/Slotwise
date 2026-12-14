package dev.slotwise.booking;

import dev.slotwise.auth.CurrentUser;
import dev.slotwise.auth.Role;
import dev.slotwise.auth.User;
import dev.slotwise.booking.Availability.Claim;
import dev.slotwise.booking.Availability.Offer;
import dev.slotwise.booking.BookingApi.AttendanceInput;
import dev.slotwise.booking.BookingApi.AvailabilityView;
import dev.slotwise.booking.BookingApi.BookingDetail;
import dev.slotwise.booking.BookingApi.BookingView;
import dev.slotwise.booking.BookingApi.RescheduleInput;
import dev.slotwise.business.Business;
import dev.slotwise.business.BusinessRepository;
import dev.slotwise.business.BusinessView;
import dev.slotwise.business.Members;
import dev.slotwise.business.Members.Member;
import dev.slotwise.business.Staff;
import dev.slotwise.business.StaffRepository;
import dev.slotwise.shared.AvailabilityChanged;
import dev.slotwise.shared.ProblemException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Viewing, cancelling and moving a booking. Customers reach a booking through their account or
 * the manage link; staff through their own calendar; owners through their business.
 */
@Service
class ManageBookings {

    private enum Access { CUSTOMER, BUSINESS }

    private record Found(Booking booking, Business business, Access access, boolean canChange) {

        BookingDetail detail() {
            return new BookingDetail(BookingView.of(booking), BusinessView.of(business), canChange);
        }
    }

    private final BookingRepository bookings;
    private final BusinessRepository businesses;
    private final StaffRepository staff;
    private final Availability availability;
    private final CurrentUser currentUser;
    private final Members members;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    ManageBookings(
            BookingRepository bookings,
            BusinessRepository businesses,
            StaffRepository staff,
            Availability availability,
            CurrentUser currentUser,
            Members members,
            ApplicationEventPublisher events,
            Clock clock) {
        this.bookings = bookings;
        this.businesses = businesses;
        this.staff = staff;
        this.availability = availability;
        this.currentUser = currentUser;
        this.members = members;
        this.events = events;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    List<BookingDetail> mine() {
        User user = currentUser.require();
        Instant now = clock.instant();
        return bookings.findByCustomerUserIdOrderByStartsAt(user.getId()).stream()
                .flatMap(booking -> businesses.findById(booking.getBusinessId()).stream()
                        .map(business -> new BookingDetail(
                                BookingView.of(booking),
                                BusinessView.of(business),
                                booking.isActive(now) && !withinNotice(booking, business, now))))
                .toList();
    }

    @Transactional(readOnly = true)
    BookingDetail get(UUID id, String manageToken) {
        return find(id, manageToken).detail();
    }

    @Transactional(readOnly = true)
    AvailabilityView availability(UUID id, String manageToken, UUID staffId, LocalDate from, int days) {
        Found found = find(id, manageToken);
        return availability.find(offer(found, staffId), from, days);
    }

    @Transactional
    BookingView cancel(UUID id, String manageToken) {
        Found found = changeable(id, manageToken);
        found.booking().setStatus(BookingStatus.CANCELLED);
        changed(found.business());
        return BookingView.of(found.booking());
    }

    @Transactional
    BookingView reschedule(UUID id, String manageToken, RescheduleInput input) {
        Found found = changeable(id, manageToken);
        Claim claim = availability.claim(offer(found, input.staffId()), input.startsAt());
        found.booking().moveTo(claim.staff(), claim.slot());
        try {
            bookings.flush();
        } catch (DataIntegrityViolationException overlap) {
            throw Availability.slotTaken();
        }
        changed(found.business());
        return BookingView.of(found.booking());
    }

    @Transactional
    BookingView setAttendance(UUID id, AttendanceInput input) {
        members.require(Role.OWNER, Role.STAFF);
        if (input.status() != BookingStatus.COMPLETED && input.status() != BookingStatus.NO_SHOW) {
            throw ProblemException.invalid("Choose completed or no show");
        }
        Found found = find(id, null);
        if (found.access() != Access.BUSINESS) {
            throw ProblemException.notFound("booking");
        }
        Booking booking = found.booking();
        if (booking.getStatus() == BookingStatus.CANCELLED || booking.getStartsAt().isAfter(clock.instant())) {
            throw new ProblemException(
                    "validation",
                    HttpStatus.CONFLICT,
                    "Not started",
                    "You can record attendance once the appointment has started.");
        }
        booking.setStatus(input.status());
        changed(found.business());
        return BookingView.of(booking);
    }

    /** Owners see the whole business; staff only their own bookings. Cancelled ones are left out. */
    @Transactional(readOnly = true)
    List<BookingView> calendar(LocalDate from, int days) {
        Member member = members.require(Role.OWNER, Role.STAFF);
        Business business = member.business();
        Instant start = from.atStartOfDay(business.zone()).toInstant();
        Instant end = from.plusDays(Math.clamp(days, 1, 31)).atStartOfDay(business.zone()).toInstant();
        return bookings.findCalendar(business.getId(), start, end).stream()
                .filter(booking -> member.isOwner() || booking.getStaffId().equals(member.user().getStaffId()))
                .map(BookingView::of)
                .toList();
    }

    /** The same answer for "missing" and "not yours", so booking ids can't be probed. */
    private Found find(UUID id, String manageToken) {
        Booking booking = bookings.findById(id).orElseThrow(() -> ProblemException.notFound("booking"));
        Business business = businesses.findById(booking.getBusinessId())
                .orElseThrow(() -> ProblemException.notFound("booking"));
        Optional<User> user = currentUser.find();
        boolean isCustomer = user.map(User::getId).filter(userId -> userId.equals(booking.getCustomerUserId())).isPresent();
        boolean isOwner = user.filter(u -> u.getRole() == Role.OWNER && business.getId().equals(u.getBusinessId()))
                .isPresent();
        boolean isAssigned = user.filter(u -> u.getRole() == Role.STAFF && booking.getStaffId().equals(u.getStaffId()))
                .isPresent();
        Access access;
        if (ManageTokens.matches(manageToken, booking.getManageTokenHash()) || isCustomer) {
            access = Access.CUSTOMER;
        } else if (isOwner || isAssigned) {
            access = Access.BUSINESS;
        } else {
            throw ProblemException.notFound("booking");
        }
        Instant now = clock.instant();
        boolean canChange = booking.isActive(now)
                && (access == Access.BUSINESS || !withinNotice(booking, business, now));
        return new Found(booking, business, access, canChange);
    }

    private Found changeable(UUID id, String manageToken) {
        Found found = find(id, manageToken);
        if (!found.canChange()) {
            throw new ProblemException(
                    "too-late",
                    HttpStatus.CONFLICT,
                    "Can’t be changed",
                    "This booking can’t be changed online any more. Contact " + found.business().getName()
                            + " instead.");
        }
        return found;
    }

    /** With a staff id, only that person; otherwise anyone who does the booked service. */
    private Offer offer(Found found, UUID staffId) {
        Booking booking = found.booking();
        List<Staff> able = staff.findByBusinessIdOrderByCreatedAt(found.business().getId()).stream()
                .filter(member -> staffId == null ? member.offers(booking.getServiceId()) : member.getId().equals(staffId))
                .toList();
        return new Offer(found.business(), able, booking.getDurationMin(), booking.getId());
    }

    private static boolean withinNotice(Booking booking, Business business, Instant now) {
        return Duration.between(now, booking.getStartsAt())
                        .compareTo(Duration.ofHours(business.getCancellationNoticeHours()))
                < 0;
    }

    private void changed(Business business) {
        events.publishEvent(new AvailabilityChanged(business.getSlug()));
    }
}
