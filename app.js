(() => {
  const STORAGE_KEY = "scorekeeper.game.v1";
  const MAX_PLAYERS = 16;
  const COLORS = [
    { accent: "#FF3B30", ink: "#ffffff" },
    { accent: "#FF9500", ink: "#1a1200" },
    { accent: "#FFD60A", ink: "#1a1600" },
    { accent: "#34C759", ink: "#06210f" },
    { accent: "#00C7BE", ink: "#042422" },
    { accent: "#007AFF", ink: "#ffffff" },
    { accent: "#5856D6", ink: "#ffffff" },
    { accent: "#AF52DE", ink: "#ffffff" },
    { accent: "#FF2D55", ink: "#ffffff" },
    { accent: "#64D2FF", ink: "#06202b" },
    { accent: "#30D158", ink: "#06210f" },
    { accent: "#FF9F0A", ink: "#1a1200" },
    { accent: "#BF5AF2", ink: "#ffffff" },
    { accent: "#FF375F", ink: "#ffffff" },
    { accent: "#5E5CE6", ink: "#ffffff" },
    { accent: "#66D4CF", ink: "#042422" },
  ];

  const playersEl = document.getElementById("players");
  const addPlayerBtn = document.getElementById("addPlayerBtn");
  const undoBtn = document.getElementById("undoBtn");
  const resetBtn = document.getElementById("resetBtn");
  const newGameBtn = document.getElementById("newGameBtn");
  const sheetBackdrop = document.getElementById("sheetBackdrop");
  const customSheet = document.getElementById("customSheet");
  const customPlayerName = document.getElementById("customPlayerName");
  const customDisplay = document.getElementById("customDisplay");
  const customPad = document.getElementById("customPad");
  const customMinus = document.getElementById("customMinus");
  const customPlus = document.getElementById("customPlus");
  const customCancel = document.getElementById("customCancel");
  const confirmSheet = document.getElementById("confirmSheet");
  const confirmTitle = document.getElementById("confirmTitle");
  const confirmMessage = document.getElementById("confirmMessage");
  const confirmNo = document.getElementById("confirmNo");
  const confirmYes = document.getElementById("confirmYes");

  let state = loadState();
  let customPlayerId = null;
  let customValue = "0";
  let confirmAction = null;
  let editingId = null;

  function uid() {
    return "p" + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  function defaultPlayers() {
    return [
      { id: uid(), name: "Player 1", score: 0, color: 0, lastDelta: 0 },
      { id: uid(), name: "Player 2", score: 0, color: 1, lastDelta: 0 },
    ];
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { players: defaultPlayers(), undo: null };
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.players) || parsed.players.length === 0) {
        return { players: defaultPlayers(), undo: null };
      }
      const players = parsed.players.slice(0, MAX_PLAYERS).map((player, index) => ({
        id: String(player.id || uid()),
        name: String(player.name || `Player ${index + 1}`).slice(0, 24),
        score: Number.isFinite(Number(player.score)) ? Math.trunc(Number(player.score)) : 0,
        color: Number.isInteger(player.color) ? player.color % COLORS.length : index % COLORS.length,
        lastDelta: Number.isFinite(Number(player.lastDelta)) ? Math.trunc(Number(player.lastDelta)) : 0,
      }));
      return { players, undo: parsed.undo || null };
    } catch (err) {
      return { players: defaultPlayers(), undo: null };
    }
  }

  function saveState() {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        players: state.players,
        undo: state.undo,
      })
    );
  }

  function snapshotScores() {
    return state.players.map((player) => ({
      id: player.id,
      score: player.score,
      lastDelta: player.lastDelta || 0,
    }));
  }

  function leaderIds() {
    if (state.players.length === 0) return new Set();
    const scores = state.players.map((player) => player.score);
    const max = Math.max(...scores);
    const min = Math.min(...scores);
    if (max === min) return new Set();
    return new Set(state.players.filter((player) => player.score === max).map((player) => player.id));
  }

  function nextColor() {
    const used = new Set(state.players.map((player) => player.color));
    for (let i = 0; i < COLORS.length; i += 1) {
      if (!used.has(i)) return i;
    }
    return state.players.length % COLORS.length;
  }

  function applyScore(playerId, delta) {
    const player = state.players.find((item) => item.id === playerId);
    if (!player || !delta) return;
    state.undo = snapshotScores();
    player.score += delta;
    player.lastDelta = delta;
    saveState();
    render();
  }

  function undoLast() {
    if (!state.undo) return;
    const previous = new Map(state.undo.map((item) => [item.id, item.score]));
    state.players.forEach((player) => {
      if (previous.has(player.id)) {
        player.score = previous.get(player.id);
        const prev = state.undo.find((item) => item.id === player.id);
        player.lastDelta = prev && Number.isFinite(Number(prev.lastDelta)) ? Number(prev.lastDelta) : 0;
      }
    });
    state.undo = null;
    saveState();
    render();
  }

  function addPlayer() {
    if (state.players.length >= MAX_PLAYERS) return;
    const number = state.players.length + 1;
    state.players.push({
      id: uid(),
      name: `Player ${number}`,
      score: 0,
      color: nextColor(),
      lastDelta: 0,
    });
    saveState();
    render();
  }

  function removePlayer(playerId) {
    if (state.players.length <= 1) return;
    state.players = state.players.filter((player) => player.id !== playerId);
    if (state.undo) {
      state.undo = state.undo.filter((item) => item.id !== playerId);
    }
    saveState();
    render();
  }

  function renamePlayer(playerId, name) {
    const player = state.players.find((item) => item.id === playerId);
    if (!player) return;
    const next = name.trim().slice(0, 24) || player.name;
    player.name = next;
    editingId = null;
    saveState();
    render();
  }

  function resetScores() {
    state.undo = snapshotScores();
    state.players.forEach((player) => {
      player.score = 0;
      player.lastDelta = 0;
    });
    saveState();
    render();
  }

  function newGame() {
    state = { players: defaultPlayers(), undo: null };
    saveState();
    render();
  }

  function openSheet(sheet) {
    sheetBackdrop.hidden = false;
    sheet.hidden = false;
  }

  function closeSheets() {
    sheetBackdrop.hidden = true;
    customSheet.hidden = true;
    confirmSheet.hidden = true;
    customPlayerId = null;
    confirmAction = null;
  }

  function openCustom(playerId) {
    const player = state.players.find((item) => item.id === playerId);
    if (!player) return;
    customPlayerId = playerId;
    customValue = "0";
    customPlayerName.textContent = player.name;
    customDisplay.textContent = customValue;
    openSheet(customSheet);
  }

  function askConfirm(title, message, action) {
    confirmTitle.textContent = title;
    confirmMessage.textContent = message;
    confirmAction = action;
    openSheet(confirmSheet);
  }

  function render() {
    const leaders = leaderIds();
    playersEl.replaceChildren();

    state.players.forEach((player) => {
      const color = COLORS[player.color] || COLORS[0];
      const card = document.createElement("article");
      card.className = "player-card" + (leaders.has(player.id) ? " leader" : "");
      card.style.setProperty("--accent", color.accent);
      card.style.setProperty("--accent-ink", color.ink);
      card.dataset.id = player.id;


      const body = document.createElement("div");
      body.className = "player-body";

      const head = document.createElement("div");
      head.className = "player-head";

      const crown = document.createElement("span");
      crown.className = "crown";
      crown.title = "Leader";
      crown.setAttribute("aria-label", "Leader");
      crown.textContent = "♛";

      if (editingId === player.id) {
        const input = document.createElement("input");
        input.className = "name-input";
        input.value = player.name;
        input.maxLength = 24;
        input.setAttribute("aria-label", "Player name");
        input.addEventListener("keydown", (event) => {
          if (event.key === "Enter") input.blur();
          if (event.key === "Escape") {
            editingId = null;
            render();
          }
        });
        input.addEventListener("blur", () => renamePlayer(player.id, input.value));
        head.append(crown, input);
        queueMicrotask(() => {
          input.focus();
          input.select();
        });
      } else {
        const nameBtn = document.createElement("button");
        nameBtn.type = "button";
        nameBtn.className = "player-name";
        nameBtn.textContent = player.name;
        nameBtn.addEventListener("click", () => {
          editingId = player.id;
          render();
        });
        head.append(crown, nameBtn);
      }

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "icon-btn";
      removeBtn.setAttribute("aria-label", `Remove ${player.name}`);
      removeBtn.textContent = "×";
      removeBtn.disabled = state.players.length <= 1;
      removeBtn.addEventListener("click", () => {
        askConfirm("Remove player?", `${player.name} will be removed from this game.`, () =>
          removePlayer(player.id)
        );
      });
      head.append(removeBtn);

      if (player.lastDelta) {
        const badge = document.createElement("span");
        badge.className = "delta " + (player.lastDelta > 0 ? "up" : "down");
        badge.textContent = (player.lastDelta > 0 ? "+" : "−") + Math.abs(player.lastDelta);
        badge.title = "Last change";
        badge.setAttribute("aria-label", "Last change " + (player.lastDelta > 0 ? "plus " : "minus ") + Math.abs(player.lastDelta));
        head.insertBefore(badge, removeBtn);
      }

      const scoreRow = document.createElement("div");
      scoreRow.className = "score-row";
      const scoreBtn = document.createElement("button");
      scoreBtn.type = "button";
      scoreBtn.className = "score-btn-lg";
      scoreBtn.textContent = String(player.score);
      scoreBtn.setAttribute("aria-label", `${player.name} score ${player.score}. Tap for custom points.`);
      scoreBtn.addEventListener("click", () => openCustom(player.id));
      scoreRow.append(scoreBtn);


      const controls = document.createElement("div");
      controls.className = "controls";
      [
        ["-5", -5, false],
        ["-1", -1, false],
        ["+1", 1, true],
        ["+5", 5, true],
      ].forEach(([label, delta, plus]) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "score-btn" + (plus ? " plus" : "");
        btn.textContent = label;
        btn.addEventListener("click", () => applyScore(player.id, delta));
        controls.append(btn);
      });
      const customBtn = document.createElement("button");
      customBtn.type = "button";
      customBtn.className = "custom-btn";
      customBtn.textContent = "+/−";
      customBtn.setAttribute("aria-label", `Custom points for ${player.name}`);
      customBtn.addEventListener("click", () => openCustom(player.id));
      controls.append(customBtn);

      // The score button sits to the right of the name; controls go on the row below.
      body.append(head, scoreBtn, controls);
      card.append(body);
      playersEl.append(card);
    });

    undoBtn.disabled = !state.undo;
    addPlayerBtn.disabled = state.players.length >= MAX_PLAYERS;
    addPlayerBtn.textContent =
      state.players.length >= MAX_PLAYERS ? "Player limit reached" : "+ Add Player";
  }

  addPlayerBtn.addEventListener("click", addPlayer);
  undoBtn.addEventListener("click", undoLast);
  resetBtn.addEventListener("click", () => {
    askConfirm("Reset scores?", "Every player score will go back to 0.", resetScores);
  });
  newGameBtn.addEventListener("click", () => {
    askConfirm("Start a new game?", "This clears the current players and scores.", newGame);
  });

  customPad.addEventListener("click", (event) => {
    const btn = event.target.closest("button");
    if (!btn) return;
    const digit = btn.dataset.digit;
    if (digit === "clear") customValue = "0";
    else if (digit === "back") customValue = customValue.length > 1 ? customValue.slice(0, -1) : "0";
    else if (customValue === "0") customValue = digit;
    else if (customValue.length < 6) customValue += digit;
    customDisplay.textContent = customValue;
  });

  customPlus.addEventListener("click", () => {
    const amount = Number(customValue);
    if (customPlayerId && amount) applyScore(customPlayerId, amount);
    closeSheets();
  });
  customMinus.addEventListener("click", () => {
    const amount = Number(customValue);
    if (customPlayerId && amount) applyScore(customPlayerId, -amount);
    closeSheets();
  });
  customCancel.addEventListener("click", closeSheets);
  confirmNo.addEventListener("click", closeSheets);
  confirmYes.addEventListener("click", () => {
    const action = confirmAction;
    closeSheets();
    if (action) action();
  });
  sheetBackdrop.addEventListener("click", closeSheets);

  render();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
  }
})();
