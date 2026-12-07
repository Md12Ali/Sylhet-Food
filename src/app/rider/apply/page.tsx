import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { MultipartForm, Field, FileField } from "@/components/forms/MultipartForm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rider application" };

export default async function RiderApply() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/rider/apply");
  const rider = await db.rider.findUnique({ where: { userId: user.id } });
  return (
    <Shell>
      <div className="container-x max-w-3xl py-10">
        <h1 className="section-title">Rider application</h1>
        {rider ? (
          <div className="card mt-6 p-6">
            <p>Your rider application is <b>{rider.status.toLowerCase()}</b>.</p>
            {rider.status === "APPROVED" && <Link href="/rider/dashboard" className="btn-primary mt-4">Open rider dashboard</Link>}
          </div>
        ) : user.role !== "CUSTOMER" ? (
          <p className="card mt-6 p-6 text-sm">This account already has a restaurant or admin role. Please apply with a separate mobile number.</p>
        ) : (
          <div className="card mt-6 p-6">
            <MultipartForm url="/api/rider/apply" submitLabel="Submit application" successHref="/" successText="We'll review your documents and notify you by SMS once your account is approved.">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name (as on NID)" name="fullName" defaultValue={user.name ?? ""} />
                <Field label="NID number" name="nidNumber" hint="Only the last 4 digits are stored in our database; the scan is kept in private storage." />
                <div className="sm:col-span-2"><Field label="Present address" name="address" /></div>
                <div>
                  <label className="label" htmlFor="vehicleType">Vehicle</label>
                  <select id="vehicleType" name="vehicleType" className="input">
                    <option value="BICYCLE">Bicycle</option>
                    <option value="MOTORBIKE">Motorbike</option>
                    <option value="SCOOTER">Scooter</option>
                    <option value="WALKING">On foot</option>
                  </select>
                </div>
                <Field label="Vehicle registration no." name="registrationNo" required={false} />
                <Field label="Driving licence no." name="licenceNo" required={false} />
                <div />
                <FileField label="Profile photo" name="photo" />
                <FileField label="NID front" name="nidFront" />
                <FileField label="NID back" name="nidBack" />
                <FileField label="Driving licence (motorbike/scooter)" name="licenceDoc" required={false} />
                <FileField label="Vehicle registration (motorbike/scooter)" name="regDoc" required={false} />
              </div>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="consent" required className="mt-1 accent-brand-600" />
                <span>I consent to Sylhet Food collecting and verifying my identity documents for rider onboarding, and to location tracking only while I am online for deliveries. See the <Link href="/privacy" className="underline">Privacy Policy</Link>.</span>
              </label>
            </MultipartForm>
          </div>
        )}
      </div>
    </Shell>
  );
}
