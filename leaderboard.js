(function () {
  "use strict";

  var API = "https://qbaman-scores.qbaman.workers.dev/scores";
  var NAME_KEY = "qbaman-leaderboard-name";
  var SCORE_RULES = {
    reaction: { min: 80, max: 2000, lowerIsBetter: true },
    snake: { min: 1, max: 500, lowerIsBetter: false },
    aim: { min: 1, max: 200, lowerIsBetter: false },
    flight: { min: 1, max: 100000, lowerIsBetter: false },
    dino: { min: 1, max: 100000, lowerIsBetter: false }
  };

  function readName() {
    try {
      return window.localStorage.getItem(NAME_KEY) || "aman";
    } catch (e) {
      return "aman";
    }
  }

  function isValidScore(game, score) {
    var rule = SCORE_RULES[game];
    return !!rule && Number.isInteger(score) && score >= rule.min && score <= rule.max;
  }

  function qualifies(game, score, entries) {
    var rule = SCORE_RULES[game];
    if (!entries || entries.length < 10) return true;
    var cutoff = Number(entries[entries.length - 1].score);
    return rule.lowerIsBetter ? score <= cutoff : score >= cutoff;
  }

  function offer(game, score, stillEligible) {
    if (window.ArcadeStats) window.ArcadeStats.record(game, Number(score));
    if (!isValidScore(game, score)) return;
    fetch(API + "?game=" + encodeURIComponent(game), { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("scores unavailable");
        return response.json();
      })
      .then(function (entries) {
        if ((!stillEligible || stillEligible()) && qualifies(game, score, entries)) showPrompt(game, score);
      })
      .catch(function () {});
  }

  function showPrompt(game, score) {
    if (document.getElementById("qbamanLeaderboardDialog")) return;

    var style = document.getElementById("qbamanLeaderboardStyles");
    if (!style) {
      style = document.createElement("style");
      style.id = "qbamanLeaderboardStyles";
      style.textContent =
        ".leaderboard-dialog{position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:24px;background:rgba(var(--bg-rgb),.84);font:700 16px Arial,Helvetica,sans-serif;color:var(--fg);text-transform:lowercase}" +
        ".leaderboard-dialog *{box-sizing:border-box}" +
        ".leaderboard-dialog-card{width:min(100%,360px);padding:26px;border:1px solid rgba(var(--fg-rgb),.35);border-radius:20px;background:var(--surface);box-shadow:0 0 34px rgba(var(--fg-rgb),.14);text-align:center}" +
        ".leaderboard-dialog h2{margin:0 0 8px;font-size:25px}" +
        ".leaderboard-dialog p{margin:0 0 18px;color:rgba(var(--fg-rgb),.65);line-height:1.45}" +
        ".leaderboard-dialog .leaderboard-dialog-hint{margin:10px 0 0;color:rgba(var(--fg-rgb),.45);font-size:12px}" +
        ".leaderboard-dialog input{width:100%;min-height:48px;padding:10px 14px;border:1px solid rgba(var(--fg-rgb),.45);border-radius:999px;background:var(--surface);color:var(--fg);font:inherit;text-transform:lowercase;text-align:center}" +
        ".leaderboard-dialog input:focus-visible,.leaderboard-dialog button:focus-visible{outline:2px solid var(--fg);outline-offset:3px}" +
        ".leaderboard-dialog-actions{display:flex;justify-content:center;gap:12px;margin-top:16px}" +
        ".leaderboard-dialog button{min-height:44px;padding:10px 18px;border:1px solid rgba(var(--fg-rgb),.45);border-radius:999px;background:var(--surface);color:var(--fg);font:inherit;text-transform:lowercase;cursor:pointer}" +
        ".leaderboard-dialog button[type=submit]{background:var(--fg);color:var(--surface)}" +
        ".leaderboard-dialog button:disabled{opacity:.55;cursor:default}" +
        ".leaderboard-dialog-status{min-height:1.4em;margin-top:12px!important;font-size:14px}" +
        "@media(prefers-reduced-motion:no-preference){.leaderboard-dialog-card{animation:leaderboard-in .2s ease-out}@keyframes leaderboard-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}}";
      document.head.appendChild(style);
    }

    var dialog = document.createElement("div");
    dialog.className = "leaderboard-dialog";
    dialog.id = "qbamanLeaderboardDialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "qbamanLeaderboardTitle");

    var card = document.createElement("div");
    card.className = "leaderboard-dialog-card";
    var title = document.createElement("h2");
    title.id = "qbamanLeaderboardTitle";
    title.textContent = "name for the leaderboard?";
    var prompt = document.createElement("p");
    prompt.textContent = "your score: " + formatScore(game, score);
    var form = document.createElement("form");
    var input = document.createElement("input");
    input.type = "text";
    input.name = "name";
    input.maxLength = 16;
    input.minLength = 1;
    input.required = true;
    input.autocomplete = "off";
    input.setAttribute("aria-label", "name");
    input.placeholder = "aman";
    input.value = readName();
    var hint = document.createElement("p");
    hint.className = "leaderboard-dialog-hint";
    hint.textContent = "keep it non-personal.";

    var actions = document.createElement("div");
    actions.className = "leaderboard-dialog-actions";
    var save = document.createElement("button");
    save.type = "submit";
    save.textContent = "save";
    var skip = document.createElement("button");
    skip.type = "button";
    skip.textContent = "skip";
    actions.appendChild(save);
    actions.appendChild(skip);
    var status = document.createElement("p");
    status.className = "leaderboard-dialog-status";
    status.setAttribute("role", "status");

    form.appendChild(input);
    form.appendChild(hint);
    form.appendChild(actions);
    form.appendChild(status);
    card.appendChild(title);
    card.appendChild(prompt);
    card.appendChild(form);
    dialog.appendChild(card);
    document.body.appendChild(dialog);

    dialog.addEventListener("pointerdown", function (event) {
      event.stopPropagation();
    });
    dialog.addEventListener("click", function (event) {
      event.stopPropagation();
    });
    dialog.addEventListener("keydown", function (event) {
      event.stopPropagation();
      if (event.key === "Escape") {
        closePrompt();
      } else if (event.key === "Tab") {
        var focusable = [input, save, skip];
        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
    skip.addEventListener("click", closePrompt);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var name = input.value.trim().toLowerCase();
      if (!/^[A-Za-z0-9_ ]{1,16}$/.test(name)) {
        status.textContent = "use 1-16 letters, numbers, spaces or underscores.";
        return;
      }

      save.disabled = true;
      status.textContent = "saving...";
      fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name, score: score, game: game })
      })
        .then(function (response) {
          return response.json().catch(function () {
            return { error: "couldn't save right now." };
          }).then(function (body) {
            if (!response.ok) throw new Error(body.error || "couldn't save right now.");
            return body;
          });
        })
        .then(function () {
          try {
            window.localStorage.setItem(NAME_KEY, name);
          } catch (e) {}
          document.dispatchEvent(new CustomEvent("leaderboard-saved", { detail: game }));
          status.textContent = "saved to the leaderboard.";
          window.setTimeout(closePrompt, 900);
        })
        .catch(function (error) {
          status.textContent = error.message && error.message !== "Failed to fetch"
            ? error.message.toLowerCase()
            : "couldn't save right now.";
          save.disabled = false;
        });
    });
    input.focus({ preventScroll: true });
    input.select();
  }

  function closePrompt() {
    var dialog = document.getElementById("qbamanLeaderboardDialog");
    if (dialog) dialog.remove();
  }

  function formatScore(game, score) {
    if (game === "reaction") return score + "ms";
    if (game === "flight") return score + (score === 1 ? " ring" : " rings");
    if (game === "aim") return score + (score === 1 ? " hit" : " hits");
    if (game === "dino") return score + " m";
    return String(score);
  }

  function initListing(section) {
    var fixedGame = section.getAttribute("data-leaderboard-game");
    var toggle = section.querySelector(".leaderboard-toggle");
    var status = section.querySelector(".leaderboard-status");
    var rows = section.querySelector(".leaderboard-rows");
    var filters = section.querySelectorAll(".leaderboard-filter");
    var currentGame = fixedGame || "all";
    var requestNumber = 0;
    var hasOpened = false;

    document.addEventListener("leaderboard-saved", function (event) {
      if (event.detail === currentGame || currentGame === "all") {
        if (toggle.getAttribute("aria-expanded") === "true") loadScores();
        else hasOpened = false;
      }
    });

    function loadScores() {
      var number = ++requestNumber;
      status.textContent = "loading leaderboard...";
      rows.textContent = "";
      fetch(API + "?game=" + encodeURIComponent(currentGame), { cache: "no-store" })
        .then(function (response) {
          if (!response.ok) throw new Error("scores unavailable");
          return response.json();
        })
        .then(function (entries) {
          if (number !== requestNumber) return;
          if (!Array.isArray(entries) || entries.length === 0) {
            status.textContent = "no scores yet.";
            return;
          }
          status.textContent = currentGame === "all" ? "select a game to see its ranked scores." : "";
          if (currentGame !== "all" && SCORE_RULES[currentGame]) {
            entries = entries.slice().sort(function (a, b) {
              return SCORE_RULES[currentGame].lowerIsBetter ? Number(a.score) - Number(b.score) : Number(b.score) - Number(a.score);
            });
          }
          var header = document.createElement("div");
          header.className = "leaderboard-row leaderboard-head";
          header.setAttribute("aria-hidden", "true");
          [
            ["leaderboard-rank", "rank"],
            ["leaderboard-name", "name"],
            ["leaderboard-score", "score"],
            ["leaderboard-game", "game"]
          ].forEach(function (column) {
            addCell(header, column[0], column[1]);
          });
          rows.appendChild(header);
          entries.forEach(function (entry, index) {
            var row = document.createElement("div");
            row.className = "leaderboard-row";
            row.setAttribute("role", "listitem");
            if (currentGame !== "all" && index < 3) row.classList.add("top-three");
            if (currentGame !== "all" && index === 0) row.classList.add("rank-one");
            addCell(row, "leaderboard-rank", currentGame === "all" ? "—" : String(index + 1));
            addCell(row, "leaderboard-name", entry.name);
            addCell(row, "leaderboard-score", formatScore(entry.game, Number(entry.score)));
            addCell(row, "leaderboard-game", entry.game === "flight" ? "night flight" : entry.game);
            rows.appendChild(row);
          });
        })
        .catch(function () {
          if (number === requestNumber) status.textContent = "leaderboard unavailable.";
        });
    }

    function addCell(row, className, value) {
      var cell = document.createElement("span");
      cell.className = className;
      cell.textContent = value;
      row.appendChild(cell);
    }

    section.addEventListener("pointerdown", function (event) {
      event.stopPropagation();
    });
    section.addEventListener("click", function (event) {
      event.stopPropagation();
    });
    section.addEventListener("keydown", function (event) {
      event.stopPropagation();
    });

    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      section.classList.toggle("is-open", open);
      if (open && !hasOpened) {
        hasOpened = true;
        loadScores();
      }
    });

    Array.prototype.forEach.call(filters, function (filter) {
      filter.addEventListener("click", function () {
        if (filter.getAttribute("data-game") === currentGame) return;
        currentGame = filter.getAttribute("data-game");
        Array.prototype.forEach.call(filters, function (item) {
          item.setAttribute("aria-pressed", item === filter ? "true" : "false");
        });
        loadScores();
      });
    });
  }

  window.QbamanLeaderboard = { offer: offer };
  var mainListing = document.getElementById("leaderboard");
  if (mainListing) initListing(mainListing);
  Array.prototype.forEach.call(
    document.querySelectorAll("[data-leaderboard-game]"),
    initListing
  );
})();
