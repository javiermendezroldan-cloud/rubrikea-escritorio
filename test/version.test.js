const test = require("node:test");
const assert = require("node:assert");
const { esMasNueva, esDeRubrikea, esEntradaGoogle } = require("../src/version");

test("compara versiones", () => {
  assert.equal(esMasNueva("1.0.1", "1.0.0"), true);
  assert.equal(esMasNueva("v1.10.0", "1.9.9"), true);
  assert.equal(esMasNueva("1.0.0", "1.0.0"), false);
  assert.equal(esMasNueva("v0.9.0", "1.0.0"), false);
  assert.equal(esMasNueva("", "1.0.0"), false);
});

test("solo Rubrikea se queda en la ventana", () => {
  assert.equal(esDeRubrikea("https://rubrikea.es/acuerdos", "https://rubrikea.es"), true);
  assert.equal(esDeRubrikea("https://rubrikea.es.malo.com/", "https://rubrikea.es"), false);
  assert.equal(esDeRubrikea("http://rubrikea.es/", "https://rubrikea.es"), false);
  assert.equal(esDeRubrikea("no es una dirección", "https://rubrikea.es"), false);
});

test("reconoce la entrada con Google", () => {
  assert.equal(esEntradaGoogle("https://accounts.google.com/gsi/select?client_id=x"), true);
  assert.equal(esEntradaGoogle("https://abc.supabase.co/auth/v1/authorize?provider=google"), true);
  assert.equal(esEntradaGoogle("https://abc.supabase.co/storage/v1/x"), false);
  assert.equal(esEntradaGoogle("https://google.com/"), false);
});

// La app empaquetada no lleva «build» en su package.json: main.js no puede leerlo (la 1.0.1 no arrancaba por eso).
test("main.js no lee la configuración de empaquetado", () => {
  const fs = require("node:fs");
  const codigo = fs.readFileSync(require("node:path").join(__dirname, "../src/main.js"), "utf8");
  assert.ok(!/\.build\b/.test(codigo.replace(/\/\/.*$/gm, "")), "main.js usa pkg.build");
});

test("lee el latest-mac.yml y elige el zip del Mac", () => {
  const { leerMacYml, zipParaMac } = require("../src/version");
  const yml = "version: 1.0.3\nfiles:\n  - url: Rubrikea-mac-x64.zip\n    sha512: AAA+/=\n    size: 12\n  - url: Rubrikea-mac-arm64.zip\n    sha512: BBB=\n    size: 34\n  - url: Rubrikea-mac-arm64.dmg\n    sha512: CCC=\n    size: 56\npath: Rubrikea-mac-x64.zip\n";
  const info = leerMacYml(yml);
  assert.equal(info.version, "1.0.3");
  assert.deepEqual(zipParaMac(info, "arm64"), { url: "Rubrikea-mac-arm64.zip", sha512: "BBB=", size: 34 });
  assert.equal(zipParaMac(info, "x64").sha512, "AAA+/=");
  assert.equal(zipParaMac(leerMacYml("version: 1.0.3\n"), "arm64"), null);
});

test("encuentra la app a partir del programa", () => {
  const { rutaDeLaApp } = require("../src/version");
  assert.equal(rutaDeLaApp("/Applications/Rubrikea.app/Contents/MacOS/Rubrikea"), "/Applications/Rubrikea.app");
  assert.equal(rutaDeLaApp("/usr/bin/node"), null);
});
