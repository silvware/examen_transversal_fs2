package com.pasteleria.backend.error;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/* Convierte las excepciones conocidas en respuestas JSON simples. */
@RestControllerAdvice
public class ManejadorErrores {

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, Object>> manejarApi(ApiException ex) {
        Map<String, Object> cuerpo = new LinkedHashMap<>();
        cuerpo.put("mensaje", ex.getMessage());
        if (ex.getCodigo() != null) {
            cuerpo.put("codigo", ex.getCodigo());
        }
        return ResponseEntity.status(ex.getEstado()).body(cuerpo);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> manejarValidacion(
            MethodArgumentNotValidException ex) {
        String mensaje = ex.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(error -> error.getDefaultMessage())
                .orElse("Los datos enviados no son válidos.");

        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("mensaje", mensaje, "codigo", "VALIDACION"));
    }

    /* La restricción única del número de orden evita descontar dos veces
     * la misma compra si dos solicitudes idénticas llegan a la vez.
     */
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> manejarIntegridad(
            DataIntegrityViolationException ex) {
        String detalle = ex.getMostSpecificCause().getMessage();
        boolean duplicada = detalle != null
                && detalle.toLowerCase(Locale.ROOT)
                        .contains("uk_compras_numero");

        if (duplicada) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of(
                            "mensaje", "La compra ya fue procesada.",
                            "codigo", "COMPRA_DUPLICADA"));
        }

        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of(
                        "mensaje", "No se pudo guardar la compra.",
                        "codigo", "COMPRA_INVALIDA"));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, Object>> manejarArchivoGrande(
            MaxUploadSizeExceededException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of(
                        "mensaje", "La imagen no puede superar 5 MB.",
                        "codigo", "IMAGEN_MUY_GRANDE"));
    }

    /* El contenedor puede rechazar el multipart antes de que el
     * controlador lo vea. Se responde con JSON en vez de un error
     * genérico para que el formulario muestre un mensaje entendible.
     */
    @ExceptionHandler(MultipartException.class)
    public ResponseEntity<Map<String, Object>> manejarMultipart(
            MultipartException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of(
                        "mensaje", "No se pudo procesar la imagen. Intenta con un archivo más pequeño.",
                        "codigo", "IMAGEN_INVALIDA"));
    }
}
