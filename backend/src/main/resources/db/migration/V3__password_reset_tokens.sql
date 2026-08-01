-- Password reset tokens.
--
-- Only the SHA-256 hash of a token is stored. The raw value exists in the delivered email and
-- nowhere else, so read access to this table does not yield a usable reset link.

CREATE TABLE password_reset_tokens (
    id         varchar(255) NOT NULL,
    user_id    varchar(255) NOT NULL,
    -- Hex-encoded SHA-256 of the raw token: fixed 64 characters.
    token_hash varchar(64) NOT NULL,
    expires_at timestamp(6) with time zone NOT NULL,
    -- Set the moment a token is redeemed; a non-null value makes it permanently unusable.
    used_at    timestamp(6) with time zone,
    created_at timestamp(6) with time zone NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT password_reset_tokens_user_fk
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- Redemption looks the token up by hash; uniqueness also stops a collision from ever matching
-- two accounts.
CREATE UNIQUE INDEX password_reset_tokens_hash_uk ON password_reset_tokens (token_hash);

-- Issuing a new token invalidates the account's outstanding ones, and the throttle counts recent
-- requests per account; both scan by user.
CREATE INDEX password_reset_tokens_user_idx ON password_reset_tokens (user_id, created_at DESC);

-- Supports purging expired rows.
CREATE INDEX password_reset_tokens_expires_idx ON password_reset_tokens (expires_at);
