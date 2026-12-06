const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { generar, destino } = require('../scripts/compilar-estilos.cjs');

test('Tailwind.html está al día con las clases de src/ (npm run build:css)', () => {
  assert.equal(fs.readFileSync(destino, 'utf8'), generar(), 'Ejecute npm run build:css y versione src/comun/Tailwind.html.');
});

test('Estilos no carga el CDN de desarrollo de Tailwind', () => {
  const estilos = fs.readFileSync(destino.replace('Tailwind.html', 'Estilos.html'), 'utf8');
  assert.doesNotMatch(estilos, /cdn\.tailwindcss\.com/);
  assert.match(estilos, /include\('comun\/Tailwind'\)/);
});
