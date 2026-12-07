import { Shell } from "@/components/Shell";
import { LoginForm } from "./LoginForm";
import { safeNext } from "@/lib/http";

export const metadata = { title: "Log in" };

export default function LoginPage({ searchParams }: { searchParams: { next?: string } }) {
  return (
    <Shell>
      <div className="container-x grid min-h-[70vh] place-items-center py-12">
        <div className="card w-full max-w-md p-7">
          <h1 className="font-display text-3xl font-extrabold">Welcome</h1>
          <p className="mt-1 text-sm text-black/55">Log in or create an account with your Bangladesh mobile number.</p>
          <LoginForm next={safeNext(searchParams.next, "/")} />
        </div>
      </div>
    </Shell>
  );
}
