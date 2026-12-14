package dev.slotwise.business;

import dev.slotwise.business.SetupApi.BusinessInput;
import dev.slotwise.business.SetupApi.ServiceInput;
import dev.slotwise.business.SetupApi.ServiceView;
import dev.slotwise.business.SetupApi.StaffInput;
import dev.slotwise.business.SetupApi.StaffView;
import dev.slotwise.business.SetupApi.TimeOffInput;
import dev.slotwise.business.SetupApi.TimeOffView;
import dev.slotwise.business.SetupApi.WorkingDay;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Everything an owner sets up before taking bookings. Staff can read it and edit their own hours. */
@RestController
@RequestMapping("/api/v1/business")
class SetupController {

    private final BusinessSettings settings;
    private final ServiceCatalog services;
    private final StaffDirectory staff;
    private final TimeOffCalendar timeOff;

    SetupController(
            BusinessSettings settings, ServiceCatalog services, StaffDirectory staff, TimeOffCalendar timeOff) {
        this.settings = settings;
        this.services = services;
        this.staff = staff;
        this.timeOff = timeOff;
    }

    @GetMapping
    BusinessView business() {
        return settings.get();
    }

    @PutMapping
    BusinessView updateBusiness(@Valid @RequestBody BusinessInput input) {
        return settings.update(input);
    }

    @GetMapping("/services")
    List<ServiceView> services() {
        return services.list();
    }

    @PostMapping("/services")
    @ResponseStatus(HttpStatus.CREATED)
    ServiceView createService(@Valid @RequestBody ServiceInput input) {
        return services.create(input);
    }

    @PutMapping("/services/{id}")
    ServiceView updateService(@PathVariable UUID id, @Valid @RequestBody ServiceInput input) {
        return services.update(id, input);
    }

    @DeleteMapping("/services/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteService(@PathVariable UUID id) {
        services.delete(id);
    }

    @GetMapping("/staff")
    List<StaffView> staff() {
        return staff.list();
    }

    @PostMapping("/staff")
    @ResponseStatus(HttpStatus.CREATED)
    StaffView createStaff(@Valid @RequestBody StaffInput input) {
        return staff.create(input);
    }

    @PutMapping("/staff/{id}")
    StaffView updateStaff(@PathVariable UUID id, @Valid @RequestBody StaffInput input) {
        return staff.update(id, input);
    }

    @DeleteMapping("/staff/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteStaff(@PathVariable UUID id) {
        staff.delete(id);
    }

    @PutMapping("/staff/{id}/hours")
    StaffView setHours(@PathVariable UUID id, @RequestBody List<WorkingDay> week) {
        return staff.setHours(id, week);
    }

    @GetMapping("/time-off")
    List<TimeOffView> timeOff() {
        return timeOff.list();
    }

    @PostMapping("/staff/{id}/time-off")
    @ResponseStatus(HttpStatus.CREATED)
    TimeOffView createTimeOff(@PathVariable UUID id, @Valid @RequestBody TimeOffInput input) {
        return timeOff.create(id, input);
    }

    @DeleteMapping("/time-off/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteTimeOff(@PathVariable UUID id) {
        timeOff.delete(id);
    }
}
