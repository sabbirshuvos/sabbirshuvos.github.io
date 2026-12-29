"""Generate a portable HTML demo exclusively from synthetic data and bundled assets."""
import base64
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from sentinel.demo import PEERS, seed
from sentinel.report import report


def bundle():
    db, status = seed()
    data = dict(status=status, peers=PEERS, ts=db.summary()["now"],
                samples=db.rows("SELECT * FROM samples ORDER BY ts DESC LIMIT 120")[::-1],
                events=[db.case(r["id"]) for r in db.rows("SELECT id FROM events ORDER BY ts DESC")])
    static = ROOT / "static"

    def asset(name, kind):
        return "data:" + kind + ";base64," + base64.b64encode((static/name).read_bytes()).decode()

    style = (static / "style.css").read_text(encoding="utf8")
    for name in ("Inter-400Regular.ttf", "Inter-700Bold.ttf", "DMMono_400Regular.ttf", "SpaceGrotesk_700Bold.ttf"):
        style = style.replace(name, asset(name, "font/ttf"))
    html = (static/"index.html").read_text(encoding="utf8")
    html = re.sub(r'<link rel="stylesheet".*?>', '<style>'+style+'</style>', html)
    html = re.sub(r'<script type="module".*?</script>', '', html)
    js = ""
    for name in ("icons", "widgets", "pages"):
        part = (static/(name+".js")).read_text(encoding="utf8")
        js += re.sub(r"^import .*?;$", "", part, flags=re.M).replace("export ", "")+"\n"
    keys = "pages, shell, overview, sourceFor, eventPage, matches, network, model, reports, settings, detail"
    js += "const ui={"+keys+"}, esc=escape;\n"
    js = js.replace('href="/guide" target="_blank" rel="noopener"', 'data-action="help" href="#content"')
    js = js.replace('data-action="live"', 'disabled title="Requires the installed monitor"')
    js = js.replace("'Export PDF','Download'","'Print view','Printer'").replace('Export PDF', 'Print view').replace('Use this PC', 'Back to overview')
    js = js.replace("action('live',", "action('demo',")
    js = js.replace('Generate a private one-page security briefing.', 'Print this sample view or save it as a PDF.')
    js = js.replace('Use Print view for a labelled sample.', 'Use Print view to print the selected screen.')
    js = js.replace('Settings apply to your real device. Exit the demo to edit them.',
                    'This preview uses sample data. Monitoring settings are available in the Windows app.')
    js = js.replace('Includes severity totals and the ten most recent alerts in the selected period. Account names, paths, addresses and analyst notes are omitted.',
                    'The installed monitor also exports a PDF briefing with up to ten alerts and no private notes.')
    app = (static/"app.js").read_text(encoding="utf8")
    app = app[app.index("const main="):].replace("mode:'live'", "mode:'demo'")
    app = app.replace("sessionStorage.", "memory.").replace("standalone:false", "standalone:true")
    app = app[:app.index("async function api(")] + app[app.index("async function refresh"):]
    app = app[:app.index("        case 'pdf'")] + """
        case 'help':
            document.body.classList.remove('navopen');
            drawer.innerHTML='<div class="between"><h2>বাংলা গাইড</h2><button class="icon" aria-label="Close" data-action="close">✕</button></div>'+
                '<div class="bangla stack" lang="bn"><p>এটি অফলাইন ডেমো। এখানে সব তথ্য কাল্পনিক। তোমার ডিভাইস স্ক্যান করা হচ্ছে না।</p>'+
                '<h3>১ · ঘটনা খোঁজো</h3><p>Open incidents থেকে Critical চাপো। একটি ঘটনার ওপর ক্লিক করে প্রমাণ দেখো। বাংলায় বুঝি চাপলে ব্যাখ্যা পাবে।</p>'+
                '<h3>২ · যাচাই করো</h3><p>কোন অ্যাকাউন্টে কতবার লগইন ব্যর্থ হয়েছে দেখো। ব্যবহারকারীর সঙ্গে মিলিয়ে দেখার জন্য Reviewing বেছে নোট লেখো। Save decision চাপো।</p>'+
                '<h3>৩ · পরীক্ষা করো</h3><p>Incidents থেকে Simulate alert চাপলে নতুন নমুনা ঘটনা আসবে। Ctrl + K দিয়ে ঘটনার নাম বা আইডি খুঁজতে পারবে। রিফ্রেশ করলে ডেমো আবার শুরু হবে।</p></div>';
            drawer.showModal();drawer.scrollTop=0;return;
        case 'pdf':window.print();return;
    }
}
""" + app[app.index("async function submit"):]
    js += "const memory={}, fixture="+json.dumps(data, separators=(",", ":")).replace("<","\\u003c")+";\n"
    js += (ROOT/"tools/demo-api.js").read_text(encoding="utf8")+"\n"+app
    html = html.replace("</body>", '<script type="module">\n'+js+'\n</script></body>')
    html = html.replace("/static/mark.svg",asset("mark.svg","image/svg+xml"))
    html = html.replace("</head>", """<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
    <style>@media print{aside,header,.controls,.link,.icon{display:none!important}.body{margin:0}body{print-color-adjust:exact}}</style></head>""")
    for license_name in ("Inter", "Lucide", "SpaceGrotesk", "DMMono"):
        notice=(ROOT/"licenses"/(license_name+".txt")).read_text(encoding="utf8")
        html += "\n<!-- "+notice.replace("--","- -")+" -->"
    (ROOT/"docs/sample-briefing.pdf").write_bytes(report(db, 24, True))
    db.close()
    return html


if __name__ == "__main__":
    output = ROOT/"docs/demo.html"
    output.write_text(bundle(), encoding="utf8")
    print("Created synthetic demo and sample briefing")
