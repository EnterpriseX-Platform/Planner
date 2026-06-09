import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function signInAction(formData: FormData) {
  "use server";
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const from = String(formData.get("from") || "/");
  try {
    await signIn("credentials", {
      email,
      password,
      redirect: true,
      redirectTo: (process.env.BASE_PATH || "") + (from || "/"),
    });
  } catch (e) {
    const err = e as Error;
    // NEXT_REDIRECT is how server action redirects surface — re-throw it.
    if (err && err.message?.includes("NEXT_REDIRECT")) throw err;
    redirect(`/signin?error=1&from=${encodeURIComponent(from)}`);
  }
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const from = sp.from ?? "/";
  const error = sp.error;

  const hasUsers = (await prisma.user.count()) > 0;

  return (
    <div className="min-h-screen flex items-center justify-center bg-paper px-4">
      <div className="w-full max-w-[360px]">
        <div className="mb-6 flex items-center gap-2">
          <div
            className="h-5 w-5 rounded-[3px]"
            style={{
              background:
                "linear-gradient(135deg, var(--color-accent) 0%, var(--color-accent-ink) 100%)",
            }}
          />
          <span className="text-[15px] font-semibold tracking-tight">Planner</span>
        </div>

        <h1 className="text-[20px] font-semibold tracking-tight mb-1">Sign in</h1>
        <p className="text-[12.5px] text-muted mb-5">
          Welcome back. Use your email and password.
        </p>

        <form action={signInAction} className="space-y-3">
          <input type="hidden" name="from" value={from} />
          <div>
            <label className="text-[11px] uppercase tracking-wider font-semibold text-muted">
              Email
            </label>
            <input
              name="email"
              type="email"
              required
              autoFocus
              className="mt-1 w-full h-9 px-2.5 rounded-md border hairline bg-paper text-[13px] focus:outline-none focus:border-accent"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label className="text-[11px] uppercase tracking-wider font-semibold text-muted">
              Password
            </label>
            <input
              name="password"
              type="password"
              required
              className="mt-1 w-full h-9 px-2.5 rounded-md border hairline bg-paper text-[13px] focus:outline-none focus:border-accent"
              placeholder="••••••••"
            />
          </div>
          {error && (
            <div className="text-[12px] text-[#B8503F]">
              Invalid email or password.
            </div>
          )}
          <button
            type="submit"
            className="w-full h-9 rounded-md bg-ink text-paper text-[13px] font-medium hover:opacity-90 transition"
          >
            Sign in
          </button>
        </form>

        <div className="mt-4 text-[12.5px] text-muted">
          {hasUsers ? (
            <>
              Need an account?{" "}
              <Link href="/signup" className="text-accent hover:text-accent-deep">
                Create one
              </Link>
            </>
          ) : (
            <>
              First time here?{" "}
              <Link href="/signup" className="text-accent hover:text-accent-deep">
                Set up the first workspace
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
