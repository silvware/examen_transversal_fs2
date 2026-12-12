import { useEffect, useRef, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Row from 'react-bootstrap/Row';
import { leerCarrito, vaciarCarrito } from '../js/carrito';
import { formatearPrecio } from '../js/precios';
import {
    METODOS_PAGO,
    checkoutVigente,
    crearRecibo,
    formatearNumeroTarjeta,
    formatearVencimiento,
    guardarRecibo,
    leerCheckout,
    limpiarCheckout,
    registrarCompra,
    validarTarjeta,
} from '../js/pago';
import ResumenPedido from './pagoResumen';

const FORMULARIO_VACIO = {
    numero: '',
    titular: '',
    vencimiento: '',
    cvv: '',
};

/* Formulario de tarjeta de prueba.
 *
 * Los datos viven solo en el estado del componente: no se guardan en
 * storage, no se envían a ningún servidor y desaparecen al salir. Del
 * número solo se conservan los últimos cuatro dígitos en el recibo.
 */
export default function PaginaPagoTarjeta() {
    const [checkout] = useState(() => leerCheckout());
    const [datos, setDatos] = useState(FORMULARIO_VACIO);
    const [errores, setErrores] = useState({});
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

    function cambiar(campo, valor) {
        setDatos((actual) => ({ ...actual, [campo]: valor }));

        if (errores[campo]) {
            setErrores((actual) => ({ ...actual, [campo]: undefined }));
        }
    }

    async function enviar(evento) {
        evento.preventDefault();

        if (procesando) {
            return;
        }

        const resultado = validarTarjeta(datos);

        setErrores(resultado.errores);

        if (!resultado.valido) {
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

        guardarRecibo(
            crearRecibo(
                checkout,
                METODOS_PAGO.TARJETA,
                `Tarjeta terminada en ${resultado.ultimosCuatro}`
            )
        );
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
            <h1 className="mb-2">Pago con tarjeta</h1>
            <p className="lead">
                Este formulario es una simulación. No uses datos de una
                tarjeta real.
            </p>

            <Row className="g-4">
                <Col lg={7}>
                    <Card className="shadow-sm">
                        <Card.Body>
                            <Form onSubmit={enviar} noValidate>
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

                                <Form.Group
                                    className="mb-3"
                                    controlId="tarjeta-numero"
                                >
                                    <Form.Label>
                                        Número de tarjeta
                                    </Form.Label>
                                    <Form.Control
                                        inputMode="numeric"
                                        autoComplete="off"
                                        placeholder="1234 5678 9012 3456"
                                        maxLength={23}
                                        value={datos.numero}
                                        onChange={(evento) =>
                                            cambiar(
                                                'numero',
                                                formatearNumeroTarjeta(
                                                    evento.target.value
                                                )
                                            )
                                        }
                                        isInvalid={Boolean(errores.numero)}
                                    />
                                    <Form.Control.Feedback type="invalid">
                                        {errores.numero}
                                    </Form.Control.Feedback>
                                </Form.Group>

                                <Form.Group
                                    className="mb-3"
                                    controlId="tarjeta-titular"
                                >
                                    <Form.Label>Titular</Form.Label>
                                    <Form.Control
                                        autoComplete="off"
                                        maxLength={60}
                                        placeholder="Nombre como aparece en la tarjeta"
                                        value={datos.titular}
                                        onChange={(evento) =>
                                            cambiar(
                                                'titular',
                                                evento.target.value
                                            )
                                        }
                                        isInvalid={Boolean(errores.titular)}
                                    />
                                    <Form.Control.Feedback type="invalid">
                                        {errores.titular}
                                    </Form.Control.Feedback>
                                </Form.Group>

                                <Row>
                                    <Col sm={6}>
                                        <Form.Group
                                            className="mb-3"
                                            controlId="tarjeta-vencimiento"
                                        >
                                            <Form.Label>
                                                Vencimiento
                                            </Form.Label>
                                            <Form.Control
                                                inputMode="numeric"
                                                autoComplete="off"
                                                placeholder="MM/AA"
                                                maxLength={5}
                                                value={datos.vencimiento}
                                                onChange={(evento) =>
                                                    cambiar(
                                                        'vencimiento',
                                                        formatearVencimiento(
                                                            evento.target.value
                                                        )
                                                    )
                                                }
                                                isInvalid={Boolean(
                                                    errores.vencimiento
                                                )}
                                            />
                                            <Form.Control.Feedback type="invalid">
                                                {errores.vencimiento}
                                            </Form.Control.Feedback>
                                        </Form.Group>
                                    </Col>

                                    <Col sm={6}>
                                        <Form.Group
                                            className="mb-3"
                                            controlId="tarjeta-cvv"
                                        >
                                            <Form.Label>CVV</Form.Label>
                                            <Form.Control
                                                type="password"
                                                inputMode="numeric"
                                                autoComplete="off"
                                                placeholder="123"
                                                maxLength={4}
                                                value={datos.cvv}
                                                onChange={(evento) =>
                                                    cambiar(
                                                        'cvv',
                                                        evento.target.value.replace(
                                                            /\D/g,
                                                            ''
                                                        )
                                                    )
                                                }
                                                isInvalid={Boolean(
                                                    errores.cvv
                                                )}
                                            />
                                            <Form.Control.Feedback type="invalid">
                                                {errores.cvv}
                                            </Form.Control.Feedback>
                                        </Form.Group>
                                    </Col>
                                </Row>

                                <p className="text-muted small">
                                    Tarjeta de prueba: 4111 1111 1111 1111 ·
                                    Vencimiento 12/30 · CVV 123.
                                </p>

                                <div className="d-grid gap-2">
                                    <Button
                                        type="submit"
                                        className="btnChocolate"
                                        disabled={procesando}
                                    >
                                        {procesando
                                            ? 'Procesando pago...'
                                            : `Pagar ${formatearPrecio(
                                                  checkout.total
                                              )}`}
                                    </Button>

                                    {procesando ? (
                                        <Button
                                            variant="outline-secondary"
                                            disabled
                                        >
                                            Volver a los métodos de pago
                                        </Button>
                                    ) : (
                                        <a
                                            className="btn btn-outline-secondary"
                                            href="#/pago"
                                        >
                                            Volver a los métodos de pago
                                        </a>
                                    )}
                                </div>
                            </Form>
                        </Card.Body>
                    </Card>
                </Col>

                <Col lg={5}>
                    <ResumenPedido checkout={checkout} />
                </Col>
            </Row>
        </section>
    );
}
