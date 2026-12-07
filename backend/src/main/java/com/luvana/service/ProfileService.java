package com.luvana.service;

import com.luvana.dto.Dtos.MeResponse;
import com.luvana.dto.Dtos.ProfileRequest;
import com.luvana.model.Photo;
import com.luvana.model.User;
import com.luvana.model.VoiceNote;
import com.luvana.repo.PhotoRepository;
import com.luvana.repo.UserRepository;
import com.luvana.repo.VoiceNoteRepository;
import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ProfileService {

    private static final int MAX_VOICE_BYTES = 2 * 1024 * 1024;
    private static final int MIN_SECONDS = 3;
    private static final int MAX_SECONDS = 60;
    private static final Set<String> AUDIO_TYPES = Set.of(
            "audio/webm", "audio/ogg", "audio/mp4", "audio/x-m4a", "audio/mpeg", "audio/aac");

    private static final int MAX_PHOTO_BYTES = 2 * 1024 * 1024;
    private static final Set<String> IMAGE_TYPES = Set.of("image/jpeg", "image/png", "image/webp");

    private final UserRepository users;
    private final VoiceNoteRepository voices;
    private final PhotoRepository photos;
    private final PasswordEncoder encoder;

    public ProfileService(UserRepository users, VoiceNoteRepository voices, PhotoRepository photos,
                          PasswordEncoder encoder) {
        this.users = users;
        this.voices = voices;
        this.photos = photos;
        this.encoder = encoder;
    }

    public static int ageOf(LocalDate birthDate) {
        return Period.between(birthDate, LocalDate.now()).getYears();
    }

    public User load(UUID id) {
        return users.findById(id).orElseThrow(() ->
                new ApiException(HttpStatus.UNAUTHORIZED, "NO_USER", "Please sign in again."));
    }

    public MeResponse toMe(User u) {
        Integer duration = voices.findDuration(u.getId()).orElse(null);
        return new MeResponse(u.getId(), u.getEmail(), u.getFirstName(), u.getBirthDate(), u.getGender(),
                u.getInterestedIn(), u.getCity(), u.getBio(), u.getPromptQuestion(), u.getPromptAnswer(),
                duration != null, duration, photos.existsById(u.getId()), u.isProfileComplete());
    }

    public MeResponse me(UUID id) {
        return toMe(load(id));
    }

    @Transactional
    public MeResponse updateProfile(UUID id, ProfileRequest r) {
        User existing = load(id);
        boolean alreadyLocked = existing.getBirthDate() != null && existing.getGender() != null;
        int age = ageOf(alreadyLocked ? existing.getBirthDate() : r.birthDate());
        if (age < 18) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNDERAGE", "You must be 18 or older to use Luvana.");
        }
        if (age > 120) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_BIRTHDATE", "Please enter a valid birth date.");
        }
        User u = load(id);
        // First name, birth date and gender can be chosen once. After that they are locked, even if
        // someone sends different values straight to the API.
        boolean locked = u.getBirthDate() != null && u.getGender() != null;
        if (!locked) {
            u.setFirstName(r.firstName().trim());
            u.setBirthDate(r.birthDate());
            u.setGender(r.gender());
        }
        u.setInterestedIn(r.interestedIn());
        u.setCity(r.city().trim());
        u.setBio(r.bio().trim());
        u.setPromptQuestion(r.promptQuestion().trim());
        u.setPromptAnswer(r.promptAnswer().trim());
        refreshComplete(u);
        return toMe(users.save(u));
    }

    @Transactional
    public MeResponse saveVoice(UUID id, MultipartFile file, int durationSeconds) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NO_AUDIO", "Please record a voice note first.");
        }
        if (file.getSize() > MAX_VOICE_BYTES) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "AUDIO_TOO_LARGE", "That voice note is too large.");
        }
        if (durationSeconds < MIN_SECONDS || durationSeconds > MAX_SECONDS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_DURATION",
                    "Your voice note must be between " + MIN_SECONDS + " and " + MAX_SECONDS + " seconds.");
        }
        String type = baseType(file.getContentType());
        if (!AUDIO_TYPES.contains(type)) {
            throw new ApiException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "BAD_AUDIO_TYPE", "Unsupported audio format.");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NO_AUDIO", "We couldn't read that recording.");
        }
        if (!looksLikeAudio(type, bytes)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_AUDIO", "That file doesn't look like a valid recording.");
        }

        User u = load(id);
        VoiceNote v = voices.findById(id).orElseGet(VoiceNote::new);
        v.setUserId(id);
        v.setContentType(type);
        v.setDurationSeconds(durationSeconds);
        v.setData(bytes);
        v.setUpdatedAt(Instant.now());
        voices.save(v);

        refreshComplete(u);
        return toMe(users.save(u));
    }

    @Transactional
    public MeResponse savePhoto(UUID id, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NO_PHOTO", "Please choose a photo first.");
        }
        if (file.getSize() > MAX_PHOTO_BYTES) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "PHOTO_TOO_LARGE", "That photo is too large.");
        }
        String type = baseType(file.getContentType());
        if (!IMAGE_TYPES.contains(type)) {
            throw new ApiException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "BAD_PHOTO_TYPE",
                    "Please use a JPG, PNG or WebP photo.");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NO_PHOTO", "We couldn't read that photo.");
        }
        if (!looksLikeImage(type, bytes)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_PHOTO", "That file doesn't look like a valid photo.");
        }

        User u = load(id);
        Photo p = photos.findById(id).orElseGet(Photo::new);
        p.setUserId(id);
        p.setContentType(type);
        p.setData(bytes);
        p.setUpdatedAt(Instant.now());
        photos.save(p);

        refreshComplete(u);
        return toMe(users.save(u));
    }

    /** A photo is visible to its owner and to anyone once the owner's profile is live. */
    @Transactional(readOnly = true)
    public Photo photoFor(UUID requesterId, UUID ownerId) {
        Photo p = photos.findById(ownerId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "NO_PHOTO", "Photo not found."));
        if (!requesterId.equals(ownerId)) {
            User owner = users.findById(ownerId).orElseThrow(() ->
                    new ApiException(HttpStatus.NOT_FOUND, "NO_PHOTO", "Photo not found."));
            if (!owner.isProfileComplete()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "NO_PHOTO", "Photo not found.");
            }
        }
        return p;
    }

    /** The voice note is visible to its owner and to anyone once the owner's profile is live. */
    @Transactional(readOnly = true)
    public VoiceNote voiceFor(UUID requesterId, UUID ownerId) {
        VoiceNote v = voices.findById(ownerId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "NO_VOICE", "Voice note not found."));
        if (!requesterId.equals(ownerId)) {
            User owner = users.findById(ownerId).orElseThrow(() ->
                    new ApiException(HttpStatus.NOT_FOUND, "NO_VOICE", "Voice note not found."));
            if (!owner.isProfileComplete()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "NO_VOICE", "Voice note not found.");
            }
        }
        return v;
    }

    /**
     * Permanently deletes the account after re-checking the password. Photo, voice note, likes and messages
     * are removed by the database (ON DELETE CASCADE).
     */
    @Transactional
    public void deleteAccount(UUID id, String password) {
        User u = load(id);
        if (password == null || !encoder.matches(password, u.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_PASSWORD", "That password isn't right.");
        }
        users.delete(u);
        users.flush(); // surface any database problem now, inside this request
    }

    /** A profile goes live only when every field is filled in AND a photo and a voice note exist. */
    private void refreshComplete(User u) {
        boolean fields = notBlank(u.getFirstName()) && u.getBirthDate() != null && u.getGender() != null
                && u.getInterestedIn() != null && notBlank(u.getCity()) && notBlank(u.getBio())
                && notBlank(u.getPromptQuestion()) && notBlank(u.getPromptAnswer());
        u.setProfileComplete(fields && photos.existsById(u.getId()) && voices.existsById(u.getId()));
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }

    private static String baseType(String contentType) {
        if (contentType == null) {
            return "";
        }
        return contentType.split(";")[0].trim().toLowerCase(Locale.ROOT);
    }

    private static boolean looksLikeImage(String type, byte[] b) {
        if (b.length < 12) {
            return false;
        }
        return switch (type) {
            case "image/jpeg" -> (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF;
            case "image/png" -> (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G';
            case "image/webp" -> b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                    && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P';
            default -> false;
        };
    }

    private static boolean looksLikeAudio(String type, byte[] b) {
        if (b.length < 12) {
            return false;
        }
        return switch (type) {
            case "audio/webm" -> (b[0] & 0xFF) == 0x1A && (b[1] & 0xFF) == 0x45
                    && (b[2] & 0xFF) == 0xDF && (b[3] & 0xFF) == 0xA3;
            case "audio/ogg" -> b[0] == 'O' && b[1] == 'g' && b[2] == 'g' && b[3] == 'S';
            case "audio/mp4", "audio/x-m4a" -> b[4] == 'f' && b[5] == 't' && b[6] == 'y' && b[7] == 'p';
            default -> true;
        };
    }
}
