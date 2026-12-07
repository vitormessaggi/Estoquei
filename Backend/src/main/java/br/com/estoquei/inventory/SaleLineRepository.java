package br.com.estoquei.inventory;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

interface SaleLineRepository extends JpaRepository<SaleLine, UUID> {
    interface PackedUnits {
        String getPlataforma();
        java.math.BigDecimal getUnidades();
    }

    @org.springframework.data.jpa.repository.Query(value = """
            SELECT platform AS plataforma, SUM(quantity) AS unidades
            FROM sale_lines WHERE store_id = :storeId AND packed
            GROUP BY platform
            """, nativeQuery = true)
    List<PackedUnits> packedUnits(UUID storeId);

    List<SaleLine> findByStoreIdOrderByCreatedAtDesc(UUID storeId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<SaleLine> findByIdAndStoreId(UUID id, UUID storeId);
}
