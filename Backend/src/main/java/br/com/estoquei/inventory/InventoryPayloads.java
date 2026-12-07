package br.com.estoquei.inventory;

import java.time.Instant;
import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

final class InventoryPayloads {
    private InventoryPayloads() {
    }

    record ProductData(
            @NotBlank @Pattern(regexp = "[A-Za-z0-9._-]{1,64}") String sku,
            @NotBlank @Size(max = 160) String nome,
            @Size(max = 1000) String descricao,
            @NotNull @PositiveOrZero Long estoqueMinimo) {
    }

    record ProductView(UUID id, String sku, String nome, String descricao, long estoqueMinimo,
                       long saldo, boolean ativo, boolean estoqueBaixo) {
        static ProductView from(Product product) {
            return new ProductView(product.id, product.sku, product.name, product.description,
                    product.minimumStock, product.stock, product.active, product.stock <= product.minimumStock);
        }
    }

    record ProductStatus(@NotNull Boolean ativo) {
    }

    record OperationalProduct(UUID id, String sku, String nome, long saldo) {
        static OperationalProduct from(Product product) {
            return new OperationalProduct(product.id, product.sku, product.name, product.stock);
        }
    }

    record MovementData(@NotNull UUID idOperacao, @NotNull MovementType tipo,
                        @NotNull @Positive Long quantidade, @NotBlank @Size(max = 255) String motivo) {
    }

    record MovementView(UUID id, UUID produtoId, UUID idOperacao, MovementType tipo, long quantidade,
                        long saldoApos, String motivo, Instant criadoEm, String responsavel) {
        static MovementView from(StockMovement movement) {
            return new MovementView(movement.id, movement.productId, movement.requestId,
                    movement.type, movement.quantity, movement.balanceAfter, movement.reason, movement.createdAt, movement.actorEmail);
        }
    }
}
