package br.com.estoquei.inventory;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import br.com.estoquei.account.AccountPrincipal;
import br.com.estoquei.account.AccountRole;
import br.com.estoquei.api.ApiException;
import br.com.estoquei.inventory.InventoryPayloads.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@Transactional
class StoreOperations {
    private final InventoryService inventory;
    private final SaleLineRepository sales;
    private final PurchaseOrderRepository purchases;
    private final ProductProposalRepository proposals;

    StoreOperations(InventoryService inventory, SaleLineRepository sales, PurchaseOrderRepository purchases,
                    ProductProposalRepository proposals) {
        this.inventory = inventory;
        this.sales = sales;
        this.purchases = purchases;
        this.proposals = proposals;
    }

    private ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "REGISTRO_INEXISTENTE", "Registro não encontrado.");
    }

    record SaleData(@NotNull UUID produtoId, @NotNull @Positive Long quantidade,
                    @NotBlank @Pattern(regexp="MELI|SHOPEE|TIKTOK") String plataforma,
                    @NotBlank @Size(max=80) String pedido) {}
    record Sale(UUID id, String produto, String sku, long quantidade, String plataforma,
                String pedido, boolean embalado, Instant criadoEm) {
        static Sale from(SaleLine line) {
            return new Sale(line.id,line.productName,line.sku,line.quantity,line.platform,line.orderNumber,
                    line.packed,line.createdAt);
        }
    }

    @GetMapping("/vendas")
    List<Sale> sales(@AuthenticationPrincipal AccountPrincipal account) {
        return sales.findByStoreIdOrderByCreatedAtDesc(account.inventoryId()).stream().map(Sale::from).toList();
    }

    @PostMapping("/vendas")
    Sale sell(@AuthenticationPrincipal AccountPrincipal account, @RequestBody @Valid SaleData data) {
        var sale = new SaleLine();
        sale.storeId = account.inventoryId();
        sale.productId = data.produtoId();
        sale.platform = data.plataforma();
        sale.orderNumber = data.pedido().strip();
        sale.quantity = data.quantidade();
        var product = inventory.get(sale.storeId, sale.productId);
        if (!product.ativo()) throw ApiException.conflict("PRODUTO_INATIVO", "Este produto está inativo.");
        if (sale.quantity > product.saldo()) {
            throw ApiException.conflict("SALDO_INSUFICIENTE", "A quantidade solicitada supera o saldo disponível.");
        }
        sale.productName = product.nome();
        sale.sku = product.sku();
        return Sale.from(sales.save(sale));
    }

    @PostMapping("/vendas/{id}/embalar")
    Sale pack(@AuthenticationPrincipal AccountPrincipal account, @PathVariable UUID id) {
        var line = sales.findByIdAndStoreId(id,account.inventoryId()).orElseThrow(this::missing);
        if (line.packed) return Sale.from(line);
        // As vendas antigas já têm uma saída com o ID da linha. move reutiliza essa movimentação.
        inventory.move(line.storeId, line.productId, account.email(), new MovementData(line.id,
                MovementType.SAIDA, line.quantity, "Venda " + line.platform + " · " + line.orderNumber));
        line.packed = true;
        return Sale.from(line);
    }

    @GetMapping("/vendas/indicadores")
    List<SaleLineRepository.PackedUnits> packedUnits(@AuthenticationPrincipal AccountPrincipal account) {
        return sales.packedUnits(account.inventoryId());
    }

    record PurchaseData(@NotBlank @Size(max=160) String fornecedor, @NotBlank @Size(max=80) String pedido,
                        @Size(max=80) String nf) {}
    record Invoice(@NotBlank @Size(max=80) String nf) {}
    record Purchase(UUID id, String fornecedor, String pedido, String nf, Instant criadoEm) {
        static Purchase from(PurchaseOrder order) {
            return new Purchase(order.id,order.supplier,order.orderNumber,order.invoice,order.createdAt);
        }
    }

    @GetMapping("/compras")
    List<Purchase> purchases(@AuthenticationPrincipal AccountPrincipal account) {
        return purchases.findByStoreIdOrderByCreatedAtDesc(account.inventoryId()).stream().map(Purchase::from).toList();
    }

    @PostMapping("/compras")
    Purchase buy(@AuthenticationPrincipal AccountPrincipal account, @RequestBody @Valid PurchaseData data) {
        var order = new PurchaseOrder();
        order.storeId = account.inventoryId();
        order.supplier = data.fornecedor().strip();
        order.orderNumber = data.pedido().strip();
        order.invoice = data.nf() == null || data.nf().isBlank() ? null : data.nf().strip();
        return Purchase.from(purchases.save(order));
    }

    @PutMapping("/compras/{id}/nf")
    Purchase invoice(@AuthenticationPrincipal AccountPrincipal account, @PathVariable UUID id,
                     @RequestBody @Valid Invoice data) {
        var order = purchases.findByIdAndStoreId(id,account.inventoryId()).orElseThrow(this::missing);
        order.invoice = data.nf().strip();
        return Purchase.from(order);
    }

    record ProposalData(@NotBlank @Pattern(regexp="[A-Za-z0-9._-]{1,64}") String sku,
                        @NotBlank @Size(max=160) String nome) {}
    record Proposal(UUID id, String sku, String nome, String autor, String status) {
        static Proposal from(ProductProposal p) { return new Proposal(p.id,p.sku,p.name,p.author,p.status); }
    }

    @GetMapping("/sugestoes")
    List<Proposal> proposals(@AuthenticationPrincipal AccountPrincipal account) {
        return proposals.findByStoreIdOrderByCreatedAtDesc(account.inventoryId()).stream()
                .filter(p -> account.role() == AccountRole.DONO || account.email().equals(p.author))
                .map(Proposal::from).toList();
    }

    @PostMapping("/sugestoes")
    Proposal propose(@AuthenticationPrincipal AccountPrincipal account, @RequestBody @Valid ProposalData data) {
        var proposal = new ProductProposal();
        proposal.storeId = account.inventoryId();
        proposal.sku = data.sku().strip();
        proposal.name = data.nome().strip();
        proposal.author = account.email();
        proposal.status = "PENDENTE";
        return Proposal.from(proposals.save(proposal));
    }

    @PostMapping("/sugestoes/{id}/{decision:aprovar|recusar}")
    Proposal review(@AuthenticationPrincipal AccountPrincipal account, @PathVariable UUID id, @PathVariable String decision) {
        var proposal = proposals.findByIdAndStoreId(id,account.inventoryId()).orElseThrow(this::missing);
        if (!proposal.status.equals("PENDENTE")) {
            throw ApiException.conflict("JA_ANALISADO","Este cadastro já foi analisado.");
        }
        if (decision.equals("aprovar")) {
            inventory.create(account.inventoryId(), new ProductData(proposal.sku,proposal.name,null,0L));
            proposal.status = "APROVADO";
        } else {
            proposal.status = "RECUSADO";
        }
        return Proposal.from(proposal);
    }
}
