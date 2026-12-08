package com.luvana.service;

import com.luvana.dto.Dtos.CardResponse;
import com.luvana.dto.Dtos.MatchResponse;
import com.luvana.dto.Dtos.MessageDto;
import com.luvana.dto.Dtos.NotificationsResponse;
import com.luvana.dto.Dtos.SwipeResponse;
import com.luvana.model.Gender;
import com.luvana.model.Interest;
import com.luvana.model.Message;
import com.luvana.model.Swipe;
import com.luvana.model.User;
import com.luvana.repo.MessageRepository;
import com.luvana.repo.PhotoRepository;
import com.luvana.repo.SwipeRepository;
import com.luvana.repo.UserRepository;
import com.luvana.repo.VoiceNoteRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SocialService {

    private final UserRepository users;
    private final VoiceNoteRepository voices;
    private final SwipeRepository swipes;
    private final MessageRepository messages;
    private final PhotoRepository photos;

    public SocialService(UserRepository users, VoiceNoteRepository voices,
                         SwipeRepository swipes, MessageRepository messages, PhotoRepository photos) {
        this.users = users;
        this.voices = voices;
        this.swipes = swipes;
        this.messages = messages;
        this.photos = photos;
    }

    /** Verified profiles are put in front of people this many times more often. */
    private static final int VERIFIED_WEIGHT = 5;
    private static final int DISCOVER_POOL = 80;
    private static final int DISCOVER_PAGE = 20;

    @Transactional(readOnly = true)
    public List<CardResponse> discover(UUID meId) {
        User me = requireComplete(meId);
        List<Gender> genders = switch (me.getInterestedIn()) {
            case MEN -> List.of(Gender.MAN);
            case WOMEN -> List.of(Gender.WOMAN);
            case EVERYONE -> List.of(Gender.values());
        };
        List<Interest> interests = switch (me.getGender()) {
            case MAN -> List.of(Interest.MEN, Interest.EVERYONE);
            case WOMAN -> List.of(Interest.WOMEN, Interest.EVERYONE);
            case NONBINARY -> List.of(Interest.EVERYONE);
        };
        List<User> pool = users.discover(meId, genders, interests, PageRequest.of(0, DISCOVER_POOL));
        return weightedPick(pool, DISCOVER_PAGE).stream().map(this::card).toList();
    }

    /**
     * Picks {@code count} people at random, but a verified person is {@value #VERIFIED_WEIGHT} times as likely to be
     * picked (and to be placed early) as an unverified one. Uses weighted sampling without replacement.
     */
    private static List<User> weightedPick(List<User> pool, int count) {
        java.util.concurrent.ThreadLocalRandom rnd = java.util.concurrent.ThreadLocalRandom.current();
        Map<User, Double> keys = new HashMap<>();
        for (User u : pool) {
            double weight = u.isVerified() ? VERIFIED_WEIGHT : 1;
            keys.put(u, Math.pow(rnd.nextDouble(), 1.0 / weight));
        }
        return pool.stream()
                .sorted((a, b) -> Double.compare(keys.get(b), keys.get(a)))
                .limit(count)
                .toList();
    }

    /** Everyone who liked me and is still waiting for an answer. Liking them back creates the match. */
    @Transactional(readOnly = true)
    public List<CardResponse> likesReceived(UUID meId) {
        requireComplete(meId);
        List<Swipe> pending = swipes.pendingLikes(meId, PageRequest.of(0, 50));
        Map<UUID, User> byId = users.findAllById(pending.stream().map(Swipe::getFromUserId).toList()).stream()
                .collect(Collectors.toMap(User::getId, u -> u));
        List<CardResponse> out = new ArrayList<>();
        for (Swipe s : pending) {
            User u = byId.get(s.getFromUserId());
            if (u != null && u.isProfileComplete()) {
                out.add(card(u));
            }
        }
        return out;
    }

    @Transactional
    public SwipeResponse swipe(UUID meId, UUID targetId, boolean liked) {
        if (meId.equals(targetId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SELF_SWIPE", "You can't swipe on yourself.");
        }
        User me = requireComplete(meId);
        User target = users.findById(targetId).filter(User::isProfileComplete).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "NO_USER", "That profile isn't available."));

        if (swipes.findByFromUserIdAndToUserId(meId, targetId).isEmpty()) {
            Swipe s = new Swipe();
            s.setFromUserId(meId);
            s.setToUserId(targetId);
            s.setLiked(liked);
            swipes.save(s);
        }
        boolean matched = isMatched(meId, targetId);
        swipes.flush();
        return new SwipeResponse(matched, targetId, target.getFirstName());
    }

    /**
     * Removes a match. The conversation is deleted and my side becomes a "pass", so the two of us stop being
     * matched and this person doesn't come back in my Discover. The other person is not notified.
     */
    @Transactional
    public void removeMatch(UUID meId, UUID otherId) {
        requireMatch(meId, otherId);
        Swipe mine = swipes.findByFromUserIdAndToUserId(meId, otherId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "NOT_MATCHED", "That match no longer exists."));
        mine.setLiked(false);
        swipes.save(mine);
        messages.deleteBetween(meId, otherId);
    }

    /** The full profile of someone I'm matched with. Only matches can be viewed this way. */
    @Transactional(readOnly = true)
    public CardResponse matchProfile(UUID meId, UUID otherId) {
        requireMatch(meId, otherId);
        User other = users.findById(otherId).filter(User::isProfileComplete).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "NO_USER", "That profile isn't available."));
        return card(other);
    }

    @Transactional(readOnly = true)
    public List<MatchResponse> matches(UUID meId) {
        Map<UUID, Integer> unread = new HashMap<>();
        for (Object[] row : messages.unreadBySender(meId)) {
            unread.put((UUID) row[0], ((Number) row[1]).intValue());
        }
        return users.matches(meId).stream()
                .map(u -> new MatchResponse(u.getId(), u.getFirstName(),
                        ProfileService.ageOf(u.getBirthDate()), u.getCity(), unread.getOrDefault(u.getId(), 0),
                        u.isVerified()))
                .toList();
    }

    /** Opening a conversation marks the other person's messages as read. */
    @Transactional
    public List<MessageDto> conversation(UUID meId, UUID otherId) {
        requireMatch(meId, otherId);
        messages.markRead(meId, otherId, Instant.now());
        List<Message> latest = new ArrayList<>(messages.conversation(meId, otherId, PageRequest.of(0, 200)));
        Collections.reverse(latest);
        return latest.stream().map(SocialService::dto).toList();
    }

    @Transactional
    public MessageDto send(UUID meId, UUID otherId, String body) {
        requireMatch(meId, otherId);
        String text = body == null ? "" : body.trim();
        if (text.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_MESSAGE", "Message can't be empty.");
        }
        Message m = new Message();
        m.setSenderId(meId);
        m.setRecipientId(otherId);
        m.setBody(text);
        return dto(messages.saveAndFlush(m));
    }

    /** Numbers for the +n badges: new likes, and new matches plus unread messages. */
    @Transactional(readOnly = true)
    public NotificationsResponse notifications(UUID meId) {
        User me = load(meId);
        if (!me.isProfileComplete()) {
            return new NotificationsResponse(0, 0);
        }
        int likes = (int) swipes.countNewLikes(meId, me.getLikesSeenAt());
        int newMatches = (int) swipes.countNewMatches(meId, me.getMatchesSeenAt());
        int unread = (int) messages.countByRecipientIdAndReadAtIsNull(meId);
        return new NotificationsResponse(likes, newMatches + unread);
    }

    /** Called when the user opens the Likes or Matches tab, so its badge clears. */
    @Transactional
    public void markSeen(UUID meId, String tab) {
        User me = load(meId);
        switch (tab) {
            case "likes" -> me.setLikesSeenAt(Instant.now());
            case "matches" -> me.setMatchesSeenAt(Instant.now());
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_TAB", "Unknown tab.");
        }
        users.save(me);
    }

    /** True when both people have liked each other. Photos are only shown sharp to matches. */
    @Transactional(readOnly = true)
    public boolean areMatched(UUID a, UUID b) {
        return isMatched(a, b);
    }

    private boolean isMatched(UUID a, UUID b) {
        return swipes.existsByFromUserIdAndToUserIdAndLikedTrue(a, b)
                && swipes.existsByFromUserIdAndToUserIdAndLikedTrue(b, a);
    }

    private void requireMatch(UUID a, UUID b) {
        if (!isMatched(a, b)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NOT_MATCHED", "You can only chat with your matches.");
        }
    }

    private User load(UUID id) {
        return users.findById(id).orElseThrow(() ->
                new ApiException(HttpStatus.UNAUTHORIZED, "NO_USER", "Please sign in again."));
    }

    private User requireComplete(UUID id) {
        User u = load(id);
        if (!u.isProfileComplete()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PROFILE_INCOMPLETE",
                    "Finish your profile and record your voice note first.");
        }
        return u;
    }

    private CardResponse card(User u) {
        return new CardResponse(u.getId(), u.getFirstName(), ProfileService.ageOf(u.getBirthDate()), u.getCity(),
                u.getBio(), u.getPromptQuestion(), u.getPromptAnswer(), voices.findDuration(u.getId()).orElse(null),
                photos.slots(u.getId()), u.isVerified(), u.getHeightCm(), u.getSkinTone(), u.getIntention(),
                com.luvana.model.Traits.split(u.getInterests()));
    }

    private static MessageDto dto(Message m) {
        return new MessageDto(m.getId(), m.getSenderId(), m.getBody(), m.getCreatedAt());
    }
}
