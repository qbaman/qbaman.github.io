var ALLOWED_ORIGIN = "https://qbaman.xyz";
var GAMES = ["reaction", "snake", "aim", "dino", "flight"];
var LIMIT_PER_HOUR = 10;
var MAX_ENTRIES = 50;
var NAME_PATTERN = /^[A-Za-z0-9_ ]{1,16}$/;
var PROFANITY = ["ass", "asshole", "bastard", "bitch", "cunt", "fuck", "motherfucker", "shit", "slut", "whore"];

function json(body, status, headers) {
  var resultHeaders = new Headers(headers || {});
  resultHeaders.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(body), { status: status, headers: resultHeaders });
}

function corsHeaders(origin) {
  var headers = new Headers();
  if (origin === ALLOWED_ORIGIN) {
    headers.set("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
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

function isProfane(name) {
  var normalized = name.toLowerCase().replace(/[^a-z0-9]+/g, " ");
  var words = normalized.split(/\s+/);
  return PROFANITY.some(function (word) {
    return words.indexOf(word) !== -1;
  });
}

function validateScore(game, score) {
  if (!GAMES.includes(game) || !Number.isInteger(score)) return false;
  if (game === "reaction") return score >= 80 && score <= 2000;
  if (game === "snake") return score >= 1 && score <= 500;
  if (game === "aim") return score >= 1 && score <= 200;
  return score >= 1 && score <= 100000;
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

async function checkRateLimit(kv, ip) {
  if (!ip) return true;
  var bytes = new TextEncoder().encode(ip);
  var digest = await crypto.subtle.digest("SHA-256", bytes);
  var hash = Array.from(new Uint8Array(digest)).map(function (value) {
    return value.toString(16).padStart(2, "0");
  }).join("");
  var hour = Math.floor(Date.now() / 3600000);
  var key = "rate:" + hash + ":" + hour;
  var count = Number(await kv.get(key) || "0");
  if (count >= LIMIT_PER_HOUR) return false;
  await kv.put(key, String(count + 1), { expirationTtl: 3600 });
  return true;
}

async function handle(request, env) {
  var origin = request.headers.get("Origin");
  var headers = corsHeaders(origin);
  var url = new URL(request.url);

  if (origin && origin !== ALLOWED_ORIGIN) {
    return json({ error: "origin not allowed" }, 403);
  }
  if (request.method === "OPTIONS") {
    if (origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
    return new Response(null, { status: 204, headers: headers });
  }
  if (url.pathname === "/capabilities" && request.method === "GET") return json({weekly: true}, 200, headers);
  if (url.pathname !== "/scores") return json({ error: "not found" }, 404, headers);

  if (request.method === "GET") {
    var game = url.searchParams.get("game");
    if (!game) return json({ error: "game is required" }, 400, headers);
    var entries = await getScores(env.SCORES, game, url.searchParams.get("period") === "week");
    if (!entries) return json({ error: "invalid game" }, 400, headers);
    return json(entries, 200, headers);
  }
  if (request.method !== "POST") {
    return json({ error: "method not allowed" }, 405, headers);
  }

  var length = Number(request.headers.get("Content-Length") || 0);
  if (length > 1024) return json({ error: "request too large" }, 413, headers);
  var body;
  try {
    var text = await request.text();
    if (text.length > 1024) return json({ error: "request too large" }, 413, headers);
    body = JSON.parse(text);
  } catch (error) {
    return json({ error: "invalid json" }, 400, headers);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "invalid request" }, 400, headers);
  }

  var name = typeof body.name === "string" ? body.name.trim() : "";
  if (!NAME_PATTERN.test(name)) {
    return json({ error: "name must be 1-16 letters, numbers, spaces or underscores" }, 400, headers);
  }
  if (isProfane(name)) return json({ error: "name is not allowed" }, 400, headers);
  name = name.toLowerCase();
  if (!validateScore(body.game, body.score)) {
    return json({ error: "invalid game or score" }, 400, headers);
  }

  var ip = request.headers.get("CF-Connecting-IP");
  if (!await checkRateLimit(env.SCORES, ip)) {
    return json({ error: "rate limit reached; try again later" }, 429, headers);
  }

  var score = {
    name: name,
    score: body.score,
    game: body.game,
    date: new Date().toISOString()
  };
  var current = await readScores(env.SCORES, body.game);
  if (current.some(function (x) {return x.name === score.name && x.score === score.score && Date.now() - Date.parse(x.date) < 60000;})) {
    return json({ error: "duplicate score; try again later" }, 409, headers);
  }
  current.push(score);
  sortScores(current, body.game);
  await env.SCORES.put(scoreKey(body.game), JSON.stringify(current.slice(0, MAX_ENTRIES)));
  var weekly = await readScores(env.SCORES, body.game, true);
  weekly.push(score);
  sortScores(weekly, body.game);
  await env.SCORES.put(scoreKey(body.game, true), JSON.stringify(weekly.slice(0, MAX_ENTRIES)), {expirationTtl: 1209600});
  return json({ ok: true, score: score }, 201, headers);
}

export default {
  fetch: handle
};

