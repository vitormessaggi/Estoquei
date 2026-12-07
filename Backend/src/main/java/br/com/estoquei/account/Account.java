package br.com.estoquei.account;

import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "accounts")
class Account {
    @Id
    UUID id;
    String storeStatus = "ATIVA";
    java.time.LocalDate expiresOn = today().plusDays(30);

    static java.time.LocalDate today() {
        return java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo"));
    }

    String effectiveStatus() {
        return storeStatus.equals("ATIVA") && !expiresOn.isAfter(today()) ? "EXPIRADA" : storeStatus;
    }

    String email;
    String storeName;
    String passwordHash;
    @Enumerated(EnumType.STRING)
    AccountRole role;
    UUID storeOwnerId;

    protected Account() {
    }

    Account(String email, String storeName, String passwordHash, AccountRole role, UUID storeOwnerId) {
        this.id = UUID.randomUUID();
        this.email = email;
        this.storeName = storeName;
        this.passwordHash = passwordHash;
        this.role = role;
        this.storeOwnerId = storeOwnerId;
    }
}
