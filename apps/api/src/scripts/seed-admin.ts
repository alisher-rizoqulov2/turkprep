import dataSource from '../data-source';
import { hashPassword } from '../common/password';
import { User } from '../entities/user.entity';

/** Birinchi super adminni .env dagi ma'lumot bilan yaratadi. Mavjud bo'lsa tegmaydi. */
async function main() {
  const login = process.env.SUPER_ADMIN_LOGIN?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD ?? '';
  if (!login || login.includes('.') || password.length < 12) {
    throw new Error("SUPER_ADMIN_LOGIN (nuqtasiz) va kamida 12 belgili SUPER_ADMIN_PASSWORD kerak");
  }
  await dataSource.initialize();
  const repo = dataSource.getRepository(User);
  if (await repo.existsBy({ login })) {
    console.log('Super admin allaqachon bor');
  } else {
    await repo.save(repo.create({
      login, passwordHash: await hashPassword(password), fullName: 'Super admin', role: 'super_admin', centerId: null,
    }));
    console.log('Super admin yaratildi');
  }
  await dataSource.destroy();
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
