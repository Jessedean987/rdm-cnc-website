#!/usr/bin/env python3
"""Builds the R&D Machine LLC website (www.rdm-cnc.com).

Every page is plain HTML generated from the text in PAGES below. Edit the text here and
commit; a GitHub job runs this script and saves the updated pages. Page addresses match
the old site so existing Google links keep working.
"""
import html, pathlib, hashlib

ROOT = pathlib.Path(__file__).parent
OUT = ROOT  # pages are written next to this script (repository root)
SITE = "https://www.rdm-cnc.com"
BRAND = "R&D Machine LLC"
EMAIL = "jesse@rdm-cnc.com"   # shown on the site and where form messages are sent
PHONE = ""                          # leave empty to hide the phone number
# Version tags: change whenever the file changes, so browsers always load the newest copy
SV = hashlib.md5((ROOT / "style.css").read_bytes()).hexdigest()[:8]

NAV = [
    ("Home", "/", []),
    ("About Us", "/about-us", [("CNC Machining Southern California", "/cnc-machining-southern-california")]),
    ("Services", "/services", [("CNC Machinery", "/cnc-machinery"), ("5-Axis Machining", "/5-axis-machining"),
                               ("Industries Served", "/industries-served"), ("UMC-400", "/umc-400"),
                               ("Surface Finishing", "/surface-finishing")]),
    ("Equipment", "/technology", [("Materials We Machine", "/materials-we-machine"),
                                   ("DFM & Programming", "/dfm")]),
    ("Gallery", "/gallery", []),
    ("FAQs", "/faqs", []),
    ("Contact", "/contact", [("Instant Quote", "/instant-quote"), ("Request Quote", "/request-quote")]),
    ("Resources", "/resources", []),
]

e = html.escape


def nav_html(current):
    items = []
    for label, href, kids in NAV:
        active = " class=\"active\"" if href == current or any(k[1] == current for k in kids) else ""
        sub = ""
        if kids:
            sub = "<ul>" + "".join(f'<li><a href="{h}">{e(l)}</a></li>' for l, h in kids) + "</ul>"
        items.append(f'<li{active}><a href="{href}">{e(label)}</a>{sub}</li>')
    return "<ul class=\"menu\">" + "".join(items) + "</ul>"


def page(path, title, desc, body, current=None):
    canonical = SITE + (path if path != "/" else "/")
    contact_bits = f'<a href="mailto:{EMAIL}">{EMAIL}</a>'
    if PHONE:
        contact_bits = f'<a href="tel:{PHONE}">{PHONE}</a> · ' + contact_bits
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{e(BRAND)}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{canonical}">
<meta property="og:image" content="{SITE}/images/og-share.jpg">
<link rel="icon" href="/images/logo.png">
<link rel="stylesheet" href="/style.css?v={SV}">
</head>
<body>
<header class="site-header">
  <div class="wrap bar">
    <a class="brand" href="/"><img src="/images/logo.png" alt="{e(BRAND)} logo" width="56" height="56"><span>{e(BRAND)}</span></a>
    <button class="menu-toggle" aria-label="Menu" aria-expanded="false" onclick="this.setAttribute('aria-expanded', document.body.classList.toggle('nav-open'))">☰</button>
    <nav>{nav_html(current or path)}</nav>
  </div>
</header>
<main>
{body}
</main>
<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <h3>Contact Us</h3>
      <p>Based in Murrieta, CA</p>
      <p>{contact_bits}</p>
      <p>ITAR Registered · CMMC Level 1 · CAGE 16JU3</p>
    </div>
    <div>
      <h3>{e(BRAND)} — 5-Axis CNC &amp; 3D Printing, Murrieta, CA</h3>
      <p class="btns"><a class="btn" href="/instant-quote">Get an Instant Quote</a> <a class="btn ghost" href="/request-quote">Request a Quote</a></p>
    </div>
  </div>
  <div class="wrap legal">© 2026 {e(BRAND)} | All Rights Reserved</div>
</footer>
</body>
</html>
"""


def P(*paras):
    return "".join(f"<p>{e(p)}</p>" for p in paras)


def UL(*items):
    return "<ul class=\"list\">" + "".join(f"<li>{e(i)}</li>" for i in items) + "</ul>"


def section(inner, cls=""):
    return f'<section class="{cls}"><div class="wrap">{inner}</div></section>'


def hero(h1, sub="", img="hero-rocket.jpg", cta=True):
    btn = '<p class="btns"><a class="btn" href="/instant-quote">Get an Instant Quote</a> <a class="btn ghost" href="/request-quote">Request a Quote</a></p>' if cta else ""
    s = f"<p class=\"lead\">{e(sub)}</p>" if sub else ""
    return (f'<section class="hero" style="background-image:linear-gradient(rgba(0,0,0,.65),rgba(0,0,0,.75)),url(/images/{img})">'
            f'<div class="wrap"><h1>{e(h1)}</h1>{s}{btn}</div></section>')


def split(text_html, img, alt, reverse=False):
    cls = "split reverse" if reverse else "split"
    return f'<div class="{cls}"><div>{text_html}</div><img src="/images/{img}" alt="{e(alt)}" loading="lazy"></div>'


QV = hashlib.md5((pathlib.Path(__file__).parent / "quote.js").read_bytes()).hexdigest()[:8]   # changes whenever quote.js changes, so browsers load the new version
PAGES = {}; FORM_ACTION = "https://formspree.io/f/mrpkprqz"; PAGES["/instant-quote"] = ("instant-quote.html", "Instant CNC Machining & 3D Printing Quote | Upload a STEP or STL File – R&D Machine LLC", "Get an instant price on CNC machined or 3D printed parts from R&D Machine LLC. Drop in a STEP or STL file and see a price in seconds. Your file never leaves your computer.", hero("Instant CNC & 3D Printing Quote", "Drop in a STEP or STL file and see a price in seconds", img="housing-2024a.jpg", cta=False) + section(f'<div id="quote-app" data-action="{FORM_ACTION}" data-email="{EMAIL}"></div><script src="/quote.js?v={QV}" defer></script>'))

# ---------------- Home ----------------
cards = [
    ("5-Axis CNC Milling", "Full 5-axis and 3+2 work on a Haas UMC-400 and a Brother U500Xd2. More sides in one setup means less re-fixturing and less stack-up."),
    ("Prototypes", "One-offs and short runs cut straight from your model, so you can get parts on the bench and test fit and function fast."),
    ("Production Runs", "Repeat jobs on proven programs and fixtures, so part 100 matches part 1."),
    ("Part Marking", "Part numbers, serials and logos marked with our 60W fiber laser."),
    ("3D Printing", "Resin on a Formlabs Form 4L and FDM on a Bambu Lab H2D, for prototypes, fixtures and parts that don't need to be metal."),
    ("Programming & DFM", "We program in Mastercam. Send the model and we'll tell you what's driving cost before we cut a chip."),
    ("Inspection", "Parts get checked against your print before they ship, with critical features verified on our Helmel Phoenix CMM. If it's out, it doesn't go out."),
]
home = ('<section class="quote-hero"><div class="wrap">'
        '<p class="promise"><span class="ck">✓</span><span>Parts made in-house by professionals. <strong>No brokers.</strong></span></p>'
        '<h1>Quote CNC &amp; 3D Printed Parts in Seconds</h1>'
        '<p class="lead">Upload your STEP or STL file, get an instant price, and request your parts.</p>'
        f'<div id="quote-app" data-action="{FORM_ACTION}" data-email="{EMAIL}"></div><script src="/quote.js?v={QV}" defer></script>'
        '</div></section>')
home += section(
    '<p class="eyebrow">Recent Work</p><h2>Machined Parts, Prototype to Production</h2>'
    '<div class="photo-row">'
    '<figure><img src="/images/housing-2024b.jpg" alt="5-axis machined aluminum housing" loading="lazy"><figcaption>5-Axis Housing</figcaption></figure>'
    '<figure><img src="/images/parts-batch-2022b.jpg" alt="Batch of machined aluminum parts" loading="lazy"><figcaption>Production Run</figcaption></figure>'
    '<figure><img src="/images/linear-stages-2018.jpg" alt="Machined linear stage assemblies" loading="lazy"><figcaption>Linear Stage Parts</figcaption></figure>'
    '</div>')
home += section(
    "<h2>What We Do</h2><div class=\"cards\">"
    + "".join(f"<div class=\"card\"><h3>{e(t)}</h3><p>{e(d)}</p></div>" for t, d in cards)
    + "</div><p><a class=\"btn\" href=\"/request-quote\">Request a Quote</a></p>", "alt")
home += section(
    "<h2>In Our Shop</h2>"
    + P("Every part is made on our own machines, right here in Murrieta. Nothing gets farmed out to another shop.")
    + UL("Haas UMC-400 5-axis machining center", "Brother U500Xd2-5AX 5-axis machining center",
         "Helmel Phoenix CMM for inspection", "Formlabs Form 4L resin printer", "Bambu Lab H2D FDM printer", "60W fiber laser for part marking")
    + '<p><a class="btn ghost" href="/technology">See Our Equipment</a></p>')
testimonials = [
    ("I have been consistently impressed with the quality of work produced by R&D Machine, LLC. Their custom metal projects are a testament to the precision and expertise of their team. The use of CNC Machines allows them to create intricate and flawless pieces that have exceeded our expectations every time. I would highly recommend R&D Machine LLC Machining to any company in need of top-notch, custom metalwork.", "Brian B."),
    ("Their prices are much lower than the competitors, and I found that the owner was very reasonable and down to earth. Haven't used anyone else since I stumbled upon R&D Machine LLC. Keep up the amazing work", "Paulie T. - Dallas, TX"),
    ("My company was behind schedule and we tried R&D Machine LLC Machine to make some parts for us. They totally saved our Ass and we just wanted to leave them some kind words. Thanks to your team.", "Sammy Q. - Baton Rouge, LA"),
]
home += section(
    split("<h2>What Customers Say</h2>" + "".join(f"<blockquote>{e(q)}<cite>— {e(w)}</cite></blockquote>" for q, w in testimonials),
          "lever-2020.jpg", "Machined aluminum lever with engraved logo"), "alt")
home += section(
    "<h2>Material and Assembly</h2>"
    + P("We buy the stock, machine the parts, and can assemble them before they ship, so you get finished components instead of a box of loose parts. Not sure what material to use? Tell us what the part has to do and we'll help you pick.")
    + '<p><a class="btn" href="/request-quote">Request a Quote</a></p>')
PAGES["/"] = ("index.html",
              "R&D Machine LLC | 5-Axis CNC Machining & 3D Printing in Murrieta, CA",
              "In-house 5-axis CNC machining and 3D printing in Murrieta, Southern California. Instant quotes on STEP and STL files. ITAR registered. No brokers.",
              home)

# ---------------- About ----------------
about = hero("About the Shop", cta=False, img="shop-2024-02-18.jpg")
about += section(split(P(
    "I started R&D Machine LLC to run the kind of shop I'd want to send work to: good machines, straight answers, and parts that match the print.",
    "We run two 5-axis mills, a Haas UMC-400 and a Brother U500Xd2, plus a Formlabs Form 4L and a Bambu Lab H2D for printed parts. Most of our work is prototypes and low-volume production for engineers who need parts right and need them soon.",
    "You deal with me directly, from quote to shipping. If something on your print is going to cost you, I'll tell you before we cut it, not after.",
    "One recent job: a startup needed a modular aerospace part prototyped on a tight budget and a tighter schedule. We had working parts to them in under a week.",
    "Got a job you need made? Send it over.")
    + '<p><a class="btn" href="/contact">Contact Us</a></p>', "housing-2024a.jpg", "5-axis machined aluminum part"))
PAGES["/about-us"] = ("about-us.html",
                      "About R&D Machine LLC | Owner-Run 5-Axis CNC Shop in Murrieta, CA",
                      "R&D Machine LLC is an owner-run 5-axis CNC machining and 3D printing shop in Murrieta, CA, running a Haas UMC-400 and Brother U500Xd2. ITAR registered.",
                      about)

# ---------------- SoCal ----------------
FAQ = lambda qa: "".join(f"<details><summary>{e(q)}</summary><p>{e(a)}</p></details>" for q, a in qa)
socal = hero("CNC Machining & Custom Part Prototyping in Southern California",
             "In-house 5-axis machining and 3D printing in Murrieta, CA. Local pickup, fast turnaround.")
socal += section(split(
    "<h2>Your Local Machine Shop in Murrieta</h2>"
    + P("R&D Machine LLC is a 5-axis CNC machine shop in Murrieta, CA, a few minutes from Temecula, Menifee and Lake Elsinore and an easy drive from Riverside, Corona and North County San Diego. We machine prototypes and production parts for engineers, startups and manufacturers across Southern California, and we ship anywhere in the US by UPS or FedEx.",
        "Every part is made here on our own machines. No brokers, no outsourcing on machining or printing. You talk to the person programming and running your job.")
    + "<h3>Why Local Helps:</h3>"
    + UL("Local pickup and drop-off, sometimes same day", "Go over the print face to face before we cut",
         "Rush jobs when the schedule allows", "One person to call, start to finish"),
    "parts-batch-2022a.jpg", "Batch of machined aluminum parts made in Murrieta, CA"))
socal += section(
    "<h2>Custom Part Prototyping</h2>"
    + P("Get first parts in hand fast so you can check fit and function before you commit to tooling or a production run. We can prototype the same part two ways, then make the production version in the same shop:")
    + '<div class="cards">'
    + "".join(f'<div class="card"><h3>{e(t)}</h3><p>{e(d)}</p></div>' for t, d in [
        ("Machined Prototypes", "Real material, real tolerances. Aluminum, steel, stainless, titanium, brass and plastics cut on our Haas UMC-400 and Brother U500Xd2 5-axis mills."),
        ("3D Printed Prototypes", "Resin parts on a Formlabs Form 4L for fine detail, and FDM parts on a Bambu Lab H2D, including carbon and glass-filled nylons, for fixtures and quick fit checks."),
        ("Prototype to Production", "Once the design is proven, we run the same part on the same machines with proven programs and fixtures, so part 100 matches part 1.")])
    + "</div>"
    + P("A Temecula manufacturer needed aluminum fixtures fast. We turned them in 4 days, more than a week ahead of their usual lead time."), "alt")
socal += section(split(
    "<h2>Custom Machined Parts</h2>"
    + P("If you're searching for custom part fabrication in Southern California, here's what we do and don't do: we machine parts from solid metal and plastic on 5-axis CNC mills, laser mark them, and handle finishing like anodize and powder coat through local finishers. We don't do welding or sheet metal work.")
    + UL("Prototypes and short runs", "Production runs on proven programs",
         "Parts checked on our Helmel Phoenix CMM", "ITAR registered and CMMC Level 1")
    + '<p><a class="btn ghost" href="/technology">See Our Equipment</a></p>',
    "shop-umc400-brother.webp", "Haas UMC-400 and Brother U500Xd2 5-axis mills in our Murrieta shop", reverse=True))
socal += section(
    "<h2>Common Questions</h2>"
    + FAQ([
        ("Where are you located?", "Murrieta, CA, in southwest Riverside County. We serve Temecula, Menifee, Lake Elsinore, Riverside, Corona, North County San Diego and the rest of Southern California, and ship nationwide."),
        ("Can I pick up my parts?", "Yes. Local customers can arrange pickup or drop-off in Murrieta. Just let us know when you order."),
        ("How fast can I get a prototype?", "It depends on the part, material and quantity. Upload a STEP or STL file to the instant quote for a price in seconds, or send a quote request and we'll give you a firm price and ship date."),
        ("Do you handle ITAR work?", "Yes. We're ITAR registered and CMMC Level 1. Contact us first for export-controlled data and we'll set up a secure transfer.")])
    + '<p class="btns"><a class="btn" href="/instant-quote">Get an Instant Quote</a> <a class="btn ghost" href="/request-quote">Request a Quote</a></p>', "alt")
PAGES["/cnc-machining-southern-california"] = ("cnc-machining-southern-california.html",
    "CNC Machining & Custom Part Prototyping in Southern California | Murrieta Machine Shop – R&D Machine LLC",
    "Custom part prototyping and 5-axis CNC machining in Murrieta, CA, serving Temecula, Riverside and Southern California. Machined and 3D printed prototypes, local pickup, ITAR registered.",
    socal)

# ---------------- Services ----------------
svc = [
    ("Machined Parts", "rdmachine.jpg", "Milled parts in aluminum, steel, stainless, titanium, brass and plastics, machined to your print. Everything from simple brackets to multi-sided 5-axis parts."),
    ("Part Marking & Engraving", "lg2.jpg", "Part numbers, serial numbers and logos marked with a 60W fiber laser. Clean, permanent marks on metal and plastic parts."),
    ("Prototypes", "sc.jpg", "Get first articles in hand fast so you can check fit and function before you commit to a production run. We'll flag anything that'll cost you once you go to volume."),
    ("Part Replication", "dd2.jpg", "Discontinued or worn-out part with no drawing? Send it in. We'll measure it, model it and machine a replacement."),
]
services = hero("Services", "20+ years of combined machining experience, and we take due dates seriously.")
services += section('<div class="cards photo-cards">' + "".join(
    f'<div class="card"><img src="/images/{i}" alt="{e(t)}" loading="lazy"><h3>{e(t)}</h3><p>{e(d)}</p></div>' for t, i, d in svc) + "</div>")
PAGES["/services"] = ("services.html",
    "CNC Machining Services | Machined Parts, Prototypes & Laser Marking – R&D Machine LLC",
    "5-axis CNC machined parts, prototypes, part replication and laser part marking from an in-house machine shop in Murrieta, Southern California.",
    services)

# ---------------- CNC Machinery ----------------
cncm = hero("What Is CNC Machining?", cta=False, img="housing-2024b.jpg")
cncm += section(split(P(
    "CNC machining cuts a part out of solid stock. The machine follows a program (G-code) that drives the cutting tools along the toolpaths needed to make your part, so part 50 comes out the same as part 1.",
    "It's how most precision metal parts get made: aircraft brackets, automotive parts, medical device housings, electronics enclosures. If a part needs tight tolerances, a good surface finish and real material properties, it's probably machined.",
    "Why machine it instead of printing or casting it? You get real material instead of a substitute, tight tolerances, parts in days, and no tooling to pay for. Once a job is proven out, it repeats run after run.",
    "In our shop, programs are written in Mastercam and run on 5-axis mills, so most parts get done in fewer setups.")
    + '<h3>Machined in Murrieta, Southern California</h3><p><a class="btn" href="/request-quote">Request a Quote</a></p>',
    "cncpart.jpg", "CNC machined part"))
PAGES["/cnc-machinery"] = ("cnc-machinery.html",
    "What Is CNC Machining? | Machined Parts & Prototypes – R&D Machine LLC",
    "How CNC machining works and when to use it. R&D Machine LLC machines precision metal and plastic parts on 5-axis mills in Murrieta, Southern California.",
    cncm)

# ---------------- 5-Axis ----------------
fa = hero("5-Axis CNC Machining Services", "In-house 5-axis milling in Murrieta, CA, for prototypes and production", img="housing-2024a.jpg")
fa += section(split(
    "<h2>5-Axis Machining, Done In-House</h2>"
    + P("5-axis was the plan from day one. Our Haas UMC-400 and Brother U500Xd2 can reach five sides of a part in one setup, so there's less re-fixturing and less tolerance stack-up between features.",
        "We recently ran a turbine-style aluminum prototype with 5 separate surfaces. The customer had already tried three other shops. We had it done in 48 hours, and it came out right.",
        "That matters most on aerospace, medical and performance automotive parts, where features have to line up with each other.",
        "Send a finished model or a rough idea. We'll tell you how we'd hold it and what it'll take."),
    "shop-umc400-brother.webp", "Our Haas UMC-400 and Brother U500Xd2 5-axis mills in the shop"))
fa += section(
    "<h2>Our 5-Axis Machines</h2>"
    + '<div class="cards">'
    + "".join(f'<div class="card"><h3>{e(t)}</h3>{UL(*d)}</div>' for t, d in [
        ("Haas UMC-400", ["40-taper 5-axis machining center with a trunnion table",
                          "Travels: 17\" x 11\" x 13\" (X/Y/Z)",
                          "Full simultaneous 5-axis and 3+2"]),
        ("Brother U500Xd2-5AX", ["30-taper high-speed 5-axis machining center",
                                 "Travels: 19.7\" x 17.7\" x 15.0\" (X/Y/Z)",
                                 "Tilting rotary table: A -30° to 120°, C 360°",
                                 "Ø10.2\" table, 220 lb max table load (Brother spec)"])])
    + "</div>"
    + P("Not sure your part will fit? Send the model. We'll check it against the machines and tell you straight."), "alt")
fa += section(
    '<div class="cols3"><div><h3>Why 5-Axis:</h3>'
    + UL("Five sides in one setup", "Less stack-up between features", "Better finishes on contoured surfaces", "Fewer ops and shorter cycle times")
    + "</div><div><h3>What We Run:</h3>"
    + UL("3+2 positional work", "Full simultaneous 5-axis", "Aluminum, steel, stainless, titanium and brass", "Deburring and laser part marking in-house")
    + "</div><div><h3>Who Sends Us 5-Axis Work:</h3>"
    + UL("Aerospace and defense", "Medical device", "Automotive and motorsports")
    + "</div></div>")
fa += section(
    "<h2>3+2 vs. Simultaneous 5-Axis</h2>"
    + P("3+2 (positional) machining tilts and locks the part at an angle, then cuts it like a 3-axis job. It's the workhorse for multi-sided prismatic parts: brackets, housings, manifolds. Simultaneous 5-axis moves all five axes at once to follow contoured surfaces like impellers, blades and organic shapes, with shorter tools and better finishes.",
        "We program both in Mastercam and pick whichever gets your part made right in the fewest setups. Critical features get checked on our Helmel Phoenix CMM before parts ship."), "alt")
fa += section(
    "<h2>Common Questions</h2>"
    + FAQ([
        ("Do you offer simultaneous 5-axis machining or just 3+2?", "Both. We run full simultaneous 5-axis and 3+2 positional work on our Haas UMC-400 and Brother U500Xd2."),
        ("What size parts can you machine on 5-axis?", "Our largest travels are 19.7\" x 17.7\" x 15.0\" on the Brother and 17\" x 11\" x 13\" on the Haas. Usable part size depends on the shape and how it's held, so send the model and we'll confirm."),
        ("What materials do you cut?", "Aluminum (6061, 7075, 2024), stainless (304, 316, 17-4 PH), steel, titanium, brass, copper and plastics like Delrin."),
        ("Can you handle ITAR parts?", "Yes. We're ITAR registered and CMMC Level 1. Contact us first for export-controlled data and we'll set up a secure transfer."),
        ("How do I get a price?", "Upload a STEP or STL file to the instant quote for a price in seconds, or send a quote request for a firm price and lead time.")])
    + "<p>Got a part that's been a pain to fixture? Send it over.</p>"
    + '<p class="btns"><a class="btn" href="/instant-quote">Get an Instant Quote</a> <a class="btn ghost" href="/request-quote">Request a Quote</a></p>')
PAGES["/5-axis-machining"] = ("5-axis-machining.html",
    "5-Axis CNC Machining Services in Southern California | R&D Machine LLC, Murrieta CA",
    "In-house 5-axis CNC machining services on a Haas UMC-400 and Brother U500Xd2. Simultaneous 5-axis and 3+2 for aerospace, medical and automotive parts. ITAR registered. Instant quotes.",
    fa)

# ---------------- Industries ----------------
ind = hero("Industries We Serve", "Parts for people who need them right")
ind += section(split(P(
    "We make parts for startups prototyping a first design and for manufacturers running production.",
    "Aerospace: a lightweight titanium bracket on the UMC, with tight tolerances, that had to hold up to heavy vibration. One of the more satisfying jobs we've run.",
    "Medical: a batch of stainless components for surgical tools that needed clean finishes. 5-axis let us get them right the first time.",
    "We also do work for automotive, electronics and defense customers. Whatever the industry, the part has to match the print and show up on time."),
    "parts-batch-2022b.jpg", "Batch of machined aluminum parts"))
ind += section(
    "<h2>Who We Make Parts For</h2>"
    + '<div class="cards">'
    + "".join(f'<div class="card"><h3>{e(t)}</h3><p>{e(d)}</p></div>' for t, d in [
        ("Aerospace & Defense", "Lightweight, high-strength parts with tight tolerance control. ITAR registered and CMMC Level 1."),
        ("Medical & Healthcare", "Surgical tool components and device housings in stainless, titanium and aluminum, held to tight tolerances."),
        ("Automotive & Motorsports", "Brackets, mounts and performance parts, from first prototype to repeat runs."),
        ("Electronics & Technology", "Enclosures, heat sinks and mounts in aluminum and plastic.")])
    + "</div><h3>Why Engineers Send Us Work</h3>"
    + UL("5-axis mills that cut down setups", "Aluminum, titanium, stainless and more", "DFM feedback before we cut", "Fast turn on prototypes, repeatable on production"), "alt")
PAGES["/industries-served"] = ("industries-served.html",
    "Industries We Serve | CNC Machining for Aerospace, Medical, Automotive & More – R&D Machine LLC",
    "CNC machined parts for aerospace and defense, medical, automotive and electronics. ITAR registered 5-axis shop in Murrieta, CA.",
    ind)

# ---------------- UMC-400 ----------------
umc = hero("My Journey to the HAAS UMC-400", "Why R&D Machine LLC is Betting on This 5-Axis Mill", img="umc400-screenshot.jpg", cta=False)
umc += section('<article class="prose">' + P(
    "When I set out to upgrade my shop at R&D Machine LLC, I had one goal in mind: bring in a 5-axis CNC mill that would allow me to compete with bigger shops while still working from my limited garage space. After months of research, debates, and late-night YouTube searches, I landed on the HAAS UMC-400. And to my surprise, there was almost no content online about it. No reviews, no real-world videos, just spec sheets and a few forum posts. That alone motivated me to write this article.")
    + "<h2>Why I Chose the HAAS UMC-400</h2>" + P(
    "Let’s be real: HAAS gets a lot of hate. If you've ever spent time in a machinist forum, you know what I mean. Accusations of poor accuracy, reliability issues, cheap construction. But when you look closer, it’s more nuanced than that. Not all HAAS machines are built equally. And when it comes to the UMC series, especially the newer models, I think HAAS has made some serious strides.",
    "The UMC-400 is essentially a compact version of the more well-known UMC-500, designed for tighter spaces without giving up capability. It uses the TRT210 rotary, which is a tried-and-true 5-axis table that's been in the field for years. That was a major selling point for me. HAAS didn’t reinvent the wheel here—they reused proven components and built a tighter package around it.")
    + "<h2>The R&amp;D Machine LLC Setup</h2>" + P(
    "At R&D Machine LLC, I specialize in prototype and low-volume production work. I needed a machine that was compact, versatile, and capable of handling complex parts. The UMC-400 checks all those boxes on paper.")
    + "<h2>Initial Concerns</h2>" + P("Of course, I have concerns.")
    + UL("Accuracy: Will it hold tight tolerances on complex 3+2 or full 5-axis parts?", "Reliability: Will it run day in and day out without issues?", "Support: If something goes wrong, how fast can I get it fixed?")
    + P("But after watching how HAAS has improved their UMC line over the years, and after seeing how many job shops rely on them, I felt confident enough to take the leap.")
    + "<h2>Why I'm Sharing This?</h2>" + P(
    "There is almost no content online covering the HAAS UMC-400. No one is talking about what it’s like to own one, run one, or even fit one into a garage. That’s going to change. I'll be documenting the entire process—from garage modifications to setup, calibration, and first chips. I want R&D Machine LLC to be one of the first real-world case studies for this machine. If you’re a small shop owner looking for a compact 5-axis solution, follow along. This journey is for you.",
    "Stay tuned for part two, where I break down the delivery, installation, and my first impressions once it’s running.")
    + '<p class="sig">- Jesse, R&amp;D Machine LLC</p></article>')
PAGES["/umc-400"] = ("umc-400.html",
    "Why I Chose the HAAS UMC-400 for My Small CNC Shop – R&D Machine LLC",
    "R&D Machine LLC explains why the HAAS UMC-400 is the ideal 5-axis mill for small shops — despite limited space and the lack of reviews online.",
    umc)

# ---------------- Surface finishing ----------------
sf = hero("Finishing", "Parts that come back ready to install", cta=False, img="lever-2020.jpg")
sf += section(split(
    P("A part isn't done when it comes off the machine. We deburr and break edges here, and we handle outside finishing for you through local finishers we trust, so you get one quote and one delivery.")
    + "<h3>Finishes We Offer:</h3>"
    + UL("Anodize, Type II and Type III: corrosion and wear resistance, plus color.", "Bead blast: an even matte finish for enclosures and visible parts.",
         "Powder coat: a tough finish in a wide range of colors.", "Deburr and edge break: no sharp edges or burrs.",
         "Plating: nickel and zinc through local platers.")
    + "<h3>Sample Job</h3>"
    + P("For a medical customer, we machined a stainless steel casing and had it electropolished for a smooth, clean surface. It passed their inspection the first time."),
    "linear-stages-2018.jpg", "Black-finished machined linear stage assemblies"))
sf += section(P(
    "Put the finish on your print or quote request. If you're not sure what to call out, ask. For aerospace parts that need corrosion resistance and a clean look, a common callout is bead blast followed by Type II anodize.",
    "Choosing the finish early also avoids surprises, like anodize buildup on tight bores and threads, or thin parts that move after machining. We'll catch that during DFM review, before the part is cut."), "alt")
PAGES["/surface-finishing"] = ("surface-finishing.html",
    "CNC Surface Finishing Services | Anodizing, Powder Coating & More – R&D Machine LLC",
    "Anodize Type II and III, bead blast, powder coat, plating and deburring for CNC machined parts. One quote and one delivery from R&D Machine LLC.",
    sf)

# ---------------- Technology (Equipment) ----------------
equip = [
    ("Haas UMC-400", "5-axis vertical machining center with a trunnion rotary table. Full simultaneous 5-axis and 3+2 work."),
    ("Brother U500Xd2-5AX", "High-speed 5-axis machining center with fast tool changes, built for quick cycle times on small, detailed parts."),
    ("Formlabs Form 4L", "Large-format resin (SLA) printer for detailed prototypes, jigs and fixtures in standard and engineering resins."),
    ("Bambu Lab H2D", "Dual-nozzle FDM printer with 2 AMS units for multi-material and multi-color prints, including carbon and glass-filled nylons."),
    ("Helmel Phoenix CMM", "Coordinate measuring machine with a granite base and a 16\" x 20\" x 14\" measuring range, built for the shop floor. Used for first article inspection and checking critical features against your print."),
    ("60W Fiber Laser", "Permanent part numbers, serials and logos on metal parts."),
    ("Mastercam 2026", "CAM programming, including multiaxis toolpaths."),
]
tech = hero("Our Equipment", "Every part is made on these machines, in our shop", img="shop-umc400-brother.webp", cta=False)
tech += section(split(P(
    "I've put the money into machines that let a small shop take on work that usually goes to bigger shops. The two 5-axis mills handle complex angles and tight tolerances in fewer setups, from aerospace brackets to prototype housings.",
    "One recent job was a multi-sided medical device housing held under ±.001\". We ran it in one setup on the UMC and shipped it three days early.")
    + '<p class="sig">— Jesse, Owner</p>', "housing-2024b.jpg", "5-axis machined aluminum housing"))
tech += section(
    "<h2>The Machines</h2>"
    + P("No brokers and no outsourcing on machining or printing. If we quote it, we make it here.")
    + '<div class="cards">'
    + "".join(f'<div class="card"><h3>{e(t)}</h3><p>{e(d)}</p></div>' for t, d in equip)
    + "</div>", "alt")
PAGES["/technology"] = ("technology.html",
    "Our Equipment | Haas UMC-400, Brother U500Xd2, Helmel CMM, Form 4L & H2D – R&D Machine LLC",
    "The machines behind every part: Haas UMC-400 and Brother U500Xd2 5-axis mills, a Helmel Phoenix CMM, a Formlabs Form 4L, a Bambu Lab H2D and a 60W fiber laser.",
    tech)

# ---------------- Materials ----------------
mat = hero("Materials We Machine", cta=False, img="parts-batch-2022a.jpg")
mat += section(split(
    P("Pick the material for the job, not for the shop. We cut a wide range of metals and plastics on our 5-axis mills and can help you choose if you're not sure.")
    + "<h3>Common Materials:</h3>"
    + UL("Aluminum (6061, 7075, 2024): light and machines well. Prototypes, aerospace, automotive.",
         "Stainless steel (304, 316, 17-4 PH): medical, food-grade and industrial parts.",
         "Titanium: strong, light and corrosion resistant. Aerospace and surgical parts.",
         "Inconel and other high-temp alloys: hard on tools, but we run them.",
         "Brass and copper: electrical parts and fittings.",
         "Plastics such as Delrin (acetal): fixtures, wear parts and insulators.")
    + "<h3>Recent Jobs</h3>"
    + P("We recently ran a series of 7075 aluminum aerospace brackets in under a week, and a batch of 316 stainless housings for a medical OEM. Each job needed different speeds and feeds, tooling and workholding."),
    "housing-2024a.jpg", "Machined aluminum part"))
PAGES["/materials-we-machine"] = ("materials-we-machine.html",
    "Materials We Machine | Aluminum, Stainless Steel, Titanium & More – R&D Machine LLC",
    "We machine aluminum, stainless steel, titanium, Inconel, brass, copper and plastics like Delrin on 5-axis CNC mills in Murrieta, CA.",
    mat)

# ---------------- DFM & Programming ----------------
eng = hero("DFM & Programming", "Better parts start before the first chip", cta=False, img="housing-2024b.jpg")
eng += section(split(
    P("A lot of a part's cost gets locked in before it ever hits the machine. We review your model and print and tell you what's driving cost: deep pockets, tight inside corners, tolerances tighter than the part needs, or features that force an extra setup.")
    + "<h3>What We Do:</h3>"
    + UL("Review your CAD and print for machinability", "Flag features that add setups, fixturing or cost", "Program your parts in Mastercam to run in as few ops as possible on 5-axis", "Work through prototype revisions with you")
    + P("Send it to us before you release the print. The design decisions stay yours. We just tell you what each one costs on the machine."),
    "rdmachine.jpg", "Machined parts"))
eng += section(P(
    "Plenty of models look fine on screen but have sharp inside corners an endmill can't cut, thin walls that will chatter, or tolerances tighter than the part needs. Catching that early saves a redesign and a scrapped first article.",
    "On one recent bracket, our feedback let the customer's team adjust the model so it could be machined in one setup. Cost dropped 35%, and the prototypes shipped a week ahead of schedule."), "alt")
PAGES["/dfm"] = ("dfm.html",
    "DFM & CNC Programming | Machinability Review – R&D Machine LLC",
    "Design-for-manufacturability (DFM) review and Mastercam programming for CNC parts: we flag what drives cost and setups before your part is cut.",
    eng)

# ---------------- Gallery ----------------
gal_imgs = [("housing-2024a.jpg", "5-axis machined aluminum housing"), ("housing-2024b.jpg", "5-axis machined aluminum housing, inside"),
            ("parts-batch-2022a.jpg", "Production batch of machined aluminum parts"), ("linear-stages-2018.jpg", "Machined linear stage assemblies"),
            ("lever-2020.jpg", "Machined lever with engraved logo"), ("shop-2024-02-18.jpg", "In the shop"),
            ("rdmachine.jpg", "Machined parts"), ("lg2.jpg", "Laser part marking"), ("sc.jpg", "Prototype part"), ("dd2.jpg", "Replacement part machined from a worn original")]
gal = hero("Project Gallery", cta=False, img="parts-batch-2022b.jpg")
gal += section(P("A few jobs we're proud of:")
    + '<div class="cards">' + "".join(f'<div class="card"><h3>{e(t)}</h3><p>{e(d)}</p></div>' for t, d in [
        ("Aerospace Connector Housing", "A 5-axis aluminum part with internal features a 3-axis mill couldn't reach. We finished it in one op on the UMC, and it shipped in 3 days."),
        ("Medical Sensor Casing", "A light but tough aluminum casing for a wireless medical sensor. The prototype passed the customer's field test with no revisions."),
        ("Performance Engine Mounts", "150 steel engine mounts for a performance shop. We proved out the setup, ran the full batch, and had zero rework.")])
    + "</div>" + P("We care whether your part works, not just whether it shipped."))
gal += section("<h2>Around the Shop</h2><div class=\"gallery\">"
    + "".join(f'<a href="/images/{i}"><img src="/images/{i}" alt="{e(a)}" loading="lazy"></a>' for i, a in gal_imgs) + "</div>", "alt")
PAGES["/gallery"] = ("gallery.html",
    "CNC Machining Project Gallery | Real Parts & Jobs – R&D Machine LLC",
    "Photos and short write-ups of real CNC machining jobs from R&D Machine LLC: 5-axis housings, medical casings and production runs.",
    gal)

# ---------------- FAQs ----------------
faqs = [
    ("What is CNC machining?", "A computer-controlled machine follows a program to cut your part out of solid stock. It's how most precision metal parts are made, and every part in the run comes out the same."),
    ("What are your normal lead times?", "It depends on the part, material, quantity and finish. Upload your model to the instant quote for a ballpark, or send a quote request and we'll give you a firm price and ship date. We handle small and large orders and ship anywhere in the US."),
    ("Where are you located? Do you ship nationwide?", "We're in Murrieta, CA, in Riverside County. We ship by UPS or FedEx throughout the United States and to some approved countries."),
    ("How long does it take to get a quote?", "Use the instant quote: upload a STEP or STL file and you'll see a price in seconds. For a firm quote, we try to get back to you within 1-2 hours during business hours, Pacific time, and sometimes after hours."),
    ("How do I send my files?", "Upload STEP or STL files to the instant quote and attach your PDF print. You can also email STEP, IGES, DXF or native CAD files with a print to jesse@rdm-cnc.com. For export-controlled (ITAR) data, contact us first and we'll set up a secure transfer."),
    ("What kind of parts do you make?", "Machined metal and plastic parts: aerospace brackets and housings, automotive and motorsports parts, fixtures and enclosures. We also 3D print resin and FDM parts and laser mark part numbers."),
    ("How does your pricing compare?", "We run our own machines, so there's no middleman markup. Customers who compare us with Xometry often find we can beat their price and lead time."),
    ("Do you offer anodizing and plating?", "Yes. We send anodize (Type II and III), plating and other finishes out to local finishers we trust and handle it all for you. Put the spec on your print or in your quote request."),
]
fq = hero("Frequently Asked Questions", "Quick answers on quotes, lead times, files and finishing.", cta=False, img="lever-2020.jpg")
fq += section("".join(f"<details><summary>{e(q)}</summary><p>{e(a)}</p></details>" for q, a in faqs))
PAGES["/faqs"] = ("faqs.html",
    "CNC Machining FAQs | Quotes, Lead Times, Files & Finishing – R&D Machine LLC",
    "Answers about quotes, lead times, file types, materials, pricing and finishing at R&D Machine LLC, a 5-axis CNC shop in Murrieta, CA.",
    fq)

# ---------------- Contact ----------------
FORM_ACTION = "https://formspree.io/f/mrpkprqz"   # Formspree form "rdm-cnc.com" -> jesse@rdm-cnc.com
ct = hero("Questions?", "Send us a message and we'll get back to you.", cta=False, img="shop-2024-02-18.jpg")
ct += section(f"""<div class="cols2"><form class="form" action="{FORM_ACTION}" method="POST">
<input type="hidden" name="_subject" value="Website contact message – rdm-cnc.com">
<label>Your Name<input name="name" required></label>
<label>Email Address<input name="email" type="email" required></label>
<label>Best Contact Number<input name="phone" type="tel"></label>
<label>Company Name<input name="company"></label>
<label>Your Message<textarea name="message" rows="6" required></textarea></label>
<button class="btn" type="submit">Send Message</button></form>
<div><h3>Reach us directly</h3><p>Based in Murrieta, CA</p><p><a href="mailto:{EMAIL}">{EMAIL}</a></p></div></div>""")
PAGES["/contact"] = ("contact.html",
    "Contact R&D Machine LLC | CNC Machine Shop in Murrieta, Southern California",
    "Contact R&D Machine LLC about CNC machined parts, 3D printing, laser part marking and prototypes. Based in Murrieta, CA.",
    ct)

# ---------------- Request quote ----------------
rq = hero("Request a Quote", cta=False, img="parts-batch-2022b.jpg")
rq += section(f"""<p class="note"><strong>Have a STEP or STL file?</strong> <a href="/instant-quote">Get an instant price</a> in seconds. Your file never leaves your computer.</p>\n<p>Fill out what you know. We'll call or email you back with a price and lead time. We never sell your information.</p>
<p><strong>R&amp;D Machine LLC</strong> · ITAR Registered · CMMC Level 1 · CAGE Code 16JU3 · UEI T1PMGLAE9R38</p>
<p class="note"><strong>Prints and CAD files:</strong> email them to <a href="mailto:{EMAIL}">{EMAIL}</a> with your company name in the subject line. Don't send export-controlled (ITAR) technical data through web forms. Contact us first and we'll set up a secure transfer.</p>
<form class="form" action="{FORM_ACTION}" method="POST"><input type="hidden" name="_subject" value="New quote request – rdm-cnc.com"><div class="cols2">
<label>First Name<input name="first_name" required></label>
<label>Last Name<input name="last_name" required></label>
<label>Company Name (if any)<input name="company"></label>
<label>Email Address<input name="email" type="email" required></label>
<label>Best Contact Number<input name="phone" type="tel"></label>
<label>Quantity<input name="quantity"></label>
<label>Material<select name="material"><option value="">Select material</option><option>Aluminum</option><option>Steel</option><option>Stainless Steel</option><option>Titanium</option><option>Brass / Copper</option><option>Plastic (Delrin, etc.)</option><option>3D Print (Resin or FDM)</option><option>Other (please list below)</option></select></label>
<label>When do you need parts?<select name="timing"><option value="">Select</option><option>ASAP (Rush)</option><option>Within 7 days</option><option>Within 14-21 days</option><option>After 21 days</option></select></label>
<label>Billing Address<input name="billing_address"></label>
<label>Shipping Address<input name="shipping_address"></label>
</div>
<label>Finish, tolerances, special requirements or notes<textarea name="notes" rows="5"></textarea></label>
<button class="btn" type="submit">Request a Quote</button></form>""")
PAGES["/request-quote"] = ("request-quote.html",
    "Request a CNC Machining Quote | Machined & 3D Printed Parts – R&D Machine LLC",
    "Request a quote for CNC machined or 3D printed parts from R&D Machine LLC in Murrieta, CA. Or upload a STEP or STL file for an instant price.",
    rq)

# ---------------- Resources ----------------
res = hero("Shop Notes", "More posts coming soon", cta=False, img="housing-2024a.jpg")
res += section(P("Notes for engineers and buyers: what drives the cost of a machined part, what to put on a print, and what we've learned running a small 5-axis shop.")
    + '<p>Read our first post: <a href="/umc-400">My Journey to the HAAS UMC-400</a></p>')
PAGES["/resources"] = ("resources.html",
    "CNC Machining Blog & Resources | 5-Axis Tips, Materials & Case Studies – R&D Machine LLC",
    "Shop notes from R&D Machine LLC on 5-axis machining, material selection, finishing and what drives the cost of CNC parts.",
    res)

REDIRECTS = {"engineering-services.html": "/dfm"}   # old file name -> new address


def rel(s):
    """Use relative links so the site works both at www.rdm-cnc.com and at a GitHub preview address."""
    s = s.replace('href="/"', 'href="./"')
    for a in ('href="/', 'src="/', "url(/"):
        s = s.replace(a, a[:-1])
    return s


def build():
    for path, (fname, title, desc, body) in PAGES.items():
        (OUT / fname).write_text(rel(page(path, title, desc, body)), encoding="utf-8")
    # CNAME (www.rdm-cnc.com) gets added at go-live, when the domain is switched over.
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n")
    urls = "".join(f"<url><loc>{SITE}{p}</loc></url>" for p in PAGES)
    (OUT / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
    # 404 keeps absolute links: it is served at any depth
    (OUT / "404.html").write_text(page("/404", "Page not found – R&D Machine LLC", "Page not found.",
        section('<h1>Page not found</h1><p><a class="btn" href="/">Back to home</a></p>')), encoding="utf-8")
    # Old page addresses forward to their new homes, so existing links and Google results keep working
    for old, new in REDIRECTS.items():
        (OUT / old).write_text(f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Moved</title>'
                               f'<link rel="canonical" href="{SITE}{new}"><meta name="robots" content="noindex">'
                               f'<meta http-equiv="refresh" content="0; url={new}"></head>'
                               f'<body><p>This page moved to <a href="{new}">{SITE}{new}</a>.</p></body></html>\n', encoding="utf-8")
    print(f"Built {len(PAGES)} pages into {OUT}")


if __name__ == "__main__":
    build()
