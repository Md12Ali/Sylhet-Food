import { AdminShell, loadAdmin } from "../shared";
import { JsonAction } from "@/components/forms/JsonAction";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Reviews() {
  await loadAdmin();
  const reviews = await db.review.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { user: { select: { name: true, phone: true } }, restaurant: { select: { name: true } }, order: { select: { code: true } } } });
  return (
    <AdminShell active="/admin/reviews">
      <h1 className="text-2xl font-extrabold">Review moderation</h1>
      <p className="text-sm text-black/55">Only customers with completed orders can review, once per order. Hide abusive or irrelevant reviews; never edit them.</p>
      <div className="card mt-6 overflow-x-auto">
        <table className="table">
          <thead><tr><th>Restaurant</th><th>Customer</th><th>Ratings</th><th>Comment</th><th>Status</th><th /></tr></thead>
          <tbody>
            {reviews.map((r) => (
              <tr key={r.id}>
                <td>{r.restaurant.name}<span className="block text-xs text-black/45">{r.order.code}</span></td>
                <td>{r.user.name}<span className="block text-xs text-black/45">{r.user.phone}</span></td>
                <td className="whitespace-nowrap text-xs">Food {r.foodRating} · Service {r.serviceRating}{r.deliveryRating && ` · Delivery ${r.deliveryRating}`}{r.riderRating && ` · Rider ${r.riderRating}`}</td>
                <td className="max-w-md">{r.comment}</td>
                <td>{r.status}</td>
                <td><JsonAction url={`/api/admin/reviews/${r.id}`} body={{ status: r.status === "VISIBLE" ? "HIDDEN" : "VISIBLE" }} label={r.status === "VISIBLE" ? "Hide" : "Show"} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
