package dev.slotwise.booking;

import dev.slotwise.booking.BookingApi.AttendanceInput;
import dev.slotwise.booking.BookingApi.AvailabilityView;
import dev.slotwise.booking.BookingApi.BookingDetail;
import dev.slotwise.booking.BookingApi.BookingView;
import dev.slotwise.booking.BookingApi.RescheduleInput;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
class BookingController {

    /** Sent by customers following the link in their confirmation, instead of logging in. */
    static final String MANAGE_TOKEN = "X-Manage-Token";

    private final ManageBookings bookings;

    BookingController(ManageBookings bookings) {
        this.bookings = bookings;
    }

    @GetMapping("/me/bookings")
    List<BookingDetail> mine() {
        return bookings.mine();
    }

    @GetMapping("/bookings/{id}")
    BookingDetail get(@PathVariable UUID id, @RequestHeader(name = MANAGE_TOKEN, required = false) String token) {
        return bookings.get(id, token);
    }

    @GetMapping("/bookings/{id}/availability")
    AvailabilityView availability(
            @PathVariable UUID id,
            @RequestHeader(name = MANAGE_TOKEN, required = false) String token,
            @RequestParam(required = false) UUID staffId,
            @RequestParam LocalDate from,
            @RequestParam(defaultValue = "7") int days) {
        return bookings.availability(id, token, staffId, from, days);
    }

    @PostMapping("/bookings/{id}/cancel")
    BookingView cancel(@PathVariable UUID id, @RequestHeader(name = MANAGE_TOKEN, required = false) String token) {
        return bookings.cancel(id, token);
    }

    @PostMapping("/bookings/{id}/reschedule")
    BookingView reschedule(
            @PathVariable UUID id,
            @RequestHeader(name = MANAGE_TOKEN, required = false) String token,
            @Valid @RequestBody RescheduleInput input) {
        return bookings.reschedule(id, token, input);
    }

    @GetMapping("/business/bookings")
    List<BookingView> calendar(@RequestParam LocalDate from, @RequestParam(defaultValue = "7") int days) {
        return bookings.calendar(from, days);
    }

    @PutMapping("/business/bookings/{id}/attendance")
    BookingView attendance(@PathVariable UUID id, @Valid @RequestBody AttendanceInput input) {
        return bookings.setAttendance(id, input);
    }
}
