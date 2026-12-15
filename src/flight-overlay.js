'use strict';
window.setFlightBg = url => {
  const el = document.getElementById('bg');
  if (el && url) el.style.backgroundImage = `url("${url}")`;
};
const c=document.getElementById('c');let x=c.getContext('2d');
const DUR=12.4,PAUSE=2.6,CYC=DUR+PAUSE;
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const qs=new URLSearchParams(location.search);
let W,H,DM=Math.min(devicePixelRatio||1,2),D=DM,cx,wx,wy,ww,wh,hy0,KS,gx,gy,gw,gh,hy;
function rs(){W=innerWidth;H=innerHeight;D=Math.max(1,Math.min(DM,Math.sqrt(4.2e6/(W*H))));c.width=Math.round(W*D);c.height=Math.round(H*D);x.setTransform(D,0,0,D,0,0);cx=W/2;
  wh=Math.min(H*.74,W*1.25);ww=Math.min(wh*.64,W*.66);wh=Math.min(wh,ww/.64);
  wx=cx-ww/2;wy=H/2-wh/2;hy0=wy+wh*.52;KS=Math.hypot(W,H)*.0085}
let rsT=0;addEventListener('resize',()=>{clearTimeout(rsT);rsT=setTimeout(rs,50)});rs();
const h=(a,b)=>{const n=Math.sin(a*127.1+b*311.7)*43758.5453;return n-Math.floor(n)};
const sm=(a,b,v)=>{v=Math.min(1,Math.max(0,(v-a)/(b-a)));return v*v*(3-2*v)};
const hx=s=>[1,3,5].map(i=>parseInt(s.substr(i,2),16));
const mx=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const rg=(a,al)=>'rgba('+a.map(Math.round).join(',')+','+(al==null?1:al)+')';
function rr(a,b,w,hh,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+hh,r);x.arcTo(a+w,b+hh,a,b+hh,r);x.arcTo(a,b+hh,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}

/* ---------- azan palettes (same colours as the app: sobh / zuhr / maghrib) ---------- */
const CF={
 sobh:{c:'#9fb8ff',sky:['#0f1a42','#3a4d94','#8d9fd9','#e7d5de'],sun:'#eef3ff',sp:[.3,.6],sr:.045,haze:'#aebcf0',hf:'#59689f',hm:'#2e3f7a',tint:'#1a2f66',ta:.42,lt:.6,st:1},
 zuhr:{c:'#fff1c2',sky:['#4a82c9','#8dbbe6','#cfe3ee','#fff1c2'],sun:'#fffdf0',sp:[.56,.15],sr:.06,haze:'#fff4d2',hf:'#a6c6c0',hm:'#6aa888',tint:'#fff1c2',ta:.08,lt:1,st:0},
 maghrib:{c:'#ff8a4c',sky:['#0d1433','#38306b','#c0566a','#ff9a5a'],sun:'#ffd2a0',sp:[.72,.47],sr:.058,haze:'#ff9a5a',hf:'#6a3f78',hm:'#2b2a62',tint:'#1b2350',ta:.45,lt:.5,st:1}
};
const GP=['#1f5d4f','#2d7a5c','#3f9466','#5ab071','#86c98a','#2a6e6a','#1b4a55','#4aa37e'];
let cfg;
function setAzan(k){
  const s=CF[k]||CF.maghrib,t=hx(s.tint),k2=.45+.55*s.lt;
  cfg={c:mx(hx(s.c),AC[ATM.ac],.2),sky:s.sky.map(hx),sun:hx(s.sun),sp:s.sp,sr:s.sr,haze:hx(s.haze),hf:hx(s.hf),hm:hx(s.hm),tint:t,st:s.st};
  cfg.gp=GP.map(g=>rg(mx(mx(hx(g),t,s.ta),[0,0,0],1-k2)));
  cfg.tree=mx(mx([22,74,62],t,s.ta),[0,0,0],1-k2);
  cfg.wl=mx(cfg.c,[255,255,255],.45);cfg.seat=mx(cfg.c,[255,255,255],.2);
  cfg.p0=mx([108,134,196],cfg.c,.1);cfg.p1=mx([255,252,244],cfg.c,.12);
  cfg.pulse=mx(cfg.c,[255,255,255],.55);cfg.river=mx([95,184,216],cfg.c,.3);LUT=null;
}

/* ---------- paradise inside the window ---------- */
function hills(base,amp,fq,ph,col){
  x.fillStyle=col;x.beginPath();x.moveTo(gx,hy+1);
  for(let X=gx;X<=gx+gw+6;X+=6){x.lineTo(X,hy-base-amp*(Math.sin(X*fq+ph)+.5*Math.sin(X*fq*2.3+ph*1.7)))}
  x.lineTo(gx+gw,hy+1);x.closePath();x.fill();
}
function pav(X,base,w,col){
  x.fillStyle=col;
  for(const o of[-1,0,1]){
    const s=o?.55:1,XX=X+o*w*.95,ww2=w*s;
    x.fillRect(XX-ww2/2,base-ww2*.5,ww2,ww2*.5);
    x.beginPath();x.ellipse(XX,base-ww2*.5,ww2*.42,ww2*.42,0,Math.PI,0);x.fill();
    x.fillRect(XX-.6,base-ww2*1.15,1.2,ww2*.3);
    x.fillStyle=rg(cfg.c,.85);x.beginPath();x.ellipse(XX,base-ww2*.12,ww2*.1,ww2*.16,0,Math.PI,0);x.fillRect(XX-ww2*.1,base-ww2*.12,ww2*.2,ww2*.12);x.fill();
    x.fillStyle=col;
  }
}
function cyp(X,Y,hh,w,col){
  x.fillStyle=col;x.beginPath();x.moveTo(X-w/2,Y);x.quadraticCurveTo(X-w*.62,Y-hh*.55,X,Y-hh);x.quadraticCurveTo(X+w*.62,Y-hh*.55,X+w/2,Y);x.closePath();x.fill();
  x.fillStyle=rg(cfg.c,.2);x.beginPath();x.moveTo(X,Y-hh);x.quadraticCurveTo(X+w*.62,Y-hh*.55,X+w/2,Y);x.lineTo(X+w*.1,Y);x.closePath();x.fill();
}
function palm(X,Y,hh,w,col){
  x.strokeStyle=col;x.fillStyle=col;x.lineWidth=Math.max(1,w*.12);
  x.beginPath();x.moveTo(X,Y);x.quadraticCurveTo(X+w*.15,Y-hh*.5,X+w*.05,Y-hh);x.stroke();
  for(let i=0;i<6;i++){const a=-Math.PI/2+(i-2.5)*.55;x.beginPath();x.ellipse(X+w*.05+Math.cos(a)*w*.4,Y-hh+Math.sin(a)*w*.25,w*.45,w*.09,a,0,7);x.fill()}
}
function ground(cam,cxv){
  const GH=gh*.62,S=gw*.22,zn=1.2,b0=Math.floor(cam),xc=i=>Math.sin(i*.37)*1.8;
  for(let iz=b0+28;iz>=b0;iz--){
    const z0=Math.max(iz-cam,zn),z1=iz+1-cam;if(z1<=zn)continue;
    const yF=hy+GH/z1,yN=hy+GH/z0+.8;let ix=-80;
    while(ix<80){
      const w2=1+Math.floor(h(iz,3)*3+h(iz,ix)*2),X0=ix,X1=ix+w2;ix+=w2;
      const xb=cxv+X1*S/z0;
      if(xb<gx-8||cxv+X0*S/z1>gx+gw+8)continue;
      const col=cfg.gp[Math.floor(h(iz,X0+50)*8)];
      x.fillStyle=x.strokeStyle=col;x.lineWidth=.7;
      x.beginPath();x.moveTo(cxv+X0*S/z1,yF);x.lineTo(cxv+X1*S/z1,yF);x.lineTo(xb,yN);x.lineTo(cxv+X0*S/z0,yN);x.closePath();x.fill();if(z1<(LQ?6:11))x.stroke();
    }
    const rn=xc(iz),rf=xc(iz+1),rw=.55;
    x.fillStyle=rg(cfg.river,.92);x.beginPath();
    x.moveTo(cxv+(rf-rw)*S/z1,yF);x.lineTo(cxv+(rf+rw)*S/z1,yF);x.lineTo(cxv+(rn+rw)*S/z0,yN);x.lineTo(cxv+(rn-rw)*S/z0,yN);x.closePath();x.fill();
    x.fillStyle=rg(mx(cfg.river,[255,255,255],.6),.35);x.beginPath();
    x.moveTo(cxv+(rf-.1)*S/z1,yF);x.lineTo(cxv+(rf+.15)*S/z1,yF);x.lineTo(cxv+(rn+.15)*S/z0,yN);x.lineTo(cxv+(rn-.1)*S/z0,yN);x.closePath();x.fill();
    if(h(iz,77)>.42&&z1>2.2){
      const side=h(iz,5)>.5?1:-1,X=rn+side*(1.5+h(iz,9)*3.2),z=(z0+z1)/2,u=S/z,px=cxv+X*u/S*S,Y=hy+GH/z;
      if(px>gx-20&&px<gx+gw+20){
        const col=rg(mx(cfg.tree,cfg.haze,Math.min(.7,z/34)));
        if(h(iz,11)>.45)cyp(px,Y,u*(2.6+h(iz,3)*1.8),u*.75,col);else palm(px,Y,u*(2.2+h(iz,4)*1.2),u*1.1,col);
      }
    }
  }
}
function mos(X,base,w,col){
  const g=.45+.55*arr,dy=base-w*.5,tq=rg(mx(mx([38,172,184],cfg.haze,.3),cfg.c,.12));
  const hg=x.createRadialGradient(X,dy-w*.3,0,X,dy-w*.3,w*2.4);hg.addColorStop(0,rg(cfg.c,.45*arr));hg.addColorStop(1,rg(cfg.c,0));x.fillStyle=hg;x.fillRect(X-w*2.4,dy-w*2.7,w*4.8,w*4.8);
  x.fillStyle=col;x.fillRect(X-w*1.05,base-w*.3,w*2.1,w*.3);
  for(const s of[-1,1]){const m=X+s*w*.78;
    x.fillStyle=col;x.fillRect(m-w*.04,base-w*1.55,w*.08,w*1.55);x.fillRect(m-w*.08,base-w*1.1,w*.16,w*.05);
    x.fillStyle=tq;x.beginPath();x.moveTo(m-w*.06,base-w*1.55);x.quadraticCurveTo(m-w*.06,base-w*1.72,m,base-w*1.85);x.quadraticCurveTo(m+w*.06,base-w*1.72,m+w*.06,base-w*1.55);x.fill()}
  x.fillStyle=col;x.fillRect(X-w*.2,dy-w*.12,w*.4,w*.12+w*.5);
  x.fillStyle=tq;x.beginPath();x.moveTo(X-w*.3,dy-w*.12);x.bezierCurveTo(X-w*.5,dy-w*.3,X-w*.2,dy-w*.62,X,dy-w*.95);x.bezierCurveTo(X+w*.2,dy-w*.62,X+w*.5,dy-w*.3,X+w*.3,dy-w*.12);x.closePath();x.fill();
  x.fillStyle=rg(cfg.c,.3);x.beginPath();x.moveTo(X,dy-w*.95);x.bezierCurveTo(X+w*.2,dy-w*.62,X+w*.5,dy-w*.3,X+w*.3,dy-w*.12);x.lineTo(X+w*.08,dy-w*.12);x.closePath();x.fill();
  x.fillStyle=col;x.fillRect(X-.6,dy-w*1.12,1.2,w*.18);
  x.fillStyle=col;x.beginPath();x.moveTo(X-w*.42,base);x.lineTo(X-w*.42,base-w*.7);x.quadraticCurveTo(X-w*.4,base-w*1.0,X,base-w*1.15);x.quadraticCurveTo(X+w*.4,base-w*1.0,X+w*.42,base-w*.7);x.lineTo(X+w*.42,base);x.closePath();x.fill();
  x.fillStyle=rg(mx(cfg.hm,[0,0,0],.4));x.beginPath();x.moveTo(X-w*.28,base);x.lineTo(X-w*.28,base-w*.62);x.quadraticCurveTo(X-w*.26,base-w*.84,X,base-w*.95);x.quadraticCurveTo(X+w*.26,base-w*.84,X+w*.28,base-w*.62);x.lineTo(X+w*.28,base);x.closePath();x.fill();
  x.fillStyle=rg(cfg.c,g);x.beginPath();x.moveTo(X-w*.12,base);x.lineTo(X-w*.12,base-w*.4);x.quadraticCurveTo(X,base-w*.62,X+w*.12,base-w*.4);x.lineTo(X+w*.12,base);x.fill();
  for(const s of[-1,1])for(const o of[.6,.82]){x.beginPath();x.moveTo(X+s*w*o-w*.04,base);x.lineTo(X+s*w*o-w*.04,base-w*.14);x.quadraticCurveTo(X+s*w*o,base-w*.22,X+s*w*o+w*.04,base-w*.14);x.lineTo(X+s*w*o+w*.04,base);x.fill()}
}

/* ---------- variants: sobh 10 / zuhr 50 / maghrib 50 (+13 sky "atmospheres" => combos repeat only after 650 days) ---------- */
const AC=[[255,255,255],[255,170,205],[120,232,242],[255,214,120],[196,166,255]];
const NV={sobh:10,zuhr:50,maghrib:50},SB=[5,13,1,12,7,2,10,4,0,9];
const DAY=qs.has('day')?+qs.get('day'):Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5);
let VAR,ATM,vi=0,kk,SG,SX=0,SY=0;const EVS={p:0,sw:0};
const atm=a=>({k:2.1+(a%3)*.45,st:a%4,rays:8+(a%5)*4,dx:((a%7)-3)*.035,ac:a%5,a,isl:[0,1,0,0,2,0,1,0,0,1,0,0,1][a%13]});
const v0=k=>DAY*7+(k=='zuhr'?0:k=='maghrib'?13:3);
function setVar(k,i){kk=k;const N=NV[k];vi=((i%N)+N)%N;const q=vi*7.31+(k=='zuhr'?1:k=='maghrib'?17:33);
  VAR={t:k=='sobh'?SB[vi]:(vi*3+(k=='zuhr'?0:5))%14,s:q,d:h(q,1)>.5?1:-1,n:3+Math.floor(h(q,2)*4),ac:Math.floor(h(q,3)*5)};
  }
function G(px,py,r,c,a){const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,rg(c,a));g.addColorStop(1,rg(c,0));x.fillStyle=g;x.beginPath();x.arc(px,py,r,0,7);x.fill()}
function ev(p,el,q){
  const R=k=>h(q.s,k),X=u=>gx+gw*u,Y=v=>gy+gh*v,d=q.d,F=u=>d>0?u:1-u,n=q.n,PI=Math.PI,
  a=mx(cfg.c,AC[q.ac],.65),w=mx(a,[255,255,255],.5),fa=sm(0,.1,p)*(1-sm(.9,1,p)),u0=-.15+1.3*p,Q=q.t;
  x.save();x.globalAlpha=fa;x.lineCap='round';
  if(Q==0){for(let i=0;i<n+3;i++){const k=i-(n+2)/2,px=X(F(u0)-d*Math.abs(k)*.045),py=Y(.2+.2*R(1)+k*.014+.025*Math.sin(p*6)),s=gw*.022,f=Math.sin(el*8+i*.7);
    x.strokeStyle=rg(w,.9);x.lineWidth=1.5;x.beginPath();x.moveTo(px-s,py-f*s*.7);x.quadraticCurveTo(px-s*.4,py-s*.5-f*s*.3,px,py);x.quadraticCurveTo(px+s*.4,py-s*.5-f*s*.3,px+s,py-f*s*.7);x.stroke()}}
  else if(Q==1){const px=X(F(u0*1.1-.05)),py=Y(.28+.18*R(1)+.02*Math.sin(el*1.1)),W=gw*(.34+.14*R(2));
    G(px,py,W*.8,a,.25);x.translate(px,py);x.scale(d,1);x.fillStyle=rg(w,.55);x.beginPath();x.ellipse(0,0,W*.5,W*.15,0,0,7);x.fill();
    const t=Math.sin(el*1.6)*W*.08;x.beginPath();x.moveTo(-W*.42,0);x.quadraticCurveTo(-W*.62,t,-W*.7,-W*.1+t*2);x.quadraticCurveTo(-W*.62,t+W*.05,-W*.72,W*.1+t*2);x.quadraticCurveTo(-W*.6,t,-W*.42,W*.02);x.fill();
    x.fillStyle=rg(cfg.hm,.8);x.beginPath();x.arc(W*.3,-W*.02,W*.015,0,7);x.fill();for(let i=0;i<5;i++)G(-W*.25+i*W*.12,W*.05+Math.sin(el*2+i)*2,W*.04,a,.7)}
  else if(Q==2){for(let i=0;i<n+1;i++){const px=X(.12+.76*R(i)+Math.sin(el*.5+i)*.03),py=Y(1.1-(p*.9*(.7+.4*R(i+2))+R(i+7)*.3)*1.3),r=gw*.04*(.7+R(i+3))*(1+.1*Math.sin(el*2+i));
    G(px,py,r*3,a,.3);x.fillStyle=rg(w,.6);x.beginPath();x.ellipse(px,py,r,r*.8,0,PI,0);x.fill();x.strokeStyle=rg(w,.35);x.lineWidth=1;
    for(let j=-1;j<=1;j++){x.beginPath();x.moveTo(px+j*r*.5,py);x.quadraticCurveTo(px+j*r*.5+Math.sin(el*2+j+i)*r*.4,py+r,px+j*r*.4,py+r*1.9);x.stroke()}}}
  else if(Q==3){for(let i=0;i<n+4;i++){const px=X(R(i)+Math.sin(el*.7+i*3)*.1+d*(p-.5)*.5),py=Y(.2+.45*R(i+5)+Math.cos(el*.9+i)*.05),f=Math.abs(Math.sin(el*9+i)),s=gw*.018;
    G(px,py,s*4,a,.35);x.fillStyle=rg(w,.9);for(const m of[-1,1]){x.save();x.translate(px,py);x.rotate(m*(.3+f*.9));x.beginPath();x.ellipse(m*s*.6,-s*.2,s*.7,s*.35,0,0,7);x.restore();x.fill()}}}
  else if(Q==4){for(let i=0;i<n+5;i++){const px=X(.08+.84*R(i)+Math.sin(el*.6+i)*.012),py=Y(1.1-(p*.85*(.6+.5*R(i+2))+R(i+7)*.45)*1.25),s=gw*.026*(.8+R(i+3));
    G(px,py,s*3.5,[255,190,110],.4);x.fillStyle=rg(mx(a,[255,200,120],.55),.95);rr(px-s/2,py-s*.65,s,s*1.3,s*.3);x.fill()}}
  else if(Q==5){const px=X(F(u0*.9+.05)),py=Y(.05+.35*p+.1*R(1));
    for(let j=0;j<26;j++){const f=j/26;x.fillStyle=rg(w,(1-f)*.6);x.beginPath();x.arc(px-d*j*gw*.012,py-j*gw*.006,gw*.012*(1-f),0,7);x.fill()}
    G(px,py,gw*.08,a,.7);x.fillStyle='#fff';x.beginPath();x.arc(px,py,gw*.01,0,7);x.fill()}
  else if(Q==6){const mx2=gx+gw/2,my2=gy+gh*.5;
    for(let j=0;j<3;j++){const f=(p*1.4+j*.25)%1;x.strokeStyle=rg(a,(1-f)*.45);x.lineWidth=gw*.01*(1-f)+1;x.beginPath();x.arc(SX,SY,gw*(.08+.9*f),0,7);x.stroke()}
    for(let j=1;j<=6;j++){const t=(j*.32-.35+.12*Math.sin(el*.8))*1.6,px=SX+(mx2-SX)*t,py=SY+(my2-SY)*t,r=gw*(.012+.02*((j*7)%5));G(px,py,r*2.2,j%2?a:w,.28*sm(0,.3,p));x.strokeStyle=rg(w,.25);x.lineWidth=1;x.beginPath();x.arc(px,py,r,0,7);x.stroke()}}
  else if(Q==7){for(let i=0;i<3;i++){const c2=mx(a,AC[(q.ac+i+1)%5],.5),y0=.12+.1*i;x.beginPath();
    for(let k=0;k<=24;k++){const u=k/24;x.lineTo(X(u),Y(y0+.07*Math.sin(u*5+el*.5+i*2)+.04*Math.sin(u*11-el*.4)))}
    for(let k=24;k>=0;k--){const u=k/24;x.lineTo(X(u),Y(y0+.16+.08*Math.sin(u*4+el*.4+i)))}
    x.closePath();const g=x.createLinearGradient(0,Y(y0-.05),0,Y(y0+.25));g.addColorStop(0,rg(c2,0));g.addColorStop(.3,rg(c2,.4));g.addColorStop(1,rg(c2,0));x.fillStyle=g;x.fill()}}
  else if(Q==8){for(let i=0;i<n*5;i++){const px=X(R(i)+Math.sin(el*.8+i)*.04+d*p*.15),py=Y(-.05+((p*.8*(.5+R(i+2))+R(i+4))%1)*1.1),s=gw*.012*(.7+R(i+6));
    x.save();x.translate(px,py);x.rotate(el*(1+R(i))+i);x.fillStyle=rg(mx(AC[1],a,.3),.85);x.beginPath();x.ellipse(0,0,s,s*.5,0,0,7);x.fill();x.restore()}}
  else if(Q==9){for(let i=0;i<Math.min(n,3)+1;i++){const u=u0-i*.1;let lx0=0,ly0=0;
    for(let j=0;j<12;j++){const uj=u-j*.012,px=X(F(uj)),py=Y(.2+.13*i+.07*Math.sin(uj*9+i*2)+.01*Math.sin(el*5-j)),r=gw*.016*(j<2?.9+j*.1:1-j/15);G(px,py,r*2.6,a,.25);x.fillStyle=rg(j?mx(w,a,.4):w,.9);x.beginPath();x.arc(px,py,r,0,7);x.fill();lx0=px;ly0=py}
    x.fillStyle=rg(w,.6);x.beginPath();x.moveTo(lx0,ly0);x.lineTo(lx0-d*gw*.03,ly0-gw*.014);x.lineTo(lx0-d*gw*.03,ly0+gw*.014);x.fill()}}
  else if(Q==10){for(let i=0;i<3;i++){const px=X(F(-.3+1.6*(p*(.5+.4*R(i))+R(i+3)*.3))),py=Y(.15+.28*R(i+6)),W=gw*(.3+.2*R(i+9));x.fillStyle=rg(mx(cfg.sun,[255,255,255],.3),.4);
    for(let j=0;j<5;j++){x.beginPath();x.ellipse(px+(j-2)*W*.18,py-Math.sin(j*2.1)*W*.05,W*.17,W*.08+Math.abs(Math.sin(j*2.1))*W*.05,0,0,7);x.fill()}}}
  else if(Q==11){const cx2=X(.3+.4*R(1)),cy2=Y(.62),r0=gw*(.45+.15*R(2)),al=sm(.05,.4,p);
    for(let j=0;j<7;j++){x.strokeStyle='hsla('+(j*48)+',85%,68%,'+.3*al+')';x.lineWidth=gw*.014;x.beginPath();x.arc(cx2,cy2,r0-j*gw*.013,PI,0);x.stroke()}}
  else if(Q==12){for(let i=0;i<n;i++){const px=X(.14+.72*(i+R(i))/n+Math.sin(el*.5+i)*.02),py=Y(.3+.28*R(i+1)+Math.sin(el*.8+i*2)*.03-p*.05),s=gw*.034*(.8+.4*R(i+2)),b=sm(i*.06,i*.06+.15,p);
    G(px,py,s*3,a,.35*b);x.fillStyle=rg([255,255,255],.95*b);x.beginPath();x.ellipse(px,py,s,s*.9,0,0,7);x.fill();
    x.fillStyle=rg([30,40,80],.9*b);for(const m of[-1,1]){x.beginPath();x.arc(px+m*s*.32,py-s*.05,s*.1,0,7);x.fill()}
    x.fillStyle=rg(AC[1],.45*b);for(const m of[-1,1]){x.beginPath();x.arc(px+m*s*.52,py+s*.2,s*.14,0,7);x.fill()}}}
  else{const px=X(.2+.6*R(1)),py=Y(.5-.38*p),r=gw*.1;G(px,py,r*3,a,.35);x.fillStyle=rg(mx(w,[255,244,214],.5));x.beginPath();x.arc(px,py,r,0,7);x.fill();
    x.fillStyle=SG;x.beginPath();x.arc(px+d*r*.45,py-r*.15,r*.9,0,7);x.fill()}
  x.restore()
}
function isle(X,Y,w,el,i){Y+=Math.sin(el*.5+i*2)*w*.07;
  x.fillStyle=rg(mx(cfg.hm,[0,0,0],.35));x.beginPath();x.moveTo(X-w/2,Y);x.quadraticCurveTo(X-w*.1,Y+w*.8,X+w*.05,Y+w*.75);x.quadraticCurveTo(X+w*.2,Y+w*.5,X+w/2,Y);x.fill();
  x.fillStyle=rg(mx(cfg.river,[255,255,255],.2),.55);x.fillRect(X-w*.05,Y+w*.05,w*.05,w*.9);
  x.fillStyle=cfg.gp[2];x.beginPath();x.ellipse(X,Y,w/2,w*.1,0,0,7);x.fill();cyp(X+w*.12,Y,w*.4,w*.13,cfg.gp[0]);cyp(X-w*.15,Y,w*.28,w*.1,cfg.gp[1])}
function scene(el,par){wxu();
  x.save();rr(gx,gy,gw,gh,gw*.45);x.clip();
  const g=x.createLinearGradient(0,gy,0,hy);cfg.sky.forEach((q,i)=>g.addColorStop(i/3,rg(q)));SG=g;x.fillStyle=g;x.fillRect(gx,gy,gw,gh);
  x.globalAlpha=WS.sf;if(cfg.st)for(let i=0;i<26;i++){const X=gx+h(i,1)*gw,Y=gy+h(i,2)*(hy-gy)*.7;x.fillStyle='rgba(255,255,255,'+(.25+.5*Math.abs(Math.sin(el*.8+i)))*(1-(Y-gy)/(hy-gy))*.9+')';x.fillRect(X,Y,1.6,1.6)}
  x.globalAlpha=1;wxSky(el);x.globalAlpha=WS.sv;const sw=EVS.sw,sx=gx+gw*(cfg.sp[0]+ATM.dx)-par*gw*.02,sy=gy+gh*cfg.sp[1],sr=gw*cfg.sr*ATM.k*(1+.16*sw+.03*Math.sin(el*.6));SX=sx;SY=sy;
  const sg=x.createRadialGradient(sx,sy,sr*.3,sx,sy,sr*4.5);sg.addColorStop(0,rg(cfg.sun,.85));sg.addColorStop(.3,rg(cfg.c,.3));sg.addColorStop(1,rg(cfg.c,0));x.fillStyle=sg;x.fillRect(gx,gy,gw,gh);
  x.fillStyle=rg(cfg.sun,.07+.05*sw);const N=ATM.rays;
  for(let i=0;i<N;i++){const a=i*2*Math.PI/N+el*.03;x.beginPath();x.moveTo(sx,sy);x.lineTo(sx+Math.cos(a-.035)*gw*1.6,sy+Math.sin(a-.035)*gw*1.6);x.lineTo(sx+Math.cos(a+.035)*gw*1.6,sy+Math.sin(a+.035)*gw*1.6);x.closePath();x.fill()}
  for(let k=1;k<=3;k++){x.strokeStyle=rg(cfg.sun,.16/k);x.lineWidth=1.2;x.beginPath();x.arc(sx,sy,sr*(1.3+k*.5+.05*sw*k),0,7);x.stroke()}
  const sd=x.createRadialGradient(sx,sy,0,sx,sy,sr);sd.addColorStop(0,rg(cfg.sun));sd.addColorStop(1,rg(mx(cfg.sun,cfg.c,.35)));x.fillStyle=sd;x.beginPath();x.arc(sx,sy,sr,0,7);x.fill();
  if(ATM.st==1){x.fillStyle=SG;x.beginPath();x.arc(sx+sr*.16,sy-sr*.06,sr*.84,0,7);x.fill();x.strokeStyle=rg(cfg.sun,.9);x.lineWidth=2;x.beginPath();x.arc(sx,sy,sr,0,7);x.stroke()}
  else if(ATM.st==2){x.save();x.beginPath();x.arc(sx,sy,sr,0,7);x.clip();x.fillStyle=SG;for(let j=0;j<5;j++)x.fillRect(sx-sr,sy+sr*(.1+j*.18),sr*2,sr*.035*(j+1));x.restore()}
  else if(ATM.st==3){G(sx+sr*1.9,sy+sr*.7,sr*.9,cfg.c,.5);x.fillStyle=rg(cfg.sun,.9);x.beginPath();x.arc(sx+sr*1.9,sy+sr*.7,sr*.3,0,7);x.fill()}
  x.globalAlpha=1;for(let i=0;i<5;i++){const cy=gy+gh*(.18+.5*h(i,41)),cxp=gx+((h(i,42)*1.7+el*.004*(1+h(i,43)))%1.7-.35)*gw,w=gw*(.3+.25*h(i,44));x.fillStyle=rg(mx(cfg.haze,[255,255,255],.4),.18);
    for(let j=0;j<4;j++){x.beginPath();x.ellipse(cxp+(j-1.5)*w*.22,cy-Math.sin(j*1.7)*w*.04,w*.2,w*.07,0,0,7);x.fill()}}
  wxX(wxClouds,el,par);for(let i=0;i<ATM.isl;i++)isle(gx+gw*(.18+.64*h(ATM.a,i+3))-par*gw*.03,gy+gh*(.2+.2*h(ATM.a,i+9)),gw*(.1+.05*h(ATM.a,i+6)),el,i+1);
  hills(gh*.05,gh*.022,.012,el*.03,rg(cfg.hf,.95));
  mos(gx+gw*.5-par*gw*.03,hy-gh*.028,gw*.1,rg(mx(cfg.hm,cfg.haze,.3)));
  pav(gx+gw*.76-par*gw*.03,hy-gh*.028,gw*.038,rg(mx(cfg.hm,cfg.haze,.45)));
  hills(gh*.012,gh*.016,.02,2+el*.05,rg(cfg.hm,.97));
  ground(el*.85,gx+gw/2+par*gw*.12);wxX(wxGround,el);
  const hz=x.createLinearGradient(0,hy-gh*.04,0,hy+gh*.24);hz.addColorStop(0,rg(cfg.haze,0));hz.addColorStop(.2,rg(cfg.haze,.7));hz.addColorStop(1,rg(cfg.haze,0));
  x.fillStyle=hz;x.fillRect(gx,hy-gh*.04,gw,gh*.28);
  for(let i=0;i<14;i++){
    const f=(el*.03*(.5+h(i,5))+h(i,6))%1,Y=gy+gh*(1-f),X=gx+gw*h(i,3)+Math.sin(el+i)*8,a=(.3+.7*Math.abs(Math.sin(el*1.3+i*2)))*Math.sin(f*Math.PI);
    x.fillStyle=rg(mx(cfg.c,[255,255,255],.5),a*.9);x.beginPath();x.arc(X,Y,1.8,0,7);x.fill();
    x.fillStyle=rg(cfg.c,a*.25);x.beginPath();x.arc(X,Y,6,0,7);x.fill();
  }
  wxX(wxFront,el,par);ev(EVS.p,el,VAR);
  const vg=x.createLinearGradient(0,hy+gh*.2,0,gy+gh);vg.addColorStop(0,rg(cfg.tint,0));vg.addColorStop(1,rg(cfg.tint,.45));
  x.fillStyle=vg;x.fillRect(gx,hy,gw,gy+gh-hy);
  const gl=x.createLinearGradient(gx,gy,gx+gw,gy+gh);gl.addColorStop(0,'rgba(255,255,255,.2)');gl.addColorStop(.35,'rgba(255,255,255,0)');
  x.fillStyle=gl;x.fillRect(gx,gy,gw,gh);wxX(wxGlass,el);
  x.restore();
}
/* ---------- window: minimal luminous frame ---------- */
let arr=0;
function drawWindow(el,par,pv){
  gx=wx-par*ww*.05;gy=wy-pv*wh*.03;gw=ww;gh=wh;hy=gy+gh*.52;wxBd();
  const R=gw*.45,br=.8+.2*Math.sin(el*1.6);
  wxGlow(R,br);
  scene(el,par);
  rr(gx,gy,gw,gh,R);x.strokeStyle=rg(mx(cfg.c,[255,255,255],.55),.9);x.lineWidth=1.2;x.stroke();
  if(x.createConicGradient){const g=x.createConicGradient(el*.7,gx+gw/2,gy+gh/2);
    g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.1,'rgba(255,255,255,.95)');g.addColorStop(.22,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(255,255,255,0)');
    x.save();rr(gx,gy,gw,gh,R);x.strokeStyle=g;x.lineWidth=2.2;x.stroke();x.globalAlpha=.35;x.lineWidth=7;x.stroke();x.restore()}
}
/* ---------- 3D airplane (real yaw rotation) ---------- */
const VL=[],VMAP=new Map(),P=[];
const vid=v=>{const k=v[0].toFixed(3)+','+v[1].toFixed(3)+','+v[2].toFixed(3);let i=VMAP.get(k);if(i===undefined){i=VL.length;VL.push(v);VMAP.set(k,i)}return i};
const poly=(v,o)=>{const q={n:v.map(vid)};if(o)Object.assign(q,o);
  if(q.out){const m=q.n.length,a=VL[q.n[0]],b=VL[q.n[1]],c=VL[q.n[2]],d=VL[q.n[m>3?3:0]],d1=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],d2=[d[0]-b[0],d[1]-b[1],d[2]-b[2]],
    nx=d1[1]*d2[2]-d1[2]*d2[1],ny=d1[2]*d2[0]-d1[0]*d2[2],nz=d1[0]*d2[1]-d1[1]*d2[0];
    if(nx*q.out[0]+ny*q.out[1]+nz*q.out[2]<0)q.n.reverse();q.cull=1}
  P.push(q)};
(function(){
  const M=22,R0=34,rad=t=>t<.12?R0*Math.sqrt(1-Math.pow(1-t/.12,2)):t<.62?R0:R0*(1-.82*Math.pow((t-.62)/.38,1.4)),ycn=t=>t>.62?-Math.pow((t-.62)/.38,2)*18:0;
  const ts=[0,.015,.05,.1,.16,.24,.32,.4,.48,.56,.62,.7,.78,.86,.94,1];
  const rows=ts.map(t=>{const r=rad(t),X=160-320*t,y0=ycn(t);return Array.from({length:M},(_,j)=>{const a=j/M*Math.PI*2;return[X,y0+r*.95*Math.cos(a),r*Math.sin(a)]})});
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<M;j++)poly([rows[i][j],rows[i][(j+1)%M],rows[i+1][(j+1)%M],rows[i+1][j]],{out:[0,Math.cos((j+.5)/M*Math.PI*2),Math.sin((j+.5)/M*Math.PI*2)]});
  poly(rows[rows.length-1].slice(),{out:[-1,0,0]});
  for(const s of[1,-1]){
    for(let X=64;X>-100;X-=19){const z=s*Math.sqrt(R0*R0-120);poly([[X,-11,z],[X-6,-11,z],[X-6,-5,z],[X,-5,z]],{k:'win',b:7})}
    const A=[40,12,32*s],B=[-30,12,32*s],C=[-112,18,205*s],D=[-62,18,205*s];
    poly([A,B,C,D],{w:1});poly([A,B,C,D].map(v=>[v[0],v[1]+3,v[2]]),{w:1});
    poly([[-62,18,205*s],[-112,18,205*s],[-124,-24,210*s],[-86,-24,210*s]],{acc:1});
    poly([[-120,-2,10*s],[-158,-2,10*s],[-172,-4,62*s],[-146,-4,62*s]],{w:1});
    const ez0=80*s,en=8,e0=[],e1=[];
    for(let j=0;j<en;j++){const a=j/en*Math.PI*2;e0.push([20,37+10*Math.cos(a),ez0+10*Math.sin(a)]);e1.push([-38,37+9*Math.cos(a),ez0+9*Math.sin(a)])}
    for(let j=0;j<en;j++)poly([e0[j],e0[(j+1)%en],e1[(j+1)%en],e1[j]],{});
    poly(e0,{k:'fan',b:2});
  }
  for(const z of[2,-2])poly([[-152,-24,z],[-108,-112,z],[-80,-112,z],[-102,-24,z]],{acc:1});
})();
const LG=[-.3,-.6,.74];
const NVx=VL.length,NP=P.length,VX=new Float64Array(NVx),VY=new Float64Array(NVx),VZ=new Float64Array(NVx),TX=new Float64Array(NVx),TY=new Float64Array(NVx),TZ=new Float64Array(NVx),QX=new Float64Array(NVx),QY=new Float64Array(NVx),
  ZK=new Float64Array(NP),NX=new Float64Array(NP),NY=new Float64Array(NP),NZ=new Float64Array(NP),ORD=[],cmpZ=(a,b)=>ZK[a]-ZK[b];
VL.forEach((v,i)=>{VX[i]=v[0];VY[i]=v[1];VZ[i]=v[2]});
P.forEach(q=>{q.ci=q.k==='win'?3:q.k==='fan'?4:q.acc?1:q.w?2:0});
let LUT=null;
function buildLUT(){const mk=(acc,w)=>Array.from({length:65},(_,i)=>{let col=mx(cfg.p0,cfg.p1,.25+.75*i/64);if(acc)col=mx(col,cfg.c,.5);if(w)col=mx(col,[10,20,50],.18);return rg(col)});
  LUT=[mk(0,0),mk(1,0),mk(0,1),rg(mx([24,34,64],cfg.c,.25),.9),rg([30,38,60])]}
const IM={};
/* real 3D pose: heading/pitch/bank come from the flight path, perspective-projected */
const Fd=3500,PS={S:1,X:0,Y:0,Z:0,c:[1,0,1,0,1,0]};let bk=0,inL=false,hd=[1,0,0],PP=0;
function HD(d,T,dt){const l=Math.hypot(d[0],d[1],d[2])||1,n=[d[0]/l,d[1]/l,d[2]/l],k=(still||T<.1)?1:1-Math.exp(-dt*7);hd=hd.map((v,i)=>v+(n[i]-v)*k);return hd}
function pose(a,b,c){PS.c=[Math.cos(c),Math.sin(c),Math.cos(b),Math.sin(b),Math.cos(a),Math.sin(a)]}
function xf(v){const[cb,sb,cp,sp,cy,sy]=PS.c,y1=v[1]*cb+v[2]*sb,z1=-v[1]*sb+v[2]*cb,x2=v[0]*cp+y1*sp,y2=-v[0]*sp+y1*cp;return[x2*cy-z1*sy,y2,x2*sy+z1*cy]}
function pj(w){const q=Fd/Math.max(300,Fd-(PS.Z+w[2]*PS.S));return[W/2+(PS.X+w[0]*PS.S)*q,H/2+(PS.Y+w[1]*PS.S)*q,q]}
/* minimal flat-vector captain: warm skin, groomed beard, navy cap, headset; blinks, breathes, looks at camera */
function captain(r,T,sa,lk){
  const PI=Math.PI,rx=CH.re,sk=[213,160,118],sh=rg(mx(sk,[60,25,15],.3),.7),dk='#15100d',gd=rg(AC[3],.95);
  const bg=x.createLinearGradient(0,-r,0,r);bg.addColorStop(0,'#33466f');bg.addColorStop(1,'#0b1226');x.fillStyle=bg;x.fillRect(-r*2,-r*1.5,r*4,r*3);
  G(-r*.8,-r*.6,r*1.1,mx(cfg.c,[255,255,255],.35),.28);
  if(IM.p){const im=IM.p,s=Math.min(2*r/im.width,2.4*r/im.height)*.98,w=im.width*s,hh=im.height*s;x.drawImage(im,-w/2,r*1.2-hh,w,hh);return}
  const ph=T%3.4,bl=ph<.17?Math.sin(ph/.17*PI):0,sm0=Math.min(1,.32+.62*sa*([1,4,5,6,10,11,12].includes(rx)?1:.55)),
   hx=(rx==3?Math.sin(T*2.4)*.06*sa:0)+Math.sin(T*.8)*.012,hy=(rx==2?sa*.07:rx==10?-sa*.025:0)+Math.sin(T*1.3)*.012,
   tl=(rx==4?-.1*sa:rx==10?.09*sa:rx==3?Math.sin(T*2.4)*.05*sa:0)+Math.sin(T*.7)*.012,fx=lk*.07*r;
  x.save();x.translate(0,r*.015*Math.sin(T*1.3));
  const jg=x.createLinearGradient(0,r*.5,0,r*1.2);jg.addColorStop(0,'#26437a');jg.addColorStop(1,'#101c3a');
  x.fillStyle=jg;x.beginPath();x.moveTo(-r*1.15,r*1.5);x.quadraticCurveTo(-r*1,r*.66,-r*.28,r*.56);x.lineTo(r*.28,r*.56);x.quadraticCurveTo(r*1,r*.66,r*1.15,r*1.5);x.fill();
  x.fillStyle='#eef0f5';x.beginPath();x.moveTo(-r*.26,r*.54);x.lineTo(0,r*.9);x.lineTo(r*.26,r*.54);x.lineTo(r*.12,r*.5);x.lineTo(0,r*.64);x.lineTo(-r*.12,r*.5);x.fill();
  x.fillStyle=gd;for(const m of[-1,1])for(const o of[0,.06]){x.save();x.translate(m*r*.68,r*.7+o*r);x.rotate(m*.35);x.fillRect(-r*.14,-r*.015,r*.28,r*.025);x.restore()}
  x.fillStyle=sh;x.fillRect(-r*.1,r*.28,r*.2,r*.3);
  x.save();x.translate(hx*r,hy*r);x.rotate(tl);
  x.fillStyle=rg(sk);for(const m of[-1,1]){x.beginPath();x.ellipse(m*r*.31,0,r*.05,r*.085,0,0,7);x.fill()}
  x.beginPath();x.ellipse(0,0,r*.3,r*.4,0,0,7);x.fill();
  x.save();x.beginPath();x.ellipse(0,0,r*.3,r*.4,0,0,7);x.clip();x.fillStyle='rgba(70,28,16,.16)';x.beginPath();x.ellipse(r*.3+fx*.5,r*.02,r*.26,r*.45,0,0,7);x.fill();x.restore();
  x.save();x.translate(fx*.5,0);
  x.fillStyle=dk;x.beginPath();x.moveTo(-r*.3,-r*.03);x.bezierCurveTo(-r*.31,r*.3,-r*.14,r*.46,0,r*.47);x.bezierCurveTo(r*.14,r*.46,r*.31,r*.3,r*.3,-r*.03);
  x.bezierCurveTo(r*.27,r*.07,r*.24,r*.14,r*.16,r*.15);x.bezierCurveTo(r*.08,r*.12,-r*.08,r*.12,-r*.16,r*.15);x.bezierCurveTo(-r*.24,r*.14,-r*.27,r*.07,-r*.3,-r*.03);x.fill();
  const mw=r*(.075+.03*sm0),my=r*.245,md=r*(.015+.085*sm0);
  x.fillStyle='#8f4238';x.beginPath();x.moveTo(-mw,my);x.quadraticCurveTo(0,my+md*.35,mw,my);x.quadraticCurveTo(0,my+md*1.6,-mw,my);x.fill();
  if(sm0>.5){x.fillStyle='#f4efe6';x.beginPath();x.moveTo(-mw*.8,my+r*.004);x.quadraticCurveTo(0,my+md*.4,mw*.8,my+r*.004);x.quadraticCurveTo(0,my+md*.95,-mw*.8,my+r*.004);x.fill()}
  x.fillStyle=dk;for(const m of[-1,1]){x.beginPath();x.moveTo(0,r*.165);x.bezierCurveTo(m*r*.07,r*.125,m*r*.15,r*.14,m*r*.185,r*.215);x.bezierCurveTo(m*r*.12,r*.205,m*r*.06,r*.215,0,r*.2);x.fill()}
  x.restore();
  x.fillStyle=sh;x.beginPath();x.moveTo(r*.01+fx,-r*.05);x.quadraticCurveTo(r*.07+fx,r*.07,r*.045+fx,r*.115);x.quadraticCurveTo(fx,r*.14,-r*.04+fx,r*.115);x.quadraticCurveTo(-r*.015+fx,r*.06,-r*.01+fx,-r*.05);x.fill();
  for(const m of[-1,1]){const ex=m*r*.125+fx,ey=-r*.075,wk=rx==12&&m>0&&sa>.3,op=Math.max(.06,1-bl)*(wk?.08:1),ry=r*.04*op+r*.004,gz=-lk*r*.02+Math.sin(T*.6)*r*.008;
    x.fillStyle='#f6f1ea';x.beginPath();x.ellipse(ex,ey,r*.062,ry,0,0,7);x.fill();
    x.save();x.beginPath();x.ellipse(ex,ey,r*.062,ry,0,0,7);x.clip();x.fillStyle='#2b1a12';x.beginPath();x.arc(ex+gz,ey,r*.034,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(ex+gz+r*.011,ey-r*.012,r*.01,0,7);x.fill();x.restore();
    x.strokeStyle=dk;x.lineWidth=r*.022;x.lineCap='round';x.beginPath();x.ellipse(ex,ey,r*.062,ry,0,PI*1.06,PI*1.94);x.stroke();
    if(sm0>.6){x.strokeStyle=sh;x.lineWidth=r*.012;x.beginPath();x.ellipse(ex,ey+r*.012,r*.058,r*.03,0,.12*PI,.88*PI);x.stroke()}
    const bu=(rx==11?sa*r*.045:0)+sm0*r*.01+(wk?r*.02:0);x.strokeStyle=dk;x.lineWidth=r*.036;x.beginPath();x.moveTo(m*r*.06+fx,-r*.155-bu);x.quadraticCurveTo(m*r*.13+fx,-r*.195-bu,m*r*.2+fx,-r*.15-bu);x.stroke()}
  x.fillStyle='#1d3566';x.beginPath();x.moveTo(-r*.37,-r*.2);x.bezierCurveTo(-r*.4,-r*.55,-r*.15,-r*.66,0,-r*.66);x.bezierCurveTo(r*.15,-r*.66,r*.4,-r*.55,r*.37,-r*.2);x.quadraticCurveTo(0,-r*.27,-r*.37,-r*.2);x.fill();
  x.fillStyle='#0f1d3d';x.beginPath();x.ellipse(0,-r*.2,r*.4,r*.07,0,0,PI);x.fill();
  x.strokeStyle=gd;x.lineWidth=r*.022;x.beginPath();x.ellipse(0,-r*.235,r*.375,r*.04,0,0,PI);x.stroke();
  x.fillStyle=gd;x.beginPath();x.moveTo(0,-r*.48);x.lineTo(r*.04,-r*.43);x.lineTo(0,-r*.38);x.lineTo(-r*.04,-r*.43);x.fill();
  x.fillStyle='#2a2f3d';x.beginPath();x.arc(-r*.34,r*.01,r*.065,0,7);x.fill();x.strokeStyle='#2a2f3d';x.lineWidth=r*.02;x.beginPath();x.moveTo(-r*.34,r*.06);x.quadraticCurveTo(-r*.3,r*.34,-r*.1,r*.29);x.stroke();x.fillStyle=gd;x.beginPath();x.arc(-r*.1,r*.29,r*.02,0,7);x.fill();
  x.restore();
  if(sa>0&&(rx<2||rx>4&&rx<10)){const sal=rx==0||rx==5||rx==7;let x1,y1,k=0;
    if(rx==1){x1=r*(.85-.1*sa)+Math.sin(T*9)*r*.12*sa;y1=r*(1.5-1.05*sa)}
    else if(rx==6){x1=r*(.95-.33*sa);y1=r*(1.5-.72*sa);k=1}
    else if(rx==8){x1=r*(.95-.77*sa);y1=r*(1.5-.55*sa)}
    else if(rx==9){x1=r*.85;y1=r*(1.5-sa);k=2}
    else{const f=rx==7?Math.max(0,sa-.6):0;x1=r*(.95-sa*.62)+f*r*.8;y1=r*.9-sa*r*1.12-f*r*.3}
    x.strokeStyle='#1d3566';x.lineWidth=r*.26;x.lineCap='round';x.beginPath();x.moveTo(r*.95,r*1.5-(sal?sa*r*.5:0));x.lineTo(x1,y1);x.stroke();
    x.fillStyle=rg(sk);x.beginPath();x.ellipse(x1,y1-r*.06,r*(k?.14:.1),r*(k?.13:.09),.4,0,7);x.fill();
    if(k)x.fillRect(x1-r*(k==1?.03:.02),y1-r*.06-(k==1?.2:.28)*r*sa,r*(k==1?.06:.04),r*(k==1?.16:.24)*sa)}
  x.restore()}
/* cockpit windshield: glued to the nose tip in every view; captain turns toward the camera */
function drawWin(al,T,gl,sa){
  const a=pj(xf([128,-17,0])),u=pj(xf([128,-28,0])),fw=xf([1,0,0]),fz=fw[2],vis=sm(-.25,.25,fz)*al;if(vis<.02)return;
  const k=PS.S*a[2],tl=Math.atan2(u[0]-a[0],-(u[1]-a[1])),w0=44+16*Math.min(1,Math.abs(fz)),h0=32,X0=-w0/2,Y0=-h0/2,lk=Math.max(-1,Math.min(1,fw[0]*1.1));
  x.save();x.globalAlpha*=vis;x.translate(a[0],a[1]);x.rotate(tl);x.scale(k,k);
  x.strokeStyle=rg([12,18,38],.6);x.lineWidth=3.2;rr(X0,Y0,w0,h0,h0*.45);x.stroke();
  x.save();rr(X0,Y0,w0,h0,h0*.45);x.clip();x.translate(0,-h0*.02);captain(h0*.62,T,sa,lk);x.translate(0,h0*.02);
  const sx=X0+w0*((T*.18)%1.8-.4),g1=gl*.95+.1;
  const gg=x.createLinearGradient(X0,Y0,X0+w0*.6,Y0+h0);gg.addColorStop(0,rg(mx([70,96,150],cfg.c,.3),.92*gl));gg.addColorStop(1,rg(mx([16,26,56],cfg.c,.2),.95*gl));x.fillStyle=gg;x.fillRect(X0,Y0,w0,h0);
  x.fillStyle=rg(cfg.pulse,.22*g1);x.beginPath();x.moveTo(sx,Y0);x.lineTo(sx+9,Y0);x.lineTo(sx-4,Y0+h0);x.lineTo(sx-13,Y0+h0);x.fill();x.restore();
  x.strokeStyle=rg(cfg.p1,.8);x.lineWidth=1.3;rr(X0,Y0,w0,h0,h0*.45);x.stroke();x.restore()}
function planePrep(){const c=PS.c,cb=c[0],sb=c[1],cp=c[2],sp=c[3],cy=c[4],sy=c[5],S=PS.S,ox=PS.X,oy=PS.Y,oz=PS.Z,w2=W/2,h2=H/2;
  for(let i=0;i<NVx;i++){const vx=VX[i],vy=VY[i],vz=VZ[i],y1=vy*cb+vz*sb,z1=-vy*sb+vz*cb,x2=vx*cp+y1*sp,y2=-vx*sp+y1*cp,X=x2*cy-z1*sy,Z=x2*sy+z1*cy;
    TX[i]=X;TY[i]=y2;TZ[i]=Z;const q=Fd/Math.max(300,Fd-(oz+Z*S));QX[i]=w2+(ox+X*S)*q;QY[i]=h2+(oy+y2*S)*q}}
function planeBody(T,gl,sa){
  x.save();x.lineJoin='round';x.lineWidth=1.15;
  const cxm=-PS.X/PS.S,cym=-PS.Y/PS.S,czm=(Fd-PS.Z)/PS.S;ORD.length=0;
  for(let k=0;k<NP;k++){const p=P[k],n=p.n,m=n.length,a=n[0],b=n[1],c=n[2],e=n[m>3?3:0];
    const d1x=TX[c]-TX[a],d1y=TY[c]-TY[a],d1z=TZ[c]-TZ[a],d2x=TX[e]-TX[b],d2y=TY[e]-TY[b],d2z=TZ[e]-TZ[b],
      nx=d1y*d2z-d1z*d2y,ny=d1z*d2x-d1x*d2z,nz=d1x*d2y-d1y*d2x;
    if(p.cull&&nx*(cxm-TX[a])+ny*(cym-TY[a])+nz*(czm-TZ[a])<=0)continue;
    let zs=0;for(let i=0;i<m;i++)zs+=TZ[n[i]];ZK[k]=zs/m+(p.b||0);NX[k]=nx;NY[k]=ny;NZ[k]=nz;ORD.push(k)}
  ORD.sort(cmpZ);let lf='';
  for(let j=0;j<ORD.length;j++){const k=ORD[j],p=P[k],n=p.n,m=n.length;let f;
    if(p.ci>2)f=LUT[p.ci];else{const nl=Math.hypot(NX[k],NY[k],NZ[k])||1,lam=Math.min(1,Math.abs((NX[k]*LG[0]+NY[k]*LG[1]+NZ[k]*LG[2])/nl));f=LUT[p.ci][Math.round(lam*64)]}
    if(f!==lf){x.fillStyle=f;x.strokeStyle=f;lf=f}
    x.beginPath();x.moveTo(QX[n[0]],QY[n[0]]);for(let i=1;i<m;i++)x.lineTo(QX[n[i]],QY[n[i]]);x.closePath();x.fill();x.stroke()}
  drawWin(1,T,gl,sa);x.restore()}
let pcv=null;
function drawPlane(al,T,gl,sa){
  planePrep();if(!LUT)buildLUT();
  if(al>=.985){planeBody(T,gl,sa);return}
  /* fade phases: draw the whole plane opaque off-screen, then fade it as ONE layer (no see-through ghosting) */
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(let i=0;i<NVx;i++){if(QX[i]<x0)x0=QX[i];if(QX[i]>x1)x1=QX[i];if(QY[i]<y0)y0=QY[i];if(QY[i]>y1)y1=QY[i]}
  x0=Math.max(0,Math.floor(x0-14));y0=Math.max(0,Math.floor(y0-14));x1=Math.min(W,Math.ceil(x1+14));y1=Math.min(H,Math.ceil(y1+14));
  const bw=x1-x0,bh=y1-y0;if(bw<2||bh<2)return;
  const pw=Math.ceil(bw*D),ph=Math.ceil(bh*D);
  if(!pcv||pcv.width<pw||pcv.height<ph){pcv=document.createElement('canvas');pcv.width=pw;pcv.height=ph}
  const o=pcv.getContext('2d');o.setTransform(1,0,0,1,0,0);o.clearRect(0,0,pcv.width,pcv.height);o.setTransform(D,0,0,D,-x0*D,-y0*D);
  const mainX=x;x=o;try{planeBody(T,gl,sa)}finally{x=mainX}
  x.save();x.globalAlpha=al;x.drawImage(pcv,0,0,pw,ph,x0,y0,bw,bh);x.restore()}
function pathAt(KP,kt,t){const n=KP.length;let i=0;while(i<n-2&&t>kt[i+1])i++;
  const h=kt[i+1]-kt[i],u=Math.min(1,Math.max(0,(t-kt[i])/h)),u2=u*u,u3=u2*u,a=2*u3-3*u2+1,b=u3-2*u2+u,c=-2*u3+3*u2,d=u3-u2,o=[0,0,0];
  const tg=(j,k)=>{const p=Math.max(j-1,0),q=Math.min(j+1,n-1);return(KP[q][k]-KP[p][k])/(kt[q]-kt[p])};
  for(let k=0;k<3;k++)o[k]=a*KP[i][k]+b*h*tg(i,k)+c*KP[i+1][k]+d*h*tg(i+1,k);return o}
/* ===================== WEATHER: همه‌ی حالت‌ها و ترکیب‌های widget-reference (derive → canvas) ===================== */
const wc=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const WG={0:'c',1:'c',2:'p',3:'o',45:'f',48:'f',51:'d',53:'d',55:'d',56:'d',57:'d',61:'r',63:'r',65:'r',66:'r',67:'r',71:'s',73:'s',75:'s',77:'s',80:'h',81:'h',82:'h',85:'H',86:'H',95:'t',96:'t',99:'t'};
const WDP={51:.2,53:.5,55:1,56:.3,57:.8,61:1,63:4,65:10,66:1.5,67:5,71:.5,73:1.5,75:3,77:.5,80:2,81:6,82:20,85:1.5,86:3.5,95:4,96:8,99:12};
const wpf=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
function wjm(d){const p=Object.fromEntries(wpf.formatToParts(new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()))).map(q=>[q.type,q.value]));return[+p.month,+p.day]}
/* منطق خالص: ورودی خام هوا + نوع اذان → وضعیت بصری (همان قواعد derive مرجع) */
function wdv(i,k){
 const up=k!='sobh',low=k!='zuhr',t=i.t,w=i.w||0,g=i.g==null?w:i.g,wmo=i.wmo||0,gp=WG[wmo]||'c',du=i.dust||0,aq=i.aqi||0,lat=i.lat==null?35.7:i.lat,
  cc=i.cc!=null?i.cc:({c:wmo?20:5,p:55,o:95}[gp]||90),q=String(i.date||'').split('-'),dd=q.length==3?new Date(+q[0],q[1]-1,+q[2],12):new Date(),[mo,dy]=wjm(dd);
 let pt='none',p=0;if('dhrt'.includes(gp))pt='rain';else if(gp=='s'||gp=='H')pt='snow';
 const th=gp=='t',hail=wmo==96||wmo==99,sh=gp=='h'||gp=='H';
 if(pt!='none')p=i.p>0?i.p:(WDP[wmo]||1);
 let fz=false;if(pt=='rain'){if([56,57,66,67].includes(wmo)||t<-1)fz=true;else if(!th&&t<=1.5)pt='sleet'}
 const rl=v=>v<=0?0:v<=.6?1:v<=2.5?2:v<=7.6?3:v<=20?4:5,snl=v=>v<=0?0:v<=1?1:v<=2.5?2:3,
  pl=pt=='rain'||pt=='sleet'?Math.max(rl(p),th?3:1):0,sl=pt=='snow'?Math.max(snl(p),1):0,
  band=t<0?'xcold':t<=4?'vcold':t<=7?'cold':t>=38?'heat':t>=30?'warm':'mild',fl=band=='xcold'&&pt=='none',
  wb=w<10?0:w<25?1:w<40?2:w<60?3:4,wv=fl?Math.max(wb,2):wb,gu=g-w>=15&&g>=35,
  dusty=du>=100&&pt=='none',ds=dusty&&(du>=300||wb>=3),bz=sl>0&&((sl==3&&w>=35)||(i.vis!=null&&i.vis<=.8&&w>=25));
 let vis=i.vis!=null?i.vis:(gp=='f'?.6:20);
 if(pl>=4)vis=Math.min(vis,3);if(sl==3||(sl==2&&wb>=2))vis=Math.min(vis,1.5);if(bz)vis=Math.min(vis,.6);
 if(ds)vis=Math.min(vis,.8);else if(dusty)vis=Math.min(vis,6);
 const smog=aq>=150&&!dusty&&wb==0&&pt=='none';if(smog)vis=Math.min(vis,6);
 const vl=vis>10?0:vis>5?1:vis>2?2:vis>1?3:4,haze=dusty?'dust':smog?'smog':vl>=2?'fog':vl==1?'mist':'none',
  sky=cc<15?0:cc<40?1:cc<70?2:cc<88?3:4,base=[0,1,3,5,6][sky],
  clouds=pt=='none'?(haze=='fog'?0:base):Math.max(base,3+(pl>=4?2:0)+(sl>=2?1:0)),cd=(pl>=4||th)?2:(pt!='none'||cc>=70)?1:0;
 let se=mo<=3?0:mo<=6?1:mo<=9?2:3;if(lat<0)se=(se+2)%4;
 const noP=pt=='snow'||hail||th||pl>=3||ds||band=='heat'||band=='xcold'||(haze=='fog'&&vl>=4);
 let pk=0,pm=0,pn=0;if(!noP&&(se==0||se==2)){pk=se==2?1:2;pm=wb;pn=[4,7,12,16,24][wb];if(pl>0)pn=Math.ceil(pn/2)}
 const S={},dayW=sky<=2;
 if(bz)S.blizzard=1;if(fl)S.coldblizzard=1;if(ds)S.duststorm=1;if(pt=='rain'&&pl>=4&&wb>=3)S.stormrain=1;
 if((sh||(pt=='rain'&&pl<=2&&!th))&&cc<75&&up&&wb<=2)S.rainbow=1;
 if(haze=='fog'&&t<=0)S.freezingfog=1;if(smog)S.smog=1;if(dusty&&t>=35)S.heatdust=1;
 if(se==1&&k!='zuhr'&&pt=='none'&&wb<=1&&cc<60)S.fireflies=1;
 if(t<=-5&&pt=='none'&&cc<40)S.diamonddust=1;
 if(low&&cc>=25&&cc<=85&&pt=='none'&&vl<2)S.godrays=1;
 if(se==0&&pt=='none'&&dayW&&k=='zuhr'&&(band=='mild'||band=='warm')&&wb<=2)S.pollen=1;
 if(th&&!up)S.sheetlightning=1;
 if(lat>=55&&!up&&pt=='none'&&cc<50&&band!='mild'&&band!='warm')S.aurora=1;
 if(mo==9&&dy==30&&k!='zuhr')S.yalda=1;if(mo==1&&dy<=4)S.nowruz=1;if(gu)S.gusty=1;
 let m;const RN=['','نم‌نم','بارش سبک','باران','باران شدید','رگبار سیل‌آسا'],SN=['','برف سبک','برفی','برف شدید'];
 if(dusty)m=ds?'طوفان گردوغبار':'گردوغبار';else if(pt=='none'&&haze=='fog')m=['','','مه رقیق','مه‌آلود','مه غلیظ'][vl];
 else if(th)m=hail?'رعدوبرق و تگرگ':'رعدوبرق';
 else if(pt=='rain')m=S.stormrain?'طوفان بارانی':fz?'باران یخ‌زده':(sh&&pl>=2?'رگبار':RN[pl]);
 else if(pt=='sleet')m='باران و برف';else if(pt=='snow')m=bz?'کولاک':sh?'رگبار برف':SN[sl];
 else m=[up?'آفتابی':'آسمان صاف','کمی ابری','نیمه‌ابری','ابری','کاملاً ابری'][sky];
 let u='';if(wb>=4&&!/طوفان/.test(m))u='طوفان';else if(wb==3)u='باد شدید';else if(band=='xcold')u='خیلی‌خیلی سرد';else if(band=='vcold')u='خیلی سرد';
 else if(band=='heat')u=t>=43?'گرمای طاقت‌فرسا':'گرمای شدید';else if(wb==2)u='باد';else if(smog)u='هوای آلوده';else if(band=='cold')u='سرد';
 else if(band=='warm')u='گرم';else if(wb==1&&pl<3&&sl<2)u='نسیم';
 let tc=null,ta=0;const O=wc((cc-25)/70);
 if(smog){tc=[150,140,130];ta=.4}else if(dusty){tc=[205,150,80];ta=.5}else if(haze=='fog'){tc=[170,182,196];ta=.5}else if(th){tc=[40,48,80];ta=.6}
 else if(pt=='sleet'){tc=[120,135,165];ta=.45}else if(pt=='snow'){tc=[190,210,235];ta=.4}else if(pt=='rain'){tc=[100-pl*9,116-pl*9,150-pl*9];ta=.32+pl*.06}
 else if(cc>=40){tc=[140,150,170];ta=.45*O}
 if(ta<.1){const bt={heat:[[255,110,60],t>=43?.28:.18],warm:[[255,190,110],.1],xcold:[[150,200,240],.16],vcold:[[130,190,240],.14],cold:[[150,205,240],.1]}[band];if(bt){tc=bt[0];ta=bt[1]}}
 const open=cc<85&&pl<3&&sl<2&&vl<3&&!ds&&!fl;
 return{k,pt,pl,sl,th,hail,sh,fz,fl,wb:wv,gu,band,ex:t<=-10||t>=43,vl,haze,clouds,cd,pk,pm,pn,S,tc,ta,
  sv:open?(sky==0?1:Math.max(.2,1-cc/100)):.07,sf:(cc<70&&pt=='none'&&vl<2&&!ds&&!fl)?1-cc/100:0,
  tb:[0,0,.3,.7,1.2][wv]+(gu?.5:0)+(S.stormrain?.5:0)+(th?.4:0)+(ds?.5:0),lbl:m+(u?' · '+u:'')}
}
const WBASE={wmo:0,t:18,w:6,g:9,p:0,cc:5,vis:20,dust:10,aqi:80,lat:35.7};
let WI={...WBASE},WX=null;
function setWeather(o){WI={...WBASE,...o};if(WX){WXo=WX;wxT=performance.now()}WX=null}window.setWeather=setWeather;   /* برای داده‌ی زنده‌ی Open-Meteo: setWeather({wmo,t,w,g,p,cc,vis,dust,aqi,lat}) */
{WI={...WBASE};
 ['wmo','t','w','g','p','cc','vis','dust','aqi','lat'].forEach(k=>{if(qs.has(k))WI[k]=+qs.get(k)});if(qs.has('date'))WI.date=qs.get('date');}
function wxu(){const n=performance.now(),dt=Math.min(.1,(n-wxL)/1000),k=1-Math.exp(-dt*3);wxL=n;
 if(!WX)WX=wdv(WI,kk);else if(WX.k!==kk){WXo=WX;wxT=n;WX=wdv(WI,kk)}
 
 wxA=wc((n-wxT)/1200);if(wxA>=1)WXo=null;
 WS.sv+=(WX.sv-WS.sv)*k;WS.sf+=(WX.sf-WS.sf)*k;WS.tb+=(WX.tb-WS.tb)*k;WS.ta+=(WX.ta-WS.ta)*k;if(WX.tc)WS.tc=WS.tc.map((v,i)=>v+(WX.tc[i]-v)*k);return WX}
/* ---------- ابزارهای رسم ---------- */
function wxSp(el,n,c,s){s=s||16;for(let i=0;i<n;i++){const X=gx+gw*h(i,s),Y=gy+gh*.8*h(i,s+1),a=Math.pow(Math.abs(Math.sin(el*1.3+h(i,s+2)*6.3)),2),r=2.2+h(i,s+3)*1.6;x.fillStyle=rg(c||[255,255,255],a*.9);x.beginPath();x.moveTo(X,Y-r);x.lineTo(X+r*.7,Y);x.lineTo(X,Y+r);x.lineTo(X-r*.7,Y);x.fill()}}
function wxFlk(el,n){x.strokeStyle='rgba(235,248,255,.7)';x.lineWidth=1;for(let i=0;i<n;i++){const X=gx+gw*(.1+.8*h(i,39)),Y=gy+gh*(.05+.45*h(i,40)),r=5+h(i,41)*6,a=el*.3+i;x.beginPath();for(let k=0;k<3;k++){const t=a+k*Math.PI/3;x.moveTo(X+Math.cos(t)*r,Y+Math.sin(t)*r);x.lineTo(X-Math.cos(t)*r,Y-Math.sin(t)*r)}x.stroke()}}
function wxCr(el,X,Y,r,s){x.strokeStyle=rg([225,242,255],.45*(.5+.5*Math.sin(el+s)));x.lineWidth=1;for(let k=0;k<12;k++){const a=k*Math.PI/6;x.beginPath();x.moveTo(X+Math.cos(a)*r*.15,Y+Math.sin(a)*r*.15);x.lineTo(X+Math.cos(a)*r,Y+Math.sin(a)*r);x.stroke()}}
function wxEdge(c,a){x.save();x.lineWidth=gw*.02;for(let k=0;k<7;k++){const d=k*gw*.018+gw*.01;rr(gx+d,gy+d,gw-2*d,gh-2*d,Math.max(2,gw*.45-d));x.strokeStyle=rg(c,a*Math.pow(1-k/7,1.6));x.stroke()}x.restore()}
function wxBand(el,c,a,n,sp){for(let i=0;i<n;i++){const cy=gy+gh*(.3+.22*i),cx3=gx+gw*(.5+.38*Math.sin(el*(sp||.06)*(1+.3*i)+i*2));x.save();x.translate(cx3,cy);x.scale(1,.22);const g=x.createRadialGradient(0,0,0,0,0,gw*.9);g.addColorStop(0,rg(c,a));g.addColorStop(1,rg(c,0));x.fillStyle=g;x.beginPath();x.arc(0,0,gw*.9,0,7);x.fill();x.restore()}}
function wxSnow(el,n,z,d,sp,sl){for(let i=0;i<n;i++){const zz=z[0]+h(i,12)*(z[1]-z[0]),f=(el/((d[0]+h(i,14)*(d[1]-d[0]))/sp)+h(i,15))%1;x.fillStyle='rgba(255,255,255,'+(.55+h(i,47)*.45)+')';x.beginPath();x.arc(gx+gw*(h(i,13)*1.1-.05)+Math.sin(el*.9+i)*gw*.012+sl*gh*f*.6,gy+gh*(f*1.1-.05),zz,0,7);x.fill()}}
function wxWo(el,a){const g=x.createLinearGradient(gx,0,gx+gw*.85,0);g.addColorStop(0,'rgba(255,255,255,'+.3*a*(.8+.2*Math.sin(el*1.5))+')');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(gx,gy,gw,gh)}
/* ---------- هوک‌ها: آسمان، ابر، زمین، جلوی صحنه، شیشه ---------- */
function wxSky(el){if(WS.ta>.01){const c=mx(WS.tc,cfg.sky[1],.3),g=x.createLinearGradient(0,gy,0,hy);g.addColorStop(0,rg(c,WS.ta));g.addColorStop(1,rg(c,WS.ta*.55));x.fillStyle=g;x.fillRect(gx,gy,gw,hy-gy)}}
function wxClouds(el,par){const A=WX,n=A.clouds;if(!n)return;
 const col=mx(A.cd==0?[255,255,255]:A.cd==1?[150,158,178]:[70,78,102],A.cd?cfg.sky[1]:cfg.haze,A.cd?.25:.3),wf=.004*(1+A.wb*1.6),sh=mx(col,[0,0,0],.18+.1*A.cd);
 for(let i=0;i<n;i++){const u=((h(i,2)+el*wf*(.6+h(i,3)))%2)-.5,cx2=gx+gw*u-par*gw*.03,cy=gy+gh*(.07+.4*h(i,1)),w=gw*(.32+.22*h(i,4));
  for(let r=0;r<2;r++){x.fillStyle=rg(r?col:sh,(r?.62:.5)+.08*A.cd);for(let j=0;j<5;j++){x.beginPath();x.ellipse(cx2+(j-2)*w*.2,cy+(r?0:.014*w*10)-Math.sin(j*1.9+i)*w*.045,w*.2,w*.1+Math.abs(Math.sin(j*2.1+i))*w*.05,0,0,7);x.fill()}}}}
function wxGround(el){const A=WX,y0=hy,hh=gy+gh-hy,wet=A.pl?[0,.08,.14,.2,.28,.34][A.pl]:0;
 if(wet){x.fillStyle=rg([40,56,92],wet);x.fillRect(gx,y0,gw,hh);const g=x.createLinearGradient(0,y0,0,y0+hh*.5);g.addColorStop(0,rg(cfg.haze,wet*1.1));g.addColorStop(1,rg(cfg.haze,0));x.fillStyle=g;x.fillRect(gx,y0,gw,hh*.5)}
 const sc=A.sl?[0,.35,.55,.75][A.sl]:A.fl?.32:A.band=='vcold'?.1:0;
 if(sc){const g=x.createLinearGradient(0,y0,0,y0+hh);g.addColorStop(0,rg([245,250,255],sc*.5));g.addColorStop(1,rg([245,250,255],sc));x.fillStyle=g;x.fillRect(gx,y0,gw,hh)}
 if(A.band=='heat'){const g=x.createLinearGradient(0,y0,0,y0+hh);g.addColorStop(0,rg([255,110,60],0));g.addColorStop(1,rg([255,110,60],A.ex?.45:.3));x.fillStyle=g;x.fillRect(gx,y0,gw,hh)}}
function wxFront(el,par){const A=WX,wb=A.wb,wf=[.1,.5,1,1.7,2.8][wb],sl=.05+wb*.14+(A.S.blizzard||A.fl?.25:0),b=A.band,S=A.S,pw=A.sh?.2+.8*(.5+.5*Math.sin(el*.7)):1;
 /* مه / غبار / دود */
 if(A.haze!='none'){const c=mx(A.haze=='dust'?[205,150,80]:A.haze=='smog'?[150,140,130]:[228,234,242],cfg.haze,.2),vo=[0,.08,.18,.3,.45][A.vl];
  wxBand(el,c,A.haze=='mist'?.25:.5,A.haze=='mist'?1:3,.06);if(vo){x.fillStyle=rg(c,vo*.9);x.fillRect(gx,gy,gw,gh)}
  if(A.haze=='dust'){const n=14+wb*8+(S.duststorm?20:0);x.fillStyle=rg([214,168,104],.7);for(let i=0;i<n;i++){const f=(el*(.12+wb*.1)*(.7+h(i,25))+h(i,26))%1;x.beginPath();x.arc(gx+gw*(f*1.3-.15),gy+gh*h(i,24),1+h(i,23)*2.2,0,7);x.fill()}}}
 /* باد */
 {let n=[0,5,10,15,20][wb];if(S.blizzard)n=22;else if(A.pl>=4||A.sl>=3)n=Math.min(n,6);
  for(let i=0;i<n;i++){const f=(el*(.25+wf*.3)*(.8+h(i,21)*.5)+h(i,22))%1,X=gx+gw*(f*1.6-.3),Y=gy+gh*(.04+.88*h(i,19)),L=gw*(.14+.2*h(i,20)),a=(.16+wb*.06)*(A.gu&&i%3==0?.3+.7*Math.abs(Math.sin(el*2+i)):1),g=x.createLinearGradient(X,0,X+L,0);
   g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,255,255,'+a+')');g.addColorStop(1,'rgba(255,255,255,0)');x.strokeStyle=g;x.lineWidth=wb>=3?1.8:1.1;x.beginPath();x.moveTo(X,Y);x.lineTo(X+L,Y+Math.sin(i)*2);x.stroke()}}
 /* باران / برف‌وباران */
 if(A.pt=='rain'||A.pt=='sleet'){const L=A.pl||1,n=Math.round([0,22,30,46,70,96][L]*(A.pt=='sleet'?.6:1)*(LQ?.6:1)),len=gh*[0,.03,.05,.07,.09,.11][L],sp=[0,.55,.8,1.05,1.4,1.8][L],al=[0,.45,.6,.8,.95,1][L],rc=mx([190,215,255],cfg.c,.2);
  x.lineWidth=L>=3?1.4:1;x.lineCap='round';
  for(let b3=0;b3<3;b3++){x.strokeStyle=rg(rc,al*pw*(.55+.2*b3)*.85);x.beginPath();for(let i=b3;i<n;i+=3){const f=(el*sp*(.85+.3*h(i,10))+h(i,11))%1,X=gx+gw*(h(i,9)*1.3-.2)+sl*gh*f,Y=gy+gh*(f*1.15-.1);x.moveTo(X,Y);x.lineTo(X-sl*len,Y-len)}x.stroke()}
  if(A.pt=='rain'){const r=[0,2,4,7,11,16][L];for(let i=0;i<r;i++){const f=(el*.9+h(i,29))%1,Y=hy+gh*(.07+.4*h(i,28)),rx=gw*.03*f*(.5+(Y-hy)/gh*2);x.strokeStyle=rg(rc,.5*(1-f));x.lineWidth=1;x.beginPath();x.ellipse(gx+gw*h(i,27),Y,rx,rx*.35,0,0,7);x.stroke()}}
  else wxSnow(el,Math.round(20*(LQ?.6:1)),[1,1.8],[8,12],1,sl);
  if(L>=4)wxBand(el,[225,235,245],.3*(L-3)/2,2,.1);if(A.fz)wxSp(el,10)}
 if(A.hail){for(let i=0;i<30;i++){const f=(el*1.9*(.8+h(i,61)*.4)+h(i,62))%1;x.fillStyle='rgba(255,255,255,.95)';x.beginPath();x.arc(gx+gw*(h(i,60)*1.15-.08)+sl*gh*f*.8,gy+gh*(f*1.05-.05),1.7,0,7);x.fill()}}
 /* برف / کولاک / کولاک‌گونه */
 if(A.pt=='snow'){x.save();x.globalAlpha*=pw;const L=A.sl;wxSnow(el,Math.round([0,16,38,70][L]*(LQ?.6:1)),[[0,0],[1,1.8],[1,2.5],[1,3]][L],[[0,0],[8,12],[5,9],[3.5,6.5]][L],S.blizzard?2:1,sl);x.restore();if(S.blizzard)wxWo(el,1)}
 if(A.fl){wxSnow(el,50,[1,2.6],[5,9],1.6,sl*1.6);wxWo(el,.6)}
 /* دما */
 if(b=='cold'||b=='vcold'||b=='xcold'){const dry=A.pt=='none';wxEdge([185,228,255],(b=='cold'?.32:.5)*(.85+.15*Math.sin(el*.9)));
  if(dry&&b!='xcold'){wxBand(el,[225,242,255],.22,2,.05);wxSp(el,b=='cold'?6:14);wxFlk(el,b=='cold'?2:5);wxCr(el,gx+gw*.12,gy+gh*.1,gw*.18,0);if(b=='vcold')wxCr(el,gx+gw*.9,gy+gh*.5,gw*.18,2)}
  if(b=='xcold'){wxSp(el,16);wxCr(el,gx+gw*.12,gy+gh*.1,gw*.2,0);wxCr(el,gx+gw*.9,gy+gh*.55,gw*.2,2)}}
 if(S.diamonddust)wxSp(el,12,[255,255,255],30);
 if(b=='heat'){const n=A.ex?6:4;wxEdge([255,100,50],A.ex?.5:.36);for(let i=0;i<n;i++){const f=(el*.33+i*.27)%1,Y=hy+gh*(.03+.1*i)-f*gh*.08;x.strokeStyle=rg([255,190,130],Math.sin(f*Math.PI)*.35);x.lineWidth=2;x.beginPath();for(let u=0;u<=20;u++){const X=gx+gw*u/20,yy=Y+Math.sin(u*1.3+el*3+i)*gh*.004;u?x.lineTo(X,yy):x.moveTo(X,yy)}x.stroke()}}
 if(b=='warm'&&A.pt=='none'){for(let i=0;i<10;i++){const f=(el/(5+h(i,37)*4)+h(i,38))%1;x.fillStyle=rg([255,225,150],.7*Math.sin(f*Math.PI));x.beginPath();x.arc(gx+gw*h(i,36),gy+gh*(1-f),1.4,0,7);x.fill()}}
 /* برگ پاییز / گلبرگ بهار */
 if(A.pk){const lf=A.pk==1,pal=lf?[[217,130,43],[192,80,42],[224,179,65],[168,103,42],[143,58,34]]:[[255,194,212],[255,217,228],[255,255,255]],md=A.pm;
  for(let i=0;i<A.pn;i++){const s=gw*(lf?.026:.017)*(.8+h(i,50)*.6),c=pal[i%pal.length],ph=h(i,53);let X,Y,rot;
   if(md==0){const f=(el/(9+h(i,56)*5)+ph)%1;X=gx+gw*h(i,55)*.9+Math.sin(el*1.2+i)*gw*.03;Y=gy+gh*(f*1.1-.05);rot=Math.sin(el*1.3+i)*.9}
   else if(md==1){const f=(el/(5+h(i,56)*3)+ph)%1;X=gx+gw*h(i,55)*.8+gw*.5*f+Math.sin(el+i)*gw*.02;Y=gy+gh*(f*1.1-.05);rot=el*1.2+i}
   else if(md<4){const f=(el/((md==2?3.2:2.2)+h(i,52)*1.6)+ph)%1;X=gx+gw*(f*1.4-.2);Y=gy+gh*(.1+.8*h(i,51))+Math.sin(f*9+i)*gh*.05;rot=el*5+i}
   else{const f=(el/(1.4+h(i,52))+ph)%1;X=gx+gw*(f*1.4-.2);Y=gy+gh*(.1+.8*h(i,51))+Math.sin(f*6.3+i)*gh*.08;rot=el*8+i}
   x.save();x.translate(X,Y);x.rotate(rot);x.fillStyle=rg(c,.88);x.beginPath();x.ellipse(0,0,s,s*(lf?.5:.62),0,0,7);x.fill();
   if(lf){x.strokeStyle=rg(mx(c,[0,0,0],.4),.5);x.lineWidth=.7;x.beginPath();x.moveTo(-s,0);x.lineTo(s,0);x.stroke()}x.restore()}}
 /* ویژه‌ها */
 if(S.rainbow){const cx2=gx+gw*(cfg.sp[0]>.5?.3:.7);for(let j=0;j<7;j++){x.strokeStyle='hsla('+j*48+',85%,68%,'+(.22+.08*Math.sin(el*.4))+')';x.lineWidth=gw*.014;x.beginPath();x.arc(cx2,hy+gh*.05,gw*.55-j*gw*.013,Math.PI,0);x.stroke()}}
 if(S.godrays){for(let j=0;j<7;j++){const a=1+j*.22+Math.sin(el*.2+j)*.04,L=gw*1.6;x.fillStyle=rg(cfg.sun,.1+.05*Math.sin(el*.5+j*2));x.beginPath();x.moveTo(SX,SY);x.lineTo(SX+Math.cos(a-.05)*L,SY+Math.sin(a-.05)*L);x.lineTo(SX+Math.cos(a+.05)*L,SY+Math.sin(a+.05)*L);x.fill()}}
 if(S.pollen){x.fillStyle=rg([243,226,122],.7);for(let i=0;i<14;i++){const f=(el/(9+h(i,81)*8)+h(i,82))%1;x.beginPath();x.arc(gx+gw*(f*1.2-.1),gy+gh*.9*h(i,80),1.4,0,7);x.fill()}}
 if(S.fireflies){for(let i=0;i<10;i++){const a=Math.pow(Math.abs(Math.sin(el*.8+h(i,72)*6)),2);G(gx+gw*(.1+.8*h(i,70))+Math.sin(el*.7+i)*gw*.03,hy+gh*(.05+.4*h(i,71))+Math.cos(el*.9+i*2)*gh*.02,6,[217,255,122],.85*a)}}
 if(S.yalda)wxSp(el,14,[255,138,122],90);if(S.nowruz)wxSp(el,14,[255,215,106],93);
 if(S.aurora){for(let i=0;i<2;i++){const y0=.1+.17*i,g=x.createLinearGradient(0,gy+gh*y0,0,gy+gh*(y0+.2));g.addColorStop(0,'rgba(110,255,190,0)');g.addColorStop(.4,'rgba(110,255,190,.38)');g.addColorStop(1,'rgba(150,120,255,0)');x.beginPath();
   for(let k=0;k<=24;k++){const u=k/24;x.lineTo(gx+gw*u,gy+gh*(y0+.05*Math.sin(u*5+el*.4+i*2)))}for(let k=24;k>=0;k--){const u=k/24;x.lineTo(gx+gw*u,gy+gh*(y0+.14+.06*Math.sin(u*4+el*.3+i)))}x.fillStyle=g;x.fill()}}
 /* رعدوبرق / برق صفحه‌ای */
 if(A.th){for(const t0 of A.pl>=4?[0,2.6]:[0]){const u=(((el-t0)%6)+6)%6/6,f=u>.91&&u<.94?1:u>=.94&&u<.95?.2:u>=.95&&u<.98?1:0;if(!f)continue;
   const k=Math.floor((el-t0)/6),X0=gx+gw*(.2+.6*h(k,1)),sh2=S.sheetlightning;
   if(!sh2){const pts=[[X0,gy]];for(let s=1;s<=8;s++)pts.push([pts[s-1][0]+(h(k,s+4)-.5)*gw*.14,gy+(hy-gy+gh*.06)*s/8]);
    x.save();x.strokeStyle='#fff6c8';x.lineWidth=2.2;x.shadowColor='#cfe0ff';x.shadowBlur=14;x.beginPath();pts.forEach((p,j)=>j?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke();
    const d=h(k,2)>.5?1:-1;x.lineWidth=1.2;x.beginPath();x.moveTo(pts[4][0],pts[4][1]);x.lineTo(pts[4][0]+d*gw*.08,pts[4][1]+gh*.14);x.lineTo(pts[4][0]+d*gw*.1,pts[4][1]+gh*.22);x.stroke();x.restore()}
   else G(X0,gy+gh*.2,gw*.6,[223,232,255],.7*f);
   x.fillStyle=rg([223,232,255],(sh2?.5:.38)*f);x.fillRect(gx,gy,gw,gh)}}
}
function wxGlass(el){const A=WX;
 if(A.pt=='rain'||A.pt=='sleet'){const n=[0,5,7,10,14,18][A.pl||1];for(let i=0;i<n;i++){const X=gx+gw*(.08+.84*h(i,1)),Y=gy+gh*((h(i,2)+el*.02*(.5+h(i,3)))%1),L=gh*.08;
  const g=x.createLinearGradient(0,Y-L,0,Y);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(255,255,255,.16)');x.strokeStyle=g;x.lineWidth=1.4;x.beginPath();x.moveTo(X,Y-L);x.lineTo(X,Y);x.stroke();
  x.fillStyle='rgba(255,255,255,.3)';x.beginPath();x.arc(X,Y,1.8,0,7);x.fill()}}
 if(A.band=='xcold'||A.band=='vcold'){const g=x.createRadialGradient(gx+gw/2,gy+gh/2,gw*.25,gx+gw/2,gy+gh/2,gw*.75);g.addColorStop(0,'rgba(220,240,255,0)');g.addColorStop(1,'rgba(220,240,255,'+(A.band=='xcold'?.22:.12)+')');x.fillStyle=g;x.fillRect(gx,gy,gw,gh)}}

/* پس‌زمینه‌ی شیشه‌ای پشت پنجره (blur) + شبکه‌ی «بدون پس‌زمینه» فقط در پیش‌نمایش (با ui=0 یا grid=0 حذف می‌شود) */
const bdE=document.getElementById('bd');let bdK='';
function wxBd(){const p=gw*.045,k=[gx,gy,gw,gh].map(Math.round).join();if(k===bdK)return;bdK=k;const S=bdE.style;S.left=(gx-p)+'px';S.top=(gy-p)+'px';S.width=(gw+2*p)+'px';S.height=(gh+2*p)+'px';S.borderRadius=(gw*.45+p)+'px'}

/* ---------- روانی: انتقال نرم هوا، کش درخشش پنجره، تنظیم خودکار کیفیت ---------- */
let wbase=0,WXo=null,wxT=0,wxA=1,wxL=performance.now(),LQ=0,pfN=0,pfS=0,pfSt=0,tIn=-1,trT=0,gcC=null,gcK='';
const WS={sv:1,sf:1,ta:0,tb:0,tc:[140,150,170]};
function wxX(f,el,par){if(WXo&&wxA<1){const N=WX;x.save();WX=WXo;x.globalAlpha*=1-wxA;f(el,par);x.restore();WX=N;x.save();x.globalAlpha*=wxA;f(el,par);x.restore()}else f(el,par)}
function wxPerf(dt){if(pfSt>=2||dt>=.1)return;pfS+=dt;if(++pfN>=90){if(pfS/pfN>.024){pfSt++;LQ=1;DM=pfSt==1?Math.max(1,DM-.5):1;rs()}pfN=pfS=0}}
function wxGlow(R,br){const pad=40,k=[gw,gh,cfg.c.map(Math.round).join(),D].join('|');
 if(k!==gcK){gcK=k;gcC=gcC||document.createElement('canvas');gcC.width=Math.ceil((gw+pad*2)*D);gcC.height=Math.ceil((gh+pad*2)*D);const g=gcC.getContext('2d');g.setTransform(D,0,0,D,0,0);
  g.shadowColor=rg(cfg.c,.95);g.shadowBlur=28*D;g.strokeStyle=rg(cfg.c,.4);g.lineWidth=3;g.beginPath();g.moveTo(pad+R,pad);g.arcTo(pad+gw,pad,pad+gw,pad+gh,R);g.arcTo(pad+gw,pad+gh,pad,pad+gh,R);g.arcTo(pad,pad+gh,pad,pad,R);g.arcTo(pad,pad,pad+gw,pad,R);g.closePath();g.stroke()}
 x.save();x.globalAlpha=br;x.drawImage(gcC,gx-pad,gy-pad,gw+pad*2,gh+pad*2);x.restore()}
/* ---------- choreography (seconds) ---------- */
let CH,CHI=0,t0=performance.now()+500,last=t0,wt=0,cycle=0,pulses=[],trail=[],sparks=[],nextBurst=0,spawned=false,par=0,pv=0,lx=0,ly=0,ATMI=0;
function restart(){t0=last=performance.now();wbase+=wt;wt=0;cycle=0;pulses=[];trail=[];sparks=[];nextBurst=0;spawned=false;inL=false;tIn=-1}

const setCH=i=>{CHI=i;CH={en:i%4,po:i%9,re:i%13,ex:i%6}},c0=k=>DAY+(k=='zuhr'?0:k=='maghrib'?3:5);
const k0=CF[qs.get('azan')]?qs.get('azan'):'maghrib';
ATMI=qs.has('atm')?+qs.get('atm'):((DAY*3+5)%13+13)%13;ATM=atm(ATMI);setAzan(k0);setCH(qs.has('ch')?+qs.get('ch'):c0(k0));setVar(k0,qs.has('v')?+qs.get('v'):v0(k0));
const lp=(a,b,v)=>a+(b-a)*v,cl=v=>Math.min(1,Math.max(0,v)),ss=v=>{v=cl(v);return v*v*v*(v*(v*6-15)+10)},DG=Math.PI/180;
const rateAt=T=>1-.95*ss((T-3.1)/1.1)+.95*ss((T-6.6)/1.5); /* world slow-motion: 1 -> .1 while the captain is revealed -> 1 */
const WTt=[0];for(let i=1;i<=1600;i++)WTt[i]=WTt[i-1]+rateAt((i-.5)*.01)*.01;
const WT=T=>{const f=Math.min(1599.99,Math.max(0,T*100)),i=Math.floor(f);return WTt[i]+(WTt[i+1]-WTt[i])*(f-i)};
function frame(now){
  const dt=Math.min(.1,(now-last)/1000);last=now;wxPerf(dt);
  const el=still?4:Math.max(0,(now-t0)/1000),cy=Math.floor(el/CYC),T=el%CYC;
  if(cy!==cycle){cycle=cy;pulses=[];trail=[];sparks=[];nextBurst=0;spawned=false;wbase+=wt;wt=0;inL=false;tIn=-1}
  const rt=rateAt(T);wt=still?6:wt+dt*rt;EVS.p=cl(wt/8.4);EVS.sw=(1-rt)/.95;
  x.clearRect(0,0,W,H);{const aT=sm(.78,.95,Math.min(T/DUR,1))*(1-sm(DUR+.5,CYC-.15,T));arr+=(aT-arr)*(1-Math.exp(-dt*6))}
  const vgn=.36*(1-rt)/.95;if(vgn>.01){const g=x.createRadialGradient(cx,H/2,Math.min(W,H)*.25,cx,H/2,Math.max(W,H)*.75);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(2,4,14,'+vgn+')');x.fillStyle=g;x.fillRect(0,0,W,H)}
  par+=(Math.max(-.5,Math.min(.5,(lx-cx)/W))-par)*(1-Math.exp(-dt*3));pv+=(Math.max(-.5,Math.min(.5,(ly-H/2)/H))-pv)*(1-Math.exp(-dt*3));
  drawWindow(wt+wbase,par+Math.sin(wt*.4)*.03,pv);
  const R=gw*.45,cxw=gx+gw/2,S1=Math.min(W*.5,H*.62)/320,m=CH.en%2?-1:1,far=CH.en>1,sg=CH.ex%2?1:-1,
   fx0=.5+[0,.07,-.07][CH.po%3],fy0=.5+[0,-.05,.06][Math.floor(CH.po/3)],fxE=fx0+m*.16,fyE=fy0+.01,
   KF=[...(far?[[0,.5-m*.8,.1,.55],[1.4,.5-m*.3,.22,.95]]:[[0,.5-m*.85,.3,1.35],[1.2,.5-m*.38,.36,1.35]]),
   [2.5,fx0-m*.08,fy0-.02,1.6],[3.1,fx0,fy0,1.75],[5,fx0+m*.08,fy0+.005,2],[6.6,fxE,fyE,2.25],
   [7.4,fxE+sg*.07,fyE+.06,2.36],[8.2,fxE+sg*.36,fyE+.1,2.2],[9,fxE+sg*.55,fyE+.04,1.95],[9.7,.5+sg*.42,.46,1.25],[10.5,.5+sg*.04,.44,.55],
   [11.3,SX/W,SY/H+.18,.42],[12.4,SX/W,SY/H-.08,.3]];
  const KP=KF.map(k=>[(k[1]*W-W/2)/k[3],(k[2]*H-H/2)/k[3],Fd*(1-1/k[3])]),kt=KF.map(k=>WT(k[0])),t1=kt[kt.length-1],pw=Math.min(t1,WT(T)),dl=.14,
   P0=pathAt(KP,kt,pw),Pa=pathAt(KP,kt,Math.max(kt[0],pw-dl)),Pb=pathAt(KP,kt,Math.min(t1,pw+dl)),
   d1=[P0[0]-Pa[0],P0[1]-Pa[1],P0[2]-Pa[2]],d2=[Pb[0]-P0[0],Pb[1]-P0[1],Pb[2]-P0[2]],dd=[Pb[0]-Pa[0],Pb[1]-Pa[1],Pb[2]-Pa[2]],
   hv=HD(dd,T,dt),psi=Math.atan2(hv[2],hv[0]),phi=Math.atan2(-hv[1],Math.hypot(hv[0],hv[2])),dps=Math.atan2(Math.sin(psi-PP),Math.cos(psi-PP)),
   rate=(still||T<.1||dt<=0)?0:dps/(dt*Math.max(rt,.3)),tgt=Math.max(-.65,Math.min(.65,.55*rate))+Math.sin(wt*1.1)*.02+Math.sin(wt*7.3)*.035*WS.tb;
  PP=psi;bk=still?tgt:bk+(tgt-bk)*(1-Math.exp(-dt*3.5));
  PS.S=S1;PS.X=P0[0];PS.Y=P0[1];PS.Z=P0[2];pose(psi,phi,bk);
  const pf=Fd/Math.max(300,Fd-P0[2]),px=W/2+P0[0]*pf,py=H/2+P0[1]*pf,s=S1*pf,TL=pj(xf([-165,-4,0])),
   gl=1-ss((T-3.3)/1.2),sa=ss((T-5)/.6)*(1-ss((T-6.5)/.6));
  lx=px;ly=py;const al=(far?ss(T/.6):1)*(T<DUR-.5?1:Math.max(0,1-(T-(DUR-.5))/.5)),inN=(T>9.4&&Math.abs(px-cxw)+175*s<gw*.46&&Math.abs(py-gy-gh*.5)<gh*.42)||T>11.2;
  if(!inL&&inN){inL=true;tIn=T}
  /* window clip eases in: the margin shrinks to 0, so nothing is cut off in a single frame */
  const inW=inL,mxS=Math.max(W,H),cm=inW?mxS*(1-ss((T-tIn)/.6)):0;
  const clipW=()=>{x.save();if(inW&&cm<mxS*.999){rr(gx-cm,gy-cm,gw+2*cm,gh+2*cm,R+cm);x.clip()}};
  if(rt>.5&&T<DUR-1.8&&el-trT>=.014){trT=el;trail.push({x:TL[0],y:TL[1],s,t:el})}
  while(trail.length&&el-trail[0].t>.75)trail.shift();
  
  clipW();x.lineCap='round';
  for(let i=1;i<trail.length;i++){const a=trail[i-1],b=trail[i];if(b.t-a.t>.12)continue;const f=1-(el-b.t)/.75;x.strokeStyle=rg(cfg.pulse,.4*f*f*al);x.lineWidth=Math.max(.6,b.s*4*f);x.beginPath();x.moveTo(a.x,a.y);x.lineTo(b.x,b.y);x.stroke()}
  x.restore();
  if(al>0){clipW();drawPlane(al,T,gl,sa);x.restore()}
  const sl=(1-rt)/.95;if(sl>.02)for(let i=0;i<22;i++){const X=W*h(i,71)+Math.sin(wt*.3+i)*20,fy=(((h(i,72)-wt*.02*(.5+h(i,73)))%1)+1)%1,Y=H*fy,r=2+h(i,74)*5;G(X,Y,r*3,cfg.pulse,.32*sl*Math.sin(fy*Math.PI))}
  const fa=sm(10.1,10.8,T)*(1-sm(10.8,11.8,T));
  if(fa>0){const fr=gw*.6,wy2=hy+gh*.12,g=x.createRadialGradient(cxw,wy2,0,cxw,wy2,fr);g.addColorStop(0,rg(cfg.pulse,.8*fa));g.addColorStop(1,rg(cfg.c,0));x.save();rr(gx,gy,gw,gh,R);x.clip();x.fillStyle=g;x.fillRect(gx,gy,gw,gh);x.restore()}
  if(T>=DUR-1.6&&!spawned){spawned=true;for(let i=0;i<14;i++)sparks.push({x:cxw,y:gy+gh*.3,vx:(h(i,1)-.5)*50,vy:-14-h(i,2)*26,t:T,d:1.2+h(i,3)*.9})}
  for(const q of sparks){const age=T-q.t;if(age<0||age>q.d)continue;const f=age/q.d,a=(f<.15?f/.15:1-f)*(.6+.4*Math.sin(age*14));
    G(q.x+q.vx*age,q.y+q.vy*age,9,cfg.c,Math.max(0,a)*.7);x.fillStyle=rg(cfg.pulse,Math.max(0,a));x.beginPath();x.arc(q.x+q.vx*age,q.y+q.vy*age,2.4,0,7);x.fill()}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
