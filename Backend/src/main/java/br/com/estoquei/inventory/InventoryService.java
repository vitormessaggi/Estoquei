package br.com.estoquei.inventory;

import java.util.Locale;
import java.util.UUID;

import br.com.estoquei.api.ApiException;
import br.com.estoquei.api.PageResponse;
import br.com.estoquei.inventory.InventoryPayloads.MovementData;
import br.com.estoquei.inventory.InventoryPayloads.MovementView;
import br.com.estoquei.inventory.InventoryPayloads.OperationalProduct;
import br.com.estoquei.inventory.InventoryPayloads.ProductData;
import br.com.estoquei.inventory.InventoryPayloads.ProductView;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class InventoryService {
    private final ProductRepository products;
    private final MovementRepository movements;

    InventoryService(ProductRepository products, MovementRepository movements) {
        this.products = products;
        this.movements = movements;
    }

    @Transactional
    public ProductView create(UUID accountId, ProductData data) {
        var product = new Product(accountId);
        applyDetails(product, data);
        return ProductView.from(products.save(product));
    }

    @Transactional(readOnly = true)
    public ProductView get(UUID accountId, UUID id) {
        return ProductView.from(products.findByIdAndAccountId(id, accountId).orElseThrow(this::productMissing));
    }

    @Transactional(readOnly = true)
    public PageResponse<ProductView> list(UUID accountId, boolean active, boolean lowStock, int page, int size) {
        var pageable = PageResponse.request(page, size, Sort.by("name", "id"));
        return PageResponse.from(products.list(accountId, active, lowStock, pageable).map(ProductView::from));
    }

    @Transactional(readOnly = true)
    public PageResponse<OperationalProduct> operationalProducts(UUID accountId, int page, int size) {
        var pageable = PageResponse.request(page, size, Sort.by("name", "id"));
        return PageResponse.from(products.list(accountId, true, false, pageable).map(OperationalProduct::from));
    }

    @Transactional
    public ProductView update(UUID accountId, UUID id, ProductData data) {
        var product = lockProduct(accountId, id);
        applyDetails(product, data);
        return ProductView.from(product);
    }

    @Transactional
    public ProductView changeStatus(UUID accountId, UUID id, boolean active) {
        var product = lockProduct(accountId, id);
        product.active = active;
        return ProductView.from(product);
    }

    @Transactional
    public RecordedMovement move(UUID accountId, UUID productId, String actor, MovementData data) {
        var product = lockProduct(accountId, productId);
        var reason = data.motivo().strip();
        var existing = movements.findByProductIdAndRequestId(productId, data.idOperacao());
        if (existing.isPresent()) {
            var movement = existing.get();
            if (movement.type != data.tipo() || movement.quantity != data.quantidade()
                    || !movement.reason.equals(reason)) {
                throw ApiException.conflict("OPERACAO_REUTILIZADA", "Este identificador já pertence a outra movimentação.");
            }
            return new RecordedMovement(MovementView.from(movement), false);
        }
        if (!product.active) {
            throw ApiException.conflict("PRODUTO_INATIVO", "Reative o produto antes de movimentar o estoque.");
        }

        long quantity = data.quantidade();
        if (data.tipo() == MovementType.SAIDA) {
            if (quantity > product.stock) {
                throw ApiException.conflict("SALDO_INSUFICIENTE", "A quantidade solicitada supera o saldo disponível.");
            }
            product.stock -= quantity;
        } else {
            if (quantity > Long.MAX_VALUE - product.stock) {
                throw ApiException.conflict("LIMITE_DE_ESTOQUE", "A entrada supera o saldo máximo suportado.");
            }
            product.stock += quantity;
        }

        var movement = new StockMovement(product, data.idOperacao(), data.tipo(), quantity, reason);
        movement.actorEmail = actor;
        return new RecordedMovement(MovementView.from(movements.save(movement)), true);
    }

    @Transactional(readOnly = true)
    public PageResponse<MovementView> history(UUID accountId, UUID productId, int page, int size) {
        if (products.findByIdAndAccountId(productId, accountId).isEmpty()) {
            throw productMissing();
        }
        var pageable = PageResponse.request(page, size, Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        return PageResponse.from(movements.findByProductId(productId, pageable).map(MovementView::from));
    }

    private Product lockProduct(UUID accountId, UUID id) {
        return products.findForUpdate(id, accountId).orElseThrow(this::productMissing);
    }

    private ApiException productMissing() {
        return new ApiException(HttpStatus.NOT_FOUND, "PRODUTO_INEXISTENTE", "Produto não encontrado.");
    }

    private void applyDetails(Product product, ProductData data) {
        product.sku = data.sku().toUpperCase(Locale.ROOT);
        product.name = data.nome().strip();
        product.description = data.descricao() == null ? null : data.descricao().strip();
        product.minimumStock = data.estoqueMinimo();
    }

    record RecordedMovement(MovementView movement, boolean created) {
    }
}
