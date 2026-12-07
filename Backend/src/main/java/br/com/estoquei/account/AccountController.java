package br.com.estoquei.account;

import java.util.UUID;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/contas")
class AccountController {
    @GetMapping("/me")
    AccountView me(@AuthenticationPrincipal AccountPrincipal principal) {
        return new AccountView(principal.accountId(), principal.email(), principal.storeName(), principal.role());
    }

    record AccountView(UUID id, String email, String nomeLoja, AccountRole perfil) {
    }
}
