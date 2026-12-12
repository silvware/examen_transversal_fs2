const CLAVE_CARRITO = 'pasteleria_carrito';
export const EVENTO_CARRITO = 'carrito-actualizado';

/* Una línea válida solo necesita un id positivo y una cantidad entera
 * positiva. Todo lo demás se descarta al leer el almacenamiento.
 */
function normalizarItem(item) {
    const id = Number(item?.id);
    const cantidad = Number(item?.cantidad);

    if (!Number.isInteger(id) || id <= 0) {
        return null;
    }

    if (!Number.isInteger(cantidad) || cantidad <= 0) {
        return null;
    }

    return { id, cantidad };
}

/* Une líneas repetidas del mismo producto. Sin esto, un valor editado a
 * mano en localStorage podría generar dos filas y dos claves iguales en
 * la tabla del carrito.
 */
function normalizarLista(datos) {
    const porId = new Map();

    for (const item of Array.isArray(datos) ? datos : []) {
        const normalizado = normalizarItem(item);

        if (!normalizado) {
            continue;
        }

        const anterior = porId.get(normalizado.id);
        porId.set(normalizado.id, {
            id: normalizado.id,
            cantidad: (anterior?.cantidad || 0) + normalizado.cantidad,
        });
    }

    return [...porId.values()];
}

export function leerCarrito() {
    try {
        const guardado = localStorage.getItem(CLAVE_CARRITO);

        if (!guardado) {
            return [];
        }

        return normalizarLista(JSON.parse(guardado));
    } catch {
        /* JSON inválido o almacenamiento no disponible. */
        return [];
    }
}

export function guardarCarrito(items) {
    const normalizados = normalizarLista(items);

    try {
        localStorage.setItem(CLAVE_CARRITO, JSON.stringify(normalizados));
    } catch {
        /* El navegador puede bloquear localStorage o quedarse sin
         * espacio. La interfaz sigue funcionando durante la sesión.
         */
    }

    /* La barra de navegación escucha este evento para refrescar el
     * contador sin recargar la página.
     */
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(EVENTO_CARRITO));
    }

    return normalizados;
}

export function agregarAlCarrito(producto, cantidad) {
    const id = Number(producto?.id);
    const aAgregar = Number(cantidad);
    const stock = Number(producto?.cantidad);

    if (!Number.isInteger(id) || id <= 0) {
        return { items: leerCarrito(), agregados: 0 };
    }

    if (!Number.isInteger(aAgregar) || aAgregar <= 0) {
        return { items: leerCarrito(), agregados: 0 };
    }

    const limite = Number.isInteger(stock) && stock >= 0 ? stock : aAgregar;
    const actual = leerCarrito();
    const existente = actual.find((item) => item.id === id);
    const cantidadActual = existente ? existente.cantidad : 0;
    const nuevaCantidad = Math.min(cantidadActual + aAgregar, limite);
    const agregados = Math.max(nuevaCantidad - cantidadActual, 0);

    if (nuevaCantidad <= 0 || agregados === 0) {
        return { items: actual, agregados: 0 };
    }

    const siguiente = existente
        ? actual.map((item) =>
              item.id === id ? { ...item, cantidad: nuevaCantidad } : item
          )
        : [...actual, { id, cantidad: nuevaCantidad }];

    return { items: guardarCarrito(siguiente), agregados };
}

export function cambiarCantidadCarrito(id, cantidad, stock) {
    const idNumero = Number(id);
    const cantidadNumero = Number(cantidad);
    const limite = Number(stock);

    if (!Number.isInteger(idNumero) || idNumero <= 0) {
        return leerCarrito();
    }

    if (!Number.isInteger(cantidadNumero) || cantidadNumero <= 0) {
        return eliminarDelCarrito(idNumero);
    }

    const actual = leerCarrito();
    const existente = actual.find((item) => item.id === idNumero);

    if (!existente) {
        return actual;
    }

    const maximo =
        Number.isInteger(limite) && limite >= 0 ? limite : cantidadNumero;
    const cantidadFinal = Math.min(cantidadNumero, maximo);

    if (existente.cantidad === cantidadFinal) {
        return actual;
    }

    const siguiente = actual.map((item) =>
        item.id === idNumero ? { ...item, cantidad: cantidadFinal } : item
    );

    return guardarCarrito(siguiente);
}

export function eliminarDelCarrito(id) {
    const idNumero = Number(id);
    const actual = leerCarrito();
    const siguiente = actual.filter((item) => item.id !== idNumero);

    if (siguiente.length === actual.length) {
        return actual;
    }

    return guardarCarrito(siguiente);
}

export function vaciarCarrito() {
    const actual = leerCarrito();

    if (actual.length === 0) {
        return actual;
    }

    return guardarCarrito([]);
}

export function totalUnidadesCarrito(items = leerCarrito()) {
    return (Array.isArray(items) ? items : []).reduce(
        (total, item) => total + item.cantidad,
        0
    );
}

/* Ajusta las cantidades guardadas al stock actual y descarta los
 * productos que ya no existen en el catálogo. Se usa al abrir el carrito
 * y al preparar el pago.
 */
export function reconciliarCarrito(items, productos) {
    const porId = new Map(
        (Array.isArray(productos) ? productos : []).map((producto) => [
            producto.id,
            producto,
        ])
    );

    const siguiente = items
        .map((item) => {
            const producto = porId.get(item.id);

            if (!producto) {
                return null;
            }

            const stock = Math.max(Number(producto.cantidad) || 0, 0);
            const cantidad = Math.min(item.cantidad, stock);

            return cantidad > 0 ? { id: item.id, cantidad } : null;
        })
        .filter(Boolean);

    const iguales =
        siguiente.length === items.length &&
        siguiente.every(
            (item, indice) =>
                item.id === items[indice].id &&
                item.cantidad === items[indice].cantidad
        );

    return { items: siguiente, cambio: !iguales };
}

/* Cruza las líneas guardadas con el catálogo y calcula los totales.
 * Devuelve solo productos que todavía existen en el catálogo.
 */
export function resumirCarrito(items, productos) {
    const porId = new Map(
        (Array.isArray(productos) ? productos : []).map((producto) => [
            producto.id,
            producto,
        ])
    );

    const lineas = items
        .map((item) => {
            const producto = porId.get(item.id);

            if (!producto) {
                return null;
            }

            const precio = Number(producto.precio) || 0;

            return {
                id: item.id,
                cantidad: item.cantidad,
                nombre: producto.nombre,
                imagen: producto.imagen,
                precio,
                stock: Math.max(Number(producto.cantidad) || 0, 0),
                subtotal: precio * item.cantidad,
            };
        })
        .filter(Boolean);

    const total = lineas.reduce((suma, linea) => suma + linea.subtotal, 0);
    const unidades = lineas.reduce(
        (suma, linea) => suma + linea.cantidad,
        0
    );

    return { lineas, total, unidades };
}

