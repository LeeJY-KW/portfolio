// Renders the CV pages from cv.json: / (AI developer), /research-cv/ (research) and /item/?id= (detail).
document.documentElement.classList.add("js");
const I = {
  out: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M8 7h9v9"/></svg>',
  copy: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 012-2h10"/></svg>',
  pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  gh: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5a11.5 11.5 0 00-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 015.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0012 .5z"/></svg>',
  replay: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8"/><path d="M3 3v5h5"/></svg>'
};
const SIGCOL = { eeg: "#0e7c74", eye: "#c98a1b", periph: "#c2527a", speech: "#6366b8", graph: "#16211f" };

// Small deterministic random source so drawings stay identical between visits.
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const f1 = (v) => Math.round(v * 10) / 10;

// Signal shapes, used by the hero trace, the method figure and the thumbnails.
function wave(kind, x0, x1, y, amp, rnd) {
  const pts = [], n = Math.max(24, Math.round((x1 - x0) / 3));
  let level = 0, hold = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t;
    let v;
    if (kind === "eye") {             // fixations held, then quick saccades
      if (hold-- <= 0) { level = (rnd() * 2 - 1) * .9; hold = 3 + Math.floor(rnd() * 6); }
      v = level + (rnd() - .5) * .08;
    } else if (kind === "periph") {   // PPG-like pulse with a small second bump
      const ph = (t * 6.5) % 1;
      v = Math.exp(-Math.pow((ph - .18) / .06, 2)) * 1.1 + Math.exp(-Math.pow((ph - .42) / .08, 2)) * .35 - .35;
    } else {                           // EEG-like mixture of rhythms
      v = .55 * Math.sin(t * 38 + rnd() * .3) + .3 * Math.sin(t * 91) + .25 * Math.sin(t * 13) + (rnd() - .5) * .45;
    }
    pts.push(`${f1(x)},${f1(y - v * amp)}`);
  }
  return "M" + pts.join("L");
}
// Node-link graph: points around a centre, each joined to its nearest neighbours.
function graph(cx, cy, r, n, rnd, k = 2) {
  const nodes = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * .5, rr = r * (.45 + rnd() * .55);
    nodes.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .85]);
  }
  const edges = new Set();
  nodes.forEach((p, i) => {
    nodes.map((q, j) => [j, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2]).filter(([j]) => j !== i)
      .sort((a, b) => a[1] - b[1]).slice(0, k).forEach(([j]) => edges.add(i < j ? `${i}-${j}` : `${j}-${i}`));
  });
  return { nodes, edges: [...edges].map((e) => e.split("-").map(Number)) };
}
const gSvg = (g, color, nr = 5, cls = "") =>
  g.edges.map(([a, b]) => `<line x1="${f1(g.nodes[a][0])}" y1="${f1(g.nodes[a][1])}" x2="${f1(g.nodes[b][0])}" y2="${f1(g.nodes[b][1])}" stroke="${color}" stroke-opacity=".45" stroke-width="1.5"/>`).join("") +
  g.nodes.map((p, i) => `<circle class="n ${cls}" style="--k:${i}" cx="${f1(p[0])}" cy="${f1(p[1])}" r="${nr}" fill="#fff" stroke="${color}" stroke-width="2"/>`).join("");

// Figure 1: the method of the featured paper, drawn from scratch (no figure is copied from the paper).
function methodFigure(classes) {
  const R = rng(20260916);
  const eeg = graph(370, 104, 46, 7, R), eye = graph(370, 250, 46, 7, R);
  const fused = graph(612, 176, 70, 11, R, 3);
  const arrow = (d) => `<path class="f-wire" d="${d}" marker-end="url(#ah)"/>`;
  const cy = (i) => 98 + i * 52;
  return `<svg viewBox="0 0 960 360" role="img" aria-labelledby="figT figD">
    <title id="figT">대표 연구의 처리 흐름</title>
    <desc id="figD">뇌파와 안구운동 신호로 각각 유사도 그래프를 만들고, 두 그래프를 하나로 융합한 뒤, 그래프 대조학습과 도메인 적대학습으로 새 피험자와 세션에서도 감정을 분류합니다.</desc>
    <defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#9fb0ac"/></marker></defs>
    <g class="s" style="--i:0">
      <text class="f-step" x="24" y="30">1단계</text><text class="f-lbl" x="24" y="50">생체신호 입력</text>
      <text class="f-sub" x="24" y="84">뇌파(EEG)</text>
      <path class="d" pathLength="1" d="${wave("eeg", 24, 214, 112, 15, R)}" fill="none" stroke="${SIGCOL.eeg}" stroke-width="1.8" stroke-linejoin="round"/>
      <text class="f-sub" x="24" y="230">안구운동</text>
      <path class="d" pathLength="1" d="${wave("eye", 24, 214, 258, 16, R)}" fill="none" stroke="${SIGCOL.eye}" stroke-width="1.8" stroke-linejoin="round"/>
    </g>
    ${arrow("M226 112 H300")}${arrow("M226 258 H300")}
    <g class="s" style="--i:1">
      <text class="f-step" x="316" y="30">2단계</text><text class="f-lbl" x="316" y="50">신호별 유사도 그래프</text>
      ${gSvg(eeg, SIGCOL.eeg)}${gSvg(eye, SIGCOL.eye)}
    </g>
    ${arrow("M432 112 C480 112 490 150 528 160")}${arrow("M432 250 C480 250 490 200 528 192")}
    <g class="s" style="--i:2">
      <text class="f-step" x="540" y="30">3단계</text><text class="f-lbl" x="540" y="50">위상 기반 융합 그래프</text>
      ${gSvg({ nodes: fused.nodes, edges: fused.edges.filter((_, i) => i % 2) }, SIGCOL.eeg, 6)}
      ${gSvg({ nodes: fused.nodes, edges: fused.edges.filter((_, i) => !(i % 2)) }, SIGCOL.eye, 6)}
      <text class="f-sub" x="540" y="290">두 신호의 연결을 한 그래프로</text>
    </g>
    ${arrow("M700 176 H738")}
    <g class="s" style="--i:3">
      <text class="f-step" x="744" y="30">4단계</text><text class="f-lbl" x="744" y="50">일반화 학습과 분류</text>
      <rect x="744" y="112" width="104" height="128" rx="14" fill="#fff" stroke="#c7d3d0"/>
      <text class="f-lbl" x="796" y="160" text-anchor="middle" style="font-size:13px">그래프</text>
      <text class="f-lbl" x="796" y="178" text-anchor="middle" style="font-size:13px">대조학습</text>
      <line x1="760" y1="192" x2="832" y2="192" stroke="#dde3e1"/>
      <text class="f-lbl" x="796" y="212" text-anchor="middle" style="font-size:13px">도메인</text>
      <text class="f-lbl" x="796" y="230" text-anchor="middle" style="font-size:13px">적대학습</text>
      ${classes.map((c, i) => `<path class="f-wire" d="M848 176 C866 176 862 ${cy(i) - 6} 878 ${cy(i) - 6}" style="stroke-dasharray:none;stroke-opacity:.6"/>
        <rect x="880" y="${cy(i) - 20}" width="62" height="28" rx="14" fill="${i === 3 ? "#0e7c74" : "#e2f1ef"}"/>
        <text x="911" y="${cy(i) - 1}" text-anchor="middle" style="font:700 12.5px 'SUIT Variable',sans-serif;fill:${i === 3 ? "#fff" : "#0a5e58"}">${c}</text>`).join("")}
    </g>
  </svg>`;
}

Object.assign(I, {
  play: '<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
  img: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 8"/></svg>',
  back: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>'
});

/* ---------- Shared building blocks (main pages and detail page) ---------- */
const ytOk = (id) => /^[\w-]{11}$/.test(String(id || ""));
const relSrc = (src) => src && !/^[a-z][a-z0-9+.-]*:/i.test(src) && !String(src).startsWith("//");

function makeKit(cv) {
  const C = CVCore, esc = C.esc;
  const root = document.documentElement.dataset;
  const base = root.base || "";
  const from = (cv.variant && cv.variant.key) || "research";
  const itemHref = (id) => `${base}item/?id=${encodeURIComponent(id)}&from=${encodeURIComponent(from)}`;
  const linkA = (ls) => (ls || []).filter((l) => l.href).map((l) => `<a href="${C.safeHref(l.href)}">${esc(l.label)} ${I.out}</a>`).join("");
  const sig = (tags) => (tags && tags.length ? `<span class="sig">${tags.map((k) => `<span class="${esc(k)}">${C.tagName(cv, k)}</span>`).join("")}</span>` : "");
  const sigRow = (tags) => (tags && tags.length ? `<p class="sigrow"><span class="k2">사용 신호</span>${sig(tags)}</p>` : "");
  // One legend explains what the coloured dots mean, wherever they appear.
  const legend = () => `<p class="legend" aria-label="점 색은 사용한 신호 종류입니다">${Object.keys(cv.tagNames || {}).map((k) => `<span class="sig"><span class="${esc(k)}">${C.tagName(cv, k)}</span></span>`).join("")}</p>`;
  const head = (id, title, extra) => `<div class="sh"><h2 id="h-${id}">${title}</h2>${extra || ""}</div>`;

  // Paper visual: the model figure from cv.json; papers without one are shown as text only.
  const hasFig = (p) => !!(p.figure && relSrc(p.figure.src));
  const paperArt = (p) => (hasFig(p) ? `<img src="${esc(base + p.figure.src)}" alt="${esc(p.figure.caption || p.title)}" loading="lazy">` : "");

  // Videos load only on click (privacy-enhanced embed); photos and videos share one tabbed viewer.
  function media(p, big) {
    const vids = (p.videos || []).filter((v) => ytOk(v.id)).map((v) => ({ t: "v", ...v }));
    const pics = (p.photos || []).filter((ph) => relSrc(ph.src)).map((ph) => ({ t: "p", label: "사진", ...ph }));
    // "cover": "photo" puts the photos in front; otherwise the first video leads.
    const items = p.cover === "photo" ? [...pics, ...vids] : [...vids, ...pics];
    if (!items.length) return "";
    const pane = (m, i) => (m.t === "v"
      ? `<div class="mpane" data-i="${i}"${i ? " hidden" : ""}><div class="mbox"><button class="yt" type="button" data-yt="${m.id}" aria-label="${esc(p.title)} ${esc(m.label)} 재생">
          <img src="https://i.ytimg.com/vi/${m.id}/hqdefault.jpg" alt="" loading="lazy"><span class="play" aria-hidden="true">${I.play}</span></button></div>
          <p class="mcap"><span>${esc(m.label)}</span><a href="https://www.youtube.com/watch?v=${m.id}">YouTube에서 보기 ${I.out}</a></p></div>`
      : `<div class="mpane" data-i="${i}"${i ? " hidden" : ""}><div class="mbox photo"><img src="${esc(base + m.src)}" alt="${esc(m.caption || p.title)}" loading="lazy"></div>
          ${m.caption ? `<p class="mcap"><span>${esc(m.caption)}</span></p>` : ""}</div>`);
    return `<div class="media${big ? " big" : ""}">${items.map(pane).join("")}
      ${items.length > 1 ? `<div class="mtabs" role="group" aria-label="영상과 사진 고르기">${items.map((m, i) =>
        `<button type="button" data-m="${i}" aria-pressed="${i === 0}">${m.t === "v" ? I.play : I.img}${esc(m.t === "v" ? m.label : "사진")}</button>`).join("")}</div>` : ""}</div>`;
  }

  // Everything that came out of one research question, linked where a detail page exists.
  function related(threadId, skipId) {
    const rows = [];
    C.pubs(cv).filter((p) => p.thread === threadId && p.id !== skipId).forEach((p) =>
      rows.push(`<li><span class="badge k-pub">논문</span><a href="${itemHref(p.id)}" ${p.lang ? `lang="${esc(p.lang)}"` : ""}>${esc(p.title)}</a></li>`));
    (cv.projects || []).filter((p) => p.thread === threadId && p.id !== skipId).forEach((p) =>
      rows.push(`<li><span class="badge k-proj">프로젝트</span><a href="${itemHref(p.id)}">${esc(p.title)}, ${esc(p.sub)}</a></li>`));
    (cv.patents || []).filter((p) => p.thread === threadId).forEach((p) =>
      rows.push(`<li><span class="badge k-pat">특허</span><span>${esc(p.title)}</span></li>`));
    (cv.grants || []).filter((g) => g.thread === threadId).forEach((g) =>
      rows.push(`<li><span class="badge k-grant">과제</span><span>${esc(g.title)}</span></li>`));
    return rows.length ? `<ul class="rel">${rows.join("")}</ul>` : "";
  }
  const dataList = (t) => (t && t.data && t.data.length ? `<ul class="data">${t.data.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>` : "");

  const bar = (nav, tools) => `<div class="wrap">
    <a class="brand" href="${nav ? "#top" : (from === "research" ? `${base}research-cv/` : base || "./")}">${esc(cv.name.ko)}<span lang="en">${esc(cv.name.en)}</span></a>
    ${nav ? `<nav class="menu" aria-label="섹션 이동">${nav.map(([id, l]) => `<a href="#${id}" data-id="${id}">${l}</a>`).join("")}</nav>` : ""}
    <div class="tools">${tools}
      <a class="btn" href="${C.safeHref(cv.github)}" aria-label="GitHub">${I.gh}<span>GitHub</span></a>
      <a class="btn dark" href="${base}cv/Joon_Young_Lee_${from === "general" ? "Developer" : "Research"}_CV.pdf?v=${C.rev()}" download aria-label="${from === "general" ? "개발자용" : "연구용"} 이력서 PDF 내려받기">${I.pdf}<span>CV 다운로드</span></a>
    </div></div>`;

  return { C, esc, base, from, itemHref, linkA, sig, sigRow, legend, head, hasFig, paperArt, media, related, dataList, bar };
}

function startEffects() {
  const $ = (s) => document.querySelector(s);
  CVUI.reveals(); CVUI.countUp(); CVUI.bars(); CVUI.copyButtons(); CVUI.media();
  CVUI.toTop($("#totop")); CVUI.progress($("#progress"));
  addEventListener("scroll", () => $("#bar").classList.toggle("scrolled", scrollY > 10), { passive: true });
}

/* ---------- Live signal strip (hero backdrop) ----------
   Streams samples right-to-left like a bedside monitor. Without a data file it runs a small
   physiological model: one heartbeat train drives both ECG (P-QRS-T) and PPG, the pulse
   arriving ~0.22 s after the R peak (pulse transit time); EEG mixes a waxing/waning alpha
   rhythm with theta, beta and 1/f-like noise. With cv.json "signals" it plays recorded data. */
function valueNoise(rnd) {
  const P = Float32Array.from({ length: 512 }, () => rnd() * 2 - 1);
  return (x) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return P[i & 511] * (1 - s) + P[(i + 1) & 511] * s; };
}
function modelChannels() {
  const R = rng(11), g = (x, m, w) => Math.exp(-(((x - m) / w) ** 2));
  const beats = []; let next = .4;
  const beatsTo = (t) => {
    while (next < t + 1) { beats.push(next); next += .82 + .05 * Math.sin(next * 2 * Math.PI * .25) + (R() - .5) * .05; }
    while (beats.length > 4 && beats[1] < t - 1.6) beats.shift();
  };
  const ecg = (t) => {
    beatsTo(t); let v = 0;
    for (const b of beats) { const d = t - b; if (d > -.3 && d < .5) v += .12 * g(d, -.19, .03) - .12 * g(d, -.028, .01) + g(d, 0, .011) - .28 * g(d, .03, .012) + .3 * g(d, .24, .05); }
    return v * .9 - .2 + .04 * Math.sin(t * 2 * Math.PI * .25) + (R() - .5) * .02;
  };
  const ppg = (t) => {
    beatsTo(t); let v = 0;
    for (const b of beats) { const d = t - b - .22; if (d > -.2 && d < 1) v += g(d, .12, .09) + .38 * g(d, .4, .1); }
    return v * 1.25 - .6 + .07 * Math.sin(t * 2 * Math.PI * .25);
  };
  const nz = () => [valueNoise(R), valueNoise(R)];
  // Frontal (Fp1): eye blinks show up as slow positive bumps every few seconds, little alpha.
  const [f1, f2] = nz(), blinks = []; let nb = 1.5;
  const fp1 = (t) => {
    while (nb < t + 1) { blinks.push(nb); nb += 2.5 + R() * 3; }
    while (blinks.length > 2 && blinks[1] < t - 1) blinks.shift();
    let b = 0; for (const s of blinks) b += 1.05 * g(t - s, .16, .11) - .2 * g(t - s, .42, .12);
    return b + .32 * Math.sin(2 * Math.PI * 5.4 * t + .9) * (.6 + .4 * Math.sin(t * .8)) + .45 * f1(t * 6) + .16 * f2(t * 30) - .1;
  };
  // Central (Cz): arch-shaped mu rhythm near 11 Hz with beta on top.
  const [c1, c2] = nz();
  const cz = (t) => {
    const ph = 2 * Math.PI * 11 * t + .6 * Math.sin(t * .9), m = .5 + .5 * Math.sin(t * 2 * Math.PI * .07 + 2);
    return .7 * (.34 * m * (Math.sin(ph) + .35 * Math.sin(2 * ph + 1.4)) + .14 * Math.sin(2 * Math.PI * 21 * t) + .32 * c1(t * 8) + .14 * c2(t * 45));
  };
  // Occipital (O1): strong 10 Hz alpha that comes and goes in spindles.
  const [o1, o2] = nz();
  const oz = (t) => {
    const e = Math.max(0, Math.sin(t * 2 * Math.PI * .16)) ** 1.5;
    return .8 * (.75 * (.15 + e) * Math.sin(2 * Math.PI * 10 * t + .5 * Math.sin(t * 1.3)) + .26 * o1(t * 5) + .1 * o2(t * 35));
  };
  return [{ label: "Fp1", at: fp1 }, { label: "Cz", at: cz }, { label: "O1", at: oz }, { label: "ECG", at: ecg }, { label: "PPG", at: ppg }];
}
// Recorded channels: { fs, data, label } scaled to about -1..1 and looped.
function dataChannels(json) {
  return (json.channels || []).filter((c) => c.fs > 0 && c.data && c.data.length > 1).map((c) => {
    const d = Float32Array.from(c.data), sorted = Array.from(d).sort((a, b) => a - b);
    const mid = sorted[sorted.length >> 1], span = Math.max(1e-9, (sorted[Math.floor(sorted.length * .995)] - sorted[Math.floor(sorted.length * .005)]) / 2);
    for (let i = 0; i < d.length; i++) d[i] = (d[i] - mid) / span;
    return { label: c.label, at: (t) => { const x = (t * c.fs) % d.length, i = Math.floor(x), f = x - i; return d[i] * (1 - f) + d[(i + 1) % d.length] * f; } };
  });
}
function liveStrip(box, chans, note) {
  if (!box || !chans.length) return;
  const cvs = box.querySelector("canvas"), ctx = cvs.getContext("2d"), PX = 100;  // px per second
  box.querySelectorAll("span").forEach((s) => s.remove());
  if (note) { const s = document.createElement("span"); s.className = "src"; s.textContent = note; box.appendChild(s); }
  let W = 0, H = 0, buf = [], head = 0, t = 0;
  const push = () => { t += 1 / PX; chans.forEach((c, i) => { buf[i][head] = Math.max(-1.3, Math.min(1.3, c.at(t))); }); head = (head + 1) % W; };
  const size = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = Math.max(2, Math.round(box.clientWidth)); H = box.clientHeight;
    cvs.width = W * dpr; cvs.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buf = chans.map(() => new Float32Array(W)); head = 0; t = 0;
    for (let x = 0; x < W; x++) push();
  };
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    const lane = H / chans.length;
    ctx.lineWidth = 1.2; ctx.lineJoin = "round";
    const ink = getComputedStyle(box).color;  // set in CSS (.trace color) so the backdrop stays faint
    chans.forEach((c, i) => {
      const y0 = lane * (i + .5), amp = Math.min(lane * .42, 46);
      ctx.strokeStyle = ink; ctx.beginPath();
      for (let x = 0; x < W; x++) { const y = y0 - buf[i][(head + x) % W] * amp; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(W - 3, y0 - buf[i][(head + W - 1) % W] * amp, 2.2, 0, 7); ctx.fill();
    });
  };
  let raf = 0, last = 0, acc = 0;
  const frame = (ts) => {
    if (last) { acc += Math.min(.1, (ts - last) / 1000) * PX; while (acc >= 1) { push(); acc -= 1; } }
    last = ts; draw(); raf = requestAnimationFrame(frame);
  };
  size(); draw();
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { size(); draw(); }, 150); });
  if (CVUI.reduce()) return;  // reduced motion: one still frame
  new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    else if (!e.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; }
  })).observe(box);
}

/* ---------- Main pages: / (AI developer) and /research-cv/ (research) ---------- */
function renderMain(cv) {
  const K = makeKit(cv), { C, esc, base, itemHref, linkA, sig, sigRow, legend, head, hasFig, paperArt, media, related, dataList } = K;
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement.dataset;
  const hero = cv.hero || {};
  const all = C.pubs(cv);
  const n = (k) => (cv.publications || []).filter((p) => p.kind === k).length;
  C.jsonld(cv);

  const r = cv.results, rt = r ? C.thread(cv, r.thread) : null;
  const fp = r ? all.find((p) => p.thread === r.thread && p.kind === "journal") : null;
  const fpi = fp ? all.indexOf(fp) : -1;
  const LABEL = { featured: "대표 연구", questions: "연구 질문", papers: "논문", record: "연도별 기록", funding: "과제와 특허", projects: "프로젝트", skills: "수상과 기술", contact: "연락" };
  const ORDER = C.ordered(cv, ["featured", "questions", "papers", "record", "funding", "projects", "skills"]).concat(["contact"]);
  const devFirst = cv.variant.lead[0] === "projects";

  $("#bar").innerHTML = K.bar(ORDER.map((id) => [id, LABEL[id]]),
    root.alt ? `<a class="btn alt" href="${esc(root.alt)}">${esc(root.altLabel || "다른 버전")}</a>` : "");

  const num = (s) => parseFloat(String(s)) || 0;
  // Hero backdrop: a live recording behind the whole hero, filled in by liveStrip() after render.
  // Research page only; the AI developer page keeps a plain hero.
  const trace = devFirst ? "" : `<div class="trace" id="trace" aria-hidden="true"><canvas></canvas></div>`;
  const evs = C.events(cv);
  const years = [...new Set(evs.map((e) => e.y))];
  const cats = Object.keys(C.CAT).filter((c) => evs.some((e) => e.cat === c));
  const tagsOf = (id) => [...new Set([cv.publications, cv.patents, cv.projects].flatMap((a) => (a || []).filter((x) => x.thread === id).flatMap((x) => x.tags || [])))];
  const ab = r && r.ablation;
  const abMax = ab ? Math.max(...ab.items.map((i) => Number(i.value) || 0)) : 0;

  const HERO = `
  <div class="hero" id="top">
    ${trace}
    <div class="wrap">
      <div>
        <p class="aff a1">${esc(cv.affiliation)}</p>
        <h1 class="a1">${esc(cv.name.ko)}<small lang="en">${esc(cv.name.en)}</small></h1>
        <p class="typing a2"><span id="typed"></span><span class="caret" aria-hidden="true"></span><span class="hide">${(hero.roles || []).map(esc).join(", ")}</span></p>
        <p class="lede a2">${esc(cv.statement || hero.headline || "")}</p>
        <div class="cta a3">
          ${devFirst ? `<a class="btn dark" href="#projects">프로젝트 보기</a><a class="btn" href="#featured">대표 연구 보기</a>`
            : `<a class="btn dark" href="#featured">대표 연구 보기</a><a class="btn" href="#papers">논문 ${all.length}편 보기</a>`}
        </div>
        <ul class="stats a3">
          <li><span>학술지 논문</span><b>${n("journal")}</b></li>
          <li><span>학술대회 논문</span><b>${n("conf")}</b></li>
          <li><span>특허 출원</span><b>${(cv.patents || []).length}</b></li>
          <li><span>연구과제</span><b>${(cv.grants || []).length}</b></li>
        </ul>
      </div>
      <div class="card me a3">
        ${cv.photo ? `<img src="${esc(base + cv.photo)}" alt="${esc(cv.name.ko)} 프로필 사진" width="720" height="960">` : ""}
        <dl>${(hero.meta || []).map((m) => `<div><dt>${esc(m.label)}</dt><dd>${esc(m.value)}</dd></div>`).join("")}</dl>
      </div>
    </div>
  </div>`;

  const S = {};
  const realFig = fp && fp.figure && relSrc(fp.figure.src);
  S.featured = r && fp ? `<section id="featured" aria-labelledby="h-featured"><div class="wrap">
    ${head("featured", "대표 연구")}
    <article class="card feat reveal">
      <div class="ptop" lang="en">
        <p class="venue" lang="ko"><span>${esc(r.source)}</span>${fp.role ? `<span class="role">${esc(fp.role)}</span>` : ""}</p>
        <h3>${esc(fp.title)}</h3>
        <p class="au">${C.authors(fp)}</p>
        <div class="cta" lang="ko">
          ${(fp.links || []).filter((l) => l.href).map((l, i) => `<a class="btn ${i ? "" : "dark"}" href="${C.safeHref(l.href)}">${esc(l.label === "DOI" ? "논문(DOI)" : l.label)} ${I.out}</a>`).join("")}
          <button class="btn" type="button" data-copy="bib-feat">${I.copy}<span class="lbl">BibTeX 복사</span></button>
        </div>
      </div>
      ${realFig ? `<figure class="fig real"><a href="${esc(base + fp.figure.src)}" aria-label="그림 크게 보기"><img src="${esc(base + fp.figure.src)}" alt="${esc(fp.figure.caption || fp.title)}"></a>
          ${fp.figure.caption ? `<figcaption><span>${esc(fp.figure.caption)}</span></figcaption>` : ""}</figure>`
        : `<figure class="fig" id="fig">
        <div class="scroller">${methodFigure(["중립", "슬픔", "공포", "기쁨"])}</div>
        <figcaption><span><b>그림 1.</b> MDA-GCL 처리 흐름 <span class="swipe">(옆으로 밀어 보세요)</span></span>
          <button class="replay" type="button" id="replay">${I.replay}다시 재생</button></figcaption>
      </figure>`}
      <div class="two">
        <div>
          <p class="k">풀고 싶었던 질문</p>
          ${rt ? `<p class="q">${esc(rt.question)}</p><p class="a">${esc(rt.answer)}</p>${rt.note ? `<p class="n">${esc(rt.note)}</p>` : ""}` : ""}
          ${rt && rt.data ? `<p class="k2 gap">사용한 데이터</p>${dataList(rt)}` : ""}
          ${sigRow(fp.tags)}
        </div>
        <div>
          <p class="k">${esc(r.caption)}</p>
          <div class="bars">${r.rows.map((row) => `
            <div class="row"><p>${esc(row.label)}</p>
            ${r.cols.map((c, j) => `<div class="bar-line"><span class="nm" lang="en">${esc(c)}</span>
              <span class="track"><span class="fill ${j ? "alt" : ""}" data-bar="${num(row.values[j])}"></span></span>
              <span class="vl">${esc(row.values[j])}</span></div>`).join("")}</div>`).join("")}
          </div>
          <p class="scale" aria-hidden="true"><span>0</span><span>50</span><span>100%</span></p>
          ${ab ? `<div class="abl"><p class="k">${esc(ab.label)}${ab.items.length === 2 ? `<span class="gain">+${f1(ab.items[1].value - ab.items[0].value)}%p</span>` : ""}</p>
            ${ab.items.map((it) => `<div class="bar-line"><span class="nm">${esc(it.name)}</span>
              <span class="track"><span class="fill ${Number(it.value) === abMax ? "" : "gray"}" data-bar="${Number(it.value) || 0}"></span></span>
              <span class="vl">${esc(it.value)}%</span></div>`).join("")}</div>` : ""}
        </div>
      </div>
      <details class="bib"><summary>BibTeX 보기</summary>
        <div class="box"><pre id="bib-feat">${esc(C.bibtex(fp, fpi))}</pre>
        <button class="btn" type="button" data-copy="bib-feat">${I.copy}<span class="lbl">복사</span></button></div>
      </details>
    </article>
  </div></section>` : "";

  S.questions = `<section id="questions" aria-labelledby="h-questions"><div class="wrap">
    ${head("questions", "연구 질문")}
    <ol class="qs">${(cv.threads || []).filter((t) => !r || t.id !== r.thread).map((t) => `
      <li class="card qc reveal"><h3>${esc(t.question)}</h3><p>${esc(t.answer)}</p>
        ${t.data && t.data.length ? `<div class="qd"><p class="k2">사용한 데이터</p>${dataList(t)}</div>` : ""}
        ${related(t.id) ? `<div class="qd"><p class="k2">관련 성과</p>${related(t.id)}</div>` : ""}
        <div class="qd last">${sigRow(tagsOf(t.id))}</div></li>`).join("")}</ol>
  </div></section>`;

  S.papers = `<section id="papers" aria-labelledby="h-papers"><div class="wrap">
    ${head("papers", "논문", `<p>${C.counts(cv)}</p>`)}
    ${legend()}
    <div class="card pubs reveal">${C.kinds(cv).map((k) => `
      <p class="grp">${esc(C.kindName(k))}</p>
      <ol>${all.filter((p) => p.kind === k).map((p) => {
        const i = all.indexOf(p);
        return `<li class="pub${p === fp ? " star" : ""}${hasFig(p) ? "" : " nofig"}">
          ${hasFig(p) ? `<a class="th" href="${itemHref(p.id)}" tabindex="-1" aria-hidden="true">${paperArt(p)}</a>` : ""}
          <div>
            <h3 ${p.lang ? `lang="${esc(p.lang)}"` : ""}><a href="${itemHref(p.id)}">${esc(p.title)}</a></h3>
            <p class="au">${C.authors(p)}</p>
            <p class="vn">${esc(p.venue)}${p.where ? `, ${esc(p.where)}` : ""}${p.pages ? `, pp. ${esc(p.pages)}` : ""}, ${C.when(p)}</p>
            <div class="row">${sig(p.tags)}
              <span class="lk">${linkA(p.links)}${p.kind !== "submitted" ? `<button type="button" data-copy="bib-${i}">${I.copy}<span class="lbl">BibTeX</span></button>` : ""}<a href="${itemHref(p.id)}">자세히</a></span>
            </div>
            ${p.kind !== "submitted" ? `<template id="bib-${i}">${esc(C.bibtex(p, i))}</template>` : ""}
          </div></li>`;
      }).join("")}</ol>`).join("")}
    </div>
  </div></section>`;

  S.record = `<section id="record" aria-labelledby="h-record"><div class="wrap">
    ${head("record", "연도별 기록")}
    <div class="chips" role="group" aria-label="기록 종류로 거르기">
      <button class="chip" type="button" data-f="all" aria-pressed="true">전체 ${evs.length}</button>
      ${cats.map((c) => `<button class="chip" type="button" data-f="${c}" aria-pressed="false">${C.CAT[c]} ${evs.filter((e) => e.cat === c).length}</button>`).join("")}
    </div>
    <div class="card rec reveal">${years.map((y) => `<div class="yg"><p>${y}</p><ol>${evs.filter((e) => e.y === y).map((e) => `
      <li class="ev" data-c="${e.cat}"><span class="m">${e.m ? `${Number(e.m)}월` : ""}</span><span><span class="badge k-${e.cat}">${C.CAT[e.cat]}</span></span><span class="t">${esc(e.title)}</span></li>`).join("")}</ol></div>`).join("")}</div>
  </div></section>`;

  S.funding = `<section id="funding" aria-labelledby="h-funding"><div class="wrap">
    ${head("funding", "과제와 특허")}
    <div class="cols">
      <div class="card pane reveal"><h3>연구과제</h3><ol>${C.byDateDesc(cv.grants).map((g) => `
        <li class="li"><p class="d">${C.range(g)}</p><p class="t">${esc(g.title)}</p><p class="x">${esc(g.detail)}</p><span class="pill ${g.role === "연구책임자" ? "ink" : ""}">${esc(g.role)}</span></li>`).join("")}</ol></div>
      <div class="card pane reveal"><h3>특허</h3><ol>${C.byDateDesc(cv.patents).map((p) => `
        <li class="li"><p class="d">${C.range(p)}</p><p class="t">${esc(p.title)}</p><p class="x">${esc(p.detail)}</p><span class="pill">특허 ${esc(p.status || "출원")}</span></li>`).join("")}</ol></div>
    </div>
  </div></section>`;

  // Projects as showcases: video or photo next to the write-up, each with its own detail page.
  S.projects = `<section id="projects" aria-labelledby="h-projects"><div class="wrap">
    ${head("projects", "프로젝트")}
    <div class="shows">${C.byDateDesc(cv.projects).map((p) => `
      <article class="card show reveal" id="p-${esc(p.id)}">
        ${media(p)}
        <div class="sbody">
          <p class="d">${C.range(p)}${p.role ? `<span class="pill ink">${esc(p.role)}</span>` : ""}</p>
          <h3 lang="en"><a href="${itemHref(p.id)}">${esc(p.title)}</a></h3>
          <p class="s">${esc(p.sub)}</p>
          <p class="x">${esc(p.detail)}</p>
          ${p.stack && p.stack.length ? `<div class="skills">${p.stack.map((x) => `<span>${esc(x)}</span>`).join("")}</div>` : ""}
          <div class="lk">${linkA(p.links)}<a class="more" href="${itemHref(p.id)}">자세히 보기</a></div>
        </div>
      </article>`).join("")}</div>
  </div></section>`;

  const shown = (cv.honors || []).filter((h) => h.photo && relSrc(h.photo.src));
  const proj = (id) => (cv.projects || []).find((p) => p.id === id);
  S.skills = `<section id="skills" aria-labelledby="h-skills"><div class="wrap">
    ${head("skills", "수상과 기술")}
    ${shown.map((h) => `<article class="card award reveal">
      <figure><img src="${esc(base + h.photo.src)}" alt="${esc(h.photo.caption || h.title)}" loading="lazy"></figure>
      <div><p class="d">${C.range(h)}<span class="pill ink">${esc(h.type || "수상")}</span></p><h3>${esc(h.title)}</h3><p class="x">${esc(h.detail)}</p>
        ${h.project && proj(h.project) ? `<div class="lk"><a class="more" href="${itemHref(h.project)}">${esc(proj(h.project).title)} 프로젝트 보기</a></div>` : ""}</div>
    </article>`).join("")}
    <div class="cols">
      <div class="card pane reveal"><h3>수상과 활동</h3><ol>${C.byDateDesc(cv.honors).map((h) => `
        <li class="li"><p class="d">${C.range(h)}</p><p class="t">${esc(h.title)}</p><p class="x">${esc(h.detail)}</p><span class="pill ${h.type === "활동" ? "" : "ink"}">${esc(h.type || "수상")}</span></li>`).join("")}</ol></div>
      <div class="card pane reveal"><h3>기술</h3>${(cv.skills || []).map((s) => `<h4>${esc(s.group)}</h4>
        <div class="skills">${String(s.items).split(/,\s*(?![^()]*\))/).map((x) => `<span>${esc(x.trim())}</span>`).join("")}</div>`).join("")}</div>
    </div>
  </div></section>`;

  // Contact: phone, email and GitHub as plain rows (tel:/mailto: so they open the dialer or mail app).
  const ct = cv.contact || {};
  const tel = String(ct.phone || "").replace(/[^0-9+]/g, "");
  const rows = [
    ct.phone && tel ? ["전화", `<a href="tel:${esc(tel)}">${esc(ct.phone)}</a>`] : null,
    ct.email && /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(ct.email) ? ["이메일", `<a href="mailto:${esc(ct.email)}">${esc(ct.email)}</a>`] : null,
    cv.github ? ["GitHub", `<a href="${C.safeHref(cv.github)}">${esc(String(cv.github).replace(/^https?:\/\//, ""))}</a>`] : null,
  ].filter(Boolean);
  S.contact = `<section id="contact" aria-labelledby="h-contact"><div class="wrap">
    <div class="contact reveal">
      <div><h2 id="h-contact">연구나 채용 관련 문의는<br>편하게 연락 주세요.</h2>
        <p>생체신호, 멀티모달 학습, 그래프 신경망 연구와 개발에 관심이 있습니다.${cv.location ? ` ${esc(cv.location)}.` : ""}</p></div>
      <dl class="cinfo">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
    </div>
  </div></section>`;
  const FOOT = `<footer><div class="wrap">${esc(cv.name.ko)} <span lang="en">${esc(cv.name.en)}</span></div></footer>`;
  $("#main").innerHTML = HERO + ORDER.map((id) => S[id] || "").join("") + FOOT;

  CVUI.typeRoles($("#typed"), hero.roles);
  startEffects();
  // Recorded signals when cv.json names a file, otherwise the model.
  const strip = $("#trace");
  if (!strip) { /* no backdrop on this page */ }
  else if (cv.signals && relSrc(cv.signals)) {
    fetch(base + cv.signals).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j) => { const ch = dataChannels(j); liveStrip(strip, ch.length ? ch : modelChannels(), ch.length ? j.source : ""); })
      .catch(() => liveStrip(strip, modelChannels()));
  } else liveStrip(strip, modelChannels());
  CVUI.spy(".menu a");
  CVUI.chips(document.querySelector("#record .chips"), "#record .ev", "#record .yg");

  // The method figure plays once when it scrolls into view; "다시 재생" restarts it.
  const fig = $("#fig");
  if (fig) {
    const play = () => { fig.classList.remove("play"); void fig.offsetWidth; fig.classList.add("play"); };
    if (CVUI.reduce()) fig.classList.add("play");
    else new IntersectionObserver((es, io) => es.forEach((e) => { if (e.isIntersecting) { play(); io.disconnect(); } }), { threshold: .2 }).observe(fig);
    $("#replay").addEventListener("click", play);
  }
}

/* ---------- Detail page: /item/?id=<paper or project id>&from=<profile> ---------- */
function renderItem(raw) {
  const params = new URLSearchParams(location.search);
  const cv = CVCore.variant(raw, params.get("from") === "general" ? "general" : "research");
  const K = makeKit(cv), { C, esc, base, from, linkA, sig, sigRow, hasFig, paperArt, media, related, dataList } = K;
  const $ = (s) => document.querySelector(s);
  const id = params.get("id") || "";
  const all = C.pubs(cv);
  const paper = all.find((p) => p.id === id);
  const project = (cv.projects || []).find((p) => p.id === id);
  const backHref = from === "general" ? base || "./" : `${base}research-cv/`;
  const backTo = (hash) => `${backHref}${hash}`;
  $("#bar").innerHTML = K.bar(null, `<a class="btn alt" href="${backTo(paper ? "#papers" : project ? "#projects" : "")}">${I.back}목록으로</a>`);

  const box = (title, body) => (body ? `<section class="dsec reveal"><h2>${title}</h2>${body}</section>` : "");
  let html;
  if (paper) {
    const i = all.indexOf(paper), t = C.thread(cv, paper.thread);
    const isFeat = cv.results && cv.results.thread === paper.thread && all.find((p) => p.thread === cv.results.thread && p.kind === "journal") === paper;
    document.title = `${paper.title} | ${cv.name.ko}`;
    html = `<article class="wrap detail">
      <header class="dhead reveal" ${paper.lang ? `lang="${esc(paper.lang)}"` : ""}>
        <p class="venue" lang="ko"><span>${esc(C.kindName(paper.kind))}</span><span>${esc(paper.venue)}${paper.where ? `, ${esc(paper.where)}` : ""}</span>
          ${paper.pages ? `<span>pp. ${esc(paper.pages)}</span>` : ""}<span>${C.when(paper)}</span>${paper.role ? `<span class="role">${esc(paper.role)}</span>` : ""}</p>
        <h1>${esc(paper.title)}</h1>
        <p class="au">${C.authors(paper)}</p>
        <div class="cta" lang="ko">${(paper.links || []).filter((l) => l.href).map((l, j) => `<a class="btn ${j ? "" : "dark"}" href="${C.safeHref(l.href)}">${esc(l.label)} ${I.out}</a>`).join("")}
          ${paper.kind !== "submitted" ? `<button class="btn" type="button" data-copy="bib-d">${I.copy}<span class="lbl">BibTeX 복사</span></button>` : ""}
          ${isFeat ? `<a class="btn" href="${backTo("#featured")}">결과와 그림 보기</a>` : ""}</div>
      </header>
      ${hasFig(paper) ? `<figure class="dfig reveal"><a href="${esc(base + paper.figure.src)}" aria-label="그림 크게 보기">${paperArt(paper)}</a>
        ${paper.figure.caption ? `<figcaption>${esc(paper.figure.caption)}</figcaption>` : ""}</figure>` : ""}
      ${paper.abstract ? box("초록", `<p class="abs" lang="en">${esc(paper.abstract)}</p>`) : ""}
      ${t ? box("연구 질문", `<p class="q">${esc(t.question)}</p><p>${esc(t.answer)}</p>${t.data ? `<p class="k2 gap">사용한 데이터</p>${dataList(t)}` : ""}${sigRow(paper.tags)}`) : sigRow(paper.tags)}
      ${t ? box("같은 질문에서 나온 성과", related(t.id, paper.id)) : ""}
      ${paper.kind !== "submitted" ? box("BibTeX", `<div class="bib"><div class="box"><pre id="bib-d">${esc(C.bibtex(paper, i))}</pre>
        <button class="btn" type="button" data-copy="bib-d">${I.copy}<span class="lbl">복사</span></button></div></div>`) : ""}
    </article>`;
  } else if (project) {
    const t = C.thread(cv, project.thread);
    const awards = (cv.honors || []).filter((h) => h.project === project.id);
    document.title = `${project.title} | ${cv.name.ko}`;
    html = `<article class="wrap detail">
      <header class="dhead reveal">
        <p class="venue"><span>${C.range(project)}</span>${project.role ? `<span class="role">${esc(project.role)}</span>` : ""}</p>
        <h1 lang="en">${esc(project.title)}</h1>
        <p class="sub">${esc(project.sub)}</p>
        ${project.links && project.links.length ? `<div class="cta">${project.links.filter((l) => l.href).map((l, j) => `<a class="btn ${j ? "" : "dark"}" href="${C.safeHref(l.href)}">${esc(l.label)} ${I.out}</a>`).join("")}</div>` : ""}
      </header>
      ${media(project, true) ? `<div class="card dmedia reveal">${media(project, true)}</div>` : ""}
      ${box("한 일", `<p>${esc(project.detail)}</p>${project.stack && project.stack.length ? `<div class="skills">${project.stack.map((x) => `<span>${esc(x)}</span>`).join("")}</div>` : ""}${sigRow(project.tags)}`)}
      ${awards.length ? box("수상", awards.map((h) => `<p class="aw"><span class="pill ink">${esc(h.type || "수상")}</span> ${esc(h.title)}, ${esc(h.detail)}</p>`).join("")) : ""}
      ${t ? box("연결된 연구 질문", `<p class="q">${esc(t.question)}</p><p>${esc(t.answer)}</p>`) : ""}
      ${t ? box("같은 질문에서 나온 성과", related(t.id, project.id)) : ""}
    </article>`;
  } else {
    html = `<div class="wrap detail"><section class="dsec"><h1>찾는 항목이 없습니다</h1>
      <p>주소가 바뀌었거나 삭제된 항목입니다. 목록에서 다시 골라 주세요.</p><p class="cta"><a class="btn dark" href="${backTo("")}">목록으로</a></p></section></div>`;
  }
  $("#main").innerHTML = html + `<footer><div class="wrap">${esc(cv.name.ko)} <span lang="en">${esc(cv.name.en)}</span></div></footer>`;
  startEffects();
}

CVCore.boot(function (raw) {
  if (document.documentElement.dataset.page === "item") renderItem(raw);
  else renderMain(CVCore.variant(raw, document.documentElement.dataset.variant || "research"));
});
