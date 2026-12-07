package br.com.estoquei.account;

import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/contas")
class AccountController {
    private final AccountService accounts;

    AccountController(AccountService accounts) {
        this.accounts = accounts;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    AccountView register(@Valid @RequestBody Registration request) {
        var account = accounts.register(request.email(), request.nomeLoja(), request.senha());
        return new AccountView(account.id, account.email, account.storeName);
    }

    @GetMapping("/me")
    AccountView me(@AuthenticationPrincipal AccountPrincipal principal) {
        return new AccountView(principal.accountId(), principal.email(), principal.storeName());
    }

    record Registration(@NotBlank @Email @Pattern(regexp = "[^:]+") @Size(max = 254) String email,
                        @NotBlank @Size(max = 160) String nomeLoja,
                        @NotBlank @Size(min = 12, max = 128) String senha) {
    }

    record AccountView(UUID id, String email, String nomeLoja) {
    }
}
