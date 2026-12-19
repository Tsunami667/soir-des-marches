// Le Soir des Marchés: the 5 key points of the latest evening edition, and the closing board of the indices. Each point opens the edition.
const BASE = "https://tsunami667.github.io/soir-des-marches/";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
// Closing board: anthracite, warm sand ink, bronze accent. The same in light and dark mode.
const { ground, well, ink, accent, t, second, tile, round, chip, root } = system({ ground: "#15191E", well: "#242A31", ink: "#ECE7DE", gray: "#ECE7DEB3", muted: "#ECE7DE8C", accent: "#C9A46A" });
const MOVE = { up: "#8FD19B", down: "#F2948A", flat: "#ECE7DEB3" };
const LEFT = { textAlign: "leading", maxWidth: "infinity", frameAlign: "leading" };
const need = (n, w, s) => Math.ceil(n * s * 0.52 / (w * 0.88)), room = (h, s) => Math.floor((h + 3) / (s * 1.2 + 3));
const fit = (n, w, h, sizes, strict) => sizes.find(s => need(n, w, s) <= room(h, s)) || (strict ? 0 : sizes[sizes.length - 1]);
const BOARD = { cac: "CAC 40", spx: "S&P 500", ndx: "Nasdaq 100" }, RAW = { gold: "Or", brent: "Brent" };

const clean = s => String(s || "").replace(/<[^>]+>/g, "").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;|&rsquo;/g, "’")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).replace(/\s+/g, " ").trim();
const metaOf = s => { const part = s.split(/\s[:;(]|[;(]|,\s/)[0].trim(); return part.length >= 8 && part.length <= 46 ? part : ""; };

widget = {
  layout: 2,
  initialState: { edition: null, url: null, points: [], board: {}, lede: "", force: false },
  refreshMinutes: 60,
  async load(ctx) {
    // The edition comes out each evening between 22:30 and 22:50, Paris time. Before it is due, nothing is fetched. While a due edition is missing, at most 1 check an hour.
    const now = ctx.now, p = {};
    for (const { type, value } of formatOf("en-US", { timeZone: "Europe/Paris", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date(now))) p[type] = +value;
    const due = dayAt(p.year, p.month, p.day) - (p.hour * 60 + p.minute >= 22 * 60 + 50 ? 0 : 1), have = ctx.state.edition ? dayOf(ctx.state.edition) : -Infinity;
    if (!ctx.state.force && have >= due) return;
    if (!ctx.state.force && now - storage.get("checked", 0) < 55 * 60000) return;
    ctx.state.force = false;
    storage.set("checked", now);
    const r = await fetch(BASE);
    if (!r.ok) throw new Error("HTTP " + r.status + " for the archive: " + (await r.text()).slice(0, 200));
    const home = await r.text(), link = /class="latest"\s+href="(editions\/(\d{4}-\d{2}-\d{2})\.html)"/.exec(home);
    if (!link) throw new Error("No latest edition on the archive page");
    const url = BASE + link[1], e = await fetch(url);
    if (!e.ok) throw new Error("HTTP " + e.status + " for the edition: " + (await e.text()).slice(0, 200));
    const html = await e.text(), key = (/<section id="essentiel">([\s\S]*?)<\/section>/.exec(html) || [])[1] || "";
    const points = [...key.matchAll(/<li>\s*<strong>([\s\S]*?)<\/strong>([\s\S]*?)<\/li>/g)].map((m, i) => ({ id: i + 1, title: clean(m[1]).replace(/\.$/, ""), meta: metaOf(clean(m[2])) })).filter(p => p.title).slice(0, 8);
    if (!points.length) throw new Error("No key points in the edition");
    const board = [...html.matchAll(/<tr><td>([^<]+)<\/td><td class="num">([^<]*)<\/td><td class="num (up|down|flat)">([^<]*)<\/td>/g)].map(m => ({ name: clean(m[1]), close: clean(m[2]), move: clean(m[4]), dir: m[3] })).filter(b => Object.values(BOARD).includes(b.name) || Object.values(RAW).includes(b.name));
    ctx.state.edition = link[2]; ctx.state.url = url; ctx.state.points = points;
    ctx.state.board = Object.fromEntries(Object.entries(BOARD).map(([k, n]) => [k, board.find(b => b.name === n) || null]));
    ctx.state.raw = Object.fromEntries(Object.entries(RAW).map(([k, n]) => [k, board.find(b => b.name === n) || null]));
    ctx.state.lede = clean((/<p class="lede">([\s\S]*?)<\/p>/.exec(html) || [])[1]);
  },
  leftOut: { small: ["refresh"] },
  actions: { async refresh(ctx) { ctx.state.force = true; await widget.load(ctx); } },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, w = W - 40, s = ctx.state, list = s.points || [];
    const base = { ...root, spacing: 0, align: "leading" }, headed = { ...base, padding: { horizontal: 4, bottom: 4 } };
    if (!list.length) return VStack(base, tile("newspaper", f === "small" ? {} : { font: 40, style: "duotone", width: 72, height: 72, cornerRadius: 16 }), Spacer(),
      t("Le Soir des Marchés", f === "small" ? 17 : 20, "semibold", { lineLimit: 2, ...LEFT }), second(ctx.loadError ? "Réessai bientôt" : "Un instant", f === "small" ? 13 : 15, { padding: { top: 4 } }));
    const day = sayDay(dayOf(s.edition, ctx.timeZone), "fr-FR", { day: "numeric", month: "short" });
    const go = p => s.url + "#essentiel";
    // The motif: the number of the point on a bronze sign. Point 1 has the solid one.
    const num = (p, o = {}) => chip(String(p.id), 15, { color: p.id === 1 ? ground : ink, background: p.id === 1 ? accent : well, width: 32, height: 32, padding: 0, ...o });
    const title = (p, size, lines, o = {}) => t(p.title, size, "semibold", { lineLimit: lines, ...LEFT, ...o });
    const again = round("arrow-clockwise", "Actualiser", "refresh", {}, { frameAlign: "trailing" });
    const longest = Math.max(...list.map(p => p.title.length));
    if (f === "small") { const h = H - 68, word = Math.max(...list.map(p => Math.max(...p.title.split(" ").map(x => x.length)))), size = fit(longest, w, h, [17, 15, 13].filter(z => word * z * 0.62 < w * 0.92 || z === 13));
      return VStack(headed, List({ id: "points", spacing: 0 }, Header({ height: 32 }, second(day, 15, LEFT)), list.map(p => title(p, size, room(h, size), { height: h, frameAlign: "bottomLeading" })))); }
    const tw = w - 44;
    // The closing board: each index, its day move in green or red with its sign.
    const cell = (b, cw) => VStack({ align: "leading", spacing: 2, width: cw }, second(b.name, 13), t(b.move || "n.d.", 15, "semibold", { color: MOVE[b.dir], minScale: 0.8 }));
    const board = (items, bw) => { const cw = (bw - 24 - 16) / 3;
      return HStack({ spacing: 8, width: bw, padding: 12, background: well, cornerRadius: "concentric" }, items.map(b => cell(b, cw))); };
    // Medium: 2 points a page. With an odd count the last page gets the closing of the indices beside the last point, so no point comes twice.
    if (f === "medium") { // 2 points a page at 15; if a title needs 3 lines there, all go to 13; only past that, 1 a page.
      const fits = z => list.every(p => need(p.title.length, tw, z) <= 2), ms = fits(15) ? 15 : fits(13) ? 13 : 15, per = fits(ms) ? 2 : 1, rh = (H - 68) / per;
      const shown = Object.values(s.raw || {}).filter(Boolean), odd = per === 2 && list.length % 2 === 1;
      const close = odd ? Link(s.url, shown.length ? HStack({ spacing: 12, height: rh, maxWidth: "infinity" }, tile("coins", { font: 17, width: 32, height: 32, background: well, cornerRadius: 8 }), HStack({ spacing: 14, maxWidth: "infinity" }, shown.slice(0, 2).map(b => HStack({ spacing: 6 }, second(b.name, ms), t(b.move || "n.d.", ms, "semibold", { color: MOVE[b.dir] }))), Spacer({ minLength: 0 })))
        : HStack({ spacing: 12, height: rh, maxWidth: "infinity" }, tile("newspaper", { font: 17, width: 32, height: 32, background: well, cornerRadius: 8 }), t("Lire l’édition complète", ms, "semibold", LEFT))) : null;
      return ZStack({ ...headed, align: "topTrailing" }, List({ id: "points", spacing: 0 }, Header({ height: 32, padding: { trailing: 32 } }, t("Marchés · " + day, 15, "semibold", { minScale: 0.8, ...LEFT })),
        list.map(p => Link(go(p), HStack({ spacing: 12, height: rh, maxWidth: "infinity" }, num(p), title(p, ms, per > 1 ? 2 : 4)))), close), again); }
    const wide = f === "extraWide", xl = f === "extraLarge" || wide, cw = wide ? (w - 32) / 2 : w;
    const shown = Object.values(s.board || {}).filter(Boolean), bh = shown.length ? 60 : 0;
    const rowH = xl ? 63 : 39, free = (wide ? H - 40 : H - 40 - bh - (bh ? 12 : 0)) - 32, n = Math.max(1, Math.min(list.length, Math.floor(free / (rowH + 8)))), rh = free / n;
    // Titles at 15 on 2 lines; if one needs 3 there, all go to 13.
    const ls = list.every(p => need(p.title.length, cw - 44, 15) <= 2) ? 15 : 13;
    const row = p => Link(go(p), HStack({ spacing: 12, height: rh, maxWidth: "infinity" }, num(p), VStack({ align: "leading", spacing: 6, maxWidth: "infinity" }, title(p, ls, 2), xl && p.meta && p.meta.length * ls * 0.62 < cw - 44 ? second(p.meta, ls) : null)));
    const points = ZStack({ align: "topTrailing", width: wide ? cw : undefined }, List({ id: "points", spacing: 0 }, Header({ height: 32, padding: { trailing: 32 } }, t("L’essentiel · " + day, 17, "semibold", { minScale: 0.8, ...LEFT })), list.map(row)), again);
    if (wide) return HStack({ ...base, align: "top", spacing: 32, padding: { horizontal: 4, top: 4, bottom: 4 } },
      VStack({ align: "leading", spacing: 16, width: cw, maxHeight: "infinity" }, shown.length ? board(shown, cw) : null, t(s.lede, fit(s.lede.length, cw, H - 40 - bh - 16, [15, 13]), "regular", { lineLimit: 12, ...LEFT }), Spacer({ minLength: 0 })), points);
    return VStack({ ...base, spacing: 12, padding: { horizontal: 4, top: 4 } }, shown.length ? board(shown, w) : null, points);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const b = (ctx.state.board || {}).cac;
      return VStack({ spacing: 0 }, Text("CAC", { font: 13, weight: "semibold", color: "secondary" }), Text(b ? b.move.replace(/\s*%$/, "%") : "–", { font: 15, weight: "bold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const b = ctx.state.board || {}, line = x => Text(x ? x.name + " " + x.move : "–", { font: 15, lineLimit: 1, minScale: 0.6 });
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text("Marchés du soir", { font: 15, weight: "semibold", lineLimit: 1 }), line(b.cac), line(b.spx)); },
    inline: ctx => { const b = ctx.state.board || {}, c = b.cac, u = b.spx;
      return Text(c ? "CAC " + c.move + (u ? " S&P " + u.move : "") : "Soir des marchés", { lineLimit: 1, minScale: 0.6 }); },
  },
};
