import { useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Badge from 'react-bootstrap/Badge';
import Card from 'react-bootstrap/Card';
import { formatearFechaPago, leerRecibo } from '../js/pago';
import { formatearPrecio } from '../js/precios';

/* Confirmación del pago de prueba. Lee el recibo de sessionStorage; no
 * hay una orden real ni comunicación con una pasarela.
 */
export default function PaginaPagoConfirmacion() {
    const [recibo] = useState(() => leerRecibo());

    if (!recibo) {
        return (
            <section className="formularioAuth">
                <h1>Sin compra reciente</h1>
                <Alert variant="info">
                    No encontramos un pago simulado en esta pestaña. Vuelve a
                    productos para preparar uno nuevo.
                </Alert>
                <div className="d-flex gap-2">
                    <a className="btn btnChocolate" href="#/productos">
                        Ver productos
                    </a>
                    <a className="btn btn-outline-secondary" href="#/carrito">
                        Ver carrito
                    </a>
                </div>
            </section>
        );
    }

    return (
        <section className="mx-auto" style={{ maxWidth: '46rem' }}>
            <div className="d-flex align-items-center gap-2 mb-2">
                <h1 className="mb-0">Pago simulado confirmado</h1>
                <Badge bg="success">SIMULACIÓN</Badge>
            </div>
            <p className="lead">
                El pedido se completó en el entorno de prueba. No se realizó
                ningún cargo real.
            </p>

            <Card className="shadow-sm">
                <Card.Body>
                    <dl className="row mb-0">
                        <dt className="col-sm-5 text-muted fw-normal">
                            Número de orden
                        </dt>
                        <dd className="col-sm-7 text-sm-end">
                            {recibo.numero}
                        </dd>

                        <dt className="col-sm-5 text-muted fw-normal">
                            Estado
                        </dt>
                        <dd className="col-sm-7 text-sm-end">
                            <Badge bg="success">Pagado (simulación)</Badge>
                        </dd>

                        <dt className="col-sm-5 text-muted fw-normal">
                            Método
                        </dt>
                        <dd className="col-sm-7 text-sm-end">
                            {recibo.etiqueta}
                            {recibo.detalle ? ` · ${recibo.detalle}` : ''}
                        </dd>

                        <dt className="col-sm-5 text-muted fw-normal">
                            Fecha
                        </dt>
                        <dd className="col-sm-7 text-sm-end">
                            {formatearFechaPago(recibo.fecha)}
                        </dd>

                        <dt className="col-sm-5 text-muted fw-normal">
                            Unidades
                        </dt>
                        <dd className="col-sm-7 text-sm-end">
                            {recibo.unidades}
                        </dd>

                        <dt className="col-sm-5 border-top pt-3 fw-semibold">
                            Total
                        </dt>
                        <dd className="col-sm-7 border-top pt-3 text-sm-end mb-0">
                            <strong className="precioProducto fs-4">
                                {formatearPrecio(recibo.total)}
                            </strong>
                        </dd>
                    </dl>
                </Card.Body>
            </Card>

            <p className="text-muted small mt-3">
                Este comprobante es parte del mockup. No sirve como boleta ni
                como comprobante de pago real.
            </p>

            <div className="d-flex flex-wrap gap-2">
                <a className="btn btnChocolate" href="#/productos">
                    Seguir comprando
                </a>
                <a className="btn btn-outline-secondary" href="#/mi-cuenta">
                    Ir a mi cuenta
                </a>
            </div>
        </section>
    );
}
