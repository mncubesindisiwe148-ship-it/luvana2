package com.luvana.service;

import com.luvana.dto.Dtos.CardResponse;
import com.luvana.dto.Dtos.SurpriseResponse;
import com.luvana.model.Gender;
import com.luvana.model.Interest;
import com.luvana.model.Swipe;
import com.luvana.model.SurpriseEntry;
import com.luvana.model.User;
import com.luvana.repo.SurpriseRepository;
import com.luvana.repo.SwipeRepository;
import com.luvana.repo.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * "Surprise me": everyone who taps the button joins a line. The first compatible stranger already waiting is
 * paired with them at random and the two become a match straight away (a like in each direction). If nobody is
 * waiting yet, the person waits (up to 10 minutes) and finds out through the status call.
 */
@Service
public class SurpriseService {

    static final Duration WAIT = Duration.ofMinutes(10);

    private final UserRepository users;
    private final SwipeRepository swipes;
    private final SurpriseRepository queue;
    private final SocialService social;

    public SurpriseService(UserRepository users, SwipeRepository swipes, SurpriseRepository queue,
                           SocialService social) {
        this.users = users;
        this.swipes = swipes;
        this.queue = queue;
        this.social = social;
    }

    @Transactional
    public SurpriseResponse join(UUID meId) {
        User me = users.findById(meId).orElseThrow(() ->
                new ApiException(HttpStatus.UNAUTHORIZED, "NO_USER", "Please sign in again."));
        if (!me.isProfileComplete()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PROFILE_INCOMPLETE",
                    "Finish your profile and record your voice note first.");
        }
        if (queue.existsById(meId)) {
            queue.deleteById(meId);
            queue.flush();
        }

        List<SurpriseEntry> candidates = new ArrayList<>(
                queue.waiting(meId, Instant.now().minus(WAIT), PageRequest.of(0, 30)));
        Collections.shuffle(candidates);
        for (SurpriseEntry e : candidates) {
            UUID otherId = e.getUserId();
            User other = users.findById(otherId).filter(User::isProfileComplete).orElse(null);
            if (other == null || !compatible(me, other) || haveHistory(meId, otherId)) {
                continue;
            }
            if (queue.claim(otherId, meId) == 0) {
                continue; // somebody else was paired with them a moment ago
            }
            like(meId, otherId);
            like(otherId, meId);
            swipes.flush();
            queue.save(new SurpriseEntry(meId, otherId));
            return new SurpriseResponse("MATCHED", social.matchProfile(meId, otherId));
        }
        queue.save(new SurpriseEntry(meId, null));
        return new SurpriseResponse("WAITING", null);
    }

    @Transactional
    public SurpriseResponse status(UUID meId) {
        SurpriseEntry e = queue.findById(meId).orElse(null);
        if (e == null) {
            return new SurpriseResponse("IDLE", null);
        }
        if (e.getMatchedWith() != null) {
            try {
                CardResponse partner = social.matchProfile(meId, e.getMatchedWith());
                return new SurpriseResponse("MATCHED", partner);
            } catch (ApiException ex) {
                queue.delete(e); // the match was removed or the profile is gone
                return new SurpriseResponse("IDLE", null);
            }
        }
        if (e.getJoinedAt().isBefore(Instant.now().minus(WAIT))) {
            queue.delete(e);
            return new SurpriseResponse("IDLE", null);
        }
        return new SurpriseResponse("WAITING", null);
    }

    @Transactional
    public void cancel(UUID meId) {
        if (queue.existsById(meId)) {
            queue.deleteById(meId);
        }
    }

    private boolean haveHistory(UUID a, UUID b) {
        return swipes.findByFromUserIdAndToUserId(a, b).isPresent()
                || swipes.findByFromUserIdAndToUserId(b, a).isPresent();
    }

    private void like(UUID from, UUID to) {
        Swipe s = new Swipe();
        s.setFromUserId(from);
        s.setToUserId(to);
        s.setLiked(true);
        swipes.save(s);
    }

    /** Both people must be interested in the other's gender. */
    private static boolean compatible(User a, User b) {
        return wants(a.getInterestedIn(), b.getGender()) && wants(b.getInterestedIn(), a.getGender());
    }

    private static boolean wants(Interest interest, Gender gender) {
        if (interest == null || gender == null) {
            return false;
        }
        return switch (interest) {
            case MEN -> gender == Gender.MAN;
            case WOMEN -> gender == Gender.WOMAN;
            case EVERYONE -> true;
        };
    }
}
