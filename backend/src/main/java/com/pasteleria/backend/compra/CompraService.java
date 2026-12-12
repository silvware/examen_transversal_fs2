package com.pasteleria.backend.compra;

import com.pasteleria.backend.compra.dto.CompraItemRequest;
import com.pasteleria.backend.compra.dto.CompraRequest;
import com.pasteleria.backend.compra.dto.CompraResponse;
import com.pasteleria.backend.error.ApiException;
import com.pasteleria.backend.producto.Producto;
import com.pasteleria.backend.producto.ProductoRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class CompraService {

    private final CompraRepository compras;
    private final ProductoRepository productos;

    public CompraService(
            CompraRepository compras,
            ProductoRepository productos) {
        this.compras = compras;
        this.productos = productos;
    }

    /* Confirma una compra simulada.
     *
     * El número de orden es la clave de idempotencia: si ya existe, se
     * devuelve la compra anterior sin volver a descontar stock. Las filas
     * de producto se bloquean hasta el commit para que dos compras
     * simultáneas no vendan más unidades de las disponibles.
     */
    @Transactional
    public CompraResponse comprar(CompraRequest peticion) {
        String numero = peticion.numero().trim();

        return compras.findByNumero(numero)
                .map(CompraResponse::desde)
                .orElseGet(() -> registrar(peticion, numero));
    }

    private CompraResponse registrar(CompraRequest peticion, String numero) {
        Map<Long, Integer> cantidades = new LinkedHashMap<>();

        for (CompraItemRequest item : peticion.items()) {
            cantidades.merge(item.id(), item.cantidad(), Integer::sum);
        }

        List<Long> ids = cantidades.keySet().stream().sorted().toList();
        List<Producto> encontrados = productos.buscarParaActualizar(ids);

        if (encontrados.size() != cantidades.size()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Uno de los productos ya no está disponible.",
                    "PRODUCTO_NO_ENCONTRADO");
        }

        Map<Long, Producto> porId = new LinkedHashMap<>();

        for (Producto producto : encontrados) {
            porId.put(producto.getId(), producto);
        }

        BigDecimal total = BigDecimal.ZERO;
        int unidades = 0;
        List<DetalleCompra> detalles = new ArrayList<>();

        /* Primero se valida todo. Así un error de stock o de precio no
         * deja productos descontados a medias.
         */
        for (Map.Entry<Long, Integer> entrada : cantidades.entrySet()) {
            Producto producto = porId.get(entrada.getKey());
            int cantidad = entrada.getValue();

            if (producto.getCantidad() < cantidad) {
                throw new ApiException(
                        HttpStatus.CONFLICT,
                        "No hay stock suficiente de \""
                                + producto.getNombre() + "\".",
                        "STOCK_INSUFICIENTE");
            }

            BigDecimal subtotal = producto.getPrecio()
                    .multiply(BigDecimal.valueOf(cantidad));

            total = total.add(subtotal);
            unidades += cantidad;
            detalles.add(new DetalleCompra(
                    producto.getId(),
                    producto.getNombre(),
                    producto.getPrecio(),
                    cantidad,
                    subtotal));
        }

        if (total.compareTo(peticion.total()) != 0) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "El total cambió. Vuelve al carrito para revisar tu compra.",
                    "PRECIO_CAMBIADO");
        }

        for (Map.Entry<Long, Integer> entrada : cantidades.entrySet()) {
            Producto producto = porId.get(entrada.getKey());
            producto.setCantidad(producto.getCantidad() - entrada.getValue());
        }

        Compra compra = new Compra(
                numero,
                LocalDateTime.now(),
                total,
                unidades);

        for (DetalleCompra detalle : detalles) {
            compra.agregarDetalle(detalle);
        }

        compras.save(compra);

        return CompraResponse.desde(compra);
    }
}
