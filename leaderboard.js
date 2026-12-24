(function () {
  "use strict";

  var games = ["reaction", "snake", "aim", "dino", "flight"];

  function offer(game, score) {
    if (!window.ArcadeStats || !games.includes(game)) return;
    window.ArcadeStats.record(game, Number(score));
    document.dispatchEvent(new CustomEvent("leaderboard-saved", { detail: game }));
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
    var hasOpened = false;

    document.addEventListener("leaderboard-saved", function (event) {
      if (event.detail === currentGame || currentGame === "all") {
        if (toggle.getAttribute("aria-expanded") === "true") loadScores();
        else hasOpened = false;
      }
    });

    function loadScores() {
      rows.textContent = "";
      var selected = currentGame === "all" ? games : [currentGame];
      var entries = selected.flatMap(function (game) {
        return window.ArcadeStats.ranks(game, false).slice(0, 10).map(function (entry) {
          return { game: game, name: entry.name, score: entry.score };
        });
      });
      status.textContent = "unverified personal bests on this device only." +
        (entries.length ? "" : " no scores yet.");
      if (!entries.length) return;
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
