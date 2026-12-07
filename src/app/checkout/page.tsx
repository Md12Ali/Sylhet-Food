import { Shell } from "@/components/Shell";
import { CheckoutForm } from "./CheckoutForm";
import { requireUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { bkashEnabled } from "@/lib/bkash";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const user = await requireUser().catch(() => null);
  if (!user) redirect("/login?next=/checkout");
  const addresses = await db.customerAddress.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
  return (
    <Shell>
      <div className="container-x py-10">
        <h1 className="section-title">Checkout</h1>
        <CheckoutForm
          user={{ name: user.name ?? "", phone: user.phone.replace("+88", "") }}
          addresses={addresses.map((a) => ({ id: a.id, label: a.label, line1: a.line1, area: a.area, lat: a.lat, lng: a.lng, instructions: a.instructions }))}
          bkashAvailable={bkashEnabled()}
          bkashSandbox={process.env.BKASH_MODE === "sandbox"}
        />
      </div>
    </Shell>
  );
}
