package com.tripplanner.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

/**
 * Issues and validates access tokens.
 *
 * <p>Hardening notes:
 * <ul>
 *   <li>Only HMAC-SHA is accepted: the parser is bound to a {@link SecretKey}, so {@code none}
 *       and asymmetric algorithm-confusion variants are rejected before claims are read.</li>
 *   <li>Issuer, audience and a {@code typ} claim are required, so a token minted for another
 *       deployment or purpose cannot be replayed here.</li>
 *   <li>{@code sv} carries the account's session epoch so password changes and forced sign-out
 *       can invalidate tokens that were already issued.</li>
 * </ul>
 */
@Component
public class JwtService {

    /** Distinguishes access tokens from any other token type added later. */
    public static final String TOKEN_TYPE_ACCESS = "access";

    private static final int MIN_SECRET_BYTES = 32;
    private static final Duration CLOCK_SKEW = Duration.ofSeconds(30);

    private final SecretKey key;
    private final long expirationMs;
    private final String issuer;
    private final String audience;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms}") long expirationMs,
            @Value("${app.jwt.issuer}") String issuer,
            @Value("${app.jwt.audience}") String audience) {
        byte[] secretBytes = secret == null ? new byte[0] : secret.getBytes(StandardCharsets.UTF_8);
        if (secretBytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "JWT_SECRET must be at least " + MIN_SECRET_BYTES + " bytes (256 bits) of high-entropy data");
        }
        if (expirationMs <= 0) {
            throw new IllegalStateException("JWT_EXPIRATION_MS must be positive");
        }
        if (issuer == null || issuer.isBlank() || audience == null || audience.isBlank()) {
            throw new IllegalStateException("app.jwt.issuer and app.jwt.audience must be configured");
        }
        this.key = Keys.hmacShaKeyFor(secretBytes);
        this.expirationMs = expirationMs;
        this.issuer = issuer.trim();
        this.audience = audience.trim();
    }

    /**
     * @param sessionEpochMs the account's current session epoch; tokens issued before a later
     *                       epoch are rejected by {@link #parseAccessToken(String)} callers.
     */
    public String generateAccessToken(String userId, long sessionEpochMs) {
        Instant now = Instant.now();
        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(userId)
                .issuer(issuer)
                .audience().add(audience).and()
                .claim("typ", TOKEN_TYPE_ACCESS)
                .claim("sv", sessionEpochMs)
                .issuedAt(Date.from(now))
                .notBefore(Date.from(now))
                .expiration(Date.from(now.plusMillis(expirationMs)))
                .signWith(key)
                .compact();
    }

    /**
     * Fully validates signature, issuer, audience, lifetime and token type.
     *
     * @throws JwtException if the token is not a currently valid access token for this deployment
     */
    public Claims parseAccessToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(key)
                .requireIssuer(issuer)
                .requireAudience(audience)
                .require("typ", TOKEN_TYPE_ACCESS)
                .clockSkewSeconds(CLOCK_SKEW.toSeconds())
                .build()
                .parseSignedClaims(token)
                .getPayload();
        if (claims.getSubject() == null || claims.getSubject().isBlank()) {
            throw new JwtException("Token is missing a subject");
        }
        return claims;
    }

    /** Session epoch the token was minted against, or 0 when the claim is absent. */
    public long getSessionEpoch(Claims claims) {
        Object value = claims.get("sv");
        if (value instanceof Number number) {
            return number.longValue();
        }
        return 0L;
    }
}
