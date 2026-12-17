import { hashPassword } from '@/lib/auth/password';
import { db } from '@/lib/prisma/db';

async function seedUser() {
  const email = 'user@coolpark.pl';
  const password = 'UserPassword123!';
  const name = 'Jan Kowalski';

  console.log(`Tworzenie/aktualizacja konta zwykłego użytkownika: ${email}...`);

  const passwordHash = await hashPassword(password);

  const existing = await db.orm.public.User.where({ email }).first();

  let userId: string;

  if (existing) {
    await db.orm.public.User.where({ id: existing.id }).update({
      password: passwordHash,
      isAdmin: false,
      emailVerified: true,
      role: 'user',
    });
    userId = existing.id;
    console.log(`Konto ${email} już istniało i zostało zaktualizowane.`);
  } else {
    const created = await db.orm.public.User.create({
      email,
      password: passwordHash,
      name,
      isAdmin: false,
      emailVerified: true,
      role: 'user',
    });
    userId = created.id;
    console.log(`Utworzono nowe konto użytkownika: ${email}`);
  }

  // Dodajemy też przykładowe auto dla tego użytkownika
  const existingVeh = await db.orm.public.Vehicle.where({ userId }).first();
  if (!existingVeh) {
    await db.orm.public.Vehicle.create({
      userId,
      name: 'Skoda Octavia',
      licensePlate: 'WA 88990',
    });
    console.log('Dodano przykładowy pojazd: Skoda Octavia (WA 88990)');
  }

  console.log('---');
  console.log('LOGIN: ' + email);
  console.log('HASŁO: ' + password);
  process.exit(0);
}

seedUser().catch((err) => {
  console.error('Błąd podczas tworzenia użytkownika:', err);
  process.exit(1);
});
