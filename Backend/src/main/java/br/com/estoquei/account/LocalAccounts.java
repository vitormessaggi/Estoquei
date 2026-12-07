package br.com.estoquei.account;

import java.util.stream.Stream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
class LocalAccounts implements ApplicationRunner {
    private final AccountRepository accounts;
    private final AccountService service;
    private final String adminPassword;
    private final String ownerPassword;
    private final String employeePassword;

    LocalAccounts(AccountRepository accounts, AccountService service,
                  @Value("${ESTOQUEI_ADMIN_PASSWORD:}") String adminPassword,
                  @Value("${ESTOQUEI_OWNER_PASSWORD:}") String ownerPassword,
                  @Value("${ESTOQUEI_EMPLOYEE_PASSWORD:}") String employeePassword) {
        this.accounts = accounts;
        this.service = service;
        this.adminPassword = adminPassword;
        this.ownerPassword = ownerPassword;
        this.employeePassword = employeePassword;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (Stream.of(adminPassword, ownerPassword, employeePassword).allMatch(String::isEmpty)) {
            return;
        }
        if (Stream.of(adminPassword, ownerPassword, employeePassword)
                .anyMatch(password -> password.isBlank() || password.length() < 12 || password.length() > 128)) {
            throw new IllegalStateException("Informe as três senhas locais com 12 a 128 caracteres.");
        }
        ensure("admin@estoquei.test", "Administração", adminPassword, AccountRole.ADMIN, null);
        var owner = ensure("dono@estoquei.test", "Loja Demonstração", ownerPassword, AccountRole.DONO, null);
        ensure("funcionario@estoquei.test", owner.storeName, employeePassword, AccountRole.FUNCIONARIO, owner);
    }

    private Account ensure(String email, String name, String password, AccountRole role, Account storeOwner) {
        var ownerId = storeOwner == null ? null : storeOwner.id;
        var account = accounts.findByEmail(email)
                .orElseGet(() -> service.create(email, name, password, role, ownerId));
        if (account.role != role || !java.util.Objects.equals(account.storeOwnerId, ownerId)) {
            throw new IllegalStateException("Conflito com uma conta local já existente: " + email);
        }
        return account;
    }
}
