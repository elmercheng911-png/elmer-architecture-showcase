(function(){
  var D = window.PORTFOLIO;
  var lang = localStorage.getItem('lang') || ((navigator.language||'').toLowerCase().indexOf('zh')===0 ? 'zh' : 'en');
  var canHover = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  var MUTE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m23 9-6 6M17 9l6 6"/></svg>';
  var VIEW_BADGE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><span>—</span>';
  var all = D.films.concat(D.containers);
  var views=[], siteVisits=null, sessionFlags=Object.create(null);

  function t(o){ return lang==='zh' ? o.zh : o.en; }
  function other(o){ return lang==='zh' ? o.en : o.zh; }
  function desc(o){ return lang==='zh' ? o.dzh : o.den; }
  function dur(s){ var m=Math.floor(s/60), r=s%60; return m+':'+(r<10?'0':'')+r; }
  function el(tag, cls, html){ var e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; }

  function fetchCount(action, key){
    var url='https://abacus.jasoncameron.dev/'+action+'/elmer-architecture-showcase/'+key.replace(/[^a-zA-Z0-9_.-]/g,'');
    return Promise.resolve().then(function(){
      return fetch(url,{cache:'no-store'});
    }).then(function(response){
      if(action==='get' && response.status===404) return {value:0};
      return response.ok ? response.json() : null;
    }).then(function(data){
      var n=data==null ? null : data.value;
      return Number.isSafeInteger(n) && n>=0 ? n : null;
    }).catch(function(){ return null; });
  }
  function firstThisSession(key){
    if(sessionFlags[key]) return false;
    sessionFlags[key]=true;
    try {
      if(sessionStorage.getItem(key)!==null) return false;
      sessionStorage.setItem(key,'1');
    } catch(e){ /* Keep the page-local flag when storage is unavailable. */ }
    return true;
  }
  function formatCount(n){ return n==null ? '—' : n.toLocaleString(lang==='zh'?'zh-TW':'en-US'); }
  function renderViews(i){
    var view=views[i], n=view.count;
    var label=formatCount(n);
    if(n!=null) label+=lang==='zh' ? ' 次觀看' : (n===1 ? ' view' : ' views');
    view.label.textContent=label;
    if(i===cur) playerViewLabel.textContent=label;
  }
  function loadViews(i, action){
    var view=views[i], request=fetchCount(action,all[i].slug);
    view.request=request;
    request.then(function(n){
      if(view.request!==request) return; // A play can supersede the initial read.
      view.count=n;
      renderViews(i);
    });
  }
  function renderVisits(){
    document.getElementById('visitCounter').textContent=(lang==='zh'?'全站瀏覽人次 ':'Site visits ')+formatCount(siteVisits);
  }

  function card(p, idx){
    var b = el('button','card'); b.type='button';
    b.innerHTML = '<div class="thumb"><img loading="lazy" decoding="async" src="media/'+p.slug+'-poster.jpg" alt=""><span class="play"></span><span class="badges">'+
      (p.walk ? '<span class="badge walk">'+(lang==='zh'?'可步行':'Walkable')+'</span>' : '')+
      (p.silent ? '<span class="badge mute" title="No sound">'+MUTE_SVG+'</span>' : '')+
      '<span class="badge">'+dur(p.dur)+'</span><span class="badge views">'+VIEW_BADGE+'</span></span></div><div class="meta"><h3></h3><p class="alt-name"></p><p class="d"></p></div>';
    b.querySelector('img').alt = p.zh + ' / ' + p.en;
    b.dataset.idx = idx;
    views[idx]={label:b.querySelector('.views span')};
    if (canHover){
      var v;
      b.addEventListener('mouseenter', function(){
        if(!v){ v=document.createElement('video'); v.muted=true; v.loop=true; v.playsInline=true; v.preload='auto'; v.src='media/'+p.slug+'-teaser.mp4'; b.querySelector('.thumb').insertBefore(v, b.querySelector('.play')); }
        var pr=v.play(); if(pr&&pr.catch) pr.catch(function(){});
        b.classList.add('playing');
      });
      b.addEventListener('mouseleave', function(){ if(v){ v.pause(); } b.classList.remove('playing'); });
    }
    b.addEventListener('click', function(){ openPlayer(idx); });
    return b;
  }

  function renderGrids(){
    var fg=document.getElementById('filmGrid'), cg=document.getElementById('containerGrid');
    fg.innerHTML=''; cg.innerHTML='';
    D.films.forEach(function(p,i){ fg.appendChild(card(p,i)); });
    D.containers.forEach(function(p,i){ cg.appendChild(card(p,D.films.length+i)); });
    fillText();
  }
  function fillText(){
    document.querySelectorAll('.card').forEach(function(b){
      var p=all[+b.dataset.idx];
      b.querySelector('h3').textContent=t(p);
      b.querySelector('.alt-name').textContent=other(p);
      b.querySelector('.d').textContent=desc(p);
      renderViews(+b.dataset.idx);
      b.setAttribute('aria-label', t(p));
    });
    var g=document.getElementById('gallery'); g.innerHTML='';
    var groups=[['container','10 款貨櫃屋設計圖稿','10 container house design boards'],['chouse','20 款貨櫃屋概念渲染','20 container house concept renders']];
    groups.forEach(function(gr){
      g.appendChild(el('p','gallery-group', lang==='zh'?gr[1]:gr[2]));
      D.designs.forEach(function(d,i){
        if(d[0].indexOf(gr[0]+'-')!==0) return;
        var b=el('button'); b.type='button';
        b.innerHTML='<img loading="lazy" decoding="async" src="boards/'+d[0]+'-thumb.jpg" alt=""><span></span>';
        b.querySelector('img').alt=d[1]+' / '+d[2];
        b.querySelector('span').textContent=lang==='zh'?d[1]:d[2];
        b.addEventListener('click',function(){ openLB(i); });
        g.appendChild(b);
      });
    });
  }

  function applyLang(){
    document.documentElement.lang = lang==='zh' ? 'zh-Hant' : 'en';
    document.querySelectorAll('[data-zh]').forEach(function(e){ e.textContent = e.dataset[lang]; });
    document.getElementById('langBtn').textContent = lang==='zh' ? 'EN' : '中文';
    document.title = lang==='zh' ? 'Elmer Cheng｜建築概念影像' : 'Elmer Cheng | Architectural Concept Films';
    fillText(); heroCaption(); renderVisits();
    if(!player.hidden) setPlayerText();
    if(!lb.hidden) setLB();
  }
  document.getElementById('langBtn').addEventListener('click', function(){
    lang = lang==='zh' ? 'en' : 'zh'; localStorage.setItem('lang', lang); applyLang();
  });

  /* hero: cycle teasers */
  var heroList=['curved-cafe','submerge-nightclub','fishbone-aquarium','geometry-street','sailship-library','nordic-woods-cafe'];
  var hv=document.getElementById('heroVideo'), hi=0;
  function heroCaption(){ var p=all.filter(function(x){return x.slug===heroList[hi];})[0]; document.getElementById('heroCaption').textContent = p ? t(p) : ''; }
  function heroPlay(){ hv.src='media/'+heroList[hi]+'-teaser.mp4'; hv.poster='media/'+heroList[hi]+'-poster.jpg'; var pr=hv.play(); if(pr&&pr.catch) pr.catch(function(){}); heroCaption(); }
  hv.loop=false;
  hv.addEventListener('ended', function(){ hi=(hi+1)%heroList.length; heroPlay(); });
  heroPlay();

  /* nav */
  var nav=document.getElementById('nav');
  function onScroll(){ nav.classList.toggle('solid', window.scrollY>40); }
  window.addEventListener('scroll', onScroll, {passive:true}); onScroll();

  /* player */
  var player=document.getElementById('player'), pv=document.getElementById('playerVideo'), cur=0, lastFocus=null;
  var playerViews=document.getElementById('playerViews');
  playerViews.innerHTML=VIEW_BADGE;
  var playerViewLabel=playerViews.querySelector('span');
  function setPlayerText(){ var p=all[cur]; document.getElementById('playerTitle').textContent=t(p)+'　'+other(p); document.getElementById('playerDesc').textContent=desc(p); renderViews(cur); setPlayerLinks(); }
  function setPlayerLinks(){
    var p=all[cur], box=document.getElementById('playerLinks'); box.innerHTML='';
    if(p.walk){ var a=el('a','xlink'); a.href=p.walk; a.target='_blank'; a.rel='noopener'; a.textContent=lang==='zh'?'走進去（第一人稱互動場景）':'Walk inside (first-person scene)'; box.appendChild(a); }
    if(p.compare){ var c=el('a','xlink'); c.href=p.compare; c.target='_blank'; c.rel='noopener'; c.textContent=lang==='zh'?'v2 / v3 對照圖':'v2 / v3 comparison'; box.appendChild(c); }
  }
  function loadPlayer(){ var p=all[cur]; pv.poster='media/'+p.slug+'-poster.jpg'; pv.src='media/'+p.slug+'.mp4'; setPlayerText(); var pr=pv.play(); if(pr&&pr.catch) pr.catch(function(){}); }
  function openPlayer(i){
    cur=i; lastFocus=document.activeElement; player.hidden=false; document.body.style.overflow='hidden'; hv.pause(); loadPlayer();
    var fs = pv.requestFullscreen||pv.webkitRequestFullscreen; 
    if (!canHover && pv.webkitEnterFullscreen){ /* iOS: native fullscreen on tap of the control */ }
    document.getElementById('pClose').focus();
  }
  function closePlayer(){
    pv.pause(); pv.removeAttribute('src'); pv.load(); player.hidden=true; document.body.style.overflow='';
    if(document.fullscreenElement&&document.exitFullscreen) document.exitFullscreen();
    var pr=hv.play(); if(pr&&pr.catch) pr.catch(function(){}); if(lastFocus) lastFocus.focus();
  }
  function step(d){ cur=(cur+d+all.length)%all.length; loadPlayer(); }
  document.getElementById('pClose').onclick=closePlayer;
  document.getElementById('pPrev').onclick=function(){step(-1);};
  document.getElementById('pNext').onclick=function(){step(1);};
  pv.addEventListener('play', function(){
    if(!player.hidden && firstThisSession('viewed:'+all[cur].slug)) loadViews(cur,'hit');
  });
  pv.addEventListener('ended', function(){ step(1); });

  /* lightbox */
  var lb=document.getElementById('lightbox'), li=0;
  function setLB(){ var d=D.designs[li]; var img=document.getElementById('lbImg'); img.src='boards/'+d[0]+'.jpg'; img.alt=d[1]+' / '+d[2];
    document.getElementById('lbCap').textContent=(lang==='zh'?d[1]+'　'+d[2]:d[2]+'　'+d[1])+'　'+(li+1)+' / '+D.designs.length; }
  function openLB(i){ li=i; lastFocus=document.activeElement; lb.hidden=false; document.body.style.overflow='hidden'; setLB(); document.getElementById('lbClose').focus(); }
  function closeLB(){ lb.hidden=true; document.body.style.overflow=''; if(lastFocus) lastFocus.focus(); }
  function lbStep(d){ li=(li+d+D.designs.length)%D.designs.length; setLB(); }
  document.getElementById('lbClose').onclick=closeLB;
  document.getElementById('lbPrev').onclick=function(e){e.stopPropagation();lbStep(-1);};
  document.getElementById('lbNext').onclick=function(e){e.stopPropagation();lbStep(1);};
  lb.addEventListener('click', function(e){ if(e.target===lb) closeLB(); });
  var sx=null;
  lb.addEventListener('touchstart', function(e){ sx=e.touches[0].clientX; }, {passive:true});
  lb.addEventListener('touchend', function(e){ if(sx==null) return; var dx=e.changedTouches[0].clientX-sx; if(Math.abs(dx)>50) lbStep(dx<0?1:-1); sx=null; });

  document.addEventListener('keydown', function(e){
    if(!lb.hidden){ if(e.key==='Escape') closeLB(); else if(e.key==='ArrowRight') lbStep(1); else if(e.key==='ArrowLeft') lbStep(-1); }
    else if(!player.hidden){ if(e.key==='Escape') closePlayer(); else if(e.key==='ArrowRight'&&e.shiftKey) step(1); else if(e.key==='ArrowLeft'&&e.shiftKey) step(-1); }
  });

  renderGrids(); applyLang();
  all.forEach(function(p,i){ loadViews(i,'get'); });
  fetchCount(firstThisSession('visited-site')?'hit':'get','site-visits').then(function(n){
    siteVisits=n; renderVisits();
  });
})();
