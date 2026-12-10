package com.luvana.service;

import com.fasterxml.jackson.databind.JsonNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

/**
 * Checks uploaded photos for adult content with the Sightengine "nudity-2.1" model. A photo is flagged when
 * explicit nudity, sexual activity, sexual display or erotica scores above the threshold. The photo is sent to
 * Sightengine for the check only. Needs SIGHTENGINE_USER and SIGHTENGINE_SECRET; without them, or if the service
 * is down, photos are let through (fail open) and the reason is logged.
 */
@Service
public class ModerationService {

    private static final Logger log = LoggerFactory.getLogger(ModerationService.class);

    private final String user;
    private final String secret;
    private final String url;
    private final double threshold;
    private final RestClient rest;

    public ModerationService(
            @Value("${luvana.moderation.user:}") String user,
            @Value("${luvana.moderation.secret:}") String secret,
            @Value("${luvana.moderation.url:https://api.sightengine.com/1.0/check.json}") String url,
            @Value("${luvana.moderation.threshold:0.6}") double threshold) {
        this.user = user == null ? "" : user.trim();
        this.secret = secret == null ? "" : secret.trim();
        this.url = url;
        this.threshold = threshold;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(6_000);
        factory.setReadTimeout(15_000);
        this.rest = RestClient.builder().requestFactory(factory).build();
    }

    public boolean configured() {
        return !user.isEmpty() && !secret.isEmpty();
    }

    /** True when the photo should be hidden as adult content. */
    public boolean isAdult(byte[] image) {
        if (!configured()) {
            log.warn("Photo moderation is not configured (SIGHTENGINE_USER / SIGHTENGINE_SECRET): photo not checked.");
            return false;
        }
        try {
            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("models", "nudity-2.1");
            body.add("api_user", user);
            body.add("api_secret", secret);
            body.add("media", new ByteArrayResource(image) {
                @Override
                public String getFilename() {
                    return "photo.jpg";
                }
            });
            JsonNode r = rest.post().uri(url).contentType(MediaType.MULTIPART_FORM_DATA).body(body)
                    .retrieve().body(JsonNode.class);
            if (r == null || !"success".equals(r.path("status").asText())) {
                log.warn("Photo moderation returned an unexpected answer: {}", r);
                return false;
            }
            JsonNode n = r.path("nudity");
            double score = Math.max(Math.max(n.path("sexual_activity").asDouble(0), n.path("sexual_display").asDouble(0)),
                    n.path("erotica").asDouble(0));
            log.info("Photo moderation score {}", score);
            return score >= threshold;
        } catch (Exception e) {
            log.warn("Photo moderation failed, photo not checked: {}", e.toString());
            return false;
        }
    }
}
