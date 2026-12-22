// THE DALWADI FOUNDATION - landing stage: intro timeline + pillar interactions.
// The cursor turn (left/right, plus the moving glare) lives in the hover pass below.
// Because the tower button is pointer-events:none (so the revealed panel buttons stay
// clickable and shimmer), desktop hover is detected geometrically by which column the
// cursor is over.
//
// View Transitions note: module scripts run once, so init() is (re)run on every
// 'astro:page-load'. A per-instance data flag stops double-init, and an AbortController
// tears down window/document listeners before each re-init so they never accumulate.
(function(){
  "use strict";
  var controller: AbortController | null = null;

  function init(){
    var app = document.getElementById('app');
    if (!app) return;                                   // not the homepage
    if (app.getAttribute('data-staged') === '1') return; // already wired this instance
    app.setAttribute('data-staged', '1');

    // First genuine page load vs. an in-site slide. The nav script sets
    // window.__dalwadiClientNav on the first client navigation; if that has happened,
    // we arrived here by sliding, so skip the splash and show the settled layout.
    var firstLoad = !(window as any).__dalwadiClientNav;

    if (controller) controller.abort();
    controller = new AbortController();
    var signal = controller.signal;

    var towersWrap = document.getElementById('towers');
    var towers = Array.prototype.slice.call(document.querySelectorAll('.tower'));
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Use any-hover/any-pointer (not the primary pointer): a laptop with a touchpad or mouse is
    // hover-capable even if it also has a touchscreen. Chromium reports touch as the PRIMARY pointer
    // on such laptops, so the old "(hover: hover) and (pointer: fine)" wrongly fell back to taps.
    var hoverCapable = window.matchMedia('(any-hover: hover) and (any-pointer: fine)').matches;
    // Touch presence is separate from hover capability. Phones and tablets (incl. iPads, which now
    // report any-hover/any-pointer because they support a stylus or trackpad) still need tap-to-open
    // even though they read as hover-capable. maxTouchPoints is the reliable signal for a touchscreen.
    var touchCapable = (navigator.maxTouchPoints > 0) || ('ontouchstart' in window);
    function isPhone(){ return window.matchMedia('(max-width: 560px)').matches; }

    // ---- intro ----
    if (!firstLoad){
      app.classList.remove('is-intro');
      app.classList.add('no-splash', 'is-settled', 'is-revealed');
    } else if (reduce){
      app.classList.remove('is-intro');
      app.classList.add('is-settled', 'is-revealed');
    } else {
      var HOLD = 1100, GAP = 450;
      requestAnimationFrame(function(){
        setTimeout(function(){
          app.classList.remove('is-intro'); app.classList.add('is-settled');
          setTimeout(function(){ app.classList.add('is-revealed'); }, GAP);
        }, HOLD);
      });
    }

    // ---- centered card (phones) ----
    var veilEl = document.getElementById('pick-veil');
    var modalEl = document.getElementById('pillar-modal');
    var modalContent = document.getElementById('pillar-modal-content');
    // While the card or an impact page is open, everything behind it is inert: Tab and screen
    // readers cannot wander into it. `keep` lists the parts that stay usable.
    function setBehind(off: boolean, keep: any[]){
      var parts = [document.querySelector('.skip')].concat(Array.prototype.slice.call(app!.children));
      parts.forEach(function(el: any){ if (el) el.toggleAttribute('inert', off && keep.indexOf(el) < 0); });
    }
    function btnOf(t: any){ return t.querySelector('.tower__btn') as HTMLElement; }
    var cardFor: any = null; // the column whose card is open
    function showModal(t: any){
      cardFor = t;
      if (veilEl) veilEl.classList.add('is-on');
      if (modalEl){
        modalEl.classList.add('is-on'); modalEl.setAttribute('aria-hidden', 'false');
        modalEl.setAttribute('aria-labelledby', 'card-' + t.getAttribute('data-pillar') + '-title');
        modalEl.scrollTop = 0; modalEl.focus({ preventScroll: true });
      }
      setBehind(true, [veilEl, modalEl]);
    }
    function hideModal(){
      if (veilEl) veilEl.classList.remove('is-on'); if (modalEl){ modalEl.classList.remove('is-on'); modalEl.setAttribute('aria-hidden', 'true'); }
      if (!cardFor) return;
      var t = cardFor; cardFor = null;
      setBehind(false, []); btnOf(t).focus({ preventScroll: true }); // back to where the visitor was
    }
    function fillModal(t: any){
      var panel = t.querySelector('.tower__panel'); if (!panel || !modalContent) return;
      modalContent.innerHTML = panel.innerHTML;
      // The copy gets its own ids, so no id is on the page twice.
      Array.prototype.forEach.call(modalContent.querySelectorAll('[id]'), function(el: any){ el.id = 'card-' + el.id; });
      Array.prototype.forEach.call(modalContent.querySelectorAll('[aria-labelledby]'), function(el: any){
        el.setAttribute('aria-labelledby', el.getAttribute('aria-labelledby').split(' ').map(function(id: string){ return 'card-' + id; }).join(' '));
      });
    }

    // ---- which column is showing its text, for aria-expanded and Escape ----
    // Focus alone reveals a column (CSS :focus-within) except on phones, which use the card.
    function hasFocus(t: any){ return t.contains(document.activeElement); }
    function isShown(t: any){ return t.classList.contains('is-open') || (!isPhone() && hasFocus(t) && !t.classList.contains('is-dismissed')); }
    function syncAria(){ towers.forEach(function(t: any){ btnOf(t).setAttribute('aria-expanded', String(isShown(t))); }); }
    // Raise a focused column again without moving the visitor off it.
    function dismiss(t: any){ t.classList.add('is-dismissed'); btnOf(t).focus({ preventScroll: true }); syncAria(); }
    var hushed: any = null; // column closed with Escape while the cursor is still over it

    function clearHover(){ for (var i = 0; i < towers.length; i++) towers[i].classList.remove('is-hover'); }
    function closeTowers(){
      towers.forEach(function(t: any){ t.classList.remove('is-open'); t.style.transform = ''; });
      if (towersWrap) towersWrap.classList.remove('is-solo');
      hideModal();
      syncAria();
    }
    function openTower(t: any){
      closeTowers(); t.classList.add('is-open'); syncAria();
      if (isPhone()){ fillModal(t); showModal(t); }
      else {
        if (towersWrap) towersWrap.classList.add('is-solo');
        var r = t.getBoundingClientRect();
        t.style.transform = 'translateX(' + ((window.innerWidth / 2) - (r.left + r.width / 2)).toFixed(1) + 'px)';
      }
    }

    // ---- desktop: the cursor turns each column left/right (--ry) and slides its
    //      glare (--shine); hover (which column the cursor is over) is detected by the
    //      same geometry pass - one listener, one rAF. ----
    if (hoverCapable && !reduce){
      var hraf = 0, hx = -1, hy = -1;
      var TILT_MAX = 10; // degrees of left/right turn at the screen edge (subtle)
      var setTilt = function(t: any, ry: string, shine: string){ t.style.setProperty('--ry', ry); t.style.setProperty('--shine', shine); };
      var restTilt = function(){ for (var k = 0; k < towers.length; k++) setTilt(towers[k], '-10deg', '50%'); };
      var hoverTest = function(){
        hraf = 0;
        if (!app!.classList.contains('is-revealed') || app!.classList.contains('is-intro') || app!.classList.contains('is-impact')){ clearHover(); restTilt(); return; }
        var halfW = (window.innerWidth / 2) || 1, hit: any = null;
        for (var i = 0; i < towers.length; i++){
          var r = towers[i].getBoundingClientRect();
          var nx = (hx - (r.left + r.width / 2)) / halfW; if (nx > 1) nx = 1; if (nx < -1) nx = -1;
          setTilt(towers[i], (nx * TILT_MAX).toFixed(2) + 'deg', (50 + nx * 38).toFixed(1) + '%');
          // exclude the bottom strip so hovering the nav bar doesn't sink a column
          if (hx >= r.left && hx <= r.right && hy >= r.top && hy <= r.bottom - 72){ hit = towers[i]; }
        }
        if (hit !== hushed) hushed = null;
        for (var j = 0; j < towers.length; j++) towers[j].classList.toggle('is-hover', towers[j] === hit && hit !== hushed);
      };
      window.addEventListener('pointermove', function(e){ hx = e.clientX; hy = e.clientY; if (!hraf) hraf = requestAnimationFrame(hoverTest); }, { passive: true, signal: signal });
      document.addEventListener('mouseleave', function(){ clearHover(); restTilt(); }, { signal: signal });
    }

    // ---- touch / phone: tap a column to lift it + show the centered card ----
    function towerAtX(x: number){
      for (var i = 0; i < towers.length; i++){ var r = towers[i].getBoundingClientRect(); if (x >= r.left - 6 && x <= r.right + 6) return towers[i]; }
      return null;
    }
    // Attach tap-to-open on any touch device, on non-hover devices, and for reduced-motion users
    // (who skip the hover pass above) - i.e. everyone EXCEPT a hover-only desktop, which stays
    // hover-only. openTower() shows the centered modal card when isPhone(), the panel otherwise.
    if (touchCapable || !hoverCapable || reduce){
      app.addEventListener('click', function(e: any){
        if (!app!.classList.contains('is-revealed')) return;
        if (e.target.closest('.pillar-modal') || e.target.closest('.foundation') || e.target.closest('.tp__actions') || e.target.closest('.tower__btn')) return;
        var t = towerAtX(e.clientX), within = false;
        if (t){ var r = t.getBoundingClientRect(); within = e.clientY >= r.top && e.clientY <= r.bottom; }
        if (t && within){ t.classList.contains('is-open') ? closeTowers() : openTower(t); }
        else closeTowers();
      }, { signal: signal });
    }

    // ---- impact subpage: a pillar's "Our impact" button flies the others out, centers this
    //      pillar, and reveals an editable spread of cards (filled from this pillar). ----
    var impactEl = document.getElementById('impact');
    var impactClose = document.getElementById('impact-close');
    function towerByKey(k: string){ for (var i = 0; i < towers.length; i++){ if (towers[i].getAttribute('data-pillar') === k) return towers[i]; } return null; }
    function closeImpact(byKey: boolean){
      if (!app!.classList.contains('is-impact')) return;
      var from = towerByKey(app!.getAttribute('data-impact') || '');
      setBehind(false, []);
      // Put focus back where the visitor left off, before the panel hides. From the keyboard that
      // is the "Our impact" button. After a click or tap it is the column, kept raised.
      if (from){
        if (byKey && !isPhone()) from.querySelector('.impact-btn').focus({ preventScroll: true });
        else { from.classList.add('is-dismissed'); btnOf(from).focus({ preventScroll: true }); }
      }
      app!.classList.remove('is-impact'); app!.removeAttribute('data-impact');
      towers.forEach(function(t: any){ t.classList.remove('is-impact-active', 'fly-l', 'fly-r'); t.style.transform = ''; });
      if (impactEl) impactEl.setAttribute('aria-hidden', 'true');
      syncAria();
    }
    function openImpact(key: string){
      var active = towerByKey(key); if (!active) return;
      closeTowers();
      var ai = towers.indexOf(active);
      towers.forEach(function(t: any, i: number){
        t.classList.remove('is-impact-active', 'fly-l', 'fly-r'); t.style.transform = '';
        if (t === active) t.classList.add('is-impact-active');
        else t.classList.add(i < ai ? 'fly-l' : 'fly-r');
      });
      if (!isPhone()){
        var r = active.getBoundingClientRect();
        active.style.transform = 'translateX(' + ((window.innerWidth / 2) - (r.left + r.width / 2)).toFixed(1) + 'px)';
      }
      var panel = active.querySelector('.tower__panel');
      var titleEl = document.getElementById('impact-title');
      var bodyEl = document.getElementById('impact-body');
      var cardsEl = document.getElementById('impact-cards');
      var t1 = panel && panel.querySelector('.tp__title');
      var b1 = panel && panel.querySelector('.tp__body');
      if (titleEl) titleEl.textContent = (t1 && t1.textContent) || '';
      if (bodyEl){
        var plain = b1 ? b1.cloneNode(true) as HTMLElement : null; // without the hidden new-tab notes
        if (plain) Array.prototype.forEach.call(plain.querySelectorAll('.sr-only'), function(n: any){ n.remove(); });
        bodyEl.textContent = (plain && plain.textContent) || '';
      }
      var holder = active.querySelector('.tower__impact');
      if (cardsEl){
        cardsEl.innerHTML = holder ? holder.innerHTML : '';
        // Read out as a list with a count. An empty list would be an error, so no role then.
        if (cardsEl.children.length) cardsEl.setAttribute('role', 'list'); else cardsEl.removeAttribute('role');
        Array.prototype.forEach.call(cardsEl.children, function(c: any, i: number){ c.setAttribute('role', 'listitem'); c.style.setProperty('--k', String(i)); });
      }
      app!.classList.add('is-impact'); app!.setAttribute('data-impact', key);
      if (impactEl){
        impactEl.setAttribute('aria-hidden', 'false'); impactEl.scrollTop = 0;
        impactEl.focus({ preventScroll: true });
        // The nav bar stays on screen and usable; the columns and announcement behind do not.
        setBehind(true, [impactEl, app!.querySelector('.foundation')]);
      }
    }
    // A click made with the keyboard has detail 0.
    if (impactClose) impactClose.addEventListener('click', function(e){ closeImpact(e.detail === 0); }, { signal: signal });
    document.addEventListener('click', function(e: any){
      var btn = e.target && e.target.closest ? e.target.closest('[data-impact-open]') : null;
      if (!btn) return;
      e.preventDefault();
      openImpact(btn.getAttribute('data-impact-open'));
    }, { signal: signal });

    // ---- keyboard and screen readers (CSS :focus-within drives the sink) ----
    // The column buttons ignore the pointer (see the top of this file), so a click on one always
    // comes from a key press or a screen reader.
    towers.forEach(function(t: any){
      var focusedAt = 0;
      t.addEventListener('focusin', function(e: any){
        if (!t.contains(e.relatedTarget)) focusedAt = Date.now();
        // A column opened by touch hides the others, so close it before focus lands on one of them.
        if (!t.classList.contains('is-open') && towersWrap && towersWrap.classList.contains('is-solo')) closeTowers();
        syncAria();
      }, { signal: signal });
      t.addEventListener('focusout', function(e: any){
        if (t.contains(e.relatedTarget)) return;
        t.classList.remove('is-dismissed'); syncAria();
      }, { signal: signal });
      btnOf(t).addEventListener('click', function(){
        if (!app!.classList.contains('is-revealed')) return;
        if (isPhone()){ openTower(t); return; }
        if (!isShown(t)){ t.classList.remove('is-dismissed'); btnOf(t).focus({ preventScroll: true }); syncAria(); return; }
        // Some screen readers focus and press in one go: that means "open", not "open then close".
        if (Date.now() - focusedAt < 400) return;
        closeTowers(); dismiss(t);
      }, { signal: signal });
    });
    var closeBtn = document.getElementById('pillar-modal-close');
    if (closeBtn) closeBtn.addEventListener('click', closeTowers, { signal: signal });
    document.addEventListener('keydown', function(e){
      if (e.key !== 'Escape') return;
      if (app!.classList.contains('is-impact')){ closeImpact(true); return; }
      hushed = towers.filter(function(t: any){ return t.classList.contains('is-hover'); })[0] || null;
      var card = cardFor, focused = towers.filter(hasFocus)[0];
      clearHover(); closeTowers();
      if (focused && !card && !isPhone()) dismiss(focused);
    }, { signal: signal });
  }

  if (!(window as any).__stageWired){ (window as any).__stageWired = true; document.addEventListener('astro:page-load', init); }
  init(); // also run for the navigation that introduced this script (guarded by data-staged)
})();
