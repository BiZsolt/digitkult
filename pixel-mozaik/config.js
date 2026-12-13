/**
 * Közösségi Pixel Art Mozaik — Megosztott konfiguráció és API kliens
 *
 * BEÁLLÍTÁS:
 * Miután közzétetted a google-apps-script/Code.gs fájlt Webalkalmazásként,
 * másold be a kapott URL-t az alábbi API_URL mezőbe
 * (pl. "https://script.google.com/macros/s/AKfycb.../exec").
 *
 * Amíg az API_URL üres (""), az oldalak Helyi Demó Módban futnak
 * a böngésző tárhelyén (demó kódok: DEMO1..DEMO126, demó tanári PIN: "1234").
 */
window.PIXEL_MURAL_CONFIG = {
  // Másold be ide a közzétett Google Apps Script Web App URL-t:
  API_URL: "https://script.google.com/macros/s/AKfycbz7-mtreB7wklfHAs0GXFwDefo3l9hggGf2sx_wbAX5NUNtJQlxeHB5ekDnkOmwHl25bA/exec",

  // A közösségi kép és a nyomtatható A2 poszter címe
  PROJECT_TITLE: "Közösségi Pixel Art Mozaik",
  PROJECT_SUBTITLE: "126 alkotó • 14 × 9 csempe • 30 × 30 pixel",

  // Rácsméret (14 × 9 = 126 csempe — 30 × 30 pixel / csempe = 420 × 270 px)
  COLS: 14,
  ROWS: 9,
  TOTAL_TILES: 126,
  TILE_SIZE: 30, // 30 × 30 pixel / csempe (teljes kép: 420 × 270 px)

  // Automatikus frissítési időközök (milliszekundumban)
  DISPLAY_POLL_MS: 5000,
  NEIGHBOR_POLL_MS: 12000,

  // 32 színű, nyomtatásbarát színpaletta (4 sor × 8 szín)
  // Kódolás: '.' = üres / fehér papír, '0'-'9' és 'A'-'V' = 0..31. palettaszín
  PALETTE_CHARS: "0123456789ABCDEFGHIJKLMNOPQRSTUV",
  PALETTE: [
    // 1. sor: Semleges és bőr-/földszínek
    { ch: "0", hex: "#FFFFFF", name: "Hófehér" },
    { ch: "1", hex: "#D9DCE3", name: "Világosszürke" },
    { ch: "2", hex: "#8F98A8", name: "Szürke" },
    { ch: "3", hex: "#434A57", name: "Antracit" },
    { ch: "4", hex: "#1A1D24", name: "Fekete" },
    { ch: "5", hex: "#FFE0C2", name: "Világos barack" },
    { ch: "6", hex: "#E0A47A", name: "Meleg barna" },
    { ch: "7", hex: "#8C5332", name: "Gesztenyebarna" },

    // 2. sor: Pirosak, rózsaszínek, narancsok, sárgák
    { ch: "8", hex: "#5C2D1B", name: "Sötétbarna" },
    { ch: "9", hex: "#B81D38", name: "Bíborvörös" },
    { ch: "A", hex: "#F03A47", name: "Élénkpiros" },
    { ch: "B", hex: "#FF7A8A", name: "Korallrózsaszín" },
    { ch: "C", hex: "#FF9E2C", name: "Narancssárga" },
    { ch: "D", hex: "#FFC83D", name: "Aranysárga" },
    { ch: "E", hex: "#FFF066", name: "Citromsárga" },
    { ch: "F", hex: "#FFF7CC", name: "Krémszín" },

    // 3. sor: Zöldek és türkizek
    { ch: "G", hex: "#C5E84A", name: "Limezöld" },
    { ch: "H", hex: "#5CC94B", name: "Fűzöld" },
    { ch: "I", hex: "#228B4E", name: "Erdőzöld" },
    { ch: "J", hex: "#144D36", name: "Sötétzöld" },
    { ch: "K", hex: "#73E8D4", name: "Mentazöld" },
    { ch: "L", hex: "#1EB8B8", name: "Türkiz" },
    { ch: "M", hex: "#147A8C", name: "Mélytürkiz" },
    { ch: "N", hex: "#A6E3FF", name: "Jégkék" },

    // 4. sor: Kékek, lilák, magenták
    { ch: "O", hex: "#38A3F1", name: "Égkék" },
    { ch: "P", hex: "#245CE0", name: "Királykék" },
    { ch: "Q", hex: "#1B2D7A", name: "Sötétkék" },
    { ch: "R", hex: "#D2B8FF", name: "Levendula" },
    { ch: "S", hex: "#9B64F7", name: "Élénklila" },
    { ch: "T", hex: "#652EC7", name: "Mélylila" },
    { ch: "U", hex: "#E047B0", name: "Magenta" },
    { ch: "V", hex: "#FFAED8", name: "Rágógumi rózsaszín" }
  ]
};

(function () {
  const CFG = window.PIXEL_MURAL_CONFIG;
  const EMPTY_TILE = ".".repeat(CFG.TILE_SIZE * CFG.TILE_SIZE);

  const CHAR_TO_HEX = { ".": null };
  CFG.PALETTE.forEach((c) => {
    CHAR_TO_HEX[c.ch] = c.hex;
  });

  const urlParams = new URLSearchParams(window.location.search);
  const forceDemo = urlParams.get("demo") === "1";
  const apiOverride = urlParams.get("api");
  const effectiveApiUrl = forceDemo ? "" : (apiOverride || CFG.API_URL || "").trim();
  const isDemoMode = !effectiveApiUrl;

  const DEMO_STORAGE_KEY = "community_pixel_mural_demo_v2_30px";
  const DEMO_TEACHER_PIN = "1234";

  function sanitizePixels(str) {
    const len = CFG.TILE_SIZE * CFG.TILE_SIZE;
    if (typeof str !== "string" || str.length !== len) return EMPTY_TILE;
    return str;
  }

  function hasAnyPaintedPixel(pixels) {
    return typeof pixels === "string" && /[^.]/.test(pixels);
  }

  function tileCoords(tileNumber) {
    const idx = tileNumber - 1;
    return {
      row: Math.floor(idx / CFG.COLS) + 1,
      col: (idx % CFG.COLS) + 1
    };
  }

  // Extract all 8 surrounding tiles (tl, t, tr, l, r, bl, b, br) for 3×3 neighborhood view & edge peek
  function extractNeighborTiles(tilesByNumber, tileNumber) {
    const { row, col } = tileCoords(tileNumber);
    const getAt = (dr, dc) => {
      const r = row + dr;
      const c = col + dc;
      if (r < 1 || r > CFG.ROWS || c < 1 || c > CFG.COLS) return null;
      const n = (r - 1) * CFG.COLS + c;
      const t = tilesByNumber[n];
      return {
        n,
        row: r,
        col: c,
        status: t ? t.status : "free",
        pixels: t ? sanitizePixels(t.pixels) : EMPTY_TILE
      };
    };

    return {
      tl: getAt(-1, -1),
      t: getAt(-1, 0),
      tr: getAt(-1, 1),
      l: getAt(0, -1),
      r: getAt(0, 1),
      bl: getAt(1, -1),
      b: getAt(1, 0),
      br: getAt(1, 1)
    };
  }

  // ---- Helyi Demó Tárhely (csak akkor aktív, ha API_URL üres) ----
  function loadDemoState() {
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.tiles) && parsed.tiles.length === CFG.TOTAL_TILES) {
          return parsed;
        }
      }
    } catch (_) {}

    const tiles = [];
    for (let n = 1; n <= CFG.TOTAL_TILES; n++) {
      const { row, col } = tileCoords(n);
      tiles.push({
        n,
        row,
        col,
        code: "DEMO" + n,
        status: "free",
        pixels: EMPTY_TILE,
        updatedAt: "",
        note: ""
      });
    }
    const state = { version: 1, tiles };
    saveDemoState(state);
    return state;
  }

  function saveDemoState(state) {
    state.version = (state.version || 0) + 1;
    state.updatedAt = new Date().toISOString();
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  }

  function generateDemoCode(existingCodes) {
    const alphabet = "23456789BCDFGHJKMNPQRSTVWXYZ";
    let code = "";
    do {
      code = "";
      for (let i = 0; i < 5; i++) {
        code += alphabet[Math.floor(Math.random() * alphabet.length)];
      }
    } while (existingCodes.has(code));
    return code;
  }

  function demoHandle(action, payload) {
    const state = loadDemoState();
    const byNum = {};
    state.tiles.forEach((t) => (byNum[t.n] = t));

    if (action === "getBoard") {
      return {
        ok: true,
        demo: true,
        version: state.version,
        updatedAt: state.updatedAt || new Date().toISOString(),
        tiles: state.tiles.map((t) => ({
          n: t.n,
          row: t.row,
          col: t.col,
          status: t.status,
          pixels: sanitizePixels(t.pixels),
          updatedAt: t.updatedAt
        }))
      };
    }

    if (action === "getNeighbors") {
      const n = Number(payload.tile);
      const t = byNum[n];
      if (!t) return { ok: false, error: "A csempe nem található." };
      return {
        ok: true,
        demo: true,
        tileStatus: t.status,
        neighborTiles: extractNeighborTiles(byNum, n)
      };
    }

    if (action === "verifyCode") {
      const norm = String(payload.code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      const tile = state.tiles.find((t) => t.code === norm);
      if (!tile) {
        return { ok: false, error: "A kód nem található. Demó módban használd a DEMO1 – DEMO126 kódokat." };
      }
      if (tile.status === "free") {
        tile.status = "assigned";
        tile.updatedAt = new Date().toISOString();
        saveDemoState(state);
      }
      return {
        ok: true,
        demo: true,
        tile: {
          n: tile.n,
          row: tile.row,
          col: tile.col,
          status: tile.status,
          pixels: sanitizePixels(tile.pixels),
          author: tile.note || "",
          updatedAt: tile.updatedAt
        },
        neighborTiles: extractNeighborTiles(byNum, tile.n)
      };
    }

    if (action === "setAuthor") {
      const norm = String(payload.code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      const author = String(payload.author || "").trim().slice(0, 60);
      const tile = state.tiles.find((t) => t.code === norm);
      if (!tile) return { ok: false, error: "Érvénytelen hozzáférési kód." };
      if (!author || author.length < 2) {
        return { ok: false, error: "Kérlek, add meg a nevedet (legalább 2 karakter)!" };
      }
      if (tile.status === "locked") {
        return { ok: false, error: "Ezt a csempét a tanár zárolta." };
      }
      tile.note = author;
      if (tile.status === "free") tile.status = "assigned";
      tile.updatedAt = new Date().toISOString();
      saveDemoState(state);
      return {
        ok: true,
        demo: true,
        tile: {
          n: tile.n,
          row: tile.row,
          col: tile.col,
          status: tile.status,
          author: tile.note,
          updatedAt: tile.updatedAt
        }
      };
    }

    if (action === "saveTile") {
      const norm = String(payload.code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      const tile = state.tiles.find((t) => t.code === norm);
      if (!tile) return { ok: false, error: "Érvénytelen hozzáférési kód." };
      if (tile.status === "locked") {
        return { ok: false, error: "Ezt a csempét a tanár zárolta, már nem szerkeszthető." };
      }
      if (typeof payload.author === "string" && payload.author.trim().length >= 2) {
        tile.note = payload.author.trim().slice(0, 60);
      }
      const px = sanitizePixels(payload.pixels);
      tile.pixels = px;
      tile.status = hasAnyPaintedPixel(px) ? "saved" : "assigned";
      tile.updatedAt = new Date().toISOString();
      saveDemoState(state);
      return {
        ok: true,
        demo: true,
        tile: {
          n: tile.n,
          row: tile.row,
          col: tile.col,
          status: tile.status,
          pixels: tile.pixels,
          author: tile.note || "",
          updatedAt: tile.updatedAt
        },
        neighborTiles: extractNeighborTiles(byNum, tile.n)
      };
    }

    if (String(payload.pin || "").trim() !== DEMO_TEACHER_PIN) {
      return { ok: false, error: "Hibás tanári PIN-kód. (Demó módban a PIN: 1234.)" };
    }

    if (action === "teacherGetBoard") {
      return {
        ok: true,
        demo: true,
        version: state.version,
        updatedAt: state.updatedAt || new Date().toISOString(),
        tiles: state.tiles
      };
    }

    if (action === "teacherUpdateTile") {
      const tile = byNum[Number(payload.tileNumber)];
      if (!tile) return { ok: false, error: "A csempe nem található." };
      if (payload.status) tile.status = payload.status;
      if (typeof payload.note === "string") tile.note = payload.note.slice(0, 80);
      if (typeof payload.pixels === "string") tile.pixels = sanitizePixels(payload.pixels);
      tile.updatedAt = new Date().toISOString();
      saveDemoState(state);
      return { ok: true, demo: true, tile };
    }

    if (action === "teacherClearTile") {
      const tile = byNum[Number(payload.tileNumber)];
      if (!tile) return { ok: false, error: "A csempe nem található." };
      tile.pixels = EMPTY_TILE;
      tile.status = payload.resetStatus || "free";
      if (payload.clearNote) tile.note = "";
      tile.updatedAt = new Date().toISOString();
      saveDemoState(state);
      return { ok: true, demo: true, tile };
    }

    if (action === "teacherRegenerateCode") {
      const tile = byNum[Number(payload.tileNumber)];
      if (!tile) return { ok: false, error: "A csempe nem található." };
      const existing = new Set(state.tiles.map((t) => t.code));
      tile.code = generateDemoCode(existing);
      tile.updatedAt = new Date().toISOString();
      saveDemoState(state);
      return { ok: true, demo: true, tile };
    }

    if (action === "teacherBulkLock") {
      const shouldLock = Boolean(payload.lock);
      const scope = payload.scope || "all";
      const now = new Date().toISOString();
      state.tiles.forEach((t) => {
        if (shouldLock) {
          if (scope === "all" || t.status === "saved") {
            t.status = "locked";
            t.updatedAt = now;
          }
        } else if (t.status === "locked") {
          t.status = hasAnyPaintedPixel(t.pixels) ? "saved" : t.note ? "assigned" : "free";
          t.updatedAt = now;
        }
      });
      saveDemoState(state);
      return { ok: true, demo: true, tiles: state.tiles };
    }

    return { ok: false, error: "Ismeretlen művelet: " + action };
  }

  // ---- Egységes Hálózati + Demó API Kliens ----
  async function apiGet(action, extraParams) {
    if (isDemoMode) {
      return demoHandle(action, extraParams || {});
    }
    const qs = new URLSearchParams(Object.assign({ action, _t: String(Date.now()) }, extraParams || {}));
    const sep = effectiveApiUrl.includes("?") ? "&" : "?";
    const res = await fetch(`${effectiveApiUrl}${sep}${qs.toString()}`, {
      method: "GET",
      redirect: "follow"
    });
    if (!res.ok) throw new Error(`Szerverhiba (HTTP ${res.status})`);
    return res.json();
  }

  async function apiPost(action, payload) {
    if (isDemoMode) {
      return demoHandle(action, payload || {});
    }
    const res = await fetch(effectiveApiUrl, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({ action }, payload || {}))
    });
    if (!res.ok) throw new Error(`Szerverhiba (HTTP ${res.status})`);
    return res.json();
  }

  function drawTileToContext(ctx, pixels, ox, oy, pixelScale, emptyFill) {
    const S = CFG.TILE_SIZE;
    const str = sanitizePixels(pixels);
    if (emptyFill) {
      ctx.fillStyle = emptyFill;
      ctx.fillRect(ox, oy, S * pixelScale, S * pixelScale);
    }
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === ".") continue;
      const hex = CHAR_TO_HEX[ch];
      if (!hex) continue;
      const x = i % S;
      const y = (i - x) / S;
      ctx.fillStyle = hex;
      ctx.fillRect(ox + x * pixelScale, oy + y * pixelScale, pixelScale, pixelScale);
    }
  }

  window.PIXEL_MURAL_API = {
    isDemoMode,
    effectiveApiUrl,
    EMPTY_TILE,
    CHAR_TO_HEX,
    sanitizePixels,
    hasAnyPaintedPixel,
    tileCoords,
    drawTileToContext,
    getBoard: () => apiGet("getBoard"),
    getNeighbors: (tileNumber) => apiGet("getNeighbors", { tile: String(tileNumber) }),
    verifyCode: (code) => apiPost("verifyCode", { code }),
    setAuthor: (code, author) => apiPost("setAuthor", { code, author }),
    saveTile: (code, pixels, author) => apiPost("saveTile", { code, pixels, author }),
    teacherGetBoard: (pin) => apiPost("teacherGetBoard", { pin }),
    teacherUpdateTile: (pin, tileNumber, updates) =>
      apiPost("teacherUpdateTile", Object.assign({ pin, tileNumber }, updates)),
    teacherClearTile: (pin, tileNumber, resetStatus, clearNote) =>
      apiPost("teacherClearTile", { pin, tileNumber, resetStatus, clearNote }),
    teacherRegenerateCode: (pin, tileNumber) =>
      apiPost("teacherRegenerateCode", { pin, tileNumber }),
    teacherBulkLock: (pin, lock, scope) =>
      apiPost("teacherBulkLock", { pin, lock, scope })
  };
})();
