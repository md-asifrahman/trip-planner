package com.tripplanner.security;

import com.tripplanner.exception.ApiException;
import org.springframework.stereotype.Component;
import java.util.regex.Pattern;

@Component
public class PasswordPolicy {

    private static final Pattern UPPER = Pattern.compile("[A-Z]");
    private static final Pattern LOWER = Pattern.compile("[a-z]");
    private static final Pattern DIGIT = Pattern.compile("[0-9]");
    private static final Pattern SPECIAL = Pattern.compile("[^A-Za-z0-9]");

    public void validate(String password) {
        if (password == null || password.length() < 10) {
            throw ApiException.badRequest("Password must be at least 10 characters");
        }
        if (password.length() > 128) {
            throw ApiException.badRequest("Password is too long");
        }
        if (!UPPER.matcher(password).find()
                || !LOWER.matcher(password).find()
                || !DIGIT.matcher(password).find()
                || !SPECIAL.matcher(password).find()) {
            throw ApiException.badRequest(
                    "Password must include uppercase, lowercase, a number, and a special character");
        }
    }
}
