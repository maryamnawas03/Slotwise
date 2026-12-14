package dev.slotwise.booking;

import com.fasterxml.jackson.annotation.JsonValue;
import java.util.Locale;

public enum BookingStatus {
    CONFIRMED,
    COMPLETED,
    NO_SHOW,
    CANCELLED;

    @JsonValue
    public String value() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static BookingStatus of(String value) {
        return valueOf(value.toUpperCase(Locale.ROOT));
    }
}
