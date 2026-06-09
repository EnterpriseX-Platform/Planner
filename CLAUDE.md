# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Heads-up: Next.js 16 + React 19 + Prisma 7

This stack runs on **Next.js 16.2 (Turbopack), React 19, Prisma 7, Auth.js v5-beta, Tailwind v4**. Several APIs differ from older docs — read `node_modules/next/dist/docs/` and respect deprecation notices before reaching for patterns from training data. The Prisma client is **generated into `src/generated/prisma`** (committed) and that's what `@/lib/prisma` re-exports.

## Common commands

All from `planner-app/`:

```bash
pnpm dev                  # start Next.js dev (Turbopack). PORT env honoured.
pnpm build                # production build
pnpm lint                 # eslint
pnpm db:seed              # wipe + seed (uses tsx, NOT `prisma db seed`)
pnpm prisma migrate dev   # create+apply migration in dev
pnpm prisma generate      # regenerate the client into src/generated/prisma
docker compose -f docker-compose.dev.yml up -d   # local Postgres on :5442
```

There is **no test runner**. Verification is manual via the dev server and direct Postgres queries (`docker exec planner-app-postgres-1 psql -U planner -d planner`).

Default seeded login: `admin@planner.local` / `admin` (workspace `Thai Dev`).

## Environment

Key vars in `.env`:

| Var            | Notes |
|---|---|
| `DATABASE_URL` | `postgresql://planner:planner@localhost:5442/planner` in dev |
| `AUTH_SECRET`  | required for Auth.js |
| `BASE_PATH`    | when set (e.g. `/planner`) the app serves under that prefix |
| `NEXTAUTH_URL` | must include the basePath, e.g. `http://localhost:3100/planner` |

`next.config.ts` reads `BASE_PATH` and adds redirects from `/`, `/signin`, `/signup` to the prefixed URLs so bare links keep working.

## Architecture

### Routing — single optional catch-all
The whole app lives under one route: `src/app/[[...view]]/page.tsx`. The first path segment maps to a `View` ID (`plan`, `requests`, `capacity`, `me`, `admin`, `list`, `grid`, `timeline`, `calendar`, `workload`, `activity`); empty segment = `dashboard`. The page is a server component that loads everything (tasks, options, teams, requests, skills, departments, peopleDetail, activity) in parallel and hands it to `<Workspace>`. Static folders (`signin/`, `signup/`, `share/`, `api/`) take precedence over the catch-all.

### Workspace = client shell
`src/components/Workspace.tsx` is the client root. It:
- Renders `<CommandBar>` (top bar / palette / view tabs), the active view component, and global overlays (`TaskDialog`, `TaskPanel`, `ManageDrawer`, `CommandPalette`, `BulkBar`, `UndoToasts`, `EventListener`).
- Two-way syncs Zustand `activeView` ↔ URL pathname. A `pendingActiveView` ref prevents the pathname effect from clobbering in-flight in-app navigation, and `skipFirstActiveViewRun` prevents the URL-write effect from firing on first mount (which would erase the server-rendered URL).

### State — Zustand, no persistence
`src/lib/store.ts` holds UI state only (`activeView`, `anchor`, `openTaskId`, drawer flags, undo/redo, toasts, search query). Domain data flows top-down from the server page as props — there is **no client-side cache or fetcher**; mutations go through server actions and rely on `revalidatePath("/", "layout")` + an SSE refresh signal.

### Domain model & two action files
`prisma/schema.prisma` has two layers:

- Original: `User`, `Workspace`, `WorkspaceMember`, `Task`, `Assignment`, `Person`, `Tag`, `Project`, `Module`, `TimeOff`, `Holiday`, `ActivityLog`, `Comment`, `TaskDependency`, `ShareLink`.
- P0 capacity-planning extension: `Department`, `Team`, `Skill`, `PersonSkill`, `Request`, `RequestSkill`, plus `Person.teamId`, `Project.ownerId`. **An approved `Request` spawns a `Task` + `Assignment`** via `approveRequestToAssignment` — that demand→supply flow is the core of the app.

Server actions split:
- `src/app/actions.ts` — original CRUD (tasks, projects, people, tags, time-off, holidays, comments, dependencies, share links, workspace switching).
- `src/app/actions-org.ts` — new org/capacity surface: list/CRUD for `Department`/`Team`/`Skill`/`Request`, plus `setPersonTeam`, `setPersonSkills`, `setProjectOwner`, `approveRequestToAssignment`.

When adding a mutation: call `requireWorkspace()` / `requireRole(...)`, do the Prisma write, **then** `revalidatePath("/", "layout")` and `await emitChange(...)`. The latter publishes to the SSE bus.

### Real-time updates (SSE)
`src/lib/events.ts` is an in-memory pub/sub keyed by `workspaceId`. `src/app/api/events/route.ts` is the SSE endpoint (heartbeat every 25s). The client component `<EventListener basePath=…/>` opens an `EventSource`, throttles to 500ms, and calls `router.refresh()` on each event so all open tabs reflect mutations. **For multi-node deploys, replace `events.ts` with Redis pub/sub** — the route + client don't need to change.

### Auth + basePath gotchas
`src/auth.ts` configures Auth.js v5 with `basePath: ${BASE}/api/auth`. `src/middleware.ts` redirects unauthenticated requests to `/signin` (PUBLIC_PREFIXES list whitelists routes). `src/app/signin/page.tsx` server-action uses `redirectTo: BASE_PATH + from`. If you change `BASE_PATH`, also update `NEXTAUTH_URL`.

### Views
View components live in `src/components/views/` (`PlanView`, `RequestsView`, `CapacityView`, `MeView`, `AdminView`, `DashboardView`, `ListView`, `GridView`, `ActivityView`) plus the legacy `TimelineView`, `CalendarView` at the components root. `PlanView` is the drag-drop scheduler (left inbox of pending requests, right people×weeks grid grouped by team, with click-to-select fallback for keyboard/automation paths). `CapacityView` is a dept→team→person fold rollup. `AdminView` is the full-screen settings page; legacy CRUD that hasn't been ported yet (Tags, Time-Off, Share, Import) shows a `DeferredPanel` that opens the original `ManageDrawer` modal on demand.

### Design system
`src/app/globals.css` defines a "terminal-dense" theme: dark default, IBM Plex Mono everywhere (`var(--font-plex-mono)`), sharp 1-2px radii, faint scanline overlay, ASCII-style chrome (`.studio-mark`, `.statusline`, `.label-brk`, `.ascii-bar`). All arbitrary px text utilities used across the app (`text-[11px]` etc.) are bumped one notch via `!important` overrides for readability.

## Local quirks

- Postgres on host port **5442** (not 5432) to avoid clashing with system pg.
- `pnpm seed` won't work — script is `pnpm db:seed`.
- Don't import `@prisma/client` directly; use `@/lib/prisma`.
- The seed wipes the entire workspace before re-seeding; treat it as a dev-only reset.
