package com.pasteleria.backend.producto.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

/* Datos para crear un producto nuevo desde el panel de administración. */
public record ProductoRequest(

        @NotBlank(message = "El nombre es obligatorio.")
        @Size(max = 120, message = "El nombre no puede superar 120 caracteres.")
        String nombre,

        @NotBlank(message = "La descripción es obligatoria.")
        @Size(max = 300, message = "La descripción no puede superar 300 caracteres.")
        String descripcion,

        @NotNull(message = "El precio es obligatorio.")
        @DecimalMin(value = "0.0", message = "El precio no puede ser negativo.")
        @Digits(integer = 10, fraction = 2,
                message = "El precio tiene demasiados dígitos.")
        BigDecimal precio,

        @NotNull(message = "La cantidad es obligatoria.")
        @Min(value = 0, message = "La cantidad no puede ser negativa.")
        Integer cantidad,

        @NotBlank(message = "La imagen es obligatoria.")
        @Size(max = 60, message = "El nombre de la imagen es demasiado largo.")
        String imagen) {
}
