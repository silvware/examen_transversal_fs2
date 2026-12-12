import { solicitar } from '../auth/api';
import { resumirCarrito } from './carrito';

const CLAVE_CHECKOUT = 'pasteleria_checkout';
const CLAVE_RECIBO = 'pasteleria_recibo_pago';

export const METODOS_PAGO = {
    WEBPAY: 'webpay',
    TARJETA: 'tarjeta',
};

const ETIQUETAS_PAGO = {
    [METODOS_PAGO.WEBPAY]: 'Webpay Plus (simulación)',
    [METODOS_PAGO.TARJETA]: 'Tarjeta de crédito o débito (simulación)',
};

const FORMATO_FECHA = new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'long',
    timeStyle: 'short',
});

/* sessionStorage puede estar bloqueado. Se usan envoltorios para que el
 * pago de prueba no falle por el almacenamiento del navegador.
 */
function leerJson(clave) {
    try {
        const guardado = sessionStorage.getItem(clave);
        return guardado ? JSON.parse(guardado) : null;
    } catch {
        return null;
    }
}

function guardarJson(clave, valor) {
    try {
        sessionStorage.setItem(clave, JSON.stringify(valor));
    } catch {
        /* Sin almacenamiento, el pago sigue funcionando en esta vista. */
    }
}

function borrarClave(clave) {
    try {
        sessionStorage.removeItem(clave);
    } catch {
        /* Nada que borrar si el almacenamiento está bloqueado. */
    }
}

function checkoutValido(checkout) {
    return Boolean(
        checkout &&
            typeof checkout.numero === 'string' &&
            checkout.numero.length > 0 &&
            typeof checkout.creadoEn === 'string' &&
            Array.isArray(checkout.lineas) &&
            checkout.lineas.length > 0 &&
            Number.isFinite(checkout.total) &&
            checkout.total >= 0 &&
            Number.isInteger(checkout.unidades) &&
            checkout.unidades > 0
    );
}

function crearNumeroOrden() {
    const ahora = new Date();
    const fecha = [
        ahora.getFullYear(),
        String(ahora.getMonth() + 1).padStart(2, '0'),
        String(ahora.getDate()).padStart(2, '0'),
    ].join('');
    const azar = Math.floor(Math.random() * 36 ** 8)
        .toString(36)
        .padStart(8, '0')
        .toUpperCase();

    return `MS-${fecha}-${azar}`;
}

/* Congela el pedido al entrar a pagar. Así las páginas de pago no
 * necesitan volver a consultar el catálogo y el monto no cambia si el
 * administrador modifica un precio mientras el usuario paga.
 */
export function crearCheckout(items, productos) {
    const { lineas, total, unidades } = resumirCarrito(items, productos);

    return {
        numero: crearNumeroOrden(),
        creadoEn: new Date().toISOString(),
        lineas,
        total,
        unidades,
    };
}

export function guardarCheckout(checkout) {
    if (checkoutValido(checkout)) {
        guardarJson(CLAVE_CHECKOUT, checkout);
    }
}

export function leerCheckout() {
    const checkout = leerJson(CLAVE_CHECKOUT);
    return checkoutValido(checkout) ? checkout : null;
}

export function limpiarCheckout() {
    borrarClave(CLAVE_CHECKOUT);
}

/* Confirma la compra en el backend para descontar el stock. El número
 * de orden hace que un reintento no descuente dos veces.
 */
export function registrarCompra(checkout) {
    return solicitar('/api/productos/compra', {
        method: 'POST',
        body: JSON.stringify({
            numero: checkout.numero,
            total: checkout.total,
            items: checkout.lineas.map(({ id, cantidad }) => ({
                id,
                cantidad,
            })),
        }),
    });
}

/* Comprueba que el pedido congelado siga representando el carrito
 * actual. Si el usuario volvió atrás y cambió cantidades, el pago debe
 * reiniciarse desde #/pago.
 */
export function checkoutVigente(checkout, items) {
    if (!checkoutValido(checkout) || !Array.isArray(items)) {
        return false;
    }

    if (checkout.lineas.length !== items.length) {
        return false;
    }

    const cantidades = new Map(
        items.map((item) => [item.id, item.cantidad])
    );

    return checkout.lineas.every(
        (linea) => cantidades.get(linea.id) === linea.cantidad
    );
}

export function crearRecibo(checkout, metodo, detalle = '') {
    return {
        numero: checkout.numero,
        fecha: new Date().toISOString(),
        metodo,
        etiqueta: ETIQUETAS_PAGO[metodo] || 'Pago simulado',
        detalle,
        total: checkout.total,
        unidades: checkout.unidades,
    };
}

export function guardarRecibo(recibo) {
    if (recibo && typeof recibo.numero === 'string') {
        guardarJson(CLAVE_RECIBO, recibo);
    }
}

export function leerRecibo() {
    const recibo = leerJson(CLAVE_RECIBO);

    if (
        !recibo ||
        typeof recibo.numero !== 'string' ||
        !Number.isFinite(recibo.total)
    ) {
        return null;
    }

    return recibo;
}

export function formatearFechaPago(fecha) {
    const valor = new Date(fecha);
    return Number.isNaN(valor.getTime()) ? '' : FORMATO_FECHA.format(valor);
}

/* ------------------------------------------------------------------
 * Tarjeta de prueba
 * ------------------------------------------------------------------ */

export function soloDigitos(valor) {
    return String(valor ?? '').replace(/\D/g, '');
}

export function formatearNumeroTarjeta(valor) {
    const digitos = soloDigitos(valor).slice(0, 19);
    return digitos.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatearVencimiento(valor) {
    const digitos = soloDigitos(valor).slice(0, 4);

    if (digitos.length <= 2) {
        return digitos;
    }

    return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
}

export function ultimosCuatro(valor) {
    return soloDigitos(valor).slice(-4);
}

export function pasaPruebaLuhn(valor) {
    const digitos = soloDigitos(valor);

    if (!digitos) {
        return false;
    }

    let suma = 0;
    let doblar = false;

    for (let indice = digitos.length - 1; indice >= 0; indice -= 1) {
        let numero = Number(digitos[indice]);

        if (doblar) {
            numero *= 2;

            if (numero > 9) {
                numero -= 9;
            }
        }

        suma += numero;
        doblar = !doblar;
    }

    return suma % 10 === 0;
}

export function validarTarjeta(datos, hoy = new Date()) {
    const errores = {};
    const numero = soloDigitos(datos?.numero);

    if (!/^\d{13,19}$/.test(numero) || !pasaPruebaLuhn(numero)) {
        errores.numero = 'Ingresa un número de tarjeta válido.';
    }

    if (String(datos?.titular ?? '').trim().length < 3) {
        errores.titular = 'Ingresa el nombre del titular.';
    }

    const vencimiento = String(datos?.vencimiento ?? '');
    const partes = /^(\d{2})\/(\d{2})$/.exec(vencimiento);

    if (!partes) {
        errores.vencimiento = 'Usa el formato MM/AA.';
    } else {
        const mes = Number(partes[1]);
        const anio = 2000 + Number(partes[2]);

        if (mes < 1 || mes > 12) {
            errores.vencimiento = 'El mes debe estar entre 01 y 12.';
        } else if (
            anio < hoy.getFullYear() ||
            (anio === hoy.getFullYear() && mes < hoy.getMonth() + 1)
        ) {
            errores.vencimiento = 'La tarjeta está vencida.';
        }
    }

    if (!/^\d{3,4}$/.test(soloDigitos(datos?.cvv))) {
        errores.cvv = 'El CVV debe tener 3 o 4 dígitos.';
    }

    return {
        valido: Object.keys(errores).length === 0,
        errores,
        ultimosCuatro: numero.slice(-4),
    };
}
