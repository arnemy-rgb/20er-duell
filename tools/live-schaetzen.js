// Prüfung nach dem Einspielen: spielt „Schätzen“ zu dritt über die öffentliche Adresse. Auf dem Server aufrufen:
// node live-schaetzen.js <Release-Ordner>
const R=process.argv[2],fs=require('fs'),c=require('crypto');
const WS=require(R+'/node_modules/ws');const H=f=>c.createHash('sha256').update(fs.readFileSync(R+'/'+f)).digest('hex').slice(0,16);
const DB=Object.fromEntries(JSON.parse(fs.readFileSync(R+'/data/schaetzen.json','utf8')).q.map(q=>[q.q,q]));
const sl=t=>new Promise(r=>setTimeout(r,t)),until=async(f,m=20000)=>{const t=Date.now();while(Date.now()-t<m){if(f())return true;await sl(15)}throw new Error('Zeit: '+f)};
const mk=()=>new Promise((ok,no)=>{const w=new WS('wss://20er-duell.ample.run');w.raw=[];w.on('message',d=>{const m=JSON.parse(d);w.raw.push(String(d));if(m.t==='st')w.st=m;if(m.t==='err')console.log('err',m.m)});w.on('open',()=>ok(w));w.on('error',no)});
const tx=(w,o)=>w.send(JSON.stringify(o)),de=x=>String(x).replace('.',',');
(async()=>{console.log('Hash',['server.js','lib/schaetzen.js','data/schaetzen.json','public/index.html','public/settings.js','public/art/mode-schaetzen.jpg'].map(H).join(' '));
 const g=await fetch('https://20er-duell.ample.run/art/mode-schaetzen.jpg');console.log('Bild',g.status,(await g.arrayBuffer()).byteLength,'Version',JSON.parse(fs.readFileSync(R+'/package.json')).version);
 const W=[await mk(),await mk(),await mk()];tx(W[0],{t:'create',name:'Test 1',av:0});await until(()=>W[0].st);console.log('Modi',W[0].st.S.dm.length,W[0].st.S.dw,'Warnung',W[0].st.warn||'keine');
 for(const i of[1,2]){tx(W[i],{t:'join',code:W[0].st.code,name:'Test '+(i+1),av:i});await until(()=>W[i].st)}
 tx(W[0],{t:'set',k:'art',v:'einzel'});tx(W[0],{t:'set',k:'mode',v:'Schaetzen'});await until(()=>W[0].st.S.art==='einzel'&&W[0].st.S.mode==='Schaetzen');tx(W[0],{t:'start'});await until(()=>W.every(w=>w.st.ph==='rules'));W.forEach(w=>tx(w,{t:'rready'}));
 let leak=0,n=0,tot;await until(()=>W.every(w=>w.st.z&&w.st.z.cur));
 while(W[0].st.ph==='schaetz'&&n<9){n++;await until(()=>W.every(w=>w.st.z.cur.n===n&&w.st.z.cur.ph==='ask'));const cur=W[0].st.z.cur,q=DB[cur.q];tot=cur.tot;W.forEach(w=>w.mark=w.raw.length);
  tx(W[0],{t:'zput',n,v:de(q.v)});tx(W[1],{t:'zput',n,v:de(n===2?q.v:q.v*2)});await until(()=>W[2].st.z.cur.in&&W[2].st.z.cur.in.length===2);leak+=W[2].raw.slice(W[2].mark).filter(x=>x.includes(q.e)||x.includes('"sol"')||x.includes('"tips":[')).length;
  tx(W[2],{t:'zput',n,v:de(q.v*4)});await until(()=>W.every(w=>w.st.z.cur.ph==='reveal'));console.log('Frage',n,q.id,'Punkt an',W[0].st.z.cur.win.join('+'));W.forEach(w=>tx(w,{t:'ready'}));await until(()=>W[0].st.ph!=='schaetz'||W[0].st.z.cur.n>n)}
 console.log('Zeit je Frage',tot,'ms; Lecks',leak,'; Phase',W[0].st.ph,JSON.stringify(W[0].st.z.res));tx(W[0],{t:'tolobby'});await sl(200);W.forEach(w=>{tx(w,{t:'leave'})});await sl(200);process.exit(0)})().catch(e=>{console.log('FEHLER',e.message);process.exit(1)});
