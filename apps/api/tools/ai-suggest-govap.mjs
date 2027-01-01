#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {suggestPlaceDraft} from '../dist/aiSuggest.js';

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) out[argv[i].slice(2)] = argv[++i] ?? '';
  return out;
}

export async function runGovapAiBatch({catalogPath, outPath, limit = 25, baseUrl, model}) {
  const catFile = catalogPath
    ? path.resolve(catalogPath)
    : path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../web/govap-pages/v1/catalog');
  const targetOut = path.resolve(outPath || path.join(path.dirname(catFile), 'ai-drafts.json'));
  const data = JSON.parse(fs.readFileSync(catFile, 'utf8'));
  const places = (data.places || []).filter(p => p.area === 'Gò Vấp').slice(0, Math.max(1, Number(limit) || 25));
  const rows = fs.existsSync(targetOut) ? JSON.parse(fs.readFileSync(targetOut, 'utf8')) : {};
  const save = () => {
    fs.writeFileSync(targetOut + '.tmp', JSON.stringify(rows, null, 2), {mode: 0o600});
    fs.renameSync(targetOut + '.tmp', targetOut);
  };
  let generated = 0, skipped = 0, errors = 0;
  for (const p of places) {
    if (rows[p.id]?.status === 'draft' && !rows[p.id].error) { skipped++; continue; }
    const notes = (p.videoCards || []).map(v => (v.note ?? '').trim().slice(0, 300)).filter(Boolean).slice(0, 15);
    try {
      const draft = await suggestPlaceDraft({
        brand_name: p.brandName || p.name,
        branch_label: p.branchLabel || '',
        category: p.category,
        address: p.address,
        notes,
        price_min_vnd: p.priceMinVnd ?? null,
        price_max_vnd: p.priceMaxVnd ?? null,
      }, {baseUrl, model});
      rows[p.id] = {placeId: p.id, name: p.name, ...draft, generatedAt: new Date().toISOString()};
      generated++;
    } catch (err) {
      rows[p.id] = {placeId: p.id, name: p.name, status: 'error', error: err.message};
      errors++;
    }
    save();
  }
  save();
  return {outPath: targetOut, total: places.length, generated, skipped, errors};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = parseArgs(process.argv.slice(2));
  runGovapAiBatch({catalogPath: args.catalog, outPath: args.out, limit: args.limit, baseUrl: args.ollama, model: args.model})
    .then(res => console.log(JSON.stringify(res, null, 2)))
    .catch(err => { console.error('Lỗi:', err.message); process.exitCode = 1; });
}
