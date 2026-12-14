package dev.slotwise.booking;

import dev.slotwise.booking.BookingApi.AvailabilityView;
import dev.slotwise.booking.BookingApi.CreateBookingInput;
import dev.slotwise.booking.BookingApi.CreatedBooking;
import dev.slotwise.booking.BookingApi.PublicBusiness;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public/businesses/{slug}")
class PublicController {

    private final PublicBookings bookings;

    PublicController(PublicBookings bookings) {
        this.bookings = bookings;
    }

    @GetMapping
    PublicBusiness business(@PathVariable String slug) {
        return bookings.page(slug);
    }

    @GetMapping("/availability")
    AvailabilityView availability(
            @PathVariable String slug,
            @RequestParam UUID serviceId,
            @RequestParam(required = false) UUID staffId,
            @RequestParam LocalDate from,
            @RequestParam(defaultValue = "7") int days) {
        return bookings.availability(slug, serviceId, staffId, from, days);
    }

    @PostMapping("/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    CreatedBooking book(@PathVariable String slug, @Valid @RequestBody CreateBookingInput input) {
        return bookings.book(slug, input);
    }
}
