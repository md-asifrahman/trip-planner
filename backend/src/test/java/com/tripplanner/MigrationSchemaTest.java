package com.tripplanner;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Runs the real Flyway migrations against PostgreSQL and then lets Hibernate validate the entity
 * mapping against the resulting schema, exactly as production starts up.
 *
 * <p>The rest of the suite builds its schema from the entities on H2, so without this test a
 * migration that fails on PostgreSQL, or an entity change with no matching migration, would only
 * be discovered on deploy. It needs an empty PostgreSQL database, given as
 * {@code MIGRATION_TEST_DB_URL} (with {@code MIGRATION_TEST_DB_USERNAME} and
 * {@code MIGRATION_TEST_DB_PASSWORD}); CI provides one, and locally:
 *
 * <pre>
 *   createdb wanderly_migration_test
 *   MIGRATION_TEST_DB_URL=jdbc:postgresql://localhost:5432/wanderly_migration_test \
 *     mvn test -Dtest=MigrationSchemaTest
 * </pre>
 *
 * The database is cleaned before migrating, so never point it at one holding data.
 */
@SpringBootTest
@ActiveProfiles("test")
@EnabledIfEnvironmentVariable(named = "MIGRATION_TEST_DB_URL", matches = "jdbc:postgresql:.+")
class MigrationSchemaTest {

    @DynamicPropertySource
    static void postgres(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> System.getenv("MIGRATION_TEST_DB_URL"));
        registry.add("spring.datasource.username",
                () -> envOr("MIGRATION_TEST_DB_USERNAME", System.getProperty("user.name")));
        registry.add("spring.datasource.password", () -> envOr("MIGRATION_TEST_DB_PASSWORD", ""));
        registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
        registry.add("spring.jpa.properties.hibernate.dialect", () -> "org.hibernate.dialect.PostgreSQLDialect");
        // Production settings: Flyway owns the schema and Hibernate only checks it.
        registry.add("spring.flyway.enabled", () -> "true");
        registry.add("spring.flyway.clean-disabled", () -> "false");
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
    }

    private static String envOr(String name, String fallback) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? fallback : value;
    }

    @Autowired private Flyway flyway;

    @Test
    @DisplayName("every migration applies to PostgreSQL and the entities match the resulting schema")
    void migrationsMatchTheEntityMapping() {
        // The context only started if Flyway migrated and ddl-auto=validate accepted the schema.
        // Re-running from empty proves the migrations apply cleanly, not just that a stale
        // schema from an earlier run happened to validate.
        flyway.clean();
        var result = flyway.migrate();
        assertThat(result.success).isTrue();
        assertThat(flyway.info().pending()).isEmpty();
        var all = flyway.info().all();
        assertThat(all).isNotEmpty();
        // The newest migration on the classpath is the one now applied.
        assertThat(flyway.info().current().getVersion())
                .isEqualTo(all[all.length - 1].getVersion());
    }
}
