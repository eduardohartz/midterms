"use client";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { FocusEvent, PointerEvent } from "react";
import Link from "next/link";
import useSWR from "swr";
import { geoPath } from "d3-geo";
import { select } from "d3-selection";
import { zoom, zoomIdentity } from "d3-zoom";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { FeatureCollection } from "geojson";
import type { MapRace, MoneyDirection } from "@/lib/map-data";
import type { OddsEntry, LiveRace } from "@/lib/live-types";
import { mapOdds } from "@/lib/map-odds";
import { money } from "@/lib/money";
import { STATE_CODES, STATE_NAMES } from "@/lib/races";
const fetcher = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw Error("Map geometry unavailable");
  return r.json();
};
type Layer = "H" | "S" | "G";
type Mode = "races" | "money" | "odds" | "results";
const path = geoPath();
const noData = "var(--color-not-up)",
  dem = "#2459C7",
  rep = "#C2352B";
export function ElectionMap({
  races,
  moneyRows,
  groups,
  odds = [],
  live = [],
}: {
  races: MapRace[];
  moneyRows: MoneyDirection[];
  groups: { slug: string; name: string }[];
  odds?: OddsEntry[];
  live?: LiveRace[];
}) {
  const [layer, setLayer] = useState<Layer>("H"),
    [selectedMode, setMode] = useState<Mode | null>(null),
    [group, setGroup] = useState(""),
    [focusState, setFocusState] = useState(""),
    [hover, setHover] = useState<{
      key: string;
      title: string;
      race?: MapRace;
    } | null>(null);
  // Live data arrives after mount; keep following the default until a view is chosen.
  const mode =
    selectedMode ??
    (live.some((race) => race.totalVotes > 0) ? "results" : "odds");
  const svg = useRef<SVGSVGElement>(null),
    drawing = useRef<SVGGElement>(null);
  const mapContainer = useRef<HTMLDivElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const tooltipId = useId();
  const anchor = useRef<{ x: number; y: number; element?: Element }>({
    x: 0,
    y: 0,
  });
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keepTooltip = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
  }, []);
  const hideTooltip = useCallback(() => {
    keepTooltip();
    setHover(null);
  }, [keepTooltip]);
  const scheduleHide = () => {
    keepTooltip();
    hideTimer.current = setTimeout(hideTooltip, 150);
  };
  const positionTooltip = useCallback(() => {
    const container = mapContainer.current;
    const card = tooltip.current;
    if (!container || !card) return;
    const bounds = container.getBoundingClientRect();
    const focusedBounds = anchor.current.element?.getBoundingClientRect();
    const x =
      (focusedBounds
        ? focusedBounds.left + focusedBounds.width / 2
        : anchor.current.x) - bounds.left;
    const y =
      (focusedBounds
        ? focusedBounds.top + focusedBounds.height / 2
        : anchor.current.y) - bounds.top;
    const padding = 8;
    const gap = 14;
    card.style.maxHeight = `${Math.max(0, container.clientHeight - padding * 2)}px`;
    const left =
      x + gap + card.offsetWidth > container.clientWidth - padding
        ? x - card.offsetWidth - gap
        : x + gap;
    const top =
      y + gap + card.offsetHeight > container.clientHeight - padding
        ? y - card.offsetHeight - gap
        : y + gap;
    card.style.left = `${Math.max(padding, Math.min(left, container.clientWidth - card.offsetWidth - padding))}px`;
    card.style.top = `${Math.max(padding, Math.min(top, container.clientHeight - card.offsetHeight - padding))}px`;
  }, []);
  // Move the card without re-rendering hundreds of map paths for every pointer move.
  const moveTooltip = (event: PointerEvent<Element>) => {
    if (event.pointerType === "touch" || event.buttons) return;
    anchor.current = { x: event.clientX, y: event.clientY };
    positionTooltip();
  };
  const tooltipEvents = (key: string, title: string, race?: MapRace) => ({
    "aria-describedby": hover?.key === key ? tooltipId : undefined,
    onPointerEnter: (event: PointerEvent<Element>) => {
      if (event.pointerType === "touch" || event.buttons) return;
      keepTooltip();
      moveTooltip(event);
      setHover({ key, title, race });
    },
    onPointerMove: moveTooltip,
    onPointerLeave: scheduleHide,
    onFocus: (event: FocusEvent<Element>) => {
      keepTooltip();
      const bounds = event.currentTarget.getBoundingClientRect();
      anchor.current = {
        x: bounds.left + bounds.width / 2,
        y: bounds.top + bounds.height / 2,
        element: event.currentTarget,
      };
      setHover({ key, title, race });
    },
    onBlur: hideTooltip,
  });
  useLayoutEffect(positionTooltip);
  useEffect(() => {
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") hideTooltip();
    };
    const onScroll = () => {
      if (anchor.current.element === document.activeElement) positionTooltip();
      else hideTooltip();
    };
    document.addEventListener("keydown", dismiss);
    window.addEventListener("resize", hideTooltip);
    window.addEventListener("scroll", onScroll);
    return () => {
      keepTooltip();
      document.removeEventListener("keydown", dismiss);
      window.removeEventListener("resize", hideTooltip);
      window.removeEventListener("scroll", onScroll);
    };
  }, [hideTooltip, keepTooltip, positionTooltip]);
  const { data: districts, error: districtError } = useSWR<
    Topology<{ districts: GeometryCollection }>
  >("/geo/cd-2026-albers.json", fetcher, { revalidateOnFocus: false });
  const { data: states, error: stateError } = useSWR<
    Topology<{ states: GeometryCollection }>
  >("/geo/states-albers.json", fetcher, { revalidateOnFocus: false });
  const shapes = useMemo(() => {
    if (!districts || !states) return null;
    const ds = feature(
      districts,
      districts.objects.districts,
    ) as FeatureCollection;
    const ss = feature(states, states.objects.states) as FeatureCollection;
    const make = (fs: FeatureCollection) =>
      fs.features.map((f) => ({
        key: String(f.properties?.raceId ?? f.properties?.state),
        state: String(f.properties?.state),
        name: String(f.properties?.name ?? f.properties?.raceId),
        d: path(f) ?? "",
        bounds: path.bounds(f),
      }));
    return { districts: make(ds), states: make(ss) };
  }, [districts, states]);
  useEffect(() => {
    if (!svg.current || !drawing.current || !shapes) return;
    const canvas = select(svg.current);
    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 12])
      .extent([
        [0, 0],
        [975, 610],
      ])
      .translateExtent([
        [-200, -150],
        [1175, 760],
      ])
      .on("zoom", (e) => {
        select(drawing.current).attr("transform", e.transform.toString());
      });
    canvas.call(behavior);
    const shape = shapes.states.find((s) => s.state === focusState);
    if (shape) {
      const [[x0, y0], [x1, y1]] = shape.bounds;
      const scale = Math.min(
        10,
        0.85 / Math.max((x1 - x0) / 975, (y1 - y0) / 610),
      );
      canvas.call(
        behavior.transform,
        zoomIdentity
          .translate(487.5, 305)
          .scale(scale)
          .translate(-(x0 + x1) / 2, -(y0 + y1) / 2),
      );
    } else canvas.call(behavior.transform, zoomIdentity);
    return () => {
      canvas.on(".zoom", null);
    };
  }, [focusState, shapes]);
  const moneyByRace = useMemo(
    () =>
      Map.groupBy(
        moneyRows.filter((r) => !group || r.groupKey === group),
        (r) => r.raceId,
      ),
    [moneyRows, group],
  );
  const oddsByRace = useMemo(
    () =>
      Map.groupBy(
        odds.filter((o) => o.raceId && o.probability !== null),
        (o) => o.raceId!,
      ),
    [odds],
  );
  const liveByRace = useMemo(
    () => new Map(live.map((r) => [r.raceId, r])),
    [live],
  );
  const moneyMax = Math.max(
    1,
    ...[...moneyByRace.values()].map((rs) =>
      rs.reduce(
        (s, r) =>
          s + r.forDem + r.forRep + r.againstDem + r.againstRep + r.other,
        0,
      ),
    ),
  );
  const info = (race: MapRace | undefined) => {
    if (!race)
      return { fill: noData, detail: "No election for this office in 2026" };
    if (mode === "money") {
      const rows = moneyByRace.get(race.id) ?? [];
      const sums = [
        rows.reduce((s, r) => s + r.forDem, 0),
        rows.reduce((s, r) => s + r.forRep, 0),
        rows.reduce((s, r) => s + r.againstDem, 0),
        rows.reduce((s, r) => s + r.againstRep, 0),
      ];
      const total =
        sums.reduce((s, n) => s + n, 0) + rows.reduce((s, r) => s + r.other, 0);
      if (total <= 0)
        return {
          fill: "url(#no-money)",
          detail:
            race.office === "G"
              ? "Governor finance is not covered"
              : "No reported outside spending for this selection",
        };
      const other = rows.reduce((s, r) => s + r.other, 0);
      const i = sums.indexOf(Math.max(...sums));
      if (other > Math.max(...sums))
        return {
          fill: "#8C6A1C",
          detail: `${money(total)} outside spending; largest category: other parties. ${rows.map((r) => r.groupName).join(", ")}`,
        };
      const intensity = Math.min(
        1,
        Math.log10(1 + total) / Math.log10(1 + moneyMax),
      );
      const fill =
        i === 0 || i === 3
          ? intensity > 0.8
            ? dem
            : intensity > 0.55
              ? "#6B8FDB"
              : "#A9BFEA"
          : intensity > 0.8
            ? rep
            : intensity > 0.55
              ? "#DB6F66"
              : "#EDB0AB";
      return {
        fill,
        detail: `${money(total)} outside spending; largest direction: ${["supporting Democrats", "supporting Republicans", "opposing Democrats", "opposing Republicans"][i]}. ${rows
          .slice(0, 3)
          .map((r) => r.groupName)
          .join(
            ", ",
          )}. Via ${[...new Set(rows.flatMap((r) => r.committees))].slice(0, 3).join("; ")}`,
      };
    }
    if (mode === "odds") {
      const oddsInfo = mapOdds(oddsByRace.get(race.id) ?? []);
      return {
        ...oddsInfo,
        fill:
          oddsInfo.fill === "#E4E7EC"
            ? noData
            : oddsInfo.fill === "#B9B8B4"
              ? "var(--color-map-even)"
              : oddsInfo.fill,
      };
    }
    if (mode === "results") {
      const r = liveByRace.get(race.id);
      const leader = r?.candidates.find(
        (c) => c.id === (r.call?.candidateId ?? r.leaderId),
      );
      return {
        fill: leader
          ? leader.party === "DEM"
            ? r?.call
              ? dem
              : "#A9BFEA"
            : leader.party === "REP"
              ? r?.call
                ? rep
                : "#EDB0AB"
              : "#8C6A1C"
          : noData,
        detail: r?.totalVotes
          ? `${r.call ? "Called for" : "Leading:"} ${leader?.name ?? "Tie"}; ${r.totalVotes.toLocaleString()} votes${r.reportingPct === null ? "" : `; ${r.reportingPct}% reporting`}`
          : "No results reported",
      };
    }
    return { fill: "var(--color-map-race)", detail: race.title };
  };
  const visible = races.filter(
    (r) =>
      r.office === layer &&
      r.stage === "general" &&
      (!focusState || r.state === focusState),
  );
  const raceFor = (state: string) =>
    races.find(
      (r) => r.state === state && r.office === layer && r.stage === "general",
    );
  const hoverInfo = hover ? info(hover.race) : null;
  return (
    <section aria-label="Election map">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          className="flex rounded-lg border border-rule bg-surface p-1"
          role="group"
          aria-label="Office"
        >
          {(
            [
              ["H", "House"],
              ["S", "Senate"],
              ["G", "Governor"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              aria-pressed={layer === value}
              onClick={() => {
                hideTooltip();
                setLayer(value);
              }}
              className={`min-h-11 rounded-md px-4 py-2 text-sm font-semibold ${layer === value ? "bg-action text-on-action" : "text-muted"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="text-sm">
          View{" "}
          <select
            className="rounded border border-control bg-surface p-2"
            value={mode}
            onChange={(e) => {
              hideTooltip();
              setMode(e.target.value as Mode);
            }}
          >
            <option value="races">All races</option>
            <option value="money">Outside money</option>
            <option value="odds">Market odds</option>
            <option value="results">Results</option>
          </select>
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          Zoom to{" "}
          <select
            value={focusState}
            onChange={(e) => {
              hideTooltip();
              setFocusState(e.target.value);
            }}
            className="rounded border border-control bg-surface p-2"
          >
            <option value="">United States</option>
            {STATE_CODES.map((st) => (
              <option key={st} value={st}>
                {STATE_NAMES[st]}
              </option>
            ))}
          </select>
        </label>
        {mode === "money" && (
          <label className="text-sm">
            Funding source{" "}
            <select
              value={group}
              onChange={(e) => {
                hideTooltip();
                setGroup(e.target.value);
              }}
              className="max-w-60 rounded border border-control bg-surface p-2"
            >
              <option value="">All outside money</option>
              {groups.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          onClick={() => {
            hideTooltip();
            setFocusState("");
            if (svg.current)
              select(svg.current).call(
                zoom<SVGSVGElement, unknown>().on("zoom", (e) =>
                  select(drawing.current).attr(
                    "transform",
                    e.transform.toString(),
                  ),
                ).transform,
                zoomIdentity,
              );
          }}
          className="rounded-md px-3 text-sm underline"
        >
          Reset map
        </button>
      </div>
      <div
        ref={mapContainer}
        className="relative mt-4 overflow-hidden rounded-lg border border-rule bg-surface"
      >
        <svg
          ref={svg}
          viewBox="0 0 975 610"
          role="img"
          aria-label={`2026 ${layer === "H" ? "House" : layer === "S" ? "Senate" : "governor"} election map, ${mode}. Full text table follows.`}
          className="w-full touch-pan-y"
          onPointerDown={hideTooltip}
          onWheel={hideTooltip}
        >
          <defs>
            <pattern
              id="no-money"
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
            >
              <rect width="6" height="6" fill={noData} />
              <path
                d="M0 6L6 0"
                stroke="var(--color-map-hatch)"
                strokeWidth=".7"
              />
            </pattern>
          </defs>
          <g ref={drawing}>
            {shapes?.states.map((s) => {
              const race = raceFor(s.state);
              const style = info(race);
              return (
                <g key={s.key}>
                  {layer === "H" ? (
                    <path
                      d={s.d}
                      fill={noData}
                      stroke="var(--color-map-boundary)"
                      strokeWidth=".5"
                    />
                  ) : (
                    <a
                      href={
                        race
                          ? `/race/${race.id}`
                          : `/state/${s.state.toLowerCase()}`
                      }
                      aria-label={`${s.name}: ${style.detail}`}
                      {...tooltipEvents(s.key, s.name, race)}
                    >
                      <path
                        d={s.d}
                        fill={style.fill}
                        stroke="var(--color-map-boundary)"
                        strokeWidth=".6"
                        vectorEffect="non-scaling-stroke"
                        className="map-fill"
                      />
                    </a>
                  )}
                </g>
              );
            })}
            {layer === "H" &&
              shapes?.districts.map((s) => {
                const race = races.find((r) => r.id === s.key);
                const style = info(race);
                return (
                  <a
                    key={s.key}
                    href={`/race/${s.key}`}
                    aria-label={`${race?.title ?? s.key}: ${style.detail}`}
                    {...tooltipEvents(s.key, race?.title ?? s.key, race)}
                  >
                    <path
                      d={s.d}
                      fill={style.fill}
                      stroke="var(--color-map-boundary)"
                      strokeWidth=".3"
                      vectorEffect="non-scaling-stroke"
                      className="map-fill"
                    />
                  </a>
                );
              })}
          </g>
        </svg>
        {hover && hoverInfo && (
          <div
            ref={tooltip}
            id={tooltipId}
            role="tooltip"
            onPointerEnter={keepTooltip}
            onPointerLeave={scheduleHide}
            className="absolute z-10 w-80 max-w-[calc(100%_-_1rem)] overflow-y-auto rounded-lg border border-rule bg-surface-raised p-4 text-sm shadow-map-tooltip"
          >
            <p className="mb-1 text-muted">
              {layer === "H" ? "House" : layer === "S" ? "Senate" : "Governor"}
              {" · "}
              {
                {
                  races: "All races",
                  money: "Outside money",
                  odds: "Market odds",
                  results: "Results",
                }[mode]
              }
            </p>
            <p className="flex items-center gap-2 font-semibold">
              <span
                aria-hidden="true"
                className="h-3 w-3 shrink-0 rounded-sm border border-rule"
                style={{
                  backgroundColor: !hoverInfo.fill.startsWith("url(")
                    ? hoverInfo.fill
                    : noData,
                }}
              />
              {hover.title}
            </p>
            <p className="mt-2">{hoverInfo.detail}</p>
          </div>
        )}
        {!shapes && (
          <p className="absolute inset-x-5 top-5 text-sm">
            {districtError || stateError
              ? "Map unavailable. All races are in the table below."
              : "Loading district boundaries…"}
          </p>
        )}
      </div>
      <div className="mt-4 text-sm">
        {mode === "odds" && (
          <div
            aria-label="Democratic win probability scale"
            className="mb-3 max-w-md"
          >
            <p className="mb-2 font-medium">Democratic win probability</p>
            <div className="grid grid-cols-5 gap-1">
              {[
                ["#C2352B", "Under 20%"],
                ["#EDB0AB", "20 to 40%"],
                ["var(--color-map-even)", "40 to 60%"],
                ["#A9BFEA", "60 to 80%"],
                ["#2459C7", "80%+"],
              ].map(([color, label]) => (
                <div key={label}>
                  <div
                    aria-hidden="true"
                    className="mb-1 h-2 rounded-sm"
                    style={{ background: color }}
                  />
                  <span className="text-muted">{label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {mode === "odds" && (
          <div className="mb-2 flex flex-wrap gap-x-4 gap-y-2 text-muted">
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-3 w-3 rounded-sm bg-not-up"
              />
              No current quote
            </span>
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-3 w-3 rounded-sm bg-other"
              />
              Independent or other party ahead
            </span>
          </div>
        )}
        <p className="text-muted">
          {mode === "money"
            ? "Blue favors Democrats; red favors Republicans. Darker shades mean more spending. Hatching means no reported spending. Open the race table for amounts and sources."
            : mode === "odds"
              ? "Select a race for prices and sources."
              : mode === "results"
                ? "Solid colors mark called races; pale colors mark leads. Gray means no results yet."
                : "Select a race for candidates and funding. Scroll or pinch to zoom."}
        </p>
      </div>
      <details className="mt-4 border-y border-rule" open={!!focusState}>
        <summary className="font-semibold">
          All {visible.length}{" "}
          {layer === "H" ? "House" : layer === "S" ? "Senate" : "governor"}{" "}
          races in a table
        </summary>
        <div
          className="mt-3 max-h-[32rem] overflow-auto"
          tabIndex={0}
          role="region"
          aria-label="Race table"
        >
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-rule text-left">
                <th className="py-3">Race</th>
                <th>Selected view</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-4 text-left font-normal">
                    <Link href={`/race/${r.id}`}>{r.title}</Link>
                  </th>
                  <td>{info(r).detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
