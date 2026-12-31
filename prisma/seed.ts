import "dotenv/config";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password-hash";

const email = (process.env.SEED_ADMIN_EMAIL || "admin@example.church").trim().toLowerCase();
const name = process.env.SEED_ADMIN_NAME || "Church Administrator";
const password = process.env.SEED_ADMIN_PASSWORD || "";

async function main() {
  if (!password || password.length < 10) throw new Error("Set SEED_ADMIN_PASSWORD to at least 10 characters");
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Administrator already exists: ${email}. No changes made.`);
    return;
  }
  const admin = await db.user.create({
    data: { email, name, role: "CHURCH_ADMIN", passwordHash: await hashPassword(password), mustChangePassword: true },
  });
  console.log(`Created church administrator: ${admin.email}`);
  console.log("Change the initial password immediately after the first sign-in.");
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(async () => { await db.$disconnect(); });
