package br.com.estoquei.inventory;

import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "products")
class Product {
    @Id
    UUID id;
    UUID accountId;
    String sku;
    String name;
    String description;
    long minimumStock;
    long stock;
    boolean active;

    protected Product() {
    }

    Product(UUID accountId) {
        this.id = UUID.randomUUID();
        this.accountId = accountId;
        this.active = true;
    }
}
