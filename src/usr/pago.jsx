import { useEffect, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Row from 'react-bootstrap/Row';
import Spinner from 'react-bootstrap/Spinner';
import {
    guardarCarrito,
    leerCarrito,
    reconciliarCarrito,
} from '../js/carrito';
import {
    crearCheckout,
    guardarCheckout,
    limpiarCheckout,
} from '../js/pago';
import { obtenerProductos } from '../js/productosApi';
import ResumenPedido from './pagoResumen';

/* Selección del método de pago.
 *
 * Al entrar se vuelve a leer el catálogo, se ajusta el carrito al stock
 * y se congela el pedido en sessionStorage. Las páginas siguientes usan
 * ese resumen y no repiten la consulta.
 */
export default function PaginaPago() {
    const [checkout, setCheckout] = useState(null);
    const [cargando, setCargando] = useState(
        () => leerCarrito().length > 0
    );
    const [error, setError] = useState('');
    const [intento, setIntento] = useState(0);

    useEffect(() => {
        if (leerCarrito().length === 0) {
            setCargando(false);
            setError('');
            setCheckout(null);
            limpiarCheckout();
            return undefined;
        }

        let activo = true;

        setCargando(true);
        setError('');
        setCheckout(null);
        limpiarCheckout();

        obtenerProductos()
            .then((datos) => {
                if (!activo) {
                    return;
                }

                if (!Array.isArray(datos)) {
                    throw new Error(
                        'No se pudo cargar el catálogo de productos.'
                    );
                }

                const { items, cambio } = reconciliarCarrito(
                    leerCarrito(),
                    datos
                );

                if (cambio) {
                    guardarCarrito(items);
                }

                if (items.length === 0) {
                    setCheckout(null);
                    limpiarCheckout();
                    return;
                }

                const nuevo = crearCheckout(items, datos);

                guardarCheckout(nuevo);
                setCheckout(nuevo);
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

    function reintentar() {
        setIntento((actual) => actual + 1);
    }

    return (
        <section>
            <h1 className="mb-2">Pago</h1>
            <p className="lead">
                Elige cómo pagar. Esta compra es una simulación: no se
                realizará ningún cargo real.
            </p>

            {cargando && (
                <div className="text-center py-5">
                    <Spinner animation="border" role="status">
                        <span className="visually-hidden">Cargando</span>
                    </Spinner>
                    <p className="text-muted mt-3 mb-0">
                        Preparando el pago...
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

            {!cargando && !error && !checkout && (
                <Alert variant="info">
                    <p className="mb-2">Tu carrito está vacío.</p>
                    <a className="btn btnChocolate" href="#/productos">
                        Ver productos
                    </a>
                </Alert>
            )}

            {!cargando && !error && checkout && (
                <Row className="g-4">
                    <Col lg={7}>
                        <Card className="shadow-sm mb-3">
                            <Card.Body>
                                <Card.Title as="h2" className="h5">
                                    Webpay Plus
                                </Card.Title>
                                <p className="text-muted">
                                    Continúa a una pantalla que imita la
                                    pasarela de Webpay. El pago es simulado.
                                </p>
                                <a
                                    className="btn btnChocolate"
                                    href="#/pago/webpay"
                                >
                                    Continuar con Webpay
                                </a>
                            </Card.Body>
                        </Card>

                        <Card className="shadow-sm">
                            <Card.Body>
                                <Card.Title as="h2" className="h5">
                                    Tarjeta de crédito o débito
                                </Card.Title>
                                <p className="text-muted">
                                    Ingresa los datos en un formulario de
                                    prueba. No se guardan ni se envían.
                                </p>
                                <a
                                    className="btn btn-outline-secondary"
                                    href="#/pago/tarjeta"
                                >
                                    Pagar con tarjeta
                                </a>
                            </Card.Body>
                        </Card>
                    </Col>

                    <Col lg={5}>
                        <ResumenPedido checkout={checkout} />
                        <a
                            className="btn btn-outline-secondary w-100 mt-3"
                            href="#/carrito"
                        >
                            Volver al carrito
                        </a>
                    </Col>
                </Row>
            )}
        </section>
    );
}
