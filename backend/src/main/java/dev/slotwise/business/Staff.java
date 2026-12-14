package dev.slotwise.business;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

/** A person customers can book. */
@Entity
@Table(name = "staff")
public class Staff {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID businessId;
    private String name;
    private String title;

    @ElementCollection
    @CollectionTable(name = "staff_services", joinColumns = @JoinColumn(name = "staff_id"))
    @Column(name = "service_id")
    private Set<UUID> serviceIds = new HashSet<>();

    @ElementCollection
    @CollectionTable(name = "working_hours", joinColumns = @JoinColumn(name = "staff_id"))
    private List<WorkingWindow> hours = new ArrayList<>();

    @CreationTimestamp
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    protected Staff() {}

    public Staff(UUID businessId) {
        this.businessId = businessId;
    }

    public void update(String name, String title, Set<UUID> serviceIds) {
        this.name = name;
        this.title = title;
        this.serviceIds.clear();
        this.serviceIds.addAll(serviceIds);
    }

    public void setHours(List<WorkingWindow> hours) {
        this.hours.clear();
        this.hours.addAll(hours);
    }

    public void offer(UUID serviceId, boolean offered) {
        if (offered) {
            serviceIds.add(serviceId);
        } else {
            serviceIds.remove(serviceId);
        }
    }

    /** Windows for one ISO weekday (1 = Monday), earliest first. */
    public List<WorkingWindow> windowsOn(int weekday) {
        return hours.stream()
                .filter(window -> window.weekday() == weekday)
                .sorted(Comparator.comparing(WorkingWindow::start))
                .toList();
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

    public String getTitle() {
        return title;
    }

    public Set<UUID> getServiceIds() {
        return serviceIds;
    }

    public boolean offers(UUID serviceId) {
        return serviceIds.contains(serviceId);
    }
}
