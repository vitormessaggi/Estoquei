package br.com.estoquei.account;

import jakarta.servlet.DispatcherType;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.crypto.password.Pbkdf2PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfiguration {
    @Bean
    PasswordEncoder passwordEncoder() {
        return Pbkdf2PasswordEncoder.defaultsForSpringSecurity_v5_8();
    }

    @Bean
    SecurityFilterChain security(HttpSecurity http) throws Exception {
        return http.csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(access -> access
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/contas/me").authenticated()
                        .requestMatchers("/api/v1/lojas", "/api/v1/lojas/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/v1/produtos/operacao").hasRole("FUNCIONARIO")
                        .requestMatchers(HttpMethod.POST, "/api/v1/produtos/*/movimentacoes").hasAnyRole("DONO", "FUNCIONARIO")
                        .requestMatchers("/api/v1/produtos", "/api/v1/produtos/**").hasRole("DONO")
                        .requestMatchers("/api/v1/equipe", "/api/v1/compras", "/api/v1/compras/**",
                                "/api/v1/sugestoes/*/aprovar", "/api/v1/sugestoes/*/recusar").hasRole("DONO")
                        .requestMatchers(HttpMethod.POST, "/api/v1/sugestoes").hasRole("FUNCIONARIO")
                        .requestMatchers(HttpMethod.POST, "/api/v1/vendas").hasRole("DONO")
                        .requestMatchers(HttpMethod.GET, "/api/v1/vendas/indicadores").hasRole("DONO")
                        .requestMatchers(HttpMethod.GET, "/api/v1/sugestoes", "/api/v1/vendas").hasAnyRole("DONO","FUNCIONARIO")
                        .requestMatchers(HttpMethod.POST, "/api/v1/vendas/*/embalar").hasAnyRole("DONO","FUNCIONARIO")
                        .anyRequest().denyAll())
                .httpBasic(Customizer.withDefaults())
                .addFilterAfter(new StoreAccessFilter(), org.springframework.security.web.authentication.www.BasicAuthenticationFilter.class)
                .build();
    }
}
