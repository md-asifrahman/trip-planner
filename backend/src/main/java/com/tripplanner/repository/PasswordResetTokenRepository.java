package com.tripplanner.repository;

import com.tripplanner.model.PasswordResetToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, String> {

    /** Lookup is by hash: the raw token is never stored, so it cannot be queried directly. */
    Optional<PasswordResetToken> findByTokenHash(String tokenHash);

    /** Throttle input: how many tokens this account has been issued recently. */
    @Query("""
            SELECT COUNT(t) FROM PasswordResetToken t
            WHERE t.user.id = :userId AND t.createdAt > :since
            """)
    long countRecentForUser(@Param("userId") String userId, @Param("since") Instant since);

    /**
     * Invalidates every outstanding token for an account. Called both when a new one is issued and
     * when one is redeemed, so only ever a single link works at a time.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE PasswordResetToken t SET t.usedAt = :now
            WHERE t.user.id = :userId AND t.usedAt IS NULL
            """)
    int invalidateOutstandingForUser(@Param("userId") String userId, @Param("now") Instant now);

    /** Housekeeping: expired rows carry no value once past their window. */
    @Modifying
    @Query("DELETE FROM PasswordResetToken t WHERE t.expiresAt < :cutoff")
    int deleteExpiredBefore(@Param("cutoff") Instant cutoff);

    /** Removes an account's reset tokens; used when the account itself is deleted. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("DELETE FROM PasswordResetToken t WHERE t.user.id = :userId")
    int deleteAllByUserId(@Param("userId") String userId);
}
