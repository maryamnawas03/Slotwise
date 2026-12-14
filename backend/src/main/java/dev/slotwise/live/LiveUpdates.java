package dev.slotwise.live;

import dev.slotwise.shared.AvailabilityChanged;
import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.context.SmartLifecycle;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Server-Sent Events per business. When anything changes free slots, every open booking page for
 * that business is told to refetch, so a slot disappears for everyone as soon as it is booked.
 * Only a "changed" signal is sent, never booking details, because the stream is public.
 */
@Component
public class LiveUpdates implements SmartLifecycle {

    /** Browsers reconnect on their own, so a stream can safely end after a while. */
    static final Duration STREAM_LIFETIME = Duration.ofMinutes(30);

    private final Map<String, Set<SseEmitter>> streams = new ConcurrentHashMap<>();
    private volatile boolean running;

    SseEmitter subscribe(String slug) {
        SseEmitter emitter = new SseEmitter(STREAM_LIFETIME.toMillis());
        Set<SseEmitter> listeners = streams.computeIfAbsent(slug, key -> ConcurrentHashMap.newKeySet());
        listeners.add(emitter);
        Runnable remove = () -> listeners.remove(emitter);
        emitter.onCompletion(remove);
        emitter.onTimeout(remove);
        emitter.onError(error -> remove.run());
        send(slug, emitter, SseEmitter.event().comment("connected"));
        return emitter;
    }

    /** After commit, so nobody refetches before the change is visible. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    void on(AvailabilityChanged change) {
        streams.getOrDefault(change.slug(), Set.of())
                .forEach(emitter -> send(change.slug(), emitter, SseEmitter.event().name("changed").data(change.slug())));
    }

    /** Free hosts close idle connections, so every open stream gets a comment now and then. */
    @Scheduled(fixedRate = 25_000)
    void heartbeat() {
        streams.forEach((slug, listeners) ->
                listeners.forEach(emitter -> send(slug, emitter, SseEmitter.event().comment("ping"))));
    }

    @Override
    public void start() {
        running = true;
    }

    /**
     * Ends every open stream before the web server's graceful shutdown starts waiting for
     * requests to finish, so a restart is not held up by idle booking pages.
     */
    @Override
    public void stop() {
        running = false;
        streams.values().forEach(listeners -> listeners.forEach(SseEmitter::complete));
        streams.clear();
    }

    @Override
    public boolean isRunning() {
        return running;
    }

    int listeners(String slug) {
        return streams.getOrDefault(slug, Set.of()).size();
    }

    private void send(String slug, SseEmitter emitter, SseEmitter.SseEventBuilder event) {
        try {
            emitter.send(event);
        } catch (IOException | IllegalStateException gone) {
            streams.getOrDefault(slug, Set.of()).remove(emitter);
            emitter.completeWithError(gone);
        }
    }
}
