# Rubrikea para Windows y Mac

Programa de escritorio: abre rubrikea.es en su propia ventana, entra con Google por el navegador del ordenador
(como las apps del móvil, con `api/app/google` y la vuelta `rubrikea://google`) y avisa de cada versión nueva.

- Probar en este Mac: `npm install`, `node node_modules/electron/install.js` (npm no descarga Electron solo) y `npm start`.
  `RUBRIKEA_URL=http://localhost:3212 npm start` lo abre contra la copia local de la web.
- Pruebas: `npm test`.
- Sacar una versión nueva: subir `version` en package.json, apuntarla en VERSIONES.md, commit, `git tag -a vX.Y.Z` y
  `git push origin main --follow-tags`. GitHub fabrica los instaladores y los publica (ver .github/workflows/publicar.yml).
  Después, cambiar `ESCRITORIO_VERSION` en firma-app/src/lib/escritorio.ts y publicar la web.
- Actualizaciones: en Windows se descargan e instalan desde el programa. En Mac, mientras no vaya firmado por Apple
  (cuenta Apple Developer), el programa avisa y abre rubrikea.es/descargar. Al firmarlo se puede pasar a instalación automática.
