import { AdminShell, loadAdmin } from "../shared";
import { JsonForm } from "@/components/forms/JsonAction";
import { getSettings } from "@/lib/settings";
import { env } from "@/lib/env";
import { bkashEnabled } from "@/lib/bkash";

export const dynamic = "force-dynamic";

export default async function Settings() {
  const admin = await loadAdmin();
  const s = await getSettings();
  const canEdit = admin.adminRole === "SUPER_ADMIN";
  const n = (name: keyof typeof s, label: string, step = "any") => (
    <div>
      <label className="label">{label}</label>
      <input name={name} type="number" step={step} defaultValue={String(s[name])} className="input" disabled={!canEdit} />
    </div>
  );
  return (
    <AdminShell active="/admin/settings">
      <h1 className="text-2xl font-extrabold">System settings</h1>
      {!canEdit && <p className="mt-2 text-sm text-amber-700">Only super admins can change settings.</p>}
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="card p-5">
          <JsonForm
            url="/api/admin/settings"
            numberFields={["serviceChargeRate", "serviceChargeCapBdt", "riderBaseBdt", "riderPerKmBdt", "defaultCommissionRate", "assignmentOfferSeconds", "assignmentMaxPickupKm", "bkashGatewayFeePercent"]}
            boolFields={["autoAssign", "maintenanceMode"]}
            className="grid gap-4 sm:grid-cols-2"
          >
            <h2 className="font-bold sm:col-span-2">Commission & charges</h2>
            {n("defaultCommissionRate", "Default commission % (new restaurants)")}
            {n("serviceChargeRate", "Service charge % (0 = none)")}
            {n("serviceChargeCapBdt", "Service charge cap ৳ (0 = no cap)")}
            {n("bkashGatewayFeePercent", "bKash gateway fee % (from merchant agreement)")}
            <h2 className="mt-2 font-bold sm:col-span-2">Rider pay & dispatch</h2>
            {n("riderBaseBdt", "Rider pay per delivery ৳")}
            {n("riderPerKmBdt", "Rider pay per extra km ৳")}
            {n("assignmentOfferSeconds", "Offer timeout (seconds)", "1")}
            {n("assignmentMaxPickupKm", "Max rider distance to restaurant (km)")}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="autoAssign" defaultChecked={s.autoAssign} disabled={!canEdit} className="accent-brand-600" /> Automatic rider assignment</label>
            <h2 className="mt-2 font-bold sm:col-span-2">Support & site</h2>
            <div><label className="label">Support phone</label><input name="supportPhone" defaultValue={s.supportPhone} className="input" disabled={!canEdit} /></div>
            <div><label className="label">Support email</label><input name="supportEmail" defaultValue={s.supportEmail} className="input" disabled={!canEdit} /></div>
            <div className="sm:col-span-2"><label className="label">Homepage banner (blank = hidden)</label><input name="homepageBanner" defaultValue={s.homepageBanner} className="input" disabled={!canEdit} /></div>
            <label className="flex items-center gap-2 text-sm text-red-700"><input type="checkbox" name="maintenanceMode" defaultChecked={s.maintenanceMode} disabled={!canEdit} className="accent-red-600" /> Maintenance mode (blocks new orders)</label>
          </JsonForm>
        </div>
        <div className="card h-fit space-y-2 p-5 text-sm">
          <h2 className="font-bold">Integrations</h2>
          <p>bKash: <b>{env.bkashMode}</b> {bkashEnabled() ? "· credentials set ✓" : "· not available at checkout"}</p>
          <p>SMS: <b>{process.env.SMS_API_URL ? "configured" : "not configured"}</b></p>
          <p>OTP dev mode: <b>{env.otpDevMode ? "ON (shows codes on screen)" : "off"}</b></p>
          <p className="text-xs text-black/45">Secrets are set as environment variables on the server — never in this dashboard or the browser.</p>
          <p className="pt-2 text-xs text-black/45">Terms, privacy and refund pages live at /terms, /privacy and /refund-policy and should be reviewed by a Bangladeshi lawyer before launch.</p>
        </div>
      </div>
    </AdminShell>
  );
}
