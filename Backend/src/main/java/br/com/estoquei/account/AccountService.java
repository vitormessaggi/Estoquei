package br.com.estoquei.account;

import java.util.Locale;
import java.util.UUID;

import br.com.estoquei.api.PageResponse;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class AccountService implements UserDetailsService {
    private final AccountRepository accounts;
    private final PasswordEncoder passwordEncoder;

    AccountService(AccountRepository accounts, PasswordEncoder passwordEncoder) {
        this.accounts = accounts;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public Account register(String email, String storeName, String password) {
        return create(email, storeName, password, AccountRole.DONO, null);
    }

    Account create(String email, String storeName, String password, AccountRole role, UUID storeOwnerId) {
        return accounts.save(new Account(normalizeEmail(email), storeName.strip(),
                passwordEncoder.encode(password), role, storeOwnerId));
    }

    @Transactional(readOnly = true)
    public PageResponse<StoreController.StoreView> listStores(int page, int size) {
        var pageable = PageResponse.request(page, size, Sort.by("storeName", "id"));
        return PageResponse.from(accounts.findByRole(AccountRole.DONO, pageable).map(StoreController.StoreView::from));
    }

    @Override
    @Transactional(readOnly = true)
    public AccountPrincipal loadUserByUsername(String email) {
        var account = accounts.findByEmail(normalizeEmail(email))
                .orElseThrow(() -> new UsernameNotFoundException("Credenciais inválidas."));
        UUID inventoryId = switch (account.role) {
            case ADMIN -> null;
            case DONO -> account.id;
            case FUNCIONARIO -> account.storeOwnerId;
        };
        return new AccountPrincipal(account.id, inventoryId, account.email, account.storeName, account.role, account.passwordHash);
    }

    private String normalizeEmail(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
