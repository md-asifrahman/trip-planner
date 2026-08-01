package com.tripplanner.service.mail;

import com.tripplanner.model.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/**
 * Real delivery over SMTP. Registered only when {@code spring.mail.host} is set, which is what
 * makes the logging fallback the default in a fresh checkout.
 *
 * <p>Send failures are logged and swallowed. Surfacing them to the caller would turn "forgot
 * password" into an account-existence oracle, because only a registered address produces a send.
 */
@Component
// Must test for a non-empty value, not merely a present one: application.properties always
// defines spring.mail.host (as ${MAIL_HOST:}), so @ConditionalOnProperty would match the empty
// default and activate SMTP with no server — silently dropping every reset email.
@ConditionalOnExpression("!'${spring.mail.host:}'.isEmpty()")
public class SmtpPasswordResetMailer implements PasswordResetMailer {

    private static final Logger log = LoggerFactory.getLogger(SmtpPasswordResetMailer.class);

    private final JavaMailSender mailSender;
    private final String from;
    private final String appName;

    public SmtpPasswordResetMailer(
            JavaMailSender mailSender,
            @org.springframework.beans.factory.annotation.Value("${app.mail.from}") String from,
            @org.springframework.beans.factory.annotation.Value("${app.mail.app-name:Wanderly}") String appName) {
        this.mailSender = mailSender;
        this.from = from;
        this.appName = appName;
    }

    @Override
    public void sendResetLink(User user, String resetUrl, long ttlMinutes) {
        send(user.getEmail(),
                "Reset your " + appName + " password",
                """
                Hi %s,

                We received a request to reset your %s password. Open the link below to choose a
                new one. It is valid for %d minutes and can only be used once.

                %s

                If you did not request this, you can ignore this email — your password will not
                change, and the link above will expire on its own.
                """.formatted(user.getName(), appName, ttlMinutes, resetUrl));
    }

    @Override
    public void sendGoogleOnlyNotice(User user) {
        send(user.getEmail(),
                "Signing in to " + appName,
                """
                Hi %s,

                Someone asked to reset the password for this address, but this account signs in
                with Google and has no password to reset.

                Use "Continue with Google" on the sign-in page. If you would rather use a
                password, sign in with Google first and add one from your profile.

                If you did not request this, no action is needed.
                """.formatted(user.getName()));
    }

    private void send(String to, String subject, String body) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(from);
            message.setTo(to);
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
        } catch (Exception ex) {
            // Never rethrow: the HTTP response must not reveal whether a send was attempted.
            log.error("event=mail.send.failed type={}", ex.getClass().getSimpleName());
        }
    }
}
