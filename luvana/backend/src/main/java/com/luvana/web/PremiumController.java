package com.luvana.web;

import com.luvana.dto.Dtos.CheckoutResponse;
import com.luvana.service.PremiumService;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class PremiumController {

    private final PremiumService premium;

    public PremiumController(PremiumService premium) {
        this.premium = premium;
    }

    /** Starts a R50 payment; the browser then posts the returned fields to PayFast. */
    @PostMapping("/api/premium/checkout")
    public CheckoutResponse checkout(@AuthenticationPrincipal UUID userId) {
        return premium.checkout(userId);
    }

    /** Called by PayFast's servers (not by the browser) when a payment finishes. Public, but verified. */
    @PostMapping(value = "/api/premium/notify", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    public ResponseEntity<Void> notify(@RequestBody String body) {
        return premium.handleNotify(body)
                ? ResponseEntity.ok().build()
                : ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
    }
}
