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
    ("Technology", "/technology", [("Materials We Machine", "/materials-we-machine"),
                                   ("Engineering Services", "/engineering-services")]),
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
    </div>
    <div>
      <h3>{e(BRAND)} — Engineering Precision, Crafting Excellence</h3>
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
PAGES = {}; FORM_ACTION = "https://formsubmit.co/" + EMAIL; PAGES["/instant-quote"] = ("instant-quote.html", "Instant CNC Machining Quote | Upload a STEP File – R&D Machine LLC", "Get an instant CNC machining estimate from R&D Machine LLC. Drop in a STEP file and see a price in seconds. Your file never leaves your computer.", hero("Instant CNC Machining Quote", "Drop in a STEP file and see an estimate in seconds", img="housing-2024a.jpg", cta=False) + section(f'<div id="quote-app" data-action="{FORM_ACTION}" data-email="{EMAIL}"></div><script src="/quote.js?v={QV}" defer></script>'))

# ---------------- Home ----------------
cards = [
    ("Custom CNC Machining", "Precision manufacturing of custom metal parts tailored to client specifications."),
    ("Laser Engraving", "High-quality laser engraving for detailed and accurate markings on metal parts."),
    ("Rapid Prototyping", "Quick turnaround on prototype development to assist in product design and testing."),
    ("Production Machining", "Scalable production solutions for small and large volume orders, ensuring consistency and quality."),
    ("Engineering Services", "Comprehensive support for product design, including CAD/CAM programming and engineering consultation."),
    ("R&D Support", "Assistance with research and development projects to innovate and improve product designs."),
    ("Quality Assurance", "Rigorous quality control processes to ensure all parts meet the highest standards and specifications."),
]
home = ('<section class="quote-hero"><div class="wrap">'
        '<p class="promise"><span class="ck">✓</span><span>Parts made in-house by professionals. <strong>No brokers.</strong></span></p>'
        '<h1>Quote CNC &amp; 3D Printed Parts in Seconds</h1>'
        '<p class="lead">Upload your STEP or STL file, get an instant price, and request your parts.</p>'
        f'<div id="quote-app" data-action="{FORM_ACTION}" data-email="{EMAIL}"></div><script src="/quote.js?v={QV}" defer></script>'
        '</div></section>')
home += section(
    '<p class="eyebrow">Services &amp; Features</p><h2>Custom Metal Fabrication - Fast Turnaround</h2>'
    '<div class="photo-row">'
    '<figure><img src="/images/housing-2024b.jpg" alt="5-axis machined aluminum housing" loading="lazy"><figcaption>CNC Machining</figcaption></figure>'
    '<figure><img src="/images/parts-batch-2022b.jpg" alt="Batch of machined aluminum parts" loading="lazy"><figcaption>Precision Creation</figcaption></figure>'
    '<figure><img src="/images/linear-stages-2018.jpg" alt="Machined linear stage assemblies" loading="lazy"><figcaption>Parts Manufacture</figcaption></figure>'
    '</div>')
home += section(
    f"<h2>Why Choose {e(BRAND)}</h2><div class=\"cards\">"
    + "".join(f"<div class=\"card\"><h3>{e(t)}</h3><p>{e(d)}</p></div>" for t, d in cards)
    + "</div><p><a class=\"btn\" href=\"/request-quote\">Request a Quote Now</a></p>", "alt")
testimonials = [
    ("I have been consistently impressed with the quality of work produced by R&D Machine, LLC. Their custom metal projects are a testament to the precision and expertise of their team. The use of CNC Machines allows them to create intricate and flawless pieces that have exceeded our expectations every time. I would highly recommend R&D Machine LLC Machining to any company in need of top-notch, custom metalwork.", "Brian B."),
    ("Their prices are much lower than the competitors, and I found that the owner was very reasonable and down to earth. Haven't used anyone else since I stumbled upon R&D Machine LLC. Keep up the amazing work", "Paulie T. - Dallas, TX"),
    ("My company was behind schedule and we tried R&D Machine LLC Machine to make some parts for us. They totally saved our Ass and we just wanted to leave them some kind words. Thanks to your team.", "Sammy Q. - Baton Rouge, LA"),
]
home += section(
    split("<h2>What Customers Say</h2>" + "".join(f"<blockquote>{e(q)}<cite>— {e(w)}</cite></blockquote>" for q, w in testimonials),
          "lever-2020.jpg", "Machined aluminum lever with engraved logo"))
home += section(
    "<h2>Material Sourcing and Assembly Services</h2>"
    + P("Assembly of machined parts to deliver ready-to-use components or products. Access to a wide range of metals and materials, ensuring the best match for your project requirements.")
    + '<p><a class="btn" href="/request-quote">Request a Quote</a></p>', "alt")
PAGES["/"] = ("index.html",
              "R&D Machine LLC | Custom CNC Machining & Precision Metal Parts in Southern California",
              "R&D Machine LLC is your trusted CNC machining partner in Southern California, specializing in custom metal parts, laser engraving, rapid prototyping, and precision manufacturing. Fast quotes, quick turnaround, and expert engineering support for businesses of all sizes.",
              home)

# ---------------- About ----------------
about = hero("Why Choose R&D Machine LLC?", cta=False, img="shop-2024-02-18.jpg")
about += section(split(P(
    "I founded R&D Machine LLC with one goal in mind: to create a shop that combines cutting-edge equipment with unmatched customer service.",
    "Today, we run some of the most advanced tools available — including our UMC-400S 5-axis CNC machine, which gives us the ability to machine tight-tolerance parts quickly and efficiently. But great machines are only half the story.",
    "We also bring real-world experience in product development, R&D support, and prototyping. I work directly with clients — from engineers to entrepreneurs — to help bring their designs to life.",
    "Recently, we helped a startup prototype a modular aerospace component. They were tight on budget and time, but we delivered working parts in under a week. That’s the kind of result we aim for every day.",
    "If you’re looking for a CNC partner that prioritizes quality, speed, and communication, I’d love to talk.")
    + '<p><a class="btn" href="/contact">Contact Us</a></p>', "housing-2024a.jpg", "5-axis machined aluminum part"))
PAGES["/about-us"] = ("about-us.html",
                      "Why Choose R&D Machine LLC? | Precision Machining Experts in Southern California",
                      "Learn why R&D Machine LLC is trusted for custom metal parts, laser engraving, and 5-axis machining using advanced equipment like the UMC-400S.",
                      about)

# ---------------- SoCal ----------------
socal = hero("CNC Machining in Southern California", "Precision Parts & Fast Turnaround – R&D Machine LLC")
socal += section(split(
    "<h2>Your Local Partner for CNC Precision</h2>"
    + P("R&D Machine LLC proudly serves Southern California, including Temecula, Murrieta, Riverside, and surrounding areas. While we ship parts nationwide, many of our clients appreciate having a reliable local CNC shop they can visit, consult with, and trust.")
    + "<h3>Why Local Matters:</h3>"
    + UL("Faster delivery or same-day pickups", "In-person engineering support", "Face-to-face project reviews", "Easy communication & consistent quality")
    + P("We recently worked with a Temecula-based manufacturer to deliver custom aluminum fixtures with a 4-day turnaround — beating their usual lead time by over a week.",
        "We’re proud to serve nearby communities including Temecula, Murrieta, and Riverside, and many of our clients appreciate our flexible pickup and delivery options. If you’re local and under pressure, we’re often able to fast-track urgent jobs — or even meet in person to review parts and ensure clarity before production begins. Whether you're looking for precision metal parts, laser engraving, or complete prototyping support, R&D Machine LLC is your go-to shop in Southern California. We invite you to explore our full list of services, or request a quote to see how fast and competitively we can turn your design into reality."),
    "parts-batch-2022a.jpg", "Batch of machined aluminum parts"))
PAGES["/cnc-machining-southern-california"] = ("cnc-machining-southern-california.html",
    "CNC Machining in Southern California | Precision Parts & Fast Turnaround – R&D Machine LLC",
    "Looking for CNC machining in Southern California? R&D Machine LLC offers custom metal parts, 5-axis milling, and engineering support with fast turnaround.",
    socal)

# ---------------- Services ----------------
svc = [
    ("Custom Part Production", "rdmachine.jpg", "Our custom CNC machining services deliver high-precision parts tailored to meet the specific needs of industries like automotive, aerospace, and electronics. From simple designs to intricate components, we ensure exact specifications and top-quality results every time."),
    ("Precision Engraving & Marking", "lg2.jpg", "Add custom engravings or markings to your parts for unique branding, serial numbers, or product identification. Our CNC engraving service offers clean, detailed engravings on metal, wood, and plastic surfaces."),
    ("Rapid Prototyping", "sc.jpg", "Bring your ideas to life quickly and accurately with our rapid prototyping service. We create prototypes with precision, allowing you to test and refine designs before moving to full-scale production, saving you time and cost in the development process."),
    ("Reverse Engineering and Part Replication", "dd2.jpg", "Need a replacement for a discontinued or specialized part? Our reverse engineering and part replication service accurately recreates existing parts, giving you access to hard-to-find or custom solutions with exact precision."),
]
services = hero("R&D Machine - List of Services", "R&D Machine LLC hosts a group of individuals with over 20+ years of experience in professional machining and who understand the importance of meeting deadlines and providing exceptional work at the same time.")
services += section('<div class="cards photo-cards">' + "".join(
    f'<div class="card"><img src="/images/{i}" alt="{e(t)}" loading="lazy"><h3>{e(t)}</h3><p>{e(d)}</p></div>' for t, i, d in svc) + "</div>")
PAGES["/services"] = ("services.html",
    "Custom CNC Machining Services | Precision Metal Parts & Laser Engraving in Southern California",
    "Professional CNC Machinist in Southern California specializing in custom metal parts and laser engraving. Offering quick quotes, fast turnaround times, and comprehensive engineering services for product design and R&D. Serving large and small companies with precision and reliability.",
    services)

# ---------------- CNC Machinery ----------------
cncm = hero("What exactly is CNC Machining?", cta=False, img="housing-2024b.jpg")
cncm += section(split(P(
    "CNC (Computer Numerical Control) machining is a manufacturing process that utilizes computerized controls and precision tools to remove material from a workpiece, creating custom-designed parts and components. This advanced technology allows for high levels of accuracy and repeatability, making it an essential method in modern manufacturing. CNC machining is used in various industries, including aerospace, automotive, electronics, and medical devices, due to its ability to produce complex shapes and fine details with exceptional precision.",
    "Examples of items made with CNC machining include intricate aircraft components, precision automotive parts, custom-designed medical implants, and high-performance electronic enclosures. The process involves programming the machine with specific instructions using G-code, which directs the movement and operation of cutting tools to achieve the desired shape and dimensions.",
    "CNC machining services offer several advantages, including enhanced efficiency, reduced waste, and consistent quality. The capability to perform rapid prototyping and production machining makes CNC machinery a versatile and indispensable tool in today's competitive manufacturing landscape. By utilizing CNC precision machining, businesses can ensure the production of high-quality parts that meet exacting standards and specifications.",
    "Consistency: Ensures uniformity and high quality across large production runs.")
    + '<h3>Crafting Custom Metal based in Murrieta, Southern California</h3><p><a class="btn" href="/request-quote">Request a Quote Now</a></p>',
    "cncpart.jpg", "CNC machined part"))
PAGES["/cnc-machinery"] = ("cnc-machinery.html",
    "CNC Machining Services | Custom Metal Parts, Prototyping & Engraving – R&D Machine LLC",
    "Explore R&D Machine LLC’s full range of CNC machining services, including custom metal parts, laser engraving, rapid prototyping, and high-precision production machining. Serving Southern California with fast turnaround and expert engineering support for all industries.",
    cncm)

# ---------------- 5-Axis ----------------
fa = hero("Our 5-Axis Machining Advantage", "The Power of 5-Axis CNC Machining", img="housing-2024a.jpg")
fa += section(split(P(
    "When I started R&D Machine LLC, I knew 5-axis machining would be essential to meet the needs of modern manufacturers. Our UMC-400S 5-axis machine lets us do what traditional machines can’t — machine all sides of a part in one setup, save time, and maintain incredibly tight tolerances.",
    "We recently machined a turbine-style aluminum prototype with 5 separate surfaces. The customer had tried three other shops before us. Thanks to our 5-axis setup, we finished the part within 48 hours — and it was flawless.",
    "This type of precision isn’t just helpful — it’s essential for medical, aerospace, and high-performance automotive applications.",
    "Whether you're bringing a complex design or just an idea, we’ll guide you through the process and deliver parts that meet your exact specs.",
    "Our UMC-400S 5-Axis CNC Machine gives us the ability to manufacture highly complex parts with greater accuracy, fewer setups, and faster lead times."),
    "umc400-screenshot.jpg", "Haas UMC-400 5-axis machining center"))
fa += section(
    '<div class="cols3"><div><h3>Benefits of 5-Axis Machining:</h3>'
    + UL("Machine all sides of a part in one setup", "Achieve tighter tolerances and smoother finishes", "Reduce production costs and cycle time", "Ideal for intricate geometries and high-precision industries")
    + "</div><div><h3>Our 5-Axis Capabilities Include:</h3>"
    + UL("Multi-face cutting and contouring", "Simultaneous 5-axis operations", "Work with metals like aluminum, titanium, steel, and brass", "Surface finishing, deburring, and engraving")
    + "</div><div><h3>Who Uses Our 5-Axis Services?</h3>"
    + UL("Aerospace engineers needing lightweight, strong components", "Medical device manufacturers requiring extreme precision", "Automotive fabricators creating complex performance parts")
    + "</div></div><p>Let R&D Machine LLC be your trusted partner in 5-axis manufacturing.</p>", "alt")
PAGES["/5-axis-machining"] = ("5-axis-machining.html",
    "5-Axis CNC Machining Services | Complex Metal Parts & Prototyping – R&D Machine LLC",
    "R&D Machine LLC uses the UMC-400S 5-axis machine to create complex parts, prototypes, and high-precision components for demanding industries like aerospace and medical.",
    fa)

# ---------------- Industries ----------------
ind = hero("Industries We Serve", "CNC Machining Built for Your Industry")
ind += section(split(P(
    "At R&D Machine LLC, we’ve had the opportunity to work with companies across multiple industries — from startups prototyping new designs to large manufacturers scaling production.",
    "In aerospace, we recently machined a lightweight bracket with tight tolerances using the UMC-400S. The part had to withstand high vibration and be made from titanium. It was one of the most rewarding challenges we’ve tackled.",
    "In the medical space, we produced a batch of custom stainless steel components for surgical tools. These required clean finishes and flawless precision — again, our 5-axis machine allowed us to get it right the first time.",
    "Whether you’re in automotive, electronics, defense, or another field, we understand that reliability matters. Our shop was built to support industries that demand accuracy, quick turnarounds, and high-performance materials."),
    "parts-batch-2022b.jpg", "Batch of machined aluminum parts"))
ind += section(
    "<h2>Precision CNC Solutions for Every Industry</h2>"
    + P("At R&D Machine LLC, we partner with businesses across a wide range of industries, delivering custom-machined parts with speed and precision.")
    + '<div class="cards">'
    + "".join(f'<div class="card"><h3>{e(t)}</h3><p>{e(d)}</p></div>' for t, d in [
        ("Aerospace & Defense", "We machine lightweight, high-strength parts with strict tolerance control using our UMC-400S, ensuring optimal performance in flight-critical components."),
        ("Medical & Healthcare", "From surgical tools to device housings, our 5-axis capabilities meet the tight tolerances and material standards required for medical applications."),
        ("Automotive & Motorsports", "We manufacture custom brackets, engine components, and performance parts with rapid prototyping and consistent quality in every batch."),
        ("Electronics & Technology", "Need enclosures, heat sinks, or mounts? We machine precision aluminum and plastic components used in tech applications.")])
    + "</div><h3>Why Industries Trust R&D Machine LLC</h3>"
    + UL("High-performance 5-axis machining", "Materials expertise: aluminum, titanium, stainless steel, and more.", "Engineering support for design and R&D", "Fast turnaround and scalable production"), "alt")
PAGES["/industries-served"] = ("industries-served.html",
    "Industries We Serve | CNC Machining for Aerospace, Medical, Automotive & More – R&D Machine LLC",
    "R&D Machine LLC supports aerospace, medical, automotive, and electronics industries with precision CNC machining and 5-axis services powered by our UMC-400S.",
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
sf = hero("We Finish What We Start — Literally", cta=False, img="lever-2020.jpg")
sf += section(split(
    P("Machining the perfect part is only half the job. At R&D Machine LLC, we offer in-house and partnered surface finishing services to ensure your parts are not only functional — but production-ready.")
    + "<h3>Our Finishing Capabilities:</h3>"
    + UL("Anodizing (Type II & III) – For corrosion resistance and visual appeal.", "Bead Blasting – Matte surface finish ideal for enclosures or consumer parts.",
         "Powder Coating – Durable finish in a wide range of colors.", "Deburring – Manual and automated deburring for smooth edges.",
         "Plating – Nickel and zinc options available via trusted local partners.")
    + "<h3>Sample Project</h3>"
    + P("For a recent medical client, we machined a stainless steel casing and finished it with electropolishing to meet surgical-grade smoothness and biocompatibility. It passed all inspections on the first try."),
    "linear-stages-2018.jpg", "Black-finished machined linear stage assemblies"))
sf += section(P(
    "Many of our clients pair finishing with our 5-axis CNC machining services to create parts that don’t just meet function — but also meet form. For example, when working with aerospace components that require corrosion resistance and visual clarity, we often recommend Type II anodizing followed by light bead blasting. This combination not only protects the metal but gives it a uniform, professional appearance, especially for assemblies that are visible in final products.",
    "We also offer finishing support as part of full-cycle jobs that include engineering and DFM services. If your team is unsure which finish is best for your material or use case, we’re happy to provide guidance early in the process. In fact, collaborating at the design phase often helps reduce unnecessary costs and avoid rework due to post-machining distortion or finish incompatibility. Let’s finish your next project strong — from rough stock to ready-to-ship."), "alt")
PAGES["/surface-finishing"] = ("surface-finishing.html",
    "CNC Surface Finishing Services | Anodizing, Powder Coating & More – R&D Machine LLC",
    "We offer CNC surface finishing services including anodizing, bead blasting, deburring, powder coating, and plating to complete your project with precision.",
    sf)

# ---------------- Technology ----------------
tech = hero("Investing in Precision", "Our Equipment, Your Advantage", img="umc400-screenshot.jpg", cta=False)
tech += section(split(P(
    "As the owner of R&D Machine LLC, I’ve always believed in investing in the best tools to do the best work. That’s why we’re proud to operate the Haas UMC-400S 5-axis machining center — a game-changer for our shop and our clients. This machine allows us to take on projects that require complex angles, ultra-tight tolerances, and fewer setups. Whether we’re machining aerospace brackets or intricate prototype housings, the UMC-400S consistently delivers speed and precision.",
    "One recent project involved a multi-surface medical device housing with a tolerance under ±0.001\". Using our UMC-400S, we completed it in a single setup and delivered it three days early — the client was thrilled.")
    + '<p class="sig">— Owner</p>', "housing-2024b.jpg", "5-axis machined aluminum housing"))
tech += section(
    "<h2>We’re more than just machinists. We’re problem-solvers who rely on technology to make your project a success.</h2>"
    + P("At R&D Machine LLC, we invest in the latest machining technology to ensure accuracy, consistency, and efficiency for every project. Our cutting-edge facility is centered around the Haas UMC-400S 5-Axis CNC Machine, known for its unmatched versatility and tight-tolerance capabilities.")
    + '<div class="cols2"><div><h3>Meet Our UMC-400S</h3><p>The UMC-400S is a high-performance 5-axis vertical machining center that enables:</p>'
    + UL("Full 5-axis contouring for complex geometries", "Increased throughput with reduced setups", "Ultra-precise cuts on all faces of a part", "Ideal for aerospace, automotive, medical, and prototyping applications.")
    + "</div><div><h3>Our CNC Equipment Lineup Includes:</h3>"
    + UL("Haas UMC-400S 5-Axis Machining Center", "High-speed CNC mills and lathes", "Dedicated stations for laser engraving and part finishing.")
    + "</div></div>" + P("Our modern equipment allows us to meet demanding production needs with quick turnaround and zero compromise on quality."), "alt")
PAGES["/technology"] = ("technology.html",
    "Advanced CNC Equipment | 5-Axis Machining with UMC-400S – R&D Machine LLC",
    "At R&D Machine LLC, we use advanced equipment like the UMC-400S 5-axis machine to deliver precise, high-quality metal parts with fast turnaround for any industry.",
    tech)

# ---------------- Materials ----------------
mat = hero("Precision Machining Across the Toughest Materials", cta=False, img="parts-batch-2022a.jpg")
mat += section(split(
    P("At R&D Machine LLC, we don’t just work with metal — we work with the right metal for your part, your environment, and your performance needs. Our advanced CNC machines, including the UMC-400S 5-axis system, are equipped to handle a wide variety of materials with tight tolerances and clean finishes.")
    + "<h3>Common Materials We Work With:</h3>"
    + UL("Aluminum (6061, 7075, 2024) – Lightweight and ideal for aerospace, automotive, and prototyping.",
         "Stainless Steel (304, 316, 17-4 PH) – Used in medical, food-grade, and industrial applications.",
         "Titanium – Strong, corrosion-resistant, and perfect for aerospace and surgical components.",
         "Inconel & Exotic Alloys – Heat-resistant and tough to machine, but we do it efficiently.",
         "Brass & Copper – Excellent for electrical conductivity and mechanical fittings.")
    + "<h3>Real Projects, Real Materials</h3>"
    + P("We recently machined a series of 7075 aluminum aerospace brackets in under a week, and a batch of 316 stainless housings for a medical OEM. Each project demanded different feeds, tooling, and setups — and we delivered with precision."),
    "housing-2024a.jpg", "Machined aluminum part"))
PAGES["/materials-we-machine"] = ("materials-we-machine.html",
    "Materials We Machine | Aluminum, Stainless Steel, Titanium & More – R&D Machine LLC",
    "R&D Machine LLC specializes in machining aluminum, titanium, stainless steel, Inconel, brass, and other metals with high precision using 5-axis CNC technology.",
    mat)

# ---------------- Engineering ----------------
eng = hero("Smarter Design Leads to Better Machining", cta=False, img="housing-2024b.jpg")
eng += section(split(
    P("Over the years, we’ve helped dozens of clients refine their designs before they ever hit the machine. Our Design for Manufacturability (DFM) services help reduce cost, machining time, and failure rates.")
    + "<h3>What We Do:</h3>"
    + UL("Review 3D CAD files for machinability", "Recommend changes to reduce tooling and fixturing", "Optimize designs for 5-axis CNC setups", "Collaborate on prototype iterations with full feedback")
    + "<h3>Case Example</h3>"
    + P("A startup came to us with a 9-part prototype assembly. We helped them consolidate it into 3 parts, cutting cost by 40% and machining time in half — all without compromising strength or function.",
        "Let us be your design partner, not just your machine shop."),
    "rdmachine.jpg", "Machined parts"))
eng += section(P(
    "Our team also partners with engineers early in the product development process to avoid costly redesigns and tooling errors. Many clients send us STEP files or CAD models that look great on screen but include overhangs, tight inside corners, or tolerances that can be optimized. Through our DFM and engineering support services, we offer hands-on feedback that saves both time and money during production.",
    "This is especially useful when combined with our 5-axis CNC machining, where smart part design can reduce setup time and eliminate unnecessary operations. For instance, we recently helped a client convert a complex bracket into a design that could be machined in one setup — all without compromising strength. By involving us early, they cut costs by 35% and got their prototypes delivered a week ahead of schedule."), "alt")
PAGES["/engineering-services"] = ("engineering-services.html",
    "Engineering Support & DFM Services | CNC Machining Optimization – R&D Machine LLC",
    "We offer engineering support and design-for-manufacturability services to help clients optimize their CNC parts for cost, strength, and precision.",
    eng)

# ---------------- Gallery ----------------
gal_imgs = [("housing-2024a.jpg", "5-axis machined aluminum housing"), ("housing-2024b.jpg", "5-axis machined aluminum housing, inside"),
            ("parts-batch-2022a.jpg", "Production batch of machined aluminum parts"), ("linear-stages-2018.jpg", "Machined linear stage assemblies"),
            ("lever-2020.jpg", "Machined lever with engraved logo"), ("shop-2024-02-18.jpg", "In the shop"),
            ("rdmachine.jpg", "Custom part production"), ("lg2.jpg", "Engraving and marking"), ("sc.jpg", "Prototype part"), ("dd2.jpg", "Replicated part")]
gal = hero("Case Studies & Project Gallery", cta=False, img="parts-batch-2022b.jpg")
gal += section(P("Our shop is full of stories — each part we machine represents a client’s goal, challenge, or innovation. Here are a few projects we’re especially proud of:")
    + '<div class="cards">' + "".join(f'<div class="card"><h3>{e(t)}</h3><p>{e(d)}</p></div>' for t, d in [
        ("Aerospace Connector Housing", "This was a five-axis aluminum part with interior features that couldn’t be reached by a standard mill. We used our UMC-400S to complete the job in a single operation. It shipped out in 3 days."),
        ("Medical Sensor Casing", "A local client needed a durable yet lightweight casing for a wireless medical sensor. Using our CNC equipment and aluminum stock, we delivered a prototype that passed their field test without revisions."),
        ("Custom Car Performance Mounts", "We machined 150 identical steel engine mounts for a high-end performance shop. Every mount had to be consistent. Using our setup, we ran the full batch with zero rework.")])
    + "</div>" + P("When you work with us, you’re getting more than parts. You’re getting a team that cares about the outcome as much as you do."))
gal += section("<h2>Behind the Scenes at R&amp;D Machine LLC</h2><div class=\"gallery\">"
    + "".join(f'<a href="/images/{i}"><img src="/images/{i}" alt="{e(a)}" loading="lazy"></a>' for i, a in gal_imgs) + "</div>", "alt")
PAGES["/gallery"] = ("gallery.html",
    "CNC Machining Case Studies | Custom Projects & Results – R&D Machine LLC",
    "See how R&D Machine LLC delivers results with real-world CNC machining projects using our UMC-400S. Custom parts, tight tolerances, and fast delivery.",
    gal)

# ---------------- FAQs ----------------
faqs = [
    ("What is CNC Machinery?", "CNC machinery, or Computer Numerical Control machinery, refers to automated machines that are operated by precisely programmed commands encoded on a computer rather than manually controlled by hand. These machines are used in manufacturing to create highly precise and complex parts and components."),
    ("What are your normal turnaround times?", "Turnaround times vary depending on the project. When you submit a request for quote, our staff will review the files and can then provide you with pricing and a better time estimate. We handle small to very large orders which are shipped from our warehouse to your assigned location."),
    ("Where is your company located? Can you deliver nationwide?", "R&D Machine LLC is based in Riverside county, California but we are able to create, complete and ship out orders throughout the United States and some approved countries."),
    ("How long does it take to receive a quote?", "We understand your time is crucial, so we try to deliver a quote within 1-2 hours through normal business hours on Pacific Standard Time. Sometimes you can even get your quote information after hours, but again we try to send your quote faster than most competitors."),
    ("How do I submit my files to receive a quote?", "Files can be accepted in the (CAD/CAM format, also G-code, DXF, STEP and IGES) formats. Visit our Request Quote page to upload your files and quantities information."),
    ("What types of parts do you make?", "R&D Machine LLC specializes in custom metal parts such as steel aerospace parts, metal automotive pieces, and can even create plastic components. Laser engraving is also an option as an addon."),
    ("How does your pricing compare?", "R&D Machine LLC is super-competitive as we have our own equipment capable of handling your projects. Many customers compare our pricing with Xometry and find that we can often beat their pricing and lead times."),
    ("Do you offer plating and anodizing?", "Yes, we have a full service plating service for anodizing and most other aerospace specific plating. Just submit your specs on our Request Quote page."),
]
fq = hero("Frequently Asked Questions", "Most Frequently Asked Questions can be found here.", cta=False, img="lever-2020.jpg")
fq += section("".join(f"<details><summary>{e(q)}</summary><p>{e(a)}</p></details>" for q, a in faqs))
PAGES["/faqs"] = ("faqs.html",
    "CNC Machining FAQs | Answers About Custom Parts, Prototyping & Services – R&D Machine LLC",
    "Have questions about CNC machining services, turnaround times, or custom part capabilities? R&D Machine LLC’s FAQ page covers everything you need to know about precision machining, prototyping, materials, and more.",
    fq)

# ---------------- Contact ----------------
FORM_ACTION = "https://formsubmit.co/" + EMAIL   # FormSubmit emails each submission to EMAIL
ct = hero("General Questions?", "Send us a message here.", cta=False, img="shop-2024-02-18.jpg")
ct += section(f"""<div class="cols2"><form class="form" action="{FORM_ACTION}" method="POST">
<input type="hidden" name="_subject" value="Website contact message – rdm-cnc.com">
<label>Your Name<input name="name" required></label>
<label>Email Address<input name="email" type="email" required></label>
<label>Best Contact Number<input name="phone" type="tel"></label>
<label>Name of Company<input name="company"></label>
<label>Your message<textarea name="message" rows="6" required></textarea></label>
<button class="btn" type="submit">Send Message</button></form>
<div><h3>Reach us directly</h3><p>Based in Murrieta, CA</p><p><a href="mailto:{EMAIL}">{EMAIL}</a></p></div></div>""")
PAGES["/contact"] = ("contact.html",
    "Contact R&D Machine LLC | Custom CNC Machining & Precision Parts in Southern California",
    "Get in touch with R&D Machine LLC for custom CNC machining, precision metal parts, laser engraving, and rapid prototyping. Serving businesses across Southern California with expert support and fast quotes. Call or message us today.",
    ct)

# ---------------- Request quote ----------------
rq = hero("To Request a Quote", cta=False, img="parts-batch-2022b.jpg")
rq += section(f"""<p class="note"><strong>Have a STEP file?</strong> <a href="/instant-quote">Get an instant estimate</a> in seconds. Your file never leaves your computer.</p>\n<p>Please fill out our estimate form below to the best of your ability. Once received, a representative will call you or email you back with quote estimate information. Your information will never be sold to any other organizations.</p>
<p class="note"><strong>Drawings and CAD files:</strong> please email them to <a href="mailto:{EMAIL}">{EMAIL}</a> with your company name in the subject line. Export-controlled (ITAR) technical data should not be sent through web forms — contact us first and we'll arrange a secure transfer.</p>
<form class="form" action="{FORM_ACTION}" method="POST"><input type="hidden" name="_subject" value="New quote request – rdm-cnc.com"><div class="cols2">
<label>First Name<input name="first_name" required></label>
<label>Last Name<input name="last_name" required></label>
<label>Company Name (if any)<input name="company"></label>
<label>Email address<input name="email" type="email" required></label>
<label>Best Contact Number to be reached<input name="phone" type="tel"></label>
<label>Quantity needed<input name="quantity"></label>
<label>Material<select name="material"><option value="">Select material type</option><option>Metal</option><option>Copper</option><option>Plastic</option><option>Other (please list below)</option></select></label>
<label>How soon do you need order?<select name="timing"><option value="">Select</option><option>ASAP (Rush Order)</option><option>Within 7 days</option><option>Within 14-21 days</option><option>After 21 days</option></select></label>
<label>Billing Address<input name="billing_address"></label>
<label>Shipping Address<input name="shipping_address"></label>
</div>
<label>Please list any special requirements or notes here.<textarea name="notes" rows="5"></textarea></label>
<button class="btn" type="submit">Request a Quote</button></form>""")
PAGES["/request-quote"] = ("request-quote.html",
    "Request a CNC Machining Quote | Custom Metal Parts & Fast Turnaround – R&D Machine LLC",
    "Need a quote for CNC machining or custom metal parts? R&D Machine LLC offers fast, accurate quotes with quick turnaround and expert support. Get pricing for laser engraving, prototyping, and production machining today.",
    rq)

# ---------------- Resources ----------------
res = hero("CNC Knowledge, Shared", "More Info Coming Soon", cta=False, img="housing-2024a.jpg")
res += section(P("Whether you’re an engineer, buyer, or builder — our blog is your source for helpful, actionable machining insights. We write about what we do every day, so you can make more informed decisions.")
    + '<p>Read our first post: <a href="/umc-400">My Journey to the HAAS UMC-400</a></p>')
PAGES["/resources"] = ("resources.html",
    "CNC Machining Blog & Resources | 5-Axis Tips, Materials & Case Studies – R&D Machine LLC",
    "Explore the R&D Machine LLC blog for insights on 5-axis machining, material selection, surface finishing, and real-world CNC case studies.",
    res)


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
    print(f"Built {len(PAGES)} pages into {OUT}")


if __name__ == "__main__":
    build()
