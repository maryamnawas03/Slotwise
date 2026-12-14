package dev.slotwise.live;

import static org.assertj.core.api.Assertions.assertThat;

import dev.slotwise.TestcontainersConfiguration;
import dev.slotwise.shared.AvailabilityChanged;
import dev.slotwise.support.CleanDatabase;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Iterator;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;

/** A real HTTP server, because Server-Sent Events only make sense over a live connection. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
@ExtendWith(CleanDatabase.class)
class LiveUpdatesTest {

    @LocalServerPort
    int port;

    @Autowired
    JdbcClient jdbc;

    @Autowired
    LiveUpdates updates;

    @Autowired
    ApplicationEventPublisher events;

    @Test
    void tellsOpenPagesWhenTheirBusinessChanges() throws Exception {
        jdbc.sql("insert into businesses (slug, name, time_zone, currency) values ('salon', 'Salon', 'Asia/Colombo', 'LKR')")
                .update();
        HttpClient client = HttpClient.newHttpClient();
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/public/businesses/salon/events"))
                .header("Accept", "text/event-stream")
                .timeout(Duration.ofSeconds(10))
                .build();

        HttpResponse<Stream<String>> response = client.send(request, HttpResponse.BodyHandlers.ofLines());
        assertThat(response.statusCode()).isEqualTo(200);
        Iterator<String> lines = response.body().iterator();
        assertThat(lines.next()).isEqualTo(":connected");
        waitForListener("salon");

        events.publishEvent(new AvailabilityChanged("other-business"));
        events.publishEvent(new AvailabilityChanged("salon"));

        assertThat(nextEvent(lines)).isEqualTo("event:changed");
        assertThat(lines.next()).isEqualTo("data: salon");
        response.body().close();
    }

    @Test
    void closesOpenStreamsWhenStopping() {
        LiveUpdates standalone = new LiveUpdates();
        standalone.start();
        standalone.subscribe("salon");

        standalone.stop();

        assertThat(standalone.listeners("salon")).isZero();
        assertThat(standalone.isRunning()).isFalse();
    }

    @Test
    void refusesAnUnknownBusiness() throws Exception {
        HttpResponse<String> response = HttpClient.newHttpClient().send(
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/public/businesses/nope/events")).build(),
                HttpResponse.BodyHandlers.ofString());

        assertThat(response.statusCode()).isEqualTo(404);
    }

    private void waitForListener(String slug) throws InterruptedException {
        for (int attempt = 0; attempt < 50 && updates.listeners(slug) == 0; attempt++) {
            TimeUnit.MILLISECONDS.sleep(20);
        }
    }

    private static String nextEvent(Iterator<String> lines) {
        String line = lines.next();
        while (line.isBlank()) {
            line = lines.next();
        }
        return line;
    }
}
