package br.com.estoquei.account;

import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/equipe")
class StaffController {
    private final AccountRepository repository;
    private final AccountService accounts;

    StaffController(AccountRepository repository, AccountService accounts) {
        this.repository = repository;
        this.accounts = accounts;
    }

    record Credentials(@Email @NotBlank @Pattern(regexp="[^:]+") @Size(max=254) String email,
                       @NotBlank @Size(min=12,max=128) String senha) {}
    record Member(String email) {}

    @GetMapping
    List<Member> list(@AuthenticationPrincipal AccountPrincipal owner) {
        return repository.findByStoreOwnerIdOrderByEmail(owner.inventoryId()).stream()
                .map(account -> new Member(account.email)).toList();
    }

    @PostMapping
    Member create(@AuthenticationPrincipal AccountPrincipal owner, @Valid @RequestBody Credentials data) {
        return new Member(accounts.create(data.email(), owner.storeName(), data.senha(),
                AccountRole.FUNCIONARIO, owner.inventoryId()).email);
    }
}
