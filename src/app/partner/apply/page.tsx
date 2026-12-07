import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { MultipartForm, Field, FileField } from "@/components/forms/MultipartForm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Restaurant application" };

export default async function PartnerApply() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/partner/apply");
  const existing = await db.restaurant.findFirst({ where: { ownerId: user.id }, orderBy: { createdAt: "desc" } });
  return (
    <Shell>
      <div className="container-x max-w-3xl py-10">
        <h1 className="section-title">Restaurant partner application</h1>
        {existing && existing.status !== "REJECTED" ? (
          <div className="card mt-6 p-6">
            <p>Your application for <b>{existing.name}</b> is <b>{existing.status.toLowerCase()}</b>.</p>
            <Link href="/restaurant-dashboard" className="btn-primary mt-4">Open restaurant dashboard</Link>
          </div>
        ) : (
          <div className="card mt-6 p-6">
            {existing?.status === "REJECTED" && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Your previous application was not approved{existing.rejectionNote ? `: ${existing.rejectionNote}` : "."} You can apply again.</p>}
            <MultipartForm url="/api/partner/apply" submitLabel="Submit application" successHref="/restaurant-dashboard" successText="Our team will verify your documents. You can set up your menu in the restaurant dashboard while you wait.">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Restaurant name" name="name" />
                <Field label="Owner name" name="ownerName" defaultValue={user.name ?? ""} />
                <Field label="Restaurant phone" name="phone" placeholder="01XXXXXXXXX" />
                <Field label="Business email" name="email" type="email" />
                <div className="sm:col-span-2"><Field label="Full address" name="address" /></div>
                <Field label="Area" name="area" placeholder="e.g. Zindabazar" />
                <Field label="Cuisines (comma separated)" name="cuisines" placeholder="Biryani, Bangladeshi, Kebab" />
                <Field label="Latitude" name="lat" type="number" placeholder="24.8967" hint="Open Google Maps, long-press your restaurant and copy the coordinates." />
                <Field label="Longitude" name="lng" type="number" placeholder="91.8717" />
                <Field label="Trade licence number" name="tradeLicenceNo" />
                <Field label="TIN" name="tinNo" required={false} />
                <div className="sm:col-span-2"><Field label="Settlement details (bank name, account name & number, branch / approved MFS merchant)" name="bankDetails" /></div>
                <Field label="Logo image URL" name="logoUrl" type="url" required={false} />
                <Field label="Cover photo URL" name="coverUrl" type="url" required={false} />
                <FileField label="Trade licence (scan/photo)" name="tradeLicence" />
                <FileField label="TIN certificate" name="tinDoc" required={false} />
                <Field label="BFSA food registration / licence number" name="foodLicenceNo" hint="Required from 1 November 2026 under the Food Safety (Registration and Licensing) Regulations, 2026." />
                <FileField label="BFSA registration / licence certificate" name="foodSafety" />
              </div>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="consent" required className="mt-1 accent-brand-600" />
                <span>I confirm the information is accurate, I am authorised to act for this business, and I consent to Sylhet Food verifying these documents. I agree to the <Link href="/terms" className="underline">partner terms</Link>.</span>
              </label>
            </MultipartForm>
          </div>
        )}
      </div>
    </Shell>
  );
}
