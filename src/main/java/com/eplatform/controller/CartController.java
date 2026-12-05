package com.eplatform.controller;

import com.eplatform.dto.CartRequest;
import com.eplatform.dto.CartResponse;
import com.eplatform.dto.QuantityRequest;
import com.eplatform.model.User;
import com.eplatform.service.AuthService;
import com.eplatform.service.CartService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final CartService cartService;
    private final AuthService authService;

    public CartController(CartService cartService, AuthService authService) {
        this.cartService = cartService;
        this.authService = authService;
    }

    @GetMapping
    public CartResponse get(HttpSession session) {
        User user = authService.requireUser(session);
        return cartService.getCart(user);
    }

    @PostMapping
    public CartResponse add(@Valid @RequestBody CartRequest request, HttpSession session) {
        User user = authService.requireUser(session);
        return cartService.add(user, request);
    }

    @PutMapping("/{itemId}")
    public CartResponse update(@PathVariable Long itemId,
                               @Valid @RequestBody QuantityRequest request,
                               HttpSession session) {
        User user = authService.requireUser(session);
        return cartService.update(user, itemId, request.quantity());
    }

    @DeleteMapping("/{itemId}")
    public CartResponse remove(@PathVariable Long itemId, HttpSession session) {
        User user = authService.requireUser(session);
        return cartService.remove(user, itemId);
    }
}
