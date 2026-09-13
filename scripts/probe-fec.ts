import { writeFile } from "node:fs/promises";
const requests = [
  ["efile-current", "/schedules/schedule_e/efile/", { per_page: "2", min_expenditure_date: "2026-09-01", most_recent: "true", is_notice: "true", sort: "-expenditure_date" }],
  ["committee", "/committee/C00835959/", {}],
  ["totals", "/committee/C00835959/totals/", {cycle:"2026"}],
  ["receipts", "/schedules/schedule_a/", { committee_id: "C00835959", two_year_transaction_period: "2026", min_amount: "5000", per_page: "2", sort: "contribution_receipt_date", is_individual: "false" }],
] as const;
for (const [name, path, params] of requests) {
  const url = new URL(`https://api.open.fec.gov/v1${path}`);
  url.search = new URLSearchParams({ api_key: process.env.FEC_API_KEY!, ...params }).toString();
  const r = await fetch(url); const data = await r.json();
  console.log(name, r.status, 'remaining', r.headers.get('x-ratelimit-remaining'), JSON.stringify(data.pagination), Object.keys(data.results?.[0] ?? {}));
  if (name !== "receipts") await writeFile(`fixtures/fec/${name}.json`, JSON.stringify(data,null,2));
  else { console.log(JSON.stringify(data.results?.map((x: Record<string, unknown>) => Object.fromEntries(Object.entries(x).filter(([k]) => ["sub_id","contributor_name","contributor_id","entity_type","contribution_receipt_amount","contribution_receipt_date","memo_code","image_number"].includes(k)))))); }
}
