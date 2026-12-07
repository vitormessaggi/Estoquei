package br.com.estoquei.inventory;

import java.time.Instant;
import java.util.UUID;
import jakarta.persistence.*;

@Entity
@Table(name = "sale_lines")
class SaleLine {
    @Id
    UUID id = UUID.randomUUID();
    UUID storeId;
    Instant createdAt = Instant.now();
    UUID productId;
    String productName;
    String sku;
    String platform;
    String orderNumber;
    long quantity;
    boolean packed;
}
