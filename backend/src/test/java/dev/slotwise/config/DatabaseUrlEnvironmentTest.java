package dev.slotwise.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.core.env.MapPropertySource;
import org.springframework.mock.env.MockEnvironment;

class DatabaseUrlEnvironmentTest {

    @Test
    void turnsNeonConnectionStringIntoDataSourceSettings() {
        Map<String, Object> properties = DatabaseUrlEnvironment.toDataSource(
                "postgresql://neondb_owner:p%40ss+w@ep-cool-1234.eu-central-1.aws.neon.tech/neondb"
                        + "?sslmode=require&channel_binding=require");

        assertThat(properties)
                .containsEntry("spring.datasource.url",
                        "jdbc:postgresql://ep-cool-1234.eu-central-1.aws.neon.tech/neondb"
                                + "?sslmode=require&channel_binding=require")
                .containsEntry("spring.datasource.username", "neondb_owner")
                .containsEntry("spring.datasource.password", "p@ss+w");
    }

    @Test
    void keepsAnExplicitPort() {
        assertThat(DatabaseUrlEnvironment.toDataSource("postgres://me:pw@db.example:6543/app"))
                .containsEntry("spring.datasource.url", "jdbc:postgresql://db.example:6543/app");
    }

    @Test
    void rejectsOtherSchemes() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> DatabaseUrlEnvironment.toDataSource("mysql://me:pw@db/app"));
    }

    @Test
    void overridesTheDefaultsOnlyWhenSet() {
        MockEnvironment environment = new MockEnvironment()
                .withProperty("spring.datasource.url", "jdbc:postgresql://localhost:5432/slotwise");
        new DatabaseUrlEnvironment().postProcessEnvironment(environment, new SpringApplication());
        assertThat(environment.getProperty("spring.datasource.url"))
                .isEqualTo("jdbc:postgresql://localhost:5432/slotwise");

        environment.getPropertySources().addFirst(new MapPropertySource("host",
                Map.of("DATABASE_URL", "postgresql://u:p@neon.example/db?sslmode=require")));
        new DatabaseUrlEnvironment().postProcessEnvironment(environment, new SpringApplication());
        assertThat(environment.getProperty("spring.datasource.url"))
                .isEqualTo("jdbc:postgresql://neon.example/db?sslmode=require");
        assertThat(environment.getProperty("spring.datasource.username")).isEqualTo("u");
    }
}
