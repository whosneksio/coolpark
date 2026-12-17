import { db } from '@/lib/prisma/db';

async function checkAdmin() {
  const user = await db.orm.public.User.where({ email: 'admin@coolpark.pl' }).first();
  console.log('User w bazie:', user);
  process.exit(0);
}

checkAdmin().catch((err) => {
  console.error(err);
  process.exit(1);
});
