"""Build the printable CVs (research and developer, HTML and PDF) from cv.json.

Usage: python -I tools/build_cv.py [cv.json] [--no-pdf] [--out DIR]

Writes cv/index.html + Joon_Young_Lee_Research_CV.pdf (research order: papers first) and
cv/developer.html + Joon_Young_Lee_Developer_CV.pdf (projects and skills first).
Each page is plain static HTML laid out like the LaTeX research CV (A4, serif, ruled
section headings). Chrome prints it to PDF, so the PDF and the web page always match.
Videos, figures and demo links stay on the website; the CV lists the facts only.
"""
import hashlib
import html
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# key = cv.json profile; header/footer text comes from cv.paper, overridden by profiles.<key>.paper.
VARIANTS = {
    "research": {"page": "index.html", "pdf": "Joon_Young_Lee_Research_CV.pdf", "label": "연구용"},
    "general": {"page": "developer.html", "pdf": "Joon_Young_Lee_Developer_CV.pdf", "label": "개발자용"},
}
CODE_LINKS = ("코드", "데모")  # project links worth printing; videos and articles stay on the website
CHROME = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "google-chrome", "chromium", "chromium-browser",
]


def e(s):
    return html.escape(str(s or ""), quote=True)


def source_hash(path):
    return hashlib.sha1(open(path, "rb").read().replace(b"\r\n", b"\n")).hexdigest()[:12]


def dates(o):
    if o.get("date"):
        return o["date"]
    s, t = o.get("start", ""), o.get("end", "")
    return f"{s}–{t}" if s and t else s or t


def row(left, right="", sub=""):
    r = f'<span class="when">{e(right)}</span>' if right else ""
    s = f'<div class="sub">{sub}</div>' if sub else ""
    return f'<div class="entry"><div class="line"><b>{left}</b>{r}</div>{s}</div>'


def authors(p, me):
    """Own name in bold; English lists read "A, B and C", Korean lists "가, 나, 다"."""
    raw = [str(a) for a in p.get("authors", [])]
    names = [f"<b>{e(a)}</b>" if a in me else e(a) for a in raw]
    if "공동" in str(p.get("role", "")):
        names = [n + " (co-first author)" if n.startswith("<b>") else n for n in names]
    if raw and all(a.isascii() for a in raw) and len(names) > 1:
        return ", ".join(names[:-1]) + " and " + names[-1]
    return ", ".join(names)


def venue(p):
    v = str(p.get("venue", ""))
    bits = [f"<i>{e(v)}</i>" if v.isascii() else e(v)]  # synthetic italics garble Hangul
    if p.get("where"):
        bits.append(e(p["where"]))
    if p.get("pages"):
        bits.append("pp. " + e(p["pages"]))
    if p.get("status") == "accepted":
        out = ", ".join(bits) + f", accepted ({e(p.get('year'))})."
    else:
        out = ", ".join(bits) + f" ({e(p.get('date') or p.get('year'))})."
    doi = next((l["href"] for l in p.get("links", []) if "doi.org/" in l.get("href", "")), "")
    if doi:
        out += f' doi:<a href="{e(doi)}">{e(doi.split("doi.org/", 1)[1])}</a>.'
    return out


def patents(pats):
    """Like the LaTeX CV: one shared note line, then numbered titles with status and date."""
    if not pats:
        return ""
    notes = {p.get("detail", "") for p in pats}
    shared = notes.pop() if len(notes) == 1 else ""
    lis = "".join(f'<li>{e(p["title"])} ({e(p.get("status", "출원"))}, {e(p["date"])})'
                  + ("" if shared else f' <span class="small">{e(p.get("detail", ""))}</span>') + "</li>" for p in pats)
    return (f'<div class="note">{e(shared)}</div>' if shared else "") + f"<ol>{lis}</ol>"


def project_full(p):
    """Developer CV: what was built, with stack and code/demo addresses."""
    links = [f'{e(l["label"])} <a href="{e(l["href"])}">{e(l["href"].replace("https://", ""))}</a>'
             for l in p.get("links", []) if l.get("label") in CODE_LINKS]
    extra = [f'<b>Stack</b> {e(", ".join(p["stack"]))}'] if p.get("stack") else []
    extra += links
    sub = e(p.get("role", ""))
    if p.get("detail"):
        sub += f'<div class="para">{e(p["detail"])}</div>'
    if extra:
        sub += f'<div class="small">{" &nbsp;|&nbsp; ".join(extra)}</div>'
    return row(f'{e(p["title"])} — {e(p.get("sub", ""))}', dates(p), sub)


def pub_short(p):
    v = str(p.get("venue", ""))
    venue_ = f"<i>{e(v)}</i>" if v.isascii() else e(v)
    if p["kind"] == "submitted":
        when = "under review"
    elif p.get("status") == "accepted":
        when = f"accepted, {e(p.get('year'))}"
    else:
        when = e(p.get("date") or p.get("year"))
    return f'<li>{e(p["title"])}. {venue_}, {when}.</li>'


def build(cv, src_hash, key="research"):
    me = (cv["name"]["ko"], cv["name"]["en"])
    prof = cv.get("profiles", {}).get(key, {})
    paper = {**cv.get("paper", {}), **prof.get("paper", {})}
    ct = cv.get("contact", {})
    site = paper.get("site", "")
    items = [
        (ct.get("phone"), "tel:" + str(ct.get("phone", "")).replace("-", "")),
        (ct.get("email"), "mailto:" + str(ct.get("email", ""))),
        (site.replace("https://", ""), site),
        (str(cv.get("github", "")).replace("https://", ""), cv.get("github", "")),
    ]
    links = [f'<a href="{e(h)}">{e(c)}</a>' for c, h in items if c]
    contact_html = " &nbsp;·&nbsp; ".join(links[:2]) + "<br>" + " &nbsp;·&nbsp; ".join(links[2:])

    def ol(lis):
        return "<ol>" + "".join(lis) + "</ol>"

    pubs = cv.get("publications", [])
    education = ("Education", "".join(
        row(e(x["title"]), dates(x), e(x.get("detail", "")) + (f'<br><span class="small">{e(x["extra"])}</span>' if x.get("extra") else ""))
        for x in cv.get("education", [])))
    experience = ("Research Experience", "".join(row(e(x["title"]), dates(x), e(x.get("detail", ""))) for x in cv.get("experience", [])))
    grants_ = ("Research Projects", "".join(
        row(e(g["title"]), dates(g), e(g.get("role", "")) + (f" · {e(g['detail'])}" if g.get("detail") else ""))
        for g in cv.get("grants", [])))
    awards = ("Awards and Activities", "".join(
        row(e(h["title"]) + (f'<span class="det">, {e(h["detail"])}</span>' if h.get("detail") else ""), h.get("date", ""))
        for h in cv.get("honors", [])))
    pats = ("Patents", patents(cv.get("patents", [])))
    skills = ("Skills", "".join(f'<div class="skill"><b>{e(s["group"])}</b><span>{e(s["items"])}</span></div>' for s in cv.get("skills", [])))
    if key == "general":
        order = {"journal": 0, "conf": 1, "submitted": 2}
        S = [
            ("Summary", f'<p class="para">{e(prof.get("statement") or cv.get("statement", ""))}</p>'),
            ("Projects", "".join(project_full(p) for p in cv.get("projects", []))),
            skills, awards, education, experience,
            ("Publications", ol(pub_short(p) for p in sorted(pubs, key=lambda p: order.get(p["kind"], 3)))),
            grants_, pats,
        ]
    else:
        S = [
            education, experience, grants_,
            ("Journal Publications", ol(
                f'<li><b>{e(p["title"])}</b><br>{authors(p, me)}.<br>{venue(p)}</li>' for p in pubs if p["kind"] == "journal")),
            ("Submitted Manuscripts", ol(
                f'<li>{authors(p, me)}. {e(p["title"])}. Submitted to <i>{e(p["venue"])}</i>.</li>' for p in pubs if p["kind"] == "submitted")),
            ("Conference Papers", ol(
                f'<li><b>{e(p["title"])}</b><br>{authors(p, me)}.<br>{venue(p)}</li>' for p in pubs if p["kind"] == "conf")),
            ("Projects", "".join(
                row(f'{e(p["title"])} — {e(p.get("sub", ""))}', dates(p),
                    e(p.get("role", "")) + (f' · {e(", ".join(p.get("stack", [])))}' if p.get("stack") else ""))
                for p in cv.get("projects", []))),
            awards, pats, skills,
        ]
    body = "\n".join(f"<section><h2>{t}</h2>{c}</section>" for t, c in S if c and c != "<ol></ol>")
    footer = f'{me[1]}  |  {paper.get("footer", "CV")}'
    v = VARIANTS[key]
    other = next(o for k, o in VARIANTS.items() if k != key)
    pfont = '"Palatino Linotype", "Book Antiqua", Palatino, "Noto Serif KR", serif'
    return f"""<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="cv-source" content="{src_hash}">
<title>{e(me[0])} | {e(me[1])} {e(paper.get("footer", "CV"))}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;700&display=swap" rel="stylesheet">
<style>
/* Generated by tools/build_cv.py from cv.json; edit cv.json, not this file.
   Laid out like the LaTeX research CV: A4, 11pt serif, ruled section headings. */
@page {{ size: A4; margin: 14mm 17mm 18mm;
  @bottom-left {{ content: "{e(footer)}"; font: 8pt {pfont}; border-top: .4pt solid #000; vertical-align: top; padding-top: 2mm; }}
  @bottom-right {{ content: counter(page); font: 8pt {pfont}; border-top: .4pt solid #000; vertical-align: top; padding-top: 2mm; }} }}
:root {{ --serif: "TeX Gyre Pagella", {pfont}, "HANBatang", "Batang"; }}
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
html {{ background: #e9e9e6; }}
body {{ font: 10pt/1.3 var(--serif); color: #000; }}
a {{ color: inherit; text-decoration: none; }}
.sheet {{ width: 210mm; min-height: 297mm; margin: 24px auto; padding: 16mm 19mm 17mm; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.12); }}
.tools {{ width: 210mm; margin: 20px auto -8px; display: flex; justify-content: flex-end; gap: 8px; font: 14px/1 -apple-system, "Segoe UI", "Malgun Gothic", sans-serif; }}
.tools a {{ padding: 9px 14px; border: 1px solid #222; background: #222; color: #fff; }}
.tools a.alt {{ background: #fff; color: #222; }}
header {{ display: grid; grid-template-columns: 1fr 26mm; gap: 6mm; align-items: start; }}
header .id {{ text-align: center; padding-left: 35mm; }}
header h1 {{ font-size: 22pt; line-height: 1.15; font-weight: 700; margin-bottom: 2mm; }}
header h1 .bar {{ font-weight: 400; margin: 0 .3em; }}
header p {{ line-height: 1.4; }}
header .contact {{ font-size: 9pt; margin-top: 1.2mm; }}
header img {{ width: 26mm; height: 33mm; object-fit: cover; }}
section {{ margin-top: 3.4mm; }}
h2 {{ font-size: 13.5pt; font-weight: 700; line-height: 1.2; border-bottom: .5pt solid #000; padding-bottom: .6mm; margin-bottom: 1.8mm; break-after: avoid; }}
.entry {{ margin-bottom: 1.2mm; break-inside: avoid; }}
.line {{ display: flex; justify-content: space-between; gap: 6mm; align-items: baseline; }}
.when {{ white-space: nowrap; font-size: 9.8pt; }}
.sub {{ font-size: 10pt; }}
.small {{ font-size: 9pt; }}
.det {{ font-weight: 400; }}
.note {{ font-size: 9.6pt; margin-bottom: 1mm; }}
.para {{ font-size: 9.6pt; text-align: justify; margin: .4mm 0 .3mm; }}
ol {{ padding-left: 7mm; }}
ol li {{ margin-bottom: 1.2mm; break-inside: avoid; padding-left: 1mm; }}
.skill {{ display: grid; grid-template-columns: 28mm 1fr; gap: 3mm; margin-bottom: 1.2mm; break-inside: avoid; }}
@media screen and (max-width: 840px) {{
  .sheet, .tools {{ width: auto; margin: 0; }}
  .sheet {{ padding: 20px 18px; box-shadow: none; min-height: 0; }}
  .tools {{ padding: 12px 18px 0; }}
  header {{ grid-template-columns: 1fr 72px; }}
  header .id {{ padding-left: 0; text-align: left; }}
  header img {{ width: 72px; height: 92px; }}
  .line {{ flex-direction: column; gap: 0; }}
  .skill {{ grid-template-columns: 1fr; gap: 0; }}
}}
@media print {{
  html {{ background: #fff; }}
  .tools {{ display: none; }}
  .sheet {{ width: auto; min-height: 0; margin: 0; padding: 0; box-shadow: none; }}
}}
</style>
</head>
<body>
<div class="tools">{f'<a class="alt" href="{e(site)}">웹사이트</a>' if site else ""}<a class="alt" href="{other["page"].replace("index.html", "./")}">{other["label"]} 이력서</a><a href="{v["pdf"]}" download>{v["label"]} PDF 다운로드</a></div>
<main class="sheet">
<header>
  <div class="id">
    <h1>{e(me[0])}<span class="bar">|</span>{e(me[1])}</h1>
    <p>{e(paper.get("title", cv.get("affiliation", "")))}</p>
    {f'<p>{e(paper["subtitle"])}</p>' if paper.get("subtitle") else ""}
    <p class="contact">{contact_html}</p>
  </div>
  <img src="portrait.jpg" alt="{e(me[0])} 프로필 사진">
</header>
{body}
</main>
</body>
</html>
"""


def chrome():
    for c in CHROME:
        if os.path.isfile(c) or shutil.which(c):
            return c
    return None


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    out = os.path.join(ROOT, "cv")
    if "--out" in sys.argv:
        out = os.path.abspath(sys.argv[sys.argv.index("--out") + 1])
        args = [a for a in args if os.path.abspath(a) != out]
    src = os.path.abspath(args[0] if args else os.path.join(ROOT, "cv.json"))
    cv = json.load(open(src, encoding="utf-8"))
    os.makedirs(out, exist_ok=True)
    shutil.copyfile(os.path.join(os.path.dirname(src), cv.get("photo", "portrait.jpg")), os.path.join(out, "portrait.jpg"))
    exe = None if "--no-pdf" in sys.argv else chrome()
    if not exe and "--no-pdf" not in sys.argv:
        print("Chrome/Edge를 찾지 못해 PDF는 만들지 않았습니다")
    for key, v in VARIANTS.items():
        page = os.path.join(out, v["page"])
        with open(page, "w", encoding="utf-8", newline="\n") as f:
            f.write(build(cv, source_hash(src), key))
        print(f"wrote {page}")
        if not exe:
            continue
        pdf = os.path.join(out, v["pdf"])
        with tempfile.TemporaryDirectory() as prof:
            subprocess.run([exe, "--headless=new", "--disable-gpu", f"--user-data-dir={prof}", "--no-pdf-header-footer",
                            "--virtual-time-budget=15000", "--run-all-compositor-stages-before-draw",
                            f"--print-to-pdf={pdf}", "file:///" + page.replace("\\", "/")],
                           check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120)
        print(f"wrote {pdf} ({os.path.getsize(pdf) // 1024} KB)")
    return 0 if exe or "--no-pdf" in sys.argv else 1


if __name__ == "__main__":
    sys.exit(main())
