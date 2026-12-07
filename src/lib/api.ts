import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export const badRequest = (m: string, code?: string) => new ApiError(400, m, code);
export const unauthorized = (m = "Please log in to continue.") => new ApiError(401, m, "UNAUTHORIZED");
export const forbidden = (m = "You don't have permission to do that.") => new ApiError(403, m, "FORBIDDEN");
export const notFound = (m = "Not found.") => new ApiError(404, m, "NOT_FOUND");
export const conflict = (m: string, code?: string) => new ApiError(409, m, code ?? "CONFLICT");

export function json<T>(data: T, init?: number | ResponseInit) {
  return NextResponse.json(data, typeof init === "number" ? { status: init } : init);
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Wraps a route handler with consistent error responses. Never leaks stack traces. */
export function route<C = { params: Record<string, string> }>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof ApiError) return json({ error: e.message, code: e.code }, e.status);
      if (e instanceof ZodError) {
        const first = e.issues[0];
        return json({ error: first ? `${first.path.join(".") || "input"}: ${first.message}` : "Invalid input", code: "VALIDATION" }, 400);
      }
      console.error("[api] unhandled error", e);
      return json({ error: "Something went wrong. Please try again.", code: "INTERNAL" }, 500);
    }
  };
}

export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "unknown").trim();
}
