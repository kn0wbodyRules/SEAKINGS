// Our Story: the page from Seakings_V22_Hero_Text_Fixed.html, with its own look.
// It sits in a shadow root, so the site's styles can't change it and its styles can't change the site.
// Its own top bar and footer are left out, because every page here already has them.
const storyStyle = `:host{--teal:#082f31;--teal2:#0d4141;--cream:#fff2d9;--orange:#ff7900;--pink:#f5d9d7;--peach:#f6dfbd;--mint:#d8e9df;--ink:#0b3435;--muted:#63706a;--serif:'Playfair Display',Georgia,serif}
*{box-sizing:border-box}:host{all:initial;display:block}.js-ready{background:var(--cream);color:var(--ink);font-family:DM,sans-serif}a{color:inherit;text-decoration:none}img{display:block;max-width:100%}.serif{font-family:var(--serif);letter-spacing:-.055em;font-weight:700}.eyebrow{font-size:10px;letter-spacing:.2em;text-transform:uppercase;font-weight:700}.nav-wrap{position:fixed;z-index:30;top:16px;left:5%;width:90%;transition:.35s}.nav{height:66px;border-radius:18px;background:rgba(255,250,239,.94);backdrop-filter:blur(16px);display:flex;align-items:center;justify-content:space-between;padding:0 16px 0 22px;box-shadow:0 8px 30px #001f2014}.logo{width:62px;height:62px;flex:0 0 62px;border-radius:50%;background:var(--orange);color:#fff;display:grid;place-items:center;font-family:var(--serif);font-style:italic;font-size:10px;letter-spacing:-.07em;white-space:nowrap;overflow:hidden}.links{display:flex;gap:30px;font-size:13px;font-weight:700}.links a{position:relative}.links a:after{content:'';position:absolute;bottom:-8px;left:0;width:0;height:2px;background:var(--orange);transition:.3s}.links a:hover:after{width:100%}.order{background:var(--orange);padding:14px 22px;border-radius:30px;font-size:12px;font-weight:700;transition:.25s}.order:hover{transform:translateY(-2px);box-shadow:0 8px 20px #ff790044}.menu-toggle{display:none;background:none;border:0;font-size:24px;color:var(--teal)}
.hero{height:100svh;min-height:700px;position:relative;overflow:hidden;background:var(--teal);color:var(--cream);display:flex;align-items:center;isolation:isolate}.hero:after{content:'';position:absolute;inset:0;background:linear-gradient(0deg,#062e31a8,transparent 36%);z-index:-1}.sun-cover{position:absolute;z-index:0;left:53.1%;top:53%;width:190px;height:120px;transform:translate(-50%,-50%);background:radial-gradient(ellipse,#f79a4c 0%,#e97842 38%,#dc6543 57%,transparent 73%);filter:blur(13px);opacity:.72}.sun-disc{position:absolute;z-index:0;left:53.1%;top:61%;width:clamp(72px,10vw,150px);aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff8ce,#ffe18a 45%,#ffad52 78%);box-shadow:0 0 40px #ffb75caa,0 0 100px #ff8b4266;transform:translate(-50%,55%) scale(.72);opacity:0;animation:sunAscend 5.5s cubic-bezier(.16,.7,.2,1) .25s forwards}.sun-glint{position:absolute;z-index:0;left:53.1%;top:65%;width:2px;height:32%;background:linear-gradient(transparent,#ffe5a0aa,transparent);filter:blur(5px);opacity:0;animation:glint 4s ease 1.6s forwards}.hero-copy{position:relative;z-index:2;width:min(1180px,84%);margin:30px auto 0}.hero-copy .eyebrow{color:#ffb49b}.hero h1{font-size:clamp(64px,9vw,132px);line-height:.88;max-width:760px;margin:25px 0}.hero p{font-size:18px;line-height:1.55;max-width:420px;color:#fff3df}.pill{display:inline-flex;align-items:center;gap:12px;background:var(--cream);color:var(--teal);padding:16px 23px;border-radius:40px;font-weight:700;font-size:13px;margin-top:18px;transition:.3s}.pill:hover{transform:translateY(-3px);box-shadow:0 12px 25px #001d1e30}.scroll-cue{position:absolute;z-index:3;bottom:34px;left:8%;font-size:11px;letter-spacing:.05em}.scroll-cue span{display:inline-block;margin-right:12px;animation:bob 1.5s infinite}.hero-scoop{position:absolute;z-index:2;right:10%;bottom:14%;width:min(32vw,420px);aspect-ratio:1;display:grid;place-items:center;animation:float 5s ease-in-out infinite}.hero-scoop img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 25px 35px #00181980)}
.intro{padding:120px 8% 100px;display:grid;grid-template-columns:.8fr 1.2fr;gap:6%;align-items:center;position:relative}.intro h2{font-size:clamp(42px,5vw,72px);line-height:.98;margin:18px 0}.intro p{font-size:16px;line-height:1.8;max-width:520px;color:#445c56}.intro-gallery{display:grid;grid-template-columns:1.15fr .85fr;grid-template-rows:220px 190px;gap:14px;transform:rotate(1deg)}.photo-frame{border:2px solid #111;border-radius:9px;box-shadow:0 18px 35px #382c1c22;overflow:hidden;background:#e5d2b2}.photo-frame img{width:100%;height:100%;object-fit:cover;transition:transform .8s}.photo-frame:hover img{transform:scale(1.07)}.photo-frame:first-child{grid-row:span 2;transform:rotate(-3deg)}.photo-frame:last-child{transform:rotate(2deg)}.origin-stamp{position:absolute;right:8%;top:42px;width:142px;height:112px;padding:12px 10px;border:1.5px solid #142f2d;border-radius:8px;outline:1px solid #142f2d;outline-offset:4px;background:#fff2d9;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#123735;transform:rotate(3deg);box-shadow:0 8px 20px #17302a18}.stamp-kicker{font:700 8px DM,sans-serif;letter-spacing:1.5px;color:#b94e16}.origin-stamp strong{font:700 34px var(--serif);line-height:1.05;display:block;color:#123735}.stamp-rule{width:48px;height:1px;background:#b94e16;margin:4px 0}.stamp-place{font:700 8px DM,sans-serif;letter-spacing:2px;color:#53655e}.authentic-photos{position:absolute;right:8%;bottom:32px;font-size:11px;font-weight:700;color:#a94b20;border-bottom:1px solid currentColor;padding-bottom:4px}.authentic-photos:hover{color:var(--orange)}
.section-head{padding:95px 8% 30px}.section-head h2{font-size:clamp(42px,6vw,82px);line-height:.95;margin:15px 0}.section-head p{max-width:530px;line-height:1.7;color:#53655e}
.journey{background:var(--teal);color:var(--cream);padding:90px 7% 120px;position:relative;overflow:hidden}.journey-head{display:grid;grid-template-columns:1fr .7fr;gap:8%;align-items:end;max-width:1300px;margin:0 auto 55px}.journey-head h2{font-size:clamp(48px,6vw,82px);line-height:.92;margin:16px 0}.journey-head p{color:#c5d6c9;line-height:1.75;font-size:15px}.ribbon-wrap{max-width:1320px;margin:auto;position:relative;padding:15px 0 40px}.ribbon-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}.ribbon-shadow{fill:none;stroke:#001f20;stroke-width:104;stroke-linecap:round;stroke-linejoin:round;opacity:.25;filter:blur(7px);transform:translateY(12px)}.ribbon-base{fill:none;stroke:#f7e8ca;stroke-width:94;stroke-linecap:round;stroke-linejoin:round}.ribbon-edge{fill:none;stroke:#d6b889;stroke-width:2;stroke-dasharray:7 10;opacity:.9}.ribbon-progress{fill:none;stroke:var(--orange);stroke-width:6;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1;filter:drop-shadow(0 0 5px #ff790088)}.chapters{position:relative;z-index:2;display:flex;flex-direction:column;gap:40px}.chapter{min-height:280px;display:grid;grid-template-columns:1fr 1fr;gap:6%;align-items:center;position:relative;padding:18px 3%}.chapter:nth-child(even) .chapter-visual{order:2}.chapter:nth-child(even) .chapter-copy{order:1}.chapter-visual{height:260px;display:grid;grid-template-columns:1.25fr .75fr;gap:12px;position:relative}.chapter-visual .photo-frame{border-width:7px}.chapter-visual .photo-frame:nth-child(2){margin-top:32px;margin-bottom:-18px;transform:rotate(4deg)}.chapter:nth-child(even) .chapter-visual .photo-frame:first-child{transform:rotate(3deg)}.chapter:nth-child(even) .chapter-visual .photo-frame:nth-child(2){transform:rotate(-4deg)}.chapter-copy{color:var(--ink);background:#fff0d7;border-radius:28px;padding:30px 34px;box-shadow:0 20px 45px #001d1e33;position:relative}.chapter-copy:before{content:'';position:absolute;width:26px;height:26px;border-radius:50%;background:var(--orange);border:6px solid var(--teal);top:24px;left:-19px;box-shadow:0 0 0 2px #ffc47c}.chapter-num{font:700 clamp(34px,4vw,58px)/1 var(--serif);color:#a94b20;letter-spacing:-.05em}.chapter-copy h3{font:700 clamp(25px,3vw,38px)/1.02 var(--serif);margin:8px 0 10px;letter-spacing:-.04em}.chapter-copy p{font-size:14px;line-height:1.7;color:#52615a;margin:0}.chapter-copy .eyebrow{color:#bd6338}.chapter-note{font-size:10px;color:#9db3a7;letter-spacing:.12em;text-transform:uppercase;text-align:center;margin-top:30px}
.craft{padding:105px 8%;display:grid;grid-template-columns:1fr 1.2fr;gap:8%;align-items:center}.craft-photo{height:430px;border-radius:45% 45% 22px 22px;overflow:hidden;background:var(--pink)}.craft-photo img{width:100%;height:100%;object-fit:cover;transition:transform 1s}.craft-photo:hover img{transform:scale(1.06)}
/* Refined rotating dessert showcase */
.craft-photo.craft-slideshow{position:relative;isolation:isolate;background:#f3d4c7;overflow:hidden}
.craft-photo.craft-slideshow .craft-slide{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;opacity:0;transform:scale(1.025);transition:opacity .9s ease,transform 4s ease;will-change:opacity,transform}
.craft-photo.craft-slideshow .craft-slide.is-active{opacity:1;transform:scale(1)}
.craft-photo.craft-slideshow:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,transparent 72%,rgba(5,40,39,.22))}
@media(prefers-reduced-motion:reduce){.craft-photo.craft-slideshow .craft-slide{transition:none}}
.craft h2{font-size:clamp(42px,5vw,68px);line-height:.98;margin:15px 0}.craft p{line-height:1.8;color:#52645d}.values{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:25px}.value{border-top:1px solid #d8c8a9;padding-top:17px}.value b{font:700 19px var(--serif);display:block;margin:8px 0}.value span{font-size:12px;line-height:1.6;color:#65746d}
.flavours{padding:105px 8% 120px;background:var(--pink)}.flavour-head{display:flex;justify-content:space-between;align-items:end;gap:25px;margin-bottom:38px}.flavour-head h2{font-size:clamp(42px,5.8vw,76px);line-height:.94;margin:12px 0}.flavour-head p{max-width:350px;color:#596b63;line-height:1.7}.flavour-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.flavour-card{background:#fff8e9;border-radius:22px;overflow:hidden;box-shadow:0 10px 28px #4c2e2314;transition:transform .45s}.flavour-card:hover{transform:translateY(-9px)}.flavour-card .image{height:270px;padding:0;background:var(--tile);display:block;overflow:hidden}.flavour-card img{display:block;height:100%;width:100%;object-fit:cover;object-position:center;mix-blend-mode:normal;transition:transform .65s}.flavour-card:hover img{transform:scale(1.055)}.flavour-copy{padding:0 18px 20px}.flavour-card h3{font:700 21px var(--serif);padding:17px 0 8px;margin:0}.flavour-card p{margin:0;color:#596b63;font:400 13px/1.75 DM,sans-serif;letter-spacing:.005em}.flavour-card small{display:block;font:700 9px DM;letter-spacing:.16em;text-transform:uppercase;color:#78847a;margin-bottom:6px}
.memory{background:var(--mint);padding:100px 8%;display:grid;grid-template-columns:1fr 1fr;gap:7%;align-items:center}.memory-collage{display:grid;grid-template-columns:1fr 1fr;gap:14px;transform:rotate(-2deg)}.memory-collage img{height:250px;width:100%;object-fit:cover;border:8px solid #fff8e9;border-radius:8px;box-shadow:0 15px 25px #1b35301e}.memory-collage img:nth-child(2){transform:translateY(30px) rotate(4deg)}.memory-copy h2{font-size:clamp(42px,5vw,68px);line-height:.95;margin:18px 0}.memory-copy p{font-size:16px;line-height:1.8;color:#4c625c;max-width:480px}.final{min-height:650px;position:relative;overflow:hidden;background:var(--teal);color:var(--cream);display:grid;place-items:center;text-align:center;padding:100px 8%}.final-bg{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 38%,#145052 0%,#073638 58%,#052d2f 100%);}.final:hover .final-bg{transform:scale(1.15)}.final-content{position:relative;z-index:1}.final h2{font-size:clamp(50px,8vw,105px);line-height:.9;max-width:900px;margin:20px auto}.final p{color:#e0e9d9;font-size:17px}.final .pill{background:var(--orange);color:#082f31}.footer{background:#06292b;color:#dce6d9;padding:30px 8%;display:flex;justify-content:space-between;align-items:center;font-size:12px}.footer .logo{flex:none}
.reveal{opacity:1;transform:none;transition:opacity .9s cubic-bezier(.2,.7,.2,1),transform .9s cubic-bezier(.2,.7,.2,1)}.js-ready .reveal{opacity:0;transform:translateY(42px)}.js-ready .reveal.visible{opacity:1;transform:none}.chapter:nth-child(even) .reveal{transition-delay:.12s}
@keyframes heroDrift{to{transform:scale(1.15) translateX(-1%)}}@keyframes sunAscend{0%{transform:translate(-50%,90%) scale(.55);opacity:0}25%{opacity:1}100%{transform:translate(-50%,-5%) scale(1);opacity:1}}@keyframes glint{to{opacity:.7;transform:scaleY(1.15)}}@keyframes float{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-16px) rotate(1deg)}}@keyframes bob{50%{transform:translateY(6px)}}
@media(max-width:900px){.hero-scoop{right:3%;width:38vw}.intro{grid-template-columns:1fr;gap:30px}.intro-gallery{max-width:760px}.origin-stamp{right:9%;top:70px}.journey-head{grid-template-columns:1fr;gap:12px}.chapter{gap:3%;grid-template-columns:1fr 1fr}.chapter-visual{height:220px}.chapter-copy{padding:25px}.craft{grid-template-columns:1fr;gap:35px}.craft-photo{height:350px}.flavour-grid{grid-template-columns:repeat(2,1fr)}.memory{grid-template-columns:1fr;gap:45px}}
@media(max-width:600px){.nav-wrap{top:8px;left:3%;width:94%}.nav{height:66px;padding:0 10px}.logo{width:54px;height:54px;flex-basis:54px;font-size:9px}.links{display:flex;position:static;background:transparent;padding:0;gap:12px;box-shadow:none}.links a{font-size:11px}.order{padding:12px 14px;margin-left:auto;font-size:10px}.hero{min-height:760px;align-items:flex-start}.hero-copy{margin:160px auto 0;width:86%}.hero h1{font-size:64px;margin:20px 0}.hero p{font-size:15px;max-width:310px}.hero-scoop{width:70vw;right:-5%;bottom:9%}.sun-disc{left:53%;top:64%;width:92px}.sun-cover{left:53%;top:56%;width:130px}.sun-glint{left:53%;top:66%}.scroll-cue{bottom:20px}.intro{padding:85px 7% 80px}.intro h2{font-size:48px}.intro-gallery{grid-template-rows:170px 140px;gap:9px}.photo-frame{border-width:6px}.origin-stamp{width:116px;height:92px;top:55px;right:7%;padding:8px}.origin-stamp strong{font-size:27px}.journey{padding:75px 6% 85px}.journey-head h2{font-size:49px}.ribbon-wrap{padding:0}.ribbon-svg{display:block;opacity:.78}.ribbon-base,.ribbon-shadow,.ribbon-edge{display:none}.ribbon-progress{stroke-width:8}.chapters{gap:30px}.chapter{display:flex;flex-direction:column;gap:15px;padding:0;min-height:0}.chapter:nth-child(even) .chapter-visual,.chapter:nth-child(even) .chapter-copy{order:initial}.chapter-visual{width:100%;height:210px}.chapter-copy{width:94%;margin-left:auto;padding:24px}.chapter-copy:before{left:-17px;top:18px}.chapter-num{font-size:40px}.chapter-copy h3{font-size:29px}.chapter-copy p{font-size:13px}.chapter-note{line-height:1.6}.craft{padding:80px 7%}.craft-photo{height:280px}.craft h2{font-size:48px}.values{grid-template-columns:1fr;gap:18px}.value{display:grid;grid-template-columns:35px 1fr;column-gap:10px}.value b{margin:0}.value span{grid-column:2}.flavours{padding:80px 6%}.flavour-head{display:block}.flavour-head h2{font-size:49px}.flavour-grid{gap:10px}.flavour-card{border-radius:16px}.flavour-card .image{height:190px;padding:0}.flavour-copy{padding:0 13px 16px}.flavour-card h3{font-size:17px;padding:13px 0 7px}.flavour-card p{font-size:12px;line-height:1.65}.memory{padding:80px 7%}.memory-collage img{height:165px;border-width:5px}.memory-copy h2{font-size:48px}.final{min-height:520px}.final h2{font-size:58px}.footer{gap:15px;flex-wrap:wrap}.footer span{font-size:10px}}
@media(prefers-reduced-motion:reduce){*,*:before,*:after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}.reveal{opacity:1;transform:none}}
.final{isolation:isolate}.final-bg{z-index:0;pointer-events:none}.final-content{position:relative;z-index:1;max-width:760px;margin:auto}.final h2{max-width:700px;margin:18px auto 20px;line-height:.98}.final p{max-width:440px;margin:0 auto 28px;line-height:1.7}
/* Memory story photography: intentional, clickable editorial cards */
.memory-collage{align-items:center;gap:18px;transform:none}
.memory-photo{position:relative;display:block;width:100%;height:290px;padding:0;border:8px solid #fff8e9;border-radius:10px;overflow:hidden;background:#fff8e9;box-shadow:0 15px 25px #1b35301e;cursor:zoom-in;text-align:left;transition:transform .35s ease,box-shadow .35s ease}
.memory-photo:nth-child(2){transform:translateY(28px)}
.memory-photo img{display:block;width:100%;height:100%;object-fit:cover;transition:transform .55s cubic-bezier(.2,.7,.2,1),filter .35s ease}
.memory-photo:hover,.memory-photo:focus-visible{transform:translateY(-5px);box-shadow:0 22px 38px #1b353033;outline:2px solid var(--orange);outline-offset:3px}
.memory-photo:nth-child(2):hover,.memory-photo:nth-child(2):focus-visible{transform:translateY(20px)}
.memory-photo:hover img,.memory-photo:focus-visible img{transform:scale(1.06);filter:saturate(1.05)}
.memory-photo-caption{position:absolute;left:12px;right:12px;bottom:12px;padding:10px 12px;border-radius:6px;background:linear-gradient(90deg,#062f30df,#062f3080);color:#fff8e9;font:600 10px DM,sans-serif;letter-spacing:.13em;text-transform:uppercase;opacity:0;transform:translateY(5px);transition:opacity .3s ease,transform .3s ease;pointer-events:none}
.memory-photo:hover .memory-photo-caption,.memory-photo:focus-visible .memory-photo-caption{opacity:1;transform:none}
.memory-lightbox{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:5vw;background:#031e20ed;opacity:0;visibility:hidden;transition:opacity .25s ease,visibility .25s ease;cursor:zoom-out}
.memory-lightbox.open{opacity:1;visibility:visible}
.memory-lightbox img{max-width:min(1100px,90vw);max-height:86vh;width:auto;height:auto;object-fit:contain;border:8px solid #fff8e9;border-radius:10px;box-shadow:0 25px 80px #0008;transform:scale(.97);transition:transform .25s ease}
.memory-lightbox.open img{transform:scale(1)}
.memory-lightbox-close{position:absolute;top:22px;right:26px;width:44px;height:44px;border:1px solid #fff8e988;border-radius:50%;background:#fff8e9;color:#073638;font-size:27px;line-height:1;cursor:pointer}
@media(max-width:760px){.memory{grid-template-columns:1fr;gap:42px}.memory-collage{gap:12px}.memory-photo{height:220px;border-width:6px}.memory-photo:nth-child(2){transform:translateY(18px)}.memory-photo:nth-child(2):hover,.memory-photo:nth-child(2):focus-visible{transform:translateY(12px)}}
@media(prefers-reduced-motion:reduce){.memory-photo,.memory-photo img,.memory-lightbox,.memory-lightbox img{transition:none}}
.editorial-hero{height:100svh;min-height:700px;max-height:1000px;position:relative;overflow:hidden;background:#062f31;color:#fff2d9;isolation:isolate;display:block}
.editorial-bg{position:absolute;inset:0;background-image:url('assets/story/hero.png');background-size:cover;background-position:center 52%;animation:editorialReveal 2.25s cubic-bezier(.22,1,.36,1) both}
.editorial-shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(4,39,41,.99) 0%,rgba(4,39,41,.94) 27%,rgba(4,39,41,.62) 49%,rgba(4,39,41,.08) 78%,rgba(4,39,41,.02) 100%),linear-gradient(0deg,rgba(4,39,41,.45),transparent 30%);pointer-events:none}
@keyframes editorialReveal{from{opacity:.35;clip-path:inset(0 100% 0 0);transform:scale(1.04)}to{opacity:1;clip-path:inset(0 0 0 0);transform:scale(1)}}
.editorial-nav{position:relative;z-index:4;max-width:1320px;margin:auto;padding:25px 5.5%;display:flex;align-items:center;justify-content:space-between}
.editorial-logo{width:72px;height:72px;border-radius:50%;background:#ff7900;color:#fff;display:grid;place-content:center;text-align:center;font:italic 12px/.95 'Playfair Display',serif;white-space:pre-line;box-shadow:0 0 0 5px rgba(255,121,0,.15)}
.editorial-links{display:flex;gap:38px;color:#fff2d9;font-size:14px;font-weight:700}
.editorial-links a:hover{color:#ffb477}
.editorial-order{background:#ff7900;color:#092f30;padding:15px 24px;border-radius:40px;font-size:13px;font-weight:700}
.editorial-copy{position:relative;z-index:3;margin:112px 7% 0;max-width:650px;animation:copyIn .85s .15s both}
@keyframes copyIn{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}}
.editorial-eyebrow{font-size:10px;letter-spacing:.19em;font-weight:800;color:#ffc18e;margin:0 0 25px}
.editorial-copy h1{font:800 clamp(58px,7.1vw,102px)/.91 'Playfair Display',Georgia,serif;letter-spacing:-.065em;margin:0 0 22px;text-wrap:balance}
.editorial-copy h1 em{font-weight:600;color:#ffb477}
.editorial-desc{font-size:17px;line-height:1.55;color:#f6ead9;max-width:390px;margin:0 0 28px}
.editorial-cta{display:inline-flex;background:#ff7900;color:#082f30;padding:16px 24px;border-radius:40px;font-size:13px;font-weight:800;box-shadow:0 12px 30px rgba(255,121,0,.2)}
@media(max-width:760px){.editorial-hero{min-height:720px;height:96svh}.editorial-nav{padding:18px 6%}.editorial-logo{width:60px;height:60px}.editorial-links{gap:14px;font-size:12px}.editorial-order{padding:12px 14px;font-size:11px}.editorial-copy{margin:125px 7% 0;max-width:86%}.editorial-copy h1{font-size:clamp(48px,11.5vw,70px)}.editorial-desc{font-size:15px;max-width:290px}}
@media(max-width:520px){.editorial-links{display:none}.editorial-copy{margin-top:150px}}
@media(prefers-reduced-motion:reduce){.editorial-bg,.editorial-copy{animation:none}}
/* V22 — hero content now grows naturally so the full headline, description and CTA remain visible */
.editorial-hero{height:auto;min-height:980px;max-height:none;padding-bottom:92px;overflow:hidden}
.editorial-nav{width:100%;min-height:112px;padding:20px clamp(24px,6vw,88px);display:flex;align-items:center;justify-content:space-between;gap:24px}
.editorial-logo{width:92px;height:92px;min-width:92px;flex:0 0 92px;border-radius:50%;display:flex;align-items:center;justify-content:center;padding:0 7px;white-space:nowrap;overflow:hidden;text-align:center;font:italic 700 clamp(12px,1.12vw,16px)/1 'Playfair Display',Georgia,serif;letter-spacing:-.075em;box-shadow:0 0 0 5px rgba(255,121,0,.15)}
.editorial-order{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:14px 25px;margin-left:auto;white-space:nowrap;position:relative;z-index:5;box-shadow:0 10px 28px rgba(0,0,0,.16);transition:transform .25s ease,box-shadow .25s ease}
.editorial-order:hover{transform:translateY(-2px);box-shadow:0 14px 32px rgba(0,0,0,.22)}
.editorial-copy{margin:clamp(54px,6vh,78px) 7% 0;max-width:min(680px,76vw);padding:8px 12px 18px 0;animation:copyIn .9s cubic-bezier(.2,.7,.2,1) .18s both;overflow:visible}
.editorial-eyebrow{line-height:1.6;margin:0 0 22px;max-width:100%;overflow-wrap:anywhere}
.editorial-copy h1{font-size:clamp(54px,6.2vw,90px);line-height:1.06;letter-spacing:-.055em;margin:0 0 22px;padding:0 0 7px;max-width:100%;overflow:visible}
.editorial-copy h1 em{display:inline-block;padding-bottom:5px}
.editorial-desc{font-size:clamp(15px,1.25vw,18px);line-height:1.7;max-width:440px;margin:0 0 30px}
.editorial-cta{min-height:50px;align-items:center;line-height:1.35;padding:15px 24px;white-space:normal}
@media(max-width:760px){.editorial-hero{height:auto;min-height:100svh;max-height:none;padding-bottom:54px}.editorial-nav{min-height:96px;padding:16px 6%;gap:14px}.editorial-logo{width:76px;height:76px;min-width:76px;flex-basis:76px;font-size:13px}.editorial-order{min-height:44px;padding:12px 16px;font-size:11px}.editorial-copy{margin:clamp(75px,10vh,112px) 6% 0;max-width:88%;padding-right:8px}.editorial-copy h1{font-size:clamp(48px,10.5vw,70px);line-height:1.07;margin-bottom:20px}.editorial-eyebrow{font-size:9px;letter-spacing:.15em;margin-bottom:18px}.editorial-desc{font-size:15px;line-height:1.65;max-width:330px;margin-bottom:24px}}
@media(max-width:420px){.editorial-nav{padding-left:5%;padding-right:5%}.editorial-logo{width:68px;height:68px;min-width:68px;flex-basis:68px;font-size:12px}.editorial-order{padding:11px 13px;font-size:10px}.editorial-copy{margin-top:68px;max-width:90%}.editorial-copy h1{font-size:clamp(43px,10.8vw,54px)}}
/* V18 — art-directed closing chapter */
.final-art-section{min-height:650px;isolation:isolate;display:flex;align-items:center;justify-content:flex-start;text-align:left;padding:100px 8%;background:#063638}
.final-art-section .final-bg{position:absolute;inset:0;overflow:hidden;background:radial-gradient(ellipse at 76% 50%,#145052 0%,#073638 55%,#052d2f 100%);transition:transform 1.2s ease}
.final-art-section .final-bg:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#052f31 0%,rgba(5,47,49,.98) 29%,rgba(5,47,49,.74) 48%,rgba(5,47,49,.08) 76%,rgba(5,47,49,.05) 100%);pointer-events:none}
.final-art-section .final-art{position:absolute;right:0;top:50%;width:min(67%,1050px);height:112%;object-fit:contain;object-position:right center;transform:translateY(-50%);filter:drop-shadow(0 28px 36px #001d1d55);animation:finalArtFloat 8s ease-in-out infinite}
.final-art-section .final-content{width:min(58%,650px);max-width:650px;margin:0;z-index:2;text-align:left}
.final-kicker{display:flex;align-items:center;gap:13px;margin-bottom:25px}
.final-spark{font-size:23px;color:#f5a078;line-height:1;animation:finalSpark 4s ease-in-out infinite}
.final-rule{width:58px;height:1px;background:#e99a72;opacity:.75}
.final-art-section h2{font-size:clamp(54px,7.4vw,98px);line-height:.94;max-width:680px;margin:0 0 24px;letter-spacing:-.045em}
.final-art-section h2 em{font-weight:400;color:#f5ad8d}
.final-art-section p{color:#e0e9d9;font-size:17px;line-height:1.8;margin:0 0 30px}
.final-art-section .final-cta{display:inline-flex;align-items:center;gap:22px;padding:16px 24px;box-shadow:0 10px 30px #f28b4b24;transition:transform .25s ease,box-shadow .25s ease}
.final-art-section .final-cta:hover{transform:translateY(-4px);box-shadow:0 16px 34px #f28b4b38}
.final-art-section .final-cta span{font-size:19px;transition:transform .25s ease}
.final-art-section .final-cta:hover span{transform:translate(3px,-3px)}
.final-footnote{margin-top:38px;color:#b8c9bb;font:700 9px DM,sans-serif;letter-spacing:.24em}
.final-edition{position:absolute;right:8%;bottom:32px;z-index:2;color:#d5e2d5a8;font:700 9px DM,sans-serif;letter-spacing:.2em}
.final-edition span{color:#f5a078;padding:0 8px}
@keyframes finalArtFloat{0%,100%{transform:translateY(-50%) rotate(0deg)}50%{transform:translateY(calc(-50% - 10px)) rotate(-.6deg)}}
@keyframes finalSpark{0%,100%{transform:rotate(0) scale(1);opacity:.75}50%{transform:rotate(45deg) scale(1.16);opacity:1}}
@media(max-width:900px){.final-art-section{min-height:700px;padding:82px 7% 300px;align-items:flex-start}.final-art-section .final-content{width:100%;max-width:650px}.final-art-section .final-art{width:80%;height:58%;top:auto;bottom:-4%;right:-4%;transform:none;object-position:right bottom}.final-art-section .final-bg:after{background:linear-gradient(180deg,#052f31 0%,rgba(5,47,49,.96) 34%,rgba(5,47,49,.28) 68%,rgba(5,47,49,.02) 100%)}}
@media(max-width:600px){.final-art-section{min-height:740px;padding:76px 7% 285px}.final-art-section h2{font-size:clamp(52px,13vw,72px)}.final-art-section p{font-size:15px}.final-art-section .final-art{width:104%;height:48%;right:-12%;bottom:-1%}.final-edition{right:7%;bottom:18px;font-size:8px}.final-footnote{margin-top:28px;font-size:8px}}
@media(prefers-reduced-motion:reduce){.final-art-section .final-art,.final-spark{animation:none}.final-art-section .final-cta{transition:none}}

/* Small changes so it lives inside the site. The symbols are drawn: phones show typed ones as emoji. */
svg.icon,svg.mark{display:inline-block;width:.8em;height:.8em;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;vertical-align:-.05em}
svg.mark{width:1em;height:1em;stroke-width:1.6;vertical-align:-.12em}
.dot{display:inline-block;width:.46em;height:.46em;margin:0 .3em .04em 0;vertical-align:middle;border-radius:50%;background:currentColor}
button{font:inherit;color:inherit}
/* The space its own top bar had, now under the site's. */
.editorial-nav{box-sizing:border-box;height:132px}@media(max-width:760px){.editorial-nav{height:108px}}@media(max-width:420px){.editorial-nav{height:100px}}
/* Safari draws a blurred shape inside an SVG as a flat stripe, so the ribbon's shadow is soft layers instead. */
.ribbon-shadow{filter:none;stroke-width:112;opacity:.12}.ribbon-progress{filter:none}
dialog.memory-lightbox{width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;box-sizing:border-box}dialog.memory-lightbox::backdrop{background:transparent}
@media(prefers-reduced-motion:reduce){.js-ready .reveal{opacity:1;transform:none}}`;
const storySlides = [
  [
    "assets/story/slide-1.webp",
    "Chocolate brownie sundae with rich chocolate sauce and crunchy toppings"
  ],
  [
    "assets/story/slide-2.webp",
    "Strawberry and vanilla ice cream with fresh strawberries"
  ],
  [
    "assets/story/slide-3.webp",
    "Golden mango ice cream sundae with fresh mango pieces"
  ],
  [
    "assets/story/slide-4.webp",
    "Vanilla ice cream cone with chocolate drizzle and pistachio"
  ],
  [
    "assets/story/slide-5.jpg",
    "Chocolate brownie sundae with rich chocolate sauce and nuts"
  ],
  [
    "assets/story/slide-6.jpg",
    "Strawberry and vanilla ice cream with fresh strawberries"
  ],
  [
    "assets/story/slide-7.jpg",
    "Mango ice cream sundae with fresh mango pieces"
  ],
  [
    "assets/story/slide-8.jpg",
    "Vanilla waffle cone with chocolate drizzle and pistachios"
  ]
];
const storyHTML = () => `<style>${storyStyle}</style><div class="js-ready">
<header class="hero editorial-hero" id="top"><div aria-hidden="true" class="editorial-bg"></div><div aria-hidden="true" class="editorial-shade"></div><div class="editorial-nav"></div><div class="editorial-copy"><p class="editorial-eyebrow"><i class="dot"></i> KATTUR · TIRUCHIRAPPALLI</p><h1>More than<br/>a scoop.<br/><em>A little moment
of happiness.</em></h1><p class="editorial-desc">Classic favourites, playful sundaes and little moments worth sharing.</p><a class="editorial-cta" href="#begin">Discover the feeling&nbsp;${icon("down")}</a></div></header>
<section class="intro" id="begin"><div class="reveal"><div class="eyebrow">A LITTLE PLACE. A LASTING STORY.</div><h2 class="serif">A scoop of joy.<br/>A city of memories.</h2><p>In Trichy, Seakings has been part of the little rituals that make ordinary days special. A treat after school, a family stop, a favourite flavour shared with someone you love. This is more than a story about ice cream. It is about the moments that bring people back.</p><p><strong>Our journey begins in 1977.</strong> The chapters that follow celebrate the people, flavours and memories that have shaped Seakings.</p></div><div class="intro-gallery reveal"><div class="photo-frame"><img alt="Vintage-inspired Seakings heritage artwork; illustrative, not an archival photograph" decoding="async" loading="lazy" src="assets/story/old-shop.jpg"/></div><div class="photo-frame"><img alt="Premium chocolate and vanilla ice cream sundae in a glass dessert cup" decoding="async" loading="lazy" src="assets/story/sundae.jpg"/></div><div class="photo-frame"><img alt="Seakings parlour sign concept artwork; illustrative, not a verified outlet photograph" decoding="async" loading="lazy" src="assets/story/sign.jpg"/></div></div><div aria-label="A Trichy original, established 1977" class="origin-stamp"><span class="stamp-kicker">A TRICHY ORIGINAL</span><strong>1977</strong><span class="stamp-rule"></span><span class="stamp-place">ESTABLISHED</span></div></section>
<section class="journey" id="journey"><div class="journey-head reveal"><div><div class="eyebrow" style="color:#ffb49b">THE SEAKINGS JOURNEY</div><h2 class="serif">A story that<br/>keeps unfolding.</h2></div><p>One beginning. Countless scoops. A journey shaped by flavour, familiar faces and the little traditions that make a place feel like home. Scroll along the ribbon to explore the chapters.</p></div>
<div class="ribbon-wrap"><svg aria-hidden="true" class="ribbon-svg" preserveAspectRatio="none" viewBox="0 0 1200 1500"><path class="ribbon-shadow" d="M80 90 C440 20 850 180 1080 260 S1080 480 700 500 S130 620 120 790 S720 900 1080 990 S1070 1190 720 1240 S220 1330 1000 1430"></path><path class="ribbon-base" d="M80 90 C440 20 850 180 1080 260 S1080 480 700 500 S130 620 120 790 S720 900 1080 990 S1070 1190 720 1240 S220 1330 1000 1430"></path><path class="ribbon-edge" d="M80 90 C440 20 850 180 1080 260 S1080 480 700 500 S130 620 120 790 S720 900 1080 990 S1070 1190 720 1240 S220 1330 1000 1430"></path><path class="ribbon-progress" d="M80 90 C440 20 850 180 1080 260 S1080 480 700 500 S130 620 120 790 S720 900 1080 990 S1070 1190 720 1240 S220 1330 1000 1430" id="ribbonProgress"></path></svg>
<div class="chapters">
<article class="chapter"><div class="chapter-visual reveal"><div class="photo-frame"><img alt="Vintage-style Seakings ice cream parlour storefront, evoking the brand’s early beginnings" decoding="async" loading="lazy" src="assets/story/old-storefront.jpg"/></div><div class="photo-frame"><img alt="Nostalgic close-up of an old-fashioned ice cream counter detail" decoding="async" loading="lazy" src="assets/story/old-counter.jpg"/></div></div><div class="chapter-copy reveal"><div class="eyebrow">CHAPTER 01 · THE BEGINNING</div><div class="chapter-num">1977</div><h3>A sweet beginning in Trichy.</h3><p>Seakings begins its journey in Tiruchirappalli in 1977. A simple love for ice cream becomes the starting point of a story built around flavour, hospitality and shared happiness.</p></div></article>
<article class="chapter"><div class="chapter-visual reveal"><div class="photo-frame"><img alt="Photorealistic close-up of strawberry gelato being scooped by hand" decoding="async" loading="lazy" src="assets/story/scooping.jpg"/></div><div class="photo-frame"><img alt="Rich chocolate and vanilla sundae topped with cream and a cherry" decoding="async" loading="lazy" src="assets/story/cherry-sundae.jpg"/></div></div><div class="chapter-copy reveal"><div class="eyebrow">CHAPTER 02 · THE CRAFT</div><div class="chapter-num">The years</div><h3>Finding the favourites.</h3><p>The story is carried forward through the flavours people return for: classic scoops, generous sundaes, faloodas and new combinations. This chapter celebrates the craft and creativity behind every memorable dessert.</p></div></article>
<article class="chapter"><div class="chapter-visual reveal"><div class="photo-frame"><img alt="Family sharing ice cream together at a café table" decoding="async" loading="lazy" src="assets/story/family-table.jpg"/></div><div class="photo-frame"><img alt="Friends enjoying ice cream together in a warm café setting" decoding="async" loading="lazy" src="assets/story/friends-table.jpg"/></div></div><div class="chapter-copy reveal"><div class="eyebrow">CHAPTER 03 · THE COMMUNITY</div><div class="chapter-num">Generations</div><h3>A place for little traditions.</h3><p>From after-school treats to family outings and spontaneous catch-ups, the sweetest memories are the ones we share. Seakings celebrates every customer who has made it part of their day in Trichy.</p></div></article>
<article class="chapter"><div class="chapter-visual reveal"><div class="photo-frame"><img alt="Warm contemporary ice cream parlour interior with inviting seating" decoding="async" loading="lazy" src="assets/story/parlour.jpg"/></div><div class="photo-frame"><img alt="Chocolate milkshake topped with whipped cream and dessert toppings" decoding="async" loading="lazy" src="assets/story/milkshake-small.jpg"/></div></div><div class="chapter-copy reveal"><div class="eyebrow">CHAPTER 04 · TODAY &amp; BEYOND</div><div class="chapter-num">Today</div><h3>Still making room for joy.</h3><p>Today, Seakings brings together classic cravings and fresh ways to enjoy dessert. The story continues with every scoop, every visit and every new memory waiting to happen.</p></div></article>
</div></div><div class="chapter-note"></div></section>
<section class="craft"><div class="craft-photo reveal craft-slideshow" role="group" aria-label="A rotating showcase of Seakings ice cream creations">
<img class="craft-slide is-active" alt="Chocolate brownie sundae with rich chocolate sauce and crunchy toppings" decoding="async" loading="lazy" src="assets/story/slide-1.webp">
<img class="craft-slide" alt="Strawberry and vanilla ice cream with fresh strawberries" decoding="async">
</div><div class="reveal"><div class="eyebrow">THE ART OF EVERY SCOOP</div><h2 class="serif">Made for the moments that matter.</h2><p>Whether it is a timeless classic or an indulgent creation, every visit should feel like a small celebration. Explore the things that make a Seakings moment special.</p><div class="values"><div class="value"><div><svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/></svg></div><b>Rich &amp; creamy</b><span>Comforting textures and satisfying flavours.</span></div><div class="value"><div><svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12V4m0 8 6.9-4M12 12l6.9 4M12 12v8m0-8-6.9 4M12 12 5.1 8"/><g fill="currentColor" stroke="none"><circle cx="12" cy="4" r="2"/><circle cx="18.9" cy="8" r="2"/><circle cx="18.9" cy="16" r="2"/><circle cx="12" cy="20" r="2"/><circle cx="5.1" cy="16" r="2"/><circle cx="5.1" cy="8" r="2"/></g></svg></div><b>Made to explore</b><span>Classics, specials, sundaes and more.</span></div><div class="value"><div><svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S3.5 14.5 3.5 8.8A4.5 4.5 0 0 1 12 6.8a4.5 4.5 0 0 1 8.5 2C20.5 14.5 12 20 12 20Z"/></svg></div><b>Made to share</b><span>A happy stop for friends and families.</span></div></div></div></section>
<section class="flavours" id="flavours"><div class="flavour-head reveal"><div><div class="eyebrow">THE SEAKINGS EXPERIENCE</div><h2 class="serif">Flavours that<br/>tell our story.</h2></div><p>Some flavours bring back memories. Others make new ones. From nostalgic classics to indulgent creations, every Seakings favourite has a little story of its own — waiting to be discovered, one spoonful at a time.</p></div><div class="flavour-grid">
<article class="flavour-card reveal" style="--tile:#f4cfd0"><div class="image"><img alt="Layered strawberry falooda with strawberries, vermicelli, jelly and ice cream" decoding="async" loading="lazy" src="assets/story/strawberry-falooda.jpg"/></div><div class="flavour-copy"><h3><small>THE CLASSICS</small>Strawberry Falooda</h3><p>A beautiful tangle of textures and colour. Fruity strawberry sweetness meets silky layers, delicate falooda strands and a cool, creamy finish — a timeless favourite that feels like a celebration in every spoonful.</p></div></article>
<article class="flavour-card reveal" style="--tile:#f3d1b5"><div class="image"><img alt="Chocolate brownie sundae with chocolate ice cream, brownie pieces and chocolate sauce" decoding="async" loading="lazy" src="assets/story/chocolate-factory.jpg"/></div><div class="flavour-copy"><h3><small>OUR SPECIALS</small>Chocolate Factory</h3><p>For the days when a little chocolate simply is not enough. Deep cocoa notes, soft brownie bites and generous chocolate sauce come together in a wonderfully indulgent creation made for slow, happy spoonfuls.</p></div></article>
<article class="flavour-card reveal" style="--tile:#f6dfa5"><div class="image"><img alt="Chocolate ice cream sundae topped with whipped cream, cherry and wafer" decoding="async" loading="lazy" src="assets/story/chocolate-sundae.jpg"/></div><div class="flavour-copy"><h3><small>THE INDULGENCES</small>Chocolate Sundae</h3><p>A classic dessert with all the charm of an occasion. Smooth chocolate ice cream, luscious chocolate drizzle and a cloud of cream create a rich, satisfying treat, finished with a cherry on top.</p></div></article>
<article class="flavour-card reveal" style="--tile:#d7e9df"><div class="image"><img alt="Fresh fruit salad served with a scoop of vanilla ice cream" decoding="async" loading="lazy" src="assets/story/fruit-salad.jpg"/></div><div class="flavour-copy"><h3><small>FRESH FAVOURITES</small>Fruit Salad with Ice Cream</h3><p>A refreshing medley of nature’s colours, brought together with a cool, creamy scoop. Juicy fruit, gentle sweetness and contrasting textures make this a bright, feel-good indulgence from the first bite to the last.</p></div></article>
<article class="flavour-card reveal" style="--tile:#d9e8e3"><div class="image"><img alt="Thick chocolate milkshake topped with whipped cream and chocolate shavings" decoding="async" loading="lazy" src="assets/story/chocolate-milkshake.jpg"/></div><div class="flavour-copy"><h3><small>THE COOLERS</small>Chocolate Milkshake</h3><p>Thick, chilled and wonderfully chocolatey. Every sip brings together a smooth, creamy texture and the comforting depth of chocolate — the perfect companion for warm afternoons and unhurried conversations.</p></div></article>
<article class="flavour-card reveal" style="--tile:#e7e1ce"><div class="image"><img alt="Chocolate chip cookie ice cream sandwich with vanilla ice cream filling" decoding="async" loading="lazy" src="assets/story/ice-cream-sandwich.jpg"/></div><div class="flavour-copy"><h3><small>THE CLASSICS</small>Ice Cream Sandwich</h3><p>A playful meeting of two much-loved treats. Soft, chocolate-studded cookies embrace a generous layer of cool, creamy ice cream, creating a delightful contrast of textures in every delicious bite.</p></div></article>
</div></section>
<section class="memory"><div class="memory-collage reveal">
<button class="memory-photo" type="button" aria-label="View family sharing ice cream"><img alt="A family sharing ice cream and a happy moment together at a Seakings-style café" decoding="async" loading="lazy" src="assets/story/moments-family.jpg"/><span class="memory-photo-caption">Little moments, lasting memories</span></button>
<button class="memory-photo" type="button" aria-label="View friends enjoying desserts together"><img alt="Friends laughing and enjoying falooda, sundaes and ice cream together" decoding="async" loading="lazy" src="assets/story/moments-friends.jpg"/><span class="memory-photo-caption">Good times are better shared</span></button>
</div><div class="memory-copy reveal"><div class="eyebrow">MORE THAN A DESSERT</div><h2 class="serif">The sweetest things are the moments we share.</h2><p>It is the familiar faces, the after-school treats, the family outings and the spontaneous plans that turn a place into a tradition. Seakings is grateful to be part of those moments in Trichy.</p></div></section>
<section class="final final-art-section" id="visit"><div class="final-bg" aria-hidden="true"><img class="final-art" src="assets/story/next-scoop.png" alt="" /></div><div class="final-content reveal"><div class="final-kicker"><span class="final-spark"><svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/></svg></span><span class="eyebrow" style="color:#ffb49b">THE STORY IS STILL UNFOLDING</span><span class="final-rule"></span></div><h2 class="serif">Here’s to the<br><em>next scoop.</em></h2><p>Some moments deserve one more spoonful.<br>Come be part of the Seakings story.</p><a class="pill final-cta" href="#flavours">Discover the flavours <span aria-hidden="true">${icon("out")}</span></a><div class="final-footnote">A LITTLE JOY, SHARED SINCE 1977</div></div><div class="final-edition" aria-hidden="true">SEAKINGS <span><svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/></svg></span> TRICHY</div></section>
</div><dialog class="memory-lightbox" aria-label="Expanded memory photograph"><button class="memory-lightbox-close" type="button" aria-label="Close photograph">${icon("close")}</button><img alt=""></dialog>`;
function openStory(host) {
  const page = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  page.innerHTML = storyHTML();
  const all = (s) => page.querySelectorAll(s), one = (s) => page.querySelector(s);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Parts rise in once, as they come into view.
  const seen = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("visible");
        seen.unobserve(e.target);
      }),
    { threshold: 0.12 },
  );
  all(".reveal").forEach((el) => seen.observe(el));

  // The orange line follows the scroll along the ribbon. Measured at most once a frame.
  const line = one("#ribbonProgress"), ribbon = one(".ribbon-wrap"), length = line.getTotalLength();
  line.style.strokeDasharray = length;
  let frame = 0;
  const drawLine = () => {
    frame = 0;
    const r = ribbon.getBoundingClientRect(), start = innerHeight * 0.88, end = -innerHeight * 0.12;
    line.style.strokeDashoffset = length * (1 - Math.max(0, Math.min(1, (start - r.top) / (r.height + start - end))));
  };
  const moved = () => (frame ||= requestAnimationFrame(drawLine));
  addEventListener("scroll", moved, { passive: true });
  addEventListener("resize", moved);
  drawLine();

  // A new dessert every 3 seconds, only while it is on screen and nobody is pointing at it.
  const show = one(".craft-slideshow"), slides = [...all(".craft-slide")];
  let at = 0, paused = false, onScreen = false;
  const watching = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting));
  watching.observe(show);
  const timer = setInterval(() => {
    if (paused || !onScreen || document.hidden || calm) return;
    const next = (at + 1) % storySlides.length, [src, alt] = storySlides[next], ready = new Image();
    ready.onload = () => {
      const into = slides[1 - (at % 2)];
      Object.assign(into, { src, alt });
      into.classList.add("is-active");
      slides[at % 2].classList.remove("is-active");
      at = next;
    };
    ready.src = src;
  }, 3000);
  show.addEventListener("mouseenter", () => (paused = true));
  show.addEventListener("mouseleave", () => (paused = false));

  // Tap a photo to see it large. Escape, the cross or a tap outside closes it.
  const large = one(".memory-lightbox"), photo = large.querySelector("img");
  const close = () => {
    large.classList.remove("open");
    large.close();
  };
  large.addEventListener("cancel", () => large.classList.remove("open"));
  page.addEventListener("click", (e) => {
    const small = e.target.closest(".memory-photo")?.querySelector("img"), a = e.target.closest('a[href^="#"]');
    if (small) {
      Object.assign(photo, { src: small.src, alt: small.alt });
      large.showModal();
      large.classList.add("open");
    } else if (e.target === large || e.target.closest(".memory-lightbox-close")) close();
    else if (a) {
      // These go to a place on this page. The address must not change, because the site opens pages by it.
      e.preventDefault();
      one(a.getAttribute("href")).scrollIntoView({ behavior: calm ? "instant" : "smooth" });
    }
  });
  // Call this when leaving the page.
  return () => {
    seen.disconnect();
    watching.disconnect();
    clearInterval(timer);
    removeEventListener("scroll", moved);
    removeEventListener("resize", moved);
    if (large.open) large.close();
  };
}
