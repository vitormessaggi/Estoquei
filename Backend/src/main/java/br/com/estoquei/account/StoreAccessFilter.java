package br.com.estoquei.account;

import java.io.IOException;
import java.util.Map;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

class StoreAccessFilter extends OncePerRequestFilter {
    private final ObjectMapper json = new ObjectMapper();

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AccountPrincipal account && account.accessNotice() != null) {
            response.setStatus(423);
            response.setContentType("application/problem+json");
            response.setHeader("Cache-Control", "no-store");
            json.writeValue(response.getOutputStream(), Map.of("code", "LOJA_BLOQUEADA", "detail", account.accessNotice()));
            return;
        }
        chain.doFilter(request, response);
    }
}
