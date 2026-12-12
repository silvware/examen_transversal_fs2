import { StrictMode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PaginaPago from './usr/pago';
import PaginaPagoWebpay from './usr/pagoWebpay';
import PaginaPagoTarjeta from './usr/pagoTarjeta';
import PaginaPagoConfirmacion from './usr/pagoConfirmacion';
import { leerCarrito } from './js/carrito';
import {
    METODOS_PAGO,
    checkoutVigente,
    crearCheckout,
    crearRecibo,
    formatearNumeroTarjeta,
    formatearVencimiento,
    guardarCheckout,
    guardarRecibo,
    leerCheckout,
    leerRecibo,
    pasaPruebaLuhn,
    validarTarjeta,
} from './js/pago';
import { formatearPrecio } from './js/precios';

const CATALOGO = [
    {
        id: 1,
        nombre: 'Torta de chocolate',
        descripcion: 'Bizcocho húmedo con ganache de chocolate.',
        precio: 15990,
        cantidad: 12,
        imagen: 'torta-chocolate',
    },
    {
        id: 2,
        nombre: 'Cheesecake de frambuesa',
        descripcion: 'Base crocante con una suave cobertura de frambuesa.',
        precio: 13990,
        cantidad: 10,
        imagen: 'cheesecake-frambuesa',
    },
    {
        id: 3,
        nombre: 'Cupcakes variados',
        descripcion: 'Porciones individuales ideales para toda ocasión.',
        precio: 8990,
        cantidad: 24,
        imagen: 'cupcakes',
    },
];

function responder(datos, estado = 200) {
    return Promise.resolve({
        ok: estado < 400,
        status: estado,
        text: () => Promise.resolve(JSON.stringify(datos)),
        json: () => Promise.resolve(datos),
    });
}

function crearFetch() {
    return jest.fn((url, opciones = {}) => {
        const ruta = String(url);
        const metodo = (opciones.method || 'GET').toUpperCase();

        if (metodo === 'GET' && ruta.endsWith('/api/productos')) {
            return responder(CATALOGO);
        }

        if (metodo === 'POST' && ruta.endsWith('/api/productos/compra')) {
            const datos = JSON.parse(opciones.body);

            return responder(
                {
                    numero: datos.numero,
                    total: datos.total,
                    unidades: datos.items.reduce(
                        (suma, item) => suma + item.cantidad,
                        0
                    ),
                },
                201
            );
        }

        return responder({ mensaje: 'Ruta no encontrada' }, 404);
    });
}

/* Conserva el catálogo normal y cambia solo la respuesta de la compra,
 * para probar errores del backend sin romper la carga inicial.
 */
function crearFetchConCompra(respuestaCompra, estado) {
    const base = crearFetch();

    return jest.fn((url, opciones = {}) => {
        const metodo = (opciones.method || 'GET').toUpperCase();

        if (
            metodo === 'POST' &&
            String(url).endsWith('/api/productos/compra')
        ) {
            return responder(respuestaCompra, estado);
        }

        return base(url, opciones);
    });
}

function guardarCarritoPrueba(items) {
    localStorage.setItem('pasteleria_carrito', JSON.stringify(items));
}

function prepararCheckout(items) {
    const checkout = crearCheckout(items, CATALOGO);

    guardarCheckout(checkout);
    guardarCarritoPrueba(items);

    return checkout;
}

/* Los componentes reales se montan bajo StrictMode. En desarrollo React
 * monta, desmonta y vuelve a montar; la prueba debe reproducir eso.
 */
function renderizar(componente) {
    return render(<StrictMode>{componente}</StrictMode>);
}

function llenarTarjetaValida() {
    fireEvent.change(screen.getByLabelText('Número de tarjeta'), {
        target: { value: '4111111111111111' },
    });
    fireEvent.change(screen.getByLabelText('Titular'), {
        target: { value: 'Ana Pérez' },
    });
    fireEvent.change(screen.getByLabelText('Vencimiento'), {
        target: { value: '1230' },
    });
    fireEvent.change(screen.getByLabelText('CVV'), {
        target: { value: '123' },
    });
}

beforeEach(() => {
    window.location.hash = '';
    localStorage.clear();
    sessionStorage.clear();
    document.cookie = 'XSRF-TOKEN=token-de-prueba; path=/';
    global.fetch = crearFetch();
});

afterEach(() => {
    delete global.fetch;
    localStorage.clear();
    sessionStorage.clear();
    document.cookie =
        'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
});

describe('Reglas de la tarjeta de prueba', () => {
    test('Luhn acepta el número de prueba y rechaza uno alterado', () => {
        expect(pasaPruebaLuhn('4111 1111 1111 1111')).toBe(true);
        expect(pasaPruebaLuhn('4111 1111 1111 1112')).toBe(false);
        expect(pasaPruebaLuhn('')).toBe(false);
    });

    test('valida número, titular, vencimiento y CVV', () => {
        const hoy = new Date(2026, 11, 12);
        const valida = validarTarjeta(
            {
                numero: '4111 1111 1111 1111',
                titular: 'Ana Pérez',
                vencimiento: '12/30',
                cvv: '123',
            },
            hoy
        );

        expect(valida.valido).toBe(true);
        expect(valida.ultimosCuatro).toBe('1111');

        const vencida = validarTarjeta(
            {
                numero: '4111 1111 1111 1111',
                titular: 'Ana Pérez',
                vencimiento: '11/26',
                cvv: '123',
            },
            hoy
        );

        expect(vencida.valido).toBe(false);
        expect(vencida.errores.vencimiento).toBe('La tarjeta está vencida.');

        const invalida = validarTarjeta(
            {
                numero: '1234 5678 9012 3456',
                titular: '',
                vencimiento: '13/30',
                cvv: '1',
            },
            hoy
        );

        expect(invalida.valido).toBe(false);
        expect(invalida.errores.numero).toBe(
            'Ingresa un número de tarjeta válido.'
        );
        expect(invalida.errores.titular).toBe(
            'Ingresa el nombre del titular.'
        );
        expect(invalida.errores.vencimiento).toBe(
            'El mes debe estar entre 01 y 12.'
        );
        expect(invalida.errores.cvv).toBe(
            'El CVV debe tener 3 o 4 dígitos.'
        );
    });

    test('formatea el número y el vencimiento mientras se escribe', () => {
        expect(formatearNumeroTarjeta('4111111111111111')).toBe(
            '4111 1111 1111 1111'
        );
        expect(formatearNumeroTarjeta('4111-1111 1111abc1111')).toBe(
            '4111 1111 1111 1111'
        );
        expect(formatearVencimiento('1230')).toBe('12/30');
        expect(formatearVencimiento('1')).toBe('1');
    });

    test('un pedido congelado deja de ser válido si cambia el carrito', () => {
        const checkout = crearCheckout([{ id: 1, cantidad: 2 }], CATALOGO);

        expect(checkoutVigente(checkout, [{ id: 1, cantidad: 2 }])).toBe(true);
        expect(checkoutVigente(checkout, [{ id: 1, cantidad: 3 }])).toBe(false);
        expect(checkoutVigente(checkout, [{ id: 3, cantidad: 2 }])).toBe(false);
    });
});

describe('Selección del método de pago', () => {
    test('muestra el resumen y las dos opciones', async () => {
        guardarCarritoPrueba([{ id: 1, cantidad: 2 }]);

        renderizar(<PaginaPago />);

        expect(
            await screen.findByRole('heading', { name: 'Webpay Plus' })
        ).toBeInTheDocument();
        expect(
            screen.getByRole('heading', {
                name: 'Tarjeta de crédito o débito',
            })
        ).toBeInTheDocument();
        expect(screen.getAllByText(formatearPrecio(15990 * 2)).length).toBeGreaterThan(0);
        expect(
            screen.getByRole('link', { name: 'Continuar con Webpay' })
        ).toHaveAttribute('href', '#/pago/webpay');
        expect(
            screen.getByRole('link', { name: 'Pagar con tarjeta' })
        ).toHaveAttribute('href', '#/pago/tarjeta');
        expect(leerCheckout()).not.toBeNull();
    });

    test('con el carrito vacío no consulta el catálogo', async () => {
        renderizar(<PaginaPago />);

        expect(
            await screen.findByText('Tu carrito está vacío.')
        ).toBeInTheDocument();
        expect(global.fetch).not.toHaveBeenCalled();
    });

    test('una respuesta inválida conserva el carrito', async () => {
        global.fetch = jest.fn(() => responder({}));
        guardarCarritoPrueba([{ id: 1, cantidad: 2 }]);

        renderizar(<PaginaPago />);

        expect(
            await screen.findByText('No se pudo cargar el catálogo de productos.')
        ).toBeInTheDocument();
        expect(leerCarrito()).toEqual([{ id: 1, cantidad: 2 }]);
        expect(leerCheckout()).toBeNull();
    });
});

describe('Pago simulado con Webpay', () => {
    test('pagar descuenta el stock en el backend y genera el recibo', async () => {
        const checkout = prepararCheckout([{ id: 1, cantidad: 2 }]);

        renderizar(<PaginaPagoWebpay />);

        expect(
            screen.getByRole('heading', { name: 'Webpay Plus' })
        ).toBeInTheDocument();
        expect(
            screen.getAllByText(formatearPrecio(15990 * 2)).length
        ).toBeGreaterThan(0);

        fireEvent.click(screen.getByRole('button', { name: 'Pagar' }));

        await waitFor(
            () => {
                expect(leerRecibo()).not.toBeNull();
            },
            { timeout: 3000 }
        );

        const llamada = global.fetch.mock.calls.find(
            ([url, opciones]) =>
                String(url).endsWith('/api/productos/compra') &&
                opciones?.method === 'POST'
        );

        expect(llamada).toBeTruthy();
        expect(JSON.parse(llamada[1].body)).toEqual({
            numero: checkout.numero,
            total: checkout.total,
            items: [{ id: 1, cantidad: 2 }],
        });
        expect(leerRecibo().metodo).toBe(METODOS_PAGO.WEBPAY);
        expect(leerCarrito()).toEqual([]);
        expect(window.location.hash).toBe('#/pago/confirmacion');
    });

    test('si el backend rechaza por stock, conserva el carrito', async () => {
        global.fetch = crearFetchConCompra(
            {
                mensaje: 'No hay stock suficiente de "Torta de chocolate".',
                codigo: 'STOCK_INSUFICIENTE',
            },
            409
        );
        prepararCheckout([{ id: 1, cantidad: 2 }]);

        renderizar(<PaginaPagoWebpay />);

        fireEvent.click(screen.getByRole('button', { name: 'Pagar' }));

        expect(
            await screen.findByText(
                'No hay stock suficiente de "Torta de chocolate".'
            )
        ).toBeInTheDocument();
        expect(leerCarrito()).toEqual([{ id: 1, cantidad: 2 }]);
        expect(leerRecibo()).toBeNull();
        expect(
            screen.getByRole('button', { name: 'Pagar' })
        ).not.toBeDisabled();
        expect(window.location.hash).not.toBe('#/pago/confirmacion');
    });

    test('un duplicado confirmado se trata como pago exitoso', async () => {
        global.fetch = crearFetchConCompra(
            {
                mensaje: 'La compra ya fue procesada.',
                codigo: 'COMPRA_DUPLICADA',
            },
            409
        );
        prepararCheckout([{ id: 1, cantidad: 2 }]);

        renderizar(<PaginaPagoWebpay />);

        fireEvent.click(screen.getByRole('button', { name: 'Pagar' }));

        await waitFor(
            () => {
                expect(leerRecibo()).not.toBeNull();
            },
            { timeout: 3000 }
        );

        expect(leerCarrito()).toEqual([]);
        expect(window.location.hash).toBe('#/pago/confirmacion');
    });

    test('rechaza un pedido que ya no coincide con el carrito', () => {
        prepararCheckout([{ id: 1, cantidad: 2 }]);
        guardarCarritoPrueba([{ id: 1, cantidad: 3 }]);

        renderizar(<PaginaPagoWebpay />);

        expect(
            screen.getByRole('heading', { name: 'Pago no disponible' })
        ).toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: 'Volver a pagar' })
        ).toHaveAttribute('href', '#/pago');
    });
});

describe('Pago simulado con tarjeta', () => {
    test('rechaza datos inválidos sin tocar el carrito', async () => {
        prepararCheckout([{ id: 1, cantidad: 2 }]);

        renderizar(<PaginaPagoTarjeta />);

        fireEvent.change(screen.getByLabelText('Número de tarjeta'), {
            target: { value: '1234 5678 9012 3456' },
        });
        fireEvent.change(screen.getByLabelText('Titular'), {
            target: { value: 'Ana' },
        });
        fireEvent.change(screen.getByLabelText('Vencimiento'), {
            target: { value: '12/30' },
        });
        fireEvent.change(screen.getByLabelText('CVV'), {
            target: { value: '123' },
        });
        fireEvent.click(
            screen.getByRole('button', { name: /^Pagar/ })
        );

        expect(
            await screen.findByText(
                'Ingresa un número de tarjeta válido.'
            )
        ).toBeInTheDocument();
        expect(leerRecibo()).toBeNull();
        expect(leerCarrito()).toEqual([{ id: 1, cantidad: 2 }]);
    });

    test('si el backend rechaza la compra, conserva el carrito', async () => {
        global.fetch = crearFetchConCompra(
            {
                mensaje: 'No hay stock suficiente de "Torta de chocolate".',
                codigo: 'STOCK_INSUFICIENTE',
            },
            409
        );
        prepararCheckout([{ id: 1, cantidad: 2 }]);

        renderizar(<PaginaPagoTarjeta />);
        llenarTarjetaValida();

        fireEvent.click(
            screen.getByRole('button', { name: /^Pagar/ })
        );

        expect(
            await screen.findByText(
                'No hay stock suficiente de "Torta de chocolate".'
            )
        ).toBeInTheDocument();
        expect(leerRecibo()).toBeNull();
        expect(leerCarrito()).toEqual([{ id: 1, cantidad: 2 }]);
    });

    test('una tarjeta válida genera el recibo con los últimos cuatro dígitos', async () => {
        const checkout = prepararCheckout([{ id: 1, cantidad: 2 }]);

        renderizar(<PaginaPagoTarjeta />);
        llenarTarjetaValida();

        fireEvent.click(
            screen.getByRole('button', { name: /^Pagar/ })
        );

        await waitFor(
            () => {
                expect(leerRecibo()).not.toBeNull();
            },
            { timeout: 3000 }
        );

        const llamada = global.fetch.mock.calls.find(
            ([url, opciones]) =>
                String(url).endsWith('/api/productos/compra') &&
                opciones?.method === 'POST'
        );

        expect(llamada).toBeTruthy();
        expect(JSON.parse(llamada[1].body)).toEqual({
            numero: checkout.numero,
            total: checkout.total,
            items: [{ id: 1, cantidad: 2 }],
        });

        const recibo = leerRecibo();

        expect(recibo.metodo).toBe(METODOS_PAGO.TARJETA);
        expect(recibo.detalle).toContain('1111');
        expect(leerCarrito()).toEqual([]);
        expect(window.location.hash).toBe('#/pago/confirmacion');
    });
});

describe('Confirmación del pago', () => {
    test('muestra el recibo guardado', () => {
        const checkout = crearCheckout([{ id: 1, cantidad: 2 }], CATALOGO);

        guardarRecibo(crearRecibo(checkout, METODOS_PAGO.WEBPAY));

        renderizar(<PaginaPagoConfirmacion />);

        expect(
            screen.getByRole('heading', {
                name: 'Pago simulado confirmado',
            })
        ).toBeInTheDocument();
        expect(screen.getByText(checkout.numero)).toBeInTheDocument();
        expect(
            screen.getAllByText(formatearPrecio(checkout.total)).length
        ).toBeGreaterThan(0);
        expect(
            screen.getByText(/Webpay Plus \(simulación\)/)
        ).toBeInTheDocument();
    });

    test('sin recibo muestra un aviso', () => {
        renderizar(<PaginaPagoConfirmacion />);

        expect(
            screen.getByRole('heading', { name: 'Sin compra reciente' })
        ).toBeInTheDocument();
    });
});
