/**
 * HTML Escaping Utility
 * Prevents XSS attacks by escaping user-controlled strings in HTML context
 */

/**
 * Escape HTML special characters to prevent XSS attacks
 * @param {string} str - The string to escape
 * @returns {string} - The escaped string
 */
function escapeHtml(str) {
  if (typeof str !== 'string') {
    return str;
  }

  const htmlEscapeMap = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };

  // Prefer replaceAll for clarity and consistency
  let out = str;
  for (const [char, esc] of Object.entries(htmlEscapeMap)) {
    out = out.replaceAll(char, esc);
  }
  return out;
}

/**
 * Escape attribute values to prevent XSS in HTML attributes
 * @param {string} str - The string to escape
 * @returns {string} - The escaped string
 */
function escapeAttribute(str) {
  if (typeof str !== 'string') {
    return str;
  }

  return str
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#x27;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

module.exports = {
  escapeHtml,
  escapeAttribute,
};
