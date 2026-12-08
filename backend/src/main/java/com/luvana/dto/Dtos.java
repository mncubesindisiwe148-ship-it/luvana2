package com.luvana.dto;

import com.luvana.model.Gender;
import com.luvana.model.Interest;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class Dtos {

    private Dtos() {
    }

    public record RegisterRequest(
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email address")
            @Size(max = 254) String email,
            @NotBlank(message = "Password is required")
            @Size(min = 8, max = 72, message = "Password must be 8 to 72 characters") String password,
            @NotBlank(message = "First name is required")
            @Size(max = 50, message = "First name is too long") String firstName) {
    }

    public record LoginRequest(
            @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "Password is required") String password) {
    }

    public record VerifyRequest(
            @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "Enter the 6-digit code")
            @Pattern(regexp = "\\d{6}", message = "Enter the 6-digit code") String code) {
    }

    public record ResendRequest(@NotBlank(message = "Email is required") String email) {
    }

    public record ForgotRequest(@NotBlank(message = "Email is required") String email) {
    }

    public record ResetRequest(
            @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "Enter the 6-digit code")
            @Pattern(regexp = "\\d{6}", message = "Enter the 6-digit code") String code,
            @NotBlank(message = "Password is required")
            @Size(min = 8, max = 72, message = "Password must be 8 to 72 characters") String newPassword) {
    }

    /** devCode is only ever filled in local development when no email provider is configured. */
    public record RegisterResponse(String email, String devCode) {
    }

    public record MessageResponse(String message, String devCode) {
    }

    public record MeResponse(
            UUID id, String email, String firstName, LocalDate birthDate, Gender gender, Interest interestedIn,
            String city, String bio, String promptQuestion, String promptAnswer,
            boolean hasVoice, Integer voiceDurationSeconds, boolean hasPhoto, List<Integer> photoSlots,
            boolean verified,
            boolean profileComplete) {
    }

    public record AuthResponse(String token, MeResponse me) {
    }

    public record ProfileRequest(
            @NotBlank(message = "First name is required") @Size(max = 50) String firstName,
            @NotNull(message = "Birth date is required") @Past(message = "Birth date must be in the past") LocalDate birthDate,
            @NotNull(message = "Please choose your gender") Gender gender,
            @NotNull(message = "Please choose who you'd like to meet") Interest interestedIn,
            @NotBlank(message = "City is required") @Size(max = 80) String city,
            @NotBlank(message = "Tell people a little about you") @Size(max = 500, message = "About you is too long (max 500)") String bio,
            @NotBlank(message = "Choose a prompt") @Size(max = 120) String promptQuestion,
            @NotBlank(message = "Answer your prompt") @Size(max = 300, message = "Prompt answer is too long (max 300)") String promptAnswer) {
    }

    public record CardResponse(
            UUID id, String firstName, int age, String city, String bio,
            String promptQuestion, String promptAnswer, Integer voiceDurationSeconds,
            List<Integer> photoSlots, boolean verified) {
    }

    public record SwipeRequest(boolean liked) {
    }

    public record SwipeResponse(boolean matched, UUID userId, String firstName) {
    }

    public record MatchResponse(UUID id, String firstName, int age, String city, int unread, boolean verified) {
    }

    public record NotificationsResponse(int likes, int matches) {
    }

    public record DeleteAccountRequest(@NotBlank(message = "Enter your password to confirm") String password) {
    }

    public record LocationResponse(String city) {
    }

    public record SendMessageRequest(
            @NotBlank(message = "Message can't be empty") @Size(max = 1000, message = "Message is too long") String body) {
    }

    public record MessageDto(UUID id, UUID senderId, String body, Instant createdAt) {
    }

}
