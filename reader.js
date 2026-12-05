// Архів старого сайту всередині нового: новини, оголошення, документи.
// Адреси: #archive — усі записи, #s/<розділ> — розділ, #a/<id> — окрема стаття.
(function(){
let DATA=null,loading=null;
const ORDER=['novyny','oholoshennia','nakazy','zvity','prozoro-finansy','osvitni-prohramy','struktura-navchalnoho-roku','porady-psykholoha','kiberbezpeka','metodychni-materialy','informatsiia-pro-shkolu','storinka-teatru','storinka-matematyky','khoreohrafichnyi-kolektyv-adazhio','aikido','rozklad-hurtkiv-2','posylannia'];
const el=document.createElement('div');el.id='reader';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Архів ліцею');
el.innerHTML=`<div class="r-back" data-close></div>
<aside class="r-panel">
  <div class="r-top"><button class="r-btn" id="rBack" aria-label="Назад"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
    <div class="r-crumb" id="rCrumb">Архів ліцею</div><button class="r-btn" data-close aria-label="Закрити"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div class="r-body" id="rBody"></div>
</aside>
<div class="r-zoom" id="rZoom"><img alt=""></div>`;
document.body.appendChild(el);
const body=el.querySelector('#rBody'),crumb=el.querySelector('#rCrumb');
let lastPageHash='';let section='novyny',query='';

function load(){if(DATA)return Promise.resolve(DATA);if(!loading)loading=fetch('archive.json').then(r=>r.json()).then(d=>{DATA=d;return d;});return loading;}
function open(){if(!el.classList.contains('on')){el.classList.add('on');document.documentElement.classList.add('r-lock');}}
function close(){el.classList.remove('on');document.documentElement.classList.remove('r-lock');
  if(location.hash.match(/^#(a|s)\/|^#archive/))history.replaceState(null,'',location.pathname+location.search+(lastPageHash||''));}
el.querySelectorAll('[data-close]').forEach(b=>b.onclick=close);
el.querySelector('#rBack').onclick=()=>{if(location.hash.startsWith('#a/')){const it=cur;location.hash='#s/'+(it?it.s:'novyny');}else close();};
addEventListener('keydown',e=>{if(e.key==='Escape'&&el.classList.contains('on')){if(zoom.classList.contains('on'))zoom.classList.remove('on');else close();}});

const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let cur=null;
function list(sec){
  section=sec||section;const d=DATA;
  const counts={};d.items.forEach(i=>counts[i.s]=(counts[i.s]||0)+1);
  const secs=ORDER.filter(s=>counts[s]);
  crumb.textContent='Архів ліцею';
  body.innerHTML=`<h2 class="r-h">Новини та документи</h2>
   <label class="r-search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="rQ" type="search" placeholder="Пошук по всьому архіву" value="${esc(query)}"></label>
   <div class="r-tabs">${secs.map(s=>`<button data-s="${s}" aria-pressed="${s===section&&!query}">${d.sections[s]} <i>${counts[s]}</i></button>`).join('')}</div>
   <div class="r-list" id="rList"></div>`;
  body.querySelectorAll('.r-tabs button').forEach(b=>b.onclick=()=>{query='';location.hash='#s/'+b.dataset.s;});
  const q=body.querySelector('#rQ');q.oninput=()=>{query=q.value;fill();body.querySelectorAll('.r-tabs button').forEach(b=>b.setAttribute('aria-pressed',!query&&b.dataset.s===section));};
  fill();body.scrollTop=0;
}
function fill(){
  const q=query.trim().toLowerCase();
  const items=DATA.items.filter(i=>q?(i.t+' '+i.ex).toLowerCase().includes(q):i.s===section);
  const L=body.querySelector('#rList');
  L.innerHTML=items.length?items.map(i=>`<a class="r-item" href="#a/${i.id}">
      ${i.cover?`<img src="${i.cover}" alt="" loading="lazy">`:`<span class="r-ph">${i.fb?'f':(i.h.includes('.pdf')?'PDF':'¶')}</span>`}
      <span><small>${DATA.sections[i.s]}</small><b>${esc(i.t)}</b><em>${esc(i.ex||'')}</em></span></a>`).join('')
    :`<p class="r-empty">Нічого не знайшли. Спробуйте інше слово.</p>`;
}
function article(id){
  const it=DATA.items.find(i=>String(i.id)===String(id));
  if(!it){list('novyny');return;}
  cur=it;crumb.textContent=DATA.sections[it.s];
  const idx=DATA.items.filter(i=>i.s===it.s),k=idx.indexOf(it);
  const prev=idx[k+1],next=idx[k-1];
  body.innerHTML=`<article class="r-art"><small>${DATA.sections[it.s]}</small><h2 class="r-h">${esc(it.t)}</h2><div class="r-html">${it.h||'<p>Тут поки немає тексту.</p>'}</div>
    <nav class="r-pn">${prev?`<a href="#a/${prev.id}"><small>← Раніше</small>${esc(prev.t)}</a>`:'<span></span>'}${next?`<a href="#a/${next.id}" class="nx"><small>Пізніше →</small>${esc(next.t)}</a>`:''}</nav></article>`;
  // дописи з Facebook: вбудований плеєр Facebook більше не працює, тому показуємо картку з посиланням
  body.querySelectorAll('.r-html iframe.fb').forEach(f=>{let u='';try{u=new URL(f.src).searchParams.get('href')||'';}catch(e){}
    const c=document.createElement('a');c.className='r-fb';c.href=u||'https://www.facebook.com/kiev279';c.target='_blank';c.rel='noopener';
    c.innerHTML=`<i>f</i><span><b>Повний допис — у Facebook ліцею</b><em>Фото й текст цієї новини опубліковані на сторінці ліцею у Facebook.</em></span><u>Відкрити ↗</u>`;f.replaceWith(c);});
  // файли — гарні «плашки»
  body.querySelectorAll('.r-html a[href^="old/"]').forEach(a=>{const ext=(a.getAttribute('href').split('.').pop()||'').toUpperCase();
    if(/PDF|DOC|DOCX|XLS|XLSX|PPT|PPTX|ZIP|RAR/.test(ext)){a.classList.add('r-file');a.insertAdjacentHTML('afterbegin',`<i>${ext}</i>`);}});
  body.querySelectorAll('.r-html img').forEach(im=>im.onclick=()=>{zoom.querySelector('img').src=im.src;zoom.classList.add('on');});
  body.scrollTop=0;
}
const zoom=el.querySelector('#rZoom');zoom.onclick=()=>zoom.classList.remove('on');
function route(){
  const h=location.hash;let m;
  if(!(m=h.match(/^#(a|s)\/(.+)$/))&&h!=='#archive'){if(el.classList.contains('on'))close();lastPageHash=h;return;}
  open();body.innerHTML='<p class="r-empty">Завантажуємо…</p>';
  load().then(()=>{if(h==='#archive')list(section);else if(m[1]==='s'){query='';list(decodeURIComponent(m[2]));}else article(decodeURIComponent(m[2]));});
}
addEventListener('hashchange',route);route();
window.archiveReady=load;
})();
