package com.pasteleria.backend.producto;

import com.pasteleria.backend.error.ApiException;
import com.pasteleria.backend.producto.dto.ActualizarProductoRequest;
import com.pasteleria.backend.producto.dto.ProductoRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ProductoService {

    private final ProductoRepository productos;
    private final ImagenProductoService imagenes;

    public ProductoService(
            ProductoRepository productos,
            ImagenProductoService imagenes) {
        this.productos = productos;
        this.imagenes = imagenes;
    }

    @Transactional(readOnly = true)
    public List<Producto> listar() {
        return productos.findAllByOrderByIdAsc();
    }

    @Transactional
    public Producto crear(ProductoRequest peticion) {
        Producto producto = new Producto(
                peticion.nombre().trim(),
                peticion.descripcion().trim(),
                peticion.precio(),
                peticion.cantidad(),
                peticion.imagen().trim());

        return productos.save(producto);
    }

    /* Crea el producto y solo después escribe la imagen en disco. Si la
     * escritura falla, la excepción revierte el INSERT: nunca queda un
     * producto apuntando a un archivo que no existe.
     */
    @Transactional
    public Producto crearConImagen(
            ProductoRequest peticion,
            ImagenProductoService.ImagenPreparada imagen) {
        Producto producto = crear(peticion);
        imagenes.guardar(imagen);
        return producto;
    }

    @Transactional
    public Producto actualizar(Long id, ActualizarProductoRequest peticion) {
        Producto producto = productos.buscarPorIdParaActualizar(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "El producto no existe.",
                        "PRODUCTO_NO_ENCONTRADO"));

        producto.setPrecio(peticion.precio());
        producto.setCantidad(peticion.cantidad());

        /* Dentro de la transacción, Hibernate guarda los cambios al
         * terminar. No hace falta un save explícito.
         */
        return producto;
    }
}
