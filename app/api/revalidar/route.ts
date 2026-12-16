import { revalidatePath, revalidateTag } from 'next/cache';
import { TAG_DADOS } from '@/lib/dados';

/**
 * Atualiza o site na hora depois de mudar algo no Supabase (sem esperar os 5 minutos).
 *   POST /api/revalidar   com o cabeçalho  Authorization: Bearer <REVALIDATE_TOKEN>
 */
export async function POST(req: Request) {
  const token = process.env.REVALIDATE_TOKEN;
  if (!token || req.headers.get('authorization') !== `Bearer ${token}`) return Response.json({ ok: false }, { status: 401 });
  revalidateTag(TAG_DADOS);
  revalidatePath('/', 'layout');
  return Response.json({ ok: true, atualizado: new Date().toISOString() });
}
