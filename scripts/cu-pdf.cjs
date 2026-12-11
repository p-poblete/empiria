/* global document */
// Genera docs/entrega/GCC_Empiria_CU-00X.pdf desde docs/GCC_Empiria_CU-00X.md (requiere pandoc y pdfunite).
// Uso: EMPIRIA_CHROMIUM_PATH=… node scripts/cu-pdf.cjs
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const { chromium } = require('playwright');
const docs = path.join(__dirname, '../docs');
const css = `@page{size:Letter}
body{font:10.5pt/1.35 "Liberation Serif","Times New Roman",serif;margin:0;color:#000}
.portada{break-after:page;text-align:right;font-family:"Liberation Sans",Arial,sans-serif;font-weight:bold;padding-top:60mm}
.portada .u{border-top:1px solid;border-bottom:1px solid;padding:5mm 0;font-size:15pt}.portada p{margin:9mm 0 0;font-size:20pt}.portada .c{font-size:16pt;margin-top:4mm}
h1,h2,h3,h4{font-family:"Liberation Sans",Arial,sans-serif;break-after:avoid;margin:5mm 0 2.5mm}
h1{font-size:18pt;text-align:center}h2{font-size:14pt}h3{font-size:11.5pt}h4{font-size:10.5pt}
p{text-align:justify;margin:2mm 0}li{margin:1mm 0}
table{width:100%;border-collapse:collapse;table-layout:fixed;margin:2mm 0 4mm}
th,td{border:.75px solid #000;padding:1.3mm 2mm;text-align:left;vertical-align:top;overflow-wrap:anywhere}
th{background:#f2f2f2;text-transform:uppercase}tr{break-inside:avoid}thead{display:table-header-group}`;
const pie = t => `<div style="font:8pt Liberation Sans;width:100%;margin:0 20mm;display:flex;justify-content:space-between">${t}</div>`;
(async () => {
  const salida = path.join(docs, 'entrega'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cu-'));
  fs.mkdirSync(salida, { recursive: true });
  const navegador = await chromium.launch({ executablePath: process.env.EMPIRIA_CHROMIUM_PATH || undefined });
  for (const f of fs.readdirSync(docs).filter(n => /^GCC_Empiria_CU-\d{3}\.md$/.test(n)).sort()) {
    const md = path.join(docs, f), titulo = /^# (.+)$/m.exec(fs.readFileSync(md, 'utf8'))[1];
    const cuerpo = execFileSync('pandoc', ['-f', 'markdown-smart+lists_without_preceding_blankline', '-t', 'html', md], { encoding: 'utf8' })
      .replace(/<colgroup>[\s\S]*?<\/colgroup>/g, '').replace(/<h1[\s\S]*?<\/h1>/, '<h1>Caso de uso: ' + titulo.replace(/^CU-\d+: /, '') + '</h1>');
    const p = await navegador.newPage();
    await p.setContent(`<html lang="es"><head><meta charset="utf-8"><title>${titulo}</title><style>${css}</style></head><body><div class="portada"><div class="u">UNIVERSIDAD LA SALLE</div><p>SIS-INVESTIGACIÓN</p><p class="c">${titulo}</p></div>${cuerpo}</body></html>`);
    await p.evaluate(() => document.querySelectorAll('table').forEach(t => {
      const th = [...t.querySelectorAll('th')], cab = th.map(x => x.textContent);
      const anchos = cab[1] && /^SISTEMA$/i.test(cab[1]) ? [45, 55] : th.length === 2 ? (cab[0] === 'ID' ? [16, 84] : [28, 72]) : th.length === 4 ? [24, 21, 22, 33] : [];
      if (th.length === 4) t.style.fontSize = '8.5pt';
      if (t.rows.length <= 6) t.style.breakInside = 'avoid';
      th.forEach((x, i) => { if (anchos[i]) x.style.width = anchos[i] + '%'; });
    }));
    const base = path.join(tmp, f), destino = path.join(salida, f.replace(/md$/, 'pdf'));
    const margin = { top: '25mm', bottom: '20mm', left: '20mm', right: '20mm' };
    await p.pdf({ path: base + '1.pdf', format: 'Letter', margin, pageRanges: '1' });
    await p.pdf({ path: base + '2.pdf', format: 'Letter', margin, pageRanges: '2-', printBackground: true, displayHeaderFooter: true,
      headerTemplate: `<div style="font:8pt Liberation Sans;width:100%;margin:0 20mm;border:.75px solid"><div style="padding:1mm 2mm;border-bottom:.75px solid">Universidad La Salle</div><div style="padding:1mm 2mm">${titulo}</div></div>`,
      footerTemplate: pie('<span>Confidencial</span><span>Universidad La Salle, 2026</span><span>Página <span class="pageNumber"></span></span>') });
    execFileSync('pdfunite', [base + '1.pdf', base + '2.pdf', destino]);
    await p.close();
    console.log(destino);
  }
  await navegador.close();
  fs.rmSync(tmp, { recursive: true });
})();
