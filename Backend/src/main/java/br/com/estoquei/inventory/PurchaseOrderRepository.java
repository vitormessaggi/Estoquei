package br.com.estoquei.inventory;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

interface PurchaseOrderRepository extends JpaRepository<PurchaseOrder, UUID> {
    List<PurchaseOrder> findByStoreIdOrderByCreatedAtDesc(UUID storeId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<PurchaseOrder> findByIdAndStoreId(UUID id, UUID storeId);
}
