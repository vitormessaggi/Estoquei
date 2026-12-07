package br.com.estoquei.inventory;

import java.net.URI;
import java.util.UUID;

import br.com.estoquei.account.AccountPrincipal;
import br.com.estoquei.api.PageResponse;
import br.com.estoquei.inventory.InventoryPayloads.MovementData;
import br.com.estoquei.inventory.InventoryPayloads.MovementView;
import br.com.estoquei.inventory.InventoryPayloads.OperationalProduct;
import br.com.estoquei.inventory.InventoryPayloads.ProductData;
import br.com.estoquei.inventory.InventoryPayloads.ProductStatus;
import br.com.estoquei.inventory.InventoryPayloads.ProductView;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/produtos")
class InventoryController {
    private final InventoryService inventory;

    InventoryController(InventoryService inventory) {
        this.inventory = inventory;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<ProductView> create(@AuthenticationPrincipal AccountPrincipal account,
                                       @Valid @RequestBody ProductData data) {
        var product = inventory.create(account.inventoryId(), data);
        return ResponseEntity.created(URI.create("/api/v1/produtos/" + product.id())).body(product);
    }

    @GetMapping
    PageResponse<ProductView> list(@AuthenticationPrincipal AccountPrincipal account,
                                   @RequestParam(defaultValue = "true") boolean ativo,
                                   @RequestParam(defaultValue = "false") boolean estoqueBaixo,
                                   @RequestParam(defaultValue = "0") int page,
                                   @RequestParam(defaultValue = "20") int size) {
        return inventory.list(account.inventoryId(), ativo, estoqueBaixo, page, size);
    }

    @GetMapping("/operacao")
    PageResponse<OperationalProduct> operationalProducts(@AuthenticationPrincipal AccountPrincipal account,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return inventory.operationalProducts(account.inventoryId(), page, size);
    }

    @GetMapping("/{id}")
    ProductView get(@AuthenticationPrincipal AccountPrincipal account, @PathVariable UUID id) {
        return inventory.get(account.inventoryId(), id);
    }

    @PutMapping(path = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    ProductView update(@AuthenticationPrincipal AccountPrincipal account, @PathVariable UUID id,
                       @Valid @RequestBody ProductData data) {
        return inventory.update(account.inventoryId(), id, data);
    }

    @PutMapping(path = "/{id}/status", consumes = MediaType.APPLICATION_JSON_VALUE)
    ProductView changeStatus(@AuthenticationPrincipal AccountPrincipal account, @PathVariable UUID id,
                             @Valid @RequestBody ProductStatus status) {
        return inventory.changeStatus(account.inventoryId(), id, status.ativo());
    }

    @PostMapping(path = "/{id}/movimentacoes", consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<MovementView> move(@AuthenticationPrincipal AccountPrincipal account, @PathVariable UUID id,
                                      @Valid @RequestBody MovementData data) {
        var result = inventory.move(account.inventoryId(), id, account.email(), data);
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(result.movement());
    }

    @GetMapping("/{id}/movimentacoes")
    PageResponse<MovementView> history(@AuthenticationPrincipal AccountPrincipal account, @PathVariable UUID id,
                                      @RequestParam(defaultValue = "0") int page,
                                      @RequestParam(defaultValue = "20") int size) {
        return inventory.history(account.inventoryId(), id, page, size);
    }
}
