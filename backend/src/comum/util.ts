/** Texto de formulário: uma linha, sem espaços repetidos e com tamanho máximo. */
export const limpar = (v: unknown, max = 1000) =>
  (typeof v === "string" || typeof v === "number" ? String(v) : "").replace(/\s+/g, " ").trim().slice(0, max);

/** Número de query string (vazio ou inválido vira undefined). */
export const numero = (v: unknown) => {
  const n = Number(v);
  return v === undefined || v === "" || !Number.isFinite(n) ? undefined : n;
};

export const WHATSAPP = () => (process.env.WHATSAPP_ESSENSE || "551147488349").replace(/\D/g, "");
export const URL_SITE = () => (process.env.SITE_URL || "https://essenseimoveis.vercel.app").replace(/\/$/, "");

/** Pede para o site (Next.js) atualizar as páginas na hora: POST /api/revalidar. */
export async function avisarSite() {
  const token = process.env.REVALIDATE_TOKEN;
  if (!token || !process.env.SITE_URL) return "site não configurado (SITE_URL/REVALIDATE_TOKEN)";
  try {
    const r = await fetch(`${URL_SITE()}/api/revalidar`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10000),
    });
    return r.ok ? "site atualizado" : `site respondeu ${r.status}`;
  } catch (e) {
    return `site não respondeu: ${(e as Error).message}`;
  }
}
