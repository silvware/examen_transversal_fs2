package com.pasteleria.backend.config;

import com.pasteleria.backend.producto.Producto;
import com.pasteleria.backend.producto.ProductoRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

/* Carga el catálogo inicial la primera vez que arranca el backend.
 * Las imágenes viven en src/imgs y el frontend las resuelve por clave.
 */
@Component
public class ProductosIniciales implements CommandLineRunner {

    private final ProductoRepository productos;

    public ProductosIniciales(ProductoRepository productos) {
        this.productos = productos;
    }

    @Override
    public void run(String... args) {
        if (productos.count() > 0) {
            return;
        }

        productos.saveAll(List.of(
                new Producto(
                        "Torta de chocolate",
                        "Bizcocho húmedo con ganache de chocolate.",
                        new BigDecimal("15990"),
                        12,
                        "torta-chocolate"),
                new Producto(
                        "Cheesecake de frambuesa",
                        "Base crocante con una suave cobertura de frambuesa.",
                        new BigDecimal("13990"),
                        10,
                        "cheesecake-frambuesa"),
                new Producto(
                        "Cupcakes variados",
                        "Porciones individuales ideales para toda ocasión.",
                        new BigDecimal("8990"),
                        24,
                        "cupcakes")));

        System.out.println("[seed] Catálogo inicial de productos creado.");
    }
}
