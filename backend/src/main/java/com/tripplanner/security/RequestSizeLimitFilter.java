package com.tripplanner.security;

import com.tripplanner.config.SecurityProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;

/**
 * Rejects oversized request bodies before they are buffered or parsed.
 *
 * <p>Tomcat does not cap JSON body size by default, so without this a single request could be used
 * to exhaust heap or CPU (memory-based DoS, deeply nested JSON parsing).
 *
 * <p>The declared {@code Content-Length} is checked up front, but it is only a claim: a chunked
 * request declares none. The body stream is therefore also wrapped so that reading past the limit
 * fails with {@link RequestBodyTooLargeException}, which the exception handler maps to 413.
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

        chain.doFilter(max > 0 ? new LimitedBodyRequest(request, max) : request, response);
    }

    /** Thrown when a request body turns out to be larger than the configured limit while read. */
    public static class RequestBodyTooLargeException extends IOException {
        public RequestBodyTooLargeException() {
            super("Request body is too large.");
        }
    }

    private static final class LimitedBodyRequest extends HttpServletRequestWrapper {
        private final long max;
        private ServletInputStream stream;
        private BufferedReader reader;

        LimitedBodyRequest(HttpServletRequest request, long max) {
            super(request);
            this.max = max;
        }

        @Override
        public ServletInputStream getInputStream() throws IOException {
            if (reader != null) {
                throw new IllegalStateException("getReader() has already been called");
            }
            if (stream == null) {
                stream = new LimitedInputStream(super.getInputStream(), max);
            }
            return stream;
        }

        @Override
        public BufferedReader getReader() throws IOException {
            if (reader == null) {
                if (stream != null) {
                    throw new IllegalStateException("getInputStream() has already been called");
                }
                String encoding = getCharacterEncoding();
                Charset charset = encoding != null ? Charset.forName(encoding) : StandardCharsets.UTF_8;
                reader = new BufferedReader(new InputStreamReader(
                        new LimitedInputStream(super.getInputStream(), max), charset));
            }
            return reader;
        }
    }

    private static final class LimitedInputStream extends ServletInputStream {
        private final ServletInputStream delegate;
        private final long max;
        private long read;

        LimitedInputStream(ServletInputStream delegate, long max) {
            this.delegate = delegate;
            this.max = max;
        }

        private void count(long n) throws RequestBodyTooLargeException {
            if (n > 0) {
                read += n;
                if (read > max) {
                    throw new RequestBodyTooLargeException();
                }
            }
        }

        @Override
        public int read() throws IOException {
            int b = delegate.read();
            if (b >= 0) count(1);
            return b;
        }

        @Override
        public int read(byte[] b, int off, int len) throws IOException {
            int n = delegate.read(b, off, len);
            count(n);
            return n;
        }

        @Override
        public boolean isFinished() {
            return delegate.isFinished();
        }

        @Override
        public boolean isReady() {
            return delegate.isReady();
        }

        @Override
        public void setReadListener(ReadListener listener) {
            delegate.setReadListener(listener);
        }
    }
}
