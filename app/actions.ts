'use server';

import { SITE } from '@/lib/site';

export type RespostaContato = { ok: boolean; mensagem: string; whats?: string };

const limpar = (v: FormDataEntryValue | null, max = 1000) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * Formulários do site (imóvel, fale conosco, cadastre seu imóvel).
 * Se o CRM estiver configurado (CRM_LEADS_URL + LEADS_API_TOKEN na Vercel), o lead cai direto no funil.
 * Sem CRM, ou se ele não responder, o visitante é levado ao WhatsApp com a mensagem pronta: nenhum contato se perde.
 */
export async function enviarContato(_: RespostaContato | null, form: FormData): Promise<RespostaContato> {
  if (limpar(form.get('site'))) return { ok: true, mensagem: 'Recebemos sua mensagem.' }; // campo escondido: robô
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

  const url = process.env.CRM_LEADS_URL;
  const token = process.env.LEADS_API_TOKEN;
  if (!url || !token) return { ok: true, mensagem: 'Para concluir, envie a mensagem pronta no WhatsApp da Essense.', whats };

  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        nome,
        telefone: telefone || undefined,
        email: email || undefined,
        mensagem: texto || undefined,
        codigo_imovel: codigo || undefined,
        interesse: assunto === 'anunciar' ? 'venda_imovel' : interesse || undefined,
        origem: assunto === 'anunciar' ? 'Site - Cadastre seu imóvel' : codigo ? 'Site - Imóvel' : 'Site - Fale conosco'
      }),
      signal: AbortSignal.timeout(10000),
      cache: 'no-store'
    });
    if (!r.ok) throw new Error(String(r.status));
    return { ok: true, mensagem: 'Recebemos seu contato! Um corretor da Essense vai falar com você em breve.', whats };
  } catch {
    return { ok: true, mensagem: 'Não conseguimos registrar agora. Envie a mensagem pronta no WhatsApp e a gente responde por lá.', whats };
  }
}
