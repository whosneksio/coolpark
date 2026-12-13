import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/session';
import { BAD_JSON, jsonError, jsonOk, readJson } from '@/lib/http';
import { hasActiveUserSubscription } from '@/lib/parking/subscription';
import { db } from '@/lib/prisma/db';

const vehicleSchema = z.object({
  name: z.string().trim().min(1, 'Nazwa pojazdu jest wymagana').max(50),
  licensePlate: z
    .string()
    .trim()
    .min(2, 'Numer rejestracyjny musi mieć min. 2 znaki')
    .max(15)
    .toUpperCase(),
});

// Pobieranie listy pojazdów zalogowanego użytkownika
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');

  const vehicles = await db.orm.public.Vehicle
    .where({ userId: user.id })
    .all();

  return jsonOk({ vehicles });
}

// Dodawanie nowego pojazdu
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');

  const hasActiveSubscription = await hasActiveUserSubscription(user.id);
  if (!hasActiveSubscription) {
    const existingVehicles = await db.orm.public.Vehicle
      .where({ userId: user.id })
      .all();
    if (existingVehicles.length >= 1) {
      return jsonError(
        403,
        'VEHICLE_LIMIT_REACHED',
        'Bez aktywnej subskrypcji możesz mieć maksymalnie 1 pojazd. Aktywuj subskrypcję, aby dodać więcej aut.',
      );
    }
  }

  const body = await readJson(request);
  if (body === BAD_JSON) return jsonError(400, 'INVALID_JSON');

  const parsed = vehicleSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_BODY', undefined, z.treeifyError(parsed.error));
  }

  const vehicle = await db.orm.public.Vehicle.create({
    userId: user.id,
    name: parsed.data.name,
    licensePlate: parsed.data.licensePlate,
  });

  return jsonOk({ vehicle }, 201);
}
