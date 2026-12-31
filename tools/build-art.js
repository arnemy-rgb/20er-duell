// Erzeugt die Bilder der Modus-Kacheln unter public/art/ (eigens generiert, keine fremden Bildrechte):
//  mode-*.jpg – Motive der Modus-Kacheln (Flaggenraum, Karte mit Flaggen-Pins, Globus mit Tippkarten, Zeichentisch mit
//               Umriss, Quizwand, Ranglisten-Türme, Großkreisbögen für Luftlinie, Kugelglas für Schätzen, Rangtafel für Zuordnen). Gerendert mit Chromium (Playwright) aus HTML/Canvas, Flaggen aus
//               public/vendor/flags (flag-icons, MIT), Karte aus public/vendor/world.json, Umrisse aus data/outlines.json.
// Seit v8.0 gibt es keine Hintergrundfotos mehr (der Hintergrund ist reines CSS); das Weltall-Bild entsteht nur noch
// als Zwischenschritt für die Kachel „Länder raten“ und landet im temporären Ordner.
// node tools/build-art.js
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const TMP = new Set(['space']); // Zwischenbilder, nicht unter public/art
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'public', 'art');
const FLAGS = fs.readdirSync(path.join(ROOT, 'public', 'vendor', 'flags')).filter(f => f.endsWith('.svg')).map(f => f.slice(0, -4));
const pickFlags = (n, seed) => { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const a = FLAGS.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
const BASE = `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#05070f}*{box-sizing:border-box}</style>`;
const RNG = `let __s=7;const R=()=>(__s=(__s*16807)%2147483647)/2147483647;`;

const SCENES = {
  // ---------------- Weltall ----------------
  space: { w: 1920, h: 1080, html: BASE + `<canvas id=c width=1920 height=1080></canvas><script>${RNG}
const c=document.getElementById('c'),x=c.getContext('2d'),W=1920,H=1080;x.fillStyle='#000';x.fillRect(0,0,W,H);
// schwacher Milchstraßenbogen
x.save();x.translate(W/2,H/2);x.rotate(-.42);let g=x.createLinearGradient(0,-260,0,260);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.5,'rgba(70,80,120,.16)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(-1400,-260,2800,520);
for(let i=0;i<4200;i++){const px=(R()*2-1)*1300,py=(R()+R()+R()-1.5)*150;x.fillStyle='rgba(200,210,255,'+(R()*.35)+')';x.fillRect(px,py,1,1)}x.restore();
// Nebel, sehr dezent
[[380,250,'60,40,120'],[1550,820,'20,70,120']].forEach(([px,py,col])=>{g=x.createRadialGradient(px,py,0,px,py,520);g.addColorStop(0,'rgba('+col+',.10)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,W,H)});
// Sterne: viele schwache, wenige helle (mit Farbstich und Glanz)
for(let i=0;i<2600;i++){const px=R()*W,py=R()*H,b=Math.pow(R(),3.2),r=.4+b*1.3,t=R();const col=t<.12?'255,214,170':t<.3?'175,200,255':'255,255,255';x.beginPath();x.arc(px,py,r,0,7);x.fillStyle='rgba('+col+','+(.18+b*.82)+')';x.fill();
 if(b>.55){x.shadowColor='rgba('+col+',.9)';x.shadowBlur=8;x.fill();x.shadowBlur=0}}
</script>` },

  // ---------------- Flaggen raten: Raum voller Flaggen ----------------
  'mode-flaggenraten': { w: 1600, h: 900, html: BASE + `<style>
#v{position:absolute;inset:0;perspective:900px;perspective-origin:50% 46%;background:#06070c}
.s{position:absolute;left:50%;top:50%;transform-style:preserve-3d}
.wall{position:absolute;display:grid;gap:34px;padding:50px;background:linear-gradient(#1c1d26,#121219)}
.wall img{width:100%;height:100%;object-fit:cover;border-radius:2px;filter:saturate(1.05) brightness(.92);box-shadow:0 18px 30px rgba(0,0,0,.6)}
.wall .f{position:relative}.wall .f::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(0,0,0,.28) 0,rgba(255,255,255,.10) 9%,rgba(0,0,0,.25) 18%);mix-blend-mode:multiply}
.wall .f::before{content:'';position:absolute;left:-8px;right:-8px;top:-10px;height:6px;border-radius:3px;background:linear-gradient(#c9b27a,#6e5a2c);z-index:2}
.floor{position:absolute;background:radial-gradient(ellipse at 50% 30%,#2a2c38,#0a0a10 70%)}
.ceil{position:absolute;background:#0c0c12}
.spot{position:absolute;border-radius:50%;background:radial-gradient(circle,#fff8e8 0,#ffe3a8 30%,transparent 70%)}
#light{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 35%,rgba(255,230,180,.16),transparent 55%),radial-gradient(ellipse at 50% 50%,transparent 45%,rgba(0,0,0,.72) 100%)}
</style><div id=v><div class=s id=s></div></div><div id=light></div><script>
const F=${JSON.stringify(pickFlags(60, 11))};let k=0;const s=document.getElementById('s');
const W=1500,H=760,D=1300;
function wall(cols,rows,w,h,tf){const e=document.createElement('div');e.className='wall';e.style.cssText+='width:'+w+'px;height:'+h+'px;left:'+(-w/2)+'px;top:'+(-h/2)+'px;grid-template-columns:repeat('+cols+',1fr);grid-template-rows:repeat('+rows+',1fr);transform:'+tf;
 for(let i=0;i<cols*rows;i++){const f=document.createElement('div');f.className='f';const im=document.createElement('img');im.src='/vendor/flags/'+F[k++%F.length]+'.svg';f.appendChild(im);e.appendChild(f)}s.appendChild(e)}
wall(5,3,W,H,'translateZ('+(-D)+'px)');
wall(6,3,D*2,H,'rotateY(90deg) translateZ('+(-W/2)+'px)');
wall(6,3,D*2,H,'rotateY(-90deg) translateZ('+(-W/2)+'px)');
const fl=document.createElement('div');fl.className='floor';fl.style.cssText='width:'+W+'px;height:'+(D*2)+'px;left:'+(-W/2)+'px;top:'+(-D)+'px;transform:rotateX(90deg) translateZ('+(-H/2)+'px)';s.appendChild(fl);
const ce=document.createElement('div');ce.className='ceil';ce.style.cssText='width:'+W+'px;height:'+(D*2)+'px;left:'+(-W/2)+'px;top:'+(-D)+'px;transform:rotateX(-90deg) translateZ('+(-H/2)+'px)';s.appendChild(ce);
for(let i=0;i<3;i++)for(let j=0;j<5;j++){const sp=document.createElement('div');sp.className='spot';sp.style.cssText='width:110px;height:110px;left:'+(250+i*500-55)+'px;top:'+(260+j*500-55)+'px';ce.appendChild(sp);
 const pool=document.createElement('div');pool.style.cssText='position:absolute;border-radius:50%;width:520px;height:520px;left:'+(250+i*500-260)+'px;top:'+(260+j*500-260)+'px;background:radial-gradient(circle,rgba(255,236,200,.16),transparent 65%)';fl.appendChild(pool)}
</script>` },

  // ---------------- Flaggen zuordnen: Karte mit Flaggen-Pins ----------------
  'mode-flaggenzuordnen': { w: 1600, h: 900, html: BASE + `<script src="/vendor/d3-array.min.js"></script><script src="/vendor/d3-geo.min.js"></script><script src="/vendor/topojson-client.min.js"></script>
<style>#v{position:absolute;inset:0;perspective:1400px;perspective-origin:50% 0%;background:radial-gradient(ellipse at 50% 20%,#122042,#05070f 70%)}
#p{position:absolute;left:50%;top:150px;width:1800px;height:940px;margin-left:-900px;transform:rotateX(52deg);transform-origin:50% 0;transform-style:preserve-3d;border-radius:18px;box-shadow:0 0 120px rgba(47,214,195,.15)}
#p canvas{width:100%;height:100%;border-radius:18px}.mk{position:absolute;width:2px;height:2px}
#pins{position:absolute;inset:0}.pin{position:absolute;transform:translate(-2px,-100%)}.pin .pole{position:absolute;left:0;bottom:0;width:3px;background:linear-gradient(#ddd,#888);border-radius:2px}
.pin img{position:absolute;left:3px;border-radius:2px;box-shadow:0 6px 14px rgba(0,0,0,.6)}.pin .dot{position:absolute;left:-5px;bottom:-5px;width:13px;height:13px;border-radius:50%;background:var(--c);box-shadow:0 0 18px var(--c)}
#vig{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,transparent 40%,rgba(0,0,0,.75))}</style>
<div id=v><div id=p><canvas id=c width=1800 height=940></canvas></div><div id=pins></div></div><div id=vig></div><script>
(async()=>{const W=await (await fetch('/vendor/world.json')).json(),fs=topojson.feature(W,W.objects.countries).features;
const c=document.getElementById('c'),x=c.getContext('2d'),pr=d3.geoNaturalEarth1().fitExtent([[30,30],[1770,910]],{type:'Sphere'}),pa=d3.geoPath(pr,x);
let g=x.createLinearGradient(0,0,0,940);g.addColorStop(0,'#0e2346');g.addColorStop(1,'#091832');x.fillStyle=g;x.fillRect(0,0,1800,940);
x.beginPath();pa(d3.geoGraticule10());x.strokeStyle='rgba(120,160,220,.12)';x.lineWidth=1;x.stroke();
const COL={BRA:'#2FD6C3',FRA:'#9B7BFF',JPN:'#FFC857',KEN:'#FF6B6B',AUS:'#4DA3FF',CAN:'#FF8FD8',IND:'#8BE36B'};
for(const f of fs){x.beginPath();pa(f);x.fillStyle=COL[f.id]||'#28406a';x.globalAlpha=COL[f.id]?.85:1;x.fill();x.globalAlpha=1;x.strokeStyle='#0a1426';x.lineWidth=1;x.stroke()}
const P=document.getElementById('p'),pins=document.getElementById('pins'),cc={BRA:'br',FRA:'fr',JPN:'jp',KEN:'ke',AUS:'au',CAN:'ca',IND:'in'};
for(const f of fs){if(!COL[f.id])continue;const q=pr(d3.geoCentroid(f));const m=document.createElement('div');m.className='mk';m.style.left=q[0]/1800*100+'%';m.style.top=q[1]/940*100+'%';P.appendChild(m);
 const b=m.getBoundingClientRect(),sc=.55+b.top/900*.7,h=110*sc,fw=74*sc;const e=document.createElement('div');e.className='pin';e.style.cssText='left:'+b.left+'px;top:'+b.top+'px;--c:'+COL[f.id];
 e.innerHTML='<span class=dot></span><span class=pole style="height:'+h+'px"></span><img src="/vendor/flags/'+cc[f.id]+'.svg" style="bottom:'+(h-fw*.75)+'px;width:'+fw+'px;height:'+(fw*.75)+'px">';pins.appendChild(e)}
document.title='ok'})();
</script>`, wait: 'ok' },

  // ---------------- Länder raten: Globus mit Tippkarten ----------------
  'mode-laenderraten': { w: 1600, h: 900, html: BASE + `<script src="/vendor/d3-array.min.js"></script><script src="/vendor/d3-geo.min.js"></script><script src="/vendor/topojson-client.min.js"></script>
<style>#bg{position:absolute;inset:0;background:url(/art/space.jpg) center/cover}canvas{position:absolute;left:0;top:0}
.card{position:absolute;width:230px;height:140px;border-radius:22px;background:linear-gradient(145deg,rgba(255,255,255,.16),rgba(255,255,255,.04));backdrop-filter:blur(14px);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 20px 50px rgba(0,0,0,.5);padding:20px}
.card b{display:block;font:800 64px/1 system-ui;color:#fff;opacity:.92}.card i{display:block;height:9px;border-radius:5px;background:rgba(255,255,255,.28);margin-top:12px}
</style><div id=bg></div><canvas id=c width=1600 height=900></canvas><script>
(async()=>{const W=await (await fetch('/vendor/world.json')).json(),fs=topojson.feature(W,W.objects.countries).features;
const c=document.getElementById('c'),x=c.getContext('2d'),cx=1000,cy=470,r=360,pr=d3.geoOrthographic().translate([cx,cy]).scale(r).rotate([-20,-22]).clipAngle(90),pa=d3.geoPath(pr,x);
let g=x.createRadialGradient(cx,cy,r*.9,cx,cy,r*1.22);g.addColorStop(0,'rgba(90,170,255,.55)');g.addColorStop(.35,'rgba(70,140,255,.18)');g.addColorStop(1,'rgba(40,90,255,0)');x.fillStyle=g;x.fillRect(0,0,1600,900);
g=x.createRadialGradient(cx-r*.45,cy-r*.5,r*.1,cx,cy,r);g.addColorStop(0,'#2f6fc0');g.addColorStop(1,'#0b2450');x.beginPath();pa({type:'Sphere'});x.fillStyle=g;x.fill();
for(const f of fs){x.beginPath();pa(f);x.fillStyle='#3c8a6a';x.fill();x.strokeStyle='rgba(10,30,40,.5)';x.lineWidth=.8;x.stroke()}
g=x.createRadialGradient(cx-r*.45,cy-r*.5,0,cx-r*.45,cy-r*.5,r*2.1);g.addColorStop(0,'rgba(255,255,255,.12)');g.addColorStop(.35,'rgba(0,0,20,0)');g.addColorStop(1,'rgba(0,0,25,.6)');x.beginPath();pa({type:'Sphere'});x.fillStyle=g;x.fill();
x.beginPath();pa({type:'Sphere'});x.strokeStyle='rgba(140,200,255,.9)';x.lineWidth=2;x.shadowColor='#6fb6ff';x.shadowBlur=18;x.stroke();x.shadowBlur=0;
const cards=[[120,140,-8,'?'],[360,560,6,'?'],[180,410,-3,'?'],[1380,120,9,'?'],[1330,640,-7,'?']];
for(const [l,t,rot,q] of cards){const d=document.createElement('div');d.className='card';d.style.cssText='left:'+l+'px;top:'+t+'px;transform:rotate('+rot+'deg)';d.innerHTML='<b>'+q+'</b><i style="width:80%"></i><i style="width:55%"></i>';document.body.appendChild(d)}
document.title='ok'})();
</script>`, wait: 'ok' },

  // ---------------- Länderumrisse: Zeichentisch mit leuchtendem Umriss ----------------
  'mode-laenderumrisse': { w: 1600, h: 900, html: BASE + `<style>#v{position:absolute;inset:0;perspective:1300px;perspective-origin:50% 10%;background:radial-gradient(ellipse at 50% 30%,#0f2446,#04060c 75%)}
#p{position:absolute;left:50%;top:60px;width:1500px;height:1000px;margin-left:-750px;transform:rotateX(38deg);transform-origin:50% 0;border-radius:20px;
background:linear-gradient(rgba(120,170,255,.07) 1px,transparent 1px) 0 0/50px 50px,linear-gradient(90deg,rgba(120,170,255,.07) 1px,transparent 1px) 0 0/50px 50px,linear-gradient(#0c1c38,#081428);box-shadow:0 30px 120px rgba(0,0,0,.6)}
#p canvas{width:100%;height:100%}#vig{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,transparent 45%,rgba(0,0,0,.7))}</style>
<div id=v><div id=p><canvas id=c width=1500 height=1000></canvas></div></div><div id=vig></div><script>
(async()=>{const O=(await (await fetch('/data/outlines.json')).json()).c;const c=document.getElementById('c'),x=c.getContext('2d');
const drawC=(k,ox,oy,sc,frac,col,glow,wd)=>{const o=O[k];let tot=0;const segs=[];for(const rg of o.r){for(let i=3;i<rg.length;i+=2){const a=[rg[i-2],rg[i-1]],b=[rg[i],rg[i+1]];const l=Math.hypot(b[0]-a[0],b[1]-a[1]);segs.push([a,b,l]);tot+=l}segs.push(null)}
 let left=tot*frac,last=null;x.beginPath();let pen=false;for(const s of segs){if(!s){pen=false;continue}if(left<=0)break;const [a,b,l]=s;const t=Math.min(1,left/l);left-=l;const e=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  if(!pen){x.moveTo(ox+a[0]*sc,oy+a[1]*sc);pen=true}x.lineTo(ox+e[0]*sc,oy+e[1]*sc);last=e}
 x.strokeStyle=col;x.lineWidth=wd;x.lineJoin='round';x.lineCap='round';x.shadowColor=glow;x.shadowBlur=wd*6;x.stroke();x.shadowBlur=0;return last&&[ox+last[0]*sc,oy+last[1]*sc]};
drawC('ITA',90,420,.42,1,'rgba(140,180,255,.25)','#5d7cff',2);drawC('ISL',1130,380,.28,1,'rgba(140,180,255,.25)','#5d7cff',2);
const head=drawC('JPN',520,90,.66,.68,'#9ff5ea','#2fd6c3',5);
if(head){let g=x.createRadialGradient(head[0],head[1],0,head[0],head[1],40);g.addColorStop(0,'rgba(255,230,160,1)');g.addColorStop(.3,'rgba(255,200,87,.7)');g.addColorStop(1,'rgba(255,200,87,0)');x.fillStyle=g;x.fillRect(head[0]-40,head[1]-40,80,80)}
document.title='ok'})();
</script>`, wait: 'ok' },

  // ---------------- Aufzählen: Quizwand mit Listenplätzen ----------------
  'mode-aufzaehlen': { w: 1600, h: 900, html: BASE + `<style>#v{position:absolute;inset:0;perspective:1000px;perspective-origin:50% 40%;background:radial-gradient(ellipse at 50% 30%,#18204a,#05060f 70%)}
#w{position:absolute;left:50%;top:95px;width:1260px;margin-left:-630px;display:grid;grid-template-columns:repeat(4,1fr);gap:18px;transform:rotateY(-14deg) rotateX(6deg);transform-origin:50% 50%}
.t{height:112px;border-radius:18px;display:flex;align-items:center;gap:22px;padding:0 26px;font:800 46px system-ui;color:#5a6aa8;background:linear-gradient(145deg,rgba(255,255,255,.08),rgba(255,255,255,.02));box-shadow:inset 0 1px 0 rgba(255,255,255,.15),0 20px 40px rgba(0,0,0,.45)}
.t.on{color:#04211e;background:linear-gradient(145deg,#5ff0df,#1aa595);box-shadow:0 0 50px rgba(47,214,195,.55),inset 0 1px 0 rgba(255,255,255,.6)}.t span{font:700 34px system-ui;opacity:.85}
#l{position:absolute;inset:0;background:radial-gradient(ellipse at 30% -10%,rgba(255,240,200,.22),transparent 45%),radial-gradient(ellipse at 50% 50%,transparent 45%,rgba(0,0,0,.75))}</style>
<div id=v><div id=w></div></div><div id=l></div><script>
const on={1:'Tokio',2:'Delhi',4:'São Paulo',7:'Kairo',11:'Lagos',14:'Moskau'};const w=document.getElementById('w');
for(let i=1;i<=20;i++){const d=document.createElement('div');d.className='t'+(on[i]?' on':'');d.innerHTML=i+(on[i]?'<span>'+on[i]+'</span>':'<span style="opacity:.35">· · · · ·</span>');w.appendChild(d)}
</script>` },

  // ---------------- Luftlinie: Großkreisbögen zwischen leuchtenden Städtepunkten ----------------
  'mode-luftlinie': { w: 1600, h: 900, html: BASE + `<script src="/vendor/d3-array.min.js"></script><script src="/vendor/d3-geo.min.js"></script><script src="/vendor/topojson-client.min.js"></script>
<style>body{background:radial-gradient(ellipse at 50% 40%,#0f2142,#04060c 75%)}canvas{position:absolute;left:0;top:0}
#vig{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,transparent 45%,rgba(0,0,0,.7))}</style><canvas id=c width=1600 height=900></canvas><div id=vig></div><script>
(async()=>{const W=await (await fetch('/vendor/world.json')).json(),fs=topojson.feature(W,W.objects.countries).features;
const c=document.getElementById('c'),x=c.getContext('2d'),pr=d3.geoNaturalEarth1().fitExtent([[60,60],[1540,860]],{type:'Sphere'}),pa=d3.geoPath(pr,x);
x.beginPath();pa({type:'Sphere'});x.fillStyle='#0b1c38';x.fill();x.beginPath();pa(d3.geoGraticule10());x.strokeStyle='rgba(120,160,220,.10)';x.lineWidth=1;x.stroke();
for(const f of fs){x.beginPath();pa(f);x.fillStyle='#1d3358';x.fill();x.strokeStyle='#0a1426';x.lineWidth=.8;x.stroke()}
const P=[[12.5,41.9],[2.35,48.85],[105.8,21.0],[72.9,19.1],[-74,40.7],[-0.13,51.5],[151.2,-33.9],[-43.2,-22.9],[139.7,35.7],[18.4,-33.9]];
const arc=(a,b,col,w,dash)=>{x.beginPath();pa({type:'LineString',coordinates:[a,b]});x.strokeStyle=col;x.lineWidth=w;x.setLineDash(dash||[]);x.shadowColor=col;x.shadowBlur=14;x.stroke();x.setLineDash([]);x.shadowBlur=0};
arc(P[4],P[5],'rgba(243,178,60,.95)',4);arc(P[2],P[3],'rgba(243,178,60,.95)',4);arc(P[0],P[1],'rgba(255,213,138,.95)',3.5);
arc(P[6],P[8],'rgba(112,150,240,.85)',3,[10,9]);arc(P[7],P[9],'rgba(112,150,240,.85)',3,[10,9]);arc(P[5],P[2],'rgba(112,150,240,.55)',2.5,[6,8]);
for(const q of P){const [px,py]=pr(q);const g=x.createRadialGradient(px,py,0,px,py,26);g.addColorStop(0,'rgba(255,240,200,.95)');g.addColorStop(.25,'rgba(243,178,60,.55)');g.addColorStop(1,'rgba(243,178,60,0)');x.fillStyle=g;x.beginPath();x.arc(px,py,26,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(px,py,4.5,0,7);x.fill()}
document.title='ok'})();
</script>`, wait: 'ok' },

  // ---------------- Schätzen: Glas voller Kugeln (wie viele sind drin?) ----------------
  'mode-schaetzen': { w: 1600, h: 900, html: BASE + `<style>body{background:radial-gradient(ellipse at 50% 38%,#2b2413,#07080d 72%)}canvas{position:absolute;left:0;top:0}
#vig{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 48%,transparent 42%,rgba(0,0,0,.72))}</style><canvas id=c width=1600 height=900></canvas><div id=vig></div><script>${RNG}
const c=document.getElementById('c'),x=c.getContext('2d'),X=800,L=530,RR=1070,TOP=215,BOT=790;
let g=x.createLinearGradient(0,770,0,900);g.addColorStop(0,'#1b1710');g.addColorStop(1,'#0a0a0d');x.fillStyle=g;x.fillRect(0,770,1600,130);
g=x.createRadialGradient(X,800,20,X,800,520);g.addColorStop(0,'rgba(243,178,60,.34)');g.addColorStop(1,'rgba(243,178,60,0)');x.save();x.translate(0,560);x.scale(1,.3);x.fillStyle=g;x.fillRect(200,0,1200,1200);x.restore();
const jar=()=>{x.beginPath();x.moveTo(L+70,TOP);x.lineTo(RR-70,TOP);x.bezierCurveTo(RR-66,TOP+60,RR,TOP+60,RR,TOP+130);x.lineTo(RR,BOT-50);x.quadraticCurveTo(RR,BOT,RR-50,BOT);x.lineTo(L+50,BOT);x.quadraticCurveTo(L,BOT,L,BOT-50);x.lineTo(L,TOP+130);x.bezierCurveTo(L,TOP+60,L+66,TOP+60,L+70,TOP);x.closePath()};
const COL=['#F3B23C','#F3B23C','#FFD58A','#5E86F0','#3DCB8A','#EE5D57','#ECEEF1','#9B7BFF'];
x.save();jar();x.clip();x.fillStyle='rgba(20,26,40,.9)';x.fillRect(0,0,1600,900);
const r=31;let rows=[];for(let j=0,y=BOT-r-6;y>TOP+120;j++,y-=r*1.72){for(let i=0,px=L+r+4+(j%2?r:0);px<RR-r+8;i++,px+=r*2.02)rows.push([px+(R()-.5)*7,y+(R()-.5)*7,r*(.94+R()*.1)])}
rows.sort((a,b)=>a[1]-b[1]);const topY=TOP+120;
for(const [px,py,rr] of rows){if(py<topY+45&&R()<.35)continue;const col=COL[Math.floor(R()*COL.length)];x.beginPath();x.arc(px,py,rr,0,7);x.fillStyle=col;x.fill();
 g=x.createRadialGradient(px-rr*.4,py-rr*.45,rr*.05,px,py,rr*1.05);g.addColorStop(0,'rgba(255,255,255,.85)');g.addColorStop(.22,'rgba(255,255,255,.18)');g.addColorStop(.6,'rgba(0,0,0,.05)');g.addColorStop(1,'rgba(0,0,0,.62)');x.fillStyle=g;x.fill()}
g=x.createLinearGradient(L,0,RR,0);g.addColorStop(0,'rgba(0,0,10,.6)');g.addColorStop(.18,'rgba(0,0,0,0)');g.addColorStop(.8,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,10,.62)');x.fillStyle=g;x.fillRect(L,TOP,RR-L,BOT-TOP);x.restore();
jar();x.strokeStyle='rgba(190,215,255,.5)';x.lineWidth=5;x.shadowColor='rgba(140,180,255,.6)';x.shadowBlur=18;x.stroke();x.shadowBlur=0;
x.beginPath();x.moveTo(L+34,TOP+150);x.lineTo(L+34,BOT-90);x.strokeStyle='rgba(255,255,255,.34)';x.lineWidth=14;x.lineCap='round';x.stroke();
x.fillStyle='rgba(200,220,255,.18)';x.strokeStyle='rgba(200,220,255,.6)';x.lineWidth=4;x.beginPath();x.roundRect(L+48,TOP-46,RR-L-96,46,14);x.fill();x.stroke();
x.textAlign='center';x.textBaseline='middle';[['250',300,330,-9,.5],['1.500',255,560,6,.34],['420',1330,300,8,.5],['98',1300,560,-7,.36]].forEach(([s,a,b,rot,o])=>{x.save();x.translate(a,b);x.rotate(rot*Math.PI/180);x.font='800 104px system-ui';x.fillStyle='rgba(255,213,138,'+o+')';x.fillText(s,0,0);x.restore()});
</script>` },

  // ---------------- Zuordnen: Rangtafel mit Auswahlkarten ----------------
  'mode-zuordnen': { w: 1600, h: 900, html: BASE + `<style>#v{position:absolute;inset:0;perspective:1200px;perspective-origin:50% 35%;background:radial-gradient(ellipse at 45% 30%,#1b2a52,#05060f 72%)}
#b{position:absolute;left:180px;top:120px;width:560px;display:grid;gap:16px;transform:rotateY(16deg) rotateX(4deg);transform-origin:100% 50%}
.s{height:92px;border-radius:18px;display:flex;align-items:center;gap:24px;padding:0 24px;font:800 50px system-ui;color:#F3B23C;background:linear-gradient(145deg,rgba(255,255,255,.09),rgba(255,255,255,.02));box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 20px 40px rgba(0,0,0,.45)}
.s i{flex:1;height:14px;border-radius:7px;background:rgba(255,255,255,.12)}.s.on{box-shadow:inset 0 0 0 3px #7096F0,0 0 40px rgba(112,150,240,.35)}.s.ok i{background:linear-gradient(90deg,#3DCB8A,#9BE8C3)}
#o{position:absolute;right:150px;top:150px;width:600px;display:grid;grid-template-columns:1fr 1fr;gap:14px;transform:rotateY(-16deg) rotateX(4deg);transform-origin:0 50%}
.o{height:70px;border-radius:14px;background:linear-gradient(145deg,#24314f,#172238);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 14px 30px rgba(0,0,0,.5);display:flex;align-items:center;padding:0 20px}
.o i{height:12px;border-radius:6px;background:rgba(255,255,255,.3)}.o.used{opacity:.4}.o.pick{background:linear-gradient(145deg,#F3B23C,#c98a1c);box-shadow:0 0 50px rgba(243,178,60,.5)}.o.pick i{background:rgba(31,21,3,.55)}
#l{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,transparent 45%,rgba(0,0,0,.75))}</style>
<div id=v><div id=b></div><div id=o></div></div><div id=l></div><script>
const b=document.getElementById('b');[['3','ok'],['8','on'],['12',''],['17','ok'],['20','']].forEach(([n,c])=>{const d=document.createElement('div');d.className='s '+c;d.innerHTML=n+'<i></i>';b.appendChild(d)});
const o=document.getElementById('o');[70,55,82,60,48,75,66,58,80,52,62,72].forEach((w,i)=>{const d=document.createElement('div');d.className='o'+(i==4?' pick':i%5==1?' used':'');d.innerHTML='<i style="width:'+w+'%"></i>';o.appendChild(d)});
</script>` },

  // ---------------- Reihenfolge: Ranglisten-Türme ----------------
  'mode-reihenfolge': { w: 1600, h: 900, html: BASE + `<style>#v{position:absolute;inset:0;perspective:1200px;perspective-origin:50% 20%;background:radial-gradient(ellipse at 50% 20%,#241a4a,#05060f 70%)}
#s{position:absolute;left:50%;bottom:150px;transform-style:preserve-3d;transform:rotateX(-8deg) rotateY(-22deg)}
.b{position:absolute;bottom:0;width:120px;transform-style:preserve-3d}
.b .f,.b .r,.b .tp{position:absolute;left:0}
.b .f{width:120px;bottom:0;border-radius:10px 10px 0 0;background:linear-gradient(#b9a4ff,#4b2fb3);box-shadow:0 0 50px rgba(155,123,255,.45),inset 0 2px 0 rgba(255,255,255,.6)}
.b .r{width:120px;bottom:0;transform-origin:right;transform:rotateY(-90deg);background:linear-gradient(#6a52c9,#2a1a70)}
.b .tp{width:120px;height:120px;transform-origin:top;transform:rotateX(90deg);background:#c7b8ff}
.b em{position:absolute;left:0;width:120px;transform:translateZ(1px);text-align:center;font:800 56px system-ui;color:#fff;font-style:normal;text-shadow:0 4px 20px rgba(0,0,0,.6)}
#fl{position:absolute;left:-700px;top:-40px;width:1800px;height:900px;transform:rotateX(90deg);transform-origin:top;background:radial-gradient(ellipse,rgba(155,123,255,.22),transparent 60%)}
#l{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,transparent 45%,rgba(0,0,0,.75))}</style>
<div id=v><div id=s><div id=fl></div></div></div><div id=l></div><script>
const s=document.getElementById('s');const H=[560,470,390,320,250,190,130];
H.forEach((h,i)=>{const b=document.createElement('div');b.className='b';b.style.left=(i*170-600)+'px';b.innerHTML='<div class=r style="height:'+h+'px"></div><div class=f style="height:'+h+'px"></div><em style="bottom:'+(h-80)+'px">'+(i+1)+'</em>';s.appendChild(b)});
</script>` }
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    if (u.startsWith('/scene/')) { const k = u.slice(7); res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(SCENES[k].html); }
    const f = u === '/art/space.jpg' ? path.join(os.tmpdir(), 'd20-space.jpg') : u.startsWith('/data/') ? path.join(ROOT, u) : path.join(ROOT, 'public', u);
    fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : f.endsWith('.jpg') ? 'image/jpeg' : 'application/octet-stream' }); res.end(d); });
  });
  await new Promise(r => srv.listen(0, r));
  const port = srv.address().port, br = await chromium.launch();
  const only = process.argv.slice(2);
  for (const [k, s] of Object.entries(SCENES)) {
    if (only.length && !only.includes(k)) continue;
    const pg = await br.newPage({ viewport: { width: s.w, height: s.h } });
    await pg.goto(`http://localhost:${port}/scene/${k}`);
    if (s.wait) await pg.waitForFunction(t => document.title === t, s.wait, { timeout: 20000 });
    await pg.waitForLoadState('networkidle'); await pg.waitForTimeout(300);
    const file = TMP.has(k) ? path.join(os.tmpdir(), 'd20-' + k + '.jpg') : path.join(OUT, k + '.jpg');
    await pg.screenshot({ path: file, type: 'jpeg', quality: k === 'space' ? 88 : 80 });
    console.log(k, Math.round(fs.statSync(file).size / 1024) + ' KB');
    await pg.close();
  }
  await br.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
