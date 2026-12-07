package br.com.estoquei.api;

import java.util.Map;

import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
class ApiErrors {
    @ExceptionHandler(ApiException.class)
    ProblemDetail businessRule(ApiException exception) {
        return problem(exception.status, exception.code, exception.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail validation(MethodArgumentNotValidException exception) {
        var problem = problem(HttpStatus.BAD_REQUEST, "DADOS_INVALIDOS", "Revise os campos informados.");
        problem.setProperty("errors", exception.getFieldErrors().stream()
                .map(error -> Map.of("field", error.getField(), "message", error.getDefaultMessage()))
                .toList());
        return problem;
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail integrity(DataIntegrityViolationException exception) {
        for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
            if (cause instanceof org.hibernate.exception.ConstraintViolationException violation) {
                String constraint = violation.getConstraintName();
                if (cause.getMessage().contains("sale_lines_store_id_platform_order_number_product_id_key")
                        || cause.getMessage().contains("purchase_orders_store_id_supplier_order_number_key")) {
                    return problem(HttpStatus.CONFLICT, "PEDIDO_DUPLICADO", "Este pedido já foi registrado para esses dados.");
                }
                if ("uq_accounts_email".equals(constraint)) {
                    return problem(HttpStatus.CONFLICT, "EMAIL_DUPLICADO", "Este e-mail já está cadastrado.");
                }
                if ("uq_products_account_sku".equals(constraint)) {
                    return problem(HttpStatus.CONFLICT, "SKU_DUPLICADO", "Este SKU já está cadastrado na loja.");
                }
            }
        }
        return problem(HttpStatus.INTERNAL_SERVER_ERROR, "ERRO_DE_PERSISTENCIA", "Falha ao salvar os dados.");
    }

    private ProblemDetail problem(HttpStatus status, String code, String detail) {
        var problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setProperty("code", code);
        return problem;
    }
}
