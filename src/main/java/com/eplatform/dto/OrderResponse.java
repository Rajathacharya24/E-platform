package com.eplatform.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record OrderResponse(
        Long id,
        String customerName,
        String customerEmail,
        BigDecimal total,
        String status,
        Instant createdAt,
        List<OrderItemResponse> items
) {
}
