import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/session';
import { BAD_JSON, jsonError, jsonOk, readJson } from '@/lib/http';
import { getUserFavorites, setUserFavorites } from '@/lib/parking/favorites';

const favoriteSchema = z.object({
  mapId: z.string().uuid(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');

  const favoriteIds = await getUserFavorites(user.id);
  return jsonOk({ favoriteIds });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');

  const body = await readJson(request);
  if (body === BAD_JSON) return jsonError(400, 'INVALID_JSON');

  const parsed = favoriteSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_BODY');
  }

  const { mapId } = parsed.data;
  const current = await getUserFavorites(user.id);

  let updated: string[];
  if (current.includes(mapId)) {
    // Odznacz z ulubionych
    updated = current.filter((id) => id !== mapId);
  } else {
    // Dodaj do ulubionych
    updated = [...current, mapId];
  }

  await setUserFavorites(user.id, updated);
  return jsonOk({ favoriteIds: updated });
}
