package dev.slotwise.auth;

import com.fasterxml.jackson.annotation.JsonValue;
import java.util.Locale;

public enum Role {
    OWNER,
    STAFF,
    CUSTOMER;

    /** Lower case on the wire and in the database, as in the frontend contract. */
    @JsonValue
    public String value() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static Role of(String value) {
        return valueOf(value.toUpperCase(Locale.ROOT));
    }
}
