import http from "k6/http";
import { check, sleep } from "k6";
import { Rate } from "k6/metrics";
const edgeHits = new Rate("edge_cache_hits");
export const options = {
  vus: Number(__ENV.VUS || 2000),
  duration: __ENV.DURATION || "90s",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<1000"],
    ...(__ENV.ORIGIN ? {} : { edge_cache_hits: ["rate>0.95"] }),
  },
};
export default function pollLive() {
  if (__ITER === 0 && !__ENV.BURST) sleep(Math.random() * 15);
  const response = http.get(
    `${__ENV.BASE_URL || "http://127.0.0.1:3001"}/api/live`,
    { headers: { "Accept-Encoding": "gzip" } },
  );
  check(response, {
    "live snapshot returned": (r) =>
      r.status === 200 && r.json("races")?.length > 0,
  });
  if (!__ENV.ORIGIN)
    edgeHits.add(response.headers["Cf-Cache-Status"] === "HIT");
  sleep(15);
}
