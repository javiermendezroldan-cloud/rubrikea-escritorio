// Comparar números de versión («1.2.0», «v1.10.3»). Devuelve true si «nueva» es posterior a «actual».
function partes(v) {
  return String(v || "").trim().replace(/^v/i, "").split(/[.+-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
}

function esMasNueva(nueva, actual) {
  const a = partes(nueva), b = partes(actual);
  for (let i = 0; i < 3; i++) {
    if ((a[i] || 0) > (b[i] || 0)) return true;
    if ((a[i] || 0) < (b[i] || 0)) return false;
  }
  return false;
}

// Solo se quedan dentro de la ventana las páginas de Rubrikea; lo demás se abre en el navegador del ordenador.
function esDeRubrikea(url, base) {
  try { return new URL(url).origin === new URL(base).origin; } catch { return false; }
}

// La entrada con Google no funciona dentro de programas de escritorio: se reconoce para hacerla en el navegador.
function esEntradaGoogle(url) {
  try {
    const u = new URL(url);
    if (u.hostname === "accounts.google.com") return true;
    return u.hostname.endsWith(".supabase.co") && u.pathname.startsWith("/auth/v1/authorize");
  } catch { return false; }
}

module.exports = { esMasNueva, esDeRubrikea, esEntradaGoogle };
