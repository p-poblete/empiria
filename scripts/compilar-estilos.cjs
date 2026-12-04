// Compila Tailwind y lo envuelve en src/estilos/Tailwind.html para include('Tailwind').
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..');
const cli = require.resolve('tailwindcss/lib/cli.js');
const destino = path.join(raiz, 'src/estilos/Tailwind.html');

function generar() {
  const css = execFileSync(process.execPath, [cli, '-c', 'tailwind.config.cjs', '--minify'], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  // include() evalúa el archivo como plantilla de Apps Script: '<?' rompería la evaluación.
  if (css.includes('<?')) throw new Error('El CSS generado contiene "<?" y no puede incluirse como plantilla.');
  return '<!-- Generado por `npm run build:css` desde tailwind.config.cjs. No editar a mano. -->\n<style id="empiria-tailwind">' + css.trim() + '</style>\n';
}

if (require.main === module) {
  const salida = generar();
  fs.writeFileSync(destino, salida);
  console.log('src/estilos/Tailwind.html: ' + (salida.length / 1024).toFixed(1) + ' KB');
}

module.exports = { generar, destino };
