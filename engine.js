/* ===== Study Quest sprite engine (same shading model) ===== */
const LV=(()=>{const v=[-0.5,-0.65,0.6],m=Math.hypot(...v);return v.map(a=>a/m)})();
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
const bay=(x,y)=>BAYER[(y&3)*4+(x&3)];
const hx=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const hash=i=>{const s=Math.sin(i*12.9898+78.233)*43758.5453;return s-Math.floor(s)};
let OX=0,OY=0;
function Buf(w,h){return{w,h,c:new Array(w*h).fill(null)}}
function P(B,x,y,col){x=Math.round(x+OX);y=Math.round(y+OY);if(x<0||y<0||x>=B.w||y>=B.h)return;B.c[y*B.w+x]=col}
function LN(B,x0,y0,x1,y1,col){const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0;for(let i=0;i<=n;i++){const t=n?i/n:0;P(B,x0+(x1-x0)*t,y0+(y1-y0)*t,col)}}
function shape(B,bb,test,ramp,o={}){
  bb=[bb[0]+OX,bb[1]+OY,bb[2]+OX,bb[3]+OY]; const ox=OX,oy=OY;
  const x0=Math.max(0,Math.floor(bb[0])),y0=Math.max(0,Math.floor(bb[1])),x1=Math.min(B.w-1,Math.ceil(bb[2])),y1=Math.min(B.h-1,Math.ceil(bb[3]));
  const bw=x1-x0+1,bh=y1-y0+1;if(bw<=0||bh<=0)return;const m=new Array(bw*bh).fill(null);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){if(o.clip&&!o.clip(x-ox,y-oy))continue;const n=test(x-ox+.5,y-oy+.5);if(n)m[(y-y0)*bw+(x-x0)]=n}
  const inM=(x,y)=>x>=x0&&x<=x1&&y>=y0&&y<=y1&&!!m[(y-y0)*bw+(x-x0)];const n=ramp.length;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const v=m[(y-y0)*bw+(x-x0)];if(!v)continue;
    const [nx,ny]=v,d=Math.min(1,nx*nx+ny*ny),nz=Math.sqrt(1-d),I=nx*LV[0]+ny*LV[1]+nz*LV[2],s=Math.max(0,Math.min(1,(I+.3)/1.25));
    let idx=Math.floor(s*n+(bay(x,y)-.5)*(o.dither??.9))+(o.bias|0);if(o.bands&&y%o.bands===0)idx-=2;idx=Math.max(0,Math.min(n-1,idx));
    if(o.edge!==false&&(!inM(x+1,y)||!inM(x,y+1)))idx=0;B.c[y*B.w+x]=ramp[idx]}}
const E=(B,cx,cy,rx,ry,r,o)=>shape(B,[cx-rx-1,cy-ry-1,cx+rx+1,cy+ry+1],(x,y)=>{const dx=(x-cx)/rx,dy=(y-cy)/ry;return dx*dx+dy*dy<=1?[dx,dy]:null},r,o);
const R=(B,x,y,w,h,r,o={})=>{const rr=o.r||0,cx=x+w/2,cy=y+h/2;return shape(B,[x,y,x+w,y+h],(px,py)=>{if(px<x||py<y||px>x+w||py>y+h)return null;if(rr){const qx=Math.max(x+rr-px,0,px-(x+w-rr)),qy=Math.max(y+rr-py,0,py-(y+h-rr));if(qx*qx+qy*qy>rr*rr)return null}return[(px-cx)/(w/2)*.9,(py-cy)/(h/2)*.4]},r,o)};
const PG=(B,pts,r,o)=>{const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);const mnx=Math.min(...xs),mxx=Math.max(...xs),mny=Math.min(...ys),mxy=Math.max(...ys);const cx=(mnx+mxx)/2,cy=(mny+mxy)/2,hw=(mxx-mnx)/2||1,hh=(mxy-mny)/2||1;
  return shape(B,[mnx-1,mny-1,mxx+1,mxy+1],(x,y)=>{let ins=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const[xi,yi]=pts[i],[xj,yj]=pts[j];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))ins=!ins}return ins?[(x-cx)/hw*.85,(y-cy)/hh*.55]:null},r,o)};
function toCanvas(B){const cv=document.createElement('canvas');cv.width=B.w;cv.height=B.h;const cx=cv.getContext('2d'),id=cx.createImageData(B.w,B.h),d=id.data,cache={};
  B.c.forEach((c,i)=>{if(!c)return;const v=cache[c]||(cache[c]=hx(c));d[i*4]=v[0];d[i*4+1]=v[1];d[i*4+2]=v[2];d[i*4+3]=255});cx.putImageData(id,0,0);return cv}
function finish(B,out='#1a0c06'){const c=B.c.slice();for(let y=0;y<B.h;y++)for(let x=0;x<B.w;x++){const i=y*B.w+x;if(B.c[i])continue;const f=(a,b)=>a>=0&&b>=0&&a<B.w&&b<B.h&&B.c[b*B.w+a];if(f(x-1,y)||f(x+1,y)||f(x,y-1)||f(x,y+1))c[i]=out}B.c=c;return toCanvas(B)}
const mix=(h,t,k)=>{const a=hx(h),b=hx(t);return'#'+a.map((v,i)=>Math.round(v+(b[i]-v)*k).toString(16).padStart(2,'0')).join('')};
const puffTree=(B,x,y,s,dark)=>{const L=RP.leaf,D=dim(RP.leaf);[[-.55,.35,.55],[.55,.35,.55],[0,.1,.62],[-.35,-.35,.5],[.35,-.35,.5],[0,-.75,.45]].forEach(([dx,dy,r],i)=>E(B,x+dx*s,y+dy*s,r*s,r*s*.92,(i<2||dark)?D:L));
  [[-.2,-.95,.18],[.3,-.55,.16],[-.55,-.1,.14]].forEach(([dx,dy,r])=>E(B,x+dx*s,y+dy*s,r*s*1.4,r*s,mk('#a8e070'),{edge:false}))};
const mk=h=>[mix(h,'#0a0614',.72),mix(h,'#0a0614',.42),h,mix(h,'#ffffff',.33),mix(h,'#ffffff',.62)];
const dim=r=>[r[0],r[0],r[1],r[2],r[3]];
const RP={skin:['#6e3a2c','#a85a44','#d8906a','#f4c296','#ffe2c0'],leather:['#2a1408','#4c2a12','#74441e','#9e6630','#c89050'],
 steel:['#262c3c','#465270','#7a8cae','#b8c6e0','#f2f6ff'],gold:['#4e2a06','#8e5410','#d0921a','#ffcc3c','#fff2a0'],
 red:['#34081a','#6a1228','#a01e3a','#d63e56','#ff7c88'],wood:['#2a160a','#523016','#7e4e26','#a8723e','#d29c62'],
 boots:['#24120a','#462612','#6e4020','#9a6236','#c88e58'],stone:['#24201e','#443c36','#6a5e54','#948678','#c0b4a4'],
 fire:['#5a0a00','#a02a00','#e06010','#ffa030','#fff080'],leaf:mk('#4aa83a'),wheat:mk('#e0b040'),soil:mk('#6a4226'),
 carrot:mk('#f07a20'),drag:['#300610','#5e0e1e','#961e34','#d44040','#ff8266'],belly:['#5e320e','#9a5a16','#d8962c','#ffcc5a','#fff0a6'],
 bat:['#1a0a2a','#3a1658','#5e2a8a','#8a4cb8','#c088e8'],glass:mk('#9ad8e8'),moon:mk('#c8d8ff'),roof:mk('#a8402a'),plaster:mk('#e8d4a8'),
 emer:['#063a1e','#0e6a34','#1aa050','#40d878','#a8ffc8'],iron:mk('#8a7a6e'),sail:mk('#f0e6d0'),straw:mk('#d8b050'),void:['#000','#050208','#0a0610','#100a18','#160e20'].map(c=>c.length===4?'#000000':c)};
RP.void=['#000000','#050208','#0a0610','#100a18','#160e20'];

/* ===== Hero (Study Quest avatar, no weapon) with a chore tool ===== */
const HW=84,HH=70,HOX=14,HOY=8;   // sprite buffer; hero drawn at offset so tools fit
function hero(tool,ang){
  const B=Buf(HW,HH);OX=HOX;OY=HOY;
  const hair=mk('#a8432a'),tun=mk('#3258c8'),pan=mk('#6a6a80'),boo=RP.boots,sk=RP.skin;
  if(tool==='basket'){ // basket on far arm, behind body
  }
  PG(B,[[12,27],[17,27],[15.8,38],[11.4,38]],dim(tun));E(B,13.6,39.6,2.5,2.5,dim(sk));
  PG(B,[[17.4,40],[23,40],[21.8,50],[16.8,50]],dim(pan));R(B,14.6,49,6.8,7,dim(boo),{r:1});
  PG(B,[[23,40],[29,40],[30.6,50],[24.6,50]],pan);PG(B,[[23.8,49],[30.8,49],[34.8,53],[34.8,56],[23.8,56]],boo);
  R(B,14,24,17,17,tun,{r:3});R(B,14,37,17,3,RP.leather,{edge:false});R(B,21,37,3,3,RP.gold,{edge:false});
  E(B,22,14,9.5,9.5,hair);E(B,25,17,6.5,6.5,sk);E(B,25,10.5,7,3.5,hair);E(B,19.5,17.5,1.6,2.2,sk);
  for(const ex of[24,28]){P(B,ex,16,'#ffffff');P(B,ex,17,'#20142e');P(B,ex,18,'#20142e')}
  [[23,14],[24,14],[27,14],[28,14],[29,14]].forEach(([x,y])=>P(B,x,y,hair[1]));
  P(B,27,21,'#a33a44');P(B,28,21,'#a33a44');P(B,29,19,'#ff9a88');P(B,23,19,'#ff9a88');
  PG(B,[[28,26],[33,26],[34.4,37],[29.6,37]],tun);
  const a=(ang||0)*Math.PI/180,px=32.5,py=38.6,ca=Math.cos(a),sa=Math.sin(a);
  const T=pts=>pts.map(([x,y])=>{const dx=x-px,dy=y-py;return[px+dx*ca-dy*sa,py+dx*sa+dy*ca]});
  if(tool==='pick'){PG(B,T([[31.4,12],[33.6,12],[33.6,42],[31.4,42]]),RP.wood);PG(B,T([[19,17],[28,11],[32.5,10],[37,11],[46,17],[44,18],[37,14.5],[28,14.5],[21,18]]),RP.steel)}
  if(tool==='hoe'){PG(B,T([[31.4,4],[33.6,4],[33.6,44],[31.4,44]]),RP.wood);PG(B,T([[33,3],[42,3],[42,10],[39,10],[39,6],[33,6]]),RP.steel)}
  if(tool==='sickle'){PG(B,T([[31.2,30],[33.8,30],[33.8,43],[31.2,43]]),RP.wood);PG(B,T([[31.5,31],[30,24],[33,18.5],[39,17],[45,19.5],[40,20],[36,22],[34.5,26],[34,31]]),RP.steel)}
  if(tool==='rod'){PG(B,T([[31.8,-12],[33.2,-12],[33.6,44],[31.4,44]]),RP.wood);E(B,...T([[30,36]])[0],2,2,RP.steel)}
  if(tool==='hammer'){PG(B,T([[31.4,22],[33.6,22],[33.6,43],[31.4,43]]),RP.wood);PG(B,T([[27,16],[38,16],[38,24],[27,24]]),RP.steel)}
  E(B,32.2,38.6,2.6,2.6,sk);
  if(tool==='jar'){R(B,31,31,9,10,RP.glass,{r:2,dither:1.2});R(B,31.5,29,8,2.5,RP.wood);E(B,35.5,37,1.8,1.4,RP.drag,{edge:false})}
  if(tool==='basket'){E(B,37,41,6,3.2,RP.straw,{clip:(x,y)=>y>=39});R(B,31,40,12,6,RP.straw,{bands:2});LN(B,31.5,40,36.5,33,RP.straw[1]);LN(B,36.5,33,42.5,40,RP.straw[1]);
    E(B,34,38.5,1.6,1.4,RP.moon,{edge:false});E(B,38,38,1.6,1.4,RP.moon,{edge:false});E(B,40.5,39,1.2,1.2,RP.leaf,{edge:false})}
  OX=0;OY=0; const cv=finish(B); return cv;
}

/* ===== World ===== */
const W=384,H=200,GY=158,LW=1920;
const ST={forge:200,crops:560,herbs:900,river:1230,grove:1515,mine:1790};
function layer(w,h,fn){const cv=document.createElement('canvas');cv.width=w;cv.height=h;const cx=cv.getContext('2d'),id=cx.createImageData(w,h),d=id.data;
  const set=(x,y,c)=>{x|=0;y|=0;if(x<0||y<0||x>=w||y>=h)return;const v=typeof c==='string'?hx(c):c,i=(y*w+x)*4;d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];d[i+3]=255};fn(set);cx.putImageData(id,0,0);return cv}
const lerp3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const SKY=[[0,'#33407e'],[38,'#5a5aa8'],[72,'#a86aa0'],[100,'#f08a78'],[124,'#ffb468'],[146,'#ffe0a0']].map(([y,c])=>[y,hx(c)]);
const sky=layer(W,H,set=>{for(let y=0;y<H;y++){let k=0;while(k<SKY.length-2&&y>SKY[k+1][0])k++;const[ya,ca]=SKY[k],[yb,cb]=SKY[k+1],t=Math.max(0,Math.min(1,(y-ya)/(yb-ya)));
  for(let x=0;x<W;x++){const q=t*6,f=Math.floor(q),lv=f+((q-f)>bay(x,y)?1:0);set(x,y,lerp3(ca,cb,Math.min(6,lv)/6))}}
  const sx=300,sy=104;for(let y=sy-26;y<=sy+26;y++)for(let x=sx-26;x<=sx+26;x++){const r=Math.hypot(x-sx,y-sy);if(r<12)set(x,y,'#fffbe0');else if(r<16)set(x,y,(r<14||bay(x,y)>.5)?'#fff0b0':'#ffd890');else if(r<22&&bay(x,y)<(22-r)/5)set(x,y,'#ffd890')}
  // fluffy cumulus clouds: overlapping puffs, lit from the sun (upper right), rosy undersides
  const CL=['#9a7aa8','#c094b8','#eab4be','#ffd8cc','#fff4ec'];
  const cloud=(cx,cy,s)=>{const puffs=[[-16,2,9],[-7,-4,11],[5,-7,12],[15,-2,10],[23,3,7],[-24,5,6],[0,3,10]].map(([x,y,r])=>[cx+x*s,cy+y*s,r*s]);
    const base=cy+11*s;
    for(let y=Math.floor(cy-20*s);y<=base;y++)for(let x=Math.floor(cx-32*s);x<=cx+32*s;x++){
      let best=null;for(const[px,py,r]of puffs){const dx=(x-px)/r,dy=(y-py)/r,d=dx*dx+dy*dy;if(d<=1&&(!best||py<best[1]||d<best[3]))best=[dx,dy,r,d]}
      if(!best)continue;const [dx,dy]=best,nz=Math.sqrt(Math.max(0,1-dx*dx-dy*dy));
      let I=(-dy*.75+dx*.35+nz*.55);I=I*.5+.5;I-= Math.max(0,(y-(cy+2*s))/(10*s))*.45;
      let k=Math.floor(I*5+(bay(x,y)-.5)*.9);k=Math.max(0,Math.min(4,k));
      const edge=dx*dx+dy*dy>.86;set(x,y,edge&&k>1?CL[k-1]:CL[k])}};
  cloud(72,40,1.15);cloud(198,64,.8);cloud(268,26,.65);cloud(350,66,.95);
});
const mtn=layer(LW,H,set=>{for(let x=0;x<LW;x++){const u=x/LW*Math.PI*2;const top=Math.round(100+12*Math.sin(u*5+.5)+7*Math.sin(u*11+1.3)+3*Math.sin(u*23));
  for(let y=top;y<GY;y++){let c;if(y===top)c='#ffd0a8';else if(y<top+3)c=(bay(x,y)<.5)?'#e8b0a8':'#b890b8';else{const hz=(y-top)/(GY-top);c=(hz>.4&&bay(x,y)<(hz-.4)*1.6)?'#7a6aa8':'#9080b8'}set(x,y,c)}}});
const hillTop=x=>{const u=x/LW*Math.PI*2;return Math.round(128+8*Math.sin(u*4+1)+5*Math.sin(u*9+.3)+2*Math.sin(u*21))};
const hills=layer(LW,H,set=>{for(let x=0;x<LW;x++){const top=hillTop(x);for(let y=top;y<GY;y++){const k=y-top;let c=k===0?'#c8e880':k<3?'#90c860':(bay(x,y)<k/40?'#4e8a3e':'#68a84a');
  if(k>4&&(y+Math.round(Math.sin(x/30)*2))%7===0)c='#58983e';set(x,y,c)}}});
const ground=layer(LW,H,set=>{const G=['#a8e070','#6ab84a','#4a8a3a','#3a6a2e'];
  for(let x=0;x<LW;x++){const inRiver=x>1130&&x<1340;
    for(let y=GY;y<H;y++){
      if(inRiver){const k=y-GY;let c=k<1?'#ffd890':(bay(x,y)<.12&&k<20?'#ffe0a0':((x+y*3)%23===0?'#9ad8ff':(k<14?'#3a8ad0':'#2a6ab0')));
        if(k>14&&bay(x,y)<.5)c='#2a5a9a';set(x,y,c);continue}
      const k=y-GY;if(k<4){set(x,y,(k>0&&bay(x,y)<.3)?G[k-1]:G[k]);continue}
      const sh=bay(x,y)<(y-GY)/(H-GY)*.6;let c=(hash(Math.floor(x/7)*13+Math.floor(y/5))<.12)?'#d0a870':'#b08a5a';if(sh)c='#8a6a44';if(bay(x,y)<.05)c='#e0c090';set(x,y,c)}
    if(!inRiver&&hash(x)<.3)set(x,GY-1,G[1]);}
  // river banks
  for(let y=GY;y<H;y++){for(let k=0;k<3;k++){set(1130+k,y,'#6a4a2a');set(1340-k,y,'#6a4a2a')}}});

const props=(()=>{const B=Buf(LW,H);
  // windmill on the hill
  {const x=640,t=hillTop(x);PG(B,[[x-9,t+2],[x+9,t+2],[x+6,t-36],[x-6,t-36]],RP.plaster);PG(B,[[x-8,t-35],[x+8,t-35],[x,t-46]],RP.roof);R(B,x-2,t-10,4,12,RP.wood);
   const cx=x,cy=t-34;for(let i=0;i<4;i++){const a=i*Math.PI/2+.4,ex=cx+Math.cos(a)*24,ey=cy+Math.sin(a)*24,nx=-Math.sin(a)*4,ny=Math.cos(a)*4;
     PG(B,[[cx+Math.cos(a)*5,cy+Math.sin(a)*5],[ex,ey],[ex+nx,ey+ny],[cx+Math.cos(a)*5+nx,cy+Math.sin(a)*5+ny]],RP.sail);LN(B,cx,cy,ex,ey,RP.wood[1])}E(B,cx,cy,2,2,RP.wood)}
  // distant trees on hills
  [80,330,420,760,1010,1100,1420,1680].forEach((x,i)=>{const t=hillTop(x)+3;R(B,x-1,t-6,3,7,RP.wood);puffTree(B,x,t-13,8+i%3)});
  // ---- FORGE ----
  {const x=ST.forge;R(B,x-95,98,110,60,RP.stone,{bands:6});PG(B,[[x-104,100],[x+24,100],[x+4,72],[x-84,72]],RP.roof,{bands:4});
   R(B,x-30,52,16,40,RP.stone,{bands:5});R(B,x-80,112,26,26,RP.wood);R(B,x-77,115,20,20,RP.glass,{dither:1.2});
   E(B,x-28,140,16,12,RP.stone,{clip:(a,b)=>b<=158});E(B,x-28,146,10,9,RP.fire,{clip:(a,b)=>b<=158,dither:1.4});
   R(B,x-60,104,40,9,RP.wood);   // sign board
   // anvil
   R(B,x+50,146,12,12,RP.wood);PG(B,[[x+40,138],[x+70,138],[x+66,146],[x+44,146]],RP.steel);PG(B,[[x+40,138],[x+33,140],[x+40,142]],RP.steel);
   // glowing sword on anvil
   PG(B,[[x+44,135],[x+64,135],[x+68,136.5],[x+64,138],[x+44,138]],RP.fire);R(B,x+40,134,3,5,RP.gold);R(B,x+34,135.5,6,2,RP.wood,{edge:false});
   // barrels
   E(B,x+92,148,8,10,RP.wood,{bands:3})}
  // ---- CROPS ----
  {const x0=ST.crops-150;for(let r=0;r<7;r++){const x=x0+30+r*30;R(B,x,154,22,5,RP.soil,{bands:2});
     for(let k=0;k<4;k++){const px=x+3+k*5;if(r%2){LN(B,px,154,px-1,136,RP.wheat[1]);E(B,px-1,134,1.6,4,RP.wheat)}else{E(B,px,150,1.6,1.4,RP.carrot);PG(B,[[px-2,150],[px,141],[px+2,150]],RP.leaf)}}}
   // fence + scarecrow
   for(let i=0;i<6;i++)R(B,x0-10+i*8,142,3,16,RP.wood);R(B,x0-12,145,46,3,RP.wood);
   const sx=ST.crops+120;R(B,sx-1,118,3,40,RP.wood);R(B,sx-12,128,25,3,RP.wood);R(B,sx-7,128,15,16,RP.red,{bands:3});E(B,sx,121,6,6,RP.straw);PG(B,[[sx-10,118],[sx+10,118],[sx,108]],RP.straw)}
  // ---- HERBS ----
  {const x0=ST.herbs-110;for(let b=0;b<3;b++){const x=x0+30+b*62;R(B,x,146,50,12,RP.wood,{bands:4});R(B,x+3,143,44,4,RP.soil,{edge:false});
     for(let k=0;k<6;k++){const px=x+6+k*7;LN(B,px,143,px,135-(k%2)*3,RP.leaf[1]);
       if(b===1){E(B,px,133-(k%2)*3,2.6,2.2,RP.moon);P(B,px,133-(k%2)*3,'#ffffff')}else if(b===0){E(B,px,134-(k%2)*3,3,2,RP.leaf)}else{E(B,px,133-(k%2)*3,2,2,RP.gold)}}}
   // little herb hut sign
   R(B,x0+225,120,4,38,RP.wood);R(B,x0+213,112,28,12,RP.wood)}
  // ---- RIVER jetty ----
  {R(B,1110,155,128,4,RP.wood,{bands:2});for(let i=0;i<5;i++)R(B,1132+i*24,158,4,22,RP.wood);
   // reeds
   [1345,1350,1356].forEach((x,i)=>{LN(B,x,160,x+1,140-i*3,RP.leaf[1]);E(B,x+1,140-i*3,1.2,3,RP.wood)})}
  // ---- MONSTER GROVE ----
  {const x=ST.grove-70;R(B,x-8,96,18,62,RP.wood,{bands:5});PG(B,[[x+8,104],[x+70,98],[x+70,102],[x+8,110]],RP.wood);
   puffTree(B,x-26,90,20,true);puffTree(B,x+30,92,19,true);puffTree(B,x,78,30);
   // sleeping bats hanging from the branch
   [x+26,x+40,x+54,x+66].forEach((bx,i)=>{const by=101-i*1;LN(B,bx,by,bx,by+3,RP.bat[0]);E(B,bx,by+8,3.2,5,RP.bat);PG(B,[[bx-3,by+5],[bx-5,by+12],[bx-1,by+12]],RP.bat,{bias:-1});PG(B,[[bx+3,by+5],[bx+5,by+12],[bx+1,by+12]],RP.bat,{bias:-1});P(B,bx-1,by+11,'#1a0a2a');P(B,bx+1,by+11,'#1a0a2a')});
   // droppings under the roost
   [[x+30,156],[x+44,157],[x+52,156],[x+60,157]].forEach(([a,b])=>E(B,a,b,2,1.4,RP.soil));
   // dozing dragon, curled up
   const dx=ST.grove+90;E(B,dx,146,26,13,RP.drag,{clip:(a,b)=>b<=158});E(B,dx-8,150,14,7,RP.belly,{edge:false,bands:3});
   PG(B,[[dx+20,150],[dx+40,154],[dx+44,148],[dx+46,156],[dx+20,157]],RP.drag);
   E(B,dx-28,148,10,7,RP.drag);E(B,dx-36,151,6,4,RP.drag);PG(B,[[dx-26,142],[dx-20,134],[dx-20,143]],RP.belly);
   for(let k=0;k<4;k++)PG(B,[[dx-12+k*9,134],[dx-8+k*9,128],[dx-4+k*9,134]],RP.gold);
   LN(B,dx-31,147,dx-27,147,'#2a0006');P(B,dx-40,151,'#2a0006');
   // shed scale glinting
   E(B,dx-52,155,3,2.2,RP.drag);P(B,dx-53,154,'#ffffff')}
  // ---- MINE ----
  {const x=ST.mine;PG(B,[[x-40,158],[x-20,96],[x+20,72],[x+90,64],[x+140,80],[x+140,158]],RP.stone,{bands:7});
   E(B,x+30,132,22,26,RP.void,{clip:(a,b)=>b<=158,edge:false});R(B,x+4,108,6,50,RP.wood);R(B,x+50,108,6,50,RP.wood);R(B,x+0,102,60,7,RP.wood);
   E(B,x+60,116,2.6,3.2,RP.fire);LN(B,x+60,110,x+60,113,RP.steel[1]);
   R(B,x-10,156,90,2,RP.steel,{edge:false});
   PG(B,[[x+70,138],[x+96,138],[x+92,152],[x+74,152]],RP.iron);E(B,x+76,154,3,3,RP.steel);E(B,x+90,154,3,3,RP.steel);E(B,x+83,135,8,4,RP.stone);
   // ore rock with glinting ore
   E(B,x-6,146,16,12,RP.stone,{clip:(a,b)=>b<=158});E(B,x-10,142,2.4,2,RP.carrot,{edge:false});E(B,x-1,148,2,1.8,RP.carrot,{edge:false});E(B,x+3,141,2,2,RP.emer,{edge:false});P(B,x-11,141,'#ffffff')}
  return finish(B)})();

function world(){const cv=document.createElement('canvas');cv.width=LW;cv.height=H;const c=cv.getContext('2d');
  for(let i=0;i<LW;i+=W)c.drawImage(sky,i,0);c.drawImage(mtn,0,0);c.drawImage(hills,0,0);c.drawImage(ground,0,0);c.drawImage(props,0,0);
  return cv}
const WORLD=world();

/* ===== Hearts ===== */
const HEART=[" ### ### ","#########","#########","#########"," ####### ","  #####  ","   ###   ","    #    "];
function drawHeart(c,x,y,fill){ // fill: 2 full, 1 half, 0 empty
  for(let r=0;r<8;r++)for(let q=0;q<9;q++){if(HEART[r][q]!=='#')continue;
    const red=fill===2||(fill===1&&q<=4);let col=red?(r>=5?'#a81a2a':'#e83a4a'):(r>=5?'#3a2e34':'#5e5058');
    if(red&&((r===1&&q===1)||(r===1&&q===2)||(r===2&&q===1)))col='#ffb0b8';c.fillStyle=col;c.fillRect(x+q,y+r,1,1)}
  c.fillStyle='#1a0a06';for(let r=-1;r<=8;r++)for(let q=-1;q<=9;q++){const on=(rr,qq)=>rr>=0&&rr<8&&qq>=0&&qq<9&&HEART[rr][qq]==='#';
    if(!on(r,q)&&(on(r-1,q)||on(r+1,q)||on(r,q-1)||on(r,q+1)))c.fillRect(x+q,y+r,1,1)}}
function heartsBar(c,x,y,half){for(let i=0;i<5;i++){const f=Math.max(0,Math.min(2,half-i*2));drawHeart(c,x+i*11,y,f)}}
function coin(c,x,y){c.fillStyle='#4e2a06';c.fillRect(x+1,y,5,7);c.fillRect(x,y+1,7,5);c.fillStyle='#ffcc3c';c.fillRect(x+1,y+1,5,5);c.fillStyle='#fff2a0';c.fillRect(x+2,y+2,1,2)}

