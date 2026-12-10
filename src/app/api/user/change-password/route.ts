import { z } from 'zod';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { getCurrentUser } from '@/lib/auth/session';
import { BAD_JSON, jsonError, jsonOk, readJson } from '@/lib/http';
import { db } from '@/lib/prisma/db';

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Obecne hasło jest wymagane'),
  newPassword: z.string().min(8, 'Nowe hasło musi mieć co najmniej 8 znaków').max(72),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');

  const body = await readJson(request);
  if (body === BAD_JSON) return jsonError(400, 'INVALID_JSON');

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_BODY', undefined, z.treeifyError(parsed.error));
  }

  const { currentPassword, newPassword } = parsed.data;

  // Pobieramy aktualne hasło z bazy
  const dbUser = await db.orm.public.User
    .select('id', 'password')
    .where({ id: user.id })
    .first();

  if (!dbUser) return jsonError(404, 'USER_NOT_FOUND');

  // Weryfikujemy stare hasło
  const isValid = await verifyPassword(currentPassword, dbUser.password);
  if (!isValid) {
    return jsonError(400, 'WRONG_CURRENT_PASSWORD', 'Aktualne hasło jest nieprawidłowe.');
  }

  // Hashujemy i zapisujemy nowe hasło
  const newHash = await hashPassword(newPassword);
  await db.orm.public.User.where({ id: user.id }).update({
    password: newHash,
  });

  return jsonOk({ ok: true, message: 'Hasło zostało pomyślnie zmienione.' });
}
