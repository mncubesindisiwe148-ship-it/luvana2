package com.luvana.web;

import com.luvana.dto.Dtos.AuthResponse;
import com.luvana.dto.Dtos.ForgotRequest;
import com.luvana.dto.Dtos.LoginRequest;
import com.luvana.dto.Dtos.MessageResponse;
import com.luvana.dto.Dtos.RegisterRequest;
import com.luvana.dto.Dtos.RegisterResponse;
import com.luvana.dto.Dtos.ResendRequest;
import com.luvana.dto.Dtos.ResetRequest;
import com.luvana.dto.Dtos.VerifyRequest;
import com.luvana.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    @PostMapping("/register")
    public RegisterResponse register(@Valid @RequestBody RegisterRequest request) {
        return auth.register(request);
    }

    @PostMapping("/verify")
    public AuthResponse verify(@Valid @RequestBody VerifyRequest request) {
        return auth.verify(request);
    }

    @PostMapping("/resend")
    public MessageResponse resend(@Valid @RequestBody ResendRequest request) {
        return auth.resend(request.email());
    }

    @PostMapping("/forgot")
    public MessageResponse forgot(@Valid @RequestBody ForgotRequest request) {
        return auth.forgotPassword(request.email());
    }

    @PostMapping("/reset")
    public MessageResponse reset(@Valid @RequestBody ResetRequest request) {
        return auth.resetPassword(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return auth.login(request);
    }
}
