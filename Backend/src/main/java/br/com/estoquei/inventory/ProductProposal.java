package br.com.estoquei.inventory;

import java.time.Instant;
import java.util.UUID;
import jakarta.persistence.*;

@Entity
@Table(name = "product_proposals")
class ProductProposal {
    @Id
    UUID id = UUID.randomUUID();
    UUID storeId;
    Instant createdAt = Instant.now();
    String sku;
    String name;
    String author;
    String status;
}
