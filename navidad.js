/* BLACK CLOTHES EC — Tema navideño: nieve en canvas HD + guirnalda de luces SVG.
   Configuración en config.js:  navidad: true|false   navidadHasta: "AAAA-MM-DD" (se apaga solo ese día). */
(function(){
'use strict';
const cfg=window.BLACK_STORE_CONFIG||{};
if(cfg.navidad===false)return;
if(cfg.navidadHasta&&new Date()>=new Date(cfg.navidadHasta+'T00:00:00'))return;

const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const NS='http://www.w3.org/2000/svg';
const el=(tag,attrs,parent)=>{const n=document.createElementNS(NS,tag);for(const k in attrs)n.setAttribute(k,attrs[k]);if(parent)parent.appendChild(n);return n};

/* ---------- Saludo en la barra superior ---------- */
const announce=document.querySelector('.announce');
if(announce){const s=document.createElement('span');s.className='xmas-greeting';s.textContent='FELIZ NAVIDAD';announce.prepend(s,' ');const sep=document.createElement('span');sep.setAttribute('aria-hidden','true');sep.textContent='✦';s.after(' ',sep,' ')}

/* ---------- Guirnalda de luces ---------- */
const shell=document.querySelector('.nav-shell');
const COLORS=[['#ff6a55','#c4251a'],['#ffd877','#d9961a'],['#6fe39a','#1f8a4c'],['#fff6e2','#e8c88f']];
function buildLights(){
  if(!shell)return;
  let box=shell.querySelector('.xmas-lights');
  if(!box){box=document.createElement('div');box.className='xmas-lights';box.setAttribute('aria-hidden','true');shell.appendChild(box)}
  const w=shell.clientWidth,mobile=w<520,H=mobile?28:34,S=mobile?54:68,n=Math.ceil(w/S)+1;
  box.textContent='';
  const svg=el('svg',{viewBox:`0 0 ${w} ${H}`,preserveAspectRatio:'none'},box);
  const defs=el('defs',{},svg);
  COLORS.forEach(([light,dark],i)=>{
    const g=el('radialGradient',{id:'xg'+i,cx:'38%',cy:'30%',r:'75%'},defs);
    el('stop',{offset:'0%','stop-color':'#ffffff'},g);el('stop',{offset:'28%','stop-color':light},g);el('stop',{offset:'100%','stop-color':dark},g);
    const h=el('radialGradient',{id:'xh'+i},defs);
    el('stop',{offset:'0%','stop-color':light,'stop-opacity':'.75'},h);el('stop',{offset:'100%','stop-color':light,'stop-opacity':'0'},h);
  });
  let d='';for(let i=0;i<n;i++){const x=i*S;d+=`${i?'':'M'+x+',2'} Q${x+S/2},16 ${x+S},2`}
  el('path',{d,class:'xmas-wire'},svg);
  const r=mobile?4.2:5;
  for(let i=0;i<n;i++){
    const ci=i%COLORS.length,cx=i*S+S/2,cy=9;               // punto más bajo de cada curva
    const g=el('g',{class:'xmas-bulb',style:`--d:${(-(i*0.37)%2.6).toFixed(2)}s;--tw:${(2.2+(i%3)*0.5).toFixed(1)}s`},svg);
    const rot=(i%2?8:-8);
    const b=el('g',{transform:`rotate(${rot} ${cx} ${cy})`},g);
    el('ellipse',{class:'halo',cx,cy:cy+r*1.6,rx:r*3.2,ry:r*3.2,fill:`url(#xh${ci})`},b);
    el('rect',{x:cx-r*.55,y:cy-1,width:r*1.1,height:r*.9,rx:1,fill:'#3a332c'},b);
    el('path',{class:'glass',d:`M${cx-r*.62},${cy+r*.2} C${cx-r*1.15},${cy+r*1.2} ${cx-r*.9},${cy+r*2.7} ${cx},${cy+r*2.9} C${cx+r*.9},${cy+r*2.7} ${cx+r*1.15},${cy+r*1.2} ${cx+r*.62},${cy+r*.2} Z`,fill:`url(#xg${ci})`},b);
    el('ellipse',{cx:cx-r*.32,cy:cy+r*1.1,rx:r*.18,ry:r*.5,fill:'#fff',opacity:'.7'},b);
  }
}

/* ---------- Nieve (canvas a resolución nativa del dispositivo) ---------- */
const canvas=document.createElement('canvas');
canvas.className='xmas-snow';canvas.setAttribute('aria-hidden','true');
const ctx=canvas.getContext('2d');
let W=0,H=0,DPR=1,flakes=[],raf=0,last=0,running=false,sprites=[];
let enabled=true;try{enabled=localStorage.getItem('blackSnow')!=='off'}catch{}

function makeDot(px){ // copo suave
  const c=document.createElement('canvas'),s=Math.ceil(px*2*DPR)+4;c.width=c.height=s;const g=c.getContext('2d');
  // borde azul-gris muy suave: el copo se distingue también sobre fondos claros
  g.shadowColor='rgba(70,85,110,.55)';g.shadowBlur=1.6*DPR;
  const R=px*DPR*.82,gr=g.createRadialGradient(s/2,s/2,0,s/2,s/2,R);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.6,'rgba(255,255,255,.95)');gr.addColorStop(1,'rgba(255,255,255,.55)');
  g.fillStyle=gr;g.beginPath();g.arc(s/2,s/2,R,0,Math.PI*2);g.fill();return c}
function makeCrystal(px){ // cristal de seis brazos
  const c=document.createElement('canvas'),s=Math.ceil(px*2*DPR)+4;c.width=c.height=s;const g=c.getContext('2d');
  g.translate(s/2,s/2);g.strokeStyle='rgba(255,255,255,.95)';g.lineCap='round';g.lineWidth=Math.max(1,px*.12)*DPR;
  g.shadowColor='rgba(70,95,140,.7)';g.shadowBlur=1.8*DPR;const R=px*DPR;
  for(let k=0;k<6;k++){g.save();g.rotate(k*Math.PI/3);g.beginPath();g.moveTo(0,0);g.lineTo(0,-R);
    for(const t of [.45,.7]){g.moveTo(0,-R*t);g.lineTo(-R*.22,-R*(t+.18));g.moveTo(0,-R*t);g.lineTo(R*.22,-R*(t+.18))}
    g.stroke();g.restore()}
  return c}
function buildSprites(){sprites=[makeDot(2),makeDot(3.2),makeDot(4.5),makeCrystal(5),makeCrystal(7.5)]}
function newFlake(top){
  const crystal=Math.random()<.22,depth=Math.random();       // 0 = lejos, 1 = cerca
  const size=crystal?5+depth*5:1.4+depth*3.4;
  return{x:Math.random()*W,y:top?-20:Math.random()*H,size,crystal,
    sprite:crystal?sprites[size>7?4:3]:sprites[size<2.4?0:size<3.8?1:2],
    vy:18+depth*42,sway:6+Math.random()*16,phase:Math.random()*Math.PI*2,freq:.4+Math.random()*.8,
    rot:Math.random()*Math.PI,vr:(Math.random()-.5)*.8,alpha:.45+depth*.5}
}
function resize(){
  DPR=Math.min(window.devicePixelRatio||1,2.5);W=window.innerWidth;H=window.innerHeight;
  canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);ctx.setTransform(DPR,0,0,DPR,0,0);
  buildSprites();
  const target=Math.round(Math.min(W<600?70:170,W*H/(W<600?6500:9000)));
  flakes=Array.from({length:target},()=>newFlake(false));
  if(!running)draw(0);
}
function draw(dt){
  ctx.clearRect(0,0,W,H);
  const t=performance.now()/1000;
  for(const f of flakes){
    if(dt){f.y+=f.vy*dt;f.rot+=f.vr*dt;if(f.y>H+20)Object.assign(f,newFlake(true))}
    const x=f.x+Math.sin(t*f.freq+f.phase)*f.sway,s=f.size*2;
    ctx.globalAlpha=f.alpha;
    if(f.crystal){ctx.save();ctx.translate(x,f.y);ctx.rotate(f.rot);ctx.drawImage(f.sprite,-s/2,-s/2,s,s);ctx.restore()}
    else ctx.drawImage(f.sprite,x-s/2,f.y-s/2,s,s);
  }
  ctx.globalAlpha=1;
}
function loop(now){const dt=Math.min(.05,(now-last)/1000||0);last=now;draw(dt);raf=requestAnimationFrame(loop)}
function start(){if(running||!enabled||reduceMotion.matches||document.hidden)return;running=true;last=performance.now();raf=requestAnimationFrame(loop)}
function stop(){running=false;cancelAnimationFrame(raf)}
function apply(){canvas.classList.toggle('off',!enabled);toggle.setAttribute('aria-pressed',String(enabled));toggle.setAttribute('aria-label',enabled?'Desactivar nieve':'Activar nieve');toggle.title=toggle.getAttribute('aria-label');enabled?(reduceMotion.matches?draw(0):start()):stop()}

/* ---------- Botón ---------- */
const toggle=document.createElement('button');
toggle.type='button';toggle.className='xmas-toggle';
toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5M3.6 10.6l3.4-1-1-3.4M20.4 13.4l-3.4 1 1 3.4M3.6 13.4l3.4 1-1 3.4M20.4 10.6l-3.4-1 1-3.4"/></svg>';
toggle.addEventListener('click',()=>{enabled=!enabled;try{localStorage.setItem('blackSnow',enabled?'on':'off')}catch{}apply()});

function init(){
  document.body.appendChild(canvas);document.body.appendChild(toggle);
  buildLights();resize();apply();
  let rt;window.addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{buildLights();resize()},150)});
  document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
  reduceMotion.addEventListener?.('change',()=>{stop();apply()});
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',init):init();
})();
