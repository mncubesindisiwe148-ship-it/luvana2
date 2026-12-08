package com.luvana.service;

import com.luvana.config.JwtService;
import com.luvana.dto.Dtos.AuthResponse;
import com.luvana.dto.Dtos.LoginRequest;
import com.luvana.dto.Dtos.MessageResponse;
import com.luvana.dto.Dtos.RegisterRequest;
import com.luvana.dto.Dtos.RegisterResponse;
import com.luvana.dto.Dtos.ResetRequest;
import com.luvana.dto.Dtos.VerifyRequest;
import com.luvana.model.User;
import com.luvana.repo.UserRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Deliberately NOT @Transactional: failed-attempt counters must be saved even though we throw afterwards.
 */
@Service
public class AuthService {

    private static final Duration CODE_TTL = Duration.ofMinutes(15);
    private static final Duration RESEND_COOLDOWN = Duration.ofSeconds(60);
    private static final int MAX_ATTEMPTS = 5;

    private final SecureRandom random = new SecureRandom();
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final EmailService email;
    private final JwtService jwt;
    private final ProfileService profiles;

    public AuthService(UserRepository users, PasswordEncoder encoder, EmailService email,
                       JwtService jwt, ProfileService profiles) {
        this.users = users;
        this.encoder = encoder;
        this.email = email;
        this.jwt = jwt;
        this.profiles = profiles;
    }

    public RegisterResponse register(RegisterRequest r) {
        String address = normalize(r.email());
        User u = users.findByEmailIgnoreCase(address).orElse(null);
        if (u != null && u.isEmailVerified()) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_TAKEN",
                    "An account with this email already exists. Try signing in.");
        }
        if (u == null) {
            u = new User();
            u.setEmail(address);
        }
        u.setPasswordHash(encoder.encode(r.password()));
        u.setFirstName(r.firstName().trim());
        u = users.save(u);

        String devCode = sendCode(u, false);
        return new RegisterResponse(address, devCode);
    }

    public AuthResponse verify(VerifyRequest r) {
        String address = normalize(r.email());
        User u = users.findByEmailIgnoreCase(address).orElseThrow(() ->
                new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CODE", "That code is incorrect or has expired."));
        if (u.isEmailVerified()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ALREADY_VERIFIED",
                    "This email is already verified. Please sign in.");
        }
        if (u.getVerificationCodeHash() == null || u.getVerificationExpiresAt() == null
                || Instant.now().isAfter(u.getVerificationExpiresAt())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CODE_EXPIRED",
                    "That code has expired. Please request a new one.");
        }
        if (u.getVerificationAttempts() >= MAX_ATTEMPTS) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_ATTEMPTS",
                    "Too many wrong attempts. Please request a new code.");
        }
        boolean ok = MessageDigest.isEqual(
                hash(r.code(), u.getEmail()).getBytes(StandardCharsets.UTF_8),
                u.getVerificationCodeHash().getBytes(StandardCharsets.UTF_8));
        if (!ok) {
            u.setVerificationAttempts(u.getVerificationAttempts() + 1);
            users.save(u);
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CODE", "That code is incorrect.");
        }
        u.setEmailVerified(true);
        u.setVerificationCodeHash(null);
        u.setVerificationExpiresAt(null);
        u.setVerificationAttempts(0);
        u = users.save(u);
        email.notifyOwnerNewSignup(u.getFirstName(), u.getEmail());
        return auth(u);
    }

    public MessageResponse resend(String rawEmail) {
        String generic = "If that email is waiting for verification, a new code is on its way.";
        User u = users.findByEmailIgnoreCase(normalize(rawEmail)).orElse(null);
        if (u == null || u.isEmailVerified()) {
            return new MessageResponse(generic, null); // don't reveal which emails exist
        }
        String devCode = sendCode(u, true);
        return new MessageResponse(generic, devCode);
    }

    public AuthResponse login(LoginRequest r) {
        User u = users.findByEmailIgnoreCase(normalize(r.email())).orElse(null);
        if (u == null || !encoder.matches(r.password(), u.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "BAD_CREDENTIALS", "Incorrect email or password.");
        }
        if (!u.isEmailVerified()) {
            try {
                sendCode(u, false);
            } catch (ApiException ignored) {
                // The user can still request a code from the verify page.
            }
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED",
                    "Please verify your email to continue. We've sent you a new code.");
        }
        return auth(u);
    }

    /** Emails a reset code. Always answers the same way so nobody can find out which emails have accounts. */
    public MessageResponse forgotPassword(String rawEmail) {
        String generic = "If there is an account for that email, a reset code is on its way.";
        User u = users.findByEmailIgnoreCase(normalize(rawEmail)).orElse(null);
        if (u == null || !u.isEmailVerified()) {
            return new MessageResponse(generic, null);
        }
        String devCode = sendCode(u, false, true);
        return new MessageResponse(generic, devCode);
    }

    public MessageResponse resetPassword(ResetRequest r) {
        String address = normalize(r.email());
        User u = users.findByEmailIgnoreCase(address).orElse(null);
        String bad = "That code is incorrect or has expired.";
        if (u == null || !u.isEmailVerified() || u.getVerificationCodeHash() == null
                || u.getVerificationExpiresAt() == null || Instant.now().isAfter(u.getVerificationExpiresAt())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CODE", bad);
        }
        if (u.getVerificationAttempts() >= MAX_ATTEMPTS) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_ATTEMPTS",
                    "Too many wrong attempts. Please request a new code.");
        }
        boolean ok = MessageDigest.isEqual(
                hash(r.code(), u.getEmail()).getBytes(StandardCharsets.UTF_8),
                u.getVerificationCodeHash().getBytes(StandardCharsets.UTF_8));
        if (!ok) {
            u.setVerificationAttempts(u.getVerificationAttempts() + 1);
            users.save(u);
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CODE", "That code is incorrect.");
        }
        u.setPasswordHash(encoder.encode(r.newPassword()));
        u.setVerificationCodeHash(null);
        u.setVerificationExpiresAt(null);
        u.setVerificationAttempts(0);
        users.save(u);
        return new MessageResponse("Your password has been changed. You can sign in now.", null);
    }

    private AuthResponse auth(User u) {
        return new AuthResponse(jwt.issue(u.getId()), profiles.toMe(u));
    }

    /**
     * Generates and emails a fresh code. When {@code strict} is true a request inside the cooldown window
     * is rejected; otherwise it is silently skipped.
     */
    private String sendCode(User u, boolean strict) {
        return sendCode(u, strict, false);
    }

    private String sendCode(User u, boolean strict, boolean passwordReset) {
        Instant now = Instant.now();
        Instant sentAt = u.getVerificationSentAt();
        if (sentAt != null && now.isBefore(sentAt.plus(RESEND_COOLDOWN))) {
            if (strict) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RESEND_COOLDOWN",
                        "Please wait a minute before requesting another code.");
            }
            return null;
        }
        String code = String.format(Locale.ROOT, "%06d", random.nextInt(1_000_000));
        u.setVerificationCodeHash(hash(code, u.getEmail()));
        u.setVerificationExpiresAt(now.plus(CODE_TTL));
        u.setVerificationAttempts(0);
        u.setVerificationSentAt(now);
        u = users.save(u);
        try {
            if (passwordReset) {
                email.sendPasswordReset(u.getEmail(), u.getFirstName(), code);
            } else {
                email.sendVerification(u.getEmail(), u.getFirstName(), code);
            }
        } catch (ApiException e) {
            u.setVerificationSentAt(null); // let the user retry immediately
            users.save(u);
            throw e;
        }
        return email.exposesCodeInResponse() ? code : null;
    }

    private static String normalize(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private static String hash(String code, String email) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest((code + ":" + email).getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
