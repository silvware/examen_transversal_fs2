/* Llamadas HTTP al backend de autenticación.
 *
 * La sesión vive en cookies HttpOnly que el navegador envía solo. Por eso
 * todas las solicitudes usan credentials: 'include' y el frontend nunca
 * guarda ni lee los tokens.
 */

export const URL_API = (
    process.env.REACT_APP_API_URL || 'http://localhost:8080'
).replace(/\/$/, '');

const METODOS_SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS']);
const RUTAS_SIN_REINTENTO = new Set([
    '/api/auth/login',
    '/api/auth/refresh',
    '/api/auth/register',
]);

let csrfEnCurso = null;
let refrescoEnCurso = null;
let configuracion = null;
let configuracionEnCurso = null;

function leerCookie(nombre) {
    const prefijo = nombre + '=';
    const parte = document.cookie
        .split('; ')
        .find((cookie) => cookie.startsWith(prefijo));

    if (!parte) {
        return null;
    }

    const valor = parte.slice(prefijo.length);

    try {
        return decodeURIComponent(valor);
    } catch {
        return valor;
    }
}

function cabecerasCsrf() {
    const token = leerCookie('XSRF-TOKEN');
    return token ? { 'X-XSRF-TOKEN': token } : {};
}

/* Un FormData debe viajar sin Content-Type manual: el navegador agrega
 * el boundary que el servidor necesita para separar las partes.
 */
function esFormData(cuerpo) {
    return typeof FormData !== 'undefined' && cuerpo instanceof FormData;
}

/* Spring Security crea la cookie XSRF-TOKEN de forma perezosa. Antes del
 * primer POST se hace un GET público para que la cookie exista.
 *
 * La misma promesa se comparte con obtenerConfiguracion(): si dos partes
 * de la aplicación piden la configuración a la vez, no se generan dos
 * tokens distintos que luego no coincidan con el de la cookie.
 */
async function asegurarCsrf() {
    if (leerCookie('XSRF-TOKEN')) {
        return;
    }

    if (!csrfEnCurso) {
        csrfEnCurso = fetch(URL_API + '/api/auth/config', {
            credentials: 'include',
        })
            .then(async (respuesta) => {
                if (respuesta.ok) {
                    configuracion = await respuesta.json();
                }
            })
            .catch(() => null)
            .finally(() => {
                csrfEnCurso = null;
            });
    }

    await csrfEnCurso;
}

/* Intenta renovar la sesión con el refresh token. Varias solicitudes que
 * fallan a la vez comparten la misma promesa para no rotar el token dos
 * veces.
 */
async function renovarSesionSilenciosa() {
    await asegurarCsrf();

    if (!refrescoEnCurso) {
        refrescoEnCurso = fetch(URL_API + '/api/auth/refresh', {
            method: 'POST',
            credentials: 'include',
            headers: cabecerasCsrf(),
        })
            .then((respuesta) => respuesta.ok)
            .catch(() => false)
            .finally(() => {
                refrescoEnCurso = null;
            });
    }

    return refrescoEnCurso;
}

/* Envía una solicitud y devuelve el JSON. Si el access token expiró,
 * renueva la sesión una vez y repite la solicitud.
 */
export async function solicitar(ruta, opciones = {}, reintentar = true) {
    const metodo = (opciones.method || 'GET').toUpperCase();
    const esSeguro = METODOS_SEGUROS.has(metodo);

    if (!esSeguro) {
        await asegurarCsrf();
    }

    const headers = {
        ...(opciones.body && !esFormData(opciones.body)
            ? { 'Content-Type': 'application/json' }
            : {}),
        ...(opciones.headers || {}),
        ...(esSeguro ? {} : cabecerasCsrf()),
    };

    let respuesta;

    try {
        respuesta = await fetch(URL_API + ruta, {
            ...opciones,
            credentials: 'include',
            headers,
        });
    } catch {
        throw new Error(
            'No se pudo conectar con el servidor. ¿Está encendido el backend?'
        );
    }

    if (
        respuesta.status === 401 &&
        reintentar &&
        !RUTAS_SIN_REINTENTO.has(ruta)
    ) {
        const renovada = await renovarSesionSilenciosa();

        if (renovada) {
            return solicitar(ruta, opciones, false);
        }
    }

    const texto = await respuesta.text();
    let datos = null;

    if (texto) {
        try {
            datos = JSON.parse(texto);
        } catch {
            datos = null;
        }
    }

    if (!respuesta.ok) {
        const fallo = new Error(
            datos?.mensaje || 'No se pudo completar la solicitud.'
        );
        fallo.codigo = datos?.codigo;
        fallo.estado = respuesta.status;
        throw fallo;
    }

    return datos;
}

export async function obtenerConfiguracion() {
    await asegurarCsrf();

    if (configuracion) {
        return configuracion;
    }

    /* React StrictMode ejecuta los efectos dos veces en desarrollo. Compartir
     * la solicitud en curso evita pedir la configuración dos veces.
     */
    if (!configuracionEnCurso) {
        configuracionEnCurso = solicitar('/api/auth/config')
            .then((datos) => {
                configuracion = datos;
                return datos;
            })
            .finally(() => {
                configuracionEnCurso = null;
            });
    }

    return configuracionEnCurso;
}

export function iniciarSesionApi(email, password) {
    return solicitar('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
    });
}

export function registrarApi(nombre, email, password) {
    return solicitar('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ nombre, email, password }),
    });
}

export function obtenerPerfil() {
    return solicitar('/api/auth/me');
}

export function refrescarApi() {
    return solicitar('/api/auth/refresh', { method: 'POST' }, false);
}

export function cerrarSesionApi() {
    return solicitar('/api/auth/logout', { method: 'POST' }, false);
}

export function verificarApi(token) {
    return solicitar('/api/auth/verificar', {
        method: 'POST',
        body: JSON.stringify({ token }),
    });
}

export function reenviarVerificacionApi(email) {
    return solicitar('/api/auth/reenviar-verificacion', {
        method: 'POST',
        body: JSON.stringify({ email }),
    });
}

/* El login con Google es una navegación normal: el backend redirige a
 * Google y, al volver, escribe las cookies de sesión.
 */
export function urlLoginGoogle() {
    return URL_API + '/oauth2/authorization/google';
}
