package dev.slotwise.business;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StaffRepository extends JpaRepository<Staff, UUID> {

    List<Staff> findByBusinessIdOrderByCreatedAt(UUID businessId);

    Optional<Staff> findByIdAndBusinessId(UUID id, UUID businessId);
}
