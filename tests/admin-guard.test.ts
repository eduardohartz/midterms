import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { ADMIN_DIRS, REPO_ROOT, listAdminFiles, listFilesUnder } from "./helpers/admin-files";

// plan.md "Admin login": requireAdmin() is the first statement of every layout
// and page under app/admin/(protected)/, of every admin server action, and of
// every /api/admin handler. Pages need their own call because Next renders a
// page alongside its layouts, so a layout's check doesn't keep the page out of
// the response. The same holds for everything else Next renders for a route,
// so the checker also covers templates, parallel-route defaults, server-rendered
// loading and not-found fallbacks, generateMetadata, and pages placed under
// app/api/admin/. Probed on a dev server in Phase 1: without their own check, a
// template, an async loading or not-found file, and generateMetadata's title
// all reached the body of the 307 an unauthenticated /admin request gets.
//
// This file parses the code with the TypeScript compiler API and fails when an
// entry point forgets the guard or runs anything before it. The self-tests at
// the bottom prove the checker catches each mistake.

const PAGE_GUARD = "await requireAdmin();";
const API_GUARD = 'const denied = await requireAdmin("api"); if (denied) return denied;';
const AUTH_MODULE = "@/lib/admin-auth";
const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
// Functions Next calls for a layout or page on each request. What they return goes into the page head.
const METADATA_FUNCTIONS = new Set(["generateMetadata", "generateViewport"]);
const CODE_FILE = /\.[cm]?[jt]sx?$/;
const PROTECTED_LAYOUT = /^app\/admin\/\(protected\)\/layout\.[jt]sx?$/;

// Next.js file conventions, by file name.
// Rendered as part of a route: layouts, templates, pages and parallel-route defaults.
const SEGMENT_FILE = /(^|\/)(layout|template|page|default)\.[jt]sx?$/;
// Rendered in place of a segment's content. These may be client components.
const FALLBACK_FILE = /(^|\/)(loading|not-found|forbidden|unauthorized|error)\.[jt]sx?$/;
const ROUTE_FILE = /(^|\/)route\.[jt]sx?$/;
// Served as routes of their own (e.g. /api/admin/x/opengraph-image), which no layout wraps.
const METADATA_FILE = /(^|\/)((icon|apple-icon|opengraph-image|twitter-image)\d?|sitemap)\.[jt]sx?$/;

// The one server action allowed to skip the guard: signing in is how an admin gets a session.
const UNGUARDED_ACTIONS: Record<string, readonly string[]> = {
  "app/admin/login/actions.ts": ["signIn"],
};

// The only Next files outside the admin folders that serve an /admin or /api/admin URL.
const PUBLIC_ADMIN_FILES = ["app/admin/login/page.tsx", "app/admin/logout/route.ts"];

type FunctionNode = ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction | ts.MethodDeclaration;

/** An exported name and the function it resolves to, or null when it isn't a function declared in this file. */
type Export = { name: string; fn: FunctionNode | null };

/** Problems in one file, as "path: message" strings. An empty list means the file passes. */
function checkFile(path: string, source: string): string[] {
  if (!CODE_FILE.test(path)) return [];
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, scriptKind(path));
  const exports = exportsOf(file);
  const admin = isAdminPath(path);
  const problems: string[] = [];
  let guards = 0;
  const expectGuard = (what: string, fn: FunctionNode | null, api = false) => {
    const problem = guardProblem(fn, api);
    if (problem) problems.push(`${path}: ${what} ${problem}`);
    else guards++;
  };

  // (a) Everything Next renders for a route in the admin folders: the default export starts with the guard.
  // A fallback may be a client component instead, which can't read server data.
  const rendered = admin && (SEGMENT_FILE.test(path) || FALLBACK_FILE.test(path));
  if (rendered && !(FALLBACK_FILE.test(path) && isClientModule(file))) {
    expectGuard("the default export", exports.find((e) => e.name === "default")?.fn ?? null);
  }
  // ...and so do generateMetadata and generateViewport, which run for the same request.
  if (rendered) {
    for (const { name, fn } of exports) if (METADATA_FUNCTIONS.has(name)) expectGuard(name, fn);
  }
  if (admin && METADATA_FILE.test(path)) {
    problems.push(`${path}: Next serves icon, image and sitemap files to anyone, outside every layout, so admin folders can't have them`);
  }

  // (c) Every HTTP method handler in an admin route file starts with the API guard.
  // This covers route.ts files under (protected) too: layouts don't wrap route handlers.
  if (admin && ROUTE_FILE.test(path)) {
    for (const { name, fn } of exports) {
      if (HTTP_METHODS.has(name) || name === "*") expectGuard(name, fn, true);
    }
  }

  // (b) Server actions: every export of a file with a top-level "use server"...
  const allowed = new Set(UNGUARDED_ACTIONS[path] ?? []);
  const seen = new Set<ts.Node>();
  if (hasUseServer(file.statements)) {
    for (const { name, fn } of exports) {
      if (fn) seen.add(fn);
      if (!allowed.has(name)) expectGuard(`server action ${name}`, fn);
    }
  }
  // ...and every function whose body starts with "use server".
  const visit = (node: ts.Node): void => {
    if (isFunctionNode(node) && node.body && ts.isBlock(node.body) && hasUseServer(node.body.statements) && !seen.has(node)) {
      const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
      expectGuard(`the server action on line ${line}`, node);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);

  // A local function named requireAdmin would pass the checks above without guarding anything.
  if (guards > 0 && !importsRequireAdmin(file)) problems.push(`${path}: import { requireAdmin } from "${AUTH_MODULE}"`);
  return problems;
}

/** Runs checkFile over files under `root`, and requires the protected layout to exist. */
function checkFiles(root: string, paths: readonly string[]): string[] {
  const problems = paths.flatMap((path) => checkFile(path, readFileSync(join(root, path), "utf8")));
  if (!paths.some((path) => PROTECTED_LAYOUT.test(path))) problems.unshift("app/admin/(protected)/layout.tsx is missing");
  return problems;
}

/** Why fn doesn't run the guard before anything else, or null when it does. */
function guardProblem(fn: FunctionNode | null, api: boolean): string | null {
  const guard = api ? `'${API_GUARD}'` : `"${PAGE_GUARD}"`;
  if (!fn) return `must be a function declared in this file that starts with ${guard}`;
  if (!isAsync(fn)) return "must be an async function";
  if (runsCodeInParameters(fn)) return `can't have default parameter values or computed keys, which run before ${guard}`;
  if (!(api ? startsWithApiGuard(fn) : startsWithPageGuard(fn))) return `must start with ${guard}`;
  return null;
}

function isAdminPath(path: string): boolean {
  return ADMIN_DIRS.some((dir) => path.startsWith(`${dir}/`));
}

/**
 * True for a Next route file under app/ whose URL has an "admin" segment. Route
 * groups "(name)" and slots "@name" aren't part of a URL, and interception
 * markers like "(.)" or "(..)" only prefix a segment, so app/(ops)/admin/page.tsx
 * and app/@modal/(.)admin/page.tsx both render at /admin. Private folders
 * ("_name") aren't routed.
 */
function servesAdminUrl(path: string): boolean {
  if (!path.startsWith("app/") || ![SEGMENT_FILE, FALLBACK_FILE, ROUTE_FILE, METADATA_FILE].some((p) => p.test(path))) return false;
  const folders = path.split("/").slice(1, -1);
  if (folders.some((folder) => folder.startsWith("_"))) return false;
  return folders.some((folder) => folder.replace(/^(\(\.{1,3}\))+/, "") === "admin");
}

/** Every code file in the repo except dependencies, dot folders (.git, .next) and the generated Prisma client. */
function repoCodeFiles(): string[] {
  return readdirSync(REPO_ROOT, { withFileTypes: true })
    .filter((entry) => entry.name !== "node_modules" && !entry.name.startsWith("."))
    .flatMap((entry) => (entry.isDirectory() ? listFilesUnder(REPO_ROOT, entry.name) : [entry.name]))
    .filter((path) => CODE_FILE.test(path) && !path.startsWith("lib/generated/"));
}

function scriptKind(path: string): ts.ScriptKind {
  if (path.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (path.endsWith(".jsx")) return ts.ScriptKind.JSX;
  if (/\.[cm]?js$/.test(path)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

function hasModifier(node: ts.Node, kind: ts.SyntaxKind): boolean {
  return ts.canHaveModifiers(node) && (ts.getModifiers(node) ?? []).some((m) => m.kind === kind);
}

function isAsync(fn: FunctionNode): boolean {
  return hasModifier(fn, ts.SyntaxKind.AsyncKeyword);
}

function isFunctionNode(node: ts.Node): node is FunctionNode {
  return ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node);
}

function isConst(list: ts.VariableDeclarationList): boolean {
  return (list.flags & ts.NodeFlags.Const) !== 0;
}

/** The directive prologue: leading string-literal statements such as "use server". */
function directives(statements: readonly ts.Statement[]): string[] {
  const result: string[] = [];
  for (const statement of statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression)) break;
    result.push(statement.expression.text);
  }
  return result;
}

function hasUseServer(statements: readonly ts.Statement[]): boolean {
  return directives(statements).includes("use server");
}

function isClientModule(file: ts.SourceFile): boolean {
  return directives(file.statements).includes("use client");
}

function statementsAfterDirectives(fn: FunctionNode): readonly ts.Statement[] {
  if (!fn.body || !ts.isBlock(fn.body)) return [];
  return fn.body.statements.slice(directives(fn.body.statements).length);
}

/** Default values and computed keys in a parameter list run before the function body, so before the guard. */
function runsCodeInParameters(fn: FunctionNode): boolean {
  const runsCode = (node: ts.ParameterDeclaration | ts.BindingElement): boolean =>
    node.initializer !== undefined ||
    (ts.isBindingElement(node) && node.propertyName !== undefined && ts.isComputedPropertyName(node.propertyName)) ||
    (!ts.isIdentifier(node.name) && bindingElements(node.name).some(runsCode));
  return fn.parameters.some(runsCode);
}

/** The elements of a destructuring pattern, without the holes in an array pattern like `[, b]`. */
function bindingElements(pattern: ts.BindingPattern): ts.BindingElement[] {
  return (pattern.elements as readonly ts.ArrayBindingElement[]).filter((element) => ts.isBindingElement(element));
}

/** The names a declaration binds: `x`, or each name in a pattern like `{ GET, POST: post }` or `[a, ...rest]`. */
function boundNames(name: ts.BindingName): string[] {
  return ts.isIdentifier(name) ? [name.text] : bindingElements(name).flatMap((element) => boundNames(element.name));
}

/** `await requireAdmin()` (page form) or `await requireAdmin("api")` (API form). */
function isGuardCall(expression: ts.Expression, api: boolean): boolean {
  if (!ts.isAwaitExpression(expression)) return false;
  const call = expression.expression;
  if (!ts.isCallExpression(call) || !ts.isIdentifier(call.expression) || call.expression.text !== "requireAdmin") return false;
  const [arg, ...rest] = call.arguments;
  if (!api) return arg === undefined;
  return arg !== undefined && rest.length === 0 && ts.isStringLiteral(arg) && arg.text === "api";
}

function startsWithPageGuard(fn: FunctionNode): boolean {
  const [first] = statementsAfterDirectives(fn);
  return first !== undefined && ts.isExpressionStatement(first) && isGuardCall(first.expression, false);
}

/** `const <x> = await requireAdmin("api");` followed by `if (<x>) return <x>;`. */
function startsWithApiGuard(fn: FunctionNode): boolean {
  const [first, second] = statementsAfterDirectives(fn);
  if (!first || !ts.isVariableStatement(first) || !isConst(first.declarationList)) return false;
  const [declaration, ...rest] = first.declarationList.declarations;
  if (rest.length > 0 || !ts.isIdentifier(declaration.name) || !declaration.initializer) return false;
  if (!isGuardCall(declaration.initializer, true)) return false;
  const name = declaration.name.text;
  if (!second || !ts.isIfStatement(second) || second.elseStatement || !isIdentifierNamed(second.expression, name)) return false;
  const body = second.thenStatement;
  const onlyStatement = ts.isBlock(body) && body.statements.length === 1 ? body.statements[0] : body;
  return ts.isReturnStatement(onlyStatement) && !!onlyStatement.expression && isIdentifierNamed(onlyStatement.expression, name);
}

function isIdentifierNamed(node: ts.Node, name: string): boolean {
  return ts.isIdentifier(node) && node.text === name;
}

function importsRequireAdmin(file: ts.SourceFile): boolean {
  return file.statements.some((statement) => {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) return false;
    const clause = statement.importClause;
    if (statement.moduleSpecifier.text !== AUTH_MODULE || !clause || clause.phaseModifier !== undefined) return false;
    const bindings = clause.namedBindings;
    return (
      !!bindings &&
      ts.isNamedImports(bindings) &&
      bindings.elements.some((e) => !e.isTypeOnly && !e.propertyName && e.name.text === "requireAdmin")
    );
  });
}

/** Unwraps parentheses and type assertions around a function expression. Anything else is null. */
function asFunction(expression: ts.Expression | undefined): FunctionNode | null {
  let node = expression;
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))) {
    node = node.expression;
  }
  return node && (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) ? node : null;
}

/** A top-level function declaration, or a const initialized with a function, named `name`. */
function resolveLocal(file: ts.SourceFile, name: string): FunctionNode | null {
  for (const statement of file.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.body && statement.name?.text === name) return statement;
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (isIdentifierNamed(declaration.name, name)) {
          return isConst(statement.declarationList) ? asFunction(declaration.initializer) : null;
        }
      }
    }
  }
  return null;
}

/**
 * Every value export of a file. Re-exports and anything that isn't a local function get fn: null,
 * and so does "*", which stands for exports the checker can't name (`export * from`, `export =`).
 */
function exportsOf(file: ts.SourceFile): Export[] {
  const result: Export[] = [];
  for (const statement of file.statements) {
    const exported = hasModifier(statement, ts.SyntaxKind.ExportKeyword);
    const exportName = (name: ts.Identifier | ts.StringLiteral | undefined) =>
      hasModifier(statement, ts.SyntaxKind.DefaultKeyword) ? "default" : (name?.text ?? "default");

    if (ts.isFunctionDeclaration(statement)) {
      // Overload signatures have no body; the implementation is listed instead.
      if (exported && statement.body) result.push({ name: exportName(statement.name), fn: statement });
    } else if (ts.isVariableStatement(statement)) {
      if (!exported) continue;
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) {
          const fn = isConst(statement.declarationList) ? asFunction(declaration.initializer) : null;
          result.push({ name: declaration.name.text, fn });
        } else {
          // `export const { GET, POST } = makeHandlers();` exports each name, and none is a function declared here.
          for (const name of boundNames(declaration.name)) result.push({ name, fn: null });
        }
      }
    } else if (ts.isExportAssignment(statement)) {
      if (statement.isExportEquals) {
        result.push({ name: "*", fn: null }); // `export = value` replaces every export
        continue;
      }
      const expression = statement.expression;
      const fn = ts.isIdentifier(expression) ? resolveLocal(file, expression.text) : asFunction(expression);
      result.push({ name: "default", fn });
    } else if (ts.isExportDeclaration(statement)) {
      if (statement.isTypeOnly) continue;
      const clause = statement.exportClause;
      if (!clause) {
        result.push({ name: "*", fn: null }); // export * from "..."
      } else if (ts.isNamespaceExport(clause)) {
        result.push({ name: clause.name.text, fn: null });
      } else {
        for (const specifier of clause.elements) {
          if (specifier.isTypeOnly) continue;
          const local = (specifier.propertyName ?? specifier.name).text;
          result.push({ name: specifier.name.text, fn: statement.moduleSpecifier ? null : resolveLocal(file, local) });
        }
      }
    } else if (
      exported &&
      (ts.isClassDeclaration(statement) ||
        ts.isEnumDeclaration(statement) ||
        ts.isModuleDeclaration(statement) ||
        ts.isImportEqualsDeclaration(statement))
    ) {
      result.push({ name: exportName(statement.name), fn: null });
    }
  }
  return result;
}

describe("admin entry points", () => {
  it("lists every file under app/admin/(protected)/ and app/api/admin/", () => {
    const files = listAdminFiles();
    expect(files).toContain("app/admin/(protected)/layout.tsx");
    expect(files).toContain("app/admin/(protected)/page.tsx");
    expect(files).toContain("app/api/admin/session/route.ts");
    expect(files.filter((path) => !isAdminPath(path))).toEqual([]);
  });

  it("calls requireAdmin() first in everything Next renders for an admin route, every server action and every /api/admin handler", () => {
    expect(checkFiles(REPO_ROOT, listAdminFiles())).toEqual([]);
  });

  it("serves /admin and /api/admin URLs only from the admin folders, apart from login and logout", () => {
    const outside = listFilesUnder(REPO_ROOT, "app").filter((path) => servesAdminUrl(path) && !isAdminPath(path));
    expect(outside).toEqual(PUBLIC_ADMIN_FILES);
  });

  it("finds no unguarded server action anywhere else in the repo", () => {
    // Every server action is a public POST endpoint, and the site has no user
    // mutations, so any server action outside the admin folders is also admin-only.
    const adminFiles = new Set(listAdminFiles());
    const problems = repoCodeFiles()
      .filter((path) => !adminFiles.has(path))
      .flatMap((path) => {
        const source = readFileSync(join(REPO_ROOT, path), "utf8");
        return source.includes("use server") ? checkFile(path, source) : [];
      });
    expect(problems).toEqual([]);
  });
});

const IMPORT = `import { requireAdmin } from "@/lib/admin-auth";\n`;
const GUARDED_LAYOUT = `${IMPORT}export default async function Layout({ children }) {\n  await requireAdmin();\n  return children;\n}\n`;
const GUARDED_ROUTE = `${IMPORT}export async function GET() {\n  const denied = await requireAdmin("api");\n  if (denied) return denied;\n  return Response.json({ ok: true });\n}\n`;
/** A guarded page whose body continues with `rest`. */
const guardedPage = (rest: string) => `${IMPORT}export default async function Page() {\n  await requireAdmin();\n  ${rest}\n}\n`;

const LAYOUT = "app/admin/(protected)/layout.tsx";
const ACTIONS = "app/admin/(protected)/races/actions.ts";
const PAGE = "app/admin/(protected)/races/page.tsx";
const ROUTE = "app/api/admin/races/route.ts";

// [case, path, source, number of problems the checker must report]
const CASES: [string, string, string, number][] = [
  // (a) protected layout
  ["layout: guarded", LAYOUT, GUARDED_LAYOUT, 0],
  ["layout: guarded, exported by name", LAYOUT, `${IMPORT}async function Layout({ children }) { await requireAdmin(); return children; }\nexport default Layout;`, 0],
  ["layout: no guard", LAYOUT, `export default async function Layout({ children }) { return children; }`, 1],
  ["layout: guard not first", LAYOUT, `${IMPORT}export default async function Layout({ children }) { console.log("x"); await requireAdmin(); return children; }`, 1],
  ["layout: guard not awaited", LAYOUT, `${IMPORT}export default async function Layout({ children }) { requireAdmin(); return children; }`, 1],
  ["layout: no default export", LAYOUT, `${IMPORT}export async function Layout({ children }) { await requireAdmin(); return children; }`, 1],

  // (a) pages and other segments in the admin folders
  ["page: guarded", PAGE, guardedPage("return <p>rows</p>;"), 0],
  ["page: guarded const arrow, exported by name", PAGE, `${IMPORT}const Page = async () => { await requireAdmin(); return <p />; };\nexport default Page;`, 0],
  ["page: no guard", PAGE, `export default async function Page() { return <p>rows</p>; }`, 1],
  ["page: not async", PAGE, `export default function Page() { return <p>rows</p>; }`, 1],
  ["page: guard after a data read", PAGE, `${IMPORT}export default async function Page() { const rows = await load(); await requireAdmin(); return <p>{rows}</p>; }`, 1],
  ["page: default parameter value runs before the guard", PAGE, `${IMPORT}export default async function Page({ rows = load() }) { await requireAdmin(); return <p>{rows}</p>; }`, 1],
  ["nested layout: no guard", "app/admin/(protected)/races/layout.tsx", `export default async function Layout({ children }) { return children; }`, 1],
  ["template: no guard", "app/admin/(protected)/races/template.tsx", `export default async function Template({ children }) { return children; }`, 1],
  ["parallel-route default: no guard", "app/admin/(protected)/@panel/default.tsx", `export default async function Default() { return null; }`, 1],
  ["page under /api/admin: no guard", "app/api/admin/races/page.tsx", `export default async function Page() { return <p>rows</p>; }`, 1],
  ["page under /api/admin: guarded", "app/api/admin/races/page.tsx", guardedPage("return <p>rows</p>;"), 0],
  ["layout under /api/admin: no guard", "app/api/admin/layout.tsx", `export default async function Layout({ children }) { return children; }`, 1],

  // (a) fallbacks: server components need the guard, client components can't read server data
  ["loading UI: server component without the guard", "app/admin/(protected)/loading.tsx", `export default function Loading() { return <p>Loading</p>; }`, 1],
  ["loading UI: guarded", "app/admin/(protected)/loading.tsx", `${IMPORT}export default async function Loading() { await requireAdmin(); return <p>Loading</p>; }`, 0],
  ["loading UI: client component", "app/admin/(protected)/loading.tsx", `"use client";\nexport default function Loading() { return <p>Loading</p>; }`, 0],
  ["not-found UI: server component without the guard", "app/admin/(protected)/races/not-found.tsx", `export default async function NotFound() { return <p>No such race</p>; }`, 1],
  ["error UI: client component", "app/admin/(protected)/error.tsx", `"use client";\nexport default function Error() { return <p>Something went wrong</p>; }`, 0],

  // (a) generateMetadata and generateViewport
  ["generateMetadata: no guard", PAGE, `${guardedPage("return <p />;")}export async function generateMetadata() { return { title: "Flagged races" }; }`, 1],
  ["generateMetadata: guarded", PAGE, `${guardedPage("return <p />;")}export async function generateMetadata() { await requireAdmin(); return { title: "Flagged races" }; }`, 0],
  ["generateViewport in a layout: no guard", LAYOUT, `${GUARDED_LAYOUT}export const generateViewport = async () => ({ themeColor: "#fff" });`, 1],
  ["static metadata is not checked", PAGE, `${guardedPage("return <p />;")}export const metadata = { title: "Admin" };`, 0],

  // metadata files, which Next serves as routes of their own
  ["metadata image in the admin folders", "app/admin/(protected)/opengraph-image.tsx", `${IMPORT}export default async function Image() { await requireAdmin(); return new Response(""); }`, 1],
  ["numbered icon under /api/admin", "app/api/admin/icon1.tsx", `export default function Icon() { return new Response(""); }`, 1],
  ["sitemap under /api/admin", "app/api/admin/sitemap.ts", `export default function sitemap() { return []; }`, 1],
  ["metadata image outside the admin folders is not checked", "app/race/[id]/opengraph-image.tsx", `export default async function Image() { return new Response(""); }`, 0],

  // (b) files with a top-level "use server"
  ["actions: guarded", ACTIONS, `"use server";\n${IMPORT}export async function save(formData: FormData) { await requireAdmin(); }`, 0],
  ["actions: type exports are ignored", ACTIONS, `"use server";\n${IMPORT}export type State = string;\nexport async function save() { await requireAdmin(); }`, 0],
  ["actions: no guard", ACTIONS, `"use server";\nexport async function save() { return 1; }`, 1],
  ["actions: guard not first", ACTIONS, `"use server";\n${IMPORT}export async function save() { const x = 1; await requireAdmin(); }`, 1],
  ["actions: unguarded const arrow", ACTIONS, `"use server";\nexport const save = async () => {};`, 1],
  ["actions: arrow with expression body", ACTIONS, `"use server";\n${IMPORT}export const save = async () => requireAdmin();`, 1],
  ["actions: not async", ACTIONS, `"use server";\n${IMPORT}export function save() { requireAdmin(); }`, 1],
  ["actions: one of an export list unguarded", ACTIONS, `"use server";\n${IMPORT}async function a() { await requireAdmin(); }\nasync function b() {}\nexport { a, b as remove };`, 1],
  ["actions: export default unguarded", ACTIONS, `"use server";\nexport default async function save() {}`, 1],
  ["actions: re-export can't be checked", ACTIONS, `"use server";\nexport * from "./other";`, 1],
  ["actions: named re-export can't be checked", ACTIONS, `"use server";\nexport { save } from "./other";`, 1],
  ["actions: export wrapped in a call can't be checked", ACTIONS, `"use server";\n${IMPORT}export const save = wrap(async () => { await requireAdmin(); });`, 1],
  ["actions: destructured exports can't be checked", ACTIONS, `"use server";\nexport const { save, remove } = actions;`, 2],
  ["actions: export = can't be checked", ACTIONS, `"use server";\nexport = actions;`, 1],
  ["actions: default parameter value runs before the guard", ACTIONS, `"use server";\n${IMPORT}export async function purge(done = db.race.deleteMany()) { await requireAdmin(); }`, 1],
  ["actions: computed key runs before the guard", ACTIONS, `"use server";\n${IMPORT}export async function save({ [purge()]: x }: Record<string, string>) { await requireAdmin(); }`, 1],
  ["actions: requireAdmin not imported from lib/admin-auth", ACTIONS, `"use server";\nasync function requireAdmin() {}\nexport async function save() { await requireAdmin(); }`, 1],

  // (b) functions whose body starts with "use server"
  ["inline action: guarded", PAGE, guardedPage(`async function save() { "use server"; await requireAdmin(); }\n  return <form action={save} />;`), 0],
  ["inline action: no guard", PAGE, guardedPage(`async function save() { "use server"; }\n  return <form action={save} />;`), 1],
  ["inline action: guard not first", PAGE, guardedPage(`const save = async (data: FormData) => { "use server"; data.get("x"); await requireAdmin(); };\n  return <form action={save} />;`), 1],
  ["inline action: in a route file", ROUTE, `${IMPORT}export const dynamic = "force-dynamic";\nconst helper = async () => { "use server"; };`, 1],

  // (c) /api/admin route handlers
  ["route: guarded", ROUTE, `${GUARDED_ROUTE}export const dynamic = "force-dynamic";`, 0],
  ["route: guarded with a block", ROUTE, `${IMPORT}export async function POST() { const denied = await requireAdmin("api"); if (denied) { return denied; } return new Response(null); }`, 0],
  ["route: no guard", ROUTE, `export async function POST() { return Response.json({}); }`, 1],
  ["route: guard not first", ROUTE, `${IMPORT}export async function POST(request: Request) { const body = await request.json(); const denied = await requireAdmin("api"); if (denied) return denied; return Response.json(body); }`, 1],
  ["route: page guard instead of the API guard", ROUTE, `${IMPORT}export async function DELETE() { await requireAdmin(); return new Response(null); }`, 1],
  ["route: denial never returned", ROUTE, `${IMPORT}export async function PUT() { const denied = await requireAdmin("api"); return Response.json({ denied }); }`, 1],
  ["route: a different response returned", ROUTE, `${IMPORT}export async function PUT() { const denied = await requireAdmin("api"); if (denied) return Response.json({}); return Response.json({}); }`, 1],
  ["route: default parameter value runs before the guard", ROUTE, `${IMPORT}export async function GET(request = audit()) { const denied = await requireAdmin("api"); if (denied) return denied; return Response.json({}); }`, 1],
  ["route: unguarded const arrow", ROUTE, `export const PATCH = async () => Response.json({});`, 1],
  ["route: one handler exported under two methods", ROUTE, `async function handler() { return new Response(null); }\nexport { handler as GET, handler as HEAD };`, 2],
  ["route: one of two methods unguarded", ROUTE, `${GUARDED_ROUTE}export async function OPTIONS() { return new Response(null); }`, 1],
  ["route: re-exported handler can't be checked", ROUTE, `export { GET } from "../other/route";`, 1],
  ["route: destructured exports can't be checked", ROUTE, `export const { GET, POST } = makeHandlers();`, 2],
  ["route: array destructuring can't be checked", ROUTE, `export const [GET] = [async () => Response.json({})];`, 1],
  ["route: nested destructuring can't be checked", ROUTE, `export const { handlers: { GET }, ...rest } = auth;`, 1],
  ["route: export = can't be checked", ROUTE, `export = { GET: async () => Response.json({}) };`, 1],
  ["route: exported import alias can't be checked", ROUTE, `export import GET = handlers.GET;`, 1],
  ["route: under (protected), where the layout doesn't reach", "app/admin/(protected)/export/route.ts", `export async function GET() { return new Response("csv"); }`, 1],
  ["route: public route outside the admin folders is not checked", "app/api/live/route.ts", `export async function GET() { return Response.json({}); }`, 0],

  // server actions outside the admin folders
  ["actions elsewhere: unguarded", "lib/actions.ts", `"use server";\nexport async function purge() {}`, 1],
  ["login action: signIn is allowed", "app/admin/login/actions.ts", `"use server";\nexport async function signIn(prev: string | null, data: FormData) { return "Wrong password."; }`, 0],
  ["login action: any other action there is not", "app/admin/login/actions.ts", `"use server";\nexport async function signIn() { return ""; }\nexport async function reset() {}`, 1],

  // files the checker skips
  ["non-code file", "app/admin/(protected)/notes.md", `export async function GET() {}`, 0],
];

describe("guard checker (self-test)", () => {
  it.each(CASES)("%s", (_case, path, source, expected) => {
    const problems = checkFile(path, source);
    expect(problems).toHaveLength(expected);
    for (const problem of problems) expect(problem.startsWith(`${path}: `)).toBe(true);
  });

  it("finds Next files outside the admin folders that serve an admin URL", () => {
    const paths = [
      "app/(ops)/admin/reports/page.tsx", // route group: /admin/reports
      "app/api/(v2)/admin/export/route.ts", // /api/admin/export
      "app/@modal/(.)admin/page.tsx", // parallel slot and interception: /admin
      "app/race/[id]/(..)(..)admin/page.tsx", // intercepts /admin from /race/[id]
      "app/admin/layout.tsx", // would wrap the login page
      "app/admin/login/loading.tsx",
      "app/admin/opengraph-image.tsx",
      "app/admin/login/page.tsx", // public; the real test expects exactly PUBLIC_ADMIN_FILES here
      "app/admin/(protected)/reports/page.tsx", // admin folder: checkFile covers it
      "app/api/admin/export/route.ts", // admin folder
      "app/admin/login/actions.ts", // not a Next route file
      "app/_drafts/admin/page.tsx", // private folder: not routed
      "app/(admin)/page.tsx", // a route group named admin renders at /
      "app/about/admin-notes/page.tsx",
      "components/admin/page.tsx", // outside app/
    ];
    expect(paths.filter((path) => servesAdminUrl(path) && !isAdminPath(path))).toEqual([
      "app/(ops)/admin/reports/page.tsx",
      "app/api/(v2)/admin/export/route.ts",
      "app/@modal/(.)admin/page.tsx",
      "app/race/[id]/(..)(..)admin/page.tsx",
      "app/admin/layout.tsx",
      "app/admin/login/loading.tsx",
      "app/admin/opengraph-image.tsx",
      "app/admin/login/page.tsx",
    ]);
  });

  it("fails when a new admin file forgets the guard", () => {
    const root = mkdtempSync(join(tmpdir(), "admin-guard-"));
    const write = (path: string, source: string) => {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), source);
    };
    try {
      expect(checkFiles(root, listAdminFiles(root))).toEqual(["app/admin/(protected)/layout.tsx is missing"]);

      write(LAYOUT, GUARDED_LAYOUT);
      write("app/api/admin/session/route.ts", GUARDED_ROUTE);
      expect(checkFiles(root, listAdminFiles(root))).toEqual([]);

      write("app/api/admin/races/export/route.ts", `export async function GET() { return new Response("csv"); }`);
      write(ROUTE, `export const { GET, POST } = makeHandlers();`);
      write("app/api/admin/races/page.tsx", `export default async function Page() { return <p>flagged races</p>; }`);
      write(ACTIONS, `"use server";\nexport async function saveCall() {}`);
      write(PAGE, `export default async function Page() { return <p>flagged races</p>; }`);
      expect(checkFiles(root, listAdminFiles(root))).toEqual([
        expect.stringMatching(/^app\/admin\/\(protected\)\/races\/actions\.ts: server action saveCall /),
        expect.stringMatching(/^app\/admin\/\(protected\)\/races\/page\.tsx: the default export /),
        expect.stringMatching(/^app\/api\/admin\/races\/export\/route\.ts: GET /),
        expect.stringMatching(/^app\/api\/admin\/races\/page\.tsx: the default export /),
        expect.stringMatching(/^app\/api\/admin\/races\/route\.ts: GET /),
        expect.stringMatching(/^app\/api\/admin\/races\/route\.ts: POST /),
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
