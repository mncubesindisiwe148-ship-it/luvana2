package com.luvana.web;

import com.luvana.dto.Dtos.SurpriseResponse;
import com.luvana.service.SurpriseService;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class SurpriseController {

    private final SurpriseService surprise;

    public SurpriseController(SurpriseService surprise) {
        this.surprise = surprise;
    }

    @PostMapping("/api/surprise/join")
    public SurpriseResponse join(@AuthenticationPrincipal UUID userId) {
        return surprise.join(userId);
    }

    @GetMapping("/api/surprise/status")
    public SurpriseResponse status(@AuthenticationPrincipal UUID userId) {
        return surprise.status(userId);
    }

    @PostMapping("/api/surprise/cancel")
    public ResponseEntity<Void> cancel(@AuthenticationPrincipal UUID userId) {
        surprise.cancel(userId);
        return ResponseEntity.noContent().build();
    }
}
