package br.com.estoquei.inventory;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

interface MovementRepository extends JpaRepository<StockMovement, UUID> {
    Optional<StockMovement> findByProductIdAndRequestId(UUID productId, UUID requestId);

    Page<StockMovement> findByProductId(UUID productId, Pageable pageable);
}
