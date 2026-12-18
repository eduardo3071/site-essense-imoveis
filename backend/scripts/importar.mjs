// Envia data/imoveis.json e data/equipe.json do site para a API (PUT /admin/imoveis e /admin/equipe).
// Uso (na pasta backend):  API_URL=https://SUA-API.vercel.app ADMIN_API_TOKEN=... npm run importar
// Os imóveis que não estiverem na lista saem do site (publicado = false); nada é apagado.
import { readFile } from "node:fs/promises";

const api = (process.env.API_URL ?? `http://localhost:${process.env.PORT || 4200}`).replace(/\/$/, "");
const token = process.env.ADMIN_API_TOKEN;
if (!token) {
  console.error("Defina ADMIN_API_TOKEN (no .env ou na linha de comando).");
  process.exit(1);
}

async function enviar(rota, arquivo) {
  const dados = JSON.parse(await readFile(new URL(`../../data/${arquivo}`, import.meta.url), "utf8"));
  const r = await fetch(`${api}${rota}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(dados),
  });
  const corpo = await r.text();
  if (!r.ok) throw new Error(`${rota}: ${r.status} ${corpo.slice(0, 300)}`);
  console.log(`${rota}: ${corpo}`);
}

await enviar("/admin/imoveis", "imoveis.json");
await enviar("/admin/equipe", "equipe.json");
