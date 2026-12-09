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
    /** The best answers: an actual city, town or village. */
    private static final List<String> PLACE_KEYS = List.of("city", "town", "village");
    /** Only used when there is nothing better. */
    private static final List<String> FALLBACK_KEYS =
            List.of("suburb", "city_district", "municipality", "county", "state_district", "state");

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
        JsonNode close = lookup(lat, lon, 14, true);
        String city = pick(close, PLACE_KEYS);
        JsonNode wide = null;
        if (city == null) {
            // Nominatim allows about one request a second.
            pause(1100);
            wide = lookup(lat, lon, 10, false);
            city = pick(wide, PLACE_KEYS);
        }
        if (city == null) {
            city = fromDisplayName(close);
        }
        if (city == null) {
            city = pick(close, FALLBACK_KEYS);
        }
        if (city == null) {
            city = pick(wide, FALLBACK_KEYS);
        }
        if (city == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NO_CITY",
                    "We couldn't work out your city from that location. Please type it in.");
        }
        return city.length() > 80 ? city.substring(0, 80) : city;
    }

    private JsonNode lookup(double lat, double lon, int zoom, boolean required) {
        try {
            return rest.get()
                    .uri("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom={zoom}&addressdetails=1"
                            + "&accept-language=en&lat={lat}&lon={lon}",
                            zoom, String.format(Locale.ROOT, "%.5f", lat), String.format(Locale.ROOT, "%.5f", lon))
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientException e) {
            log.warn("Location lookup failed: {}", e.getMessage());
            if (required) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "LOCATION_FAILED",
                        "We couldn't look up your location right now. Please type your city instead.");
            }
            return null;
        }
    }

    private static void pause(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    /** The first usable name among the given address keys, skipping wards, numbers and postcodes. */
    private static String pick(JsonNode node, List<String> keys) {
        JsonNode address = node == null ? null : node.get("address");
        if (address == null) {
            return null;
        }
        for (String key : keys) {
            JsonNode value = address.get(key);
            if (value != null) {
                String name = tidy(value.asText());
                if (usable(name)) {
                    return name;
                }
            }
        }
        return null;
    }

    /**
     * South African areas often come back as "Ward 33, Boksburg, Ekurhuleni, Gauteng, ...". When that
     * happens, the name after the ward is the town.
     */
    private static String fromDisplayName(JsonNode node) {
        JsonNode display = node == null ? null : node.get("display_name");
        if (display == null) {
            return null;
        }
        String[] parts = display.asText().split(",");
        boolean sawWard = false;
        for (String part : parts) {
            String name = tidy(part);
            if (isWard(name)) {
                sawWard = true;
                continue;
            }
            if (!sawWard || !usable(name)) {
                continue;
            }
            String lower = name.toLowerCase(Locale.ROOT);
            if (lower.contains("municipality") || lower.contains("district") || lower.contains("province")
                    || lower.equals("south africa")) {
                return null;
            }
            return name;
        }
        return null;
    }

    private static boolean isWard(String name) {
        return name.matches("(?i).*\\bward\\s*\\d+.*");
    }

    private static boolean usable(String name) {
        return !name.isBlank() && !isWard(name) && !Character.isDigit(name.charAt(0));
    }

    /** Removes council wording such as "City of ... Metropolitan Municipality" so only the place name is left. */
    private static String tidy(String name) {
        String n = name.trim();
        n = n.replaceAll("(?i)\\s+(metropolitan|local|district)?\\s*municipality$", "");
        n = n.replaceAll("(?i)^(city of|municipality of)\\s+", "");
        return n.trim();
    }
}
