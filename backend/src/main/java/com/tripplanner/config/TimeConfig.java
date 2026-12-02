package com.tripplanner.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.ZoneId;

/**
 * The zone used for wall-clock times the server generates itself, such as the date of an expense
 * logged without one or of an advance.
 *
 * <p>Those values are stored without a zone and compared with trip dates the user chose in their
 * own calendar, so they must not follow the host's zone: a host on UTC would date an expense logged
 * early in the morning in Dhaka on the previous day, making it an advance (BUD-09).
 */
@Configuration
public class TimeConfig {

    @Bean
    public Clock appClock(@Value("${app.time-zone:Asia/Dhaka}") String zone) {
        return Clock.system(ZoneId.of(zone));
    }
}
