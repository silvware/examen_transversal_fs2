package com.pasteleria.backend.producto;

import com.pasteleria.backend.error.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;
import java.util.regex.Pattern;

/* Almacén de las imágenes que el administrador sube desde su computador.
 *
 * El archivo se guarda en src/imgs (o en el directorio configurado) y la
 * base de datos solo conserva el nombre generado. El nombre empieza con
 * "subida-" para que el frontend distinga estas imágenes de las tres
 * imágenes que vienen incluidas en el proyecto.
 */
@Service
public class ImagenProductoService {

    public static final String PREFIJO_ARCHIVO = "subida-";
    public static final long TAMANO_MAXIMO = 5L * 1024 * 1024;

    /* Solo se leen los primeros bytes para reconocer el formato. El
     * resto se copia como flujo al disco, sin cargar los 5 MB completos
     * en memoria.
     */
    private static final int BYTES_FIRMA = 12;

    private static final Logger log =
            LoggerFactory.getLogger(ImagenProductoService.class);

    private static final Pattern NOMBRE_VALIDO =
            Pattern.compile("^subida-[0-9a-f]{32}\\.(png|jpg|webp)$");

    private static final MediaType TIPO_WEBP =
            MediaType.parseMediaType("image/webp");

    private final Path directorio;

    public ImagenProductoService(
            @Value("${app.imagenes.directorio}") String directorio) {
        this.directorio = Path.of(directorio).toAbsolutePath().normalize();
    }

    /* Comprueba el archivo y calcula el nombre que se guardará en la base
     * de datos. No escribe nada todavía: el archivo se escribe únicamente
     * después de que el producto se guardó correctamente.
     */
    public ImagenPreparada preparar(MultipartFile archivo) {
        if (archivo == null || archivo.isEmpty()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "La imagen es obligatoria.",
                    "IMAGEN_INVALIDA");
        }

        if (archivo.getSize() > TAMANO_MAXIMO) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "La imagen no puede superar 5 MB.",
                    "IMAGEN_MUY_GRANDE");
        }

        String extension;

        try (InputStream entrada = archivo.getInputStream()) {
            extension = detectarExtension(
                    entrada.readNBytes(BYTES_FIRMA));
        } catch (IOException ex) {
            throw new ApiException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "No se pudo leer la imagen.",
                    "IMAGEN_NO_LEIDA");
        }

        if (extension == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "La imagen debe ser PNG, JPG o WebP.",
                    "IMAGEN_INVALIDA");
        }

        String clave = PREFIJO_ARCHIVO
                + UUID.randomUUID().toString().replace("-", "")
                + extension;

        return new ImagenPreparada(clave, archivo);
    }

    /* Escribe el archivo. Se llama después de guardar el producto; si la
     * escritura falla, la excepción revierte la transacción del producto.
     * El archivo se escribe primero en un temporal y luego se mueve, para
     * no dejar imágenes a medio escribir.
     */
    public void guardar(ImagenPreparada imagen) {
        Path destino = rutaArchivo(imagen.clave());
        Path temporal = null;

        try {
            Files.createDirectories(directorio);
            temporal = Files.createTempFile(directorio, "imagen-", ".tmp");

            try (InputStream entrada = imagen.archivo().getInputStream()) {
                Files.copy(
                        entrada,
                        temporal,
                        StandardCopyOption.REPLACE_EXISTING);
            }

            Files.move(temporal, destino);
            temporal = null;
            log.info("Imagen de producto guardada: {}", imagen.clave());
        } catch (IOException ex) {
            log.error("No se pudo guardar la imagen {}", imagen.clave(), ex);
            throw new ApiException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "No se pudo guardar la imagen del producto.",
                    "IMAGEN_NO_GUARDADA");
        } finally {
            if (temporal != null) {
                try {
                    Files.deleteIfExists(temporal);
                } catch (IOException ignorada) {
                    log.warn("No se pudo borrar el archivo temporal {}", temporal);
                }
            }
        }
    }

    public Path rutaArchivo(String nombre) {
        return directorio.resolve(nombre).normalize();
    }

    public static boolean esNombreValido(String nombre) {
        return nombre != null && NOMBRE_VALIDO.matcher(nombre).matches();
    }

    public static MediaType tipoContenido(String nombre) {
        if (nombre.endsWith(".png")) {
            return MediaType.IMAGE_PNG;
        }
        if (nombre.endsWith(".webp")) {
            return TIPO_WEBP;
        }
        return MediaType.IMAGE_JPEG;
    }

    /* Firma binaria del archivo. El navegador puede enviar un tipo MIME
     * incorrecto, así que la decisión se toma con los primeros bytes.
     */
    private static String detectarExtension(byte[] contenido) {
        if (contenido.length >= 8
                && (contenido[0] & 0xff) == 0x89
                && contenido[1] == 'P'
                && contenido[2] == 'N'
                && contenido[3] == 'G'
                && contenido[4] == 0x0D
                && contenido[5] == 0x0A
                && contenido[6] == 0x1A
                && contenido[7] == 0x0A) {
            return ".png";
        }

        if (contenido.length >= 3
                && (contenido[0] & 0xff) == 0xFF
                && (contenido[1] & 0xff) == 0xD8
                && (contenido[2] & 0xff) == 0xFF) {
            return ".jpg";
        }

        if (contenido.length >= 12
                && contenido[0] == 'R'
                && contenido[1] == 'I'
                && contenido[2] == 'F'
                && contenido[3] == 'F'
                && contenido[8] == 'W'
                && contenido[9] == 'E'
                && contenido[10] == 'B'
                && contenido[11] == 'P') {
            return ".webp";
        }

        return null;
    }

    /* Archivo validado, listo para escribirse cuando el producto exista. */
    public record ImagenPreparada(String clave, MultipartFile archivo) {
    }
}
