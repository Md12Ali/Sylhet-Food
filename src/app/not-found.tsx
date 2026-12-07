import Link from "next/link";
import { Shell } from "@/components/Shell";

export default function NotFound() {
  return (
    <Shell>
      <div className="container-x grid min-h-[60vh] place-items-center text-center">
        <div>
          <p className="text-6xl">🍽️</p>
          <h1 className="mt-4 font-display text-3xl font-extrabold">Page not found</h1>
          <p className="mt-2 text-black/55">This page isn't on the menu.</p>
          <Link href="/" className="btn-primary mt-6">Back to home</Link>
        </div>
      </div>
    </Shell>
  );
}
