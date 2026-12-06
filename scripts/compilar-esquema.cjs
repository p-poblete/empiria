// Genera src/servidor/EsquemaPredeterminado.gs desde esquema/predeterminado.json.
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..');
const origen = path.join(raiz, 'esquema/predeterminado.json');
const destino = path.join(raiz, 'src/servidor/EsquemaPredeterminado.gs');

function generar() {
  const esquema = JSON.parse(fs.readFileSync(origen, 'utf8'));
  return '// Generado por `npm run build:esquema` desde esquema/predeterminado.json. No editar a mano.\n' +
    'var ESQUEMA_PREDETERMINADO_ = ' + JSON.stringify(esquema, null, 2) + ';\n';
}

if (require.main === module) {
  fs.writeFileSync(destino, generar());
  console.log('src/servidor/EsquemaPredeterminado.gs generado');
}

module.exports = { generar, destino, origen };
