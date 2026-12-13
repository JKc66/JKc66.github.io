#!/usr/bin/env python3
"""Render 1200x630 Open Graph preview cards on the Meadow hero aesthetic."""
import base64
import http.server
import os
import pathlib
import re
import socketserver
import threading
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "assets"

COMMON_CSS = """
@font-face{font-family:S;font-weight:500;src:url(/assets/fonts/newsreader-500.5613e2fc.woff2)}
@font-face{font-family:SI;font-weight:400;src:url(/assets/fonts/newsreader-italic.fa9b9004.woff2)}
@font-face{font-family:D;font-weight:400 600;src:url(/assets/fonts/dmsans.9fea608a.woff2)}
@font-face{font-family:M;font-weight:500;src:url(/assets/fonts/jbmono-500.cb182fee.woff2)}
*{box-sizing:border-box;margin:0}
body{position:relative;width:1200px;height:630px;overflow:hidden;font-family:D;color:#111111;background:#9fd4fc;-webkit-font-smoothing:antialiased}
.sky{position:absolute;inset:0;background:url(/assets/img/sky-day-1344.1862df9b.webp) center bottom/cover no-repeat}
.scrim{position:absolute;inset:0;background:linear-gradient(to bottom,rgba(159,212,252,.14) 0%,rgba(247,246,243,.06) 55%,rgba(247,246,243,.38) 100%)}
.pill{display:inline-flex;align-items:center;gap:10px;padding:7px 18px;border-radius:999px;background:rgba(255,254,251,.9);border:1px solid rgba(17,17,17,.14);font:500 18px/1.2 D;color:#272725;box-shadow:0 4px 16px rgba(17,17,17,.08)}
.pill b{font-weight:600;color:#111}
.dot{width:9px;height:9px;border-radius:50%;background:#2457d6;flex:none}
.bolt{width:18px;height:18px;display:grid;place-items:center;border-radius:50%;background:#facc15;flex:none}
.bolt svg{width:11px;height:11px}
.url{display:inline-flex;align-items:center;gap:8px;padding:8px 18px;border-radius:999px;background:#111111;color:#fffefb;font:500 17px/1 M;letter-spacing:.02em;box-shadow:0 8px 24px rgba(17,17,17,.22)}
.url i{color:#facc15;font-style:normal}
"""

def home_html():
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>{COMMON_CSS}
.wrap{{position:relative;z-index:2;height:100%;display:flex;flex-direction:column;align-items:center;text-align:center;padding:38px 72px 0}}
h1{{margin-top:16px;font:500 96px/.95 S;letter-spacing:-.035em;color:#111}}
.sub{{margin-top:12px;font:400 32px/1.28 S;color:#181a18;max-width:740px}}
.sub em{{font-family:SI;font-style:normal;color:#111}}
.lede{{margin-top:10px;font:400 20px/1.4 D;color:rgba(17,17,17,.88);text-shadow:0 1px 12px rgba(200,234,255,.85)}}
.foot{{position:relative;z-index:2;margin-top:auto;margin-bottom:26px;display:flex;align-items:center;gap:12px}}
.stat{{padding:8px 16px;border-radius:999px;background:rgba(255,254,251,.9);border:1px solid rgba(17,17,17,.14);font:500 16px/1 D;color:#111;box-shadow:0 6px 20px rgba(17,17,17,.1)}}
.stat b{{color:#2457d6;font-weight:600}}
</style></head><body><div class="sky"></div><div class="scrim"></div>
<div class="wrap">
  <div class="pill"><span class="bolt"><svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="#111"/></svg></span><span><b>Software Engineer</b> · Alshhbaa Brassware</span></div>
  <h1>Jawad Khan</h1>
  <p class="sub">Software and AI engineer, from <em>circuits</em> to <em>production systems</em>.</p>
  <p class="lede">I turn engineering problems into AI products people use.</p>
  <div class="foot">
    <span class="url"><i>›</i> jawadk.me</span>
    <span class="stat"><b>7</b> live systems</span>
    <span class="stat"><b>5</b> awards · <b>3</b> first places</span>
  </div>
</div></body></html>"""

def ar_html():
    return f"""<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>{COMMON_CSS}
body{{font-family:D,'Noto Sans Arabic','DejaVu Sans',sans-serif}}
.wrap{{position:relative;z-index:2;height:100%;display:flex;flex-direction:column;align-items:center;text-align:center;padding:38px 72px 0}}
h1{{margin-top:16px;font:600 88px/1.05 D;letter-spacing:-.02em;color:#111}}
.sub{{margin-top:12px;font:500 30px/1.38 D;color:#181a18;max-width:780px}}
.lede{{margin-top:8px;font:400 20px/1.4 D;color:rgba(17,17,17,.88);text-shadow:0 1px 12px rgba(200,234,255,.85)}}
.foot{{position:relative;z-index:2;margin-top:auto;margin-bottom:26px;display:flex;align-items:center;gap:12px}}
.stat{{padding:8px 16px;border-radius:999px;background:rgba(255,254,251,.9);border:1px solid rgba(17,17,17,.14);font:500 16px/1 D;color:#111;box-shadow:0 6px 20px rgba(17,17,17,.1)}}
.stat b{{color:#2457d6;font-weight:600}}
</style></head><body><div class="sky"></div><div class="scrim"></div>
<div class="wrap">
  <div class="pill"><span class="bolt"><svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="#111"/></svg></span><span><b>مهندس برمجيات</b> · نحاسيات الشهباء</span></div>
  <h1>جواد خان</h1>
  <p class="sub">مهندس برمجيات وذكاء اصطناعي، من الدوائر إلى أنظمة الإنتاج.</p>
  <p class="lede">أحوّل المشكلات الهندسية إلى منتجات ذكاء اصطناعي يستخدمها الناس.</p>
  <div class="foot">
    <span class="url" dir="ltr"><i>›</i> jawadk.me/ar</span>
    <span class="stat"><b>7</b> أنظمة حية</span>
    <span class="stat"><b>5</b> جوائز · <b>3</b> بالمركز الأول</span>
  </div>
</div></body></html>"""

def cv_html(cv_b64):
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>{COMMON_CSS}
.scrim{{background:linear-gradient(105deg,rgba(247,246,243,.68) 0%,rgba(247,246,243,.42) 56%,rgba(247,246,243,.15) 100%)}}
.wrap{{position:relative;z-index:2;height:100%;display:grid;grid-template-columns:1.15fr .85fr;align-items:center;gap:36px;padding:44px 64px}}
.left{{display:flex;flex-direction:column;align-items:flex-start}}
h1{{margin-top:20px;font:500 74px/.98 S;letter-spacing:-.035em;color:#111}}
.role{{margin-top:10px;font:500 28px/1.25 S;color:#2457d6}}
.sum{{margin-top:16px;font:400 20px/1.5 D;color:#272725;max-width:520px}}
.chips{{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px}}
.chip{{padding:7px 14px;border-radius:999px;background:rgba(255,254,251,.92);border:1px solid rgba(17,17,17,.14);font:500 15px/1 D;color:#111}}
.chip b{{color:#2457d6}}
.foot{{margin-top:24px;display:flex;align-items:center;gap:12px}}
.right{{display:flex;justify-content:center;align-items:center;height:100%}}
.paper{{width:380px;background:#fff;border-radius:12px;overflow:hidden;border:1px solid rgba(17,17,17,.14);box-shadow:0 24px 60px rgba(17,17,17,.28),0 4px 14px rgba(17,17,17,.12);transform:rotate(2deg) translateY(10px)}}
.paper img{{display:block;width:100%;height:auto}}
</style></head><body><div class="sky"></div><div class="scrim"></div>
<div class="wrap">
  <div class="left">
    <div class="pill"><span class="dot"></span><span><b>Curriculum Vitae</b> · Saudi Arabia</span></div>
    <h1>Jawad Khan</h1>
    <div class="role">Software and AI Engineer</div>
    <p class="sum">Electrical engineer building AI and production systems end to end. Sole engineer at Alshhbaa Brassware.</p>
    <div class="chips">
      <span class="chip"><b>7</b> live systems</span>
      <span class="chip"><b>5</b> awards (3× 1st)</span>
      <span class="chip"><b>150+</b> taught at KAUST</span>
    </div>
    <div class="foot"><span class="url"><i>›</i> jawadk.me/cv</span></div>
  </div>
  <div class="right"><div class="paper"><img src="data:image/png;base64,{cv_b64}"></div></div>
</div></body></html>"""

def project_html(badge, title, sub, role, stats, img_src, url_path, img_bg="#141414", shot_css="", img_css=""):
    chips = "".join(f'<span class="chip">{s}</span>' for s in stats)
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>{COMMON_CSS}
.scrim{{background:linear-gradient(105deg,rgba(247,246,243,.72) 0%,rgba(247,246,243,.48) 54%,rgba(247,246,243,.18) 100%)}}
.wrap{{position:relative;z-index:2;height:100%;display:grid;grid-template-columns:1.05fr .95fr;align-items:center;gap:40px;padding:44px 64px}}
.left{{display:flex;flex-direction:column;align-items:flex-start}}
h1{{margin-top:18px;font:500 68px/.98 S;letter-spacing:-.035em;color:#111}}
.sub{{margin-top:14px;font:400 22px/1.45 D;color:#272725;max-width:480px}}
.role{{margin-top:14px;font:500 17px/1.45 D;color:#111}}
.role b{{color:#2457d6;font-weight:600}}
.chips{{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}}
.chip{{padding:7px 14px;border-radius:999px;background:rgba(255,254,251,.92);border:1px solid rgba(17,17,17,.14);font:500 15px/1 D;color:#111}}
.foot{{margin-top:22px}}
.right{{display:flex;justify-content:center;align-items:center}}
.shot{{width:100%;aspect-ratio:16/10;border-radius:18px;overflow:hidden;background:{img_bg};border:1px solid rgba(17,17,17,.14);box-shadow:0 24px 60px rgba(17,17,17,.26);display:flex;align-items:center;justify-content:center;{shot_css}}}
.shot img{{width:100%;height:100%;object-fit:cover;object-position:center;display:block;{img_css}}}
</style></head><body><div class="sky"></div><div class="scrim"></div>
<div class="wrap">
  <div class="left">
    <div class="pill"><span class="dot"></span><span>{badge}</span></div>
    <h1>{title}</h1>
    <p class="sub">{sub}</p>
    <p class="role">{role}</p>
    <div class="chips">{chips}</div>
    <div class="foot"><span class="url"><i>›</i> {url_path}</span></div>
  </div>
  <div class="right"><div class="shot"><img src="{img_src}"></div></div>
</div></body></html>"""

def main():
    cv_b64 = base64.b64encode(open("/tmp/cv_page_latest-1.png", "rb").read()).decode("ascii")
    def widest(prefix):
        hits = []
        for p in (ROOT / "assets" / "img").glob(f"{prefix}-*.webp"):
            m = re.search(rf"^{re.escape(prefix)}-(\d+)\.", p.name)
            if m: hits.append((int(m.group(1)), p.name))
        hits.sort()
        return "/assets/img/" + hits[-1][1]

    pages = {
        "og.jpg": home_html(),
        "og-ar.jpg": ar_html(),
        "og-cv.jpg": cv_html(cv_b64),
        "og-alshhbaa.jpg": project_html(
            "<b>Case Study</b> · Alshhbaa Brassware",
            "Alshhbaa Brassware",
            "Website, online store, 2-branch inventory, ERP quotes, and REST + MCP APIs for a 20+ year brassware business.",
            "<b>My role:</b> Sole software engineer · 7 live systems",
            ["932 SKUs", "142 quotes", "99.96% uptime"],
            widest("alshhbaa-shop"),
            "jawadk.me/work/alshhbaa",
            "#0c0c0d", "", "object-position:top center;"
        ),
        "og-misbar.jpg": project_html(
            "<b>1st Place</b> · Industrial Hackathon 2025",
            "Misbar",
            "Solar panel defect detection across electroluminescence and 12-class thermal images with a bilingual dashboard.",
            "<b>My role:</b> Owned the AI side · team of 4",
            ["60 finalists / 960+ teams", "Saudi Shopper · Sabq"],
            widest("misbar-ig"),
            "jawadk.me/work/misbar",
            "#0b1a33", "width:450px;aspect-ratio:1/1;", "object-fit:cover;object-position:center;"
        ),
        "og-circuitvision.jpg": project_html(
            "<b>1st Place</b> · Senior Design Project",
            "CircuitVision",
            "Turns a circuit photo, even hand-drawn, into components, wires, values, and a netlist ready for SPICE simulation.",
            "<b>My role:</b> Web interface, UX & pipeline (Mahmoud Sameh led models)",
            ["YOLOv11 0.93 mAP50", "SAM 2 98.7%", "Gemini"],
            widest("cv-card"),
            "jawadk.me/work/circuitvision",
            "#141414", "aspect-ratio:1167/677;", "object-fit:contain;"
        ),
        "og-nadhir.jpg": project_html(
            "<b>Winner</b> · Enjaz Hackathon by SDAIA",
            "Nadhir",
            "Arabic court case classifier for the Ministry of Justice Najiz platform, built with Gemini.",
            "<b>My role:</b> Team lead & LLM pipeline (with Mahmoud Sameh)",
            ["1 of 10 winners", "90 finalists / 800+ teams"],
            widest("nadhir-card"),
            "jawadk.me/work/nadhir",
            "#eef1f5", "aspect-ratio:auto;padding:18px;", "height:auto;border-radius:10px;box-shadow:0 4px 16px rgba(17,17,17,.12);"
        ),
    }

    os.chdir(ROOT)
    class Handler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args): pass
    httpd = socketserver.TCPServer(("127.0.0.1", 0), Handler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path="/snap/chromium/current/usr/lib/chromium-browser/chrome", headless=True)
        ctx = browser.new_context(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
        pg = ctx.new_page()
        for fname, html in pages.items():
            tmp_html = ROOT / "_tmp_og.html"
            tmp_png = ROOT / "_tmp_og.png"
            tmp_html.write_text(html, encoding="utf-8")
            pg.goto(f"http://127.0.0.1:{port}/_tmp_og.html?p={fname}", wait_until="networkidle")
            pg.evaluate("() => document.fonts.ready")
            pg.wait_for_timeout(150)
            pg.screenshot(path=str(tmp_png))
            with Image.open(tmp_png) as im:
                im.convert("RGB").save(OUT / fname, "JPEG", quality=92, subsampling=0, optimize=True)
            tmp_html.unlink()
            tmp_png.unlink()
            print(f"{fname}: {os.path.getsize(OUT / fname)//1024} KiB")
        browser.close()
    httpd.shutdown()

if __name__ == "__main__":
    main()
