package com.luvana.web;

import com.luvana.dto.Dtos.DeleteAccountRequest;
import com.luvana.dto.Dtos.MeResponse;
import com.luvana.dto.Dtos.ProfileRequest;
import com.luvana.dto.Dtos.TraitsRequest;
import com.luvana.model.Photo;
import com.luvana.model.VoiceNote;
import com.luvana.service.ImageBlur;
import com.luvana.service.ProfileService;
import com.luvana.service.SocialService;
import jakarta.validation.Valid;
import java.time.Duration;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class ProfileController {

    private final ProfileService profiles;
    private final SocialService social;

    public ProfileController(ProfileService profiles, SocialService social) {
        this.profiles = profiles;
        this.social = social;
    }

    @GetMapping("/api/me")
    public MeResponse me(@AuthenticationPrincipal UUID userId) {
        return profiles.me(userId);
    }

    @PutMapping("/api/me/traits")
    public MeResponse traits(@AuthenticationPrincipal UUID userId, @Valid @RequestBody TraitsRequest request) {
        return profiles.updateTraits(userId, request);
    }

    @PutMapping("/api/me/profile")
    public MeResponse update(@AuthenticationPrincipal UUID userId, @Valid @RequestBody ProfileRequest request) {
        return profiles.updateProfile(userId, request);
    }

    @PostMapping(value = "/api/me/voice", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public MeResponse uploadVoice(@AuthenticationPrincipal UUID userId,
                                  @RequestParam("file") MultipartFile file,
                                  @RequestParam("durationSeconds") int durationSeconds) {
        return profiles.saveVoice(userId, file, durationSeconds);
    }

    @PostMapping(value = "/api/me/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public MeResponse uploadPhoto(@AuthenticationPrincipal UUID userId, @RequestParam("file") MultipartFile file,
                                  @RequestParam(value = "slot", defaultValue = "0") int slot) {
        return profiles.savePhoto(userId, slot, file);
    }

    @PostMapping("/api/me/photo/{slot}/delete")
    public MeResponse deletePhoto(@AuthenticationPrincipal UUID userId, @PathVariable int slot) {
        return profiles.deletePhoto(userId, slot);
    }

    @PostMapping(value = "/api/me/verify", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public MeResponse verify(@AuthenticationPrincipal UUID userId, @RequestParam("file") MultipartFile file) {
        return profiles.verifyFace(userId, file);
    }

    @GetMapping("/api/photo/{ownerId}")
    public ResponseEntity<byte[]> photo(@AuthenticationPrincipal UUID userId, @PathVariable UUID ownerId,
                                        @RequestParam(value = "slot", required = false) Integer slot) {
        Photo p = profiles.photoFor(userId, ownerId, slot);
        boolean own = userId.equals(ownerId);
        // Blind dating: only you and your matches get the sharp picture. Everyone else gets soft colour blobs.
        boolean sharp = own || social.areMatched(userId, ownerId);
        return ResponseEntity.ok()
                .contentType(sharp ? MediaType.parseMediaType(p.getContentType()) : MediaType.IMAGE_JPEG)
                .cacheControl(own
                        ? CacheControl.noCache().cachePrivate()
                        : CacheControl.maxAge(sharp ? Duration.ofMinutes(10) : Duration.ofMinutes(2)).cachePrivate())
                .body(sharp ? p.getData() : ImageBlur.blur(p.getData()));
    }

    /** POST rather than DELETE so the password can travel in the request body. */
    @PostMapping("/api/me/delete")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal UUID userId,
                                       @Valid @RequestBody DeleteAccountRequest request) {
        profiles.deleteAccount(userId, request.password());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/voice/{ownerId}")
    public ResponseEntity<byte[]> voice(@AuthenticationPrincipal UUID userId, @PathVariable UUID ownerId) {
        VoiceNote v = profiles.voiceFor(userId, ownerId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(v.getContentType()))
                .cacheControl(userId.equals(ownerId)
                        ? CacheControl.noCache().cachePrivate()
                        : CacheControl.maxAge(Duration.ofMinutes(10)).cachePrivate())
                .body(v.getData());
    }
}
