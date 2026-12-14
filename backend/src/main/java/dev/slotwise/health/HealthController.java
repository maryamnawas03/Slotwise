package dev.slotwise.health;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * A cheap liveness check for the host and for the frontend. It does not touch the database, so a
 * sleeping free-tier database never makes the app look down.
 */
@RestController
@RequestMapping("/api/v1/health")
class HealthController {

    record Health(String status) {}

    @GetMapping
    Health health() {
        return new Health("UP");
    }
}
