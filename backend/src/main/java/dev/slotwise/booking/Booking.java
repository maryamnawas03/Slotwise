package dev.slotwise.booking;

import dev.slotwise.business.Service;
import dev.slotwise.business.Staff;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "bookings")
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID businessId;
    private UUID staffId;
    private String staffName;
    private UUID serviceId;
    private String serviceName;
    private int durationMin;
    private BigDecimal price;
    private Instant startsAt;
    private Instant endsAt;
    private BookingStatus status;
    private String customerName;
    private String customerEmail;
    private String customerPhone;
    private UUID customerUserId;

    @JdbcTypeCode(SqlTypes.CHAR)
    private String manageTokenHash;

    @Version
    private int version;

    @CreationTimestamp
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    protected Booking() {}

    Booking(
            UUID businessId,
            Service service,
            Staff staff,
            Interval slot,
            String customerName,
            String customerEmail,
            String customerPhone,
            UUID customerUserId,
            String manageTokenHash) {
        this.businessId = businessId;
        this.serviceId = service.getId();
        this.serviceName = service.getName();
        this.durationMin = service.getDurationMin();
        this.price = service.getPrice();
        this.status = BookingStatus.CONFIRMED;
        this.customerName = customerName;
        this.customerEmail = customerEmail;
        this.customerPhone = customerPhone;
        this.customerUserId = customerUserId;
        this.manageTokenHash = manageTokenHash;
        moveTo(staff, slot);
    }

    void moveTo(Staff staff, Interval slot) {
        this.staffId = staff.getId();
        this.staffName = staff.getName();
        this.startsAt = slot.startsAt();
        this.endsAt = slot.endsAt();
    }

    void setStatus(BookingStatus status) {
        this.status = status;
    }

    public boolean isActive(Instant now) {
        return status == BookingStatus.CONFIRMED && startsAt.isAfter(now);
    }

    public Interval interval() {
        return new Interval(startsAt, endsAt);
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

    public String getStaffName() {
        return staffName;
    }

    public UUID getServiceId() {
        return serviceId;
    }

    public String getServiceName() {
        return serviceName;
    }

    public int getDurationMin() {
        return durationMin;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public Instant getStartsAt() {
        return startsAt;
    }

    public Instant getEndsAt() {
        return endsAt;
    }

    public BookingStatus getStatus() {
        return status;
    }

    public String getCustomerName() {
        return customerName;
    }

    public String getCustomerEmail() {
        return customerEmail;
    }

    public String getCustomerPhone() {
        return customerPhone;
    }

    public UUID getCustomerUserId() {
        return customerUserId;
    }

    String getManageTokenHash() {
        return manageTokenHash;
    }
}
