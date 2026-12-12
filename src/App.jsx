import { useEffect, useState } from 'react';
import BarraUsuario from './js/barraUsuario';
import BarraAdmin from './js/barraAdmin';
import PaginaInicio from './usr/inicio';
import PaginaProductos from './usr/productos';
import PaginaCarrito from './usr/carrito';
import PaginaPago from './usr/pago';
import PaginaPagoWebpay from './usr/pagoWebpay';
import PaginaPagoTarjeta from './usr/pagoTarjeta';
import PaginaPagoConfirmacion from './usr/pagoConfirmacion';
import SobreNosotros from './usr/sobreNosotros';
import PaginaLogin from './usr/login';
import PaginaRegistro from './usr/registro';
import PaginaVerificar from './usr/verificar';
import MiCuenta from './usr/miCuenta';
import InicioAdmin from './usr/admin/inicioAdmin';
import AdminProductos from './usr/admin/adminProductos';
import DashboardAdmin from './usr/admin/dashboardAdmin';
import { useAuth } from './auth/AuthContext';
import { parametroHash, quitarParametroHash } from './auth/hash';
import { useToast } from './js/toast';
import './css/style.css';

/* Tabla de rutas.
 * Clave: la ruta que se escribe en el hash, por ejemplo #/productos.
 * Pagina: el componente que se muestra.
 * requiereAdmin: solo se muestra a una cuenta con rol ADMIN.
 * requiereSesion: solo se muestra a una cuenta conectada.
 */
const PAGINAS = {
    inicio: { Pagina: PaginaInicio },
    productos: { Pagina: PaginaProductos },
    carrito: { Pagina: PaginaCarrito, requiereSesion: true },
    pago: { Pagina: PaginaPago, requiereSesion: true },
    'pago/webpay': { Pagina: PaginaPagoWebpay, requiereSesion: true },
    'pago/tarjeta': { Pagina: PaginaPagoTarjeta, requiereSesion: true },
    'pago/confirmacion': {
        Pagina: PaginaPagoConfirmacion,
        requiereSesion: true,
    },
    'sobre-nosotros': { Pagina: SobreNosotros },
    login: { Pagina: PaginaLogin },
    registro: { Pagina: PaginaRegistro },
    verificar: { Pagina: PaginaVerificar },
    'mi-cuenta': { Pagina: MiCuenta, requiereSesion: true },
    admin: { Pagina: InicioAdmin, requiereAdmin: true },
    'admin/productos': { Pagina: AdminProductos, requiereAdmin: true },
    'admin/dashboard': { Pagina: DashboardAdmin, requiereAdmin: true },
};

const PAGINA_POR_DEFECTO = 'inicio';

/* Convierte "#/productos" en "productos".
 * Ignora la consulta, por ejemplo "#/login?google=error".
 * Si la ruta no existe, devuelve la página de inicio.
 *
 * Se comprueba con hasOwnProperty para que una ruta como "#/constructor"
 * no tome prestada una propiedad heredada del objeto y rompa el render.
 */
function paginaDesdeHash() {
    const ruta = window.location.hash.replace(/^#\/?/, '').split('?')[0];

    return Object.prototype.hasOwnProperty.call(PAGINAS, ruta)
        ? ruta
        : PAGINA_POR_DEFECTO;
}

/* Hook propio: devuelve la página actual y se actualiza
 * cuando cambia el hash de la URL.
 */
function usePaginaActual() {
    const [pagina, setPagina] = useState(paginaDesdeHash);

    useEffect(() => {
        const actualizar = () => setPagina(paginaDesdeHash());
        window.addEventListener('hashchange', actualizar);
        return () => window.removeEventListener('hashchange', actualizar);
    }, []);

    return pagina;
}

/* Se muestra cuando alguien intenta entrar a una ruta de administrador
 * sin tener una sesión de administrador.
 */
function AvisoAcceso({ conectado }) {
    return (
        <section className="text-center py-5">
            <h1>Acceso restringido</h1>
            <p className="text-muted">
                {conectado
                    ? 'Esta sección es solo para administradores.'
                    : 'Debes iniciar sesión como administrador para entrar aquí.'}
            </p>
            <div className="d-flex gap-2 justify-content-center">
                <a className="btn btnChocolate" href="#/login">
                    Iniciar sesión
                </a>
                <a className="btn btn-outline-secondary" href="#/inicio">
                    Volver al inicio
                </a>
            </div>
        </section>
    );
}

export default function App() {
    const pagina = usePaginaActual();
    const { usuario, cargando } = useAuth();
    const { mostrar } = useToast();

    /* Google vuelve al frontend con #/mi-cuenta?ingreso=google o
     * #/admin?ingreso=google. El aviso se muestra una sola vez y el
     * parámetro se quita de la URL para que un recargue no lo repita.
     */
    useEffect(() => {
        if (cargando || !usuario || parametroHash('ingreso') !== 'google') {
            return;
        }

        mostrar(
            `Bienvenido/a, ${usuario.nombre}. Sesión iniciada correctamente.`
        );
        quitarParametroHash('ingreso');
    }, [cargando, usuario, mostrar]);

    const config = PAGINAS[pagina];
    const Pagina = config.Pagina;
    const esAdmin = usuario?.rol === 'ADMIN';
    const esRutaAdmin = Boolean(config.requiereAdmin);

    /* La barra y el fondo de administrador solo aparecen con una sesión
     * de administrador válida. Para cualquier otro caso se usa la pública.
     */
    const usarLayoutAdmin = esRutaAdmin && esAdmin;
    const Barra = usarLayoutAdmin ? BarraAdmin : BarraUsuario;

    let contenido;

    if (cargando) {
        contenido = <p>Cargando sesión...</p>;
    } else if (esRutaAdmin && !esAdmin) {
        contenido = <AvisoAcceso conectado={Boolean(usuario)} />;
    } else if (config.requiereSesion && !usuario) {
        contenido = <PaginaLogin />;
    } else {
        contenido = <Pagina />;
    }

    return (
        <div className={usarLayoutAdmin ? 'layoutAdmin' : 'layoutUsuario'}>
            <Barra paginaActual={pagina} />
            <main className={usarLayoutAdmin ? 'contenidoAdmin' : 'container py-4'}>
                {contenido}
            </main>
        </div>
    );
}
