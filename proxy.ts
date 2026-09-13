import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "./lib/db";
import { isStateCode, parseRaceId } from "./lib/races";
import { THEME_SCRIPT } from "./lib/theme";
const missing = () =>
  new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Page not found | midterms.online</title><script>${THEME_SCRIPT}</script><style>
      :root{color-scheme:light;--paper:#f6f7f9;--ink:#16202e}
      :root[data-theme=dark]{color-scheme:dark;--paper:#141b25;--ink:#e6ebf2}
      @media(prefers-color-scheme:dark){:root:not([data-theme]){color-scheme:dark;--paper:#141b25;--ink:#e6ebf2}}
      html{background:var(--paper);color:var(--ink)}
      body{font:18px/1.6 system-ui;margin:12vh auto;padding:24px;max-width:650px}
      h1{font-size:32px;line-height:1.2}a{display:inline-block;padding:12px 0;color:inherit;cursor:pointer;text-underline-offset:.2em}a:focus-visible{outline:2px solid currentColor;outline-offset:4px}
    </style></head><body><main><h1>Page not found</h1><p>This address does not match a race, candidate or funding source in the current data.</p><a href="/">Browse the race map</a></main></body></html>`,
    {
      status: 404,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
// Validate missing pages before Next attempts ISR. Calling connection() inside an
// on-demand static route produces DYNAMIC_SERVER_USAGE in Next 16.3 instead of a 404.
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (
    path === "/" ||
    ["/about", "/money", "/search"].includes(path) ||
    /^\/(api|admin|_next|geo)(\/|$)/.test(path) ||
    path === "/favicon.ico"
  )
    return NextResponse.next();
  const parts = path.split("/").filter(Boolean);
  if (parts.length !== 2) return missing();
  let id: string;
  try {
    id = decodeURIComponent(parts[1]);
  } catch {
    return missing();
  }
  if (id.length > 150) return missing();
  const [kind] = parts;
  try {
    let exists = false;
    if (kind === "state") exists = isStateCode(id.toUpperCase());
    else if (kind === "race" && parseRaceId(id))
      exists = !!(await prisma.race.findUnique({
        where: { id: id.toUpperCase() },
        select: { id: true },
      }));
    else if (kind === "candidate")
      exists = !!(await prisma.candidate.findUnique({
        where: { id },
        select: { id: true },
      }));
    else if (kind === "pac" && /^C\d{8}$/.test(id))
      exists = !!(await prisma.committee.findUnique({
        where: { id },
        select: { id: true },
      }));
    else if (kind === "group" && /^[a-z0-9-]{1,100}$/.test(id))
      exists = !!(await prisma.group.findUnique({
        where: { slug: id },
        select: { slug: true },
      }));
    return exists ? NextResponse.next() : missing();
  } catch {
    return new NextResponse("This page is temporarily unavailable.", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
export const config = {
  matcher: ["/((?!_next/static|_next/image|api/|admin/|geo/).*)"],
};
