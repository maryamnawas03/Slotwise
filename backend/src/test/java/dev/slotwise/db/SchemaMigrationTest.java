package dev.slotwise.db;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.slotwise.TestcontainersConfiguration;
import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * Runs the Flyway migrations against a real Postgres and checks that the database itself
 * enforces the rules. Needs Docker, so it runs in CI and is skipped on a laptop without it.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@Import(TestcontainersConfiguration.class)
@Testcontainers(disabledWithoutDocker = true)
@Transactional
class SchemaMigrationTest {

    @Autowired
    JdbcClient jdbc;

    @Test
    void storesABusinessWithItsServices() {
        UUID businessId = insertBusiness("demo-salon");
        jdbc.sql("insert into services (business_id, name, duration_min, price) values (?, ?, ?, ?)")
                .params(businessId, "Haircut", 45, new BigDecimal("3500.00"))
                .update();

        var row = jdbc.sql("""
                        select b.slot_step_min, b.cancellation_notice_hours, s.description, s.price
                        from services s join businesses b on b.id = s.business_id
                        where b.id = ?""")
                .param(businessId)
                .query()
                .singleRow();

        assertThat(row)
                .containsEntry("slot_step_min", 15)
                .containsEntry("cancellation_notice_hours", 24)
                .containsEntry("description", "")
                .containsEntry("price", new BigDecimal("3500.00"));
    }

    @Test
    void rejectsADuplicateSlug() {
        insertBusiness("demo-salon");

        assertThatThrownBy(() -> insertBusiness("demo-salon"))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("businesses_slug_key");
    }

    @Test
    void rejectsAServiceOutsideTheAllowedLength() {
        UUID businessId = insertBusiness("demo-salon");

        assertThatThrownBy(() -> jdbc.sql(
                                "insert into services (business_id, name, duration_min) values (?, ?, ?)")
                        .params(businessId, "Marathon", 481)
                        .update())
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("services_duration_range");
    }

    @Test
    void removesServicesWithTheirBusiness() {
        UUID businessId = insertBusiness("demo-salon");
        jdbc.sql("insert into services (business_id, name, duration_min) values (?, ?, ?)")
                .params(businessId, "Beard trim", 30)
                .update();

        jdbc.sql("delete from businesses where id = ?").param(businessId).update();

        assertThat(jdbc.sql("select count(*) from services").query(Long.class).single()).isZero();
    }

    private UUID insertBusiness(String slug) {
        return jdbc.sql("""
                        insert into businesses (slug, name, time_zone, currency)
                        values (?, 'Demo Salon', 'Asia/Colombo', 'LKR') returning id""")
                .param(slug)
                .query(UUID.class)
                .single();
    }
}
