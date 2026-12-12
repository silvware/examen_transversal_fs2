/* Formato de precios en pesos chilenos, por ejemplo: $15.990. */
const FORMATO_CLP = new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
});

export function formatearPrecio(valor) {
    return FORMATO_CLP.format(Number(valor) || 0);
}
