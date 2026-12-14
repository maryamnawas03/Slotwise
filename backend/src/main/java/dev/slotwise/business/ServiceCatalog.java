package dev.slotwise.business;

import dev.slotwise.auth.Role;
import dev.slotwise.business.SetupApi.ServiceInput;
import dev.slotwise.business.SetupApi.ServiceView;
import dev.slotwise.shared.AvailabilityChanged;
import dev.slotwise.shared.ProblemException;
import java.util.List;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.annotation.Transactional;

@org.springframework.stereotype.Service
class ServiceCatalog {

    private final Members members;
    private final ServiceRepository services;
    private final StaffRepository staff;
    private final ApplicationEventPublisher events;

    ServiceCatalog(
            Members members, ServiceRepository services, StaffRepository staff, ApplicationEventPublisher events) {
        this.members = members;
        this.services = services;
        this.staff = staff;
        this.events = events;
    }

    @Transactional(readOnly = true)
    List<ServiceView> list() {
        UUID businessId = members.require(Role.OWNER, Role.STAFF).business().getId();
        return services.findByBusinessIdOrderByCreatedAt(businessId).stream()
                .map(ServiceView::of)
                .toList();
    }

    @Transactional
    ServiceView create(ServiceInput input) {
        Business business = members.require(Role.OWNER).business();
        Service service = new Service(business.getId());
        service.update(input.name().trim(), input.description().trim(), input.durationMin(), input.price());
        return save(business, services.save(service), input);
    }

    @Transactional
    ServiceView update(UUID id, ServiceInput input) {
        Business business = members.require(Role.OWNER).business();
        Service service = find(id, business);
        return save(business, service, input);
    }

    /** Existing bookings keep their own copy of the name, length and price. */
    @Transactional
    void delete(UUID id) {
        Business business = members.require(Role.OWNER).business();
        Service service = find(id, business);
        staff.findByBusinessIdOrderByCreatedAt(business.getId())
                .forEach(member -> member.offer(service.getId(), false));
        services.delete(service);
        events.publishEvent(new AvailabilityChanged(business.getSlug()));
    }

    private ServiceView save(Business business, Service service, ServiceInput input) {
        service.update(input.name().trim(), input.description().trim(), input.durationMin(), input.price());
        // Staff ids from another business are ignored, the same as the mock API.
        staff.findByBusinessIdOrderByCreatedAt(business.getId())
                .forEach(member -> member.offer(service.getId(), input.staffIds().contains(member.getId())));
        events.publishEvent(new AvailabilityChanged(business.getSlug()));
        return ServiceView.of(service);
    }

    private Service find(UUID id, Business business) {
        return services.findByIdAndBusinessId(id, business.getId())
                .orElseThrow(() -> ProblemException.notFound("service"));
    }
}
