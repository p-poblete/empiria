// Tailwind 3 precompilado para Apps Script (sustituye al CDN de desarrollo).
// Regenerar con `npm run build:css` tras añadir o cambiar clases.
module.exports = {
  content: ['src/**/*.html', 'src/**/*.gs', '!src/estilos/Tailwind.html'],
  theme: { extend: {} },
  plugins: []
};
