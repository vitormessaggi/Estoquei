package br.com.estoquei.inventory;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "stock_movements")
class StockMovement {
    @Id
    UUID id;
    UUID productId;
    UUID requestId;
    @Enumerated(EnumType.STRING)
    MovementType type;
    long quantity;
    long balanceAfter;
    String actorEmail;
    String reason;
    Instant createdAt;

    protected StockMovement() {
    }

    StockMovement(Product product, UUID requestId, MovementType type, long quantity, String reason) {
        this.id = UUID.randomUUID();
        this.productId = product.id;
        this.requestId = requestId;
        this.type = type;
        this.quantity = quantity;
        this.balanceAfter = product.stock;
        this.reason = reason;
        this.createdAt = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
    }
}
