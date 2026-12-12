import { solicitar } from '../auth/api';

/* Catálogo público. */
export function obtenerProductos() {
    return solicitar('/api/productos');
}

/* Cambios reservados al administrador. Las cookies de sesión y el token
 * CSRF los agrega solicitar() igual que en el resto de la aplicación.
 */
export function crearProducto(producto) {
    return solicitar('/api/admin/productos', {
        method: 'POST',
        body: JSON.stringify(producto),
    });
}

/* Crea un producto enviando la imagen elegida desde el computador.
 * solicitar() detecta el FormData y deja que el navegador agregue el
 * Content-Type con su boundary.
 */
export function crearProductoConImagen(producto, archivo) {
    const cuerpo = new FormData();
    cuerpo.append('nombre', producto.nombre);
    cuerpo.append('descripcion', producto.descripcion);
    cuerpo.append('precio', String(producto.precio));
    cuerpo.append('cantidad', String(producto.cantidad));
    cuerpo.append('archivo', archivo);

    return solicitar('/api/admin/productos/con-imagen', {
        method: 'POST',
        body: cuerpo,
    });
}

export function actualizarProducto(id, cambios) {
    return solicitar(`/api/admin/productos/${id}`, {
        method: 'PUT',
        body: JSON.stringify(cambios),
    });
}
