function required(name: string, fallbackForDev?: string): string {
  const v = process.env[name];
  if (v && v.length > 0) return v;
  if (process.env.NODE_ENV !== "production" && fallbackForDev) return fallbackForDev;
  throw new Error(`Missing required environment variable ${name}`);
}

export const env = {
  get appUrl() {
    return process.env.APP_URL ?? "http://localhost:3000";
  },
  get jwtAccessSecret() {
    return required("JWT_ACCESS_SECRET", "dev-only-access-secret-change-me-0000000000");
  },
  get jwtRefreshSecret() {
    return required("JWT_REFRESH_SECRET", "dev-only-refresh-secret-change-me-000000000");
  },
  get otpSecret() {
    return required("OTP_SECRET", "dev-only-otp-secret");
  },
  get otpDevMode() {
    // Shows OTP codes on screen instead of sending SMS. Disabled in production unless a
    // staging/demo deployment explicitly opts in with ALLOW_INSECURE_DEMO_LOGIN=true.
    if (process.env.OTP_DEV_MODE !== "true") return false;
    return process.env.NODE_ENV !== "production" || process.env.ALLOW_INSECURE_DEMO_LOGIN === "true";
  },
  get bkashMode(): "disabled" | "sandbox" | "live" {
    const m = process.env.BKASH_MODE;
    return m === "sandbox" || m === "live" ? m : "disabled";
  },
  get privateStorageDir() {
    return process.env.PRIVATE_STORAGE_DIR ?? "./storage/private";
  },
};
