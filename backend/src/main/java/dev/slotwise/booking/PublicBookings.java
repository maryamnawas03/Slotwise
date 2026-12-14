package dev.slotwise.booking;

import dev.slotwise.auth.CurrentUser;
import dev.slotwise.auth.Role;
import dev.slotwise.auth.User;
import dev.slotwise.booking.Availability.Claim;
import dev.slotwise.booking.Availability.Offer;
import dev.slotwise.booking.BookingApi.AvailabilityView;
import dev.slotwise.booking.BookingApi.BookingView;
import dev.slotwise.booking.BookingApi.CreateBookingInput;
import dev.slotwise.booking.BookingApi.CreatedBooking;
import dev.slotwise.booking.BookingApi.CustomerDetails;
import dev.slotwise.booking.BookingApi.PublicBusiness;
import dev.slotwise.booking.BookingApi.PublicService;
import dev.slotwise.booking.BookingApi.PublicStaff;
import dev.slotwise.business.Business;
import dev.slotwise.business.BusinessRepository;
import dev.slotwise.business.Service;
import dev.slotwise.business.ServiceRepository;
import dev.slotwise.business.Staff;
import dev.slotwise.business.StaffRepository;
import dev.slotwise.shared.AvailabilityChanged;
import dev.slotwise.shared.ProblemException;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Transactional;

/** The public booking page: no account needed. */
@org.springframework.stereotype.Service
class PublicBookings {

    private final BusinessRepository businesses;
    private final ServiceRepository services;
    private final StaffRepository staff;
    private final BookingRepository bookings;
    private final Availability availability;
    private final CurrentUser currentUser;
    private final ApplicationEventPublisher events;

    PublicBookings(
            BusinessRepository businesses,
            ServiceRepository services,
            StaffRepository staff,
            BookingRepository bookings,
            Availability availability,
            CurrentUser currentUser,
            ApplicationEventPublisher events) {
        this.businesses = businesses;
        this.services = services;
        this.staff = staff;
        this.bookings = bookings;
        this.availability = availability;
        this.currentUser = currentUser;
        this.events = events;
    }

    /** Only offers what can actually be booked: services at least one person does. */
    @Transactional(readOnly = true)
    PublicBusiness page(String slug) {
        Business business = find(slug);
        List<Staff> team = staff.findByBusinessIdOrderByCreatedAt(business.getId());
        List<PublicService> offered = services.findByBusinessIdOrderByCreatedAt(business.getId()).stream()
                .filter(service -> team.stream().anyMatch(member -> member.offers(service.getId())))
                .map(PublicService::of)
                .toList();
        return PublicBusiness.of(business, offered, team.stream().map(PublicStaff::of).toList());
    }

    @Transactional(readOnly = true)
    AvailabilityView availability(String slug, UUID serviceId, UUID staffId, LocalDate from, int days) {
        Business business = find(slug);
        return availability.find(offer(business, serviceId, staffId), from, days);
    }

    @Transactional
    CreatedBooking book(String slug, CreateBookingInput input) {
        Business business = find(slug);
        Offer offer = offer(business, input.serviceId(), input.staffId());
        Claim claim = availability.claim(offer, input.startsAt());
        Service service = services.findByIdAndBusinessId(input.serviceId(), business.getId()).orElseThrow();
        CustomerDetails customer = input.customer();
        UUID customerUserId = currentUser.find()
                .filter(user -> user.getRole() == Role.CUSTOMER)
                .map(User::getId)
                .orElse(null);
        String token = ManageTokens.generate();
        Booking booking = new Booking(
                business.getId(),
                service,
                claim.staff(),
                claim.slot(),
                customer.name().trim(),
                customer.email().trim().toLowerCase(Locale.ROOT),
                customer.phone().trim(),
                customerUserId,
                ManageTokens.hash(token));
        try {
            bookings.saveAndFlush(booking);
        } catch (DataIntegrityViolationException overlap) {
            // Lost the race: another request saved an overlapping booking first.
            throw Availability.slotTaken();
        }
        events.publishEvent(new AvailabilityChanged(business.getSlug()));
        return new CreatedBooking(BookingView.of(booking), token);
    }

    private Business find(String slug) {
        return businesses.findBySlug(slug).orElseThrow(() -> ProblemException.notFound("business"));
    }

    private Offer offer(Business business, UUID serviceId, UUID staffId) {
        Service service = services.findByIdAndBusinessId(serviceId, business.getId())
                .orElseThrow(() -> ProblemException.notFound("service"));
        List<Staff> able = staff.findByBusinessIdOrderByCreatedAt(business.getId()).stream()
                .filter(member -> member.offers(service.getId()))
                .filter(member -> staffId == null || member.getId().equals(staffId))
                .toList();
        if (staffId != null && able.isEmpty()) {
            throw ProblemException.notFound("staff member");
        }
        return new Offer(business, able, service.getDurationMin(), null);
    }
}
