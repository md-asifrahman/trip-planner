package com.tripplanner.config;

import com.tripplanner.security.AuthRateLimitFilter;
import com.tripplanner.security.JsonAuthenticationEntryPoint;
import com.tripplanner.security.JwtAuthFilter;
import com.tripplanner.security.RequestSizeLimitFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;
    private final AuthRateLimitFilter authRateLimitFilter;
    private final RequestSizeLimitFilter requestSizeLimitFilter;
    private final JsonAuthenticationEntryPoint authenticationEntryPoint;
    private final SecurityProperties securityProperties;
    private final List<String> allowedOrigins;

    public SecurityConfig(
            JwtAuthFilter jwtAuthFilter,
            AuthRateLimitFilter authRateLimitFilter,
            RequestSizeLimitFilter requestSizeLimitFilter,
            JsonAuthenticationEntryPoint authenticationEntryPoint,
            SecurityProperties securityProperties,
            @Value("${app.cors.allowed-origins}") String allowedOrigins) {
        this.jwtAuthFilter = jwtAuthFilter;
        this.authRateLimitFilter = authRateLimitFilter;
        this.requestSizeLimitFilter = requestSizeLimitFilter;
        this.authenticationEntryPoint = authenticationEntryPoint;
        this.securityProperties = securityProperties;
        this.allowedOrigins = parseOrigins(allowedOrigins);
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            // Authentication is carried in the Authorization header, never in an ambient cookie,
            // so there is no CSRF-able credential for a cross-site form to leverage. Cookie-based
            // auth must not be introduced without re-enabling CSRF protection.
            .csrf(csrf -> csrf.disable())
            .cors(Customizer.withDefaults())
            .httpBasic(basic -> basic.disable())
            .formLogin(form -> form.disable())
            .logout(logout -> logout.disable())
            .anonymous(Customizer.withDefaults())
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(ex -> ex
                    .authenticationEntryPoint(authenticationEntryPoint)
                    .accessDeniedHandler(authenticationEntryPoint)
            )
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers(
                        "/api/auth/login",
                        "/api/auth/register",
                        "/api/auth/google",
                        "/api/auth/config",
                        // Reset is by definition reached without a session; the emailed token is
                        // the credential. Rate limited by AuthRateLimitFilter.
                        "/api/auth/password/forgot",
                        "/api/auth/password/reset").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/settings/defaults").permitAll()
                .requestMatchers("/api/health").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/public/**").permitAll()
                // STOMP CONNECT is authenticated by StompAuthChannelInterceptor.
                .requestMatchers("/ws/**").permitAll()
                // Defence in depth: AdminService also re-checks the super-admin flag.
                .requestMatchers("/api/admin/**").hasRole("SUPER_ADMIN")
                .anyRequest().authenticated()
            )
            .headers(headers -> headers
                .frameOptions(frame -> frame.deny())
                .contentTypeOptions(Customizer.withDefaults())
                .referrerPolicy(r -> r.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER))
                .contentSecurityPolicy(csp -> csp.policyDirectives(
                        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"))
                .permissionsPolicyHeader(p -> p.policy("geolocation=(), camera=(), microphone=(), payment=()"))
                .cacheControl(Customizer.withDefaults())
                .httpStrictTransportSecurity(hsts -> hsts
                        .includeSubDomains(true)
                        .maxAgeInSeconds(31_536_000)
                        // Only advertise HSTS where TLS is actually terminated, otherwise a
                        // local HTTP dev origin would be pinned to HTTPS in the browser.
                        .requestMatcher(request -> securityProperties.isProduction())
                )
            )
            .addFilterBefore(requestSizeLimitFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(authRateLimitFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        // OWASP-recommended bcrypt work factor; verification is constant-time inside the encoder.
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        // Explicit origin allowlist only: never a wildcard, and never a reflected Origin.
        config.setAllowedOrigins(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of(
                HttpHeaders.AUTHORIZATION,
                HttpHeaders.CONTENT_TYPE,
                HttpHeaders.ACCEPT,
                "X-Request-Id"));
        config.setExposedHeaders(List.of("X-Request-Id"));
        config.setAllowCredentials(false);
        config.setMaxAge(600L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    List<String> corsAllowedOrigins() {
        return allowedOrigins;
    }

    private static List<String> parseOrigins(String raw) {
        List<String> origins = Arrays.stream(String.valueOf(raw).split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
        if (origins.isEmpty()) {
            throw new IllegalStateException("CLIENT_ORIGIN must list at least one allowed origin");
        }
        if (origins.contains("*")) {
            throw new IllegalStateException("CLIENT_ORIGIN must not be '*'; list exact origins instead");
        }
        return origins;
    }
}
