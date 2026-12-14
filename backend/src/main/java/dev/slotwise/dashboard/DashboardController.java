package dev.slotwise.dashboard;

import dev.slotwise.dashboard.DashboardService.Dashboard;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class DashboardController {

    private final DashboardService dashboard;

    DashboardController(DashboardService dashboard) {
        this.dashboard = dashboard;
    }

    @GetMapping("/api/v1/business/dashboard")
    Dashboard dashboard() {
        return dashboard.build();
    }
}
