package com.tripplanner;

import com.tripplanner.config.DotEnvLoader;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class TripPlannerApplication {
    public static void main(String[] args) {
        DotEnvLoader.load();
        SpringApplication.run(TripPlannerApplication.class, args);
    }
}
