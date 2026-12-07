package com.luvana.web;

import com.luvana.dto.Dtos.CardResponse;
import com.luvana.dto.Dtos.MatchResponse;
import com.luvana.dto.Dtos.MessageDto;
import com.luvana.dto.Dtos.NotificationsResponse;
import com.luvana.dto.Dtos.SendMessageRequest;
import com.luvana.dto.Dtos.SwipeRequest;
import com.luvana.dto.Dtos.SwipeResponse;
import com.luvana.service.SocialService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class SocialController {

    private final SocialService social;

    public SocialController(SocialService social) {
        this.social = social;
    }

    @GetMapping("/api/discover")
    public List<CardResponse> discover(@AuthenticationPrincipal UUID userId) {
        return social.discover(userId);
    }

    @GetMapping("/api/likes")
    public List<CardResponse> likes(@AuthenticationPrincipal UUID userId) {
        return social.likesReceived(userId);
    }

    @GetMapping("/api/notifications")
    public NotificationsResponse notifications(@AuthenticationPrincipal UUID userId) {
        return social.notifications(userId);
    }

    @PostMapping("/api/seen/{tab}")
    public ResponseEntity<Void> seen(@AuthenticationPrincipal UUID userId, @PathVariable String tab) {
        social.markSeen(userId, tab);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/api/swipes/{targetId}")
    public SwipeResponse swipe(@AuthenticationPrincipal UUID userId, @PathVariable UUID targetId,
                               @RequestBody SwipeRequest request) {
        return social.swipe(userId, targetId, request.liked());
    }

    @GetMapping("/api/matches")
    public List<MatchResponse> matches(@AuthenticationPrincipal UUID userId) {
        return social.matches(userId);
    }

    @GetMapping("/api/matches/{otherId}/profile")
    public CardResponse matchProfile(@AuthenticationPrincipal UUID userId, @PathVariable UUID otherId) {
        return social.matchProfile(userId, otherId);
    }

    @PostMapping("/api/matches/{otherId}/remove")
    public ResponseEntity<Void> removeMatch(@AuthenticationPrincipal UUID userId, @PathVariable UUID otherId) {
        social.removeMatch(userId, otherId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/chats/{otherId}/messages")
    public List<MessageDto> messages(@AuthenticationPrincipal UUID userId, @PathVariable UUID otherId) {
        return social.conversation(userId, otherId);
    }

    @PostMapping("/api/chats/{otherId}/messages")
    public MessageDto send(@AuthenticationPrincipal UUID userId, @PathVariable UUID otherId,
                           @Valid @RequestBody SendMessageRequest request) {
        return social.send(userId, otherId, request.body());
    }
}
