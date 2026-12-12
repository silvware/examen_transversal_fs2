package com.pasteleria.backend.compra.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

/* Datos que envía el frontend al confirmar el pago simulado. El total
 * se compara con el calculado en el servidor para detectar cambios de
 * precio entre la vista de pago y la confirmación.
 */
public record CompraRequest(

        @NotBlank(message = "El número de orden es obligatorio.")
        @Size(max = 40, message = "El número de orden es demasiado largo.")
        String numero,

        @NotNull(message = "El total es obligatorio.")
        @DecimalMin(value = "0.0", message = "El total no puede ser negativo.")
        @Digits(integer = 10, fraction = 2,
                message = "El total tiene demasiados dígitos.")
        BigDecimal total,

        @NotEmpty(message = "La compra debe incluir al menos un producto.")
        List<@Valid CompraItemRequest> items) {
}
