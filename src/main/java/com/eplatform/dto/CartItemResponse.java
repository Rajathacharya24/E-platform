package com.eplatform.dto;

import com.eplatform.model.Product;

import java.math.BigDecimal;

public record CartItemResponse(
        Long id,
        Product product,
        Integer quantity,
        BigDecimal lineTotal
) {
}
