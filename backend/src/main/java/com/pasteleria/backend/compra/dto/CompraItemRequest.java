package com.pasteleria.backend.compra.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/* Una línea de la compra. La cantidad se limita para que una petición
 * manipulada no pueda desbordar los contadores del servidor.
 */
public record CompraItemRequest(

        @NotNull(message = "El producto es obligatorio.")
        @Positive(message = "El producto no es válido.")
        Long id,

        @NotNull(message = "La cantidad es obligatoria.")
        @Positive(message = "La cantidad debe ser mayor que cero.")
        @Max(value = 10_000,
                message = "La cantidad por producto es demasiado alta.")
        Integer cantidad) {
}
