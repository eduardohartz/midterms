import { TableScroll } from "@/components/TableScroll";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
export async function GenericPolls() {
  const row = await prisma.setting.findUnique({
    where: { key: "genericPolls" },
  });
  const data = row
    ? (JSON.parse(row.value) as {
        polls: {
          id: string;
          pollster: string;
          end_date: string;
          url: string;
          population: string;
          answers: { choice: string; pct: number }[];
        }[];
      })
    : null;
  return (
    <section className="mt-10 border-t border-ink pt-4">
      <h2 className="text-lg font-semibold">Recent national polls</h2>
      <p className="mt-1 text-sm text-muted">
        These polls ask which party people would vote for in a congressional
        election. Each survey is shown separately.
      </p>
      <TableScroll label="National polls" className="mt-3">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-rule">
              <th>Pollster</th>
              <th>Fieldwork ended</th>
              <th>People surveyed</th>
              <th>Dem.</th>
              <th>Rep.</th>
            </tr>
          </thead>
          <tbody>
            {data?.polls.map((p) => (
              <tr className="border-b border-rule" key={p.id}>
                <th className="py-3 font-normal">
                  <a href={p.url}>{p.pollster}</a>
                </th>
                <td>{formatDate(p.end_date)}</td>
                <td>
                  {p.population === "lv"
                    ? "Likely voters"
                    : p.population === "rv"
                      ? "Registered voters"
                      : p.population === "a"
                        ? "Adults"
                        : "Unspecified"}
                </td>
                <td>
                  {p.answers.find((a) => a.choice === "Dem")?.pct == null
                    ? "Not available"
                    : `${p.answers.find((a) => a.choice === "Dem")!.pct}%`}
                </td>
                <td>
                  {p.answers.find((a) => a.choice === "Rep")?.pct == null
                    ? "Not available"
                    : `${p.answers.find((a) => a.choice === "Rep")!.pct}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      {!data && <p className="mt-2 text-sm">Polls are not available yet.</p>}
      <p className="mt-2 text-sm text-muted">
        Data: <a href="https://www.votehub.com/polls/">VoteHub</a> ·{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
        The five latest surveys, counting each pollster and fieldwork period
        once.
      </p>
    </section>
  );
}
