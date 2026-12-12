import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { AuthContexto } from './auth/AuthContext';
import { ToastProvider } from './js/toast';
import { formatearPrecio } from './js/precios';

const ADMIN = {
    id: 1,
    nombre: 'Ana Admin',
    email: 'admin@prueba.cl',
    rol: 'ADMIN',
    emailVerificado: true,
    fechaCreacion: '2026-12-11T12:00:00Z',
};

const USUARIO = {
    id: 2,
    nombre: 'Cliente de Prueba',
    email: 'cliente@prueba.cl',
    rol: 'USER',
    emailVerificado: true,
    fechaCreacion: '2026-12-11T12:00:00Z',
};

/* Contexto falso: permite probar las rutas sin llamar al backend. */
function contextoFalso(usuario = null, extra = {}) {
    return {
        usuario,
        cargando: false,
        googleHabilitado: false,
        iniciarSesion: jest.fn(),
        registrar: jest.fn(),
        cerrarSesion: jest.fn(),
        ...extra,
    };
}

function renderizar(usuario = null, extra = {}) {
    return render(
        <AuthContexto.Provider value={contextoFalso(usuario, extra)}>
            <ToastProvider>
                <App />
            </ToastProvider>
        </AuthContexto.Provider>
    );
}

/* Coloca el hash de la URL antes de renderizar la aplicación. */
function irARuta(hash) {
    window.location.hash = hash;
}

/* Catálogo mínimo para probar la página de productos sin backend. */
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

beforeEach(() => {
    window.location.hash = '';
    localStorage.clear();

    /* La página de productos consulta el catálogo al montarse. */
    global.fetch = jest.fn((url) => {
        if (String(url).endsWith('/api/productos')) {
            return Promise.resolve({
                ok: true,
                status: 200,
                text: () => Promise.resolve(JSON.stringify(CATALOGO)),
            });
        }

        return Promise.reject(
            new Error('Solicitud inesperada en la prueba: ' + url)
        );
    });
});

afterEach(() => {
    delete global.fetch;
    localStorage.clear();
});

test('la ruta por defecto muestra el blog y la barra de usuario', () => {
    const { container } = renderizar();

    expect(
        screen.getByRole('heading', {
            name: 'Bienvenido/a a la pastelería mil sabores!',
        })
    ).toBeInTheDocument();
    expect(
        screen.getByText('Nuevos sabores para esta temporada')
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Inicio' })).toHaveAttribute(
        'href',
        '#/inicio'
    );
    expect(screen.getByRole('link', { name: 'Productos' })).toHaveAttribute(
        'href',
        '#/productos'
    );
    expect(screen.getByRole('link', { name: 'Sobre Nosotros' })).toHaveAttribute(
        'href',
        '#/sobre-nosotros'
    );
    expect(container.querySelector('.layoutUsuario')).toBeInTheDocument();
    expect(container.querySelector('.navbar')).toHaveClass('colorBarra');
    expect(container.querySelector('.navbar')).not.toHaveClass('colorBarraAdmin');
});

test('el blog del inicio muestra todas las entradas y no se puede editar', () => {
    const { container } = renderizar();

    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(
        screen.getByText('Así preparamos una torta personalizada')
    ).toBeInTheDocument();
    expect(
        screen.getByText('Un agradecimiento a nuestros clientes')
    ).toBeInTheDocument();

    /* No hay campos de formulario ni contenido editable en el blog. */
    expect(
        container.querySelector('input, textarea, select, [contenteditable="true"]')
    ).toBeNull();
});

test('la barra pública invita a iniciar sesión o registrarse sin sesión', () => {
    renderizar();

    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute(
        'href',
        '#/login'
    );
    expect(screen.getByRole('link', { name: 'Registrarse' })).toHaveAttribute(
        'href',
        '#/registro'
    );
});

test('la barra pública muestra Mi cuenta y Cerrar sesión con una sesión de usuario', () => {
    renderizar(USUARIO);

    expect(screen.getByRole('link', { name: 'Mi cuenta' })).toHaveAttribute(
        'href',
        '#/mi-cuenta'
    );
    expect(
        screen.getByRole('button', { name: 'Cerrar sesión' })
    ).toBeInTheDocument();
});

test('la ruta #/login muestra el formulario de inicio de sesión', () => {
    irARuta('#/login');
    renderizar();

    expect(
        screen.getByRole('heading', { name: 'Iniciar sesión' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Correo')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'Ingresar' })).toBeInTheDocument();
});

test('el login acepta la ruta con parámetros de Google y muestra el aviso', () => {
    irARuta('#/login?google=error');
    renderizar();

    expect(
        screen.getByRole('heading', { name: 'Iniciar sesión' })
    ).toBeInTheDocument();
    expect(
        screen.getByText(
            'No se pudo completar el ingreso con Google. Intenta nuevamente.'
        )
    ).toBeInTheDocument();
});

test('el login no muestra el botón de Google sin credenciales', () => {
    irARuta('#/login');
    renderizar();

    expect(
        screen.queryByRole('link', { name: 'Continuar con Google' })
    ).not.toBeInTheDocument();
});

test('el login muestra el botón de Google cuando está configurado', () => {
    irARuta('#/login');
    renderizar(null, { googleHabilitado: true });

    expect(
        screen.getByRole('link', { name: 'Continuar con Google' })
    ).toHaveAttribute(
        'href',
        expect.stringContaining('/oauth2/authorization/google')
    );
});

test('el login ofrece reenviar el correo si la cuenta no está verificada', async () => {
    irARuta('#/login');

    const iniciarSesion = jest.fn().mockRejectedValue(
        Object.assign(
            new Error('Debes verificar tu correo antes de iniciar sesión.'),
            { codigo: 'EMAIL_NO_VERIFICADO' }
        )
    );

    renderizar(null, { iniciarSesion });

    fireEvent.change(screen.getByLabelText('Correo'), {
        target: { value: 'nuevo@prueba.cl' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
        target: { value: 'Clave1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(
        await screen.findByText(
            'Debes verificar tu correo antes de iniciar sesión.'
        )
    ).toBeInTheDocument();
    expect(
        screen.getByRole('button', {
            name: 'Reenviar correo de verificación',
        })
    ).toBeInTheDocument();
});

test('el login correcto muestra el aviso temporal de bienvenida', async () => {
    irARuta('#/login');

    const iniciarSesion = jest.fn().mockResolvedValue({ usuario: USUARIO });
    renderizar(null, { iniciarSesion });

    fireEvent.change(screen.getByLabelText('Correo'), {
        target: { value: 'cliente@prueba.cl' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
        target: { value: 'Clave1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(
        await screen.findByText(
            'Bienvenido/a, Cliente de Prueba. Sesión iniciada correctamente.'
        )
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }));

    expect(
        screen.queryByText(
            'Bienvenido/a, Cliente de Prueba. Sesión iniciada correctamente.'
        )
    ).not.toBeInTheDocument();
});

test('el registro correcto muestra el aviso temporal y la pantalla de verificación', async () => {
    irARuta('#/registro');

    const registrar = jest.fn().mockResolvedValue({
        mensaje: 'Cuenta creada. Revisa tu correo para verificarla.',
        email: 'nueva@prueba.cl',
    });
    renderizar(null, { registrar });

    fireEvent.change(screen.getByLabelText('Nombre'), {
        target: { value: 'Nueva Persona' },
    });
    fireEvent.change(screen.getByLabelText('Correo'), {
        target: { value: 'nueva@prueba.cl' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
        target: { value: 'Clave1234' },
    });
    fireEvent.change(screen.getByLabelText('Repetir contraseña'), {
        target: { value: 'Clave1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(
        await screen.findByRole('heading', { name: 'Revisa tu correo' })
    ).toBeInTheDocument();
    expect(
        screen.getByText('Cuenta creada correctamente. Revisa tu correo.')
    ).toBeInTheDocument();
    expect(screen.getByText('nueva@prueba.cl')).toBeInTheDocument();
});

test('el regreso de Google muestra el aviso una sola vez y limpia la URL', () => {
    irARuta('#/mi-cuenta?ingreso=google');
    renderizar(USUARIO);

    expect(
        screen.getByText(
            'Bienvenido/a, Cliente de Prueba. Sesión iniciada correctamente.'
        )
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/mi-cuenta');
});

test('la ruta #/verificar sin token muestra el formulario de reenvío', () => {
    irARuta('#/verificar');
    renderizar();

    expect(
        screen.getByRole('heading', { name: 'No pudimos verificar tu correo' })
    ).toBeInTheDocument();
    expect(
        screen.getByText('El enlace no incluye un token de verificación.')
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Correo')).toBeInTheDocument();
});

test('la ruta #/registro muestra el formulario de creación de cuenta', () => {
    irARuta('#/registro');
    renderizar();

    expect(
        screen.getByRole('heading', { name: 'Crear cuenta' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre')).toBeInTheDocument();
    expect(screen.getByLabelText('Repetir contraseña')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeInTheDocument();
});

test('la ruta #/mi-cuenta pide iniciar sesión si no hay sesión', () => {
    irARuta('#/mi-cuenta');
    renderizar();

    expect(
        screen.getByRole('heading', { name: 'Iniciar sesión' })
    ).toBeInTheDocument();
    expect(screen.queryByText('Cliente de Prueba')).not.toBeInTheDocument();
});

test('la ruta #/mi-cuenta muestra los datos del usuario conectado', () => {
    irARuta('#/mi-cuenta');
    renderizar(USUARIO);

    expect(
        screen.getByRole('heading', { name: 'Mi cuenta' })
    ).toBeInTheDocument();
    expect(screen.getByText('Cliente de Prueba')).toBeInTheDocument();
    expect(screen.getByText('cliente@prueba.cl')).toBeInTheDocument();
    expect(screen.getByText('Usuario')).toBeInTheDocument();
});

test('la ruta #/admin sin sesión muestra acceso restringido', () => {
    irARuta('#/admin');
    renderizar();

    expect(
        screen.getByRole('heading', { name: 'Acceso restringido' })
    ).toBeInTheDocument();
    expect(screen.queryByText('Ventas totales')).not.toBeInTheDocument();
});

test('la ruta #/admin con una cuenta normal también muestra acceso restringido', () => {
    irARuta('#/admin');
    renderizar(USUARIO);

    expect(
        screen.getByRole('heading', { name: 'Acceso restringido' })
    ).toBeInTheDocument();
    expect(screen.queryByText('24 días')).not.toBeInTheDocument();
});

test('la ruta #/admin con sesión de administrador usa su barra y su layout', () => {
    irARuta('#/admin');
    const { container } = renderizar(ADMIN);

    expect(
        screen.getByRole('heading', { name: 'Panel de Administración' })
    ).toBeInTheDocument();
    expect(screen.getByText(/Pasteleria Mil Sabores \(Admin\)/)).toBeInTheDocument();
    expect(container.querySelector('.layoutAdmin')).toBeInTheDocument();
    expect(container.querySelector('.barraLateral')).toHaveClass('colorBarraAdmin');
    expect(screen.queryByRole('link', { name: 'Productos' })).not.toBeInTheDocument();
});

test('el inicio de administración muestra el resumen de la pastelería', () => {
    irARuta('#/admin');
    renderizar(ADMIN);

    expect(
        screen.getByRole('heading', { name: 'Resumen de la pastelería' })
    ).toBeInTheDocument();
    expect(screen.getByText('Ventas totales')).toBeInTheDocument();
    expect(screen.getByText('$1.250.000')).toBeInTheDocument();
    expect(screen.getByText('Días trabajados')).toBeInTheDocument();
    expect(screen.getByText('24 días')).toBeInTheDocument();
    expect(screen.getByText('Puesto de trabajo')).toBeInTheDocument();
    expect(screen.getByText('Administrador')).toBeInTheDocument();
});

test('los enlaces de la barra de administración apuntan a sus rutas', () => {
    irARuta('#/admin');
    renderizar(ADMIN);

    expect(
        screen.getByRole('link', { name: 'Revision de Productos' })
    ).toHaveAttribute('href', '#/admin/productos');
    expect(
        screen.getByRole('link', { name: 'Dashboard de Administrador' })
    ).toHaveAttribute('href', '#/admin/dashboard');
});

test('la ruta #/productos muestra el catálogo con precios', async () => {
    irARuta('#/productos');
    renderizar();

    expect(
        screen.getByRole('heading', { name: 'Productos' })
    ).toBeInTheDocument();
    expect(await screen.findByText('Torta de chocolate')).toBeInTheDocument();
    expect(screen.getByText(formatearPrecio(15990))).toBeInTheDocument();
    expect(screen.getByText('12 disponibles')).toBeInTheDocument();
});

test('la barra pública enlaza al carrito con una sesión iniciada', () => {
    renderizar(USUARIO);

    expect(screen.getByRole('link', { name: 'Carrito' })).toHaveAttribute(
        'href',
        '#/carrito'
    );
});

test('la barra pública no muestra el carrito sin sesión', () => {
    renderizar();

    expect(
        screen.queryByRole('link', { name: /Carrito/ })
    ).not.toBeInTheDocument();
});

test('la barra de administración no muestra el carrito', () => {
    irARuta('#/admin');
    renderizar(ADMIN);

    expect(
        screen.queryByRole('link', { name: /Carrito/ })
    ).not.toBeInTheDocument();
});

test('la ruta #/carrito muestra los productos y cuenta las unidades', async () => {
    localStorage.setItem(
        'pasteleria_carrito',
        JSON.stringify([{ id: 1, cantidad: 3 }])
    );

    irARuta('#/carrito');
    renderizar(USUARIO);

    expect(
        await screen.findByRole('heading', { name: 'Carrito' })
    ).toBeInTheDocument();
    expect(await screen.findByText('Torta de chocolate')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Carrito (3)' })).toHaveAttribute(
        'href',
        '#/carrito'
    );
});

test('la ruta #/carrito sin sesión pide iniciar sesión', () => {
    irARuta('#/carrito');
    renderizar();

    expect(
        screen.getByRole('heading', { name: 'Iniciar sesión' })
    ).toBeInTheDocument();
    expect(
        screen.queryByRole('heading', { name: 'Carrito' })
    ).not.toBeInTheDocument();
});

test('la ruta #/pago sin sesión pide iniciar sesión', () => {
    irARuta('#/pago');
    renderizar();

    expect(
        screen.getByRole('heading', { name: 'Iniciar sesión' })
    ).toBeInTheDocument();
    expect(
        screen.queryByRole('heading', { name: 'Pago' })
    ).not.toBeInTheDocument();
});

test('la ruta #/sobre-nosotros muestra la página Sobre Nosotros', () => {
    irARuta('#/sobre-nosotros');
    renderizar();

    expect(
        screen.getByRole('heading', { name: 'Sobre Nosotros' })
    ).toBeInTheDocument();
});

test('una ruta desconocida vuelve a la página de inicio', () => {
    irARuta('#/ruta-que-no-existe');
    renderizar();

    expect(
        screen.getByRole('heading', {
            name: 'Bienvenido/a a la pastelería mil sabores!',
        })
    ).toBeInTheDocument();
});

test('una ruta heredada como #/constructor no rompe la aplicación', () => {
    irARuta('#/constructor');
    renderizar();

    expect(
        screen.getByRole('heading', {
            name: 'Bienvenido/a a la pastelería mil sabores!',
        })
    ).toBeInTheDocument();
});

test('cambiar el hash actualiza el contenido sin recargar la página', async () => {
    renderizar();

    expect(
        screen.getByRole('heading', {
            name: 'Bienvenido/a a la pastelería mil sabores!',
        })
    ).toBeInTheDocument();

    await act(async () => {
        irARuta('#/productos');
        window.dispatchEvent(new HashChangeEvent('hashchange'));
    });

    await waitFor(() => {
        expect(
            screen.getByRole('heading', { name: 'Productos' })
        ).toBeInTheDocument();
    });

    /* Espera a que el catálogo termine de cargar para no dejar una
     * actualización de estado pendiente al terminar la prueba.
     */
    expect(await screen.findByText('Torta de chocolate')).toBeInTheDocument();
});
