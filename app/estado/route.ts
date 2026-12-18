import { URL_API, usaApi, usaSupabase } from '@/lib/dados';

export const dynamic = 'force-dynamic';

/** Diagnóstico público: de onde o site está lendo os dados (só diz se está configurado, nunca os valores). */
export async function GET() {
  let api = 'sem SITE_API_URL';
  if (usaApi) {
    try {
      const r = await fetch(`${URL_API}/saude`, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
      const d = (await r.json()) as { banco?: string; imoveis_publicados?: number };
      api = r.ok ? `ok, banco: ${d.banco}, imóveis publicados: ${d.imoveis_publicados ?? '?'}` : `respondeu ${r.status}`;
    } catch (e) {
      api = `não respondeu: ${(e as Error).message}`;
    }
  }
  return Response.json({
    fonte: usaApi ? 'API do site (NestJS)' : usaSupabase ? 'Supabase direto' : 'nenhuma (configure SITE_API_URL)',
    SITE_API_URL: usaApi ? `definida (${new URL(URL_API).host})` : 'não definida',
    api,
    versao: (process.env.VERCEL_GIT_COMMIT_SHA ?? 'local').slice(0, 7)
  });
}
