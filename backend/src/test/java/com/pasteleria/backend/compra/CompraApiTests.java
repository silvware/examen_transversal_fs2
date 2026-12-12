package com.pasteleria.backend.compra;

import com.pasteleria.backend.producto.Producto;
import com.pasteleria.backend.producto.ProductoRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/* Comprueba que una compra simulada descuente stock de forma atómica,
 * idempotente y sin dejar datos a medias cuando algo falla.
 */
@SpringBootTest
@AutoConfigureMockMvc
class CompraApiTests {

    private static final String PREFIJO = "Compra de prueba";
    private static final BigDecimal PRECIO = new BigDecimal("5000");

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ProductoRepository productos;

    @Autowired
    private CompraRepository compras;

    private Long productoId;

    @AfterEach
    void limpiar() {
        compras.findAll().stream()
                .filter(compra -> compra.getNumero().startsWith(PREFIJO))
                .forEach(compras::delete);

        if (productoId != null) {
            productos.deleteById(productoId);
            productoId = null;
        }
    }

    @Test
    void unaCompraReduceElStockYQuedaRegistrada() throws Exception {
        crearProducto(10);
        String numero = numeroDeOrden();

        mvc.perform(post("/api/productos/compra")
                        .with(user("cliente@prueba.cl").roles("USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpo(numero, productoId, 3, 15000)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.numero").value(numero))
                .andExpect(jsonPath("$.total").value(15000))
                .andExpect(jsonPath("$.unidades").value(3));

        assertThat(productos.findById(productoId).orElseThrow().getCantidad())
                .isEqualTo(7);
        assertThat(compras.findByNumero(numero)).isPresent();
    }

    @Test
    void sinSesionNoSePuedeComprar() throws Exception {
        crearProducto(5);

        mvc.perform(post("/api/productos/compra")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpo(numeroDeOrden(), productoId, 1, 5000)))
                .andExpect(status().isUnauthorized());

        assertThat(productos.findById(productoId).orElseThrow().getCantidad())
                .isEqualTo(5);
    }

    @Test
    void elStockInsuficienteNoDescuentaNada() throws Exception {
        crearProducto(2);
        String numero = numeroDeOrden();

        mvc.perform(post("/api/productos/compra")
                        .with(user("cliente@prueba.cl").roles("USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpo(numero, productoId, 3, 15000)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("STOCK_INSUFICIENTE"))
                .andExpect(jsonPath("$.mensaje")
                        .value(containsString("No hay stock suficiente")));

        assertThat(productos.findById(productoId).orElseThrow().getCantidad())
                .isEqualTo(2);
        assertThat(compras.findByNumero(numero)).isEmpty();
    }

    @Test
    void elMismoNumeroDeOrdenNoDescuentaDosVeces() throws Exception {
        crearProducto(10);
        String numero = numeroDeOrden();
        String cuerpo = cuerpo(numero, productoId, 2, 10000);

        for (int intento = 0; intento < 2; intento++) {
            mvc.perform(post("/api/productos/compra")
                            .with(user("cliente@prueba.cl").roles("USER"))
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(cuerpo))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.numero").value(numero));
        }

        assertThat(productos.findById(productoId).orElseThrow().getCantidad())
                .isEqualTo(8);
        assertThat(compras.findAll().stream()
                .filter(compra -> compra.getNumero().equals(numero))
                .count()).isEqualTo(1);
    }

    @Test
    void unTotalDistintoNoDescuentaNiGuardaLaCompra() throws Exception {
        crearProducto(10);
        String numero = numeroDeOrden();

        mvc.perform(post("/api/productos/compra")
                        .with(user("cliente@prueba.cl").roles("USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpo(numero, productoId, 2, 9999)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("PRECIO_CAMBIADO"));

        assertThat(productos.findById(productoId).orElseThrow().getCantidad())
                .isEqualTo(10);
        assertThat(compras.findByNumero(numero)).isEmpty();
    }

    @Test
    void unProductoInexistenteSeRechaza() throws Exception {
        mvc.perform(post("/api/productos/compra")
                        .with(user("cliente@prueba.cl").roles("USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpo(numeroDeOrden(), 999_999L, 1, 5000)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("PRODUCTO_NO_ENCONTRADO"));
    }

    @Test
    void lasLineasRepetidasSeSumanAntesDeDescontar() throws Exception {
        crearProducto(10);
        String numero = numeroDeOrden();

        mvc.perform(post("/api/productos/compra")
                        .with(user("cliente@prueba.cl").roles("USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"numero":"%s","total":15000,"items":[
                                  {"id":%d,"cantidad":1},
                                  {"id":%d,"cantidad":2}
                                ]}
                                """.formatted(numero, productoId, productoId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.unidades").value(3));

        assertThat(productos.findById(productoId).orElseThrow().getCantidad())
                .isEqualTo(7);
    }

    @Test
    void unaListaVaciaSeRechaza() throws Exception {
        mvc.perform(post("/api/productos/compra")
                        .with(user("cliente@prueba.cl").roles("USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"numero":"%s","total":0,"items":[]}
                                """.formatted(numeroDeOrden())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"));
    }

    @Test
    void unaCantidadCeroSeRechaza() throws Exception {
        crearProducto(5);

        mvc.perform(post("/api/productos/compra")
                        .with(user("cliente@prueba.cl").roles("USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpo(numeroDeOrden(), productoId, 0, 0)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"));

        assertThat(productos.findById(productoId).orElseThrow().getCantidad())
                .isEqualTo(5);
    }

    private void crearProducto(int cantidad) {
        Producto producto = productos.save(new Producto(
                PREFIJO + " " + System.nanoTime(),
                "Producto para probar la compra.",
                PRECIO,
                cantidad,
                "cupcakes"));

        productoId = producto.getId();
    }

    private String numeroDeOrden() {
        return PREFIJO + "-" + System.nanoTime();
    }

    private String cuerpo(
            String numero,
            Long id,
            int cantidad,
            int total) {
        return """
                {"numero":"%s","total":%d,"items":[
                  {"id":%d,"cantidad":%d}
                ]}
                """.formatted(numero, total, id, cantidad);
    }
}
