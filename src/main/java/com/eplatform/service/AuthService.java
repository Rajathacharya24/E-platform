package com.eplatform.service;

import com.eplatform.config.ApiException;
import com.eplatform.dto.LoginRequest;
import com.eplatform.dto.RegisterRequest;
import com.eplatform.model.User;
import com.eplatform.repository.UserRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    public static final String SESSION_USER_ID = "userId";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public User register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw ApiException.badRequest("An account with this email already exists");
        }
        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole("USER");
        return userRepository.save(user);
    }

    public User login(LoginRequest request) {
        User user = userRepository.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> ApiException.unauthorized("Invalid email or password"));
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw ApiException.unauthorized("Invalid email or password");
        }
        return user;
    }

    public User currentUser(HttpSession session) {
        Object userId = session.getAttribute(SESSION_USER_ID);
        if (userId == null) {
            return null;
        }
        return userRepository.findById((Long) userId).orElse(null);
    }

    public User requireUser(HttpSession session) {
        User user = currentUser(session);
        if (user == null) {
            throw ApiException.unauthorized("Please sign in to continue");
        }
        return user;
    }

    public User requireAdmin(HttpSession session) {
        User user = requireUser(session);
        if (!"ADMIN".equals(user.getRole())) {
            throw ApiException.forbidden("Admin access required");
        }
        return user;
    }
}
