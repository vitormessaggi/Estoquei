package br.com.estoquei.account;

import java.util.UUID;

import br.com.estoquei.api.PageResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/lojas")
class StoreController {
    private final AccountService accounts;

    private final AccountRepository repository;

    StoreController(AccountService accounts, AccountRepository repository) {
        this.accounts = accounts;
        this.repository = repository;
    }

    @GetMapping
    PageResponse<StoreView> list(@RequestParam(defaultValue = "0") int page,
                                 @RequestParam(defaultValue = "20") int size) {
        return accounts.listStores(page, size);
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    StoreView register(@Valid @RequestBody Registration request) {
        return StoreView.from(accounts.register(request.email(), request.nomeLoja(), request.senha()));
    }

    @GetMapping("/ativas")
    long active() {
        return repository.countByRoleAndStoreStatusAndExpiresOnAfter(AccountRole.DONO, "ATIVA", Account.today());
    }

    @PostMapping("/{id}/{action}")
    StoreView change(@org.springframework.web.bind.annotation.PathVariable UUID id,
                     @org.springframework.web.bind.annotation.PathVariable String action) {
        return accounts.changeStore(id, action);
    }

    record Registration(@NotBlank @Email @Pattern(regexp = "[^:]+") @Size(max = 254) String email,
                        @NotBlank @Size(max = 160) String nomeLoja,
                        @NotBlank @Size(min = 12, max = 128) String senha) {
    }

    record StoreView(UUID id, String email, String nomeLoja, String status, java.time.LocalDate vencimento, long diasRestantes) {
        static StoreView from(Account account) {
            return new StoreView(account.id, account.email, account.storeName, account.effectiveStatus(), account.expiresOn,
                    Math.max(0, java.time.temporal.ChronoUnit.DAYS.between(Account.today(), account.expiresOn)));
        }
    }
}
