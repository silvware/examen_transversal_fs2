import { useEffect, useState } from 'react';
import Navbar from 'react-bootstrap/Navbar';
import Nav from 'react-bootstrap/Nav';
import { useAuth } from '../auth/AuthContext';
import { EVENTO_CARRITO, leerCarrito, totalUnidadesCarrito } from './carrito';

// Barra de navegación exclusiva del sitio público (usuarios).
export default function BarraUsuario({ paginaActual }) {
    const { usuario, cerrarSesion } = useAuth();
    const [unidadesCarrito, setUnidadesCarrito] = useState(() =>
        totalUnidadesCarrito(leerCarrito())
    );

    useEffect(() => {
        function actualizar() {
            setUnidadesCarrito(totalUnidadesCarrito(leerCarrito()));
        }

        window.addEventListener(EVENTO_CARRITO, actualizar);
        window.addEventListener('storage', actualizar);

        return () => {
            window.removeEventListener(EVENTO_CARRITO, actualizar);
            window.removeEventListener('storage', actualizar);
        };
    }, []);

    function salir() {
        cerrarSesion();
        window.location.hash = '#/inicio';
    }

    return (
        <Navbar className="colorBarra" variant="light" expand="lg">
            <Navbar.Brand href="#/inicio">Pasteleria Mil Sabores</Navbar.Brand>
            <Navbar.Toggle aria-controls="navbar-usuario" />
            <Navbar.Collapse id="navbar-usuario">
                <Nav>
                    <Nav.Link href="#/inicio" active={paginaActual === 'inicio'}>
                        Inicio
                    </Nav.Link>
                    <Nav.Link href="#/productos" active={paginaActual === 'productos'}>
                        Productos
                    </Nav.Link>
                    <Nav.Link href="#/sobre-nosotros" active={paginaActual === 'sobre-nosotros'}>
                        Sobre Nosotros
                    </Nav.Link>
                </Nav>

                <Nav className="ms-auto">
                    {usuario && (
                        <Nav.Link href="#/carrito" active={paginaActual === 'carrito'}>
                            Carrito{unidadesCarrito > 0 ? ` (${unidadesCarrito})` : ''}
                        </Nav.Link>
                    )}
                    {usuario ? (
                        <>
                            <Nav.Link
                                href={usuario.rol === 'ADMIN' ? '#/admin' : '#/mi-cuenta'}
                                active={
                                    paginaActual === (usuario.rol === 'ADMIN' ? 'admin' : 'mi-cuenta')
                                }
                            >
                                {usuario.rol === 'ADMIN' ? 'Panel de administración' : 'Mi cuenta'}
                            </Nav.Link>
                            <Nav.Link
                                as="button"
                                type="button"
                                className="botonSalir"
                                onClick={salir}
                            >
                                Cerrar sesión
                            </Nav.Link>
                        </>
                    ) : (
                        <>
                            <Nav.Link href="#/login" active={paginaActual === 'login'}>
                                Iniciar sesión
                            </Nav.Link>
                            <Nav.Link href="#/registro" active={paginaActual === 'registro'}>
                                Registrarse
                            </Nav.Link>
                        </>
                    )}
                </Nav>
            </Navbar.Collapse>
        </Navbar>
    );
}
