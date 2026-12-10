import { jsonOk } from '@/lib/http';
import { db } from '@/lib/prisma/db';

export async function GET() {
  const maps = await db.orm.public.ParkingMap
    .include('spots', (spots) => spots.select('id', 'label', 'isAvailable'))
    .all();

  return jsonOk({ maps });
}
