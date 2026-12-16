// Envia os imóveis e a equipe de data/*.json para o Supabase do site.
//
//   npm run dados -- "C:\caminho\Backup-Essense"   (gera data/*.json a partir de um backup novo do Kenlo)
//   npm run enviar                                  (grava no Supabase)
//
// Precisa no .env.local: SUPABASE_URL e SUPABASE_SECRET_KEY (Project Settings → API Keys → Secret key).
// Imóveis que não estão mais no arquivo ficam com publicado = false (somem do site, mas não são apagados).

import fs from 'node:fs';
import { linhaEquipe, linhaImovel } from './linhas-supabase.mjs';

const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/$/, '');
const chave = process.env.SUPABASE_SECRET_KEY;
if (!url || !chave) {
  console.error('Faltam SUPABASE_URL e SUPABASE_SECRET_KEY no .env.local.');
  process.exit(1);
}
const cab = { apikey: chave, 'Content-Type': 'application/json' };

async function api(caminho, opcoes) {
  const r = await fetch(`${url}/rest/v1/${caminho}`, { ...opcoes, headers: { ...cab, ...opcoes?.headers } });
  if (!r.ok) throw new Error(`${caminho.split('?')[0]}: ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json().catch(() => null);
}

const imoveis = JSON.parse(fs.readFileSync('data/imoveis.json', 'utf8')).map(linhaImovel);
const equipe = JSON.parse(fs.readFileSync('data/equipe.json', 'utf8')).map(linhaEquipe);

for (let n = 0; n < imoveis.length; n += 100) {
  await api('imoveis?on_conflict=codigo', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(imoveis.slice(n, n + 100))
  });
}
const publicados = await api('imoveis?select=codigo&publicado=is.true&limit=10000');
const noArquivo = new Set(imoveis.map((i) => i.codigo));
const sair = publicados.map((r) => r.codigo).filter((c) => !noArquivo.has(c));
for (let n = 0; n < sair.length; n += 100) {
  const lista = sair.slice(n, n + 100).map((c) => `"${c.replace(/"/g, '')}"`).join(',');
  await api(`imoveis?codigo=in.(${lista})`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ publicado: false }) });
}

await api('equipe?on_conflict=nome', {
  method: 'POST',
  headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  body: JSON.stringify(equipe.map((p) => ({ ...p, ativo: true })))
});

console.log(`${imoveis.length} imóveis enviados, ${sair.length} retirados do site e ${equipe.length} pessoas na equipe.`);
console.log('O site mostra as mudanças em até 5 minutos.');
