import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { DashShell } from "@/components/dashboard/DashShell";

const NAV: [string, string][] = [
  ["/admin", "Overview"],
  ["/admin/orders", "Orders"],
  ["/admin/restaurants", "Restaurants"],
  ["/admin/riders", "Riders"],
  ["/admin/customers", "Customers"],
  ["/admin/finance", "Finance"],
  ["/admin/marketing", "Marketing"],
  ["/admin/zones", "Delivery zones"],
  ["/admin/support", "Support"],
  ["/admin/reviews", "Reviews"],
  ["/admin/settings", "Settings"],
  ["/admin/audit", "Audit log"],
];

export async function loadAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "ADMIN") redirect("/");
  return user;
}

export function AdminShell({ active, children }: { active: string; children: React.ReactNode }) {
  return (
    <DashShell title="Super admin" nav={NAV} active={active}>
      {children}
    </DashShell>
  );
}

export function Filters({ children }: { children: React.ReactNode }) {
  return <form className="mt-4 flex flex-wrap items-end gap-2 [&_.input]:!w-auto [&_.input]:!py-2">{children}<button className="btn-primary btn-sm !py-2.5">Filter</button></form>;
}
