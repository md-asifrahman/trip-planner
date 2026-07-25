package com.tripplanner.service;

import com.tripplanner.dto.AuthDtos.*;
import com.tripplanner.exception.ApiException;
import com.tripplanner.model.User;
import com.tripplanner.repository.UserRepository;
import com.tripplanner.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByEmailIgnoreCase(request.email())) {
            throw ApiException.conflict("Email already registered");
        }
        User user = new User();
        user.setEmail(request.email().trim().toLowerCase());
        user.setName(request.name().trim());
        user.setPassword(passwordEncoder.encode(request.password()));
        userRepository.save(user);
        return toAuth(user);
    }

    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> ApiException.badRequest("Invalid email or password"));
        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw ApiException.badRequest("Invalid email or password");
        }
        return toAuth(user);
    }

    public UserResponse me(User user) {
        return toUser(user);
    }

    private AuthResponse toAuth(User user) {
        String token = jwtService.generateToken(user.getId(), user.getEmail());
        return new AuthResponse(token, toUser(user));
    }

    private UserResponse toUser(User user) {
        return new UserResponse(user.getId(), user.getEmail(), user.getName(), user.getAvatarUrl());
    }
}
