package com.luvana.service;

import com.luvana.dto.Dtos.CheckoutResponse;
import com.luvana.model.Payment;
import com.luvana.model.User;
import com.luvana.repo.PaymentRepository;
import com.luvana.repo.UserRepository;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Luvana Premium: R50 for 30 days of unlimited likes, paid through PayFast (South African payment gateway).
 * The person is sent to PayFast's own payment page, so Luvana never sees card details. PayFast then calls
 * our notify URL (an "ITN"); only after that call is verified do we switch Premium on.
 */
@Service
public class PremiumService {

    private static final Logger log = LoggerFactory.getLogger(PremiumService.class);

    public static final int PRICE_CENTS = 5000; // R50.00
    private static final Duration PERIOD = Duration.ofDays(30);

    private final UserRepository users;
    private final PaymentRepository payments;
    private final String merchantId;
    private final String merchantKey;
    private final String passphrase;
    private final boolean sandbox;
    private final String publicUrl;
    private final String frontendUrl;
    private final RestClient rest;

    public PremiumService(UserRepository users, PaymentRepository payments,
                          @Value("${luvana.payfast.merchant-id:}") String merchantId,
                          @Value("${luvana.payfast.merchant-key:}") String merchantKey,
                          @Value("${luvana.payfast.passphrase:}") String passphrase,
                          @Value("${luvana.payfast.sandbox:true}") boolean sandbox,
                          @Value("${luvana.public-url:http://localhost:8080}") String publicUrl,
                          @Value("${luvana.frontend-url:}") String frontendUrl) {
        this.users = users;
        this.payments = payments;
        this.merchantId = merchantId == null ? "" : merchantId.trim();
        this.merchantKey = merchantKey == null ? "" : merchantKey.trim();
        this.passphrase = passphrase == null ? "" : passphrase.trim();
        this.sandbox = sandbox;
        this.publicUrl = trimSlash(publicUrl);
        this.frontendUrl = frontendUrl == null || frontendUrl.isBlank() ? this.publicUrl : trimSlash(frontendUrl);
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(8_000);
        factory.setReadTimeout(15_000);
        this.rest = RestClient.builder().requestFactory(factory).build();
    }

    private static String trimSlash(String u) {
        return u.endsWith("/") ? u.substring(0, u.length() - 1) : u;
    }

    private String host() {
        return sandbox ? "sandbox.payfast.co.za" : "www.payfast.co.za";
    }

    private boolean configured() {
        return !merchantId.isEmpty() && !merchantKey.isEmpty();
    }

    /** Creates a pending payment and returns the signed fields for PayFast's payment page. */
    @Transactional
    public CheckoutResponse checkout(UUID userId) {
        if (!configured()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "PAY_UNAVAILABLE",
                    "Payments aren't available right now. Please try again later.");
        }
        User u = users.findById(userId).orElseThrow(() ->
                new ApiException(HttpStatus.UNAUTHORIZED, "NO_USER", "Please sign in again."));

        Payment p = new Payment();
        p.setId(UUID.randomUUID());
        p.setUserId(userId);
        p.setAmountCents(PRICE_CENTS);
        p.setStatus("PENDING");
        payments.save(p);

        // The order matters: PayFast signs the fields in exactly this order.
        Map<String, String> f = new LinkedHashMap<>();
        f.put("merchant_id", merchantId);
        f.put("merchant_key", merchantKey);
        f.put("return_url", frontendUrl + "/profile?payment=success");
        f.put("cancel_url", frontendUrl + "/profile?payment=cancelled");
        f.put("notify_url", publicUrl + "/api/premium/notify");
        f.put("name_first", cleanName(u.getFirstName()));
        f.put("email_address", u.getEmail());
        f.put("m_payment_id", p.getId().toString());
        f.put("amount", amount(PRICE_CENTS));
        f.put("item_name", "Luvana Premium 1 month");
        f.put("signature", sign(f));
        return new CheckoutResponse("https://" + host() + "/eng/process", f);
    }

    /**
     * Handles PayFast's payment notification. Returns true when the call was genuine and handled.
     * Checks: signature, payment status, our own payment record, the amount, and finally asks PayFast itself
     * whether the data is valid.
     */
    @Transactional
    public boolean handleNotify(String rawBody) {
        Map<String, String> data = parse(rawBody);
        String theirs = data.remove("signature");
        if (theirs == null || !theirs.equalsIgnoreCase(sign(data))) {
            log.warn("PayFast notify rejected: bad signature");
            return false;
        }
        if (!merchantId.equals(data.get("merchant_id"))) {
            log.warn("PayFast notify rejected: wrong merchant");
            return false;
        }
        if (!confirmWithPayFast(data)) {
            log.warn("PayFast notify rejected: PayFast did not confirm the data");
            return false;
        }

        Payment p;
        try {
            p = payments.findById(UUID.fromString(data.getOrDefault("m_payment_id", ""))).orElse(null);
        } catch (IllegalArgumentException e) {
            p = null;
        }
        if (p == null) {
            log.warn("PayFast notify rejected: unknown payment");
            return false;
        }
        String status = data.getOrDefault("payment_status", "");
        if (!"COMPLETE".equals(status)) {
            if (!"COMPLETE".equals(p.getStatus())) {
                p.setStatus("CANCELLED".equals(status) ? "CANCELLED" : "FAILED");
                payments.save(p);
            }
            return true; // genuine call, nothing to activate
        }
        if (!amount(p.getAmountCents()).equals(normaliseAmount(data.get("amount_gross")))) {
            log.warn("PayFast notify rejected: amount mismatch");
            return false;
        }
        if ("COMPLETE".equals(p.getStatus())) {
            return true; // already processed (PayFast can call more than once)
        }

        p.setStatus("COMPLETE");
        p.setPaidAt(Instant.now());
        p.setPfPaymentId(data.get("pf_payment_id"));
        payments.save(p);

        User u = users.findById(p.getUserId()).orElse(null);
        if (u != null) {
            Instant now = Instant.now();
            Instant base = u.getPremiumUntil() != null && u.getPremiumUntil().isAfter(now) ? u.getPremiumUntil() : now;
            u.setPremiumUntil(base.plus(PERIOD)); // paying early adds on top of the days that are left
            users.save(u);
        }
        return true;
    }

    private boolean confirmWithPayFast(Map<String, String> data) {
        try {
            String body = paramString(data, false);
            String answer = rest.post().uri("https://" + host() + "/eng/query/validate")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED).body(body).retrieve().body(String.class);
            return answer != null && answer.trim().equalsIgnoreCase("VALID");
        } catch (RestClientException e) {
            log.warn("PayFast validate call failed: {}", e.getMessage());
            return false;
        }
    }

    // ---------- helpers ----------

    private String sign(Map<String, String> fields) {
        String s = paramString(fields, true);
        try {
            byte[] digest = MessageDigest.getInstance("MD5").digest(s.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : digest) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** key=value pairs joined with &, values URL-encoded, blanks skipped; optionally with the passphrase added. */
    private String paramString(Map<String, String> fields, boolean withPassphrase) {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> e : fields.entrySet()) {
            if (e.getValue() == null || e.getValue().isBlank()) {
                continue;
            }
            if (sb.length() > 0) {
                sb.append('&');
            }
            sb.append(e.getKey()).append('=').append(enc(e.getValue().trim()));
        }
        if (withPassphrase && !passphrase.isEmpty()) {
            sb.append("&passphrase=").append(enc(passphrase));
        }
        return sb.toString();
    }

    private static String enc(String v) {
        return URLEncoder.encode(v, StandardCharsets.UTF_8);
    }

    private static Map<String, String> parse(String body) {
        Map<String, String> out = new LinkedHashMap<>();
        if (body == null) {
            return out;
        }
        for (String pair : body.split("&")) {
            if (pair.isEmpty()) {
                continue;
            }
            int i = pair.indexOf('=');
            String k = URLDecoder.decode(i < 0 ? pair : pair.substring(0, i), StandardCharsets.UTF_8);
            String v = i < 0 ? "" : URLDecoder.decode(pair.substring(i + 1), StandardCharsets.UTF_8);
            out.put(k, v);
        }
        return out;
    }

    private static String amount(int cents) {
        return String.format(java.util.Locale.ROOT, "%d.%02d", cents / 100, cents % 100);
    }

    private static String normaliseAmount(String v) {
        try {
            return new java.math.BigDecimal(v == null ? "0" : v.trim())
                    .setScale(2, java.math.RoundingMode.HALF_UP).toPlainString();
        } catch (NumberFormatException e) {
            return "";
        }
    }

    /** PayFast is picky about odd characters in names; keep letters, digits, spaces, dashes and apostrophes. */
    private static String cleanName(String name) {
        String n = name == null ? "" : name.replaceAll("[^\\p{L}\\p{N} '-]", "").trim();
        return n.isEmpty() ? "Luvana" : n;
    }
}
