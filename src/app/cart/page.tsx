import { Shell } from "@/components/Shell";
import { CartView } from "./CartView";

export const metadata = { title: "Your cart" };

export default function CartPage() {
  return (
    <Shell>
      <div className="container-x py-10">
        <h1 className="section-title">Your cart</h1>
        <CartView />
      </div>
    </Shell>
  );
}
