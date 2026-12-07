package br.com.estoquei.account;

import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "accounts")
class Account {
    @Id
    UUID id;
    String email;
    String storeName;
    String passwordHash;

    protected Account() {
    }

    Account(String email, String storeName, String passwordHash) {
        this.id = UUID.randomUUID();
        this.email = email;
        this.storeName = storeName;
        this.passwordHash = passwordHash;
    }
}
