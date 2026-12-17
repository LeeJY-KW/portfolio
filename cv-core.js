// Shared loader and helpers for every CV design.
// Designs never hard-code content: they call CVCore.load() and render what cv.json holds,
// so an automated update only has to rewrite cv.json.
(function () {
  const SELF = ["이준영", "Joon Young Lee", "Joon-Young Lee"];
  const KIND_ORDER = ["journal", "submitted", "conf"];

  // Content arrives from an automated pipeline: escape everything, allow only http(s) links.
  const esc = (v) => String(v == null ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const safeHref = (h) => (/^https?:\/\//i.test(String(h || "")) ? esc(h) : "#");

  const range = (o) => {
    if (o.date) return esc(o.date);
    if (o.start && o.end) return `${esc(o.start)} ~ ${esc(o.end)}`;
    return esc(o.start || o.end || "");
  };

  const isSelf = (name) => SELF.some((s) => String(name).startsWith(s));

  // Authors as a list; the CV owner is bolded and gets their role in parentheses.
  const authors = (p) => (p.authors || []).map((a) => {
    if (!isSelf(a)) return esc(a);
    const rest = String(a).slice(SELF.find((s) => String(a).startsWith(s)).length);
    return `<b>${esc(String(a).slice(0, a.length - rest.length))}</b>${esc(rest)}${p.role ? ` (${esc(p.role)})` : ""}`;
  }).join(", ");

  const links = (ls, sep = " ") => (ls || [])
    .filter((l) => l && l.href)
    .map((l) => `<a href="${safeHref(l.href)}">${esc(l.label || "링크")}</a>`).join(sep);

  // Newest first inside each kind; unknown kinds go last so new data never disappears.
  const pubs = (cv) => {
    const list = (cv.publications || []).slice();
    const rank = (k) => (KIND_ORDER.includes(k) ? KIND_ORDER.indexOf(k) : KIND_ORDER.length);
    return list.sort((a, b) => rank(a.kind) - rank(b.kind) || (Number(b.year) || 0) - (Number(a.year) || 0));
  };
  const kinds = (cv) => {
    const seen = [...new Set(pubs(cv).map((p) => p.kind))];
    return seen.sort((a, b) => (KIND_ORDER.indexOf(a) + 99) % 99 - (KIND_ORDER.indexOf(b) + 99) % 99);
  };
  const KIND_NAME = { journal: "학술지", submitted: "투고 중", conf: "학술대회" };
  const kindName = (k) => KIND_NAME[k] || k;
  // Publication status line: under review, accepted (not yet published) or the publication date.
  const when = (p) => (p.kind === "submitted" ? "심사 중" : p.status === "accepted" ? `게재 확정, ${esc(String(p.year || ""))}` : esc(String(p.date || p.year || "")));

  const byDateDesc = (arr) => (arr || []).slice().sort((a, b) =>
    String(b.start || b.date || "").localeCompare(String(a.start || a.date || "")));

  // One summary sentence, recomputed from the data on every load.
  const counts = (cv) => {
    const n = (k) => (cv.publications || []).filter((p) => p.kind === k).length;
    const parts = [];
    if (n("journal")) parts.push(`학술지 논문 ${n("journal")}편`);
    const acc = (cv.publications || []).filter((p) => p.kind === "conf" && p.status === "accepted").length;
    if (n("conf")) parts.push(`학술대회 논문 ${n("conf")}편${acc ? `(게재 확정 ${acc}편 포함)` : ""}`);
    if (n("submitted")) parts.push(`심사 중 원고 ${n("submitted")}편`);
    // Filed and granted patents are counted apart so the summary never overstates their status.
    const pat = {};
    (cv.patents || []).forEach((p) => { const s = p.status || "출원"; pat[s] = (pat[s] || 0) + 1; });
    const patParts = Object.entries(pat).map(([s, c]) => `${s} ${c}건`);
    if (patParts.length) parts.push(`특허 ${patParts.join(", ")}`);
    const lead = (cv.grants || []).filter((g) => g.role === "연구책임자").length;
    if ((cv.grants || []).length) parts.push(`연구과제 ${cv.grants.length}건${lead ? `(연구책임자 ${lead}건)` : ""}`);
    return parts.join(", ");
  };

  const tagName = (cv, k) => esc((cv.tagNames || {})[k] || k);
  const thread = (cv, id) => (cv.threads || []).find((t) => t.id === id);
  const updated = (cv) => esc(String(cv.updated || "").replace(/-/g, "."));

  /* ---------- Timeline events: every dated item in cv.json, newest first ---------- */
  const CAT = { edu: "학력", exp: "경력", pub: "논문", pat: "특허", grant: "과제", proj: "프로젝트", honor: "수상", act: "활동" };
  const parseWhen = (d) => {
    const m = String(d || "").match(/(\d{4})(?:\.(\d{2}))?/);
    return m ? { y: m[1], m: m[2] || "" } : null;
  };
  function events(cv) {
    const out = [];
    const push = (cat, when, title, desc, ref) => { const p = parseWhen(when); if (p) out.push({ cat, ...p, title, desc, ref }); };
    (cv.education || []).forEach((e) => {
      push("edu", e.start, `${e.title} 입학`, e.detail);
      if (e.end && /^\d{4}\.\d{2}$/.test(e.end)) push("edu", e.end, `${e.title} 졸업`, "");
    });
    (cv.experience || []).forEach((e) => push("exp", e.start, e.title, e.detail));
    (cv.publications || []).forEach((p) => push("pub", p.date || String(p.year), p.title, `${p.kind === "submitted" ? "투고, " : p.status === "accepted" ? "게재 확정, " : ""}${p.venue}`, p));
    (cv.patents || []).forEach((p) => push("pat", p.date, p.title, `특허 ${p.status || "출원"}, ${p.detail}`));
    (cv.grants || []).forEach((g) => push("grant", g.start, g.title, `${g.role}, ${g.detail}`));
    (cv.projects || []).forEach((p) => push("proj", p.start, `${p.title}, ${p.sub}`, p.detail));
    (cv.honors || []).forEach((h) => push(h.type === "활동" ? "act" : "honor", h.date, h.title, h.detail));
    return out.sort((a, b) => b.y.localeCompare(a.y) || (b.m || "00").localeCompare(a.m || "00"));
  }
  // "Recent news" is simply the newest events, so it updates itself with cv.json.
  const news = (cv, n = 5) => events(cv).slice(0, n);

  /* ---------- BibTeX built from the publication record ---------- */
  const ascii = (s) => String(s || "").normalize("NFKD").replace(/[^A-Za-z0-9]/g, "");
  function bibtex(p, i = 0) {
    const first = (p.authors || [])[0] || "";
    const sur = /^[\x00-\x7F]+$/.test(first) ? first.trim().split(/\s+/).pop() : "";
    const word = (String(p.title).match(/[A-Za-z]{4,}/) || [""])[0];
    const key = `${ascii(sur).toLowerCase() || "lee"}${p.year || ""}${ascii(word).toLowerCase() || `p${i + 1}`}`;
    let others = false;
    const names = (p.authors || []).map((a) => {
      let s = String(a).trim();
      if (/\s외$/.test(s)) { others = true; s = s.replace(/\s외$/, ""); }
      if (/^[\x00-\x7F]+$/.test(s) && s.includes(" ")) { const parts = s.split(/\s+/); s = `${parts.pop()}, ${parts.join(" ")}`; }
      return s;
    });
    if (others) names.push("others");
    const f = { title: p.title, author: names.join(" and ") };
    const loc = String(p.where || "").match(/^(\w+)(?:\(([^)]+)\))?,\s*(.+)$/);
    if (p.kind === "conf") f.booktitle = p.venue; else f.journal = p.venue;
    if (loc) { f.volume = loc[1]; if (loc[2]) f.number = loc[2]; f.pages = loc[3].replace(/-/g, "--"); }
    if (p.pages) f.pages = String(p.pages).replace(/-/g, "--");
    f.year = String(p.year || "");
    const doi = (p.links || []).find((l) => /doi\.org\//.test(l.href || ""));
    if (doi) f.doi = doi.href.replace(/^https?:\/\/doi\.org\//, "");
    if (p.kind === "submitted") f.note = "Under review";
    if (p.status === "accepted") f.note = "Accepted";
    const type = p.kind === "conf" ? "inproceedings" : "article";
    const body = Object.entries(f).filter(([, v]) => v).map(([k, v]) => `  ${k} = {${String(v).replace(/[{}]/g, "")}}`).join(",\n");
    return `@${type}{${key},\n${body}\n}`;
  }

  /* ---------- schema.org JSON-LD so search engines and assistants can read the CV ---------- */
  function jsonld(cv) {
    const person = {
      "@type": "Person", "@id": "#me",
      name: cv.name.en, alternateName: cv.name.ko,
      jobTitle: (cv.hero && cv.hero.roles && cv.hero.roles[0]) || "",
      affiliation: { "@type": "CollegeOrUniversity", name: String(cv.affiliation || "").split(" ")[0] },
      knowsAbout: cv.keywords || [],
      sameAs: [cv.github].filter(Boolean)
    };
    const works = (cv.publications || []).filter((p) => p.kind !== "submitted").map((p) => {
      const doi = (p.links || []).find((l) => /doi\.org\//.test(l.href || ""));
      return {
        "@type": "ScholarlyArticle", headline: p.title, datePublished: String(p.year),
        author: (p.authors || []).map((a) => (isSelf(a) ? { "@id": "#me" } : { "@type": "Person", name: a })),
        isPartOf: { "@type": "Periodical", name: p.venue },
        ...(doi ? { sameAs: doi.href } : {})
      };
    });
    const tag = document.createElement("script");
    tag.type = "application/ld+json";
    tag.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": [person, ...works] });
    document.head.appendChild(tag);
  }

  /* ---------- Profiles: one data file, several framings (research, general AI dev) ---------- */
  // ?v=<key> in the URL picks a profile; otherwise the page's default. A profile only overrides
  // the framing (hero, statement, focus, keywords, extra skills) and which sections come first.
  function variant(cv, def) {
    const ps = cv.profiles || {};
    const keys = Object.keys(ps);
    let key = new URLSearchParams(location.search).get("v") || def;
    if (!ps[key]) key = ps[def] ? def : keys[0];
    const p = ps[key] || {};
    const out = Object.assign({}, cv);
    ["hero", "statement", "focus", "keywords"].forEach((k) => { if (p[k]) out[k] = p[k]; });
    if (p.skillsExtra) out.skills = (cv.skills || []).concat(p.skillsExtra);
    out.variant = { key, label: p.label || key, lead: p.lead || [], all: keys.map((k) => ({ key: k, label: ps[k].label || k })) };
    return out;
  }
  // Section ids in page order, with the profile's lead sections moved to the front.
  const ordered = (cv, ids) => {
    const lead = ((cv.variant && cv.variant.lead) || []).filter((id) => ids.includes(id));
    return lead.concat(ids.filter((id) => !lead.includes(id)));
  };
  const variantSwitch = (cv, cls = "vsw") => (cv.variant && cv.variant.all.length > 1
    ? `<div class="${cls}" role="group" aria-label="이력서 버전">${cv.variant.all.map((v) =>
      `<a href="?v=${esc(v.key)}"${v.key === cv.variant.key ? ' aria-current="page"' : ""}>${esc(v.label)}</a>`).join("")}</div>`
    : "");

  // rev: short hash of cv.json. The CV PDFs are built from cv.json, so links add ?v=rev and a
  // cached old PDF (Cloudflare and browsers keep static files for hours) is never served.
  let rev = "";
  async function load(url = "cv.json") {
    const res = await fetch(url, { cache: "no-cache" });
    if (!res.ok) throw new Error(`${url}을 불러오지 못했습니다 (${res.status})`);
    const text = await res.text();
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    rev = (h >>> 0).toString(16);
    return JSON.parse(text);
  }

  function boot(render) {
    load(`${document.documentElement.dataset.base || ""}cv.json`).then(render).catch((err) => {
      const box = document.createElement("p");
      box.setAttribute("role", "alert");
      box.style.cssText = "margin:3rem auto;max-width:36rem;padding:1rem 1.2rem;border:1px solid #c33;font:15px/1.6 sans-serif";
      box.textContent = `이력서 내용을 불러오지 못했습니다. cv.json이 같은 폴더에 있는지, 웹 서버로 열었는지 확인해 주세요. (${err.message})`;
      document.body.prepend(box);
      console.error(err);
    });
  }

  window.CVCore = { esc, safeHref, range, authors, links, pubs, kinds, kindName, when, byDateDesc, counts, tagName, thread, updated, load, boot, CAT, events, news, bibtex, jsonld, variant, ordered, variantSwitch, rev: () => rev };
})();
