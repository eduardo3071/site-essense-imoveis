'use server';

import { CHAVE_SUPABASE, URL_API, URL_SUPABASE, usaApi, usaSupabase } from '@/lib/dados';
import { headers } from 'next/headers';
import { SITE } from '@/lib/site';

export type RespostaContato = { ok: boolean; mensagem: string; whats?: string };

const limpar = (v: FormDataEntryValue | null, max = 1000) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * Formulários do site (imóvel, fale conosco, cadastre seu imóvel).
 * Cada contato é gravado na tabela "leads" do Supabase e, se o CRM estiver configurado, cai direto no funil.
 * O visitante sempre recebe também o link do WhatsApp com a mensagem pronta: nenhum contato se perde.
 */
export async function enviarContato(_: RespostaContato | null, form: FormData): Promise<RespostaContato> {
  if (limpar(form.get('site'))) return { ok: true, mensagem: 'Recebemos sua mensagem.' }; // campo escondido: robô
  if (usaApi) {
    const r = await enviarPelaApi(form);
    if (r) return r;
    // API fora do ar: segue pelo caminho antigo (CRM + Supabase) para não perder o contato.
  }
  const nome = limpar(form.get('nome'), 120);
  const telefone = limpar(form.get('telefone'), 40);
  const email = limpar(form.get('email'), 160);
  const mensagem = limpar(form.get('mensagem'), 1500);
  const assunto = limpar(form.get('assunto'), 60) || 'contato';
  const codigo = limpar(form.get('codigo'), 30);
  const interesse = limpar(form.get('interesse'), 20);
  const extras = ['tipoImovel', 'finalidade', 'bairroImovel', 'valorPretendido']
    .map((k) => [k, limpar(form.get(k), 200)] as const)
    .filter(([, v]) => v);

  if (!nome) return { ok: false, mensagem: 'Escreva o seu nome.' };
  if (telefone.replace(/\D/g, '').length < 10 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return { ok: false, mensagem: 'Informe um telefone com DDD ou um e-mail válido para a gente responder.' };
  if (form.get('aceite') !== 'on') return { ok: false, mensagem: 'Marque que concorda em ser contatado pela Essense.' };

  const rotulos: Record<string, string> = { tipoImovel: 'Tipo', finalidade: 'Quer', bairroImovel: 'Bairro/cidade', valorPretendido: 'Valor pretendido' };
  const texto = [
    mensagem,
    ...extras.map(([k, v]) => `${rotulos[k]}: ${v}`),
    codigo && `Imóvel ${codigo}: ${SITE.url}/imoveis?codigo=${codigo}`
  ]
    .filter(Boolean)
    .join('\n');
  const whats = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(
    `Olá! Sou ${nome}.${codigo ? ` Tenho interesse no imóvel ${codigo}.` : ''}${assunto === 'anunciar' ? ' Quero anunciar meu imóvel com a Essense.' : ''}\n${texto}`
  )}`;

  const origem = assunto === 'anunciar' ? 'Site - Cadastre seu imóvel' : codigo ? 'Site - Imóvel' : 'Site - Fale conosco';
  const lead = {
    nome,
    telefone: telefone || undefined,
    email: email || undefined,
    mensagem: texto || undefined,
    codigo_imovel: codigo || undefined,
    interesse: assunto === 'anunciar' ? 'venda_imovel' : interesse || undefined,
    origem
  };

  const noCrm = await enviarAoCrm(lead);
  const salvo = await salvarNoSupabase({ ...lead, assunto, enviado_crm: noCrm });
  if (noCrm || salvo) return { ok: true, mensagem: 'Recebemos seu contato! Um corretor da Essense vai falar com você em breve.', whats };
  if (!process.env.CRM_LEADS_URL && !usaSupabase) return { ok: true, mensagem: 'Para concluir, envie a mensagem pronta no WhatsApp da Essense.', whats };
  return { ok: true, mensagem: 'Não conseguimos registrar agora. Envie a mensagem pronta no WhatsApp e a gente responde por lá.', whats };
}

const CAMPOS = ['nome', 'telefone', 'email', 'mensagem', 'assunto', 'codigo', 'interesse', 'tipoImovel', 'finalidade', 'bairroImovel', 'valorPretendido'];

/** API do site (backend/): ela valida, grava o contato, manda ao CRM e devolve o link do WhatsApp. */
async function enviarPelaApi(form: FormData): Promise<RespostaContato | null> {
  const corpo: Record<string, string | boolean> = { aceite: form.get('aceite') === 'on' };
  for (const k of CAMPOS) {
    const v = limpar(form.get(k), 1500);
    if (v) corpo[k] = v;
  }
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? h.get('x-real-ip') ?? '').split(',')[0].trim();
  try {
    const r = await fetch(`${URL_API}/contatos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(ip ? { 'X-Cliente-IP': ip } : {}) },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(20000),
      cache: 'no-store'
    });
    if (r.status === 429) return { ok: false, mensagem: 'Muitos envios seguidos. Tente de novo em alguns minutos ou chame no WhatsApp.' };
    if (!r.ok) return null;
    const d = (await r.json()) as RespostaContato;
    return { ok: d.ok, mensagem: d.mensagem, whats: d.whats };
  } catch {
    return null;
  }
}

type Lead = { nome: string; telefone?: string; email?: string; mensagem?: string; codigo_imovel?: string; interesse?: string; origem: string };

/** CRM (opcional): CRM_LEADS_URL + LEADS_API_TOKEN na Vercel colocam o lead direto no funil. */
async function enviarAoCrm(lead: Lead) {
  const url = process.env.CRM_LEADS_URL;
  const token = process.env.LEADS_API_TOKEN;
  if (!url || !token) return false;
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(lead),
      signal: AbortSignal.timeout(10000),
      cache: 'no-store'
    });
    return r.ok;
  } catch {
    return false;
  }
}

/** Supabase do site: tabela "leads" (o visitante só consegue inserir; ninguém lê pela API). */
async function salvarNoSupabase(lead: Lead & { assunto: string; enviado_crm: boolean }) {
  if (!usaSupabase) return false;
  try {
    const r = await fetch(`${URL_SUPABASE}/rest/v1/leads`, {
      method: 'POST',
      headers: { apikey: CHAVE_SUPABASE, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(lead),
      signal: AbortSignal.timeout(10000),
      cache: 'no-store'
    });
    return r.ok;
  } catch {
    return false;
  }
}
