import { route, json } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const u = await getCurrentUser();
  if (!u) return json({ user: null });
  return json({ user: { id: u.id, name: u.name, phone: u.phone, email: u.email, role: u.role, adminRole: u.adminRole, locale: u.locale } });
});
