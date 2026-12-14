package dev.slotwise.business;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;

/** Request and response bodies for business setup, matching the frontend contract. */
public final class SetupApi {

    private SetupApi() {}

    public record BusinessInput(
            @NotBlank(message = "Enter your business name")
                    @Size(max = 80, message = "Keep this under 80 characters")
                    String name,
            @NotNull @Size(max = 120, message = "Keep this under 120 characters") String tagline,
            @NotNull @Size(max = 160, message = "Keep this under 160 characters") String address,
            @NotNull @Size(max = 30, message = "Keep this under 30 characters") String phone,
            @NotBlank(message = "Choose a time zone") String timeZone,
            @NotNull @Size(min = 3, max = 3, message = "Choose a currency") String currency,
            @NotNull @Min(value = 0, message = "Use 0 or more")
                    @Max(value = 168, message = "Use 168 hours or less")
                    Integer cancellationNoticeHours) {}

    public record ServiceInput(
            @NotBlank(message = "Enter a service name") @Size(max = 80, message = "Keep this under 80 characters")
                    String name,
            @NotNull @Size(max = 140, message = "Keep this under 140 characters") String description,
            @NotNull(message = "Enter the length in minutes")
                    @Min(value = 5, message = "Use at least 5 minutes")
                    @Max(value = 480, message = "Use 480 minutes or less")
                    Integer durationMin,
            @NotNull(message = "Enter a price, or 0 if it is free")
                    @DecimalMin(value = "0", message = "Use 0 or more")
                    @DecimalMax(value = "10000000", message = "Use a smaller price")
                    @Digits(integer = 8, fraction = 2, message = "Use at most two decimal places")
                    BigDecimal price,
            /* Who does it. A service nobody does stays hidden from customers. */
            @NotNull List<UUID> staffIds) {}

    public record ServiceView(UUID id, String name, String description, int durationMin, BigDecimal price) {

        public static ServiceView of(Service service) {
            return new ServiceView(
                    service.getId(),
                    service.getName(),
                    service.getDescription(),
                    service.getDurationMin(),
                    service.getPrice());
        }
    }

    public record StaffInput(
            @NotBlank(message = "Enter a name") @Size(max = 80, message = "Keep this under 80 characters")
                    String name,
            @NotNull @Size(max = 60, message = "Keep this under 60 characters") String title,
            @NotEmpty(message = "Choose at least one service") List<UUID> serviceIds) {}

    public record TimeWindow(String start, String end) {}

    public record WorkingDay(int weekday, List<TimeWindow> windows) {}

    public record StaffView(UUID id, String name, String title, List<UUID> serviceIds, List<WorkingDay> weeklyHours) {

        public static StaffView of(Staff staff) {
            List<WorkingDay> week = IntStream.rangeClosed(1, 7)
                    .mapToObj(weekday -> new WorkingDay(
                            weekday,
                            staff.windowsOn(weekday).stream()
                                    .map(window -> new TimeWindow(
                                            window.start().toString(), window.end().toString()))
                                    .toList()))
                    .toList();
            return new StaffView(
                    staff.getId(),
                    staff.getName(),
                    staff.getTitle(),
                    staff.getServiceIds().stream().sorted(Comparator.naturalOrder()).toList(),
                    week);
        }
    }

    /** Whole days, inclusive on both ends, in the business's calendar. */
    public record TimeOffInput(String from, String to, @Size(max = 60, message = "Keep this under 60 characters") String reason) {}

    public record TimeOffView(UUID id, UUID staffId, Instant startsAt, Instant endsAt, String reason) {

        public static TimeOffView of(TimeOff entry) {
            return new TimeOffView(
                    entry.getId(), entry.getStaffId(), entry.getStartsAt(), entry.getEndsAt(), entry.getReason());
        }
    }
}
