package com.luvana.service;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Turns the phone's coordinates into a city name using OpenStreetMap's free Nominatim service
 * (no API key). Only the city name is returned, the coordinates are never stored.
 * Usage policy: identify the app and stay well under 1 request per second.
 */
@Service
public class LocationService {

    private static final Logger log = LoggerFactory.getLogger(LocationService.class);
    private static final List<String> CITY_KEYS =
            List.of("city", "town", "village", "suburb", "city_district", "municipality", "county", "state_district", "state");

    private final RestClient rest;

    public LocationService(@Value("${luvana.email.from-email:}") String contact) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5_000);
        factory.setReadTimeout(8_000);
        String agent = "Luvana/1.0" + (contact == null || contact.isBlank() ? "" : " (" + contact + ")");
        this.rest = RestClient.builder().requestFactory(factory).defaultHeader("User-Agent", agent).build();
    }

    public String cityFor(double lat, double lon) {
        if (Double.isNaN(lat) || Double.isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_COORDS", "That location isn't valid.");
        }
        JsonNode node;
        try {
            node = rest.get()
                    .uri("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&addressdetails=1"
                            + "&accept-language=en&lat={lat}&lon={lon}",
                            String.format(Locale.ROOT, "%.5f", lat), String.format(Locale.ROOT, "%.5f", lon))
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientException e) {
            log.warn("Location lookup failed: {}", e.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "LOCATION_FAILED",
                    "We couldn't look up your location right now. Please type your city instead.");
        }
        JsonNode address = node == null ? null : node.get("address");
        if (address != null) {
            for (String key : CITY_KEYS) {
                JsonNode value = address.get(key);
                if (value != null && !value.asText().isBlank()) {
                    String city = tidy(value.asText());
                    if (city.isBlank()) {
                        continue;
                    }
                    return city.length() > 80 ? city.substring(0, 80) : city;
                }
            }
        }
        throw new ApiException(HttpStatus.NOT_FOUND, "NO_CITY",
                "We couldn't work out your city from that location. Please type it in.");
    }

    /** Removes council wording such as "City of ... Metropolitan Municipality" so only the place name is left. */
    private static String tidy(String name) {
        String n = name.trim();
        n = n.replaceAll("(?i)\\s+(metropolitan|local|district)?\\s*municipality$", "");
        n = n.replaceAll("(?i)^(city of|municipality of)\\s+", "");
        return n.trim();
    }
}
