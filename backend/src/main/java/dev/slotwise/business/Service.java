package dev.slotwise.business;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

/** Something a customer can book, such as a haircut. */
@Entity
@Table(name = "services")
public class Service {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID businessId;
    private String name;
    private String description;
    private int durationMin;
    /** Major units of the business currency. */
    private BigDecimal price;

    @CreationTimestamp
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    protected Service() {}

    public Service(UUID businessId) {
        this.businessId = businessId;
    }

    public void update(String name, String description, int durationMin, BigDecimal price) {
        this.name = name;
        this.description = description;
        this.durationMin = durationMin;
        this.price = price;
    }

    public UUID getId() {
        return id;
    }

    public UUID getBusinessId() {
        return businessId;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public int getDurationMin() {
        return durationMin;
    }

    public BigDecimal getPrice() {
        return price;
    }
}
