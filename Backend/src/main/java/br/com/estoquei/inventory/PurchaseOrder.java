package br.com.estoquei.inventory;

import java.time.Instant;
import java.util.UUID;
import jakarta.persistence.*;

@Entity
@Table(name = "purchase_orders")
class PurchaseOrder {
    @Id
    UUID id = UUID.randomUUID();
    UUID storeId;
    Instant createdAt = Instant.now();
    String supplier;
    String orderNumber;
    String invoice;
}
