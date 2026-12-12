import { useEffect, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Badge from 'react-bootstrap/Badge';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Row from 'react-bootstrap/Row';
import Spinner from 'react-bootstrap/Spinner';
import Table from 'react-bootstrap/Table';
import { OPCIONES_IMAGEN, imagenProducto } from '../../js/imagenesProductos';
import { formatearPrecio } from '../../js/precios';
import {
    actualizarProducto,
    crearProducto,
    crearProductoConImagen,
    obtenerProductos,
} from '../../js/productosApi';
import { useToast } from '../../js/toast';

const NUEVO_VACIO = {
    nombre: '',
    descripcion: '',
    precio: '',
    cantidad: '',
    imagen: OPCIONES_IMAGEN[0].valor,
};

const MODOS_IMAGEN = {
    SUBIR: 'subir',
    EXISTENTE: 'existente',
};

const TIPOS_IMAGEN = ['image/png', 'image/jpeg', 'image/webp'];
const TAMANO_MAXIMO_IMAGEN = 5 * 1024 * 1024;

/* Revisión de productos del panel de administración.
 *
 * Permite cambiar el precio y la cantidad de los productos existentes y
 * agregar productos nuevos. Al crear, la imagen puede subirse desde el
 * computador (PNG, JPG o WebP de hasta 5 MB) o elegirse entre las tres
 * imágenes ya incluidas en el proyecto. El nombre, la descripción y la
 * imagen solo se definen al crear el producto.
 */
export default function AdminProductos() {
    const [productos, setProductos] = useState([]);
    const [edicion, setEdicion] = useState({});
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [intento, setIntento] = useState(0);
    const [guardando, setGuardando] = useState(null);
    const [nuevo, setNuevo] = useState(NUEVO_VACIO);
    const [creando, setCreando] = useState(false);
    const [errorNuevo, setErrorNuevo] = useState('');
    const [modoImagen, setModoImagen] = useState(MODOS_IMAGEN.SUBIR);
    const [archivo, setArchivo] = useState(null);
    const [vistaPrevia, setVistaPrevia] = useState('');
    const [versionArchivo, setVersionArchivo] = useState(0);
    const { mostrar } = useToast();

    /* La vista previa usa una URL temporal del archivo elegido. En el
     * entorno de pruebas URL.createObjectURL no existe, así que se
     * muestra el nombre del archivo en su lugar.
     */
    useEffect(() => {
        if (
            modoImagen !== MODOS_IMAGEN.SUBIR ||
            !archivo ||
            typeof URL.createObjectURL !== 'function'
        ) {
            setVistaPrevia('');
            return undefined;
        }

        const url = URL.createObjectURL(archivo);
        setVistaPrevia(url);

        return () => URL.revokeObjectURL(url);
    }, [archivo, modoImagen]);

    useEffect(() => {
        let activo = true;

        setCargando(true);
        setError('');

        obtenerProductos()
            .then((datos) => {
                if (!activo) {
                    return;
                }

                const lista = Array.isArray(datos) ? datos : [];
                setProductos(lista);
                setEdicion(borradoresDe(lista));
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

    function cambiarCampo(id, campo, valor) {
        setEdicion((actual) => ({
            ...actual,
            [id]: { ...actual[id], [campo]: valor },
        }));
    }

    function hayCambios(producto) {
        const borrador = edicion[producto.id];

        if (!borrador) {
            return false;
        }

        return (
            borrador.precio.trim() !== String(producto.precio) ||
            borrador.cantidad.trim() !== String(producto.cantidad)
        );
    }

    async function guardar(producto) {
        const borrador = edicion[producto.id];

        if (!borrador) {
            return;
        }

        const precio = Number(borrador.precio);
        const cantidad = Number(borrador.cantidad);

        if (
            borrador.precio.trim() === '' ||
            !Number.isFinite(precio) ||
            precio < 0
        ) {
            mostrar('El precio debe ser un número mayor o igual a cero.');
            return;
        }

        if (
            borrador.cantidad.trim() === '' ||
            !Number.isInteger(cantidad) ||
            cantidad < 0
        ) {
            mostrar('La cantidad debe ser un número entero mayor o igual a cero.');
            return;
        }

        setGuardando(producto.id);

        try {
            const actualizado = await actualizarProducto(producto.id, {
                precio,
                cantidad,
            });

            setProductos((actual) =>
                actual.map((item) =>
                    item.id === actualizado.id ? actualizado : item
                )
            );
            setEdicion((actual) => ({
                ...actual,
                [actualizado.id]: {
                    precio: String(actualizado.precio),
                    cantidad: String(actualizado.cantidad),
                },
            }));
            mostrar(`Producto "${actualizado.nombre}" actualizado.`);
        } catch (fallo) {
            mostrar(
                fallo.message || 'No se pudo actualizar el producto.'
            );
        } finally {
            setGuardando(null);
        }
    }

    function cambiarNuevo(campo, valor) {
        setNuevo((actual) => ({ ...actual, [campo]: valor }));
    }

    function cambiarModoImagen(modo) {
        setModoImagen(modo);
        setArchivo(null);
        setErrorNuevo('');
        setVersionArchivo((actual) => actual + 1);
    }

    function seleccionarArchivo(evento) {
        const elegido = evento.target.files?.[0] || null;
        setArchivo(elegido);
        setErrorNuevo('');
    }

    async function agregar(evento) {
        evento.preventDefault();
        setErrorNuevo('');

        const precio = Number(nuevo.precio);
        const cantidad = Number(nuevo.cantidad);

        if (!nuevo.nombre.trim() || !nuevo.descripcion.trim()) {
            setErrorNuevo('El nombre y la descripción son obligatorios.');
            return;
        }

        if (
            nuevo.precio === '' ||
            !Number.isFinite(precio) ||
            precio < 0
        ) {
            setErrorNuevo('El precio debe ser un número mayor o igual a cero.');
            return;
        }

        if (
            nuevo.cantidad === '' ||
            !Number.isInteger(cantidad) ||
            cantidad < 0
        ) {
            setErrorNuevo(
                'La cantidad debe ser un número entero mayor o igual a cero.'
            );
            return;
        }

        if (modoImagen === MODOS_IMAGEN.SUBIR) {
            if (!archivo) {
                setErrorNuevo('Selecciona una imagen para el producto.');
                return;
            }

            if (archivo.size === 0) {
                setErrorNuevo('El archivo de imagen está vacío.');
                return;
            }

            if (!TIPOS_IMAGEN.includes(archivo.type)) {
                setErrorNuevo('La imagen debe ser PNG, JPG o WebP.');
                return;
            }

            if (archivo.size > TAMANO_MAXIMO_IMAGEN) {
                setErrorNuevo('La imagen no puede superar 5 MB.');
                return;
            }
        }

        setCreando(true);

        try {
            const datos = {
                nombre: nuevo.nombre.trim(),
                descripcion: nuevo.descripcion.trim(),
                precio,
                cantidad,
            };

            const creado =
                modoImagen === MODOS_IMAGEN.SUBIR
                    ? await crearProductoConImagen(datos, archivo)
                    : await crearProducto({
                          ...datos,
                          imagen: nuevo.imagen,
                      });

            setProductos((actual) => [...actual, creado]);
            setEdicion((actual) => ({
                ...actual,
                [creado.id]: {
                    precio: String(creado.precio),
                    cantidad: String(creado.cantidad),
                },
            }));
            setNuevo(NUEVO_VACIO);
            setArchivo(null);
            setVersionArchivo((actual) => actual + 1);
            mostrar(`Producto "${creado.nombre}" agregado.`);
        } catch (fallo) {
            setErrorNuevo(
                fallo.message || 'No se pudo agregar el producto.'
            );
        } finally {
            setCreando(false);
        }
    }

    return (
        <div>
            <h1>Revisión de Productos</h1>
            <p>
                Aquí puedes cambiar el precio y la cantidad disponible de cada
                producto, y agregar productos nuevos al catálogo.
            </p>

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
                    <Button variant="outline-danger" size="sm" onClick={reintentar}>
                        Reintentar
                    </Button>
                </Alert>
            )}

            {!cargando && !error && (
                <Card className="shadow-sm mb-4">
                    <Card.Body>
                        <h2 className="h5 card-title">
                            Productos en el catálogo
                        </h2>

                        {productos.length === 0 ? (
                            <p className="text-muted mb-0">
                                No hay productos todavía. Agrega el primero con
                                el formulario de abajo.
                            </p>
                        ) : (
                            <div className="table-responsive">
                                <Table hover align="middle" className="mb-0">
                                    <thead>
                                        <tr>
                                            <th scope="col">Producto</th>
                                            <th scope="col">Precio</th>
                                            <th scope="col">Cantidad</th>
                                            <th scope="col">
                                                Valor en inventario
                                            </th>
                                            <th scope="col" className="text-end">
                                                Acción
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {productos.map((producto) => {
                                            const borrador =
                                                edicion[producto.id] || {
                                                    precio: '',
                                                    cantidad: '',
                                                };

                                            return (
                                                <tr key={producto.id}>
                                                    <td>
                                                        <div className="d-flex align-items-center gap-3">
                                                            <img
                                                                src={imagenProducto(
                                                                    producto.imagen
                                                                )}
                                                                alt=""
                                                                className="miniaturaProducto"
                                                                width={56}
                                                                height={56}
                                                                loading="lazy"
                                                                decoding="async"
                                                            />
                                                            <div>
                                                                <div className="fw-semibold">
                                                                    {producto.nombre}
                                                                </div>
                                                                <div className="small text-muted">
                                                                    {producto.descripcion}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <Form.Control
                                                            type="number"
                                                            min="0"
                                                            step="1"
                                                            className="campoTablaPrecio"
                                                            aria-label={`Precio de ${producto.nombre}`}
                                                            value={borrador.precio}
                                                            onChange={(evento) =>
                                                                cambiarCampo(
                                                                    producto.id,
                                                                    'precio',
                                                                    evento.target.value
                                                                )
                                                            }
                                                        />
                                                    </td>
                                                    <td>
                                                        <Form.Control
                                                            type="number"
                                                            min="0"
                                                            step="1"
                                                            className="campoTablaCantidad"
                                                            aria-label={`Cantidad de ${producto.nombre}`}
                                                            value={borrador.cantidad}
                                                            onChange={(evento) =>
                                                                cambiarCampo(
                                                                    producto.id,
                                                                    'cantidad',
                                                                    evento.target.value
                                                                )
                                                            }
                                                        />
                                                    </td>
                                                    <td>
                                                        {formatearPrecio(
                                                            Number(producto.precio) *
                                                                producto.cantidad
                                                        )}
                                                    </td>
                                                    <td className="text-end">
                                                        <Button
                                                            size="sm"
                                                            className="btnChocolate"
                                                            aria-label={`Guardar cambios de ${producto.nombre}`}
                                                            disabled={
                                                                guardando !== null ||
                                                                !hayCambios(producto)
                                                            }
                                                            onClick={() => guardar(producto)}
                                                        >
                                                            {guardando === producto.id
                                                                ? 'Guardando...'
                                                                : 'Guardar'}
                                                        </Button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </Table>
                            </div>
                        )}
                    </Card.Body>
                </Card>
            )}

            <Card className="shadow-sm">
                <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-3">
                        <h2 className="h5 card-title mb-0">Agregar producto</h2>
                        <Badge bg="secondary">Nuevo</Badge>
                    </div>

                    {errorNuevo && <Alert variant="danger">{errorNuevo}</Alert>}

                    <Form onSubmit={agregar}>
                        <Row className="g-3">
                            <Col md={6}>
                                <Form.Group controlId="nuevo-nombre">
                                    <Form.Label>Nombre</Form.Label>
                                    <Form.Control
                                        type="text"
                                        maxLength={120}
                                        value={nuevo.nombre}
                                        onChange={(evento) =>
                                            cambiarNuevo(
                                                'nombre',
                                                evento.target.value
                                            )
                                        }
                                        required
                                    />
                                </Form.Group>
                            </Col>

                            <Col md={6}>
                                <Form.Group controlId="nuevo-imagen">
                                    <Form.Label>Imagen</Form.Label>

                                    <div className="d-flex flex-wrap gap-3 mb-2">
                                        <Form.Check
                                            type="radio"
                                            id="imagen-subir"
                                            name="modo-imagen"
                                            label="Subir desde mi computador"
                                            checked={
                                                modoImagen ===
                                                MODOS_IMAGEN.SUBIR
                                            }
                                            onChange={() =>
                                                cambiarModoImagen(
                                                    MODOS_IMAGEN.SUBIR
                                                )
                                            }
                                        />
                                        <Form.Check
                                            type="radio"
                                            id="imagen-existente"
                                            name="modo-imagen"
                                            label="Usar una imagen existente"
                                            checked={
                                                modoImagen ===
                                                MODOS_IMAGEN.EXISTENTE
                                            }
                                            onChange={() =>
                                                cambiarModoImagen(
                                                    MODOS_IMAGEN.EXISTENTE
                                                )
                                            }
                                        />
                                    </div>

                                    {modoImagen === MODOS_IMAGEN.SUBIR ? (
                                        <>
                                            <Form.Control
                                                key={versionArchivo}
                                                type="file"
                                                accept="image/png,image/jpeg,image/webp"
                                                aria-label="Archivo de imagen"
                                                onChange={seleccionarArchivo}
                                            />
                                            <Form.Text className="text-muted">
                                                PNG, JPG o WebP. Máximo 5 MB.
                                            </Form.Text>
                                        </>
                                    ) : (
                                        <Form.Select
                                            aria-label="Imagen del catálogo"
                                            value={nuevo.imagen}
                                            onChange={(evento) =>
                                                cambiarNuevo(
                                                    'imagen',
                                                    evento.target.value
                                                )
                                            }
                                        >
                                            {OPCIONES_IMAGEN.map((opcion) => (
                                                <option
                                                    key={opcion.valor}
                                                    value={opcion.valor}
                                                >
                                                    {opcion.etiqueta}
                                                </option>
                                            ))}
                                        </Form.Select>
                                    )}
                                </Form.Group>
                            </Col>

                            <Col xs={12}>
                                <Form.Group controlId="nuevo-descripcion">
                                    <Form.Label>Descripción</Form.Label>
                                    <Form.Control
                                        as="textarea"
                                        rows={2}
                                        maxLength={300}
                                        value={nuevo.descripcion}
                                        onChange={(evento) =>
                                            cambiarNuevo(
                                                'descripcion',
                                                evento.target.value
                                            )
                                        }
                                        required
                                    />
                                </Form.Group>
                            </Col>

                            <Col xs={6} md={3}>
                                <Form.Group controlId="nuevo-precio">
                                    <Form.Label>Precio</Form.Label>
                                    <Form.Control
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={nuevo.precio}
                                        onChange={(evento) =>
                                            cambiarNuevo(
                                                'precio',
                                                evento.target.value
                                            )
                                        }
                                        required
                                    />
                                </Form.Group>
                            </Col>

                            <Col xs={6} md={3}>
                                <Form.Group controlId="nuevo-cantidad">
                                    <Form.Label>Cantidad</Form.Label>
                                    <Form.Control
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={nuevo.cantidad}
                                        onChange={(evento) =>
                                            cambiarNuevo(
                                                'cantidad',
                                                evento.target.value
                                            )
                                        }
                                        required
                                    />
                                </Form.Group>
                            </Col>

                            <Col xs={12} md={6} className="d-flex align-items-end">
                                {modoImagen === MODOS_IMAGEN.SUBIR ? (
                                    vistaPrevia ? (
                                        <img
                                            src={vistaPrevia}
                                            alt="Vista previa"
                                            className="vistaPreviaProducto"
                                            height={90}
                                            decoding="async"
                                        />
                                    ) : (
                                        <p className="text-muted small mb-0">
                                            {archivo
                                                ? archivo.name
                                                : 'La vista previa aparecerá al elegir un archivo.'}
                                        </p>
                                    )
                                ) : (
                                    <img
                                        src={imagenProducto(nuevo.imagen)}
                                        alt="Vista previa"
                                        className="vistaPreviaProducto"
                                        height={90}
                                        decoding="async"
                                    />
                                )}
                            </Col>

                            <Col xs={12}>
                                <Button
                                    type="submit"
                                    className="btnChocolate"
                                    disabled={creando}
                                >
                                    {creando
                                        ? 'Agregando...'
                                        : 'Agregar producto'}
                                </Button>
                            </Col>
                        </Row>
                    </Form>
                </Card.Body>
            </Card>
        </div>
    );
}

/* Convierte la lista del backend en borradores editables de texto. */
function borradoresDe(lista) {
    return Object.fromEntries(
        lista.map((producto) => [
            producto.id,
            {
                precio: String(producto.precio),
                cantidad: String(producto.cantidad),
            },
        ])
    );
}
