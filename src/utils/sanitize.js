/* ========================================================
   SANITIZE UTILITY — Prevención de XSS en plantillas HTML
   ======================================================== */

const HTML_ESCAPE_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
};

/**
 * Escapa caracteres especiales de HTML antes de interpolar texto en innerHTML
 */
export function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

/**
 * Valida que una URL de imagen use solo esquemas seguros (https, http, /, data:image/*)
 */
export function sanitizeImageUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (
        trimmed.startsWith('https://') ||
        trimmed.startsWith('http://') ||
        trimmed.startsWith('/') ||
        /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)
    ) {
        return escapeHtml(trimmed);
    }
    return '';
}
