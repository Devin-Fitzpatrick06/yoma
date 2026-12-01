# Builds brief.html (print-ready, A4) from brief.md. Run inside this folder: python3 make-brief.py
# Handles only what brief.md uses: headings, paragraphs, - and 1. lists (with wrapped lines), tables, **bold**, *italic*, `code`.
import html, re, pathlib

here = pathlib.Path(__file__).parent
md = (here / "brief.md").read_text().splitlines()


def inline(t):
    t = html.escape(t, quote=False)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    t = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", t)
    t = t.replace("[assumption", '<span class="as">[assumption').replace("]</strong>", "]</strong>")
    t = re.sub(r'<span class="as">(\[assumption[^\]]*\])', r'<span class="as">\1</span>', t)
    return t


out, i = [], 0
while i < len(md):
    line = md[i]
    if not line.strip():
        i += 1; continue
    if line.startswith("#"):
        level = len(line) - len(line.lstrip("#"))
        out.append(f"<h{level}>{inline(line[level:].strip())}</h{level}>"); i += 1; continue
    if line.startswith("|"):
        rows = []
        while i < len(md) and md[i].startswith("|"):
            cells = [c.strip() for c in md[i].strip().strip("|").split("|")]
            if not all(re.fullmatch(r":?-+:?", c) for c in cells):
                rows.append(cells)
            i += 1
        head = "".join(f"<th>{inline(c)}</th>" for c in rows[0])
        body = "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in rows[1:])
        out.append(f"<table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>"); continue
    m = re.match(r"(\d+\.|-) ", line)
    if m:
        tag = "ol" if m.group(1)[0].isdigit() else "ul"
        items = []
        while i < len(md) and md[i].strip():
            if re.match(r"(\d+\.|-) ", md[i]):
                items.append(re.sub(r"^(\d+\.|-) ", "", md[i]))
            else:
                items[-1] += " " + md[i].strip()
            i += 1
        out.append(f"<{tag}>" + "".join(f"<li>{inline(x)}</li>" for x in items) + f"</{tag}>"); continue
    para = []
    while i < len(md) and md[i].strip() and not md[i].startswith(("#", "|", "- ")) and not re.match(r"\d+\. ", md[i]):
        para.append(md[i].strip()); i += 1
    out.append(f"<p>{inline(' '.join(para))}</p>")

page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Co-author design brief</title>
<link rel="stylesheet" href="tokens.css">
<style>
  @page {{ size: A4; margin: 12mm 13mm; }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; background: var(--yoma-gray-light); color: var(--yoma-black); font-family: var(--yoma-font-body); font-size: 9pt; line-height: 1.33; }}
  .sheet {{ max-width: 184mm; margin: 16px auto; background: var(--yoma-white); padding: 10mm 12mm; box-shadow: var(--mock-shadow); }}
  .bar {{ display: flex; justify-content: space-between; gap: 12px; font-size: 8pt; background: var(--yoma-orange-light); border-left: 4px solid var(--yoma-orange); padding: 4px 8px; margin-bottom: 8px; }}
  .bar a {{ color: var(--yoma-purple); font-weight: 700; }}
  h1, h2 {{ font-family: var(--yoma-font-heading); color: var(--yoma-purple); margin: 0; }}
  h1 {{ font-size: 16pt; margin-bottom: 2px; }}
  h2 {{ font-size: 10.5pt; margin: 8px 0 3px; padding-bottom: 1px; border-bottom: 1px solid var(--yoma-purple-tint); break-after: avoid; }}
  p {{ margin: 0 0 4px; }}
  ul, ol {{ margin: 0 0 4px; padding-left: 16px; }}
  li {{ margin: 0 0 1px; }}
  table {{ width: 100%; border-collapse: collapse; margin: 2px 0 5px; font-size: 8.4pt; break-inside: avoid; }}
  th, td {{ text-align: left; vertical-align: top; padding: 2px 5px; border-bottom: 1px solid var(--yoma-gray); }}
  th {{ background: var(--yoma-purple-tint); color: var(--yoma-purple); }}
  code {{ font-size: 8pt; background: var(--yoma-gray-light); padding: 0 2px; border-radius: 2px; }}
  .as {{ background: var(--yoma-yellow-tint); font-weight: 700; padding: 0 2px; border-radius: 2px; white-space: nowrap; }}
  @media print {{
    body {{ background: var(--yoma-white); }}
    .sheet {{ margin: 0; padding: 0; max-width: none; box-shadow: none; }}
    .bar a {{ display: none; }}
    * {{ -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
  }}
</style>
</head>
<body>
<main class="sheet">
<div class="bar"><span><strong>Concept brief with a mock-up &mdash; not a working build &middot; all names and data are fictional</strong></span><span><a href="index.html">Mock-up screens</a></span></div>
{chr(10).join(out)}
</main>
</body>
</html>
"""
(here / "brief.html").write_text(page)
print("brief.html written")
