import Link from "next/link";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signIn } from "@/auth";

export const dynamic = "force-dynamic";

function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "workspace";
}

async function signUpAction(formData: FormData) {
  "use server";
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const name = String(formData.get("name") || "").trim() || null;
  const workspaceName = String(formData.get("workspace") || "").trim();

  if (!email || password.length < 4) {
    redirect("/signup?error=badinput");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    redirect("/signup?error=exists");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const isFirstUser = (await prisma.user.count()) === 0;

  const user = await prisma.user.create({
    data: { email, name, passwordHash },
  });

  if (isFirstUser || workspaceName) {
    const wsName = workspaceName || "My Workspace";
    let slug = slugify(wsName);
    // ensure uniqueness
    while (await prisma.workspace.findUnique({ where: { slug } })) {
      slug = `${slugify(wsName)}-${Math.random().toString(36).slice(2, 6)}`;
    }
    const ws = await prisma.workspace.create({
      data: { name: wsName, slug },
    });
    await prisma.workspaceMember.create({
      data: { workspaceId: ws.id, userId: user.id, role: "OWNER" },
    });
  }

  await signIn("credentials", {
    email,
    password,
    redirect: true,
    redirectTo: "/",
  });
}

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const sp = await searchParams;
  const isFirst = (await prisma.user.count()) === 0;
  const errMsg =
    sp.error === "exists"
      ? "An account with that email already exists."
      : sp.error === "badinput"
      ? "Please enter a valid email and a password (≥4 chars)."
      : null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-paper px-4">
      <div className="w-full max-w-[380px]">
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

        <h1 className="text-[20px] font-semibold tracking-tight mb-1">
          {isFirst ? "Set up Planner" : "Create an account"}
        </h1>
        <p className="text-[12.5px] text-muted mb-5">
          {isFirst
            ? "This is your first run — create the owner account and your workspace."
            : "Create an account. You can join or create a workspace next."}
        </p>

        <form action={signUpAction} className="space-y-3">
          <div>
            <label className="text-[11px] uppercase tracking-wider font-semibold text-muted">
              Name
            </label>
            <input
              name="name"
              className="mt-1 w-full h-9 px-2.5 rounded-md border hairline bg-paper text-[13px] focus:outline-none focus:border-accent"
              placeholder="Your name"
            />
          </div>
          <div>
            <label className="text-[11px] uppercase tracking-wider font-semibold text-muted">
              Email
            </label>
            <input
              name="email"
              type="email"
              required
              className="mt-1 w-full h-9 px-2.5 rounded-md border hairline bg-paper text-[13px] focus:outline-none focus:border-accent"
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
              minLength={4}
              className="mt-1 w-full h-9 px-2.5 rounded-md border hairline bg-paper text-[13px] focus:outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="text-[11px] uppercase tracking-wider font-semibold text-muted">
              Workspace name {isFirst ? "(required)" : "(optional)"}
            </label>
            <input
              name="workspace"
              required={isFirst}
              className="mt-1 w-full h-9 px-2.5 rounded-md border hairline bg-paper text-[13px] focus:outline-none focus:border-accent"
              placeholder={isFirst ? "Thai Dev" : "Leave blank to skip"}
            />
          </div>

          {errMsg && <div className="text-[12px] text-[#B8503F]">{errMsg}</div>}

          <button
            type="submit"
            className="w-full h-9 rounded-md bg-ink text-paper text-[13px] font-medium hover:opacity-90 transition"
          >
            Create account
          </button>
        </form>

        <div className="mt-4 text-[12.5px] text-muted">
          Already have an account?{" "}
          <Link href="/signin" className="text-accent hover:text-accent-deep">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
