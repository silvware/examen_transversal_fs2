import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Badge from 'react-bootstrap/Badge';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Row from 'react-bootstrap/Row';
import Spinner from 'react-bootstrap/Spinner';
import { useAuth } from '../auth/AuthContext';
import { agregarAlCarrito } from '../js/carrito';
import { imagenProducto } from '../js/imagenesProductos';
import { formatearPrecio } from '../js/precios';
import { obtenerProductos } from '../js/productosApi';
import { useToast } from '../js/toast';

/* Una tarjeta guarda su propia cantidad. Así, pulsar "+" en una tarjeta
 * no vuelve a renderizar el resto del catálogo. memo() conserva ese
 * beneficio cuando la página cambia por la búsqueda o por otra tarjeta.
 */
const TarjetaProducto = memo(function TarjetaProducto({
    producto,
    onAgregar,
}) {
    const [cantidad, setCantidad] = useState(0);
    const agotado = producto.cantidad === 0;

    function cambiarCantidad(cambio) {
        setCantidad((actual) =>
            Math.min(Math.max(actual + cambio, 0), producto.cantidad)
        );
    }

    function agregar() {
        if (onAgregar(producto, cantidad)) {
            setCantidad(0);
        }
    }

    return (
        <Card className="h-100 shadow-sm tarjetaProducto">
            <Card.Img
                variant="top"
                src={imagenProducto(producto.imagen)}
                alt={producto.nombre}
                className="imagenProducto"
                width={400}
                height={220}
                loading="lazy"
                decoding="async"
            />
            <Card.Body className="d-flex flex-column">
                <Card.Title>{producto.nombre}</Card.Title>
                <Card.Text className="text-muted flex-grow-1">
                    {producto.descripcion}
                </Card.Text>

                <div className="d-flex justify-content-between align-items-center mb-3">
                    <span className="precioProducto">
                        {formatearPrecio(producto.precio)}
                    </span>
                    {agotado ? (
                        <Badge bg="secondary">Agotado</Badge>
                    ) : (
                        <Badge bg="success">
                            {producto.cantidad === 1
                                ? '1 disponible'
                                : `${producto.cantidad} disponibles`}
                        </Badge>
                    )}
                </div>

                <div className="d-flex align-items-center gap-2">
                    <Button
                        size="sm"
                        variant="outline-secondary"
                        aria-label={`Quitar una unidad de ${producto.nombre}`}
                        disabled={cantidad === 0}
                        onClick={() => cambiarCantidad(-1)}
                    >
                        −
                    </Button>
                    <span className="cantidadProducto" aria-live="polite">
                        {cantidad}
                    </span>
                    <Button
                        size="sm"
                        variant="outline-secondary"
                        aria-label={`Agregar una unidad de ${producto.nombre}`}
                        disabled={agotado || cantidad >= producto.cantidad}
                        onClick={() => cambiarCantidad(1)}
                    >
                        +
                    </Button>
                    <span className="ms-auto small text-muted">
                        {cantidad > 0 ? 'Total' : 'Cantidad'}
                    </span>
                </div>

                <p className="mb-0 mt-2">
                    {cantidad > 0 ? (
                        <strong>
                            {formatearPrecio(
                                Number(producto.precio) * cantidad
                            )}
                        </strong>
                    ) : (
                        <span className="text-muted small">
                            Elige una cantidad para agregarla al carrito.
                        </span>
                    )}
                </p>

                <Button
                    className="mt-3 btnChocolate"
                    disabled={agotado || cantidad === 0}
                    onClick={agregar}
                >
                    Agregar al carrito
                </Button>
            </Card.Body>
        </Card>
    );
});

/* Página pública del catálogo.
 *
 * Los productos llegan del backend y cada tarjeta permite elegir una
 * cantidad y agregarla al carrito. El carrito se guarda en localStorage
 * y solo está disponible con una sesión iniciada.
 */
export default function PaginaProductos() {
    const [productos, setProductos] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [busqueda, setBusqueda] = useState('');
    const [intento, setIntento] = useState(0);
    const { mostrar } = useToast();
    const { usuario } = useAuth();

    useEffect(() => {
        let activo = true;

        setCargando(true);
        setError('');

        obtenerProductos()
            .then((datos) => {
                if (activo) {
                    setProductos(Array.isArray(datos) ? datos : []);
                }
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

        /* Evita actualizar el estado si la persona cambia de página
         * mientras la solicitud sigue en curso.
         */
        return () => {
            activo = false;
        };
    }, [intento]);

    const visibles = useMemo(() => {
        const texto = busqueda.trim().toLowerCase();

        if (!texto) {
            return productos;
        }

        return productos.filter(
            (producto) =>
                producto.nombre.toLowerCase().includes(texto) ||
                producto.descripcion.toLowerCase().includes(texto)
        );
    }, [productos, busqueda]);

    const agregar = useCallback(
        (producto, cantidad) => {
            if (!usuario) {
                mostrar('Inicia sesión para agregar productos al carrito.');
                return false;
            }

            if (cantidad <= 0) {
                mostrar('Elige una cantidad antes de agregar al carrito.');
                return false;
            }

            const { agregados } = agregarAlCarrito(producto, cantidad);

            if (agregados <= 0) {
                mostrar(
                    `No hay más stock disponible de "${producto.nombre}".`
                );
                return false;
            }

            mostrar(
                `${
                    agregados === 1
                        ? 'Se agregó 1 unidad'
                        : `Se agregaron ${agregados} unidades`
                } de "${producto.nombre}" al carrito.`
            );

            return true;
        },
        [mostrar, usuario]
    );

    function reintentar() {
        setIntento((actual) => actual + 1);
    }

    return (
        <section>
            <Row className="align-items-end g-3 mb-4">
                <Col md={7}>
                    <h1 className="mb-2">Productos</h1>
                    <p className="lead mb-0">
                        Elige tus favoritos y revisa el precio según la
                        cantidad que necesites.
                    </p>
                </Col>
                <Col md={5}>
                    <Form.Label htmlFor="buscar-producto">Buscar</Form.Label>
                    <Form.Control
                        id="buscar-producto"
                        type="search"
                        placeholder="Nombre o descripción"
                        value={busqueda}
                        onChange={(evento) =>
                            setBusqueda(evento.target.value)
                        }
                    />
                </Col>
            </Row>

            {cargando && (
                <div className="text-center py-5">
                    <Spinner animation="border" role="status">
                        <span className="visually-hidden">Cargando</span>
                    </Spinner>
                    <p className="text-muted mt-3 mb-0">
                        Cargando productos...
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

            {!cargando && !error && productos.length === 0 && (
                <Alert variant="info">
                    Todavía no hay productos disponibles.
                </Alert>
            )}

            {!cargando &&
                !error &&
                productos.length > 0 &&
                visibles.length === 0 && (
                    <Alert variant="info">
                        No encontramos productos que coincidan con “
                        {busqueda.trim()}”.
                    </Alert>
                )}

            {!cargando && !error && visibles.length > 0 && (
                <>
                    <Row xs={1} md={2} lg={3} className="g-4">
                        {visibles.map((producto) => (
                            <Col key={producto.id}>
                                <TarjetaProducto
                                    producto={producto}
                                    onAgregar={agregar}
                                />
                            </Col>
                        ))}
                    </Row>

                    <p className="text-muted mt-4 mb-0">
                        Los precios están expresados en pesos chilenos.
                    </p>
                </>
            )}
        </section>
    );
}
