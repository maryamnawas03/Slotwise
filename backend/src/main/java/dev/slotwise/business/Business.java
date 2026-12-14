package dev.slotwise.business;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

/** A tenant. Every other business row points at one of these. */
@Entity
@Table(name = "businesses")
public class Business {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private String slug;
    private String name;
    private String tagline = "";
    private String address = "";
    private String phone = "";
    private String timeZone;
    @JdbcTypeCode(SqlTypes.CHAR)
    private String currency;
    private int slotStepMin;
    private int cancellationNoticeHours;

    @CreationTimestamp
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    protected Business() {}

    public Business(String slug, String name, String timeZone, String currency) {
        this.slug = slug;
        this.name = name;
        this.timeZone = timeZone;
        this.currency = currency;
        this.slotStepMin = 30;
        this.cancellationNoticeHours = 3;
    }

    public void update(
            String name,
            String tagline,
            String address,
            String phone,
            String timeZone,
            String currency,
            int cancellationNoticeHours) {
        this.name = name;
        this.tagline = tagline;
        this.address = address;
        this.phone = phone;
        this.timeZone = timeZone;
        this.currency = currency;
        this.cancellationNoticeHours = cancellationNoticeHours;
    }

    public UUID getId() {
        return id;
    }

    public String getSlug() {
        return slug;
    }

    public String getName() {
        return name;
    }

    public String getTagline() {
        return tagline;
    }

    public String getAddress() {
        return address;
    }

    public String getPhone() {
        return phone;
    }

    public String getTimeZone() {
        return timeZone;
    }

    public ZoneId zone() {
        return ZoneId.of(timeZone);
    }

    public String getCurrency() {
        return currency;
    }

    public int getSlotStepMin() {
        return slotStepMin;
    }

    public int getCancellationNoticeHours() {
        return cancellationNoticeHours;
    }
}
