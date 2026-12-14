package dev.slotwise.booking;

import dev.slotwise.business.Business;
import dev.slotwise.business.BusinessView;
import dev.slotwise.business.Service;
import dev.slotwise.business.Staff;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

/** Request and response bodies for booking, matching the frontend contract. */
final class BookingApi {

    private BookingApi() {}

    static final String EMAIL = "Enter an email address like name@example.com";

    record PublicStaff(UUID id, String name, String title, List<UUID> serviceIds) {

        static PublicStaff of(Staff staff) {
            return new PublicStaff(
                    staff.getId(),
                    staff.getName(),
                    staff.getTitle(),
                    staff.getServiceIds().stream().sorted(Comparator.naturalOrder()).toList());
        }
    }

    record PublicService(UUID id, String name, String description, int durationMin, BigDecimal price) {

        static PublicService of(Service service) {
            return new PublicService(
                    service.getId(),
                    service.getName(),
                    service.getDescription(),
                    service.getDurationMin(),
                    service.getPrice());
        }
    }

    /** businessSchema plus what the booking page shows. */
    record PublicBusiness(
            UUID id,
            String slug,
            String name,
            String tagline,
            String address,
            String phone,
            String timeZone,
            String currency,
            int slotStepMin,
            int cancellationNoticeHours,
            List<PublicService> services,
            List<PublicStaff> staff) {

        static PublicBusiness of(Business business, List<PublicService> services, List<PublicStaff> staff) {
            return new PublicBusiness(
                    business.getId(),
                    business.getSlug(),
                    business.getName(),
                    business.getTagline(),
                    business.getAddress(),
                    business.getPhone(),
                    business.getTimeZone(),
                    business.getCurrency(),
                    business.getSlotStepMin(),
                    business.getCancellationNoticeHours(),
                    services,
                    staff);
        }
    }

    record SlotView(Instant startsAt, Instant endsAt, List<UUID> staffIds) {}

    record DayView(LocalDate date, List<SlotView> slots) {}

    record AvailabilityView(List<DayView> days) {}

    record CustomerDetails(
            @NotBlank(message = "Enter your name") @Size(max = 80, message = "Keep this under 80 characters")
                    String name,
            @NotBlank(message = EMAIL)
                    @Email(regexp = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", message = EMAIL)
                    @Size(max = 254, message = EMAIL)
                    String email,
            @NotNull
                    @Pattern(regexp = "^$|^\\s*\\+?[\\d\\s()-]{7,20}\\s*$", message = "Enter a phone number, digits only")
                    String phone) {}

    record CreateBookingInput(
            @NotNull(message = "Choose a service") UUID serviceId,
            UUID staffId,
            @NotNull(message = "Choose a time") Instant startsAt,
            @NotNull @Valid CustomerDetails customer) {}

    record RescheduleInput(@NotNull(message = "Choose a time") Instant startsAt, UUID staffId) {}

    record AttendanceInput(@NotNull(message = "Choose completed or no show") BookingStatus status) {}

    record CustomerView(String name, String email, String phone) {}

    record BookingView(
            UUID id,
            UUID businessId,
            UUID staffId,
            String staffName,
            UUID serviceId,
            String serviceName,
            int durationMin,
            BigDecimal price,
            Instant startsAt,
            Instant endsAt,
            BookingStatus status,
            CustomerView customer) {

        static BookingView of(Booking booking) {
            return new BookingView(
                    booking.getId(),
                    booking.getBusinessId(),
                    booking.getStaffId(),
                    booking.getStaffName(),
                    booking.getServiceId(),
                    booking.getServiceName(),
                    booking.getDurationMin(),
                    booking.getPrice(),
                    booking.getStartsAt(),
                    booking.getEndsAt(),
                    booking.getStatus(),
                    new CustomerView(
                            booking.getCustomerName(), booking.getCustomerEmail(), booking.getCustomerPhone()));
        }
    }

    /** canChange is false once the cancellation notice has passed or the booking is no longer active. */
    record BookingDetail(BookingView booking, BusinessView business, boolean canChange) {}

    /** The manage token lets someone without an account change their own booking. */
    record CreatedBooking(BookingView booking, String manageToken) {}
}
