import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PaginaProductos from './usr/productos';
import AdminProductos from './usr/admin/adminProductos';
import PaginaCarrito from './usr/carrito';
import { AuthContexto } from './auth/AuthContext';
import { ToastProvider } from './js/toast';
import { formatearPrecio } from './js/precios';
import { imagenProducto } from './js/imagenesProductos';
import {
    agregarAlCarrito,
    cambiarCantidadCarrito,
    leerCarrito,
    totalUnidadesCarrito,
} from './js/carrito';

const USUARIO = {
    id: 2,
    nombre: 'Cliente de Prueba',
    email: 'cliente@prueba.cl',
    rol: 'USER',
    emailVerificado: true,
};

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
        cantidad: 0,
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

/* Respuesta mínima con la forma que usa auth/api.js. */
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

        if (metodo === 'PUT' && ruta.includes('/api/admin/productos/')) {
            const id = Number(ruta.split('/').pop());
            const cambios = JSON.parse(opciones.body);
            const base = CATALOGO.find((producto) => producto.id === id);

            return responder({ ...base, ...cambios });
        }

        if (metodo === 'POST' && ruta.endsWith('/api/admin/productos/con-imagen')) {
            const datos = opciones.body;

            return responder(
                {
                    id: 100,
                    nombre: datos.get('nombre'),
                    descripcion: datos.get('descripcion'),
                    precio: Number(datos.get('precio')),
                    cantidad: Number(datos.get('cantidad')),
                    imagen: 'subida-' + 'a'.repeat(32) + '.png',
                },
                201
            );
        }

        if (metodo === 'POST' && ruta.endsWith('/api/admin/productos')) {
            return responder({ id: 99, ...JSON.parse(opciones.body) }, 201);
        }

        return responder({ mensaje: 'Ruta no encontrada' }, 404);
    });
}

function renderizarAdmin() {
    return render(
        <ToastProvider>
            <AdminProductos />
        </ToastProvider>
    );
}

function renderizarProductos(usuario = USUARIO) {
    return render(
        <AuthContexto.Provider
            value={{
                usuario,
                cargando: false,
                googleHabilitado: false,
                iniciarSesion: jest.fn(),
                registrar: jest.fn(),
                cerrarSesion: jest.fn(),
            }}
        >
            <ToastProvider>
                <PaginaProductos />
            </ToastProvider>
        </AuthContexto.Provider>
    );
}

function renderizarCarrito() {
    return render(
        <ToastProvider>
            <PaginaCarrito />
        </ToastProvider>
    );
}

beforeEach(() => {
    /* Con la cookie CSRF presente, auth/api.js no pide /api/auth/config. */
    document.cookie = 'XSRF-TOKEN=token-de-prueba; path=/';
    global.fetch = crearFetch();
    localStorage.clear();
});

afterEach(() => {
    delete global.fetch;
    localStorage.clear();
    document.cookie =
        'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
});

describe('Página pública de productos', () => {
    test('muestra imagen, precio y disponibilidad de cada producto', async () => {
        renderizarProductos();

        expect(await screen.findByText('Torta de chocolate')).toBeInTheDocument();
        expect(screen.getByAltText('Torta de chocolate')).toHaveAttribute(
            'src',
            expect.stringContaining('cake-fresh-chocolate')
        );
        expect(screen.getByText(formatearPrecio(15990))).toBeInTheDocument();
        expect(screen.getByText('12 disponibles')).toBeInTheDocument();
        expect(screen.getByText('Agotado')).toBeInTheDocument();
        expect(
            screen.getAllByRole('button', { name: 'Agregar al carrito' }).length
        ).toBeGreaterThan(0);
    });

    test('elegir una cantidad y agregarla al carrito la guarda en localStorage', async () => {
        renderizarProductos();

        await screen.findByText('Torta de chocolate');

        const agregarUnidad = screen.getByRole('button', {
            name: 'Agregar una unidad de Torta de chocolate',
        });

        fireEvent.click(agregarUnidad);
        fireEvent.click(agregarUnidad);

        expect(
            screen.getByText(formatearPrecio(15990 * 2))
        ).toBeInTheDocument();

        fireEvent.click(
            screen.getAllByRole('button', { name: 'Agregar al carrito' })[0]
        );

        await waitFor(() => {
            expect(leerCarrito()).toEqual([{ id: 1, cantidad: 2 }]);
        });

        expect(
            await screen.findByText(
                'Se agregaron 2 unidades de "Torta de chocolate" al carrito.'
            )
        ).toBeInTheDocument();
    });

    test('un producto agotado no permite agregar unidades', async () => {
        renderizarProductos();

        await screen.findByText('Cheesecake de frambuesa');

        expect(
            screen.getByRole('button', {
                name: 'Agregar una unidad de Cheesecake de frambuesa',
            })
        ).toBeDisabled();
        expect(
            screen.getAllByRole('button', { name: 'Agregar al carrito' })[1]
        ).toBeDisabled();
    });

    test('sin sesión no agrega al carrito y pide iniciar sesión', async () => {
        renderizarProductos(null);

        await screen.findByText('Torta de chocolate');

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Agregar una unidad de Torta de chocolate',
            })
        );
        fireEvent.click(
            screen.getAllByRole('button', { name: 'Agregar al carrito' })[0]
        );

        expect(
            await screen.findByText(
                'Inicia sesión para agregar productos al carrito.'
            )
        ).toBeInTheDocument();
        expect(leerCarrito()).toEqual([]);
    });

    test('el buscador filtra por nombre o descripción', async () => {
        renderizarProductos();

        await screen.findByText('Torta de chocolate');

        fireEvent.change(screen.getByLabelText('Buscar'), {
            target: { value: 'cupcake' },
        });

        expect(screen.getByText('Cupcakes variados')).toBeInTheDocument();
        expect(
            screen.queryByText('Torta de chocolate')
        ).not.toBeInTheDocument();
    });

    test('muestra un aviso si el catálogo no se puede cargar', async () => {
        global.fetch = jest.fn(() => Promise.reject(new Error('sin conexión')));

        renderizarProductos();

        expect(
            await screen.findByText(
                'No se pudo conectar con el servidor. ¿Está encendido el backend?'
            )
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: 'Reintentar' })
        ).toBeInTheDocument();
    });
});

describe('Revisión de productos del administrador', () => {
    test('lista los productos con precio y cantidad editables', async () => {
        renderizarAdmin();

        expect(
            await screen.findByLabelText('Precio de Torta de chocolate')
        ).toHaveValue(15990);
        expect(
            screen.getByLabelText('Cantidad de Torta de chocolate')
        ).toHaveValue(12);
    });

    test('guardar envía el nuevo precio y la nueva cantidad', async () => {
        renderizarAdmin();

        const precio = await screen.findByLabelText(
            'Precio de Torta de chocolate'
        );

        fireEvent.change(precio, { target: { value: '17000' } });
        fireEvent.change(
            screen.getByLabelText('Cantidad de Torta de chocolate'),
            { target: { value: '8' } }
        );
        fireEvent.click(
            screen.getByRole('button', {
                name: 'Guardar cambios de Torta de chocolate',
            })
        );

        await waitFor(() => {
            const llamada = global.fetch.mock.calls.find(
                ([url, opciones]) =>
                    String(url).includes('/api/admin/productos/1') &&
                    opciones?.method === 'PUT'
            );

            expect(llamada).toBeTruthy();
            expect(JSON.parse(llamada[1].body)).toEqual({
                precio: 17000,
                cantidad: 8,
            });
        });

        expect(
            await screen.findByText(
                'Producto "Torta de chocolate" actualizado.'
            )
        ).toBeInTheDocument();
    });

    test('agregar producto envía los datos del formulario', async () => {
        renderizarAdmin();

        await screen.findByLabelText('Precio de Torta de chocolate');

        fireEvent.click(screen.getByLabelText('Usar una imagen existente'));

        fireEvent.change(screen.getByLabelText('Nombre'), {
            target: { value: 'Torta de prueba' },
        });
        fireEvent.change(screen.getByLabelText('Descripción'), {
            target: { value: 'Descripción de prueba' },
        });
        fireEvent.change(screen.getByLabelText('Precio'), {
            target: { value: '9990' },
        });
        fireEvent.change(screen.getByLabelText('Cantidad'), {
            target: { value: '5' },
        });
        fireEvent.click(
            screen.getByRole('button', { name: 'Agregar producto' })
        );

        await waitFor(() => {
            const llamada = global.fetch.mock.calls.find(
                ([url, opciones]) =>
                    String(url).endsWith('/api/admin/productos') &&
                    opciones?.method === 'POST'
            );

            expect(llamada).toBeTruthy();
            expect(JSON.parse(llamada[1].body)).toEqual({
                nombre: 'Torta de prueba',
                descripcion: 'Descripción de prueba',
                precio: 9990,
                cantidad: 5,
                imagen: 'torta-chocolate',
            });
        });

        expect(
            await screen.findByText('Producto "Torta de prueba" agregado.')
        ).toBeInTheDocument();
    });

    test('agregar producto con una imagen del computador usa FormData', async () => {
        renderizarAdmin();

        await screen.findByLabelText('Precio de Torta de chocolate');

        fireEvent.change(screen.getByLabelText('Nombre'), {
            target: { value: 'Torta con imagen' },
        });
        fireEvent.change(screen.getByLabelText('Descripción'), {
            target: { value: 'Subida desde el computador.' },
        });
        fireEvent.change(screen.getByLabelText('Precio'), {
            target: { value: '12990' },
        });
        fireEvent.change(screen.getByLabelText('Cantidad'), {
            target: { value: '3' },
        });

        const archivo = new File(['imagen'], 'torta.png', {
            type: 'image/png',
        });

        fireEvent.change(screen.getByLabelText('Archivo de imagen'), {
            target: { files: [archivo] },
        });

        fireEvent.click(
            screen.getByRole('button', { name: 'Agregar producto' })
        );

        await waitFor(() => {
            const llamada = global.fetch.mock.calls.find(
                ([url, opciones]) =>
                    String(url).endsWith('/api/admin/productos/con-imagen') &&
                    opciones?.method === 'POST'
            );

            expect(llamada).toBeTruthy();

            const cuerpo = llamada[1].body;
            expect(cuerpo).toBeInstanceOf(FormData);
            expect(cuerpo.get('nombre')).toBe('Torta con imagen');
            expect(cuerpo.get('descripcion')).toBe(
                'Subida desde el computador.'
            );
            expect(cuerpo.get('precio')).toBe('12990');
            expect(cuerpo.get('cantidad')).toBe('3');
            expect(cuerpo.get('archivo')).toBe(archivo);
        });

        expect(
            await screen.findByText('Producto "Torta con imagen" agregado.')
        ).toBeInTheDocument();
    });

    test('rechaza una imagen que no sea PNG, JPG o WebP', async () => {
        renderizarAdmin();

        await screen.findByLabelText('Precio de Torta de chocolate');

        fireEvent.change(screen.getByLabelText('Nombre'), {
            target: { value: 'Archivo inválido' },
        });
        fireEvent.change(screen.getByLabelText('Descripción'), {
            target: { value: 'No debería enviarse.' },
        });
        fireEvent.change(screen.getByLabelText('Precio'), {
            target: { value: '5000' },
        });
        fireEvent.change(screen.getByLabelText('Cantidad'), {
            target: { value: '2' },
        });

        fireEvent.change(screen.getByLabelText('Archivo de imagen'), {
            target: {
                files: [
                    new File(['texto'], 'nota.txt', { type: 'text/plain' }),
                ],
            },
        });

        fireEvent.click(
            screen.getByRole('button', { name: 'Agregar producto' })
        );

        expect(
            await screen.findByText('La imagen debe ser PNG, JPG o WebP.')
        ).toBeInTheDocument();

        const envio = global.fetch.mock.calls.some(([url]) =>
            String(url).includes('/api/admin/productos/con-imagen')
        );
        expect(envio).toBe(false);
    });
});


describe('Carrito de compras', () => {
    test('muestra los productos guardados con su total', async () => {
        localStorage.setItem(
            'pasteleria_carrito',
            JSON.stringify([
                { id: 1, cantidad: 2 },
                { id: 3, cantidad: 1 },
            ])
        );

        renderizarCarrito();

        expect(await screen.findByText('Torta de chocolate')).toBeInTheDocument();
        expect(screen.getByText('Cupcakes variados')).toBeInTheDocument();
        expect(screen.getAllByText(formatearPrecio(15990 * 2)).length).toBeGreaterThan(0);
        expect(screen.getAllByText(formatearPrecio(8990)).length).toBeGreaterThan(0);
        expect(screen.getByText(formatearPrecio(15990 * 2 + 8990))).toBeInTheDocument();
    });

    test('permite cambiar la cantidad de un producto', async () => {
        localStorage.setItem(
            'pasteleria_carrito',
            JSON.stringify([{ id: 1, cantidad: 1 }])
        );

        renderizarCarrito();

        await screen.findByText('Torta de chocolate');

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Agregar una unidad de Torta de chocolate',
            })
        );

        await waitFor(() => {
            expect(leerCarrito()).toEqual([{ id: 1, cantidad: 2 }]);
        });

        expect(screen.getByLabelText('Cantidad de Torta de chocolate')).toHaveTextContent('2');
    });

    test('permite quitar un producto y vaciar el carrito', async () => {
        localStorage.setItem(
            'pasteleria_carrito',
            JSON.stringify([
                { id: 1, cantidad: 1 },
                { id: 3, cantidad: 1 },
            ])
        );

        renderizarCarrito();

        await screen.findByText('Torta de chocolate');

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Quitar Torta de chocolate del carrito',
            })
        );

        await waitFor(() => {
            expect(leerCarrito()).toEqual([{ id: 3, cantidad: 1 }]);
        });
        expect(screen.queryByText('Torta de chocolate')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Vaciar carrito' }));

        await waitFor(() => {
            expect(leerCarrito()).toEqual([]);
        });
        expect(screen.getByText('Tu carrito está vacío.')).toBeInTheDocument();
    });

    test('muestra un mensaje cuando el carrito está vacío', async () => {
        renderizarCarrito();

        expect(await screen.findByText('Tu carrito está vacío.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Ver productos' })).toHaveAttribute(
            'href',
            '#/productos'
        );
    });

    test('un carrito vacío no consulta el catálogo', async () => {
        renderizarCarrito();

        expect(await screen.findByText('Tu carrito está vacío.')).toBeInTheDocument();
        expect(global.fetch).not.toHaveBeenCalled();
    });

    test('una respuesta inválida no borra el carrito guardado', async () => {
        global.fetch = jest.fn(() => responder({}));

        localStorage.setItem(
            'pasteleria_carrito',
            JSON.stringify([{ id: 1, cantidad: 2 }])
        );

        renderizarCarrito();

        expect(
            await screen.findByText('No se pudo cargar el catálogo de productos.')
        ).toBeInTheDocument();
        expect(leerCarrito()).toEqual([{ id: 1, cantidad: 2 }]);
    });

    test('ajusta el carrito al stock actual y descarta productos borrados', async () => {
        localStorage.setItem(
            'pasteleria_carrito',
            JSON.stringify([
                { id: 1, cantidad: 99 },
                { id: 999, cantidad: 2 },
            ])
        );

        renderizarCarrito();

        expect(await screen.findByText('Torta de chocolate')).toBeInTheDocument();

        await waitFor(() => {
            expect(leerCarrito()).toEqual([{ id: 1, cantidad: 12 }]);
        });

        expect(
            screen.getByLabelText('Cantidad de Torta de chocolate')
        ).toHaveTextContent('12');
        expect(
            screen.getByRole('button', {
                name: 'Agregar una unidad de Torta de chocolate',
            })
        ).toBeDisabled();
    });

    test('finalizar compra lleva a la página de pago sin vaciar el carrito', async () => {
        localStorage.setItem(
            'pasteleria_carrito',
            JSON.stringify([
                { id: 1, cantidad: 2 },
                { id: 3, cantidad: 1 },
            ])
        );

        renderizarCarrito();

        await screen.findByText('Torta de chocolate');

        expect(
            screen.getByRole('link', { name: 'Finalizar compra' })
        ).toHaveAttribute('href', '#/pago');
        expect(leerCarrito()).toEqual([
            { id: 1, cantidad: 2 },
            { id: 3, cantidad: 1 },
        ]);
    });
});

describe('Reglas del carrito', () => {
    test('agregar nunca supera el stock disponible', () => {
        const primera = agregarAlCarrito({ id: 1, cantidad: 12 }, 20);

        expect(primera.agregados).toBe(12);
        expect(leerCarrito()).toEqual([{ id: 1, cantidad: 12 }]);

        const segunda = agregarAlCarrito({ id: 1, cantidad: 12 }, 1);

        expect(segunda.agregados).toBe(0);
        expect(leerCarrito()).toEqual([{ id: 1, cantidad: 12 }]);
    });

    test('cambiar la cantidad a cero quita el producto', () => {
        agregarAlCarrito({ id: 3, cantidad: 24 }, 2);

        expect(cambiarCantidadCarrito(3, 0, 24)).toEqual([]);
    });

    test('suma las unidades de todas las líneas', () => {
        localStorage.setItem(
            'pasteleria_carrito',
            JSON.stringify([
                { id: 1, cantidad: 2 },
                { id: 3, cantidad: 4 },
            ])
        );

        expect(totalUnidadesCarrito()).toBe(6);
    });

    test('une líneas repetidas del mismo producto', () => {
        localStorage.setItem(
            'pasteleria_carrito',
            JSON.stringify([
                { id: 1, cantidad: 2 },
                { id: 1, cantidad: 3 },
            ])
        );

        expect(leerCarrito()).toEqual([{ id: 1, cantidad: 5 }]);
    });
});

describe('Resolución de imágenes', () => {
    test('una clave heredada cae en la imagen por defecto', () => {
        expect(imagenProducto('constructor')).toBe(
            imagenProducto('torta-chocolate')
        );
    });

    test('las imágenes subidas apuntan al backend', () => {
        expect(imagenProducto('subida-' + 'a'.repeat(32) + '.png')).toContain(
            '/imagenes/productos/subida-' + 'a'.repeat(32) + '.png'
        );
    });
});
