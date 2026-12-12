package com.pasteleria.backend.compra;

import com.pasteleria.backend.compra.dto.CompraRequest;
import com.pasteleria.backend.compra.dto.CompraResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/* Confirmación de una compra simulada.
 *
 * Queda bajo /api/productos, pero no es pública: SecurityConfig solo
 * permite GET en /api/productos y exige sesión para el resto.
 */
@RestController
public class CompraController {

    private final CompraService servicio;

    public CompraController(CompraService servicio) {
        this.servicio = servicio;
    }

    @PostMapping("/api/productos/compra")
    @ResponseStatus(HttpStatus.CREATED)
    public CompraResponse comprar(
            @Valid @RequestBody CompraRequest peticion) {
        return servicio.comprar(peticion);
    }
}
