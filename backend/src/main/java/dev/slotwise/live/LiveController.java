package dev.slotwise.live;

import dev.slotwise.business.BusinessRepository;
import dev.slotwise.shared.ProblemException;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
class LiveController {

    private final LiveUpdates updates;
    private final BusinessRepository businesses;

    LiveController(LiveUpdates updates, BusinessRepository businesses) {
        this.updates = updates;
        this.businesses = businesses;
    }

    @GetMapping(path = "/api/v1/public/businesses/{slug}/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    SseEmitter events(@PathVariable String slug) {
        if (!businesses.existsBySlug(slug)) {
            throw ProblemException.notFound("business");
        }
        return updates.subscribe(slug);
    }
}
