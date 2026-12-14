package dev.slotwise.business;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.time.LocalTime;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** One stretch of work on a weekday, in the business's wall-clock time. */
@Embeddable
public record WorkingWindow(
        @JdbcTypeCode(SqlTypes.SMALLINT) int weekday,
        @Column(name = "start_time") LocalTime start,
        @Column(name = "end_time") LocalTime end) {}
