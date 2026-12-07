package br.com.estoquei.inventory;

import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface ProductRepository extends JpaRepository<Product, UUID> {
    Optional<Product> findByIdAndAccountId(UUID id, UUID accountId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.id = :id and p.accountId = :accountId")
    Optional<Product> findForUpdate(UUID id, UUID accountId);

    @Query("""
            select p from Product p
            where p.accountId = :accountId and p.active = :active
            and (:lowStock = false or p.stock <= p.minimumStock)
            """)
    Page<Product> list(UUID accountId, boolean active, boolean lowStock, Pageable pageable);
}
