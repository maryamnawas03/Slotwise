package dev.slotwise.auth;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private String email;
    private String name;
    private String passwordHash;
    private Role role;
    private UUID businessId;
    private UUID staffId;

    @CreationTimestamp
    private Instant createdAt;

    protected User() {}

    public User(String email, String name, String passwordHash, Role role, UUID businessId, UUID staffId) {
        this.email = email;
        this.name = name;
        this.passwordHash = passwordHash;
        this.role = role;
        this.businessId = businessId;
        this.staffId = staffId;
    }

    public UUID getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getName() {
        return name;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public Role getRole() {
        return role;
    }

    public UUID getBusinessId() {
        return businessId;
    }

    public UUID getStaffId() {
        return staffId;
    }
}
