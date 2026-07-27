package com.tripplanner.config;

import io.github.cdimascio.dotenv.Dotenv;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Loads {@code backend/.env} into system properties so Spring can resolve ${VAR} placeholders.
 * Existing real environment variables win, so a platform secret manager always overrides the file.
 *
 * <p>The backend deliberately reads its own file rather than a shared monorepo-root one: server
 * secrets must never be loaded into the frontend's build or runtime environment.
 */
public final class DotEnvLoader {

    private DotEnvLoader() {}

    public static void load() {
        Path envFile = resolveEnvFile();
        if (envFile == null) {
            return;
        }

        Dotenv dotenv = Dotenv.configure()
                .directory(envFile.getParent().toString())
                .filename(envFile.getFileName().toString())
                .ignoreIfMalformed()
                .ignoreIfMissing()
                .load();

        dotenv.entries().forEach(entry -> {
            String key = entry.getKey();
            String value = entry.getValue();
            if (System.getenv(key) == null && System.getProperty(key) == null) {
                System.setProperty(key, value == null ? "" : value);
            }
        });
    }

    private static Path resolveEnvFile() {
        Path cwd = Path.of("").toAbsolutePath().normalize();
        // Covers running from the backend module and from the repository root.
        Path[] candidates = {
                cwd.resolve(".env"),
                cwd.resolve("backend").resolve(".env")
        };
        for (Path candidate : candidates) {
            if (candidate != null && Files.isRegularFile(candidate)) {
                return candidate;
            }
        }
        return null;
    }
}
