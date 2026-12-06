// Rubrikea para Windows y Mac. Abre rubrikea.es en su propia ventana (siempre la última versión de la web) y añade
// lo que un programa de escritorio necesita: icono propio, entrada con Google por el navegador del ordenador (Google
// no deja entrar dentro de programas así) y aviso de versiones nuevas del propio programa.
const { app, BrowserWindow, Menu, dialog, shell, session } = require("electron");
const path = require("node:path");
const crypto = require("node:crypto");
const { esMasNueva, esDeRubrikea, esEntradaGoogle } = require("./version");
const { prepararActualizacion } = require("./actualizar-mac");

const BASE = (process.env.RUBRIKEA_URL || "https://rubrikea.es").replace(/\/$/, "");
const INICIO = `${BASE}/acuerdos`;
const DESCARGAR = `${BASE}/descargar`;
// Escrito aquí a mano: al empaquetar, electron-builder quita «build» del package.json y la app no arrancaba.
const REPO = { owner: "javiermendezroldan-cloud", repo: "rubrikea-escritorio" };
const VERSION = app.getVersion();
const TITULO = `Rubrikea · versión ${VERSION}`;
// Solo para probar la actualización sin pulsar botones (acepta sola). Nadie la activa al usar la app.
const PRUEBA_ACEPTAR = process.env.RUBRIKEA_PRUEBA_ACEPTAR === "1";
const SEIS_HORAS = 6 * 60 * 60 * 1000;

let ventana = null;
let google = null; // { nonce, hora } mientras se entra con Google en el navegador
let enlacePendiente = null;

// Una sola ventana: si se abre otra vez (o llega la vuelta de Google en Windows), se usa la que ya hay.
if (!app.requestSingleInstanceLock()) app.quit();

if (process.defaultApp && process.argv.length >= 2) app.setAsDefaultProtocolClient("rubrikea", process.execPath, [path.resolve(process.argv[1])]);
else app.setAsDefaultProtocolClient("rubrikea");

function crearVentana() {
  ventana = new BrowserWindow({
    width: 1280, height: 840, minWidth: 900, minHeight: 600,
    title: TITULO, backgroundColor: "#f7f6e8", show: false,
    icon: path.join(__dirname, "..", "build", "icon.png"),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true },
  });
  ventana.once("ready-to-show", () => ventana.show());
  // La versión siempre a la vista en la barra de la ventana (la web no cambia ese título).
  ventana.on("page-title-updated", (e) => e.preventDefault());

  const fuera = (url) => {
    if (esEntradaGoogle(url)) { entrarConGoogle(); return; }
    if (/^(https?|mailto|tel):/i.test(url)) shell.openExternal(url);
  };
  ventana.webContents.setWindowOpenHandler(({ url }) => {
    if (esDeRubrikea(url, BASE)) return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: "#f7f6e8" } };
    fuera(url);
    return { action: "deny" };
  });
  ventana.webContents.on("will-navigate", (e, url) => {
    if (esDeRubrikea(url, BASE)) return;
    e.preventDefault();
    fuera(url);
  });
  ventana.webContents.on("did-fail-load", (_e, codigo, _desc, url, principal) => {
    if (!principal || codigo === -3) return; // -3: carga cancelada, no es un error
    ventana.loadFile(path.join(__dirname, "sin-conexion.html"), { query: { volver: url || INICIO } });
  });

  ventana.loadURL(INICIO);
  if (enlacePendiente) { recibirEnlace(enlacePendiente); enlacePendiente = null; }
}

// ---------- Entrar con Google en el navegador del ordenador ----------
function entrarConGoogle() {
  const nonce = crypto.randomBytes(24).toString("hex");
  const resumen = crypto.createHash("sha256").update(nonce).digest("hex");
  google = { nonce, hora: Date.now() };
  shell.openExternal(`${BASE}/api/app/google?n=${resumen}`);
}

async function recibirEnlace(enlace) {
  if (!ventana) { enlacePendiente = enlace; return; }
  if (ventana.isMinimized()) ventana.restore();
  ventana.focus();
  let u;
  try { u = new URL(enlace); } catch { return; }
  if (u.host !== "google") return;
  const credential = u.searchParams.get("credential");
  const pendiente = google;
  google = null;
  if (!credential || !pendiente || Date.now() - pendiente.hora > 15 * 60 * 1000) return; // cancelado o caducado
  try {
    const r = await session.defaultSession.fetch(`${BASE}/api/app/google`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ credential, nonce: pendiente.nonce }),
    });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(datos.error || "No se ha podido entrar con Google. Inténtalo de nuevo.");
    ventana.loadURL(INICIO);
  } catch (e) {
    dialog.showMessageBox(ventana, { type: "warning", title: "Rubrikea", message: "No se ha podido entrar con Google", detail: e.message, buttons: ["Aceptar"] });
  }
}

app.on("open-url", (e, url) => { e.preventDefault(); recibirEnlace(url); }); // Mac
app.on("second-instance", (_e, argv) => { // Windows
  const enlace = argv.find((a) => a.startsWith("rubrikea://"));
  if (enlace) recibirEnlace(enlace);
  else if (ventana) { if (ventana.isMinimized()) ventana.restore(); ventana.focus(); }
});

// ---------- Versiones nuevas ----------
// Windows: se descarga e instala desde el propio programa (electron-updater). Mac: se descarga, se comprueba y la app
// se sustituye a sí misma (actualizar-mac.js); si no puede, se abre la página de descarga.
let comprobando = false;
async function buscarActualizacion(aMano = false) {
  if (comprobando || !app.isPackaged) {
    if (aMano && !app.isPackaged) avisar("Estás usando una copia de prueba", `Versión ${VERSION}.`);
    return;
  }
  comprobando = true;
  try {
    if (process.platform === "win32") await actualizarWindows(aMano);
    else await actualizarMac(aMano);
  } catch {
    if (aMano) avisar("No se ha podido comprobar", "Revisa tu conexión a internet e inténtalo de nuevo.");
  } finally {
    comprobando = false;
  }
}

function avisar(titulo, texto) {
  return dialog.showMessageBox(ventana, { type: "info", title: "Rubrikea", message: titulo, detail: texto, buttons: ["Aceptar"] });
}

async function preguntar(nueva) {
  if (PRUEBA_ACEPTAR) return true;
  const r = await dialog.showMessageBox(ventana, {
    type: "info", title: "Rubrikea",
    message: `Hay una versión nueva de Rubrikea: la ${String(nueva).replace(/^v/, "")}`,
    detail: `Tienes la ${VERSION}. Actualizar solo lleva un momento y no se pierde nada.`,
    buttons: ["Actualizar ahora", "Más tarde"], defaultId: 0, cancelId: 1,
  });
  return r.response === 0;
}

let actualizador = null;
async function actualizarWindows(aMano) {
  if (!actualizador) {
    actualizador = require("electron-updater").autoUpdater;
    actualizador.autoDownload = false;
    actualizador.autoInstallOnAppQuit = true;
    actualizador.on("download-progress", (p) => ventana && ventana.setProgressBar(p.percent / 100));
    actualizador.on("update-downloaded", async () => {
      if (ventana) ventana.setProgressBar(-1);
      await dialog.showMessageBox(ventana, { type: "info", title: "Rubrikea", message: "La versión nueva está lista", detail: "Rubrikea se cerrará un momento y se abrirá ya actualizada.", buttons: ["Actualizar"] });
      actualizador.quitAndInstall(true, true);
    });
  }
  const r = await actualizador.checkForUpdates();
  const nueva = r && r.updateInfo && r.updateInfo.version;
  if (nueva && esMasNueva(nueva, VERSION)) {
    if (await preguntar(nueva)) await actualizador.downloadUpdate();
  } else if (aMano) avisar("Tienes la última versión", `Rubrikea ${VERSION}.`);
}

async function actualizarMac(aMano) {
  const r = await fetch(`https://api.github.com/repos/${REPO.owner}/${REPO.repo}/releases/latest`, { headers: { accept: "application/vnd.github+json" } });
  if (!r.ok) throw new Error(String(r.status));
  const etiqueta = (await r.json()).tag_name;
  if (!(etiqueta && esMasNueva(etiqueta, VERSION))) {
    if (aMano) avisar("Tienes la última versión", `Rubrikea ${VERSION}.`);
    return;
  }
  if (!(await preguntar(etiqueta))) return;
  let lista;
  try {
    lista = await prepararActualizacion({ ...REPO, etiqueta, alAvanzar: (p) => ventana && ventana.setProgressBar(p) });
  } catch {
    // Si no se puede (por ejemplo, Rubrikea no está en Aplicaciones), se descarga como siempre desde la web.
    if (ventana) ventana.setProgressBar(-1);
    shell.openExternal(`${DESCARGAR}?desde=${VERSION}`);
    avisar("Descarga la versión nueva", "No se ha podido actualizar sola. Se ha abierto la página de descarga: abre el archivo descargado y arrastra Rubrikea a Aplicaciones.");
    return;
  }
  if (ventana) ventana.setProgressBar(-1);
  if (!PRUEBA_ACEPTAR) await dialog.showMessageBox(ventana, { type: "info", title: "Rubrikea", message: `La versión ${lista.version} está lista`, detail: "Rubrikea se cerrará un momento y se abrirá ya actualizada.", buttons: ["Actualizar"] });
  lista.cambiar();
  app.quit();
}

// ---------- Menú ----------
function menu() {
  const mac = process.platform === "darwin";
  const acciones = [
    { label: `Versión ${VERSION}`, enabled: false },
    { label: "Buscar actualizaciones…", click: () => buscarActualizacion(true) },
  ];
  const plantilla = [
    ...(mac ? [{ label: "Rubrikea", submenu: [{ role: "about", label: "Acerca de Rubrikea" }, ...acciones, { type: "separator" }, { role: "hide", label: "Ocultar Rubrikea" }, { role: "hideOthers", label: "Ocultar otros" }, { type: "separator" }, { role: "quit", label: "Salir de Rubrikea" }] }]
      : [{ label: "Rubrikea", submenu: [...acciones, { type: "separator" }, { role: "quit", label: "Salir" }] }]),
    { label: "Edición", submenu: [{ role: "undo", label: "Deshacer" }, { role: "redo", label: "Rehacer" }, { type: "separator" }, { role: "cut", label: "Cortar" }, { role: "copy", label: "Copiar" }, { role: "paste", label: "Pegar" }, { role: "selectAll", label: "Seleccionar todo" }] },
    { label: "Ver", submenu: [
      { label: "Ir a mis acuerdos", accelerator: "CmdOrCtrl+Shift+H", click: () => ventana && ventana.loadURL(INICIO) },
      { label: "Atrás", accelerator: mac ? "Cmd+[" : "Alt+Left", click: () => ventana && ventana.webContents.navigationHistory.canGoBack() && ventana.webContents.navigationHistory.goBack() },
      { role: "reload", label: "Volver a cargar" }, { type: "separator" },
      { role: "zoomIn", label: "Ampliar" }, { role: "zoomOut", label: "Reducir" }, { role: "resetZoom", label: "Tamaño normal" }, { type: "separator" },
      { role: "togglefullscreen", label: "Pantalla completa" },
    ] },
    { label: "Ayuda", submenu: [{ label: "Centro de ayuda", click: () => ventana && ventana.loadURL(`${BASE}/ayuda`) }, { type: "separator" }, ...acciones] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(plantilla));
}

app.whenReady().then(() => {
  // La web reconoce el programa y su versión (sin «Electron», que algunas webs bloquean).
  const ua = app.userAgentFallback.replace(/\s?(Electron|rubrikea-escritorio|Rubrikea)\/\S+/g, "");
  app.userAgentFallback = `${ua} RubrikeaEscritorio/${VERSION} (${process.platform === "darwin" ? "mac" : "windows"})`;
  session.defaultSession.setUserAgent(app.userAgentFallback);
  app.setAboutPanelOptions({ applicationName: "Rubrikea", applicationVersion: VERSION, copyright: "Firma electrónica conforme al reglamento europeo eIDAS" });
  menu();
  crearVentana();
  const enlace = process.argv.find((a) => a.startsWith("rubrikea://"));
  if (enlace) recibirEnlace(enlace);
  setTimeout(() => buscarActualizacion(false), 8000);
  setInterval(() => buscarActualizacion(false), SEIS_HORAS);
  app.on("activate", () => { if (!BrowserWindow.getAllWindows().length) crearVentana(); });
});

app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
