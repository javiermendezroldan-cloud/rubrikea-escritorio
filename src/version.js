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

// Lee el latest-mac.yml que publica cada versión: número y archivos con su huella (sha512) para comprobar la descarga.
function leerMacYml(texto) {
  const version = (String(texto).match(/^version:\s*['"]?([^'"\s]+)/m) || [])[1] || null;
  const archivos = [];
  const re = /-\s*url:\s*['"]?([^'"\s]+)['"]?\s*\n\s*sha512:\s*['"]?([A-Za-z0-9+/=]+)['"]?(?:\s*\n\s*size:\s*(\d+))?/g;
  let m;
  while ((m = re.exec(texto))) archivos.push({ url: m[1], sha512: m[2], size: m[3] ? Number(m[3]) : null });
  return { version, archivos };
}

// El zip de la versión nueva para este Mac (chip Apple «arm64» o Intel «x64»).
function zipParaMac(info, arch) {
  return info.archivos.find((a) => a.url === `Rubrikea-mac-${arch}.zip`) || null;
}

// De «…/Rubrikea.app/Contents/MacOS/Rubrikea» a «…/Rubrikea.app». Null si no va dentro de una app.
function rutaDeLaApp(ejecutable) {
  const m = String(ejecutable).match(/^(.*?\.app)\/Contents\/MacOS\//);
  return m ? m[1] : null;
}

module.exports = { esMasNueva, esDeRubrikea, esEntradaGoogle, leerMacYml, zipParaMac, rutaDeLaApp };
