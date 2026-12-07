package br.com.estoquei.account;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

interface AccountRepository extends JpaRepository<Account, UUID> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<Account> findByIdAndRole(UUID id, AccountRole role);
    long countByRoleAndStoreStatusAndExpiresOnAfter(AccountRole role, String status, java.time.LocalDate today);
    java.util.List<Account> findByStoreOwnerIdOrderByEmail(UUID ownerId);

    Optional<Account> findByEmail(String email);

    Page<Account> findByRoleAndStoreStatusNot(AccountRole role, String status, Pageable pageable);
}
