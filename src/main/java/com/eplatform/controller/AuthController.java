package com.eplatform.controller;

import com.eplatform.config.ApiException;
import com.eplatform.dto.LoginRequest;
import com.eplatform.dto.RegisterRequest;
import com.eplatform.model.User;
import com.eplatform.service.AuthService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<User> register(@Valid @RequestBody RegisterRequest request, HttpSession session) {
        User user = authService.register(request);
        session.setAttribute(AuthService.SESSION_USER_ID, user.getId());
        return ResponseEntity.status(HttpStatus.CREATED).body(user);
    }

    @PostMapping("/login")
    public User login(@Valid @RequestBody LoginRequest request, HttpSession session) {
        User user = authService.login(request);
        session.setAttribute(AuthService.SESSION_USER_ID, user.getId());
        return user;
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpSession session) {
        session.invalidate();
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public User me(HttpSession session) {
        User user = authService.currentUser(session);
        if (user == null) {
            throw ApiException.unauthorized("Not signed in");
        }
        return user;
    }
}
