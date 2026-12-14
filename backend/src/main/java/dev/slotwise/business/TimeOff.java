package dev.slotwise.business;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;

/** A stretch when someone can't be booked, such as a holiday. */
@Entity
@Table(name = "time_off")
public class TimeOff {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID businessId;
    private UUID staffId;
    private Instant startsAt;
    private Instant endsAt;
    private String reason;

    @CreationTimestamp
    private Instant createdAt;

    protected TimeOff() {}

    public TimeOff(UUID businessId, UUID staffId, Instant startsAt, Instant endsAt, String reason) {
        this.businessId = businessId;
        this.staffId = staffId;
        this.startsAt = startsAt;
        this.endsAt = endsAt;
        this.reason = reason;
    }

    public UUID getId() {
        return id;
    }

    public UUID getBusinessId() {
        return businessId;
    }

    public UUID getStaffId() {
        return staffId;
    }

    public Instant getStartsAt() {
        return startsAt;
    }

    public Instant getEndsAt() {
        return endsAt;
    }

    public String getReason() {
        return reason;
    }
}
