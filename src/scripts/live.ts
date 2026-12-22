// Pull staff-edited content from the API and patch the page (font + copy + links).
// Baked HTML/CSS is the fallback, so the page is fully usable if the API is unreachable.
(function(){
  "use strict";
  function get(obj: any, path: string){ return path.split('.').reduce(function(o, k){ return (o == null ? o : o[k]); }, obj); }
  function setText(el: Element, v: any){ if (typeof v === 'string') (el as HTMLElement).textContent = v; }
  function looksHtml(s: any){ return /<[a-z][\s\S]*>/i.test(typeof s === 'string' ? s : ''); }
  function setRich(el: Element, v: any){ if (v == null) return; var s = String(v); if (looksHtml(s)) (el as HTMLElement).innerHTML = sanitizeRich(s); else (el as HTMLElement).textContent = s; }
  // Hidden words for screen readers on links that open a new tab (same as ui/Button.astro).
  function newTabNote(){ var s = document.createElement('span'); s.className = 'sr-only'; s.textContent = ' (opens in a new tab)'; return s; }
  // Pillar rich text sits under an h2, so a staff "H1" there must not be read as a page title.
  // The tags (and so the look) stay; aria-level gives screen readers the right depth.
  function setPillarRich(el: Element, v: any){
    if (v == null) return;
    setRich(el, v);
    Array.prototype.forEach.call(el.querySelectorAll('h1, h2, h3'), function(h: any){ h.setAttribute('aria-level', String(+h.tagName.charAt(1) + 2)); });
    Array.prototype.forEach.call(el.querySelectorAll('a[target="_blank"]'), function(a: any){ a.appendChild(newTabNote()); });
  }
  function setBody(el: Element, v: any){
    if (Array.isArray(v)){
      el.innerHTML = '';
      v.forEach(function(p){ if (typeof p !== 'string') return; var n = document.createElement('p'); n.textContent = p; el.appendChild(n); });
    } else if (typeof v === 'string'){
      (el as HTMLElement).innerHTML = sanitizeRich(v);
    }
  }
  function applyFont(f: any){
    if (!f || !f.stack) return;
    var fam = (f.family || '').trim();
    if (fam && fam !== 'Cormorant'){ // Cormorant comes from this site (global.css)
      var id = 'font-' + fam.replace(/\s+/g, '-');
      if (!document.getElementById(id)){
        var l = document.createElement('link'); l.id = id; l.rel = 'stylesheet';
        l.href = 'https://fonts.googleapis.com/css2?family=' + fam.replace(/\s+/g, '+') + ':wght@300;400;500;600;700&display=swap';
        document.head.appendChild(l);
      }
    }
    document.documentElement.style.setProperty('--font', f.stack);
  }
  function applyLogo(src: any){
    if (!src || typeof src !== 'string') return;
    Array.prototype.forEach.call(document.querySelectorAll('.brandmark, .foundation__logo img'), function(img){ img.setAttribute('src', src); });
    var link = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
    if (!link){ link = document.createElement('link'); link.setAttribute('rel', 'icon'); document.head.appendChild(link); }
    link.setAttribute('href', src);
  }
  // Pillar button addresses saved in the portal: web, mail or same-site paths only.
  function okHref(h: any){ return /^(https?:|mailto:|\/(?!\/))/i.test(String(h || '')); }
  function reveal(){ document.documentElement.classList.remove('content-loading'); }
  // Whitelist-sanitize staff rich text before putting it on the public page: keep only basic
  // inline tags, drop every attribute except a safe href on links. Parsed with DOMParser, whose
  // document is inert (no scripts run, no image/onerror loads fire) so parsing is itself safe.
  function sanitizeRich(html: string){
    var root = new DOMParser().parseFromString(html || '', 'text/html').body;
    if (!root) return '';
    var ok: any = { H1: 1, H2: 1, H3: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, A: 1, P: 1, BR: 1, SPAN: 1, UL: 1, OL: 1, LI: 1, DIV: 1 };
    Array.prototype.slice.call(root.querySelectorAll('*')).forEach(function(el: any){
      if (!el.parentNode) return;
      if (!ok[el.tagName]){
        while (el.firstChild) el.parentNode.insertBefore(el.firstChild, el);
        el.parentNode.removeChild(el);
        return;
      }
      Array.prototype.slice.call(el.attributes).forEach(function(at: any){
        var n = at.name.toLowerCase();
        if (el.tagName === 'A' && n === 'href'){
          if (!/^(https?:|mailto:)/i.test(at.value || '')) el.removeAttribute(at.name);
        } else {
          el.removeAttribute(at.name);
        }
      });
      if (el.tagName === 'A'){ el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
    });
    return root.innerHTML;
  }
  function readCache(){ try { return JSON.parse(localStorage.getItem('dalwadi-content') || 'null'); } catch (e) { return null; } }
  function writeCache(d: any){ try { localStorage.setItem('dalwadi-content', JSON.stringify(d)); } catch (e) {} }
  // Patch the whole page to a content object. Idempotent, so it can run with cached content first
  // (instant correct render) and again with the fresh network copy.
  function applyContent(data: any){
    if (!data) return;
    if (data.settings && data.settings.font) applyFont(data.settings.font);
    if (data.settings && data.settings.logo) applyLogo(data.settings.logo);
    // Homepage announcement bar
    var ann = document.getElementById('announce');
    if (ann){
      var an: any = data.settings && data.settings.announcement;
      var atext = an && typeof an.text === 'string' ? an.text.trim() : '';
      if (atext){
        ann.textContent = atext;
        var ahref = an && typeof an.href === 'string' ? an.href.trim() : '';
        if (ahref) ann.setAttribute('href', ahref); else ann.removeAttribute('href');
        ann.removeAttribute('hidden');
      } else {
        ann.setAttribute('hidden', '');
        ann.removeAttribute('href');
      }
    }
    // Copyright year (About / Support footer)
    var yr = String(new Date().getFullYear());
    Array.prototype.forEach.call(document.querySelectorAll('.cr-year'), function(el){ (el as HTMLElement).textContent = yr; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-c]'), function(el){
      var path = el.getAttribute('data-c'); var v = get(data, path);
      if (path.split('.').pop() === 'body') setBody(el, v); else setText(el, v);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-href]'), function(el){
      var v = get(data, el.getAttribute('data-href')); if (typeof v === 'string') el.setAttribute('href', v);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-mailto]'), function(el){
      var v = get(data, el.getAttribute('data-mailto')); if (typeof v === 'string') el.setAttribute('href', 'mailto:' + v);
    });
    // Staff-added rich text sections on the About page.
    var secBox = document.getElementById('about-sections');
    if (secBox && data.about && Array.isArray(data.about.sections)){
      secBox.innerHTML = '';
      data.about.sections.forEach(function(s: any){
        if (!s) return;
        var card = document.createElement('section'); card.className = 'about-card';
        if (s.heading){ var h = document.createElement('h2'); h.className = 'about-card__h'; h.textContent = s.heading; card.appendChild(h); }
        var body = document.createElement('div'); body.className = 'prose about-card__body';
        body.innerHTML = sanitizeRich(s.html || '');
        card.appendChild(body); secBox.appendChild(card);
      });
    }
    if (Array.isArray(data.pillars)){
      // Match each baked column to its saved pillar by the column's key, falling back to
      // its position. Position is the reliable invariant: editing a pillar's name used to
      // change its saved key, which then stopped matching the baked data-p key and left the
      // whole column (label, title, body, links) un-patched. Index keeps it working.
      var byKey: any = {}; data.pillars.forEach(function(p: any){ if (p && p.key) byKey[p.key] = p; });
      Array.prototype.forEach.call(document.querySelectorAll('.tower[data-i]'), function(tw: any){
        var p = byKey[tw.getAttribute('data-pillar')] || data.pillars[+tw.getAttribute('data-i')];
        if (!p) return;
        Array.prototype.forEach.call(tw.querySelectorAll('[data-p]'), function(el: any){
          var key = el.getAttribute('data-p').split('.').pop();
          if (key === 'body') setPillarRich(el, p.body); else setText(el, p[key]);
        });
        Array.prototype.forEach.call(tw.querySelectorAll('[data-plink]'), function(el: any){
          var parts = el.getAttribute('data-plink').split('.'); var link = p.links && p.links[+parts[1]];
          if (!link) return;
          if (parts[2] === 'href'){ if (okHref(link.href)) el.setAttribute('href', link.href); } else setText(el, link.label);
        });
        // Show every link saved in the portal: add a button for each saved link past the baked
        // ones, and drop buttons the portal no longer lists or whose address is not a web, mail
        // or same-site link. Fixed links (no data-plink, such as Dhatu) are never touched.
        // Idempotent, since applyContent runs twice (cached copy, then network).
        var acts = tw.querySelector('.tp__actions');
        if (acts && Array.isArray(p.links)){
          var have: any = {};
          Array.prototype.forEach.call(acts.querySelectorAll('a[data-plink]'), function(a: any){
            var j = +a.getAttribute('data-plink').split('.')[1];
            var l = p.links[j];
            if (!l || !okHref(l.href)) a.parentNode.removeChild(a); else have[j] = 1;
          });
          var pk = tw.getAttribute('data-pillar'); var added = false;
          p.links.forEach(function(l: any, j: number){
            if (have[j] || !l || !okHref(l.href)) return;
            var a = document.createElement('a');
            a.className = 'metal metal--sm';
            a.setAttribute('href', l.href);
            a.setAttribute('data-plink', pk + '.' + j + '.href');
            a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener noreferrer');
            var s = document.createElement('span');
            s.setAttribute('data-plink', pk + '.' + j + '.label'); s.textContent = l.label || '';
            a.appendChild(s); a.appendChild(newTabNote()); acts.appendChild(a); added = true;
          });
          // metal.ts binds the cursor highlight on page load; ask it to bind the new buttons too.
          if (added) document.dispatchEvent(new Event('metal:bind'));
        }
        // Rebuild this pillar's hidden impact cards so the impact subpage reflects edits.
        var imp = tw.querySelector('.tower__impact');
        if (imp && Array.isArray(p.impact)){
          imp.innerHTML = '';
          p.impact.forEach(function(c: any){
            if (!c) return;
            var card = document.createElement('div');
            if (c.text){
              card.className = 'icard icard--text';
              var pp = document.createElement('div'); pp.className = 'prose'; setPillarRich(pp, c.text); card.appendChild(pp);
            } else {
              card.className = 'icard';
              var st = document.createElement('span'); st.className = 'icard__stat'; st.textContent = c.stat || '';
              var lb = document.createElement('span'); lb.className = 'icard__label'; lb.textContent = c.label || '';
              card.appendChild(st); card.appendChild(lb);
            }
            imp.appendChild(card);
          });
        }
      });
      // About page: rebuild the pillar cards from the same data so they stay in sync with
      // the columns, including when a pillar is added or removed in the portal.
      var grid = document.querySelector('.pillar-grid');
      if (grid){
        grid.innerHTML = '';
        data.pillars.forEach(function(p: any){
          if (!p) return;
          var card = document.createElement('div'); card.className = 'pcard';
          var h = document.createElement('h3'); h.textContent = p.title || '';
          var b = document.createElement('div'); b.className = 'pcard__body prose'; setRich(b, p.body || '');
          card.appendChild(h); card.appendChild(b); grid.appendChild(card);
        });
      }
    }
    if (Array.isArray(data.team)){
      var tbox = document.getElementById('team');
      if (tbox){
        tbox.innerHTML = '';
        data.team.forEach(function(m: any){
          var art = document.createElement('article'); art.className = 'member';
          var ph = document.createElement('div'); ph.className = 'member__photo';
          if (m && m.photo){ var img = document.createElement('img'); img.src = m.photo; img.alt = m.name || ''; ph.appendChild(img); }
          else { var sp = document.createElement('span'); sp.className = 'member__ph'; sp.setAttribute('aria-hidden', 'true'); ph.appendChild(sp); }
          var nm = document.createElement('h3'); nm.className = 'member__name'; nm.textContent = (m && m.name) || '';
          var ti = document.createElement('p'); ti.className = 'member__title'; ti.textContent = (m && m.title) || '';
          var bi = document.createElement('div'); bi.className = 'member__bio prose'; setRich(bi, (m && m.bio) || '');
          art.appendChild(ph); art.appendChild(nm); art.appendChild(ti); art.appendChild(bi);
          tbox.appendChild(art);
        });
      }
    }
    buildImpactStrip(data.pillars || []);
  }
  // The server normally puts the saved content in the page (functions/_lib/page.js): apply it at
  // once, with no request. Without it (local dev, or the server step failed): apply the copy saved
  // by the last visit instantly, then refresh from the network. The first load uses the early fetch
  // started by the boot script in the page head, so the request overlaps with the bundle download.
  function run(){
    var w = window as any;
    var served = w.__servedContent ? w.__servedContent(document) : null;
    if (served){ w.__contentFetch = null; applyContent(served); writeCache(served); reveal(); return; }
    var cached = readCache();
    if (cached){ applyContent(cached); reveal(); }
    var p = (window as any).__contentFetch; (window as any).__contentFetch = null;
    if (!p) p = fetch('/api/content', { cache: 'no-store' }).then(function(r){ return r.ok ? r.json() : null; });
    p.then(function(data: any){ if (data){ applyContent(data); writeCache(data); } reveal(); }).catch(reveal);
  }
  // ---- About-page side galleries ----
  function shuffle(a: any[]){
    for (var i = a.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // Build one side from exactly PER tiles (photos plus silver/blue filler). The set is rendered
  // twice so the vertical scroll loops forever with no seam; PER is large enough that one set is
  // taller than the viewport, so a tile is never on screen at the same time as its duplicate.
  function buildSide(track: HTMLElement | null, tiles: any[]){
    if (!track) return;
    track.innerHTML = '';
    if (!tiles.length) return;
    var rots = tiles.map(function(){ return (Math.random() * 60 - 30).toFixed(1); });
    tiles.concat(tiles).forEach(function(t: any, i: number){
      var el: HTMLElement;
      if (t && t.type === 'photo'){
        var im = document.createElement('img');
        im.className = 'gimg'; im.loading = 'lazy'; im.alt = '';
        im.src = '/api/gallery/' + encodeURIComponent(t.id);
        el = im;
      } else {
        el = document.createElement('div'); el.className = 'gph';
      }
      el.style.setProperty('--rot', rots[i % tiles.length] + 'deg');
      track.appendChild(el);
    });
  }
  function loadGallery(){
    var left = document.getElementById('gallery-left');
    var right = document.getElementById('gallery-right');
    var strip = document.getElementById('impact-strip-track'); // contribute page wants the same speed
    if (!left && !right && !strip) return;
    fetch('/api/gallery').then(function(r){ return r.ok ? r.json() : null; }).then(function(d){
      var arr = (d && d.gallery) || [];
      var speed = d && typeof d.speed === 'number' ? d.speed : null;
      if (speed) document.documentElement.style.setProperty('--gallery-dur', speed + 's');
      if (!left && !right) return; // contribute page: we only needed the speed, no photo tracks
      var TOTAL = 30, PER = 15;
      // Real photos (capped), split evenly so the same photo never lands on both sides.
      var leftTiles: any[] = [], rightTiles: any[] = [];
      arr.slice(0, TOTAL).forEach(function(g: any, i: number){
        if (!g || !g.id) return;
        (i % 2 === 0 ? leftTiles : rightTiles).push({ type: 'photo', id: g.id });
      });
      // Pad each side to PER with filler tiles, then mix so photos and filler are interspersed.
      while (leftTiles.length < PER) leftTiles.push({ type: 'ph' });
      while (rightTiles.length < PER) rightTiles.push({ type: 'ph' });
      buildSide(left, shuffle(leftTiles));
      buildSide(right, shuffle(rightTiles));
    }).catch(function(){});
  }
  var stripPillars: any = null;
  // Re-measure the exact loop distance (where the second identical half begins) and feed it to the
  // keyframe, so the carousel repeats with no gap or jump even after the font reflows the cards.
  function measureStripShift(){
    var track = document.getElementById('impact-strip-track');
    if (!track) return;
    var per = parseInt(track.getAttribute('data-perhalf') || '0', 10);
    var first = track.children[0] as HTMLElement;
    var second = track.children[per] as HTMLElement;
    if (per > 0 && first && second){
      var s = second.offsetLeft - first.offsetLeft;
      if (s > 0) track.style.setProperty('--istrip-shift', s + 'px');
    }
  }
  // Contribute page: mirror every pillar's NUMBER cards (skip text cards) into one horizontal
  // carousel. One set is repeated until it exceeds the viewport, then that unit is duplicated, so
  // the loop is always seamless and gap-free. Shares --gallery-dur with the About gallery.
  function buildImpactStrip(pillars: any[]){
    stripPillars = pillars;
    var track = document.getElementById('impact-strip-track');
    if (!track) return; // only the contribute page has this
    var cards: any[] = [];
    (pillars || []).forEach(function(p: any){
      (p && Array.isArray(p.impact) ? p.impact : []).forEach(function(c: any){
        if (c && !c.text && (c.stat || c.label)) cards.push(c);
      });
    });
    track.innerHTML = '';
    track.style.removeProperty('--istrip-shift');
    if (!cards.length){ track.removeAttribute('data-perhalf'); return; }
    function makeCard(c: any){
      var card = document.createElement('div'); card.className = 'istrip__card';
      var s = document.createElement('span'); s.className = 'istrip__stat'; s.textContent = c.stat || '';
      var l = document.createElement('span'); l.className = 'istrip__label'; l.textContent = c.label || '';
      card.appendChild(s); card.appendChild(l); return card;
    }
    // Measure one set's width, then repeat it enough to comfortably exceed the viewport.
    for (var i = 0; i < cards.length; i++) track.appendChild(makeCard(cards[i]));
    var setW = track.scrollWidth;
    track.innerHTML = '';
    var reps = setW > 0 ? Math.max(1, Math.ceil((window.innerWidth * 1.3) / setW)) : 1;
    for (var r = 0; r < reps * 2; r++){ for (var j = 0; j < cards.length; j++) track.appendChild(makeCard(cards[j])); }
    track.setAttribute('data-perhalf', String(reps * cards.length)); // first card index of the 2nd half
    measureStripShift();
    if ((document as any).fonts && (document as any).fonts.ready){ (document as any).fonts.ready.then(measureStripShift); }
  }
  // View Transitions: modules run once, so patch on every page load (initial + nav).
  document.addEventListener('astro:page-load', run);
  document.addEventListener('astro:page-load', loadGallery);
  // Keep the Support carousel filling the viewport (and seamless) across window resizes.
  var stripResizeTimer: any;
  window.addEventListener('resize', function(){ clearTimeout(stripResizeTimer); stripResizeTimer = setTimeout(function(){ buildImpactStrip(stripPillars); }, 200); });
})();
