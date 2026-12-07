import { notFound, redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { OrderTracker } from "@/components/order/OrderTracker";
import { getCurrentUser } from "@/lib/auth";
import { loadOrderForViewer } from "@/server/orderView";
import { ApiError } from "@/lib/api";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your order" };

export default async function OrderPage({ params, searchParams }: { params: { id: string }; searchParams: { payment?: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/orders/${params.id}`);
  let view;
  try {
    view = await loadOrderForViewer(params.id, user);
  } catch (e) {
    if (e instanceof ApiError) notFound();
    throw e;
  }
  return (
    <Shell>
      <div className="container-x py-8">
        {searchParams.payment === "failed" && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Your bKash payment was not completed. No money was taken. You can place the order again with Cash on Delivery or try bKash again.</p>}
        {searchParams.payment === "cancelled" && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">You cancelled the bKash payment. Your order was not placed.</p>}
        {searchParams.payment === "success" && <p className="mb-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-800">Payment confirmed by bKash. Thank you!</p>}
        <OrderTracker initial={JSON.parse(JSON.stringify(view.order))} viewer={view.viewer} />
      </div>
    </Shell>
  );
}
