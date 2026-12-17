import { revalidatePath } from 'next/cache';
import { destroySession } from '@/lib/auth/session';
import { jsonOk } from '@/lib/http';

export async function POST() {
  await destroySession();
  revalidatePath('/', 'layout');

  return jsonOk({ ok: true });
}
