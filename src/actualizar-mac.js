// Actualizar Rubrikea en el Mac sin tener que descargar e instalar a mano.
// El sistema de Apple para esto (Squirrel) exige la firma de pago de Apple, que aún no tenemos. Así que lo hacemos
// nosotros: se descarga el zip de la versión nueva, se comprueba su huella (sha512) y su firma, y un pequeño script
// espera a que Rubrikea se cierre, pone la nueva en el sitio de la antigua y la vuelve a abrir.
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFile, spawn } = require("node:child_process");
const { promisify } = require("node:util");
const { leerMacYml, zipParaMac, rutaDeLaApp } = require("./version");

const ejecutar = promisify(execFile);

// Dónde está la app y si se puede sustituir (no si se abrió desde el disco de instalación o una carpeta sin permiso).
function appSustituible() {
  const app = rutaDeLaApp(process.execPath);
  if (!app || app.startsWith("/Volumes/") || app.includes("/AppTranslocation/")) return null;
  try { fs.accessSync(path.dirname(app), fs.constants.W_OK); fs.accessSync(app, fs.constants.W_OK); } catch { return null; }
  return app;
}

async function descargar(url, destino, alAvanzar) {
  const r = await fetch(url, { redirect: "follow" });
  if (!r.ok || !r.body) throw new Error(`descarga ${r.status}`);
  const total = Number(r.headers.get("content-length")) || 0;
  const huella = crypto.createHash("sha512");
  const salida = fs.createWriteStream(destino);
  let llevamos = 0;
  for await (const trozo of r.body) {
    huella.update(trozo);
    llevamos += trozo.length;
    if (!salida.write(trozo)) await new Promise((ok) => salida.once("drain", ok));
    if (total) alAvanzar(llevamos / total);
  }
  await new Promise((ok, mal) => salida.end((e) => (e ? mal(e) : ok())));
  return huella.digest("base64");
}

// Descarga y prepara la versión nueva. Devuelve una función que cierra Rubrikea y la sustituye.
async function prepararActualizacion({ owner, repo, etiqueta, alAvanzar = () => {} }) {
  const destinoApp = appSustituible();
  if (!destinoApp) throw new Error("NO_SUSTITUIBLE");

  const base = `https://github.com/${owner}/${repo}/releases/download/${etiqueta}`;
  const r = await fetch(`${base}/latest-mac.yml`, { redirect: "follow" });
  if (!r.ok) throw new Error(`latest-mac.yml ${r.status}`);
  const info = leerMacYml(await r.text());
  const zip = zipParaMac(info, process.arch);
  if (!zip || !info.version) throw new Error("SIN_ZIP");

  const carpeta = await fsp.mkdtemp(path.join(os.tmpdir(), "rubrikea-actualizar-"));
  const archivo = path.join(carpeta, zip.url);
  const huella = await descargar(`${base}/${zip.url}`, archivo, alAvanzar);
  if (huella !== zip.sha512) throw new Error("HUELLA_DISTINTA");

  const nueva = path.join(carpeta, "nueva");
  await ejecutar("/usr/bin/ditto", ["-x", "-k", archivo, nueva]);
  const nuevaApp = path.join(nueva, "Rubrikea.app");
  const { stdout } = await ejecutar("/usr/libexec/PlistBuddy", ["-c", "Print CFBundleShortVersionString", path.join(nuevaApp, "Contents", "Info.plist")]);
  if (stdout.trim() !== info.version) throw new Error("VERSION_DISTINTA");
  await ejecutar("/usr/bin/codesign", ["--verify", "--deep", nuevaApp]);
  await fsp.rm(archivo, { force: true });

  const script = path.join(carpeta, "cambiar.sh");
  await fsp.writeFile(script, [
    "#!/bin/bash",
    'PID="$1"; VIEJA="$2"; NUEVA="$3"; RESPALDO="$4"',
    'for i in $(seq 1 300); do kill -0 "$PID" 2>/dev/null || break; sleep 0.2; done',
    'mv "$VIEJA" "$RESPALDO" || { open "$VIEJA"; exit 1; }',
    'if mv "$NUEVA" "$VIEJA"; then rm -rf "$RESPALDO"; else mv "$RESPALDO" "$VIEJA"; fi',
    'xattr -dr com.apple.quarantine "$VIEJA" 2>/dev/null',
    '[ -z "$RUBRIKEA_NO_ABRIR" ] && open "$VIEJA"',
    'rm -rf "$(dirname "$0")"',
    "",
  ].join("\n"), { mode: 0o700 });

  return {
    version: info.version,
    cambiar() {
      spawn("/bin/bash", [script, String(process.pid), destinoApp, nuevaApp, path.join(carpeta, "anterior.app")], { detached: true, stdio: "ignore" }).unref();
    },
  };
}

module.exports = { prepararActualizacion, appSustituible };
