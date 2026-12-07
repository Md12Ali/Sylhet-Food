"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "code" | "name">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const requestCode = () =>
    run(async () => {
      const r = await api<{ devCode?: string }>("/api/auth/otp/request", { body: { phone } });
      setDevCode(r.devCode);
      setStep("code");
    });

  const verify = () =>
    run(async () => {
      const r = await api<{ needsName: boolean }>("/api/auth/otp/verify", { body: { phone, code } });
      if (r.needsName) setStep("name");
      else {
        router.push(next);
        router.refresh();
      }
    });

  const saveName = () =>
    run(async () => {
      await api("/api/account/profile", { method: "PATCH", body: { name } });
      router.push(next);
      router.refresh();
    });

  return (
    <div className="mt-6 space-y-4">
      {step === "phone" && (
        <form onSubmit={(e) => { e.preventDefault(); requestCode(); }} className="space-y-4">
          <div>
            <label className="label" htmlFor="phone">Mobile number</label>
            <div className="flex">
              <span className="grid place-items-center rounded-l-xl border border-r-0 border-black/10 bg-black/[0.03] px-3 text-sm">🇧🇩 +88</span>
              <input id="phone" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" className="input !rounded-l-none" required />
            </div>
          </div>
          <button disabled={busy} className="btn-primary w-full !py-3">{busy ? "Sending…" : "Send verification code"}</button>
        </form>
      )}
      {step === "code" && (
        <form onSubmit={(e) => { e.preventDefault(); verify(); }} className="space-y-4">
          <p className="text-sm text-black/60">We sent a 6-digit code to <b>{phone}</b>.</p>
          {devCode && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              <b>Development mode:</b> SMS is not configured, your code is <span className="font-mono font-bold">{devCode}</span>
            </p>
          )}
          <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="••••••" className="input text-center font-mono text-2xl tracking-[0.5em]" aria-label="Verification code" required />
          <button disabled={busy || code.length !== 6} className="btn-primary w-full !py-3">{busy ? "Verifying…" : "Verify & continue"}</button>
          <button type="button" className="w-full text-sm text-black/50 hover:text-black" onClick={() => setStep("phone")}>Change number</button>
        </form>
      )}
      {step === "name" && (
        <form onSubmit={(e) => { e.preventDefault(); saveName(); }} className="space-y-4">
          <label className="label" htmlFor="name">Your full name</label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} className="input" autoComplete="name" required minLength={2} />
          <button disabled={busy} className="btn-primary w-full !py-3">Finish</button>
        </form>
      )}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}
      <p className="text-xs text-black/45">By continuing you agree to our <a href="/terms" className="underline">Terms</a> and <a href="/privacy" className="underline">Privacy Policy</a>.</p>
    </div>
  );
}
