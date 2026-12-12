package com.luvana.service;

import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.HtmlUtils;

/**
 * Sends verification emails through Brevo's free transactional email API (300 emails/day on the free plan).
 * https://developers.brevo.com/reference/sendtransacemail
 */
@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);
    private static final String BREVO_URL = "https://api.brevo.com/v3/smtp/email";

    private final RestClient rest;
    private final String apiKey;
    private final String fromEmail;
    private final String fromName;
    private final boolean devReturnCode;
    private final String ownerEmail;

    public EmailService(@Value("${luvana.email.brevo-api-key}") String apiKey,
                        @Value("${luvana.email.from-email}") String fromEmail,
                        @Value("${luvana.email.from-name}") String fromName,
                        @Value("${luvana.email.dev-return-code}") boolean devReturnCode,
                        @Value("${luvana.email.owner-email:}") String ownerEmail) {
        this.ownerEmail = ownerEmail == null ? "" : ownerEmail.trim();
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.fromEmail = fromEmail == null ? "" : fromEmail.trim();
        this.fromName = fromName;
        this.devReturnCode = devReturnCode;

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5_000);
        factory.setReadTimeout(10_000);
        this.rest = RestClient.builder().requestFactory(factory).build();
    }

    public boolean isConfigured() {
        return !apiKey.isEmpty() && !fromEmail.isEmpty();
    }

    /** True only in local dev mode, when there is no email provider and DEV_RETURN_CODE=true. */
    public boolean exposesCodeInResponse() {
        return devReturnCode && !isConfigured();
    }

    public void sendVerification(String to, String firstName, String code) {
        sendCode(to, firstName, code, "Your Luvana verification code: " + code,
                "here is your verification code:", "If you didn't sign up, you can ignore this email.");
    }

    public void sendPasswordReset(String to, String firstName, String code) {
        sendCode(to, firstName, code, "Your Luvana password reset code: " + code,
                "here is your password reset code:",
                "If you didn't ask to reset your password, you can ignore this email. Your password has not changed.");
    }

    private void sendCode(String to, String firstName, String code, String subject, String intro, String footer) {
        if (!isConfigured()) {
            if (devReturnCode) {
                log.warn("Email provider not configured (dev mode). Verification code for {} is {}", to, code);
                return;
            }
            log.error("BREVO_API_KEY / MAIL_FROM_EMAIL are not set, cannot send verification email.");
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "EMAIL_NOT_CONFIGURED",
                    "Email sending is not configured on this server.");
        }

        Map<String, Object> body = Map.of(
                "sender", Map.of("name", fromName, "email", fromEmail),
                "to", List.of(Map.of("email", to)),
                "subject", subject,
                "htmlContent", html(firstName, code, intro, footer));
        try {
            rest.post()
                    .uri(BREVO_URL)
                    .header("api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientException e) {
            log.error("Brevo email send failed: {}", e.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "EMAIL_SEND_FAILED",
                    "We couldn't send the verification email. Please try again in a moment.");
        }
    }

    /**
     * Tells the app owner that someone finished signing up. Runs in the background and never throws,
     * so a mail problem can never block a new user.
     */
    public void notifyOwnerNewSignup(String firstName, String userEmail) {
        if (!isConfigured() || ownerEmail.isEmpty()) {
            return;
        }
        java.util.concurrent.CompletableFuture.runAsync(() -> {
            try {
                String when = java.time.ZonedDateTime.now(java.time.ZoneId.of("Africa/Johannesburg"))
                        .format(java.time.format.DateTimeFormatter.ofPattern("d MMM yyyy, HH:mm"));
                String name = HtmlUtils.htmlEscape(firstName == null ? "Someone" : firstName);
                String mail = HtmlUtils.htmlEscape(userEmail);
                Map<String, Object> body = Map.of(
                        "sender", Map.of("name", fromName, "email", fromEmail),
                        "to", List.of(Map.of("email", ownerEmail)),
                        "subject", "New Luvana sign-up: " + (firstName == null ? "someone" : firstName),
                        "htmlContent", "<div style=\"font-family:Arial,sans-serif;font-size:16px\">"
                                + "<h2>New sign-up on Luvana \uD83D\uDC99</h2>"
                                + "<p><b>Name:</b> " + name + "<br><b>Email:</b> " + mail
                                + "<br><b>Time:</b> " + when + " (South Africa)</p></div>");
                rest.post()
                        .uri(BREVO_URL)
                        .header("api-key", apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .accept(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .toBodilessEntity();
            } catch (Exception e) {
                log.warn("Owner sign-up notification failed: {}", e.getMessage());
            }
        });
    }

    /** Tells the owner that somebody was reported. Runs in the background; a mail problem never blocks the report. */
    public void notifyOwnerReport(String reportedName, String reportedEmail, String reason) {
        if (!isConfigured() || ownerEmail.isEmpty()) {
            return;
        }
        java.util.concurrent.CompletableFuture.runAsync(() -> {
            try {
                Map<String, Object> body = Map.of(
                        "sender", Map.of("name", fromName, "email", fromEmail),
                        "to", List.of(Map.of("email", ownerEmail)),
                        "subject", "Luvana report: " + (reportedName == null ? "someone" : reportedName),
                        "htmlContent", "<div style=\"font-family:Arial,sans-serif;font-size:16px\">"
                                + "<h2>A profile was reported</h2>"
                                + "<p><b>Reported:</b> " + HtmlUtils.htmlEscape(String.valueOf(reportedName))
                                + " (" + HtmlUtils.htmlEscape(String.valueOf(reportedEmail)) + ")"
                                + "<br><b>Reason:</b> " + HtmlUtils.htmlEscape(reason) + "</p>"
                                + "<p>See all reports in Neon: select * from reports order by created_at desc;</p></div>");
                rest.post()
                        .uri(BREVO_URL)
                        .header("api-key", apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .accept(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .toBodilessEntity();
            } catch (Exception e) {
                log.warn("Owner report notification failed: {}", e.getMessage());
            }
        });
    }

    private static String html(String firstName, String code, String intro, String footer) {
        String name = HtmlUtils.htmlEscape(firstName == null ? "there" : firstName);
        return """
                <div style="background:#081a3a;padding:32px 16px;font-family:Georgia,'Times New Roman',serif">
                  <div style="max-width:440px;margin:0 auto;background:#eaf5ff;border-radius:20px;padding:32px;text-align:center;color:#081a3a">
                    <h1 style="margin:0 0 4px;font-size:28px">Luvana</h1>
                    <p style="margin:0 0 24px;color:#143274;font-family:Arial,sans-serif;font-size:14px">Voice-first dating</p>
                    <p style="font-family:Arial,sans-serif;font-size:16px">Hi %s, %s</p>
                    <p style="font-size:38px;letter-spacing:10px;font-weight:bold;background:#9fd0ff;border-radius:14px;padding:14px 0;margin:16px 0">%s</p>
                    <p style="font-family:Arial,sans-serif;font-size:13px;color:#143274">It expires in 15 minutes. %s</p>
                  </div>
                </div>
                """.formatted(name, intro, code, HtmlUtils.htmlEscape(footer));
    }
}
