package com.eplatform.controller;

import com.eplatform.dto.OrderResponse;
import com.eplatform.dto.StatusRequest;
import com.eplatform.model.User;
import com.eplatform.service.AuthService;
import com.eplatform.service.OrderService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;
    private final AuthService authService;

    public OrderController(OrderService orderService, AuthService authService) {
        this.orderService = orderService;
        this.authService = authService;
    }

    @PostMapping
    public ResponseEntity<OrderResponse> checkout(HttpSession session) {
        User user = authService.requireUser(session);
        return ResponseEntity.status(HttpStatus.CREATED).body(orderService.checkout(user));
    }

    @GetMapping
    public List<OrderResponse> list(HttpSession session) {
        User user = authService.requireUser(session);
        return orderService.listFor(user);
    }

    @GetMapping("/{id}")
    public OrderResponse get(@PathVariable Long id, HttpSession session) {
        User user = authService.requireUser(session);
        return orderService.get(user, id);
    }

    @PutMapping("/{id}/status")
    public OrderResponse updateStatus(@PathVariable Long id,
                                      @Valid @RequestBody StatusRequest request,
                                      HttpSession session) {
        authService.requireAdmin(session);
        return orderService.updateStatus(id, request.status());
    }
}
