package com.luvana.service;

import com.luvana.model.User;
import com.luvana.repo.SwipeRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Free accounts can send a limited number of likes per day. Premium accounts are unlimited. */
@Service
public class LikeLimitService {

    private final SwipeRepository swipes;
    private final int dailyLimit;
    private final ZoneId zone;

    public LikeLimitService(SwipeRepository swipes,
                            @Value("${luvana.likes.daily-limit:15}") int dailyLimit,
                            @Value("${luvana.likes.timezone:Africa/Johannesburg}") String zone) {
        this.swipes = swipes;
        this.dailyLimit = dailyLimit;
        this.zone = ZoneId.of(zone);
    }

    public int dailyLimit() {
        return dailyLimit;
    }

    private Instant startOfToday() {
        return LocalDate.now(zone).atStartOfDay(zone).toInstant();
    }

    /** Likes still available today, or null when the person has unlimited likes (premium). */
    public Integer likesLeft(User u) {
        if (u.isPremium()) {
            return null;
        }
        long used = swipes.countLikesSentSince(u.getId(), startOfToday());
        return (int) Math.max(0, dailyLimit - used);
    }

    /** Throws when a free user has used up today's likes. */
    public void requireAllowance(User u) {
        Integer left = likesLeft(u);
        if (left != null && left <= 0) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "LIKE_LIMIT",
                    "You've used your " + dailyLimit + " free likes for today. Go Premium for unlimited likes, "
                            + "or come back tomorrow.");
        }
    }
}
