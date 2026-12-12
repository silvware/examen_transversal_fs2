import { useEffect, useMemo, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Row from 'react-bootstrap/Row';
import Spinner from 'react-bootstrap/Spinner';
import Table from 'react-bootstrap/Table';
import { imagenProducto } from '../js/imagenesProductos';
import {
    cambiarCantidadCarrito,
    eliminarDelCarrito,
    guardarCarrito,
    leerCarrito,
    reconciliarCarrito,
    resumirCarrito,
    vaciarCarrito,
} from '../js/carrito';
import { formatearPrecio } from '../js/precios';
import { obtenerProductos } from '../js/productosApi';
import { useToast } from '../js/toast';

/* Carrito de compras para el sitio público.
 *
 * El carrito se guarda en localStorage (solo ids y cantidades) para que
 * sobreviva a un recargo. Al entrar, los datos del producto (nombre,
 * precio, imagen, stock) se vuelven a leer desde la API para mostrar
 * siempre la información vigente. Si el carrito está vacío no se hace
 * ninguna solicitud.
 */
export default function PaginaCarrito() {
    const [productos, setProductos] = useState([]);
    const [items, setItems] = useState(() => leerCarrito());
    const [cargando, setCargando] = useState(() => items.length > 0);
    const [error, setError] = useState('');
    const [intento, setIntento] = useState(0);
    const { mostrar } = useToast();

    useEffect(() => {
        /* Un carrito vacío no necesita catálogo: la vista vacía se puede
         * mostrar de inmediato y se ahorra una solicitud.
         */
        if (leerCarrito().length === 0) {
            setCargando(false);
            setError('');
            return undefined;
        }

        let activo = true;

        setCargando(true);
        setError('');

        obtenerProductos()
            .then((datos) => {
                if (!activo) {
                    return;
                }

                /* Una respuesta que no sea una lista no debe borrar el
                 * carrito guardado; se trata como un error recuperable.
                 */
                if (!Array.isArray(datos)) {
                    throw new Error(
                        'No se pudo cargar el catálogo de productos.'
                    );
                }

                const { items: reconciliados, cambio } =
                    reconciliarCarrito(leerCarrito(), datos);

                setProductos(datos);

                if (cambio) {
                    guardarCarrito(reconciliados);
                }

                setItems(reconciliados);
            })
            .catch((fallo) => {
                if (activo) {
                    setError(
                        fallo.message ||
                            'No se pudo cargar el catálogo de productos.'
                    );
                }
            })
            .finally(() => {
                if (activo) {
                    setCargando(false);
                }
            });

        return () => {
            activo = false;
        };
    }, [intento]);

    const { lineas, total, unidades } = useMemo(
        () => resumirCarrito(items, productos),
        [items, productos]
    );

    function actualizarCantidad(linea, cambio) {
        const nuevaCantidad = linea.cantidad + cambio;

        if (nuevaCantidad <= 0) {
            setItems(eliminarDelCarrito(linea.id));
            mostrar(`"${linea.nombre}" se quitó del carrito.`);
            return;
        }

        if (nuevaCantidad > linea.stock) {
            return;
        }

        setItems(cambiarCantidadCarrito(linea.id, nuevaCantidad, linea.stock));
    }

    function quitar(linea) {
        setItems(eliminarDelCarrito(linea.id));
        mostrar(`"${linea.nombre}" se quitó del carrito.`);
    }

    function vaciar() {
        setItems(vaciarCarrito());
        mostrar('El carrito quedó vacío.');
    }

    function reintentar() {
        setIntento((actual) => actual + 1);
    }

    return (
        <section>
            <Row className="align-items-end g-3 mb-4">
                <Col md={8}>
                    <h1 className="mb-2">Carrito</h1>
                    <p className="lead mb-0">
                        Revisa tus productos, ajusta la cantidad o quita lo que
                        no necesites.
                    </p>
                </Col>
                <Col md={4} className="text-md-end">
                    <span className="text-muted">
                        {unidades === 1 ? '1 unidad' : `${unidades} unidades`}
                    </span>
                </Col>
            </Row>

            {cargando && (
                <div className="text-center py-5">
                    <Spinner animation="border" role="status">
                        <span className="visually-hidden">Cargando</span>
                    </Spinner>
                    <p className="text-muted mt-3 mb-0">
                        Cargando carrito...
                    </p>
                </div>
            )}

            {!cargando && error && (
                <Alert variant="danger">
                    <p className="mb-2">{error}</p>
                    <Button
                        variant="outline-danger"
                        size="sm"
                        onClick={reintentar}
                    >
                        Reintentar
                    </Button>
                </Alert>
            )}

            {!cargando && !error && lineas.length === 0 && (
                <Alert variant="info">
                    <p className="mb-2">Tu carrito está vacío.</p>
                    <a className="btn btnChocolate" href="#/productos">
                        Ver productos
                    </a>
                </Alert>
            )}

            {!cargando && !error && lineas.length > 0 && (
                <Row className="g-4">
                    <Col lg={8}>
                        <div className="table-responsive">
                            <Table hover className="align-middle mb-0">
                                <thead>
                                    <tr>
                                        <th>Producto</th>
                                        <th>Precio</th>
                                        <th>Cantidad</th>
                                        <th>Subtotal</th>
                                        <th>Acción</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {lineas.map((linea) => (
                                        <tr key={linea.id}>
                                            <td>
                                                <div className="d-flex align-items-center gap-3">
                                                    <img
                                                        src={imagenProducto(
                                                            linea.imagen
                                                        )}
                                                        alt={linea.nombre}
                                                        className="miniaturaProducto"
                                                        width={56}
                                                        height={56}
                                                        loading="lazy"
                                                        decoding="async"
                                                    />
                                                    <div>
                                                        <p className="mb-0 fw-semibold">
                                                            {linea.nombre}
                                                        </p>
                                                        <small className="text-muted">
                                                            {linea.stock === 1
                                                                ? '1 disponible'
                                                                : `${linea.stock} disponibles`}
                                                        </small>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                {formatearPrecio(linea.precio)}
                                            </td>
                                            <td>
                                                <div className="d-flex align-items-center gap-2">
                                                    <Button
                                                        size="sm"
                                                        variant="outline-secondary"
                                                        aria-label={`Quitar una unidad de ${linea.nombre}`}
                                                        onClick={() =>
                                                            actualizarCantidad(
                                                                linea,
                                                                -1
                                                            )
                                                        }
                                                    >
                                                        −
                                                    </Button>
                                                    <span
                                                        className="cantidadProducto"
                                                        aria-label={`Cantidad de ${linea.nombre}`}
                                                    >
                                                        {linea.cantidad}
                                                    </span>
                                                    <Button
                                                        size="sm"
                                                        variant="outline-secondary"
                                                        aria-label={`Agregar una unidad de ${linea.nombre}`}
                                                        disabled={
                                                            linea.cantidad >=
                                                            linea.stock
                                                        }
                                                        onClick={() =>
                                                            actualizarCantidad(
                                                                linea,
                                                                1
                                                            )
                                                        }
                                                    >
                                                        +
                                                    </Button>
                                                </div>
                                            </td>
                                            <td>
                                                <strong>
                                                    {formatearPrecio(
                                                        linea.subtotal
                                                    )}
                                                </strong>
                                            </td>
                                            <td>
                                                <Button
                                                    size="sm"
                                                    variant="outline-danger"
                                                    aria-label={`Quitar ${linea.nombre} del carrito`}
                                                    onClick={() =>
                                                        quitar(linea)
                                                    }
                                                >
                                                    Quitar
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        </div>
                    </Col>

                    <Col lg={4}>
                        <Card className="shadow-sm">
                            <Card.Body>
                                <Card.Title as="h2" className="h5 mb-3">
                                    Resumen
                                </Card.Title>

                                <div className="d-flex justify-content-between mb-2">
                                    <span>Productos</span>
                                    <span>
                                        {unidades === 1
                                            ? '1 unidad'
                                            : `${unidades} unidades`}
                                    </span>
                                </div>

                                <div className="d-flex justify-content-between mb-3">
                                    <span className="fw-semibold">Total</span>
                                    <strong className="precioProducto fs-4">
                                        {formatearPrecio(total)}
                                    </strong>
                                </div>

                                <p className="text-muted small">
                                    Los precios están expresados en pesos
                                    chilenos. Finalizar compra es una
                                    simulación: no se guarda ningún pedido.
                                </p>

                                <div className="d-grid gap-2">
                                    <a
                                        className="btn btnChocolate"
                                        href="#/pago"
                                    >
                                        Finalizar compra
                                    </a>
                                    <Button
                                        variant="outline-danger"
                                        onClick={vaciar}
                                    >
                                        Vaciar carrito
                                    </Button>
                                    <Button
                                        as="a"
                                        href="#/productos"
                                        variant="outline-secondary"
                                    >
                                        Seguir mirando
                                    </Button>
                                </div>
                            </Card.Body>
                        </Card>
                    </Col>
                </Row>
            )}
        </section>
    );
}
