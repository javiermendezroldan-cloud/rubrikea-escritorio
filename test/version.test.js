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
