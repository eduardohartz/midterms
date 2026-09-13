import { MONEY_LABELS, MONEY_RULES } from "./money-rules";
export interface FundingReceipt { recipientId: string; sourceKey: string; sourceName: string; sourceType: "COMMITTEE" | "ORG" | "INDIVIDUAL" | "INDIVIDUALS_AGG"; sourceCmteId?: string | null; amount: number; sourceUrl?: string | null }
export interface FundingCommittee { id: string; name: string; totalReceipts: number | null; firstFileDate: string | null; hasReport: boolean; watched: boolean; supportTotal: number; crawlComplete: boolean }
export interface FundingRoot { rootKey: string; groupSlug: string; donorsDisclosed: boolean }
export interface PathStep { committeeId: string; name: string; sourceKey: string; sourceName: string; share: number; sourceUrls: string[] }
export interface AttributionRoot { committeeId: string; rootKey: string; share: number; path: { share: number; steps: PathStep[] }[] }
export interface AttributionFlags { committeeId: string; passThrough: boolean; passThroughText: string | null; donorsPending: boolean; undisclosedSources: boolean; attributionWarning: string | null }
export interface DirectSource { key: string; name: string; type: FundingReceipt["sourceType"] | "OTHER"; committeeId: string | null; amount: number; share: number; sourceUrls: string[] }
/** Pure calculation: identity, contribution evidence, dates, and common rules only. */
export function calculateAttribution(committees: FundingCommittee[], receipts: FundingReceipt[], groupRoots: FundingRoot[], rules: typeof MONEY_RULES = MONEY_RULES) {
  const byId = new Map(committees.map((c) => [c.id, c]));
  const registry = new Map(groupRoots.map((r) => [r.rootKey, r]));
  const direct = new Map<string, DirectSource[]>();
  const flags = new Map<string, AttributionFlags>();
  const receiptGroups = Map.groupBy(receipts, (r) => r.recipientId);
  for (const c of committees) {
    const sources = new Map<string, DirectSource>();
    for (const r of receiptGroups.get(c.id) ?? []) {
      if (!Number.isFinite(r.amount)) throw new Error("Non-finite receipt amount");
      const s = sources.get(r.sourceKey) ?? { key: r.sourceKey, name: r.sourceName, type: r.sourceType, committeeId: r.sourceCmteId ?? null, amount: 0, share: 0, sourceUrls: [] };
      s.amount += r.amount;
      if (r.sourceUrl && !s.sourceUrls.includes(r.sourceUrl)) s.sourceUrls.push(r.sourceUrl);
      sources.set(s.key, s);
    }
    // Evaluate the naming threshold over the source's cycle sum, then remove the names.
    for (const [key, s] of [...sources]) {
      if (s.type === "INDIVIDUAL" && s.amount < rules.individualNamedMin) {
        const agg = sources.get("agg") ?? { key: "agg", name: MONEY_LABELS.aggregate, type: "INDIVIDUALS_AGG", committeeId: null, amount: 0, share: 0, sourceUrls: [] };
        agg.amount += s.amount; sources.set("agg", agg); sources.delete(key);
      }
    }
    const total = c.totalReceipts ?? 0;
    if (!Number.isFinite(total)) throw new Error("Non-finite total receipts");
    const known = [...sources.values()].filter((s) => s.amount > 0);
    const sum = known.reduce((v, s) => v + s.amount, 0);
    const inconsistent = sum > total + rules.reconciliationTolerance;
    const unresolved = !c.crawlComplete || total <= 0 || inconsistent;
    const f: AttributionFlags = { committeeId: c.id, passThrough: false, passThroughText: null, donorsPending: c.crawlComplete && c.supportTotal > 0 && !c.hasReport, undisclosedSources: false, attributionWarning: !c.crawlComplete ? MONEY_LABELS.unreviewed : inconsistent ? MONEY_LABELS.inconsistent : null };
    if (unresolved) {
      direct.set(c.id, [{ key: c.crawlComplete ? "other" : `cmte:${c.id}`, name: c.crawlComplete ? MONEY_LABELS.other : c.name, type: "OTHER", committeeId: null, amount: Math.max(total, 0), share: 1, sourceUrls: [] }]);
    } else {
      const denominator = Math.max(total, sum);
      for (const s of known) s.share = s.amount / denominator;
      const residual = Math.max(0, 1 - known.reduce((v, s) => v + s.share, 0));
      if (residual > 0) known.push({ key: "other", name: MONEY_LABELS.other, type: "OTHER", committeeId: null, amount: residual * total, share: residual, sourceUrls: [] });
      direct.set(c.id, known);
      const top = known.filter((s) => s.type === "COMMITTEE" || s.type === "ORG").sort((a,b)=>b.share-a.share).slice(0,rules.passThroughSources);
      const share = top.reduce((v,s)=>v+s.share,0);
      f.passThrough = !!c.firstFileDate && c.firstFileDate >= rules.newCommitteeSince && share >= rules.passThroughShare;
      if (f.passThrough) f.passThroughText = `Pass-through PAC — ${Math.round(share * 100)}% of its money came from ${top.map((s)=>s.name).join(" and ")}`;
    }
    flags.set(c.id,f);
  }
  function walk(id: string, depth: number, visited: Set<string>, weight: number, path: PathStep[]): { rootKey: string; share: number; steps: PathStep[] }[] {
    if (registry.has(`cmte:${id}`)) return [{ rootKey: `cmte:${id}`, share: weight, steps: path }];
    const c = byId.get(id)!;
    return (direct.get(id) ?? []).flatMap((s) => {
      const share = weight * s.share;
      const steps = [...path, { committeeId: id, name: c.name, sourceKey: s.key, sourceName: s.name, share: s.share, sourceUrls: s.sourceUrls }];
      const next = s.committeeId ? byId.get(s.committeeId) : undefined;
      if (next?.watched && next.crawlComplete && !registry.has(s.key) && depth < rules.maxDepth && !visited.has(next.id)) return walk(next.id, depth + 1, new Set([...visited, next.id]), share, steps);
      return [{ rootKey: s.key, share, steps }];
    });
  }
  const roots: AttributionRoot[] = [];
  for (const c of committees) {
    const paths = walk(c.id, 0, new Set([c.id]), 1, []);
    const grouped = Map.groupBy(paths, (p)=>p.rootKey);
    for (const [rootKey, paths] of grouped) roots.push({ committeeId: c.id, rootKey, share: paths.reduce((s,p)=>s+p.share,0), path: paths.map(({share,steps})=>({share,steps})) });
    const flag = flags.get(c.id)!;
    flag.undisclosedSources = paths.some((p) => registry.get(p.rootKey)?.donorsDisclosed === false || p.steps.some((s)=>/\b(L\.?L\.?C\.?)$/i.test(s.sourceName.trim())));
    const sum = paths.reduce((s,p)=>s+p.share,0);
    if (Math.abs(sum-1)>1e-9) throw new Error(`Attribution does not conserve funding for ${c.id}`);
  }
  return { roots, flags: [...flags.values()], direct };
}
