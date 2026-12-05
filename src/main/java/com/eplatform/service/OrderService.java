package com.eplatform.service;

import com.eplatform.config.ApiException;
import com.eplatform.dto.OrderItemResponse;
import com.eplatform.dto.OrderResponse;
import com.eplatform.model.CartItem;
import com.eplatform.model.Order;
import com.eplatform.model.OrderItem;
import com.eplatform.model.Product;
import com.eplatform.model.User;
import com.eplatform.repository.CartItemRepository;
import com.eplatform.repository.OrderRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

@Service
public class OrderService {

    private static final Set<String> STATUSES = Set.of("PLACED", "SHIPPED", "DELIVERED", "CANCELLED");

    private final OrderRepository orderRepository;
    private final CartItemRepository cartItemRepository;

    public OrderService(OrderRepository orderRepository, CartItemRepository cartItemRepository) {
        this.orderRepository = orderRepository;
        this.cartItemRepository = cartItemRepository;
    }

    @Transactional
    public OrderResponse checkout(User user) {
        List<CartItem> cartItems = cartItemRepository.findByUserIdOrderByIdAsc(user.getId());
        if (cartItems.isEmpty()) {
            throw ApiException.badRequest("Your cart is empty");
        }

        Order order = new Order();
        order.setUser(user);

        BigDecimal total = BigDecimal.ZERO;
        for (CartItem cartItem : cartItems) {
            Product product = cartItem.getProduct();
            if (cartItem.getQuantity() > product.getStock()) {
                throw ApiException.badRequest("Not enough stock for " + product.getName());
            }
            product.setStock(product.getStock() - cartItem.getQuantity());

            OrderItem orderItem = new OrderItem();
            orderItem.setOrder(order);
            orderItem.setProductId(product.getId());
            orderItem.setProductName(product.getName());
            orderItem.setPrice(product.getPrice());
            orderItem.setQuantity(cartItem.getQuantity());
            order.getItems().add(orderItem);

            total = total.add(product.getPrice().multiply(BigDecimal.valueOf(cartItem.getQuantity())));
        }

        order.setTotal(total);
        order.setStatus("PLACED");
        Order saved = orderRepository.save(order);

        cartItemRepository.deleteAll(cartItems);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> listFor(User user) {
        List<Order> orders = "ADMIN".equals(user.getRole())
                ? orderRepository.findAllByOrderByCreatedAtDesc()
                : orderRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        return orders.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse get(User user, Long orderId) {
        Order order = findOrder(orderId);
        if (!"ADMIN".equals(user.getRole()) && !order.getUser().getId().equals(user.getId())) {
            throw ApiException.forbidden("You cannot view this order");
        }
        return toResponse(order);
    }

    @Transactional
    public OrderResponse updateStatus(Long orderId, String status) {
        String normalized = status == null ? "" : status.trim().toUpperCase();
        if (!STATUSES.contains(normalized)) {
            throw ApiException.badRequest("Invalid order status");
        }
        Order order = findOrder(orderId);
        order.setStatus(normalized);
        return toResponse(orderRepository.save(order));
    }

    private Order findOrder(Long orderId) {
        return orderRepository.findById(orderId)
                .orElseThrow(() -> ApiException.notFound("Order not found"));
    }

    public OrderResponse toResponse(Order order) {
        List<OrderItemResponse> items = order.getItems().stream()
                .map(item -> new OrderItemResponse(
                        item.getProductId(),
                        item.getProductName(),
                        item.getPrice(),
                        item.getQuantity()))
                .toList();
        return new OrderResponse(
                order.getId(),
                order.getUser().getName(),
                order.getUser().getEmail(),
                order.getTotal(),
                order.getStatus(),
                order.getCreatedAt(),
                items);
    }
}
