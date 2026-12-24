var ALLOWED_ORIGIN = "https://qbaman.xyz";
var GAMES = ["reaction", "snake", "aim", "dino", "flight"];
function json(body, status, headers) {
  var resultHeaders = new Headers(headers || {});
  resultHeaders.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(body), { status: status, headers: resultHeaders });
}

function corsHeaders(origin) {
  var headers = new Headers();
  if (origin === ALLOWED_ORIGIN) {
    headers.set("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
    headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    headers.set("Access-Control-Max-Age", "86400");
    headers.set("Vary", "Origin");
  }
  return headers;
}

function weekStart(now = new Date()) {
  var d = new Date(now);
  d.setUTCHours(0,0,0,0);
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay()+6)%7);
  return d.toISOString().slice(0,10);
}
function scoreKey(game, weekly) {
  return weekly ? "weekly:" + weekStart() + ":" + game : "scores:" + game;
}

function sortScores(entries, game) {
  entries.sort(function (a, b) {
    if (a.score !== b.score) {
      return game === "reaction" ? a.score - b.score : b.score - a.score;
    }
    return b.date.localeCompare(a.date);
  });
  return entries;
}

async function readScores(kv, game, weekly) {
  var stored = await kv.get(scoreKey(game, weekly), "json");
  return Array.isArray(stored) ? stored : [];
}

async function getScores(kv, game, weekly) {
  if (game === "all") {
    var groups = await Promise.all(GAMES.map(function (item) {
      return readScores(kv, item, weekly);
    }));
    return groups
      .reduce(function (all, group) { return all.concat(group); }, [])
      .sort(function (a, b) { return b.date.localeCompare(a.date); })
      .slice(0, 10);
  }
  if (!GAMES.includes(game)) return null;
  return sortScores(await readScores(kv, game, weekly), game).slice(0, 10);
}

async function handle(request, env) {
  var origin = request.headers.get("Origin");
  var headers = corsHeaders(origin);
  var url = new URL(request.url);

  if (origin !== null && origin !== ALLOWED_ORIGIN) {
    return json({ error: "origin not allowed" }, 403);
  }
  if (request.method === "OPTIONS") {
    if (origin !== ALLOWED_ORIGIN || request.headers.get("Access-Control-Request-Method") !== "GET")
      return new Response(null, { status: 403 });
    return new Response(null, { status: 204, headers: headers });
  }
  if (url.pathname === "/capabilities" && request.method === "GET") return json({weekly: true, submissions: false, verified: false}, 200, headers);
  if (url.pathname !== "/scores") return json({ error: "not found" }, 404, headers);

  if (request.method === "GET") {
    var game = url.searchParams.get("game");
    if (!game) return json({ error: "game is required" }, 400, headers);
    var entries = await getScores(env.SCORES, game, url.searchParams.get("period") === "week");
    if (!entries) return json({ error: "invalid game" }, 400, headers);
    headers.set("X-Score-Verification", "unverified");
    return json(entries, 200, headers);
  }
  // No browser can authorize a score. Deny before reading a body or accessing KV.
  headers.set("Allow", "GET, OPTIONS");
  return json({ error: "read only" }, 405, headers);
}

export default { fetch: handle };
