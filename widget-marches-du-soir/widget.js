// Marchés du soir: the closing board of the latest evening edition of Le Soir des Marchés: S&P 500, Nasdaq, CAC 40, LVMH, ASML, in that order, all in small. Larger sizes add the levels and the moves as bars.
const BASE = "https://tsunami667.github.io/soir-des-marches/";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const DAY = 86400000;
const GROUND = "#15191E", WELL = "#242A31", INK = "#ECE7DE", GRAY = "#ECE7DEB3", ACCENT = "#C9A46A";
const MOVE = { up: "#8FD19B", down: "#F2948A", flat: "#ECE7DEB3" };
const LEFT = { textAlign: "leading", maxWidth: "infinity", frameAlign: "leading" };
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = when => dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
const sayDay = (day, options) => formatOf("fr-FR", { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const second = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const ROOT = { containerBackground: { linear: [GROUND, GROUND] }, tint: ACCENT, color: INK, lineGap: 3, padding: 4, ...FULL, spacing: 0, align: "leading" };
const ORDER = ["spx", "ndx", "cac", "lvmh", "asml", "btc"], SHORT = { spx: "S&P 500", ndx: "Nasdaq", cac: "CAC 40", lvmh: "LVMH", asml: "ASML", btc: "Bitcoin" };
const MATCH = { spx: /^S&P ?500$/i, ndx: /^Nasdaq( 100)?$/i, cac: /^CAC ?40$/i, lvmh: /LVMH/i, asml: /ASML/i, btc: /^Bitcoin( \(BTC\))?$/i };
// LVMH and ASML are not in the table of indices: each has a sheet in the watchlist, "LVMH (MC.PA)" then "370,40 € · −2,67 % aujourd'hui" (or "· +1,41 % vendredi").
const WATCH = { lvmh: /LVMH \(MC\.PA\)[^€$]{0,120}?(\d[\d ,.]*) ?(€|\$) ?· ?([−+\-–]?\d+,\d+) ?%/i, asml: /ASML Holding \(ASML\.AS\)[^€$]{0,120}?(\d[\d ,.]*) ?(€|\$) ?· ?([−+\-–]?\d+,\d+) ?%/i, btc: /Bitcoin \(BTC-USD\)[^€$]{0,120}?(\d[\d ,.]*) ?(€|\$) ?· ?([−+\-–]?\d+,\d+) ?%/i };
const clean = s => String(s || "").replace(/<[^>]+>/g, "").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&middot;/g, "·").replace(/&minus;/g, "−").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;|&rsquo;/g, "’")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).replace(/\s+/g, " ").trim();
const tone = x => (x ? MOVE[x.dir] || MOVE.flat : GRAY);
const size = x => (x ? (x.dir === "down" ? -1 : x.dir === "up" ? 1 : 0) * (parseFloat(x.move.replace(",", ".").replace(/[^\d.]/g, "")) || 0) : 0);

widget = {
  layout: 2,
  initialState: { edition: null, url: null, board: {}, force: false, v: 0 },
  refreshMinutes: 60,
  async load(ctx) {
    // The edition comes out each evening at 23:00, Paris time. Before it is due, or once today's edition is saved, nothing is fetched (the hourly run only looks at the saved state). Only while a due edition is still missing: at most 1 check an hour.
    const now = ctx.now, p = {};
    for (const { type, value } of formatOf("en-US", { timeZone: "Europe/Paris", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date(now))) p[type] = +value;
    const due = dayAt(p.year, p.month, p.day) - (p.hour * 60 + p.minute >= 23 * 60 ? 0 : 1), have = ctx.state.edition ? dayOf(ctx.state.edition) : -Infinity;
    if (!ctx.state.force && ctx.state.v === 4 && have >= due) return;   // a board saved before the watchlist values came in is fetched again
    if (!ctx.state.force && now - storage.get("checked", 0) < 55 * 60000) return;
    ctx.state.force = false;
    storage.set("checked", now);
    const r = await fetch(BASE);
    if (!r.ok) throw new Error("HTTP " + r.status + " for the archive: " + (await r.text()).slice(0, 200));
    const home = await r.text(), link = /class="latest"\s+href="(editions\/(\d{4}-\d{2}-\d{2})\.html)"/.exec(home);
    if (!link) throw new Error("No latest edition on the archive page");
    const url = BASE + link[1], e = await fetch(url);
    if (!e.ok) throw new Error("HTTP " + e.status + " for the edition: " + (await e.text()).slice(0, 200));
    const html = await e.text();
    const rows = [...html.matchAll(/<tr><td>([^<]+)<\/td><td class="num">([^<]*)<\/td><td class="num (up|down|flat)">([^<]*)<\/td>/g)].map(m => ({ name: clean(m[1]), close: clean(m[2]), move: clean(m[4]), dir: m[3] }));
    const text = clean(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " "));
    const watch = k => { const m = WATCH[k] && WATCH[k].exec(text); if (!m) return null; const neg = /^[−\-–]/.test(m[3]), n = m[3].replace(/^[−+\-–]/, "");
      return { name: SHORT[k], close: m[1].trim() + " " + m[2], move: (neg ? "−" : "+") + n + " %", dir: parseFloat(n.replace(",", ".")) === 0 ? "flat" : neg ? "down" : "up" }; };
    const board = Object.fromEntries(ORDER.map(k => [k, rows.find(b => MATCH[k] && MATCH[k].test(b.name)) || watch(k)]));
    if (!ORDER.some(k => board[k])) throw new Error("No closing board in the edition");
    ctx.state.edition = link[2]; ctx.state.url = url; ctx.state.board = board; ctx.state.v = 4;
  },
  leftOut: { small: ["refresh"], medium: ["refresh"] },
  actions: { async refresh(ctx) { ctx.state.force = true; await widget.load(ctx); } },
  render(ctx) {
    const f = ctx.family, s = ctx.state, W = ctx.width, w = W - 40, b = s.board || {};
    const items = ORDER.map(k => ({ n: SHORT[k], v: b[k] }));
    if (!s.edition) return VStack(ROOT, Icon("chart-line", { font: f === "small" ? 28 : 40, color: ACCENT, style: "duotone", fill: WELL }), Spacer(),
      t("Marchés du soir", f === "small" ? 17 : 20, "semibold", { lineLimit: 2, ...LEFT }), second(ctx.loadError ? "Réessai bientôt" : "Un instant", f === "small" ? 13 : 15, { padding: { top: 4 }, ...LEFT }));
    const short = sayDay(dayOf(s.edition), { day: "numeric", month: "numeric" }), long = sayDay(dayOf(s.edition), { day: "numeric", month: "long" });
    const move = x => (x ? x.move : "n.d."), close = x => (x ? x.close : "n.d.");
    // Small: the 5 values, 1 line each, in the colour of their day.
    if (f === "small") return VStack(ROOT,
      items.map(x => t(x.n + " " + move(x.v), 13, x.n === "S&P 500" ? "bold" : "regular", { color: tone(x.v), height: 20, minScale: 0.8, ...LEFT })));
    const top = Math.max(1, ...items.map(x => Math.abs(size(x.v))));
    // The move as a bar from a centre line: green to the right, red to the left.
    const bar = (x, bw, h = 10) => { const v = size(x.v), half = bw / 2, len = Math.max(8, Math.abs(v) / top * half);
      return ZStack({ align: "leading", width: bw, height: h }, Capsule({ fill: "#ECE7DE26", width: bw, height: h }), Capsule({ fill: tone(x.v), width: len, height: h, offset: { x: v >= 0 ? half : half - len } })); };
    const cell = x => HStack({ spacing: 8, height: 24, maxWidth: "infinity" }, second(x.n, 15, LEFT), t(move(x.v), 15, "semibold", { color: tone(x.v), minScale: 0.8 }));
    if (f === "medium") return HStack({ ...ROOT, spacing: 16, align: "top" },
      VStack({ align: "leading", spacing: 0, width: 150, maxHeight: "infinity" }, second("S&P 500 · " + short, 15, LEFT), t(move(items[0].v), 34, "bold", { color: tone(items[0].v), minScale: 0.7, ...LEFT }), Spacer({ minLength: 0 }), bar(items[0], 150)),
      VStack({ spacing: 0, maxWidth: "infinity" }, items.slice(1).map(cell)));
    // Large and up: the closing board as a tape (each value, its level, its move), then the moves as bars from a centre line.
    const wide = f === "extraWide", xl = f === "extraLarge", cw = wide ? (w - 32) / 2 : w, rowH = wide ? 42 : xl ? 38 : 42;
    const again = Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Actualiser", font: 17, color: GRAY, width: 32, height: 32, frameAlign: "trailing" }));
    const title = t("Clôture du " + long, 17, "semibold", { minScale: 0.8, height: 32, ...LEFT });
    const head = HStack({ spacing: 8, height: 32, maxWidth: "infinity" }, title, again);
    const tape = VStack({ spacing: 0, width: cw }, items.map(x => HStack({ spacing: 8, height: rowH, maxWidth: "infinity" }, t(x.n + "  " + close(x.v), 15, "semibold", { minScale: 0.8, ...LEFT }),
      t(move(x.v), 20, "bold", { color: tone(x.v), width: 110, textAlign: "trailing", frameAlign: "trailing", monospacedDigit: true }))));
    const bars = VStack({ align: "leading", spacing: xl ? 6 : 8, width: cw }, t("Écart du jour", 15, "semibold", LEFT), items.map(x =>
      HStack({ spacing: 12, height: wide ? 32 : 24, maxWidth: "infinity" }, second(x.n, 15, { width: 84, ...LEFT }), bar(x, cw - 96))));
    if (wide) return ZStack({ ...ROOT, align: "topTrailing" }, HStack({ align: "top", spacing: 32, ...FULL }, VStack({ align: "leading", spacing: 12, width: cw, maxHeight: "infinity" }, title, tape, Spacer({ minLength: 0 })),
      VStack({ align: "leading", spacing: 12, width: cw, maxHeight: "infinity" }, t("Les écarts du soir", 17, "semibold", { height: 32, padding: { trailing: 32 }, ...LEFT }), bars, Spacer({ minLength: 0 }))), again);
    return VStack({ ...ROOT, spacing: 12 }, head, tape, xl ? bars : null, Spacer({ minLength: 0 }));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const x = (ctx.state.board || {}).cac;
      return VStack({ spacing: 0 }, Text("CAC", { font: 13, weight: "semibold", color: "secondary" }), Text(x ? x.move.replace(/\s*%$/, "%") : "–", { font: 15, weight: "bold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const x = ctx.state.board || {}, line = y => Text(y ? y.name + " " + y.move : "–", { font: 15, lineLimit: 1, minScale: 0.6 });
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text("Marchés du soir", { font: 15, weight: "semibold", lineLimit: 1 }), line(x.spx), line(x.cac)); },
    inline: ctx => { const x = ctx.state.board || {}, c = x.cac, u = x.spx;
      return Text(c ? "CAC " + c.move + (u ? " S&P " + u.move : "") : "Marchés du soir", { lineLimit: 1, minScale: 0.6 }); },
  },
};
