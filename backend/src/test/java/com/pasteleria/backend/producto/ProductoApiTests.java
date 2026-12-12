package com.pasteleria.backend.producto;

import com.jayway.jsonpath.JsonPath;
import com.pasteleria.backend.auth.CookieService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/* Prueba el catálogo público y los cambios reservados al administrador. */
@SpringBootTest
@AutoConfigureMockMvc
class ProductoApiTests {

    private static final String PREFIJO_PRUEBA = "Producto de prueba";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ProductoRepository productos;

    @Autowired
    private ImagenProductoService imagenes;

    @AfterEach
    void limpiarProductosDePrueba() throws IOException {
        for (Producto producto : productos.findAll()) {
            if (!producto.getNombre().startsWith(PREFIJO_PRUEBA)) {
                continue;
            }

            if (producto.getImagen()
                    .startsWith(ImagenProductoService.PREFIJO_ARCHIVO)) {
                Files.deleteIfExists(imagenes.rutaArchivo(producto.getImagen()));
            }

            productos.delete(producto);
        }
    }

    @Test
    void elCatalogoEsPublicoEIncluyeLosProductosIniciales() throws Exception {
        mvc.perform(get("/api/productos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(greaterThanOrEqualTo(3)))
                .andExpect(jsonPath("$[0].nombre").isNotEmpty())
                .andExpect(jsonPath("$[0].precio").isNumber())
                .andExpect(jsonPath("$[0].cantidad").isNumber())
                .andExpect(jsonPath("$[0].imagen").isNotEmpty());
    }

    @Test
    void sinSesionNoSePuedeCrearUnProducto() throws Exception {
        mvc.perform(post("/api/admin/productos")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoProducto("Sin sesión", 4990, 2)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unaCuentaNormalNoPuedeCrearUnProducto() throws Exception {
        mvc.perform(post("/api/admin/productos")
                        .with(user("cliente@prueba.cl").roles("USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoProducto("Cuenta normal", 4990, 2)))
                .andExpect(status().isForbidden());
    }

    @Test
    void elAdministradorCreaYActualizaPrecioYCantidad() throws Exception {
        Cookie acceso = iniciarComoAdministrador();
        String nombre = PREFIJO_PRUEBA + " " + System.currentTimeMillis();

        MvcResult creado = mvc.perform(post("/api/admin/productos")
                        .cookie(acceso)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoProducto(nombre, 4990, 7)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.nombre").value(nombre))
                .andExpect(jsonPath("$.precio").value(4990))
                .andExpect(jsonPath("$.cantidad").value(7))
                .andExpect(jsonPath("$.imagen").value("cupcakes"))
                .andReturn();

        int id = JsonPath.read(creado.getResponse().getContentAsString(), "$.id");

        mvc.perform(put("/api/admin/productos/{id}", id)
                        .cookie(acceso)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"precio":5990,"cantidad":3}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.precio").value(5990))
                .andExpect(jsonPath("$.cantidad").value(3));

        Producto guardado = productos.findById((long) id).orElseThrow();
        assertThat(guardado.getPrecio()).isEqualByComparingTo(new BigDecimal("5990"));
        assertThat(guardado.getCantidad()).isEqualTo(3);

        mvc.perform(get("/api/productos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == %d)].cantidad".formatted(id))
                        .value(hasItem(3)));
    }

    @Test
    void elPrecioNegativoSeRechazaConUnMensajeClaro() throws Exception {
        mvc.perform(post("/api/admin/productos")
                        .cookie(iniciarComoAdministrador())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoProducto(PREFIJO_PRUEBA + " negativo", -1, 4)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"))
                .andExpect(jsonPath("$.mensaje").value("El precio no puede ser negativo."));
    }

    @Test
    void actualizarUnProductoInexistenteDevuelveNotFound() throws Exception {
        mvc.perform(put("/api/admin/productos/{id}", 999_999)
                        .cookie(iniciarComoAdministrador())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"precio":1000,"cantidad":1}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.codigo").value("PRODUCTO_NO_ENCONTRADO"));
    }

    @Test
    void elAdministradorCreaUnProductoConImagenSubida() throws Exception {
        String nombre = PREFIJO_PRUEBA + " con imagen " + System.currentTimeMillis();
        byte[] contenido = bytesPng();

        MvcResult creado = mvc.perform(multipart("/api/admin/productos/con-imagen")
                        .file(new MockMultipartFile(
                                "archivo", "torta.png", "image/png", contenido))
                        .param("nombre", nombre)
                        .param("descripcion", "Producto con una imagen subida.")
                        .param("precio", "7990")
                        .param("cantidad", "4")
                        .cookie(iniciarComoAdministrador())
                        .with(csrf()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.nombre").value(nombre))
                .andExpect(jsonPath("$.precio").value(7990))
                .andExpect(jsonPath("$.cantidad").value(4))
                .andExpect(jsonPath("$.imagen").value(
                        startsWith(ImagenProductoService.PREFIJO_ARCHIVO)))
                .andReturn();

        String clave = JsonPath.read(
                creado.getResponse().getContentAsString(), "$.imagen");
        Path archivo = imagenes.rutaArchivo(clave);

        assertThat(Files.isRegularFile(archivo)).isTrue();
        assertThat(Files.size(archivo)).isEqualTo(contenido.length);
        assertThat(ImagenProductoService.esNombreValido(clave)).isTrue();

        mvc.perform(get("/imagenes/productos/{archivo}", clave))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(content().bytes(contenido));

        mvc.perform(get("/api/productos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.nombre == '%s')].imagen".formatted(nombre))
                        .value(hasItem(clave)));
    }

    @Test
    void unaImagenConFormatoNoPermitidoSeRechaza() throws Exception {
        String nombre = PREFIJO_PRUEBA + " formato " + System.currentTimeMillis();

        mvc.perform(multipart("/api/admin/productos/con-imagen")
                        .file(new MockMultipartFile(
                                "archivo",
                                "nota.txt",
                                MediaType.TEXT_PLAIN_VALUE,
                                "no es una imagen".getBytes(StandardCharsets.UTF_8)))
                        .param("nombre", nombre)
                        .param("descripcion", "No debería guardarse.")
                        .param("precio", "1000")
                        .param("cantidad", "1")
                        .cookie(iniciarComoAdministrador())
                        .with(csrf()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("IMAGEN_INVALIDA"))
                .andExpect(jsonPath("$.mensaje")
                        .value("La imagen debe ser PNG, JPG o WebP."));

        assertThat(productos.findAll())
                .noneMatch(producto -> producto.getNombre().equals(nombre));
    }

    @Test
    void unaImagenDemasiadoGrandeSeRechaza() throws Exception {
        byte[] grande = Arrays.copyOf(
                bytesPng(),
                (int) ImagenProductoService.TAMANO_MAXIMO + 1);

        mvc.perform(multipart("/api/admin/productos/con-imagen")
                        .file(new MockMultipartFile(
                                "archivo", "grande.png", "image/png", grande))
                        .param("nombre", PREFIJO_PRUEBA + " imagen grande")
                        .param("descripcion", "No debería guardarse.")
                        .param("precio", "1000")
                        .param("cantidad", "1")
                        .cookie(iniciarComoAdministrador())
                        .with(csrf()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("IMAGEN_MUY_GRANDE"))
                .andExpect(jsonPath("$.mensaje")
                        .value("La imagen no puede superar 5 MB."));
    }

    @Test
    void unaCreacionConImagenSinArchivoFalla() throws Exception {
        mvc.perform(multipart("/api/admin/productos/con-imagen")
                        .param("nombre", PREFIJO_PRUEBA + " sin archivo")
                        .param("descripcion", "Falta la imagen.")
                        .param("precio", "1000")
                        .param("cantidad", "1")
                        .cookie(iniciarComoAdministrador())
                        .with(csrf()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("IMAGEN_INVALIDA"))
                .andExpect(jsonPath("$.mensaje").value("La imagen es obligatoria."));
    }

    @Test
    void unaCuentaNormalNoPuedeSubirImagenes() throws Exception {
        mvc.perform(multipart("/api/admin/productos/con-imagen")
                        .file(new MockMultipartFile(
                                "archivo", "torta.png", "image/png", bytesPng()))
                        .param("nombre", PREFIJO_PRUEBA + " sin permiso")
                        .param("descripcion", "No debería guardarse.")
                        .param("precio", "1000")
                        .param("cantidad", "1")
                        .with(user("cliente@prueba.cl").roles("USER"))
                        .with(csrf()))
                .andExpect(status().isForbidden());
    }

    @Test
    void pedirUnaImagenInexistenteDevuelveNotFound() throws Exception {
        mvc.perform(get(
                        "/imagenes/productos/{archivo}",
                        ImagenProductoService.PREFIJO_ARCHIVO
                                + "0".repeat(32) + ".png"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.codigo").value("IMAGEN_NO_ENCONTRADA"));
    }

    /* Inicia sesión con la cuenta administradora creada en las pruebas y
     * devuelve la cookie HttpOnly que autentica las siguientes llamadas.
     */
    private Cookie iniciarComoAdministrador() throws Exception {
        MvcResult login = mvc.perform(post("/api/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"admin@prueba.cl","password":"Admin1234"}
                                """))
                .andExpect(status().isOk())
                .andReturn();

        Cookie acceso = login.getResponse().getCookie(CookieService.COOKIE_ACCESO);
        assertThat(acceso).isNotNull();
        return acceso;
    }

    private String cuerpoProducto(String nombre, int precio, int cantidad) {
        return """
                {"nombre":"%s","descripcion":"Producto creado por una prueba automatizada.",
                 "precio":%d,"cantidad":%d,"imagen":"cupcakes"}
                """.formatted(nombre, precio, cantidad);
    }

    /* Firma PNG seguida de algunos bytes. El backend solo necesita la
     * firma para reconocer el formato; no decodifica la imagen.
     */
    private byte[] bytesPng() {
        return new byte[]{
                (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A,
                0x00, 0x00, 0x00, 0x0D, 'I', 'H', 'D', 'R'
        };
    }
}
