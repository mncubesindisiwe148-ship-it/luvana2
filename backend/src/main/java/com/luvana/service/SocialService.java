package com.luvana.service;

import com.luvana.dto.Dtos.CardResponse;
import com.luvana.dto.Dtos.MatchResponse;
import com.luvana.dto.Dtos.MessageDto;
import com.luvana.dto.Dtos.SwipeResponse;
import com.luvana.model.Gender;
import com.luvana.model.Interest;
import com.luvana.model.Message;
import com.luvana.model.Swipe;
import com.luvana.model.User;
import com.luvana.repo.MessageRepository;
import com.luvana.repo.SwipeRepository;
import com.luvana.repo.UserRepository;
import com.luvana.repo.VoiceNoteRepository;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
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

    public SocialService(UserRepository users, VoiceNoteRepository voices,
                         SwipeRepository swipes, MessageRepository messages) {
        this.users = users;
        this.voices = voices;
        this.swipes = swipes;
        this.messages = messages;
    }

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
        return users.discover(meId, genders, interests, PageRequest.of(0, 20)).stream().map(this::card).toList();
    }

    @Transactional
    public SwipeResponse swipe(UUID meId, UUID targetId, boolean liked) {
        if (meId.equals(targetId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SELF_SWIPE", "You can't swipe on yourself.");
        }
        requireComplete(meId);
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
        return new SwipeResponse(matched, targetId, target.getFirstName());
    }

    @Transactional(readOnly = true)
    public List<MatchResponse> matches(UUID meId) {
        return users.matches(meId).stream()
                .map(u -> new MatchResponse(u.getId(), u.getFirstName(),
                        ProfileService.ageOf(u.getBirthDate()), u.getCity()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MessageDto> conversation(UUID meId, UUID otherId) {
        requireMatch(meId, otherId);
        List<Message> latest = new ArrayList<>(messages.conversation(meId, otherId, PageRequest.of(0, 200)));
        Collections.reverse(latest);
        return latest.stream().map(SocialService::dto).toList();
    }

    @Transactional
    public MessageDto send(UUID meId, UUID otherId, String body) {
        requireMatch(meId, otherId);
        Message m = new Message();
        m.setSenderId(meId);
        m.setRecipientId(otherId);
        m.setBody(body.trim());
        return dto(messages.save(m));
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

    private User requireComplete(UUID id) {
        User u = users.findById(id).orElseThrow(() ->
                new ApiException(HttpStatus.UNAUTHORIZED, "NO_USER", "Please sign in again."));
        if (!u.isProfileComplete()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PROFILE_INCOMPLETE",
                    "Finish your profile and record your voice note first.");
        }
        return u;
    }

    private CardResponse card(User u) {
        return new CardResponse(u.getId(), u.getFirstName(), ProfileService.ageOf(u.getBirthDate()), u.getCity(),
                u.getBio(), u.getPromptQuestion(), u.getPromptAnswer(), voices.findDuration(u.getId()).orElse(null));
    }

    private static MessageDto dto(Message m) {
        return new MessageDto(m.getId(), m.getSenderId(), m.getBody(), m.getCreatedAt());
    }
}
