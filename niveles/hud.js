/* Interfaz del nivel: objetivo arriba, herramientas abajo, marcas sobre el mundo y tarjeta final */
const CSS=`
#nv{position:fixed;inset:0;z-index:30;pointer-events:none;font-size:14px;color:#f4efe4;--ink:rgba(24,27,26,.86);--line:rgba(255,246,224,.16);--sakura:#f5a9bf;--agua:#6fd6f2;--tierra:#dba268}
#nv button{pointer-events:auto;touch-action:manipulation;color:inherit}
#nv button:focus-visible{outline:2px solid var(--agua);outline-offset:2px}
#nv .goal{position:absolute;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:min(460px,calc(100% - 132px));background:var(--ink);border:1px solid var(--line);border-radius:14px;padding:10px 16px 12px;text-align:center}
#nv .goal b{display:block;font-size:17px;font-weight:600;line-height:1.3;text-wrap:balance}
#nv .goal p{font-size:13px;opacity:.78;margin-top:3px;line-height:1.4;text-wrap:balance}
#nv .goal.pop{animation:nvpop .45s cubic-bezier(.2,1.5,.4,1)}
@keyframes nvpop{0%{transform:translateX(-50%) scale(.92)}100%{transform:translateX(-50%)}}
#nv .corner{position:absolute;top:max(12px,env(safe-area-inset-top));display:flex;flex-direction:column;gap:8px}
#nv .corner.l{left:12px}#nv .corner.r{right:12px}
#nv .ic{width:46px;height:46px;border-radius:12px;background:var(--ink);border:1px solid var(--line);font-size:18px;display:grid;place-items:center}
#nv .ic svg,#nv .tool svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#nv .ic:disabled{opacity:.35;cursor:default}
#nv .dock{position:absolute;bottom:max(14px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;align-items:stretch;gap:8px;background:var(--ink);border:1px solid var(--line);border-radius:18px;padding:8px}
#nv .tool{width:76px;height:62px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:13px;background:transparent;border:1px solid transparent}
#nv .tool:hover{background:rgba(255,255,255,.07)}
#nv .tool.sel{background:rgba(111,214,242,.17);border-color:var(--agua);box-shadow:none}
#nv .tool.sel[data-t=tierra]{background:rgba(219,162,104,.2);border-color:var(--tierra)}
#nv .meters{display:flex;flex-direction:column;justify-content:center;gap:8px;width:176px;padding:0 8px 0 10px;border-left:1px solid var(--line)}
#nv .mt{font-size:12px;display:flex;justify-content:space-between;margin-bottom:4px}
#nv .bar{height:8px;border-radius:4px;background:rgba(255,255,255,.13);position:relative;overflow:hidden}
#nv .bar i{position:absolute;inset:0;transform-origin:0 50%;transform:scaleX(0);background:var(--agua);border-radius:4px}
#nv .bar.d i{background:var(--tierra)}#nv .bar.d.low i{background:#ff7d66}
#nv .bar u{position:absolute;top:0;bottom:0;width:2px;background:#fff;opacity:.75}
#nv .mk{position:absolute;left:0;top:0;will-change:transform;white-space:nowrap}
#nv .go{transform:translate(-50%,-100%);background:#fff4dc;color:#2a2620;font-weight:600;font-size:13px;padding:6px 11px;border-radius:9px;animation:nvbob 1.3s ease-in-out infinite}
#nv .go:after{content:"";position:absolute;left:50%;bottom:-5px;width:11px;height:11px;margin-left:-6px;background:#fff4dc;transform:rotate(45deg)}
@keyframes nvbob{50%{margin-top:-7px}}
#nv .ring{transform:translate(-50%,-50%);width:46px;height:46px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(var(--sakura) calc(var(--p)*1turn),rgba(24,27,26,.6) 0);transition:scale .2s}
#nv .ring:before{content:"";position:absolute;inset:5px;border-radius:50%;background:#1c201f}
#nv .ring svg{position:relative;width:22px;height:22px;fill:none;stroke:var(--sakura);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#nv .toast{position:absolute;bottom:112px;left:50%;transform:translate(-50%,8px);max-width:min(420px,calc(100% - 32px));background:#fff4dc;color:#2a2620;border-radius:11px;padding:9px 15px;font-size:14px;font-weight:500;text-align:center;opacity:0;transition:opacity .2s,transform .2s}
#nv .toast.on{opacity:1;transform:translate(-50%,0)}
#nv .win{position:absolute;inset:0;display:none;place-items:center;background:linear-gradient(transparent 30%,rgba(12,14,14,.55));padding:16px}
#nv .win.on{display:grid;align-items:end;padding-bottom:max(24px,env(safe-area-inset-bottom));animation:nvin .5s}
@keyframes nvin{from{opacity:0}}
#nv .card{pointer-events:auto;width:min(440px,100%);background:#fbf3e2;color:#2a2620;border-radius:18px;padding:22px 24px 20px}
#nv .card h2{font-size:24px;font-weight:650;line-height:1.2}
#nv .card>p{font-size:14px;margin:4px 0 14px;opacity:.75}
#nv .card li{list-style:none;display:flex;gap:10px;align-items:center;font-size:15px;padding:7px 0;border-top:1px solid rgba(42,38,32,.13);opacity:.55}
#nv .card li.ok{opacity:1}
#nv .card li svg{flex:none;width:24px;height:24px;fill:none;stroke:#b9ab90;stroke-width:1.6;stroke-linejoin:round}
#nv .card li.ok svg{fill:#e8779a;stroke:#c9557b}
#nv .row{display:flex;gap:8px;margin-top:14px}
#nv .row button{flex:1;min-height:46px;border-radius:11px;font-size:14px;font-weight:600;background:transparent;border:1px solid rgba(42,38,32,.28);color:#2a2620}
#nv .row button.main{background:#2a2620;color:#fbf3e2;border-color:#2a2620}
@media(max-height:480px){#nv .goal{padding:6px 14px 8px}#nv .goal b{font-size:15px}#nv .goal p{font-size:12px}#nv .dock{padding:5px;border-radius:14px}#nv .tool{height:50px;font-size:12px}#nv .ic{width:42px;height:42px}}
@media(max-width:640px){#nv .dock{gap:4px;padding:6px;border-radius:16px}#nv .tool{width:62px;height:58px;font-size:12px}#nv .meters{width:118px;font-size:11px;white-space:nowrap;padding:0 4px 0 8px}#nv .goal{padding:8px 12px 10px}#nv .goal b{font-size:15px}#nv .goal p{font-size:12.5px}#nv .ic{width:44px;height:44px}body.nivel #stats{display:none}}
@media(prefers-reduced-motion:reduce){#nv *{animation:none!important;transition:none!important}}
`;
const I={
 look:'<svg viewBox="0 0 24 24"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="2.800"/></svg>',
 dig:'<svg viewBox="0 0 24 24"><path d="M14 10 20 4M18 2l4 4M8.500 8.500l7 7c-1 3.500-4.500 5.500-9.500 6.500C4 17 5 11 8.500 8.500z"/></svg>',
 fill:'<svg viewBox="0 0 24 24"><path d="M2 20c3-1 4-9 10-9s7 8 10 9zM12 2v5M9.500 5 12 7.500 14.500 5"/></svg>',
 undo:'<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
 hint:'<svg viewBox="0 0 24 24"><path d="M9.500 9a2.600 2.600 0 1 1 3.700 2.400c-.8.400-1.200 1-1.200 2.100M12 17.200v.1"/><circle cx="12" cy="12" r="9.500"/></svg>',
 home:'<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
 on:'<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/></svg>',
 off:'<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/></svg>',
 redo:'<svg viewBox="0 0 24 24"><path d="M20 11.500A8 8 0 1 0 18 17M20 5v6.500h-6.500"/></svg>',
 exit:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
 flor:'<svg viewBox="0 0 24 24"><path d="M12 21v-8M12 17c-4 0-6-2-6-5 3 0 6 1.500 6 5zM12 15c4 0 6-2 6-5-3 0-6 1.500-6 5zM12 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z"/></svg>',
 star:'<svg viewBox="0 0 24 24"><path d="M12 9.500c-2.500-3-1.800-6 0-7.500 1.800 1.500 2.500 4.500 0 7.500zm0 0c2-3.300 5-3.700 7-2.700-.8 2.200-3.200 4.100-7 2.700zm0 0c3.800.900 5 3.700 4.700 5.900-2.300-.1-4.900-2-4.700-5.900zm0 0c.200 3.900-2.400 5.800-4.700 5.900C7 13.200 8.200 10.400 12 9.500zm0 0C8.200 10.900 5.800 9 5 6.800c2-1 5-.6 7 2.700z"/></svg>'
};
const STEPS=[
 ['Abre la compuerta','Arrástrala hacia arriba. La altura decide cuánta agua pasa.'],
 ['Lleva el agua hasta la rueda','Con la pala, cava desde la poza. El agua solo baja: rodea la loma.'],
 ['Da fuerza a la rueda','Necesita más caudal. Abre la compuerta o tapa con tierra el cauce viejo.'],
 ['Revive los tres jardines','La rueda ya sube agua a la terraza. Cava desde la poza de arriba.']];

export function createHud(on){
 const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
 const el=document.createElement('div');el.id='nv';
 el.innerHTML=`<div class="corner l"><button class="ic" data-a="exit" title="Volver al modo libre" aria-label="Volver al modo libre">${I.exit}</button><button class="ic" data-a="restart" title="Empezar de nuevo" aria-label="Empezar de nuevo">${I.redo}</button></div>
 <div class="goal" role="status"><b></b><p></p></div>
 <div class="corner r"><button class="ic" data-a="hint" title="Pista" aria-label="Pista">${I.hint}</button><button class="ic" data-a="undo" title="Deshacer (Ctrl+Z)" aria-label="Deshacer" disabled>${I.undo}</button><button class="ic" data-a="home" title="Centrar la vista (H)" aria-label="Centrar la vista">${I.home}</button><button class="ic" data-a="sound" title="Sonido" aria-label="Sonido">${I.on}</button></div>
 <div class="mks"></div><div class="toast" role="alert"></div>
 <div class="dock"><button class="tool" data-t="mirar" title="Girar la vista (1)">${I.look}Mirar</button><button class="tool" data-t="pala" title="Cavar un canal (2)">${I.dig}Pala</button><button class="tool" data-t="tierra" title="Tapar con tierra (3)">${I.fill}Tierra</button>
 <div class="meters"><div><div class="mt"><span>Rueda</span><span class="gv"></span></div><div class="bar g"><i></i><u style="left:62%"></u></div></div><div><div class="mt"><span>Excavado</span><span class="dv"></span></div><div class="bar d"><i></i><u></u></div></div></div></div>
 <div class="win"><div class="card"><h2>El molino ha despertado</h2><p></p><ul></ul><div class="row"><button data-a="stay">Seguir aquí</button><button data-a="restart" class="main">Jugar otra vez</button></div></div></div>`;
 document.body.appendChild(el);
 const $=s=>el.querySelector(s),mks=$('.mks'),pool=new Map();
 let stepK='',toastT=0,gLast=-1;
 el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;b.blur();
  if(b.dataset.t)on.tool(b.dataset.t);
  else if(b.dataset.a==='sound')b.innerHTML=on.sound()?I.on:I.off;
  else if(b.dataset.a==='stay')$('.win').classList.remove('on');
  else on[b.dataset.a]()});
 try{if(localStorage.getItem('nac_mudo')==='1')$('[data-a=sound]').innerHTML=I.off}catch(e){}
 return {
  tool(t){el.querySelectorAll('.tool').forEach(b=>{b.classList.toggle('sel',b.dataset.t===t);b.setAttribute('aria-pressed',b.dataset.t===t)})},
  step(n,done){const k=n+':'+done;if(k===stepK)return;stepK=k;const [a,b]=STEPS[n];$('.goal b').textContent=n===3?`${a} (${done} de 3)`:a;$('.goal p').textContent=b;const g=$('.goal');g.classList.remove('pop');void g.offsetWidth;g.classList.add('pop')},
  gauge(v){if(Math.abs(v-gLast)<.004)return;gLast=v;$('.g i').style.transform=`scaleX(${v})`;$('.gv').textContent=v<.1?'parada':v<.62?'lenta':'con fuerza'},
  gardens(){},
  dirt(u,max,star){$('.d i').style.transform=`scaleX(${Math.min(1,u/max)})`;$('.d').classList.toggle('low',u>max*.85);$('.d u').style.left=star/max*100+'%';$('.dv').textContent=`${Math.round(u)} / ${max}`},
  canUndo(v){$('[data-a=undo]').disabled=!v},
  toast(t){const e=$('.toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),3200)},
  marks(list){const seen=new Set();for(const m of list){seen.add(m.id);let e=pool.get(m.id);
    if(!e){e=document.createElement('div');e.className='mk';e.innerHTML=m.k==='ring'?`<div class="ring" title="${m.t}">${I.flor}</div>`:'<div class="go"></div>';mks.appendChild(e);pool.set(m.id,e)}
    e.style.display=m.vis?'':'none';if(m.k==='go'&&(e._t!==m.t||!e._w)){e._t=e.firstChild.textContent=m.t;e._w=e.firstChild.offsetWidth/2+8}e.style.transform=`translate(${(m.k==='go'?Math.max(e._w,Math.min(innerWidth-e._w,m.sx)):m.sx).toFixed(1)}px,${m.sy.toFixed(1)}px)`;
    if(m.k==='ring')e.firstChild.style.setProperty('--p',m.p.toFixed(3))}
   for(const [id,e] of pool)if(!seen.has(id)){e.remove();pool.delete(id)}},
  win(r){const li=(ok,t)=>`<li class="${ok?'ok':''}">${I.star}<span>${t}</span></li>`,mm=Math.floor(r.time/60),s=Math.round(r.time%60);
   $('.card>p').textContent=`Tiempo ${mm}:${String(s).padStart(2,'0')}`;
   $('.card ul').innerHTML=li(r.stars[0],'Los tres jardines florecen')+li(r.stars[1],`Mueve ${r.limit} de tierra o menos (llevas ${Math.round(r.used)})`)+li(r.stars[2],'Llena el estanque de las carpas');
   $('.win').classList.add('on')},
  closeWin(){$('.win').classList.remove('on');stepK=''},
  destroy(){clearTimeout(toastT);el.remove();st.remove()}
 };
}
