import Card from 'react-bootstrap/Card';
import { formatearPrecio } from '../js/precios';

/* Resumen compacto del pedido congelado al entrar a pagar. Se usa en la
 * selección de método, en Webpay y en el formulario de tarjeta.
 */
export default function ResumenPedido({ checkout }) {
    return (
        <Card className="shadow-sm">
            <Card.Body>
                <Card.Title as="h2" className="h5 mb-1">
                    Resumen del pedido
                </Card.Title>
                <p className="small text-muted mb-3">
                    Pedido {checkout.numero}
                </p>

                <ul className="list-unstyled mb-3">
                    {checkout.lineas.map((linea) => (
                        <li
                            key={linea.id}
                            className="d-flex justify-content-between gap-3 py-1"
                        >
                            <span>
                                {linea.nombre}{' '}
                                <span className="text-muted">
                                    × {linea.cantidad}
                                </span>
                            </span>
                            <span>{formatearPrecio(linea.subtotal)}</span>
                        </li>
                    ))}
                </ul>

                <div className="d-flex justify-content-between align-items-center border-top pt-2">
                    <span className="text-muted small">
                        {checkout.unidades === 1
                            ? '1 unidad'
                            : `${checkout.unidades} unidades`}
                    </span>
                    <strong className="precioProducto">
                        {formatearPrecio(checkout.total)}
                    </strong>
                </div>
            </Card.Body>
        </Card>
    );
}
