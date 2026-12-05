package com.eplatform.service;

import com.eplatform.config.ApiException;
import com.eplatform.dto.CartItemResponse;
import com.eplatform.dto.CartRequest;
import com.eplatform.dto.CartResponse;
import com.eplatform.model.CartItem;
import com.eplatform.model.Product;
import com.eplatform.model.User;
import com.eplatform.repository.CartItemRepository;
import com.eplatform.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
public class CartService {

    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;

    public CartService(CartItemRepository cartItemRepository, ProductRepository productRepository) {
        this.cartItemRepository = cartItemRepository;
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public CartResponse getCart(User user) {
        List<CartItemResponse> items = cartItemRepository.findByUserIdOrderByIdAsc(user.getId()).stream()
                .map(this::toResponse)
                .toList();
        int itemCount = items.stream().mapToInt(CartItemResponse::quantity).sum();
        BigDecimal total = items.stream()
                .map(CartItemResponse::lineTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new CartResponse(items, itemCount, total);
    }

    @Transactional
    public CartResponse add(User user, CartRequest request) {
        Product product = productRepository.findById(request.productId())
                .orElseThrow(() -> ApiException.notFound("Product not found"));
        if (product.getStock() < 1) {
            throw ApiException.badRequest("This product is out of stock");
        }

        CartItem item = cartItemRepository.findByUserIdAndProductId(user.getId(), product.getId())
                .orElseGet(() -> {
                    CartItem created = new CartItem();
                    created.setUser(user);
                    created.setProduct(product);
                    created.setQuantity(0);
                    return created;
                });

        int newQuantity = item.getQuantity() + request.quantity();
        if (newQuantity > product.getStock()) {
            throw ApiException.badRequest("Only " + product.getStock() + " unit(s) available");
        }
        item.setQuantity(newQuantity);
        cartItemRepository.save(item);
        return getCart(user);
    }

    @Transactional
    public CartResponse update(User user, Long itemId, int quantity) {
        CartItem item = cartItemRepository.findByIdAndUserId(itemId, user.getId())
                .orElseThrow(() -> ApiException.notFound("Cart item not found"));
        if (quantity > item.getProduct().getStock()) {
            throw ApiException.badRequest("Only " + item.getProduct().getStock() + " unit(s) available");
        }
        item.setQuantity(quantity);
        cartItemRepository.save(item);
        return getCart(user);
    }

    @Transactional
    public CartResponse remove(User user, Long itemId) {
        CartItem item = cartItemRepository.findByIdAndUserId(itemId, user.getId())
                .orElseThrow(() -> ApiException.notFound("Cart item not found"));
        cartItemRepository.delete(item);
        return getCart(user);
    }

    private CartItemResponse toResponse(CartItem item) {
        BigDecimal lineTotal = item.getProduct().getPrice()
                .multiply(BigDecimal.valueOf(item.getQuantity()));
        return new CartItemResponse(item.getId(), item.getProduct(), item.getQuantity(), lineTotal);
    }
}
