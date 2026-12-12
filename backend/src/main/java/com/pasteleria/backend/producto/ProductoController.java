package com.pasteleria.backend.producto;

import com.pasteleria.backend.producto.dto.ActualizarProductoRequest;
import com.pasteleria.backend.producto.dto.ProductoConImagenRequest;
import com.pasteleria.backend.producto.dto.ProductoRequest;
import com.pasteleria.backend.producto.dto.ProductoResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/* Catálogo de productos.
 *
 * - GET /api/productos es público: lo usa la página de productos.
 * - POST y PUT viven bajo /api/admin/productos y Spring Security ya
 *   exige rol ADMIN para ese prefijo.
 */
@RestController
public class ProductoController {

    private final ProductoService servicio;
    private final ImagenProductoService imagenes;

    public ProductoController(
            ProductoService servicio,
            ImagenProductoService imagenes) {
        this.servicio = servicio;
        this.imagenes = imagenes;
    }

    @GetMapping("/api/productos")
    public List<ProductoResponse> listar() {
        return servicio.listar().stream()
                .map(ProductoResponse::desde)
                .toList();
    }

    @PostMapping("/api/admin/productos")
    @ResponseStatus(HttpStatus.CREATED)
    public ProductoResponse crear(@Valid @RequestBody ProductoRequest peticion) {
        return ProductoResponse.desde(servicio.crear(peticion));
    }

    /* Creación con una imagen elegida desde el computador. El archivo se
     * valida aquí y se escribe recién cuando el producto se guardó.
     */
    @PostMapping(
            value = "/api/admin/productos/con-imagen",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ProductoResponse crearConImagen(
            @Valid @ModelAttribute ProductoConImagenRequest peticion,
            @RequestPart(name = "archivo", required = false)
            MultipartFile archivo) {

        ImagenProductoService.ImagenPreparada imagen = imagenes.preparar(archivo);

        ProductoRequest datos = new ProductoRequest(
                peticion.getNombre(),
                peticion.getDescripcion(),
                peticion.getPrecio(),
                peticion.getCantidad(),
                imagen.clave());

        return ProductoResponse.desde(servicio.crearConImagen(datos, imagen));
    }

    @PutMapping("/api/admin/productos/{id}")
    public ProductoResponse actualizar(
            @PathVariable Long id,
            @Valid @RequestBody ActualizarProductoRequest peticion) {
        return ProductoResponse.desde(servicio.actualizar(id, peticion));
    }
}
