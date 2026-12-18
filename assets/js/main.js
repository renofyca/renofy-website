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

  /* ---------- magnetic buttons (desktop only) ---------- */
  if(finePointer && !prefersReduced){
    document.querySelectorAll('.magnetic').forEach(function(btn){
      btn.addEventListener('mousemove',function(e){
        var r = btn.getBoundingClientRect();
        var x = e.clientX - r.left - r.width/2;
        var y = e.clientY - r.top - r.height/2;
        btn.style.transform = 'scale(1.06) rotate(-1deg)'; /* Mii Boba button hover, not magnetic drift */
      });
      btn.addEventListener('mouseleave',function(){ btn.style.transform=''; });
    });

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

/* ---------- construction cursor: builder's pencil ----------
   Desktop fine-pointer only; disabled for touch + reduced motion.
   Native cursor is never hidden. To turn it off permanently:
   localStorage.setItem('renofy-cursor','off') — or just ask Muse. */
(function(){
  if(!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try{ if(localStorage.getItem('renofy-cursor')==='off') return; }catch(e){}

  var cur=document.createElement('div');
  cur.id='reno-cursor'; cur.setAttribute('aria-hidden','true');
  cur.innerHTML='<span class="rc-halo"></span><span class="rc-pencil"></span><span class="rc-label"></span>';
  document.body.appendChild(cur);
  var label=cur.querySelector('.rc-label');

  /* faint pencil-line trail on a capped canvas */
  var cv=document.createElement('canvas'); cv.id='reno-trail';
  cv.setAttribute('aria-hidden','true');
  document.body.appendChild(cv);
  var ctx=cv.getContext('2d');
  function sizeCanvas(){ cv.width=window.innerWidth; cv.height=window.innerHeight; }
  sizeCanvas(); window.addEventListener('resize',sizeCanvas);
  var pts=[], trailRaf=null;
  function drawTrail(now){
    ctx.clearRect(0,0,cv.width,cv.height);
    pts=pts.filter(function(p){ return now-p.t<900; });
    ctx.lineWidth=1.6; ctx.lineCap='round'; ctx.lineJoin='round';
    for(var i=1;i<pts.length;i++){
      var a=pts[i-1], b=pts[i], age=(now-b.t)/900;
      ctx.strokeStyle='rgba(190,200,205,'+(0.38*(1-age)).toFixed(3)+')';
      ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
    }
    trailRaf=pts.length?requestAnimationFrame(drawTrail):null;
    if(!pts.length) ctx.clearRect(0,0,cv.width,cv.height);
  }

  var tx=-100,ty=-100,x=-100,y=-100,shown=false,raf=null;
  function loop(){
    x+=(tx-x)*0.3; y+=(ty-y)*0.3;
    cur.style.transform='translate('+(x-22)+'px,'+(y-22)+'px)';
    if(Math.abs(tx-x)>0.4||Math.abs(ty-y)>0.4){ raf=requestAnimationFrame(loop); }
    else{ raf=null; }
  }
  function kick(){ if(!raf) raf=requestAnimationFrame(loop); }

  document.addEventListener('mousemove',function(e){
    tx=e.clientX; ty=e.clientY;
    if(!shown){ shown=true; x=tx; y=ty; cur.style.opacity='1'; pts=[]; }
    kick();
    var last=pts[pts.length-1];
    if(!last || Math.abs(tx-last.x)+Math.abs(ty-last.y)>3){
      pts.push({x:tx,y:ty,t:performance.now()});
      if(pts.length>90) pts.shift();
      if(!trailRaf) trailRaf=requestAnimationFrame(drawTrail);
    }
    var t=e.target;
    var field=t.closest&&t.closest('input,textarea,select,[contenteditable]');
    cur.style.opacity=field?'0':'1';
    var walk=t.closest&&t.closest('.walk-wrap');
    var hit=t.closest&&t.closest('a,button,[role="button"],.card,.proj,.faq-q,.quiz-opt,.filters button,.chip');
    cur.classList.toggle('walk',!!walk&&!hit);
    cur.classList.toggle('lock',!!hit);
    label.textContent=walk&&!hit?'SCROLL ↓':'';
  },{passive:true});
  document.addEventListener('mousedown',function(){cur.classList.add('down');});
  document.addEventListener('mouseup',function(){cur.classList.remove('down');});
  document.addEventListener('mouseleave',function(){cur.style.opacity='0';shown=false;pts=[];});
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
  });
})();
