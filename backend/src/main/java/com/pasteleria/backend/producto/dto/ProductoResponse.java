package com.pasteleria.backend.producto.dto;

import com.pasteleria.backend.producto.Producto;

import java.math.BigDecimal;

/* Representación pública de un producto. */
public record ProductoResponse(
        Long id,
        String nombre,
        String descripcion,
        BigDecimal precio,
        int cantidad,
        String imagen) {

    public static ProductoResponse desde(Producto producto) {
        return new ProductoResponse(
                producto.getId(),
                producto.getNombre(),
                producto.getDescripcion(),
                producto.getPrecio(),
                producto.getCantidad(),
                producto.getImagen());
    }
}
