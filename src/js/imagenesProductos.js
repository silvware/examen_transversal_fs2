import { URL_API } from '../auth/api';
import tortaChocolate from '../imgs/159281-cake-fresh-chocolate-free-transparent-image-hq.png';
import cupcakes from '../imgs/colorful-assorted-cupcakes-selection-on-transparent-background-png.webp';
import cheesecake from '../imgs/delicious-pink-strawberry-cheesecake-on-transparent-background-free-png.webp';

/* Relación entre la clave guardada en la base de datos y el archivo
 * real de src/imgs. La API nunca devuelve rutas del sistema de archivos.
 */
export const IMAGENES_PRODUCTO = {
    'torta-chocolate': tortaChocolate,
    'cheesecake-frambuesa': cheesecake,
    cupcakes: cupcakes,
};

export const OPCIONES_IMAGEN = [
    { valor: 'torta-chocolate', etiqueta: 'Torta de chocolate' },
    { valor: 'cheesecake-frambuesa', etiqueta: 'Cheesecake de frambuesa' },
    { valor: 'cupcakes', etiqueta: 'Cupcakes variados' },
];

/* Las imágenes subidas desde el panel se guardan con este prefijo y las
 * sirve el backend desde src/imgs. Las tres imágenes incluidas siguen
 * resolviéndose como recursos empaquetados por webpack.
 */
export const PREFIJO_IMAGEN_SUBIDA = 'subida-';

export function esImagenSubida(clave) {
    return (
        typeof clave === 'string' &&
        clave.startsWith(PREFIJO_IMAGEN_SUBIDA)
    );
}

/* Si la base de datos tuviera una clave desconocida, se muestra la
 * imagen de la torta en lugar de un espacio roto. Se comprueba con
 * hasOwnProperty para no aceptar claves heredadas como "constructor".
 */
export function imagenProducto(clave) {
    if (Object.prototype.hasOwnProperty.call(IMAGENES_PRODUCTO, clave)) {
        return IMAGENES_PRODUCTO[clave];
    }

    if (esImagenSubida(clave)) {
        return `${URL_API}/imagenes/productos/${encodeURIComponent(clave)}`;
    }

    return tortaChocolate;
}
