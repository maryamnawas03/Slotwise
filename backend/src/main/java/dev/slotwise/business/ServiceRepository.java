package dev.slotwise.business;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ServiceRepository extends JpaRepository<Service, UUID> {

    List<Service> findByBusinessIdOrderByCreatedAt(UUID businessId);

    Optional<Service> findByIdAndBusinessId(UUID id, UUID businessId);
}
