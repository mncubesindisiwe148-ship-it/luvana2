package com.luvana.service;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * Checks that a live selfie shows the same person as the profile's main photo, using the free Face++ "compare"
 * API. The two images are sent to Face++ for the comparison only. Luvana never stores the selfie.
 * Needs FACEPP_API_KEY and FACEPP_API_SECRET; without them verification reports "not available".
 */
@Service
public class FaceVerificationService {

    private static final Logger log = LoggerFactory.getLogger(FaceVerificationService.class);
    private static final int MAX_ATTEMPTS = 5;
    private static final long WINDOW_MS = 10 * 60 * 1000L;
    private static final double FALLBACK_THRESHOLD = 75.0;

    private final String apiKey;
    private final String apiSecret;
    private final String url;
    private final RestClient rest;
    private final Map<UUID, Deque<Long>> attempts = new ConcurrentHashMap<>();

    public FaceVerificationService(
            @Value("${luvana.face.api-key:}") String apiKey,
            @Value("${luvana.face.api-secret:}") String apiSecret,
            @Value("${luvana.face.url:https://api-us.faceplusplus.com/facepp/v3/compare}") String url) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.apiSecret = apiSecret == null ? "" : apiSecret.trim();
        this.url = url;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(8_000);
        factory.setReadTimeout(20_000);
        this.rest = RestClient.builder().requestFactory(factory).build();
    }

    public boolean configured() {
        return !apiKey.isEmpty() && !apiSecret.isEmpty();
    }

    /** Returns normally when the faces match; throws an ApiException with a friendly message otherwise. */
    public void requireMatch(UUID userId, byte[] profilePhoto, byte[] selfie) {
        if (!configured()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "VERIFY_UNAVAILABLE",
                    "Face verification isn't available right now. Please try again later.");
        }
        checkRateLimit(userId);

        JsonNode result;
        try {
            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("api_key", apiKey);
            body.add("api_secret", apiSecret);
            body.add("image_file1", named("profile.jpg", profilePhoto));
            body.add("image_file2", named("selfie.jpg", selfie));
            result = rest.post().uri(url).contentType(MediaType.MULTIPART_FORM_DATA).body(body)
                    .retrieve().body(JsonNode.class);
        } catch (RestClientResponseException e) {
            String text = e.getResponseBodyAsString();
            log.warn("Face++ compare failed: {} {}", e.getStatusCode(), text);
            if (text != null && (text.contains("INVALID_IMAGE") || text.contains("IMAGE_ERROR")
                    || text.contains("NO_FACE") || text.contains("INVALID_FACE"))) {
                throw noFace();
            }
            throw new ApiException(HttpStatus.BAD_GATEWAY, "VERIFY_FAILED",
                    "We couldn't check your face right now. Please try again in a moment.");
        } catch (RestClientException e) {
            log.warn("Face++ compare failed: {}", e.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "VERIFY_FAILED",
                    "We couldn't check your face right now. Please try again in a moment.");
        }

        if (result == null || result.get("confidence") == null) {
            // Face++ answers without a score when it can't find a face in one of the pictures.
            throw noFace();
        }
        double confidence = result.get("confidence").asDouble();
        double threshold = FALLBACK_THRESHOLD;
        JsonNode thresholds = result.get("thresholds");
        if (thresholds != null && thresholds.get("1e-4") != null) {
            threshold = thresholds.get("1e-4").asDouble(FALLBACK_THRESHOLD);
        }
        if (confidence < threshold) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "FACE_MISMATCH",
                    "That selfie doesn't look like the main photo on your profile. Face the camera in good light, "
                            + "or choose a clearer main photo and try again.");
        }
    }

    private void checkRateLimit(UUID userId) {
        long now = System.currentTimeMillis();
        Deque<Long> q = attempts.computeIfAbsent(userId, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() > WINDOW_MS) {
                q.pollFirst();
            }
            if (q.size() >= MAX_ATTEMPTS) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "VERIFY_RATE",
                        "Too many tries. Please wait a few minutes and try again.");
            }
            q.addLast(now);
        }
    }

    private static ApiException noFace() {
        return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "NO_FACE",
                "We couldn't see a clear face. Hold the camera at eye level, in good light, with your whole face "
                        + "in the oval, and make sure your main photo shows your face clearly.");
    }

    private static ByteArrayResource named(String filename, byte[] bytes) {
        return new ByteArrayResource(bytes) {
            @Override
            public String getFilename() {
                return filename;
            }
        };
    }
}
