package com.tripplanner.security;

import com.tripplanner.config.SecurityProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Rejects oversized request bodies before they are buffered or parsed.
 *
 * <p>Tomcat does not cap JSON body size by default, so without this a single request could be used
 * to exhaust heap or CPU (memory-based DoS, deeply nested JSON parsing).
 */
@Component
public class RequestSizeLimitFilter extends OncePerRequestFilter {

    private final SecurityProperties properties;

    public RequestSizeLimitFilter(SecurityProperties properties) {
        this.properties = properties;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        long max = properties.getMaxRequestBytes();
        long declared = request.getContentLengthLong();

        if (max > 0 && declared > max) {
            response.setStatus(HttpStatus.PAYLOAD_TOO_LARGE.value());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write("{\"message\":\"Request body is too large.\"}");
            return;
        }

        chain.doFilter(request, response);
    }
}
