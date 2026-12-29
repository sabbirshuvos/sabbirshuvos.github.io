'use strict';
// D R I S H T I     |     A portrait in moving type
let photo=new Image();
const source='./portrait.jpg';
const track='./soundtrack.mp3';
let custom=false, ascii=location.hash==='#ascii';
const $=id=>document.getElementById(id);
const cvs=$('art'),ctx=cvs.getContext('2d',{alpha:false});
const portrait=()=>location.hash==='#tall'||(location.hash!=='#render'&&innerHeight>innerWidth*1.15);
let vertical=portrait(),W,H;
function fitCanvas(){
 W=vertical?1080:1920;H=vertical?1920:1080;

cvs.width=W;cvs.height=H;
cvs.style.width='min(100vw,'+(100*W/H)+'vh)';if(CSS.supports('height','100dvh'))cvs.style.width='min(100vw,'+(100*W/H)+'dvh)';
cvs.style.aspectRatio=W+'/'+H;
}
fitCanvas();
const pi=Math.PI,tau=2*pi,cos=Math.cos,sin=Math.sin,exp=Math.exp;
const sat=x=>Math.min(1,Math.max(0,x)),mix=(a,b,q)=>a+(b-a)*q;
const ramp=(a,b,t)=>sat((t-a)/(b-a)),smooth=x=>x*x*(3-2*x),step=(a,b,t)=>smooth(ramp(a,b,t)),ease=(a,b,t)=>{let u=ramp(a,b,t);return u*u*u*(10+u*(-15+6*u))};
const make=(w,h)=>{let a=document.createElement('canvas');a.width=w;a.height=h;return a};
let seed=774025;
function ran(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
let sw=0,sh=0,S=0;
let planes=[];
function blur(src,r){
 let a=new Float32Array(S),b=new Float32Array(S);
 for(let y=0;y<sh;y++){
  let l=y*sw,v=0;
  for(let j=-r;j<=r;j++)v+=src[l+Math.max(j,0)];
  for(let x=0;x<sw;x++){
   a[l+x]=v/(2*r+1);
   v+=src[l+Math.min(sw-1,x+r+1)]-src[l+Math.max(x-r,0)];
  }
 }
 for(let x=0;x<sw;x++){
  let v=0;
  for(let j=-r;j<=r;j++)v+=a[x+Math.max(0,j)*sw];
  for(let y=0;y<sh;y++){
   b[y*sw+x]=v/(2*r+1);
   v+=a[x+Math.min(sh-1,y+r+1)*sw]-a[x+Math.max(y-r,0)*sw];
  }
 }
 return b;
}
function prepare(){
 const scale=Math.min(1,1450/Math.max(photo.naturalWidth,photo.naturalHeight));
 sw=Math.max(4,Math.round(photo.naturalWidth*scale));
 sh=Math.max(4,Math.round(photo.naturalHeight*scale));
 S=sw*sh;
 const b=make(sw,sh).getContext('2d',{willReadFrequently:true});
 b.drawImage(photo,0,0,sw,sh);
 const data=b.getImageData(0,0,sw,sh).data;
 let gray=new Float32Array(S),tint=new Float32Array(S),light=new Float32Array(S);
 for(let i=0;i<S;i++){
   const r=data[4*i]/255,g=data[4*i+1]/255,z=data[4*i+2]/255;
   gray[i]=.285*r+.61*g+.105*z;
   tint[i]=Math.min(1,Math.max(-1,((r-g)*.64+(r-z)*.36)*3.65));
 }
 const lo=blur(gray,4);
 for(let i=0;i<S;i++){
   const u=(i%sw)/sw,v=((i/sw)|0)/sh;
   const matte=step(0,.12,Math.min(u,v,1-u,1-v));
   const focus=custom?1:step(.51,.15,Math.hypot(u-.56,(v-.34)*.8));
   const shade=custom?.93:.28+.72*focus;
   light[i]=sat((gray[i]-.49)*1.18+.49+(gray[i]-lo[i])*.65)*matte*shade;
 }
 planes=[light,blur(light,1),blur(light,2),blur(light,4),blur(tint,1)];
}
function sample(arr,i,wx,wy){
 let up=arr[i]+(arr[i+1]-arr[i])*wx,lo=arr[i+sw]+(arr[i+sw+1]-arr[i+sw])*wx;
 return up+(lo-up)*wy;
}
let atlas;
const cw=32,ch=40,rampGlyph=[' ','.',':','-','=','+','*','x','s','X','e','8','%','#','@','M','W'];
let palette=[
 [255,249,235],[255,236,210],[255,222,187],[255,206,169],[255,184,154],[255,149,143],[247,119,139],
 [220,221,248],[194,201,245],[155,169,236],[126,143,231],[117,127,222],[114,128,199],
 [255,195,112],[255,253,248],[219,199,253]
];
function glyphs(){
 // Sort the type by ink coverage and match each value to a glyph and a light level.
 let buf=make(cw,ch),z=buf.getContext('2d',{willReadFrequently:true});
 const tiles=[];
 for(let i=1;i<rampGlyph.length;i++){
  z.clearRect(0,0,cw,ch);
  z.fillStyle='#fff';z.strokeStyle='#fff';z.textAlign='center';z.textBaseline='alphabetic';
  z.font='bold 41px "DejaVu Sans Mono", "Consolas", monospace';
  let g=rampGlyph[i],met=z.measureText(g);
  let y=ch*.5+(met.actualBoundingBoxAscent-met.actualBoundingBoxDescent)*.5;
  z.fillText(g,cw*.5,y,29);
  if(i>10){z.lineJoin="round";z.lineWidth=i>14?1.95:1.04;z.strokeText(g,cw*.5,y,29)}
  let ar=z.getImageData(0,0,cw,ch),weight=0;
  for(let j=3;j<ar.data.length;j+=4)weight+=ar.data[j]/255;
  tiles.push([weight,ar]);
 }
 tiles.sort((a,b)=>a[0]-b[0]);
 let max=tiles[tiles.length-1][0],temp=make(cw*64,ch),a=temp.getContext('2d');
 for(let i=1;i<64;i++){
  let goal=max*(i/63)**1.10;
  let tx=tiles.find(it=>it[0]>=goal)||tiles.at(-1);
  z.putImageData(tx[1],0,0);
  a.globalAlpha=Math.min(1,goal/tx[0]);a.drawImage(buf,cw*i,0);
 }
 atlas=make(cw*64,ch*palette.length);
 let p=atlas.getContext('2d');
 for(let k=0;k<palette.length;k++){
  p.globalCompositeOperation='source-over';p.drawImage(temp,0,k*ch);
  p.globalCompositeOperation='source-in';p.save();p.beginPath();p.rect(0,k*ch,atlas.width,ch);p.clip();
  p.fillStyle='rgb('+palette[k].join(',')+')';p.fillRect(0,k*ch,atlas.width,ch);p.restore();
 }
}
let cols,rows,items=[],stars,glow,gl,field,tmp,tc,fb,pixels;
function arrange(){
 seed=774025;
 cols=W/8;rows=H/10;items=[];
for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
 let u=(i+.5)/cols-.5,h=(j+.5)/rows-.5,x=u*W,y=h*H;
 let angle=ran()*tau,rad=ran()**.65,branch=Math.floor(ran()*3),q=ran();
 items.push({u,h,x,y,angle,rad,branch,q,k:ran(),p:ran(),v:ran(),f:ran(),
   dist:Math.hypot(x,y),pole:Math.atan2(y,x),
   start:.03+1.02*ran()+Math.abs(u+.04)*.54,
   end:.68+.88*ran()+.23*sin(7*h+u*5),
   gx:Math.round(ran()*53)+9});
}
stars=Array.from({length:285},()=>[ran(),ran(),ran(),ran(),ran(),ran()]);
}
const softOrb=make(160,160);
{let g=softOrb.getContext('2d'),gr=g.createRadialGradient(80,80,0,80,80,80);
 for(let [a,b] of [[0,1],[.055,.85],[.16,.45],[.35,.15],[.65,.04],[1,0]])gr.addColorStop(a,'rgba(255,204,155,'+b+')');
 g.fillStyle=gr;g.fillRect(0,0,160,160)}
function resizeBuffers(){
 arrange();
 glow=make(cols,rows);gl=glow.getContext('2d');
field=gl.createImageData(cols,rows);

// Each glyph is rasterized only once. Display frames are assembled in typed arrays.
tmp=make(W,H);tc=tmp.getContext('2d',{willReadFrequently:true});
fb=tc.createImageData(W,H);pixels=new Uint32Array(fb.data.buffer);
}
resizeBuffers();

const BG=0xff060303;
const glyphCache=[];
function cache(){
 for(let w of [4,6,8,10,12,14,16]){
  let h=Math.round(w*1.25);
  let b=make(w*64,h*palette.length),c=b.getContext('2d',{willReadFrequently:true});
  c.fillStyle='#030306';c.fillRect(0,0,b.width,b.height);
  c.imageSmoothingQuality='high';c.drawImage(atlas,0,0,b.width,b.height);
  let data=new Uint32Array(c.getImageData(0,0,b.width,b.height).data.buffer);
  let p=new Uint32Array(data.length);
  for(let i=0;i<64*palette.length;i++){
   let u=(i%64)*w,v=Math.floor(i/64)*h;
   for(let y=0;y<h;y++){
    let start=(v+y)*b.width+u;
    p.set(data.subarray(start,start+w),i*w*h+y*w);
   }
  }
  glyphCache[w]=p;
 }
}
function scatter(tx,ty,idx,scale,alpha){
 let w=Math.max(4,Math.min(16,2*Math.round(scale*4))),h=Math.round(w*1.25);
 let x=Math.round(tx-w*.5),y=Math.round(ty-h*.5);
 if(x<0||y<0||x+w>W||y+h>H)return;
 let px=glyphCache[w],j=y*W+x,src=idx*w*h,op=Math.round(255*alpha);
 for(let a=0;a<h;a++){
  for(let b=0;b<w;b++){
   let color=px[src++],prev=pixels[j];
   let r=(prev&255)+(((color&255)-3)*op>>8);
   let g=((prev>>8)&255)+((((color>>8)&255)-3)*op>>8);
   let bl=((prev>>16)&255)+((((color>>16)&255)-6)*op>>8);
   pixels[j++]=0xff000000|(Math.min(255,bl)<<16)|(Math.min(255,g)<<8)|Math.min(255,r);
  }
  j+=W-w;
 }
}
function solid(n,idx){
 const w=8,h=10,tile=glyphCache[w],screen=pixels;
 let j=((n/cols)|0)*h*cols*w+(n%cols)*w,src=idx*w*h;
 for(let row=0;row<h;row++){
  screen[j]=tile[src];screen[j+1]=tile[src+1];screen[j+2]=tile[src+2];screen[j+3]=tile[src+3];
  screen[j+4]=tile[src+4];screen[j+5]=tile[src+5];screen[j+6]=tile[src+6];screen[j+7]=tile[src+7];
  src+=w;j+=cols*w;
 }
}

let style=0,zoom=1;
function render(t){
 if(!planes.length)return;
 // Move the camera from a detail to a centered view over the 20-second loop.
 let z=ease(4.42,7.14,t),out=ease(7.53,11.74,t),wide=ease(12.37,15.71,t);
 const originX=custom?.50:.553,originY=custom?.46:.304;
 const face=custom?.69:.47;
 let x=sw*mix(originX,custom?.50:.504,z), y=sh*originY;
 let l=sw*mix(vertical?face*.75:face,face*.45,z);
 let angle=custom?0:.048*(1-out);
 x=mix(x,sw*originX,out);y=mix(y,sh*(custom?.5:.36),out);
 l=Math.exp(mix(Math.log(l),Math.log(sw*(vertical?.51:.86)),out));
 x=mix(x,sw*(custom?.50:.54),wide);y=mix(y,sh*(vertical?.49:.44),wide);
 l=Math.exp(mix(Math.log(l),Math.log(Math.max(sw*(vertical?.65:1.14),sh*W/H*.79)),wide));
 let push=ease(15.85,19.45,t);l*=1-.082*push;
 l/=zoom;
 const ca=cos(angle),sa=sin(angle);
 let k=step(1.42,3.00,l/cols),r=step(3.15,5.08,l/cols),r2=step(5,9.2,l/cols);
 let p0=planes[0],p1=planes[1],p2=planes[2],p3=planes[3],hue=planes[4];
 let gamma=.36+step(8.45,11.45,t)*.51;
 let ph=t*(tau/20);
 let pulse=step(2.1,3.07,t)*(1-step(16.9,19.4,t));
 ctx.fillStyle='#030306';ctx.fillRect(0,0,W,H);
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
 ctx.globalCompositeOperation='source-over';
 ctx.globalAlpha=.03+.045*(1-pulse);
 ctx.drawImage(softOrb,W*.025,-H*.139,W*.95,H*1.278);
 // Continuous twin tidal streams, rotating in opposite directions at different depths.
 let sweep=ease(1.03,3.1,t)*2.8-1.4;

 let magnify=1+(vertical?.39:.74)*z*(1-out);

 let ix0=W/2,iy0=H/2;
 let vignette=step(700,1450,l);

 let fieldData=field.data;fieldData.fill(0);
 let still=magnify===1;
 pixels.fill(BG);
 ctx.globalAlpha=1;
 for(let n=0;n<items.length;n++){
  let it=items[n],u=it.u*magnify,v=it.h*magnify;
  let onset=ease(it.start,it.start+it.end,t);
  let release=ease(16.96+.42*(it.u+.5)+it.f*.57,18.75+it.q*.98,t);
  let fly=1-onset+release;
  if(fly<.001&&(Math.abs(u)>.509||Math.abs(v)>.511))continue;
  let tx=ix0+W*u,ty=iy0+H*v;
  let tone=0,tint=0,cx=x+l*(ca*u-sa*v*H/W)-.5,cy=y+l*(sa*u+ca*v*H/W)-.5;
  if(cx>=0&&cy>=0&&cx<sw-1&&cy<sh-1){
   let xi=cx|0,yi=cy|0,j=yi*sw+xi,wx=cx-xi,wy=cy-yi;
   tone=sample(p0,j,wx,wy);
   if(k>0)tone=mix(tone,sample(p1,j,wx,wy),k*.76);
   if(r>0)tone=mix(tone,sample(p2,j,wx,wy),r);
   if(r2>0)tone=mix(tone,sample(p3,j,wx,wy),r2);
   tint=sample(hue,j,wx,wy);
  }
  let rim=sat(1.15-1.39*(u*u+.84*v*v));
  tone*=mix(rim,1,vignette);tone=Math.pow(sat(tone),1-.095*step(411,1143,l));
  tone*=.992+.008*sin(it.angle+t*2.7);
  let light=0;
  if(t>1&&t<3.2)light=exp(-Math.pow((u+.15*v-sweep*.59)*13,2))*.33;
  if(t>9&&t<13)light+=exp(-Math.pow((u-.27*v+1.03-.59*(t-9))*17,2))*.19;
  tone+=light*(.21+tone*.78);
  let glyph=Math.round(63*sat(tone)**.99),color=0;
  if(style===0&&gamma>.02){
    let m=tint*gamma*(1.25-.47*tone);
    color=m>0?Math.round(6*Math.min(m,1)):m<-.105?6+Math.round(5.7*Math.min(-m,1)):0;
  }else if(style===1)color=14;
  else if(style===2)color=(it.p<.48?13:1);
  if(light>.063&&style!==1)color=it.p>.5?13:14;
  let scale=1,alpha=1;
  if(fly>.0001){
    const k=it.k, st=it.rad,arm=it.branch;
    const phi=it.angle+ph*2;
    const sx=vertical?ix0+240*sin(it.q*6.3+ph*2+arm*1.62)+(st-.5)*(arm===2?1360:529)*(.75+.25*cos(phi+2))+68*sin(9*it.q+ph*3+arm):960+(it.q-.5)*2340+135*sin(phi+st*2);
    const sy=vertical?iy0+(it.q-.5)*2250+90*cos(phi+st*2):530+(it.q-.5)*-455+Math.sin(it.q*6.3+ph*2+arm*1.63)*136+
      (st-.5)*(arm===2?1240:440)*(.65+.35*cos(phi+2))+
      60*sin(9*it.q+ph*3+arm);
    let envelope=4*fly*(1-fly);
    tx=mix(tx,sx,fly)+envelope*(119*cos(phi)+182*(it.v-.5)+84*sin((ty-iy0)/200+ph));
    ty=mix(ty,sy,fly)+envelope*(107*sin(phi)+142*(it.p-.5)+137*cos((tx-ix0)/242+ph));
    scale=mix(1,(.34+it.v**3*1.53),fly);
    alpha=mix(1,(.184+.76*k**4)*(.48+.52*(.5+.5*cos(phi*2+it.q*18))),fly);
    if(it.f<fly){
     glyph=it.gx;
     if(style!==1)color=it.p<.42?13:it.p<.65?2:14;
    }
  }
  if(ascii){color=style===0?14:style===1?10:13;glyph=Math.round(glyph/3)*3}
  if(glyph<1||tx<-26||tx>W+26||ty<-26||ty>H+26)continue;
  
  if(!ascii&&fly<.96){
   let m=palette[color],w=(1-fly)*(glyph/63)**1.29;
   fieldData[4*n]=m[0]*w;fieldData[4*n+1]=m[1]*w;fieldData[4*n+2]=m[2]*w;fieldData[4*n+3]=255;
  }
  if(fly>.00001)scatter(tx,ty,64*color+glyph,scale,alpha);
  else solid(n,64*color+glyph);
 }
 ctx.globalAlpha=1;
 if(still){ctx.putImageData(fb,0,0)}
 else{
  tc.putImageData(fb,0,0);
  ctx.imageSmoothingQuality='low';
  ctx.drawImage(tmp,ix0*(1-magnify),iy0*(1-magnify),W*magnify,H*magnify);
 }
 ctx.globalCompositeOperation='lighter';
 if(!ascii){
 ctx.globalAlpha=.025+.061*(1-pulse);
 ctx.drawImage(softOrb,W*.025,-H*.139,W*.95,H*1.278);
 gl.putImageData(field,0,0);
 ctx.globalCompositeOperation='lighter';
 ctx.globalAlpha=.147+step(550,1430,l)*.11;ctx.drawImage(glow,ix0*(1-magnify),iy0*(1-magnify),W*magnify,H*magnify);
 for(let a of stars){
  let x=ix0+.59*W*sin(ph+a[0]*tau),y=iy0+(a[1]-.5)*H*1.11+sin(ph*2+a[2]*tau)*107;
  let size=2+Math.pow(a[2],6)*37;
  ctx.globalAlpha=(.26+.57*(1-pulse)+.24*vignette)*(.24+.76*(.5+.5*cos(ph*5+a[4]*tau))**3);
  ctx.drawImage(softOrb,x-size,y-size,2*size,2*size);
 }
 }
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
}
let paused=false, playing=false,start=0,offset=0,timeout=0,lasttime=0;
let seek=$('seek'),statusbar=$('state'),music=new Audio();
const exporting=['#render','#tall'].includes(location.hash);
if(track.length>6){music.preload='none';music.src=track;music.loop=true;music.volume=.83}
let current=()=>paused?offset:playing?music.currentTime%20:((performance.now()-start)/1000+offset)%20;
function update(){
 let t=current();
 if(!paused&&performance.now()-lasttime>=1000/30-1){render(t);lasttime=performance.now()}
 seek.value=t;statusbar.textContent='0:'+String(Math.min(19,Math.floor(t))).padStart(2,'0');
 requestAnimationFrame(update)
}
function jump(v){offset=v%20;start=performance.now();if(playing)music.currentTime=offset;render(offset)}
function play(){
 if(!paused){
   offset=current();paused=true;music.pause();
 }else{
   paused=false;start=performance.now();
   if(playing)music.play().catch(()=>{playing=false;audioIcon()});
 }
 $('playpath').setAttribute('d',paused?'M7 5L18 12L7 19Z':'M8 5v14M16 5v14');
}
function audioIcon(){$('voice').setAttribute('d',playing?'M16 9q3 3 0 6m3-9q6 6 0 12':'M16 10l5 5m0-5-5 5')}
async function sound(){
 offset=current();start=performance.now();
 if(playing){music.pause();playing=false}
 else{music.currentTime=offset;playing=true;if(!paused)try{await music.play()}catch{playing=false}}
 audioIcon()
}
function full(){
 if(!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{});
 else document.exitFullscreen();
}
function show(){
 document.body.classList.remove('hide');clearTimeout(timeout);
 timeout=setTimeout(()=>{if(!paused)document.body.classList.add('hide')},4200)
}
function reset(){zoom=1;jump(0)}
function color(){style=(style+1)%3;render(current())}
$('play').onclick=play;$('again').onclick=reset;$('sound').onclick=sound;$('expand').onclick=full;$('theme').onclick=color;
seek.addEventListener('input',()=>jump(+seek.value));
document.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.target.tagName==='BUTTON'&&e.key==='Enter')return;
 if(e.target===seek&&e.key.startsWith('Arrow'))return;
 const cmd={' ':play,m:sound,r:reset,f:full,c:color,'1':()=>jump(3),'2':()=>jump(11.65),'3':()=>jump(16.4),'arrowright':()=>jump(current()+1),'arrowleft':()=>jump(current()+19)}[e.key.toLowerCase()];
 if(cmd){e.preventDefault();cmd();show()}
});
cvs.addEventListener('dblclick',full);
cvs.addEventListener('wheel',e=>{
 e.preventDefault();zoom=Math.min(3.9,Math.max(.83,zoom*exp(-e.deltaY*.0011)));render(current());
},{passive:false});
document.addEventListener('pointermove',show);
document.addEventListener('pointerdown',show);
document.addEventListener('focusin',show);
function setMode(value){
 ascii=value;
 $('asciiMode').setAttribute('aria-pressed', String(ascii));
 $('glowMode').setAttribute('aria-pressed', String(!ascii));
 style=0;
 if(window.ready)render(current());
 show();
}
$('glowMode').onclick=()=>setMode(false);
$('asciiMode').onclick=()=>setMode(true);
$('pick').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const file=e.target.files[0];
 if(!file)return;
 e.target.value='';
 const url=URL.createObjectURL(file);
 try{
   if(!/^image\/(jpeg|webp|png|avif)$/.test(file.type)||file.size>24000000)throw Error();
   const next=new Image();
   next.src=url;
   await next.decode();
   if(next.naturalWidth*next.naturalHeight>55000000)throw Error();
   photo=next;custom=true;
   prepare();reset();show();
   $('tip').textContent='Your photo stays on this device. Reload to reset.';
 }catch{
   $('tip').textContent='Choose a smaller JPG, PNG, WebP or AVIF image.';
 }finally{
   URL.revokeObjectURL(url);
   clearTimeout(window.tipTimer);
   window.tipTimer=setTimeout(()=>$('tip').textContent='',3700);
 }
};
photo.onerror=()=>{$('name').textContent='Could not load portrait. Reload to try again.'};
photo.onload=()=>{
 prepare();glyphs();cache();$('name').remove();window.ready=true;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){
   paused=true;offset=12;$('playpath').setAttribute('d','M7 5L18 12L7 19Z');
 }
 start=performance.now();setMode(ascii);if(!exporting)requestAnimationFrame(update);
};
if(!exporting){
 window.addEventListener('resize',()=>{
   if(vertical===portrait())return;
   vertical=portrait();fitCanvas();resizeBuffers();
   if(window.ready)render(current());
 });
}
photo.src=source;
