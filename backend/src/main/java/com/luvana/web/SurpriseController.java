package com.luvana.web;

import com.luvana.dto.Dtos.OptInRequest;
import com.luvana.dto.Dtos.SurpriseResponse;
import com.luvana.service.SurpriseService;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class SurpriseController {

    private final SurpriseService surprise;

    public SurpriseController(SurpriseService surprise) {
        this.surprise = surprise;
    }

    @GetMapping("/api/surprise/status")
    public SurpriseResponse status(@AuthenticationPrincipal UUID userId) {
        return surprise.status(userId);
    }

    @PutMapping("/api/surprise/opt-in")
    public SurpriseResponse optIn(@AuthenticationPrincipal UUID userId, @RequestBody OptInRequest request) {
        return surprise.setOptIn(userId, request.on());
    }

    @PostMapping("/api/surprise/join")
    public SurpriseResponse join(@AuthenticationPrincipal UUID userId) {
        return surprise.join(userId);
    }
}
