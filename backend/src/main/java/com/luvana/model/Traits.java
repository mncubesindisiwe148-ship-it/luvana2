package com.luvana.model;

import java.util.Arrays;
import java.util.List;
import java.util.Set;

/** The fixed choices for the "Traits" part of a profile. The website uses the same codes. */
public final class Traits {

    public static final int MIN_HEIGHT_CM = 140;
    public static final int MAX_HEIGHT_CM = 220;
    public static final int MIN_INTERESTS = 3;
    public static final int MAX_INTERESTS = 8;

    public static final Set<String> SKIN_TONES = Set.of("FAIR", "LIGHT", "MEDIUM", "OLIVE", "BROWN", "DARK");

    /** Deliberately has no casual / hook-up option. */
    public static final Set<String> INTENTIONS =
            Set.of("LONG_TERM", "MARRIAGE", "SHORT_TERM_OPEN", "FRIENDS_FIRST", "FIGURING_OUT");

    public static final Set<String> INTERESTS = Set.of(
            "MUSIC", "TRAVEL", "COOKING", "FITNESS", "READING", "MOVIES", "GAMING", "HIKING", "ART", "DANCING",
            "PHOTOGRAPHY", "FAITH", "FOOTBALL", "COFFEE", "FOODIE", "FASHION", "TECH", "ANIMALS", "NATURE",
            "VOLUNTEERING", "COMEDY", "BEACH", "ROAD_TRIPS", "YOGA", "WRITING", "PODCASTS", "GARDENING", "BRAAI",
            "SINGING", "BOARD_GAMES");

    private Traits() {
    }

    public static List<String> split(String stored) {
        if (stored == null || stored.isBlank()) {
            return List.of();
        }
        return Arrays.stream(stored.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    public static String join(List<String> codes) {
        return String.join(",", codes);
    }
}
