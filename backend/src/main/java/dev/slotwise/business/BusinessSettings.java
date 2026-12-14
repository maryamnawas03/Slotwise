package dev.slotwise.business;

import dev.slotwise.auth.Role;
import dev.slotwise.business.SetupApi.BusinessInput;
import dev.slotwise.shared.AvailabilityChanged;
import dev.slotwise.shared.ProblemException;
import java.time.DateTimeException;
import java.time.ZoneId;
import java.util.Locale;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class BusinessSettings {

    private final Members members;
    private final ApplicationEventPublisher events;

    BusinessSettings(Members members, ApplicationEventPublisher events) {
        this.members = members;
        this.events = events;
    }

    @Transactional(readOnly = true)
    BusinessView get() {
        return BusinessView.of(members.require(Role.OWNER, Role.STAFF).business());
    }

    @Transactional
    BusinessView update(BusinessInput input) {
        Business business = members.require(Role.OWNER).business();
        String currency = input.currency().toUpperCase(Locale.ROOT);
        if (!currency.matches("[A-Z]{3}")) {
            throw ProblemException.invalid("Choose a currency");
        }
        business.update(
                input.name().trim(),
                input.tagline().trim(),
                input.address().trim(),
                input.phone().trim(),
                zone(input.timeZone()),
                currency,
                input.cancellationNoticeHours());
        events.publishEvent(new AvailabilityChanged(business.getSlug()));
        return BusinessView.of(business);
    }

    private static String zone(String timeZone) {
        try {
            return ZoneId.of(timeZone).getId();
        } catch (DateTimeException invalid) {
            throw ProblemException.invalid("Choose a time zone");
        }
    }
}
