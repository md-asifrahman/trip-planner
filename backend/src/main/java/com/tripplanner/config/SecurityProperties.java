package com.tripplanner.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Deployment-specific security switches. Defaults are the safe (development) values. */
@ConfigurationProperties(prefix = "app.security")
public class SecurityProperties {

    /**
     * Enables production-only assertions and HSTS. Must be true for any internet-facing
     * deployment; keep false for local HTTP development.
     */
    private boolean production = false;

    /**
     * Whether {@code X-Forwarded-For} may be used to identify clients. Only enable when every
     * request provably passes through a reverse proxy that overwrites the header, otherwise
     * clients can spoof it and bypass rate limiting.
     */
    private boolean trustProxyHeaders = false;

    /** Requests allowed per client per window on authentication endpoints. */
    private int authRateLimitRequests = 20;

    /** Rate-limit window in seconds. */
    private long authRateLimitWindowSeconds = 60;

    /** Maximum accepted request body size in bytes (avatar data URLs are the largest payload). */
    private long maxRequestBytes = 2L * 1024 * 1024;

    /**
     * When set, Google sign-in is restricted to accounts in this Workspace domain ({@code hd}
     * claim). Empty means any Google account is accepted.
     */
    private String googleHostedDomain = "";

    public boolean isProduction() { return production; }
    public void setProduction(boolean production) { this.production = production; }

    public boolean isTrustProxyHeaders() { return trustProxyHeaders; }
    public void setTrustProxyHeaders(boolean trustProxyHeaders) { this.trustProxyHeaders = trustProxyHeaders; }

    public int getAuthRateLimitRequests() { return authRateLimitRequests; }
    public void setAuthRateLimitRequests(int authRateLimitRequests) {
        this.authRateLimitRequests = authRateLimitRequests;
    }

    public long getAuthRateLimitWindowSeconds() { return authRateLimitWindowSeconds; }
    public void setAuthRateLimitWindowSeconds(long authRateLimitWindowSeconds) {
        this.authRateLimitWindowSeconds = authRateLimitWindowSeconds;
    }

    public long getMaxRequestBytes() { return maxRequestBytes; }
    public void setMaxRequestBytes(long maxRequestBytes) { this.maxRequestBytes = maxRequestBytes; }

    public String getGoogleHostedDomain() { return googleHostedDomain; }
    public void setGoogleHostedDomain(String googleHostedDomain) { this.googleHostedDomain = googleHostedDomain; }
}
