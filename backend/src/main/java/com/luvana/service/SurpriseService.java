package com.luvana.service;

import com.luvana.dto.Dtos.CardResponse;
import com.luvana.dto.Dtos.SurpriseResponse;
import com.luvana.model.Gender;
import com.luvana.model.Interest;
import com.luvana.model.Swipe;
import com.luvana.model.SurpriseLog;
import com.luvana.model.User;
import com.luvana.repo.SurpriseLogRepository;
import com.luvana.repo.SwipeRepository;
import com.luvana.repo.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * "Surprise me": people who switch it on can be picked. Tapping the button pairs you straight away with a random
 * stranger from that group, and the two of you become a match. You can start {@value #DAILY_LIMIT} surprises in
 * any 24 hours. People who have received no likes yet are picked more often, so new profiles get noticed.
 */
@Service
public class SurpriseService {

    public static final int DAILY_LIMIT = 3;
    private static final int POOL = 60;
    private static final int NEWCOMER_WEIGHT = 4;

    private final UserRepository users;
    private final SwipeRepository swipes;
    private final SurpriseLogRepository log;
    private final SocialService social;

    public SurpriseService(UserRepository users, SwipeRepository swipes, SurpriseLogRepository log,
                           SocialService social) {
        this.users = users;
        this.swipes = swipes;
        this.log = log;
        this.social = social;
    }

    @Transactional(readOnly = true)
    public SurpriseResponse status(UUID meId) {
        User me = load(meId);
        return new SurpriseResponse("NONE", null, me.isSurpriseOptIn(), remaining(meId));
    }

    @Transactional
    public SurpriseResponse setOptIn(UUID meId, boolean on) {
        User me = load(meId);
        if (on && !me.isProfileComplete()) {
            throw incomplete();
        }
        me.setSurpriseOptIn(on);
        users.save(me);
        return new SurpriseResponse("NONE", null, on, remaining(meId));
    }

    @Transactional
    public SurpriseResponse join(UUID meId) {
        User me = load(meId);
        if (!me.isProfileComplete()) {
            throw incomplete();
        }
        if (!me.isSurpriseOptIn()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NOT_OPTED_IN",
                    "Switch on 'Let people surprise me' first. Surprise me only pairs people who have it on.");
        }
        int left = remaining(meId);
        if (left <= 0) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "SURPRISE_LIMIT",
                    "You've used your " + DAILY_LIMIT + " surprises for today. Try again tomorrow.");
        }

        List<User> pool = users.surpriseCandidates(meId, gendersFor(me), interestsFor(me), PageRequest.of(0, POOL));
        User pick = pickOne(pool);
        if (pick == null) {
            return new SurpriseResponse("NONE", null, true, left);
        }
        like(meId, pick.getId());
        like(pick.getId(), meId);
        swipes.flush();
        log.save(new SurpriseLog(meId, pick.getId()));
        CardResponse card = social.matchProfile(meId, pick.getId());
        return new SurpriseResponse("MATCHED", card, true, left - 1);
    }

    private int remaining(UUID meId) {
        long used = log.countByUserIdAndCreatedAtAfter(meId, Instant.now().minus(Duration.ofHours(24)));
        return (int) Math.max(0, DAILY_LIMIT - used);
    }

    /** Random pick where people with no likes yet are {@value #NEWCOMER_WEIGHT} times as likely. */
    private User pickOne(List<User> pool) {
        if (pool.isEmpty()) {
            return null;
        }
        Map<UUID, Long> likes = new HashMap<>();
        for (Object[] row : swipes.likeCounts(pool.stream().map(User::getId).toList())) {
            likes.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        double total = 0;
        double[] weights = new double[pool.size()];
        for (int i = 0; i < pool.size(); i++) {
            weights[i] = likes.getOrDefault(pool.get(i).getId(), 0L) == 0 ? NEWCOMER_WEIGHT : 1;
            total += weights[i];
        }
        double roll = ThreadLocalRandom.current().nextDouble() * total;
        for (int i = 0; i < pool.size(); i++) {
            roll -= weights[i];
            if (roll < 0) {
                return pool.get(i);
            }
        }
        return pool.get(pool.size() - 1);
    }

    private void like(UUID from, UUID to) {
        Swipe s = new Swipe();
        s.setFromUserId(from);
        s.setToUserId(to);
        s.setLiked(true);
        swipes.save(s);
    }

    private static List<Gender> gendersFor(User me) {
        return switch (me.getInterestedIn()) {
            case MEN -> List.of(Gender.MAN);
            case WOMEN -> List.of(Gender.WOMAN);
            case EVERYONE -> List.of(Gender.values());
        };
    }

    private static List<Interest> interestsFor(User me) {
        return switch (me.getGender()) {
            case MAN -> List.of(Interest.MEN, Interest.EVERYONE);
            case WOMAN -> List.of(Interest.WOMEN, Interest.EVERYONE);
            case NONBINARY -> List.of(Interest.EVERYONE);
        };
    }

    private User load(UUID id) {
        return users.findById(id).orElseThrow(() ->
                new ApiException(HttpStatus.UNAUTHORIZED, "NO_USER", "Please sign in again."));
    }

    private static ApiException incomplete() {
        return new ApiException(HttpStatus.FORBIDDEN, "PROFILE_INCOMPLETE",
                "Finish your profile and record your voice note first.");
    }
}
