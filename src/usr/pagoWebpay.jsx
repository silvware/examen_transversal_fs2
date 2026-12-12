import { useEffect, useRef, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Badge from 'react-bootstrap/Badge';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import { leerCarrito, vaciarCarrito } from '../js/carrito';
import {
    METODOS_PAGO,
    checkoutVigente,
    crearRecibo,
    guardarRecibo,
    leerCheckout,
    limpiarCheckout,
    registrarCompra,
} from '../js/pago';
import { formatearPrecio } from '../js/precios';

/* Pantalla que imita la redirección a Webpay. No hay comunicación con
 * Transbank: el pago se completa localmente después de una pausa.
 */
export default function PaginaPagoWebpay() {
    const [checkout] = useState(() => leerCheckout());
    const [procesando, setProcesando] = useState(false);
    const [error, setError] = useState('');
    const montado = useRef(true);

    useEffect(() => {
        montado.current = true;

        return () => {
            montado.current = false;
        };
    }, []);

    const vigente = checkoutVigente(checkout, leerCarrito());

    async function pagar() {
        if (procesando || !checkout || !vigente) {
            return;
        }

        setProcesando(true);
        setError('');

        try {
            await registrarCompra(checkout);
        } catch (fallo) {
            if (!montado.current) {
                return;
            }

            /* Un reintento de la misma orden puede recibir este código
             * porque la primera solicitud ya descontó el stock. En ese
             * caso el pago se considera completado.
             */
            if (fallo.codigo !== 'COMPRA_DUPLICADA') {
                setError(
                    fallo.message || 'No se pudo completar la compra.'
                );
                setProcesando(false);
                return;
            }
        }

        if (!montado.current) {
            return;
        }

        guardarRecibo(crearRecibo(checkout, METODOS_PAGO.WEBPAY));
        vaciarCarrito();
        limpiarCheckout();
        window.location.hash = '#/pago/confirmacion';
    }

    if (!checkout || !vigente) {
        return (
            <section className="formularioAuth">
                <h1>Pago no disponible</h1>
                <Alert variant="warning">
                    No hay una compra en curso o el carrito cambió. Vuelve a
                    finalizar la compra para continuar.
                </Alert>
                <div className="d-flex gap-2">
                    <a className="btn btnChocolate" href="#/pago">
                        Volver a pagar
                    </a>
                    <a className="btn btn-outline-secondary" href="#/carrito">
                        Ver carrito
                    </a>
                </div>
            </section>
        );
    }

    return (
        <section>
            <Card className="shadow-sm mx-auto pagoWebpay">
                <div className="bg-dark text-white p-4 d-flex justify-content-between align-items-start gap-3">
                    <div>
                        <h1 className="h4 mb-1">Webpay Plus</h1>
                        <p className="mb-0 small">
                            Ambiente de prueba · Pastelería Mil Sabores
                        </p>
                    </div>
                    <Badge bg="warning" text="dark">
                        SIMULACIÓN
                    </Badge>
                </div>

                <Card.Body className="p-4">
                    <p className="text-muted small mb-4">
                        Esta pantalla imita la pasarela de Webpay. No se
                        contacta a Transbank y no se realizará ningún cargo.
                    </p>

                    <dl className="row mb-4">
                        <dt className="col-5 text-muted fw-normal">
                            Orden
                        </dt>
                        <dd className="col-7 text-end mb-2">
                            {checkout.numero}
                        </dd>
                        <dt className="col-5 text-muted fw-normal">
                            Unidades
                        </dt>
                        <dd className="col-7 text-end mb-2">
                            {checkout.unidades}
                        </dd>
                        <dt className="col-5 text-muted fw-normal">
                            Monto
                        </dt>
                        <dd className="col-7 text-end mb-0 fw-semibold">
                            {formatearPrecio(checkout.total)}
                        </dd>
                    </dl>

                    <p className="precioProducto fs-3 mb-4">
                        {formatearPrecio(checkout.total)}
                    </p>

                    {error && (
                        <Alert variant="danger">
                            <p className="mb-2">{error}</p>
                            <a
                                className="btn btn-sm btn-outline-danger"
                                href="#/carrito"
                            >
                                Revisar carrito
                            </a>
                        </Alert>
                    )}

                    <div className="d-grid gap-2">
                        <Button
                            variant="primary"
                            size="lg"
                            onClick={pagar}
                            disabled={procesando}
                        >
                            {procesando ? 'Procesando pago...' : 'Pagar'}
                        </Button>

                        {procesando ? (
                            <Button variant="outline-secondary" disabled>
                                Cancelar
                            </Button>
                        ) : (
                            <a
                                className="btn btn-outline-secondary"
                                href="#/pago"
                            >
                                Cancelar
                            </a>
                        )}
                    </div>
                </Card.Body>
            </Card>
        </section>
    );
}
