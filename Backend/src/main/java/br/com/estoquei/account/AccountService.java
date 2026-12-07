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
        return PageResponse.from(accounts.findByRoleAndStoreStatusNot(AccountRole.DONO, "EXCLUIDA", pageable).map(StoreController.StoreView::from));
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
        String accessNotice = null;
        if (inventoryId != null) {
            var store = account.role == AccountRole.DONO ? account : accounts.findById(inventoryId).orElseThrow();
            accessNotice = switch (store.effectiveStatus()) {
                case "ATIVA" -> null;
                case "PAUSADA" -> "Esta loja está pausada. Entre em contato com o administrador do Estoquei para reativá-la.";
                case "EXPIRADA" -> "O período de 30 dias desta loja venceu em "
                        + store.expiresOn.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy"))
                        + ". Solicite a renovação ao administrador do Estoquei.";
                default -> throw new UsernameNotFoundException("Loja indisponível.");
            };
        }
        return new AccountPrincipal(account.id, inventoryId, account.email, account.storeName, account.role, account.passwordHash, accessNotice);
    }

    @Transactional
    public StoreController.StoreView changeStore(UUID id, String action) {
        var store = accounts.findByIdAndRole(id, AccountRole.DONO)
                .filter(s -> !s.storeStatus.equals("EXCLUIDA"))
                .orElseThrow(() -> new br.com.estoquei.api.ApiException(org.springframework.http.HttpStatus.NOT_FOUND,
                        "LOJA_INEXISTENTE", "Loja não encontrada."));
        switch (action) {
            case "renovar" -> {
                var today = Account.today();
                store.expiresOn = (store.expiresOn.isAfter(today) ? store.expiresOn : today).plusDays(30);
            }
            case "pausar" -> store.storeStatus = "PAUSADA";
            case "ativar" -> store.storeStatus = "ATIVA";
            case "desativar" -> store.storeStatus = "DESATIVADA";
            case "excluir" -> store.storeStatus = "EXCLUIDA";
            default -> throw new br.com.estoquei.api.ApiException(org.springframework.http.HttpStatus.BAD_REQUEST,
                    "ACAO_INVALIDA", "Ação inválida.");
        }
        return StoreController.StoreView.from(store);
    }

    private String normalizeEmail(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
