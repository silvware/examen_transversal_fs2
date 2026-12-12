package com.pasteleria.backend.compra.dto;

import com.pasteleria.backend.compra.Compra;

import java.math.BigDecimal;

/* Respuesta mínima de una compra confirmada. El frontend ya tiene el
 * recibo local; solo necesita saber que el stock se descontó.
 */
public record CompraResponse(
        String numero,
        BigDecimal total,
        int unidades) {

    public static CompraResponse desde(Compra compra) {
        return new CompraResponse(
                compra.getNumero(),
                compra.getTotal(),
                compra.getUnidades());
    }
}
