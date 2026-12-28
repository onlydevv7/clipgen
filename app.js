const $=i=>document.getElementById(i),cv=$('cv'),g=cv.getContext('2d'),vid=document.createElement('video');vid.playsInline=true;
let P,cur=0,T=0,playing=false,sel=null,busy=false,ac,out,vg,live=[],imgs={},bufs={};
const say=m=>$('msg').textContent=m,uid=()=>Math.random().toString(36).slice(2),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const CAPS={jumpscare:["POV: I wasn't ready for that","POV: my soul left 💀","POV: bro said it's safe","POV: I should've stayed home"],chase:["POV: you have to run NOW","POV: he really left me alone","POV: that was NOT the plan","POV: it picked me"],fail:["POV: my survival instincts left","POV: that was NOT the plan","POV: I made it worse","POV: skill issue 💀"],suspense:["POV: I have to go first","POV: something feels wrong","POV: nobody wants to open it","POV: it's too quiet"],friend:["POV: never trust your teammate","POV: he really left me","POV: my friend had a 'plan'","POV: bro used me as bait"]};
const REACT={jumpscare:['Scared','Cat reactions','boom'],chase:['Shocked','Scared','hit'],fail:['Laughing','Funny','fall'],suspense:['Suspense','Confused','riser'],friend:['Shocked','Funny','scratch']};
const CATS=['Funny','Shocked','Confused','Scared','Crying','Cat reactions','Laughing','Suspense'];
// storage
const db=new Promise((ok,no)=>{const r=indexedDB.open('clipforge',1);r.onupgradeneeded=()=>r.result.createObjectStore('p',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=no});
const tx=async(m,f)=>{const d=await db;return new Promise((ok,no)=>{const t=d.transaction('p',m),r=f(t.objectStore('p'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error)})};
let st;const save=()=>{clearTimeout(st);st=setTimeout(()=>tx('readwrite',s=>s.put(P)).catch(()=>say('Could not save: browser storage may be full')),500)};
const C=()=>P.clips[cur];
// sounds, synthesized so there are no licensing issues: [wave, from Hz, to Hz, seconds, noise]
const SYN={boom:['sine',120,30,1.2,.3],pop:['sine',300,900,.15,0],meow:['sawtooth',800,450,.6,0],fall:['triangle',900,120,.9,0],impact:['square',90,40,.7,.7],scratch:['sawtooth',1500,200,.35,.6],riser:['sawtooth',100,900,1.5,.1],hit:['square',220,70,.5,.4]};
function audio(){if(ac)return;ac=new AudioContext();out=ac.createGain();out.connect(ac.destination);vg=ac.createGain();ac.createMediaElementSource(vid).connect(vg);vg.connect(out);
 for(const[k,[w,a,b,d,n]]of Object.entries(SYN)){const r=ac.sampleRate,buf=ac.createBuffer(1,d*r,r),x=buf.getChannelData(0);let ph=0;for(let i=0;i<x.length;i++){const q=i/x.length;ph=(ph+(a+(b-a)*q)/r)%1;const s=w=='sine'?Math.sin(ph*6.283):w=='square'?(ph<.5?1:-1):w=='triangle'?4*Math.abs(ph-.5)-1:2*ph-1;x[i]=(s*(1-n)+(Math.random()*2-1)*n)*(1-q)*.5}bufs[k]=buf}}
async function loadSounds(){audio();for(const s of P.sounds)bufs[s.id]??=await ac.decodeAudioData(await s.blob.arrayBuffer())}
// history
const snap=c=>JSON.stringify({...c,h:undefined,f:undefined});
function mark(c=C()){c.h.push(snap(c));if(c.h.length>100)c.h.shift();c.f=[]}
function step(a,b){stop();const c=C();if(!c?.[a].length)return;c[b].push(snap(c));Object.assign(c,JSON.parse(c[a].pop()));sel=null;ui();save()}
// analysis
const seek=t=>new Promise(ok=>{vid.onseeked=()=>{vid.onseeked=null;ok()};vid.currentTime=t});
async function analyze(){const dur=vid.duration,dt=Math.max(.5,dur/1200),s=document.createElement('canvas'),x=s.getContext('2d',{willReadFrequently:true});s.width=64;s.height=36;
 let au=null;try{if(P.video.size<5e8)au=await ac.decodeAudioData(await P.video.arrayBuffer())}catch{}
 let prev,m=[],l=[];for(let t=0;t<dur;t+=dt){await seek(t);x.drawImage(vid,0,0,64,36);const d=x.getImageData(0,0,64,36).data;let q=0;if(prev)for(let i=0;i<d.length;i+=4)q+=Math.abs(d[i]-prev[i])+Math.abs(d[i+1]-prev[i+1]);m.push(q/(2304*510));prev=d;
  let e=0;if(au){const a=au.getChannelData(0),f=t*au.sampleRate|0,z=Math.min(a.length,(t+dt)*au.sampleRate|0);for(let i=f;i<z;i+=16)e+=a[i]**2;e=Math.sqrt(e/((z-f)/16||1))}l.push(e);$('prog').value=t/dur}
 const mm=Math.max(...m,1e-6),ml=Math.max(...l,1e-6),pk=m.map((v,i)=>({t:i*dt,m:v/mm,a:l[i]/ml,j:Math.max(0,l[i]-(l[i-1]||0))/ml})).sort((p,q)=>(q.m+q.a+q.j)-(p.m+p.a+p.j));
 const len=Math.min(12,dur),got=[];for(const p of pk){const start=clamp(p.t-3,0,dur-len);if(got.every(o=>Math.abs(o.start-start)>=len))got.push({start,p});if(got.length>=+$('n').value)break}
 P.clips=got.sort((a,b)=>a.start-b.start).map(({start,p})=>{const type=p.j>.35?'jumpscare':p.m>.6?'chase':p.a>.6?'fail':'suspense';const c={start,end:start+len,type,speed:1,vol:1,zoom:1,x:0,y:0,rot:0,auto:true,items:[],h:[],f:[]};fill(c,clamp(p.t-start,0,len-2.5));return c});
 cur=0;T=0;$('prog').value=1;say(got.length<+$('n').value?`Video only fits ${got.length} separate clips`:`${got.length} clips created${au?'':' (picture only: audio could not be read)'}`)}
function fill(c,at){const[a,b,snd]=REACT[c.type],m=P.memes.find(m=>m.cat==a)||P.memes.find(m=>m.cat==b);
 c.items=[{id:uid(),k:'cap',t:0,d:3.5,text:CAPS[c.type][0],x:.5,y:.18,size:72,color:'#ffffff',font:'Impact',anim:'pop'},{id:uid(),k:'snd',t:at,d:1.5,snd,vol:.8,fade:.1}];
 if(m&&c.auto)c.items.push({id:uid(),k:'img',t:at+.2,d:2,img:m.id,x:.72,y:.68,size:.4,anim:'pop'})}
// render
function draw(){g.fillStyle='#000';g.fillRect(0,0,1080,1920);const c=P&&C();if(!c||!vid.videoWidth)return;
 const k=Math.max(1080/vid.videoWidth,1920/vid.videoHeight)*c.zoom,w=vid.videoWidth*k,h=vid.videoHeight*k;g.save();g.translate(540+c.x*540,960+c.y*960);g.rotate(c.rot*Math.PI/180);g.drawImage(vid,-w/2,-h/2,w,h);g.restore();
 for(const i of c.items){const u=T-i.t;if(i.k=='snd'||u<0||u>i.d)continue;const e=Math.min(1,u/.25);g.save();g.translate(i.x*1080,i.y*1920);
  if(i.anim=='fade')g.globalAlpha=Math.min(e,(i.d-u)/.25);if(i.anim=='pop'){const z=.6+.4*e;g.scale(z,z)}if(i.anim=='slide')g.translate((1-e)*700,0);if(i.anim=='zoom'){const z=1+u/i.d*.25;g.scale(z,z)}
  if(i.k=='img'){const im=imgs[i.img];if(im){const W=1080*i.size,H=W*im.height/im.width;g.drawImage(im,-W/2,-H/2,W,H)}}
  else{g.font=`bold ${i.size}px ${i.font}`;g.textAlign='center';g.lineWidth=i.size/7;g.strokeStyle='#000';g.lineJoin='round';g.fillStyle=i.color;let line='',L=[];for(const o of i.text.split(' ')){if(line&&g.measureText(line+' '+o).width>960){L.push(line);line=o}else line=line?line+' '+o:o}L.push(line).toString();L.forEach((s,n)=>{g.strokeText(s,0,n*i.size*1.15);g.fillText(s,0,n*i.size*1.15)})}g.restore()}}
// playback and export
const len=c=>(c.end-c.start)/c.speed;
function stop(){playing=false;vid.pause();live.forEach(s=>{try{s.stop()}catch{}});live=[];$('play').textContent='Play'}
async function play(from){stop();const c=C();await loadSounds();await ac.resume();T=from>=len(c)-.05?0:from;await seek(c.start+T*c.speed);vid.playbackRate=c.speed;vg.gain.value=c.vol;
 const t0=ac.currentTime;for(const i of c.items){if(i.k!='snd'||!bufs[i.snd]||i.t+i.d<=T)continue;const s=ac.createBufferSource(),v=ac.createGain(),a=t0+Math.max(0,i.t-T),z=t0+i.t+i.d-T,f=Math.min(i.fade,i.d/2);s.buffer=bufs[i.snd];v.gain.setValueAtTime(f?0:i.vol,a);v.gain.linearRampToValueAtTime(i.vol,a+f);v.gain.setValueAtTime(i.vol,Math.max(a+f,z-f));v.gain.linearRampToValueAtTime(f?0:i.vol,z);s.connect(v).connect(out);s.start(a,Math.max(0,T-i.t));s.stop(z);live.push(s)}
 await vid.play();playing=true;$('play').textContent='Pause'}
function loop(){if(playing){const c=C();T=(vid.currentTime-c.start)/c.speed;if(T>=len(c)||vid.ended){stop();T=len(c);done?.()}$('seek').value=T}draw();requestAnimationFrame(loop)}
let done;
async function record(){await loadSounds();const type=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t)),dest=ac.createMediaStreamDestination();out.connect(dest);
 const s=cv.captureStream(30);s.addTrack(dest.stream.getAudioTracks()[0]);const r=new MediaRecorder(s,{mimeType:type,videoBitsPerSecond:8e6}),parts=[];r.ondataavailable=e=>parts.push(e.data);
 const end=new Promise(ok=>r.onstop=ok),fin=new Promise(ok=>done=ok);await play(0);r.start();await fin;r.stop();await end;done=null;out.disconnect(dest);
 return{blob:new Blob(parts,{type}),ext:type.includes('mp4')?'mp4':'webm'}}
const dl=(b,n)=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click()};
async function exporting(all){if(busy||!C())return;busy=true;document.querySelector('main').style.pointerEvents='none';const keep=cur;
 try{const z=all?new JSZip():null;for(const i of all?P.clips.keys():[cur]){cur=i;say(`Exporting clip ${i+1} of ${P.clips.length} in real time. Keep this tab visible.`);const{blob,ext}=await record(),n=`clip-${i+1}.${ext}`;all?z.file(n,blob):dl(blob,n)}
  if(all)dl(await z.generateAsync({type:'blob'}),'clipforge.zip');say('Export finished')}catch(e){say('Export failed: '+e.message)}
 cur=keep;busy=false;document.querySelector('main').style.pointerEvents='';ui()}
// interface
function el(tag,o={},...kids){const e=Object.assign(document.createElement(tag),o);e.append(...kids);return e}
function field(box,label,obj,key,type,a,b,s){let e;if(Array.isArray(type)){e=el('select');for(const v of type)e.add(new Option(Array.isArray(v)?v[1]:v,Array.isArray(v)?v[0]:v))}else e=el('input',{type,min:a,max:b,step:s});e.value=obj[key];
 e.onchange=()=>{stop();mark();obj[key]=type=='range'||type=='number'?+e.value:e.value;const c=C();if(key=='start')c.start=clamp(c.start,Math.max(0,c.end-20),c.end-1);if(key=='end')c.end=clamp(c.end,c.start+1,Math.min(vid.duration,c.start+20));if(c.speed&&len(c)>20)c.end=c.start+20*c.speed;if(key=='type')fill(c,3);ui();save()};box.append(el('label',{},label+' ',e))}
const btn=(t,f)=>el('button',{textContent:t,onclick:f});
function ui(){const c=C();$('tabs').replaceChildren(...P.clips.map((_,i)=>el('button',{textContent:'Clip '+(i+1),className:i==cur?'on':'',onclick:()=>{stop();cur=i;T=0;sel=null;ui();if(C())seek(C().start)}})));
 $('lib').replaceChildren(...P.memes.map(m=>{const s=el('select');CATS.forEach(v=>s.add(new Option(v)));s.value=m.cat;s.onchange=()=>{m.cat=s.value;save()};return el('div',{},el('img',{src:imgs[m.id]?.src}),el('input',{value:m.name,onchange:e=>{m.name=e.target.value;save();ui()}}),s,btn('Add to clip',()=>add({k:'img',img:m.id,d:2,x:.5,y:.65,size:.4,anim:'pop'})),btn('Delete',()=>{if(confirm('Delete this image from every clip?')){P.memes=P.memes.filter(x=>x!=m);P.clips.forEach(c=>c.items=c.items.filter(i=>i.img!=m.id));ui();save()}}))}));
 const p=$('props');p.replaceChildren();$('tl').replaceChildren();if(!c)return;$('seek').max=len(c);
 field(p,'Scene type (resets items)',c,'type',Object.keys(CAPS));field(p,'Trim start (s)',c,'start','number',0,1e5,.1);field(p,'Trim end (s)',c,'end','number',0,1e5,.1);field(p,'Speed',c,'speed','number',.5,2,.25);field(p,'Game volume',c,'vol','range',0,1,.05);field(p,'Zoom / crop',c,'zoom','range',.3,3,.05);field(p,'Move sideways',c,'x','range',-1,1,.02);field(p,'Move up/down',c,'y','range',-1,1,.02);field(p,'Rotate',c,'rot','range',-180,180,1);
 p.append(btn('Add caption',()=>add({k:'cap',text:'POV:',d:3,x:.5,y:.2,size:72,color:'#ffffff',font:'Impact',anim:'fade'})),btn('Add sound',()=>add({k:'snd',snd:'pop',d:1,vol:.8,fade:0})),btn(c.auto?'Auto images: on':'Auto images: off',()=>{mark();c.auto=!c.auto;if(!c.auto)c.items=c.items.filter(i=>i.k!='img');ui();save()}));
 const i=c.items.find(i=>i.id==sel);if(i){p.append(el('hr'));field(p,'Appears at (s)',i,'t','number',0,20,.1);field(p,'Duration (s)',i,'d','number',.1,20,.1);
  if(i.k=='cap'){field(p,'Text',i,'text','text');p.append(...CAPS[c.type].map((t,n)=>btn(t+(n?'':' (recommended)'),()=>{mark();i.text=t;ui();save()})));field(p,'Font',i,'font',['Impact','Arial','Georgia','Verdana','Courier New']);field(p,'Size',i,'size','range',30,160,2);field(p,'Color',i,'color','color')}
  if(i.k=='img'){field(p,'Image',i,'img',P.memes.map(m=>[m.id,m.name]));field(p,'Size',i,'size','range',.1,1,.02)}
  if(i.k=='snd'){field(p,'Sound',i,'snd',[...Object.keys(SYN),...P.sounds.map(s=>[s.id,s.name])]);field(p,'Volume',i,'vol','range',0,1,.05);field(p,'Fade (s)',i,'fade','range',0,1,.05)}
  else{field(p,'Horizontal',i,'x','range',0,1,.01);field(p,'Vertical',i,'y','range',0,1,.01);field(p,'Animation',i,'anim',['pop','fade','slide','zoom','none'])}
  p.append(btn('Delete item',()=>{mark();c.items=c.items.filter(x=>x!=i);ui();save()}))}
 $('tl').append(el('div',{className:'track'},el('div',{className:'it',textContent:`Gameplay ${c.start.toFixed(1)}–${c.end.toFixed(1)}s`,style:'width:100%'})));
 for(const k of['cap','img','snd']){const tr=el('div',{className:'track',title:{cap:'Captions',img:'Images',snd:'Sounds'}[k]});for(const i of c.items.filter(i=>i.k==k)){const b=el('div',{className:'it'+(i.id==sel?' on':''),textContent:i.text||i.snd&&(P.sounds.find(s=>s.id==i.snd)?.name||i.snd)||'image'});b.style.left=i.t/len(c)*100+'%';b.style.width=Math.min(i.d,len(c)-i.t)/len(c)*100+'%';
   b.onpointerdown=e=>{stop();const x=e.clientX,t=i.t,old=snap(c);b.setPointerCapture(e.pointerId);b.onpointermove=m=>{i.t=clamp(t+(m.clientX-x)/tr.clientWidth*len(c),0,len(c)-.1);b.style.left=i.t/len(c)*100+'%'};b.onpointerup=()=>{if(i.t!=t){c.h.push(old);c.f=[]}sel=i.id;ui();save()}};tr.append(b)}$('tl').append(tr)}}
function add(o){if(!C())return;mark();const i={id:uid(),...o,t:clamp(T,0,len(C())-.5)};C().items.push(i);sel=i.id;ui();save()}
// projects
function loadImg(m){return new Promise(ok=>{const im=new Image();im.onload=()=>{imgs[m.id]=im;ok()};im.onerror=ok;im.src=URL.createObjectURL(m.blob)})}
async function loadVideo(){URL.revokeObjectURL(vid.src);$('info').textContent='';if(!P.video){vid.removeAttribute('src');vid.load();return}vid.src=URL.createObjectURL(P.video);
 await new Promise((ok,no)=>{vid.onloadeddata=ok;vid.onerror=()=>no(Error('This browser cannot play that file. Convert it to H.264 MP4.'))});$('info').textContent=`${P.video.name}: ${vid.duration.toFixed(1)}s, ${vid.videoWidth}×${vid.videoHeight}`}
async function open(p){stop();P=p;cur=0;sel=null;T=0;await Promise.all(P.memes.map(loadImg));try{await loadVideo();if(C())await seek(C().start)}catch(e){say(e.message)}await list();ui()}
async function list(){const a=await tx('readonly',s=>s.getAll());if(!a.some(x=>x.id==P.id))a.push(P);$('proj').replaceChildren(...a.map(x=>new Option(x.name,x.id)));$('proj').value=P.id}
const fresh=()=>({id:uid(),name:'Untitled project',clips:[],memes:[],sounds:[]});
async function upload(f){if(!f)return;stop();P.video=f;P.clips=[];$('prog').removeAttribute('value');try{await loadVideo();$('prog').value=1;say('Video ready');save()}catch(e){P.video=null;$('prog').value=0;say(e.message)}ui()}
$('file').onchange=e=>upload(e.target.files[0]);$('drop').ondragover=e=>e.preventDefault();$('drop').ondrop=e=>{e.preventDefault();upload(e.dataTransfer.files[0])};
$('go').onclick=async()=>{if(!P.video)return say('Upload a video first');audio();await ac.resume();$('go').disabled=true;say('Scanning motion and loudness…');try{await analyze();await seek(C().start);save()}catch(e){say('Analysis failed: '+e.message)}$('go').disabled=false;ui()};
$('rm').onclick=()=>{if(confirm('Remove the video and its clips?')){stop();P.video=null;P.clips=[];loadVideo();ui();save()}};
$('memes').onchange=async e=>{for(const f of e.target.files){const m={id:uid(),name:f.name.replace(/\.\w+$/,''),cat:CATS.find(c=>f.name.toLowerCase().includes(c.split(' ')[0].toLowerCase()))||'Funny',blob:f};P.memes.push(m);await loadImg(m)}ui();save()};
$('snds').onchange=e=>{for(const f of e.target.files)P.sounds.push({id:uid(),name:f.name,blob:f});ui();save()};
$('play').onclick=()=>playing?stop():C()&&play(T);$('seek').oninput=e=>{stop();if(C()){T=+e.target.value;vid.currentTime=C().start+T*C().speed}};
$('undo').onclick=()=>step('h','f');$('redo').onclick=()=>step('f','h');onkeydown=e=>{if(busy||!e.ctrlKey||e.target.type=='text')return;const k=e.key.toLowerCase();if(k=='z'){e.preventDefault();step('h','f')}if(k=='y'){e.preventDefault();step('f','h')}};
$('exp').onclick=()=>exporting(false);$('zip').onclick=()=>exporting(true);
$('neu').onclick=()=>{const p=fresh();open(p).then(save)};$('ren').onclick=()=>{const n=prompt('Project name',P.name);if(n){P.name=n;tx('readwrite',s=>s.put(P)).then(list)}};
$('del').onclick=async()=>{if(!confirm('Delete this project?'))return;clearTimeout(st);await tx('readwrite',s=>s.delete(P.id));const a=await tx('readonly',s=>s.getAll());open(a[0]||fresh())};
$('proj').onchange=async e=>{await tx('readwrite',s=>s.put(P));open(await tx('readonly',s=>s.get(e.target.value)))};
tx('readonly',s=>s.getAll()).then(a=>open(a[0]||fresh()));loop();
