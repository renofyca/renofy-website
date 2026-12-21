#!/usr/bin/env python3
"""Generate clean-path section pages (no # in URLs):
  /services/<slug>.html (served as /services/<slug>, no trailing slash)   from services.html   (canonical: itself, in sitemap)
  /rta-kitchens/<slug>.html from rta-kitchens.html (canonical: /rta-kitchens)
  /house-tour.html        from index.html      (canonical: /)
Each copy serves the full parent page and auto-scrolls to its section;
the URL stays clean. Old #anchor links keep working on the parent pages.
Re-run after editing services.html / rta-kitchens.html / index.html."""
import html as htmlmod
import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))

SERVICE_SLUGS = {  # section id suffix -> URL slug
    "flooring": "flooring", "kitchen": "kitchen", "walls": "walls",
    "painting": "painting", "bathroom": "bathroom", "stone": "stone",
    "basement": "basement", "fullhome": "full-home", "addition": "addition",
    "below-grade": "below-grade", "exterior": "exterior",
    "remote-design": "remote-design",
}
RTA_SECTIONS = ["collection", "door-colours", "gola", "faq"]

SCROLL_JS = """
<script>
/* Clean-path section page: land on this section, keep the clean URL */
(function(){
  if(location.hash) return;
  if('scrollRestoration' in history) history.scrollRestoration='manual';
  var el=document.getElementById('%s');
  if(!el) return;
  function jump(){
    var h=document.documentElement, prev=h.style.scrollBehavior;
    h.style.scrollBehavior='auto';
    el.scrollIntoView({block:'start'});
    h.style.scrollBehavior=prev;
  }
  jump();
  window.addEventListener('load',function(){ jump(); setTimeout(jump,350); });
})();
</script>
</body>"""


def absolutize(out):
    return out.replace('"assets/', '"/assets/').replace("'assets/", "'/assets/")


def clean_service_links(out):
    for suffix, slug in SERVICE_SLUGS.items():
        out = out.replace("/services#service-%s" % suffix, "/services/%s" % slug)
        out = out.replace("https://renofy.ca/services#service-%s" % suffix,
                          "https://renofy.ca/services/%s" % slug)
    return out


def write(dest, out):
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, "w", encoding="utf-8") as f:
        f.write(out)
    print("built", os.path.relpath(dest, ROOT))


# ---------- services ----------
src = open(os.path.join(ROOT, "services.html"), encoding="utf-8").read()
OLD_DESC = ("Kitchen &amp; bathroom remodeling, basement finishing, home additions, "
            "below grade entrances, exterior finishes, flooring, painting &amp; stonework. "
            "Fixed quotes, 1-year warranty across Toronto &amp; the GTA.")
for suffix, slug in SERVICE_SLUGS.items():
    m = re.search(r'id="service-%s".*?<h2[^>]*>(.*?)</h2>\s*<p>(.*?)</p>'
                  % re.escape(suffix), src, re.S)
    title = htmlmod.unescape(re.sub(r"<[^>]+>", "", m.group(1))).strip()
    desc = htmlmod.unescape(re.sub(r"<[^>]+>", "", m.group(2))).strip()
    if len(desc) > 158:
        desc = desc[:155].rsplit(" ", 1)[0] + "…"
    img_m = re.search(r'id="service-%s".*?<img src="assets/([^"]+)"'
                      % re.escape(suffix), src, re.S)
    img = img_m.group(1) if img_m else "hero.jpg"
    page_title = "%s | Renofy" % title
    url = "https://renofy.ca/services/%s" % slug

    out = absolutize(src)
    out = out.replace('<link rel="canonical" href="https://renofy.ca/services">',
                      '<link rel="canonical" href="%s">' % url)
    out = out.replace('<meta property="og:url" content="https://renofy.ca/services">',
                      '<meta property="og:url" content="%s">' % url)
    out = out.replace("<title>Renovation Services Toronto &amp; GTA | Renofy</title>",
                      "<title>%s</title>" % htmlmod.escape(page_title))
    out = out.replace(OLD_DESC, htmlmod.escape(desc, quote=True))
    out = out.replace('content="Renovation Services Toronto &amp; GTA | Renofy"',
                      'content="%s"' % htmlmod.escape(page_title, quote=True))
    out = out.replace('content="https://renofy.ca/assets/hero.jpg"',
                      'content="https://renofy.ca/assets/%s"' % img)
    out = clean_service_links(out)
    out = out.replace('"@id": "https://renofy.ca/services#webpage"',
                      '"@id": "%s#webpage"' % url)
    out = out.replace('"@id": "https://renofy.ca/services#faq"',
                      '"@id": "%s#faq"' % url)
    out = out.replace(
        '''      "name": "Services",
      "item": "https://renofy.ca/services"
    }
  ]''',
        '''      "name": "Services",
      "item": "https://renofy.ca/services"
    },
    {
      "@type": "ListItem",
      "position": 3,
      "name": "%s",
      "item": "%s"
    }
  ]''' % (htmlmod.escape(title), url))
    out = out.replace("</body>", SCROLL_JS % ("service-%s" % suffix), 1)
    write(os.path.join(ROOT, "services", slug + ".html"), out)

# ---------- RTA sections (canonical stays on parent: same content) ----------
src = open(os.path.join(ROOT, "rta-kitchens.html"), encoding="utf-8").read()
for section in RTA_SECTIONS:
    out = clean_service_links(absolutize(src))
    out = out.replace("</body>", SCROLL_JS % section, 1)
    write(os.path.join(ROOT, "rta-kitchens", section + ".html"), out)

# ---------- homepage walkthrough (canonical stays /) ----------
src = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
out = clean_service_links(absolutize(src))
out = out.replace('href="#house-tour"', 'href="/house-tour"')
out = out.replace("</body>", SCROLL_JS % "house-tour", 1)
write(os.path.join(ROOT, "house-tour.html"), out)
