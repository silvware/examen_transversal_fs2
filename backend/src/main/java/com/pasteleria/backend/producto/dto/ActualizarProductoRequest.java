package com.pasteleria.backend.producto.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

/* El panel de administración solo modifica precio y cantidad de los
 * productos que ya existen. El nombre, la descripción y la imagen se
 * conservan.
 */
public record ActualizarProductoRequest(

        @NotNull(message = "El precio es obligatorio.")
        @DecimalMin(value = "0.0", message = "El precio no puede ser negativo.")
        @Digits(integer = 10, fraction = 2,
                message = "El precio tiene demasiados dígitos.")
        BigDecimal precio,

        @NotNull(message = "La cantidad es obligatoria.")
        @Min(value = 0, message = "La cantidad no puede ser negativa.")
        Integer cantidad) {
}
