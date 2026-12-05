package com.eplatform.dto;

import com.eplatform.model.Product;

public record CartItemResponse(
        Long id,
        Product product,
        Integer quantity
) {
}
