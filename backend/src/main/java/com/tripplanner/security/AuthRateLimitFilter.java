package com.tripplanner.security;

import com.tripplanner.config.SecurityProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Collections;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Sliding-window rate limiter for credential endpoints (brute force, credential stuffing,
 * password spraying and authentication DoS).
 *
 * <p>Two deliberate hardening choices:
 * <ul>
 *   <li>{@code X-Forwarded-For} is only honoured when the deployment declares that it sits behind
 *       a trusted proxy. Otherwise any client could rotate the header to reset its own counter.</li>
 *   <li>The counter map is bounded with LRU eviction so a distributed attack cannot grow it until
 *       the JVM runs out of memory.</li>
 * </ul>
 *
 * <p>This is per-instance state. A horizontally scaled deployment needs a shared limiter
 * (gateway/WAF or Redis) — see the security report.
 */
@Component
public class AuthRateLimitFilter extends OncePerRequestFilter {

    private static final int MAX_TRACKED_CLIENTS = 20_000;

    private static final String[] LIMITED_PATHS = {
            "/api/auth/login",
            "/api/auth/register",
            "/api/auth/google",
            "/api/auth/me/password",
            "/api/auth/me/google",
            "/api/auth/password/",
            "/api/public/",
    };

    private final SecurityProperties properties;
    private final SecurityAuditLogger audit;

    /** Access-ordered LRU of client key to recent request timestamps. */
    private final Map<String, Deque<Long>> hits;

    public AuthRateLimitFilter(SecurityProperties properties, SecurityAuditLogger audit) {
        this.properties = properties;
        this.audit = audit;
        this.hits = Collections.synchronizedMap(new LinkedHashMap<>(256, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, Deque<Long>> eldest) {
                return size() > MAX_TRACKED_CLIENTS;
            }
        });
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        for (String limited : LIMITED_PATHS) {
            if (path.startsWith(limited)) {
                return false;
            }
        }
        return true;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String key = clientKey(request) + "|" + request.getRequestURI();
        long windowMs = Math.max(1_000L, properties.getAuthRateLimitWindowSeconds() * 1_000L);
        int maxRequests = Math.max(1, properties.getAuthRateLimitRequests());
        long now = Instant.now().toEpochMilli();

        Deque<Long> times = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        boolean blocked;
        synchronized (times) {
            while (!times.isEmpty() && now - times.peekFirst() > windowMs) {
                times.pollFirst();
            }
            blocked = times.size() >= maxRequests;
            if (!blocked) {
                times.addLast(now);
            }
        }

        if (blocked) {
            audit.rateLimited(request, clientKey(request));
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(windowMs / 1000));
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write("{\"message\":\"Too many attempts. Please wait and try again.\"}");
            return;
        }

        filterChain.doFilter(request, response);
    }

    /** Drops all counters. Used by tests and available for an operational reset. */
    public void clear() {
        hits.clear();
    }

    private String clientKey(HttpServletRequest request) {
        if (properties.isTrustProxyHeaders()) {
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isBlank()) {
                // Left-most entry is the original client as written by the trusted proxy.
                return forwarded.split(",")[0].trim();
            }
        }
        return request.getRemoteAddr();
    }
}
