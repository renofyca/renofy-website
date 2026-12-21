/* RENOFY — shared behaviors: reveal, counters, back-to-top,
   magnetic buttons, cursor glow, live ticker, accordion,
   before/after sliders, reviews carousel, hash auto-expand. */
(function(){
  'use strict';
  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(pointer: fine)').matches;

  /* ---------- scroll reveal ---------- */
  var revealEls = document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window && !prefersReduced){
    var ro = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(e.isIntersecting){ e.target.classList.add('in'); ro.unobserve(e.target); }
      });
    },{threshold:.12,rootMargin:'0px 0px -40px 0px'});
    revealEls.forEach(function(el){ ro.observe(el); });
  } else {
    revealEls.forEach(function(el){ el.classList.add('in'); });
  }


  /* ---------- animated counters ---------- */
  var counters = document.querySelectorAll('.count[data-to]');
  function animateCount(el){
    var to = parseFloat(el.getAttribute('data-to'));
    var dec = parseInt(el.getAttribute('data-dec')||'0',10);
    var suffix = el.getAttribute('data-suffix')||'';
    var dur = 1600, t0 = null;
    function tick(t){
      if(!t0) t0 = t;
      var p = Math.min((t-t0)/dur, 1);
      var eased = 1 - Math.pow(1-p, 3);
      el.textContent = (to*eased).toFixed(dec) + suffix;
      if(p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  if('IntersectionObserver' in window && !prefersReduced){
    var co = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(e.isIntersecting){ animateCount(e.target); co.unobserve(e.target); }
      });
    },{threshold:.4});
    counters.forEach(function(el){ co.observe(el); });
  } else {
    counters.forEach(function(el){
      var to=parseFloat(el.getAttribute('data-to')),dec=parseInt(el.getAttribute('data-dec')||'0',10);
      el.textContent = to.toFixed(dec)+(el.getAttribute('data-suffix')||'');
    });
  }

  /* ---------- back to top + header handled in layout.js ---------- */
  var toTop = document.getElementById('to-top');
  if(toTop){
    window.addEventListener('scroll',function(){
      toTop.classList.toggle('show', window.scrollY > 700);
    },{passive:true});
    toTop.addEventListener('click',function(){ window.scrollTo({top:0,behavior:prefersReduced?'auto':'smooth'}); });
  }

  /* ---------- magnetic CTA buttons (desktop only) ----------
     Agency-style gentle attraction: within ~90px the nearest CTA
     leans a few px toward the pointer (max 7px, springy lerp) and
     the spirit-level cursor feels a slight pull toward its centre
     (published on window.__renoMagnetPull for the cursor loop).
     Offset rides CSS vars --mx/--my so the Mii Boba hover
     scale/rotate composes instead of fighting. Springs back on
     leave; transform-only, no layout shift, clicks stay accurate. */
  if(finePointer && !prefersReduced){
    var magBtns = Array.prototype.slice.call(
      document.querySelectorAll('.btn,.walk-cta'));
    var selEls = Array.prototype.slice.call(document.querySelectorAll(
      '.btn,.walk-cta,.nav-links a,.filters button,.seg button'));
    var mPx = -9999, mPy = -9999, mRaf = null, mDirty = false;
    var mActive = null; /* {el,ox,oy,tx,ty} */
    var mReturning = []; /* previous buttons springing back to rest */
    function mClamp(v,a,b){ return v<a?a:(v>b?b:v); }
    function mLoop(){
      mRaf = null;
      /* batch reads first, then writes — no layout thrash */
      var best = null, bestDist = 90, bestCx = 0, bestCy = 0;
      /* approach: nearest selectable within 120px -> level rotates
         toward its alignment, proportionally to proximity */
      var apDist = 120, apVert = false;
      for(var k=0;k<selEls.length;k++){
        var sr = selEls[k].getBoundingClientRect();
        if(!sr.width || sr.bottom < -100 || sr.top > innerHeight + 100) continue;
        var sex = Math.max(sr.left - mPx, 0, mPx - sr.right);
        var sey = Math.max(sr.top - mPy, 0, mPy - sr.bottom);
        var sd = Math.sqrt(sex*sex + sey*sey);
        if(sd < apDist){ apDist = sd; apVert = sr.height > sr.width*1.5; }
      }
      window.__renoApproach = apDist < 120
        ? {s:1 - apDist/120, vertical:apVert} : null;
      if(window.__renoCursorKick) window.__renoCursorKick();
      for(var i=0;i<magBtns.length;i++){
        var r = magBtns[i].getBoundingClientRect();
        if(!r.width || r.width > 420 || r.bottom < -100 || r.top > innerHeight + 100) continue; /* skip full-width submits */
        var ex = Math.max(r.left - mPx, 0, mPx - r.right);
        var ey = Math.max(r.top - mPy, 0, mPy - r.bottom);
        var d = Math.sqrt(ex*ex + ey*ey);
        if(d < bestDist){
          bestDist = d; best = magBtns[i];
          bestCx = r.left + r.width/2; bestCy = r.top + r.height/2;
        }
      }
      var settling = false;
      if(best && (!mActive || mActive.el !== best)){
        if(mActive){ mActive.tx = 0; mActive.ty = 0; mReturning.push(mActive); }
        mActive = {el:best, ox:0, oy:0, tx:0, ty:0};
        best.classList.add('magnet-on');
      }
      for(var j=mReturning.length-1;j>=0;j--){
        var rb = mReturning[j];
        rb.ox += (0 - rb.ox)*0.18; rb.oy += (0 - rb.oy)*0.18;
        if(Math.abs(rb.ox) < 0.05 && Math.abs(rb.oy) < 0.05){
          rb.el.classList.remove('magnet-on');
          rb.el.style.removeProperty('--mx');
          rb.el.style.removeProperty('--my');
          mReturning.splice(j,1);
        } else {
          rb.el.style.setProperty('--mx', rb.ox.toFixed(2)+'px');
          rb.el.style.setProperty('--my', rb.oy.toFixed(2)+'px');
          settling = true;
        }
      }
      if(mActive){
        if(best === mActive.el){
          var s = 1 - bestDist/90; /* 1 inside the button */
          var pull = 0.35 + 0.65*s;
          /* centre without current offset, so no feedback drift */
          var cx = bestCx - mActive.ox, cy = bestCy - mActive.oy;
          mActive.tx = mClamp((mPx - cx)*0.14, -7, 7) * pull;
          mActive.ty = mClamp((mPy - cy)*0.14, -7, 7) * pull;
          window.__renoMagnetPull = {x:cx + mActive.ox, y:cy + mActive.oy, s:s};
          if(window.__renoCursorKick) window.__renoCursorKick();
        } else {
          mActive.tx = 0; mActive.ty = 0;
          window.__renoMagnetPull = null;
        }
        mActive.ox += (mActive.tx - mActive.ox)*0.18;
        mActive.oy += (mActive.ty - mActive.oy)*0.18;
        if(Math.abs(mActive.tx - mActive.ox) > 0.05 ||
           Math.abs(mActive.ty - mActive.oy) > 0.05) settling = true;
        mActive.el.style.setProperty('--mx', mActive.ox.toFixed(2)+'px');
        mActive.el.style.setProperty('--my', mActive.oy.toFixed(2)+'px');
        if(!best && !settling && Math.abs(mActive.ox) < 0.05 && Math.abs(mActive.oy) < 0.05){
          mActive.el.classList.remove('magnet-on');
          mActive.el.style.removeProperty('--mx');
          mActive.el.style.removeProperty('--my');
          mActive = null;
        }
      }
      if(mDirty || settling){ mDirty = false; mRaf = requestAnimationFrame(mLoop); }
    }
    function mKick(){ mDirty = true; if(!mRaf) mRaf = requestAnimationFrame(mLoop); }
    addEventListener('mousemove', function(e){ mPx = e.clientX; mPy = e.clientY; mKick(); }, {passive:true});
    addEventListener('scroll', mKick, {passive:true});
    document.addEventListener('mouseleave', function(){ mPx = -9999; mPy = -9999; mKick(); });
  }

  if(finePointer && !prefersReduced){
    /* ambient cursor glow */
    var glow = document.createElement('div');
    glow.id = 'cursor-glow';
    document.body.appendChild(glow);
    var gx=innerWidth/2, gy=innerHeight/2, tx=gx, ty=gy;
    addEventListener('mousemove',function(e){ tx=e.clientX; ty=e.clientY; });
    (function loop(){
      gx += (tx-gx)*.08; gy += (ty-gy)*.08;
      glow.style.transform = 'translate('+(gx-170)+'px,'+(gy-170)+'px)';
      requestAnimationFrame(loop);
    })();
  }

  /* ---------- live project ticker ---------- */
  var ticker = document.getElementById('live-ticker');
  if(ticker && !prefersReduced){
    /* Floating review stack: Priya (existing) + Renofy's 3 real Google
       reviews (all 5-star, 5.0 average), summarized faithfully. */
    var gReviews = 'https://www.google.com/maps/search/?api=1&query=Renofy+50+Bowes+Rd+Concord+ON';
    function gCard(text){
      return '<a class="lt-link" href="' + gReviews + '" target="_blank" rel="noopener">' + text +
        '<span class="lt-google">See reviews on Google ↗</span></a>';
    }
    var items = [
      gCard('<b>★★★★★</b> “Flawless kitchen, zero dust.” — Priya, Vaughan'),
      gCard('<b>★★★★★</b> Main floor transformation — professional, communicative and organized; everything explained clearly. — Abhinay Kolli · Google review'),
      gCard('<b>★★★★★</b> “Definitely recommended for your upgrades, Mine turned out just as expected.” Hardwood floors + staircase with custom iron railings. — rangineni manasa · Google review'),
      gCard('<b>★★★★★</b> Salon cabinets — vision understood, attention to detail and craftsmanship, reasonable pricing, delivered on time. — Ruchi Bibra · Google review')
    ];
    var msg = ticker.querySelector('p');
    var i = 0, shown = 0, timer = null, tourInView = false;
    /* Never crowd the walkthrough: hide the review stack while the
       tour section is on screen, resume after it scrolls past. */
    var tour = document.querySelector('.walk-wrap');
    if(tour && 'IntersectionObserver' in window){
      new IntersectionObserver(function(es){
        tourInView = es[0].isIntersecting;
        ticker.classList.toggle('tour-hide', tourInView);
      },{threshold:0.04}).observe(tour);
    }
    function show(){
      if(tourInView){ timer = setTimeout(show, 1400); return; }
      msg.innerHTML = items[i % items.length];
      ticker.classList.add('show');
      i++; shown++;
      if(shown >= 8){ hide(); return; }
      timer = setTimeout(function(){ ticker.classList.remove('show'); setTimeout(show, 900); }, 5200);
    }
    function hide(){ clearTimeout(timer); ticker.classList.remove('show'); }
    ticker.querySelector('.lt-x').addEventListener('click', hide);
    ticker.addEventListener('mouseenter', function(){ clearTimeout(timer); });
    ticker.addEventListener('mouseleave', function(){
      if(shown < 8){ timer = setTimeout(function(){ ticker.classList.remove('show'); setTimeout(show, 900); }, 2500); }
    });
    setTimeout(show, 6000);
  }

  /* ---------- FAQ / generic accordion ---------- */
  document.querySelectorAll('.faq-item .faq-q').forEach(function(q){
    q.addEventListener('click', function(){
      var item = q.parentElement;
      var ans = item.querySelector('.faq-a');
      var open = item.classList.toggle('open');
      ans.style.maxHeight = open ? ans.scrollHeight + 'px' : '0px';
      q.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });

  /* ---------- expandable service details ---------- */
  document.querySelectorAll('.expandable').forEach(function(box){
    var btn = box.querySelector('.x-toggle');
    if(!btn) return;
    btn.addEventListener('click', function(){ toggleX(box); });
  });
  function toggleX(box, force){
    var body = box.querySelector('.x-body');
    var open = (typeof force === 'boolean') ? force : !box.classList.contains('open');
    box.classList.toggle('open', open);
    body.style.maxHeight = open ? body.scrollHeight + 'px' : '0px';
    var t = box.querySelector('.x-toggle .lbl');
    if(t) t.textContent = open ? 'Show less' : 'What\u2019s included';
  }
  // deep-link: #service-x or ?expand=x auto-opens + highlights
  function deepExpand(){
    var id = (location.hash||'').replace('#','') ||
             (new URLSearchParams(location.search).get('expand')||'');
    if(!id) return;
    var target = document.getElementById(id);
    if(!target) return;
    if(target.classList.contains('expandable')) toggleX(target, true);
    setTimeout(function(){
      target.scrollIntoView({behavior:prefersReduced?'auto':'smooth',block:'center'});
      target.classList.add('flash');
      setTimeout(function(){ target.classList.remove('flash'); }, 1900);
    }, 350);
  }
  if(document.readyState === 'complete') deepExpand();
  else window.addEventListener('load', deepExpand);

  /* ---------- before / after sliders ---------- */
  document.querySelectorAll('.ba').forEach(function(ba){
    var after = ba.querySelector('.ba-after');
    var afterImg = after.querySelector('img');
    var handle = ba.querySelector('.ba-handle');
    var pct = 50, dragging = false;
    function fit(){ afterImg.style.width = ba.clientWidth + 'px'; }
    function setP(p){
      pct = Math.max(2, Math.min(98, p));
      after.style.width = pct + '%';
      handle.style.left = pct + '%';
      ba.setAttribute('aria-valuenow', Math.round(pct));
    }
    function fromEvent(e){
      var r = ba.getBoundingClientRect();
      var x = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
      setP((x - r.left) / r.width * 100);
    }
    ba.addEventListener('pointerdown', function(e){ dragging = true; ba.setPointerCapture(e.pointerId); fromEvent(e); });
    ba.addEventListener('pointermove', function(e){ if(dragging) fromEvent(e); });
    ['pointerup','pointercancel','pointerleave'].forEach(function(ev){ ba.addEventListener(ev, function(){ dragging = false; }); });
    ba.addEventListener('keydown', function(e){
      if(e.key==='ArrowLeft'){ setP(pct-4); e.preventDefault(); }
      if(e.key==='ArrowRight'){ setP(pct+4); e.preventDefault(); }
    });
    window.addEventListener('resize', fit);
    fit(); setP(50);
    if(afterImg.complete) fit(); else afterImg.addEventListener('load', fit);
  });

  /* ---------- reviews carousel ---------- */
  var revWrap = document.querySelector('.rev-wrap');
  if(revWrap){
    var slides = revWrap.querySelectorAll('.rev');
    var dotsBox = revWrap.querySelector('.rev-dots');
    var cur = 0, rTimer = null;
    slides.forEach(function(_, idx){
      var d = document.createElement('button');
      d.setAttribute('aria-label','Show review '+(idx+1));
      d.addEventListener('click', function(){ go(idx); restart(); });
      dotsBox.appendChild(d);
    });
    var dots = dotsBox.querySelectorAll('button');
    function go(n){
      slides[cur].classList.remove('on'); dots[cur].classList.remove('on');
      cur = (n + slides.length) % slides.length;
      slides[cur].classList.add('on'); dots[cur].classList.add('on');
    }
    function restart(){ clearInterval(rTimer); if(!prefersReduced) rTimer = setInterval(function(){ go(cur+1); }, 6000); }
    go(0); restart();
  }

  /* ---------- project filters ---------- */
  var filters = document.querySelectorAll('.filters button');
  if(filters.length){
    filters.forEach(function(f){
      f.addEventListener('click', function(){
        filters.forEach(function(x){ x.classList.remove('on'); });
        f.classList.add('on');
        var cat = f.getAttribute('data-filter');
        document.querySelectorAll('.proj').forEach(function(p){
          var show = cat === 'all' || p.getAttribute('data-cat') === cat;
          p.classList.toggle('hide', !show);
        });
      });
    });
  }

  /* ---------- process timeline progress ---------- */
  var tProg = document.querySelector('.timeline .t-prog');
  if(tProg){
    var tl = tProg.parentElement;
    function updT(){
      var r = tl.getBoundingClientRect();
      var p = Math.max(0, Math.min(1, (innerHeight*.72 - r.top) / r.height));
      tProg.style.height = (p*100).toFixed(1)+'%';
    }
    addEventListener('scroll', updT, {passive:true});
    addEventListener('resize', updT);
    updT();
  }

  /* ---------- hero parallax ---------- */
  var heroBg = document.querySelector('.hero-bg');
  if(heroBg && !prefersReduced){
    window.addEventListener('scroll', function(){
      var y = window.scrollY;
      if(y < innerHeight * 1.2) heroBg.style.transform = 'translateY(' + (y * .28) + 'px) scale(1.05)';
    }, {passive:true});
  }
})();

/* ---------- spirit level cursor ----------
   A small builder's level follows the pointer. The bubble rests
   OFF-centre, drifting with movement, bar slightly tilted — it
   only becomes perfectly level (bubble dead-centre, bar flat,
   vial glowing) while hovering a selection: link, button, nav
   item, filter or segment. Leaving the selection, it drifts
   off-level again. Desktop fine-pointer only; disabled for
   touch + reduced motion. Native cursor is never hidden. To
   turn it off permanently: localStorage.setItem('renofy-cursor','off'). */
(function(){
  if(!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try{ if(localStorage.getItem('renofy-cursor')==='off') return; }catch(e){}

  var lvl=document.createElement('div');
  lvl.id='reno-level'; lvl.setAttribute('aria-hidden','true');
  lvl.innerHTML='<span class="ripple"></span><span class="vial"><span class="bub"></span></span>';
  document.body.appendChild(lvl);
  var bub=lvl.querySelector('.bub');

  var tx=-200,ty=-200,x=-200,y=-200,shown=false,raf=null;
  var vel=0,tilt=0,bx=0,bxv=0,lock=false,scale=1,tScale=1;
  function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
  function loop(){
    var px=x;
    /* magnetic buttons gently pull the level toward their centre */
    var pull=window.__renoMagnetPull, gx=tx, gy=ty;
    if(pull){ gx+=(pull.x-tx)*0.14*pull.s; gy+=(pull.y-ty)*0.14*pull.s; }
    x+=(gx-x)*0.24; y+=(gy-y)*0.24;
    lvl.classList.toggle('lock',lock); /* glow/level only on actual hover */
    vel=vel*0.82+(x-px)*0.18;
    var locked=lock; /* magnetic pull attracts position only; snap/centre waits for entry */
    var ap=window.__renoApproach;
    /* approach: rotate gently toward the element's alignment as
       proximity grows; enter: snap exactly horizontal (vertical
       for tall elements); away: slight resting tilt, not level */
    var align=(ap&&ap.vertical)||(locked&&ap&&ap.vertical)?90:0;
    var resting=4+clamp(vel*1.1,-9,9);
    var tiltTarget=locked?align:(ap?resting*(1-ap.s)+align*ap.s:resting);
    tilt+=(tiltTarget-tilt)*(locked?0.22:0.10);
    /* bubble rests off-centre drifting, eases toward centre on
       approach, springs dead-centre on selection lock-in */
    var drift=5+Math.sin(performance.now()/900)*2.5;
    if(ap&&!locked) drift*=1-ap.s*0.7;
    var target=locked?0:clamp(drift-vel*2.2,-10,10);
    bxv+=(target-bx)*(locked?0.26:0.08); bxv*=(locked?0.72:0.84); bx+=bxv;
    scale+=(tScale-scale)*0.16;
    lvl.style.transform='translate('+(x+14)+'px,'+(y+16)+'px) rotate('+tilt.toFixed(2)+'deg) scale('+scale.toFixed(3)+')';
    bub.style.setProperty('--bx',bx.toFixed(2)+'px');
    /* keep drifting while visible; stop when hidden */
    if(shown){ raf=requestAnimationFrame(loop); } else { raf=null; }
  }
  function kick(){ if(!raf) raf=requestAnimationFrame(loop); }
  window.__renoCursorKick=kick;

  document.addEventListener('mousemove',function(e){
    tx=e.clientX; ty=e.clientY;
    if(!shown){ shown=true; x=tx; y=ty; }
    var t=e.target;
    var field=t.closest&&t.closest('input,textarea,select,[contenteditable]');
    lvl.style.opacity=field?'0':'1';
    lock=!!(t.closest&&t.closest('a,button,[role="button"],.faq-q,.quiz-opt,.chip'));
    lvl.classList.toggle('lock',lock);
    tScale=lock?1.07:1;
    kick();
  },{passive:true});
  document.addEventListener('mouseleave',function(){lvl.style.opacity='0';shown=false;});
  /* click on a selection: subtle confirmation pulse */
  document.addEventListener('mousedown',function(e){
    var t=e.target;
    if(!(t.closest&&t.closest('a,button,[role="button"],.faq-q,.quiz-opt,.chip'))) return;
    lvl.classList.remove('confirm');
    void lvl.offsetWidth; /* restart animation */
    lvl.classList.add('confirm');
    setTimeout(function(){ lvl.classList.remove('confirm'); },400);
  },{passive:true});
})();

/* ---------- sliding selection pill (OPPEIN calculator style) ----------
   Header nav + project filters + estimator segments, site-wide.
   Pill slides to hovered/focused item, rests on the active one. */
(function(){
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.nav-links,.filters,.seg').forEach(function(group){
    var items = Array.prototype.slice.call(
      group.querySelectorAll(':scope > li > a, :scope > button'));
    if(!items.length) return;
    var pill = document.createElement('span');
    pill.className = 'slide-pill'; pill.setAttribute('aria-hidden','true');
    group.insertBefore(pill, group.firstChild);

    function active(){
      return group.querySelector('a.active,button.on') || items[0];
    }
    function move(el, instant){
      if(!el) return;
      if(instant || reduced) pill.classList.add('no-anim');
      pill.style.width = el.offsetWidth + 'px';
      pill.style.height = el.offsetHeight + 'px';
      pill.style.transform = 'translate(' + el.offsetLeft + 'px,' + el.offsetTop + 'px)';
      pill.classList.add('ready');
      items.forEach(function(it){ it.classList.toggle('pill-on', it === el); });
      if(instant || reduced) requestAnimationFrame(function(){ pill.classList.remove('no-anim'); });
    }
    items.forEach(function(it){
      it.addEventListener('mouseenter', function(){ move(it); });
      it.addEventListener('focus', function(){ move(it); });
      it.addEventListener('click', function(){ setTimeout(function(){ move(active()); }, 0); });
    });
    group.addEventListener('mouseleave', function(){ move(active()); });
    group.addEventListener('focusout', function(e){
      if(!group.contains(e.relatedTarget)) move(active());
    });
    window.addEventListener('resize', function(){ move(active(), true); });
    requestAnimationFrame(function(){ move(active(), true); });
    window.addEventListener('load', function(){ move(active(), true); });
    /* font swap changes item widths — re-align the pill exactly */
    if(document.fonts && document.fonts.ready)
      document.fonts.ready.then(function(){ move(active(), true); });
  });
})();

/* Clean-path section links: if the section is on this page, smooth-scroll
   and put the clean path in the URL instead of reloading (e.g. /house-tour) */
(function(){
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href="/house-tour"]');
    if(!a) return;
    var el = document.getElementById('house-tour');
    if(!el) return;
    e.preventDefault();
    el.scrollIntoView({behavior:'smooth', block:'start'});
    if(history.pushState) history.pushState(null, '', '/house-tour');
  });
})();
