package com.pasteleria.backend.producto;

import com.pasteleria.backend.error.ApiException;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;

/* Entrega al navegador las imágenes subidas desde el panel.
 *
 * La ruta es pública porque la página de productos se ve sin sesión.
 * Solo se aceptan nombres generados por ImagenProductoService, así que
 * no es posible pedir un archivo arbitrario del servidor.
 */
@RestController
public class ProductoImagenController {

    private final ImagenProductoService imagenes;

    public ProductoImagenController(ImagenProductoService imagenes) {
        this.imagenes = imagenes;
    }

    @GetMapping("/imagenes/productos/{archivo}")
    public ResponseEntity<Resource> ver(@PathVariable String archivo) {
        if (!ImagenProductoService.esNombreValido(archivo)) {
            throw noEncontrada();
        }

        Path ruta = imagenes.rutaArchivo(archivo);

        if (!Files.isRegularFile(ruta)) {
            throw noEncontrada();
        }

        return ResponseEntity.ok()
                .contentType(ImagenProductoService.tipoContenido(archivo))
                .cacheControl(CacheControl
                        .maxAge(Duration.ofDays(365))
                        .cachePublic())
                .body(new FileSystemResource(ruta));
    }

    private ApiException noEncontrada() {
        return new ApiException(
                HttpStatus.NOT_FOUND,
                "La imagen no existe.",
                "IMAGEN_NO_ENCONTRADA");
    }
}
