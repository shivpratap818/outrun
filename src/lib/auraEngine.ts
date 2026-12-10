/* eslint-disable */
// @ts-nocheck
/**
 * Story-template canvas engine, ported from the "Run Aura" prototype.
 * Each template is drawn on a 1080x1920 canvas. Call setInputs()/setState() before paint().
 */
export interface AuraEngine {
  TP: Record<string, any[]>;
  S: Record<string, any>;
  PR: string[][];
  QS: string[];
  W: number;
  H: number;
  pT: (s: number) => string;
  paint: (c: HTMLCanvasElement, k: string, sc: number) => void;
  setInputs: (i: Record<string, any>) => void;
  setState: (o: Record<string, any>) => void;
}

export function createEngine(): AuraEngine {
var W=1080,H=1920,G,I={};
var F={h:'Anton,Impact,sans-serif',s:'"Instrument Serif",Georgia,serif',m:'"Space Mono",ui-monospace,monospace',c:'Caveat,cursive',i:'Inter,system-ui,sans-serif',si:'italic|"Instrument Serif",Georgia,serif',th:'200|Inter,system-ui,sans-serif',ib:'600|Inter,system-ui,sans-serif',led:'700|Orbitron,monospace'};
var S={tpl:'day',bg:'night',acc:'#ff5a1f',img:null,route:[],splits:null,flt:'',bri:100,shade:25,blur:0,col:null,ff:''};

/* ---------- helpers ---------- */
function parseTime(s){var p=String(s).trim().split(':').map(Number);if(!p.length||p.some(isNaN))return 0;var t=0;p.forEach(function(x){t=t*60+x});return t}
function pT(s){s=Math.round(s);var h=Math.floor(s/3600),m=Math.floor(s%3600/60);return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s%60).padStart(2,'0')}
function hm(s){s=Math.round(s);var h=Math.floor(s/3600),m=Math.floor(s%3600/60);return (h?h+'H ':'')+m+'M '+s%60+'S'}
function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function hav(a,b){var R=6371000,r=Math.PI/180,l=(b[0]-a[0])*r,n=(b[1]-a[1])*r,x=Math.sin(l/2)*Math.sin(l/2)+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(n/2)*Math.sin(n/2);return 2*R*Math.asin(Math.sqrt(x))}
function rnd(s){return function(){s=(s*1664525+1013904223)%4294967296;return s/4294967296}}

/* ---------- drawing helpers ---------- */
var MW=0;
function fs(z,f){var p=(S.ff?F[S.ff]:f).split('|');return (p[1]?p[0]+' ':'')+z+'px '+(p[1]||p[0])}
function t(s,x,y,z,f,c,a){
  a=a=='c'?'center':a=='r'?'right':'left';s=String(s);G.font=fs(z,f);
  var w=G.measureText(s).width,m=MW||(a=='center'?960:a=='right'?x-60:W-60-x);
  if(w>m){z*=m/w;G.font=fs(z,f)}
  G.fillStyle=c||S.col||'#fff';G.textAlign=a;G.fillText(s,x,y);
}
function rr(x,y,w,h,r){G.moveTo(x+r,y);G.arcTo(x+w,y,x+w,y+h,r);G.arcTo(x+w,y+h,x,y+h,r);G.arcTo(x,y+h,x,y,r);G.arcTo(x,y,x+w,y,r);G.closePath()}
function pts(){
  var r=S.route;
  if(r&&r.length>2){var k=Math.cos(r[0][0]*Math.PI/180);return r.map(function(p){return[p[1]*k,-p[0]]})}
  var a=[];for(var i=0;i<=90;i++){var q=i/90*6.283;a.push([Math.sin(q)*(1+.35*Math.sin(3*q)),Math.cos(q)*(.8+.3*Math.cos(2*q))])}return a;
}
function rt(cx,cy,w,h,lw,col){
  var p=pts(),x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  p.forEach(function(a){x0=Math.min(x0,a[0]);x1=Math.max(x1,a[0]);y0=Math.min(y0,a[1]);y1=Math.max(y1,a[1])});
  var k=Math.min(w/((x1-x0)||1e-9),h/((y1-y0)||1e-9)),mx=(x0+x1)/2,my=(y0+y1)/2;
  G.lineJoin='round';G.lineCap='round';G.strokeStyle=col||'#fff';G.lineWidth=lw;G.beginPath();
  p.forEach(function(a,i){var X=cx+(a[0]-mx)*k,Y=cy+(a[1]-my)*k;i?G.lineTo(X,Y):G.moveTo(X,Y)});G.stroke();
  S._e=[[cx+(p[0][0]-mx)*k,cy+(p[0][1]-my)*k],[cx+(p[p.length-1][0]-mx)*k,cy+(p[p.length-1][1]-my)*k]];
}
function bars(v,x,y,w,rh,ft,hl){
  var s=v.sp.slice(0,12),mn=Math.min.apply(null,s);
  s.forEach(function(q,i){var Y=y+i*rh,f=q==mn&&hl;t(String(i+1),x,Y,ft,F.m);t(pT(q),x+60,Y,ft,F.m,f?hl:0);G.fillStyle=f?hl:'#fff';G.fillRect(x+190,Y-ft*.75,w*mn/q,ft*.7)});
}
function tally(x,y,n){
  G.strokeStyle='#fff';G.lineWidth=10;G.lineCap='round';
  while(n>0){var k=Math.min(5,n);for(var j=0;j<Math.min(k,4);j++){G.beginPath();G.moveTo(x+j*28,y);G.lineTo(x+j*28+4,y+90);G.stroke()}
  if(k==5){G.beginPath();G.moveTo(x-14,y+70);G.lineTo(x+100,y+16);G.stroke()}x+=150;n-=k}
}
function bub(s,x,y,z){
  G.font=z+'px '+F.i;var w=Math.min(G.measureText(s).width+80,940),h=z*2;
  G.fillStyle='#0a84ff';G.beginPath();rr(x-w,y,w,h,h/2);G.fill();t(s,x-w+40,y+z*1.3,z,F.i,'#fff');
}

/* ---------- values ---------- */
function fake(d,sc){var n=Math.max(1,Math.floor(d)||1),a=sc/(d||1),r=rnd(7),o=[];for(var i=0;i<n;i++)o.push(a*(.94+r()*.12));return o}
function V(){
  var u=I.unit,d=parseFloat(I.dist)||0,sc=parseTime(I.time),dt=new Date((I.date||today())+'T12:00:00');
  var el=I.elev,hr=I.hr,cal=I.cal,ef=u=='mi'?'FT':'M',tm=hm(sc);
  return{u:u,U:u.toUpperCase(),d:d,sc:sc,pace:d?pT(sc/d):'--:--',tm:tm,
    day:dt.toLocaleDateString('en',{weekday:'long'}).toUpperCase(),title:I.title||'Run',el:el,hr:hr,cal:cal,ef:ef,
    sp:S.splits&&S.splits.length?S.splits:fake(d,sc),kit:I.kit.split('\n').filter(Boolean).slice(0,6),
    small:[tm,el&&el+' '+ef,hr&&hr+' BPM'].filter(Boolean).join('   ')};
}

/* ---------- templates ---------- */
var TP={
day:['Day Bold',function(v){t(v.day,540,830,250,F.h,0,'c');t(v.d.toFixed(2)+' '+v.U,540,1070,250,F.h,0,'c');t(v.pace+' /'+v.U,540,1310,250,F.h,0,'c');t(v.small,540,1390,36,F.m,0,'c')}],
pair:['Big Pair',function(v){t(v.d.toFixed(2)+' '+v.U,540,930,230,F.h,0,'c');t(v.pace+' /'+v.U,540,1160,230,F.h,0,'c');t(v.small,540,1240,34,F.m,0,'c')}],
route:['Route',function(v){rt(540,820,660,700,12);t(v.d.toFixed(2)+' '+v.U,540,1340,150,F.h,0,'c');t(v.small,540,1410,32,F.m,0,'c')}],
rsplit:['Route + Splits',function(v){rt(290,860,380,500,8);t(v.d.toFixed(2)+' '+v.U,290,1250,100,F.h,0,'c');bars(v,520,640,300,70,36)}],
pbars:['Pace Bars',function(v){t(v.d.toFixed(2)+' '+v.U,90,470,150,F.h);t('SPLIT   PACE /'+v.U,90,580,30,F.m,'#ffffffb0');bars(v,90,670,700,90,46)}],
mlines:['Mile Lines',function(v){var s=v.sp.slice(0,12),mn=Math.min.apply(null,s);t(v.d.toFixed(2)+' '+v.u,90,520,60,F.m);s.forEach(function(x,i){var y=640+i*90;t(v.u+' '+(i+1),90,y,36,F.m);G.strokeStyle=x==mn?S.acc:'#fff';G.lineWidth=7;G.lineCap='round';G.beginPath();G.moveTo(270,y-14);G.lineTo(270+520*mn/x,y-14);G.stroke();t(pT(x),990,y,36,F.m,0,'r')})}],
over:['Stat Overview',function(v){G.shadowBlur=0;G.fillStyle='#101014';G.beginPath();rr(60,260,960,1400,48);G.fill();
  [['distance',v.d.toFixed(2)+' '+v.u],['pace',v.pace+'/'+v.u],['time',pT(v.sc)],['elevation',v.el?v.el+' '+v.ef.toLowerCase():'-'],['calories',v.cal?v.cal+' cal':'-'],['avg hr',v.hr?v.hr+' bpm':'-']].forEach(function(a,i){var x=110+i%3*300,y=400+Math.floor(i/3)*150;t(a[0],x,y,26,F.m,'#8a8a96');t(a[1],x,y+66,50,F.i)});
  t('splits',110,790,46,F.i);bars({sp:v.sp.slice(0,8)},110,900,500,80,34,S.acc)}],
hand:['Handwritten',function(v){var n=Math.min(30,Math.round(v.d)),g=Math.ceil(n/5);tally(540-g*75+40,780,n);t(v.day.toLowerCase()+' \u00b7 '+v.d.toFixed(1)+' '+(v.u=='mi'?'miles':'km'),540,1010,100,F.c,0,'c')}],
nrow:['Name Row',function(v){t(v.title.toUpperCase(),80,960,110,F.h);t(v.d.toFixed(1)+' '+v.U,1000,960,110,F.h,0,'r');t(v.small,80,1030,32,F.m)}],
elev:['Elevation',function(v){t('DISTANCE',90,760,28,F.m,'#ffffffb0');t('ELEVATION',560,760,28,F.m,'#ffffffb0');t(v.d.toFixed(2)+' '+v.U,90,860,96,F.h);t(v.el?v.el+' '+v.ef:'-',560,860,96,F.h);
  var r=rnd(3),n=60,Y=[],i;for(i=0;i<=n;i++)Y.push(Math.sin(i/n*6.283)*.5+Math.sin(i/n*19)*.15+(r()-.5)*.1);
  G.beginPath();G.moveTo(90,1300);Y.forEach(function(y,j){G.lineTo(90+j*900/n,1160-y*130)});G.lineTo(990,1300);G.closePath();var eg=G.createLinearGradient(0,1030,0,1300);eg.addColorStop(0,'rgba(255,255,255,.55)');eg.addColorStop(1,'rgba(255,255,255,0)');G.fillStyle=eg;G.fill();
  G.strokeStyle='#fff';G.lineWidth=5;G.beginPath();Y.forEach(function(y,j){var x=90+j*900/n;j?G.lineTo(x,1160-y*130):G.moveTo(x,1160-y*130)});G.stroke()}],
bub1:['Bubble Title',function(v){bub(v.title.toLowerCase(),1020,880,56);t('Ran '+v.d.toFixed(2)+' '+v.u,1020,1060,30,F.i,'#ffffffb0','r')}],
bub2:['Bubble Stats',function(v){bub(v.d.toFixed(1)+' '+v.u+', '+v.pace+'/'+v.u,1020,880,56);t('Ran '+v.stt,1020,1060,30,F.i,'#ffffffb0','r')}],
serif:['Serif Title',function(v){rt(180,900,120,120,6);t(v.title,300,925,120,F.s);t(v.d.toFixed(1)+' '+v.u+', '+v.pace+'/'+v.u+', '+pT(v.sc),300,1000,34,F.m)}],
stack:['Stack',function(v){[v.d.toFixed(2)+' '+(v.u=='mi'?'MILES':'KM'),v.pace+' /'+v.U,v.tm,v.el&&v.el+' '+(v.ef=='FT'?'FEET':'METRES'),v.hr&&v.hr+' BPM',v.cal&&v.cal+' CAL'].filter(Boolean).forEach(function(s,i){t(s,80,720+i*165,160,F.h)})}],
red:['Red Day',function(v){t(v.day,540,960,320,F.h,S.acc,'c');t('RUN   '+v.d.toFixed(1)+' '+v.U+'   '+v.tm,540,1040,34,F.m,S.acc,'c')}],
drow:['Data Row',function(v){var L=['DIST '+v.d.toFixed(2)+' '+v.u,'PACE '+v.pace+'/'+v.u,'TIME '+v.tm],R=[v.el&&v.el+' '+v.ef+' GAIN',v.hr&&v.hr+' AVG HR',v.cal&&v.cal+' CALS'];
  L.forEach(function(s,i){t(s,90,1440+i*46,30,F.m);if(R[i])t(R[i],990,1440+i*46,30,F.m,0,'r')});rt(540,1480,120,120,5)}],
kit:['Kit',function(v){G.shadowBlur=0;G.fillStyle='#fff';G.beginPath();rr(110,480,860,940,44);G.fill();t('MY KIT',170,590,44,F.m,'#111');
  (v.kit.length?v.kit:['Add gear in the Kit box']).forEach(function(s,i){var y=720+i*120;G.fillStyle=S.acc;G.beginPath();G.arc(200,y-14,34,0,7);G.fill();t(s[0].toUpperCase(),200,y,38,F.i,'#fff','c');t(s,260,y,44,F.i,'#111')});
  t('AURA RUN KIT',540,1370,26,F.m,'#888','c')}],
ring:['Ring',function(v){var fr=Math.min(v.d/(v.u=='mi'?6.2:10),1);G.lineCap='round';G.lineWidth=40;G.strokeStyle='rgba(255,255,255,.18)';G.beginPath();G.arc(540,860,340,0,7);G.stroke();
  G.strokeStyle=S.acc;G.beginPath();G.arc(540,860,340,-1.5708,-1.5708+6.283*Math.max(fr,.02));G.stroke();t(v.d.toFixed(2),540,930,200,F.h,0,'c');t(v.U,540,1000,52,F.h,S.acc,'c');t(v.pace+' /'+v.U+'   '+pT(v.sc),540,1250,40,F.m,0,'c')}],
outline:['Outline',function(v){G.font='420px '+F.h;G.textAlign='center';G.lineWidth=7;G.strokeStyle=S.acc;G.lineJoin='round';G.strokeText(v.d.toFixed(2),540,960);t(v.U,540,1060,64,F.h,0,'c');t(v.pace+' /'+v.U+'   '+pT(v.sc),540,1200,50,F.m,0,'c')}]
};

/* ---------- more templates ---------- */
function X(v){
  var dt=new Date((I.date||today())+'T12:00:00'),st=I.st||'16:03',h=+st.split(':')[0],lc=(I.loc||'').split(','),dd=dt.getDate(),p=function(n){return String(n).padStart(2,'0')},mo=dt.toLocaleDateString('en',{month:'short'}),Y=dt.getFullYear(),M=p(dt.getMonth()+1);
  v.st24=st;v.stt=((h%12)||12)+':'+st.split(':')[1]+' '+(h<12?'AM':'PM');v.city=lc[0].trim();v.reg=(lc[1]||'').trim();
  v.dord=mo+' '+dd+(dd%10==1&&dd!=11?'st':dd%10==2&&dd!=12?'nd':dd%10==3&&dd!=13?'rd':'th');v.sd=mo+' '+dd;
  v.wd=dt.toLocaleDateString('en',{weekday:'long'});v.w3=v.day.slice(0,3);
  v.mdy=M+'.'+p(dd)+'.'+Y;v.mdy2=M+'.'+p(dd)+'.'+String(Y).slice(2);v.dmy2=p(dd)+'.'+M+'.'+String(Y).slice(2);
  v.mi=Math.max(1,Math.round(v.sc/60));v.U2=v.u=='mi'?'MILE':'KM';v.pk=v.pace.replace(':',"'")+'\u0022';v.pad=pT(v.sc).padStart(5,'0');v.el0=(v.el||0)+' '+v.ef;
  v.D=['Distance',v.d.toFixed(1)+' '+v.u];v.P=['Pace',v.pace+'/'+v.u];v.Ti=['Time',pT(v.sc)];v.E=['Elevation',(v.el||0)+' '+v.ef.toLowerCase()];v.H=['Heart Rate',(v.hr||0)+' bpm'];v.C=['Calories',(v.cal||0)+' cal'];
  v.quote=I.quote;v.qa=I.qa;v.notes=I.notes;v.dw=v.d.toFixed(2)+' '+v.U;
  return v}
function A(k,n,f,c){TP[k]=[n,f,c||'a']}
function wrapL(s,mw,z,f){G.font=fs(z,f);var o=[],l='';String(s).split(' ').forEach(function(w){var q=l?l+' '+w:w;if(G.measureText(q).width>mw&&l){o.push(l);l=w}else l=q});if(l)o.push(l);return o}
function wr(s,x,y,z,f,lh,mw,c,a){var m=MW;MW=mw;wrapL(s,mw,z,f).forEach(function(l,i){t(l,x,y+i*lh,z,f,c,a)});MW=m}
function cs(L,y0,gap,z,f,c){L.forEach(function(s,i){t(s,540,y0+i*gap,z,f,c,'c')})}
function sg(items,cols,lz,vz,y0,rh){var cw=W/cols;MW=cw-30;items.forEach(function(it,i){var cx=cw*(i%cols)+cw/2,y=y0+Math.floor(i/cols)*rh;t(it[0],cx,y,lz,F.s,0,'c');t(it[1],cx,y+vz*.95,vz,F.si,0,'c')});MW=0}
function pnl(x,y,w,h,r,c){G.shadowBlur=0;G.fillStyle=c;G.beginPath();rr(x,y,w,h,r);G.fill()}
function ph(x,y,w,h){G.save();G.beginPath();rr(x,y,w,h,6);G.clip();if(S.img){var k=Math.max(w/S.img.width,h/S.img.height);G.drawImage(S.img,x+(w-S.img.width*k)/2,y+(h-S.img.height*k)/2,S.img.width*k,S.img.height*k)}else{var g=G.createLinearGradient(x,y,x,y+h);g.addColorStop(0,'#4aa3ff');g.addColorStop(1,'#1c4fa0');G.fillStyle=g;G.fillRect(x,y,w,h)}G.restore()}
var QS=['Run the mile you are in.','Slow is still moving.','Every kilometre is a vote for who you are becoming.','Show up. Lace up. Repeat.','The track does not care how you feel. Go anyway.'],QI=0;
var PR=[['Midnight Bold','day','night','#ff5a1f'],['Sunset Serif','ser4','sunset','#ffd400'],['Neon LED','led','mono','#ff6a2b'],['Clean Sticker','pair','clear','#ffffff'],['Forest Route','route','forest','#35e08a'],['Retro GPS','gps','night','#35e08a'],['Ocean Bubble','bub2','ocean','#38bdf8'],['Wasted','wasted','mono','#ff2d2d']];

A('stime','Start Time',function(v){t('Start Time',540,880,44,F.ib,0,'c');t(v.st24,540,1080,240,F.th,0,'c')});
A('sdate','Date + Distance',function(v){t(v.w3+' '+v.sd,540,880,44,F.ib,0,'c');t(v.d.toFixed(1)+' '+v.u,540,1080,240,F.th,0,'c')});
A('tbl','Stat Table',function(v){pnl(100,820,880,200,14,'rgba(255,255,255,.14)');[['Dist',v.d.toFixed(2)+' '+v.u],['Pace',v.pace+'/'+v.u],['Time',pT(v.sc)]].forEach(function(a,i){MW=260;t(a[0],140+i*290,875,26,F.m,'#ffffffa0');t(a[1],140+i*290,945,40,F.m);MW=0})});
A('dyn','Live Pill',function(v){pnl(150,860,780,250,125,'#000');t(v.stt.replace(' ',''),230,1010,120,F.ib,'#fff');pnl(720,920,160,90,45,'#34c759');G.fillStyle='#fff';G.beginPath();G.arc(838,965,34,0,7);G.fill();t(v.title+', '+v.d.toFixed(1)+' '+v.u,230,1070,30,F.i,'#ffffffa0')});
A('dsrf','Date Serif',function(v){t('Date',540,900,56,F.s,0,'c');t(v.dord,540,1030,150,F.si,0,'c')});
A('tsrf','Time Serif',function(v){t('Start Time',540,900,56,F.s,0,'c');t(v.stt.toLowerCase(),540,1030,150,F.si,0,'c')});
A('locs','Location',function(v){t(v.reg||'Region',540,900,56,F.s,0,'c');t(v.city||'City',540,1040,160,F.si,0,'c')});
A('tri','Three Column',function(v){[[v.mi,'MIN'],[v.d.toFixed(1),v.U2],[v.pace,'/'+v.U2]].forEach(function(c,i){MW=330;t(c[0],180+i*360,940,120,F.h,0,'c');t(c[1],180+i*360,1040,100,F.h,0,'c')});MW=0});
A('quote','Quote',function(v){var L=wrapL('\u201c'+v.quote+'\u201d',860,84,F.s);L.forEach(function(s,i){t(s,540,820+i*110,84,F.s,0,'c')});t(v.qa,540,870+L.length*110,44,F.s,'#ffffffb0','c')});
A('corn','Corners',function(v){t('RUN',90,230,30,F.m);t(v.d.toFixed(1)+' '+v.U2+'S',990,230,30,F.m,0,'r');t('PM '+v.st24,90,1700,28,F.m);t(v.sd.toUpperCase()+' '+v.mdy.slice(6),90,1740,28,F.m);t(v.pace+' / '+v.U,990,1700,28,F.m,0,'r');t(v.mi+' MIN',990,1740,28,F.m,0,'r')});
A('bar','Barcode',function(v){t(v.mdy2,110,820,30,F.m);t(v.d.toFixed(1)+' '+v.U2+'S',970,820,30,F.m,0,'r');var r=rnd(9),x=110;G.fillStyle=S.col||'#fff';while(x<966){var w=3+Math.floor(r()*9);G.fillRect(x,850,w,230);x+=w+3+Math.floor(r()*7)}t(v.mi+' MIN',110,1140,30,F.m);t(v.pace+' MIN/'+v.U,970,1140,30,F.m,0,'r');t('SHARED BY AURA RUN',110,1200,22,F.m,'#ffffff90')});
A('gps','GPS Log',function(v){var p=S.route[0]||[12.97,77.59];[['LATI:',p[0].toFixed(4)],['LONG:',p[1].toFixed(4)],['ACTV:','RUN'],['DATE:',v.dmy2],['TIME:',v.st24+':00'],['DIST:',v.d.toFixed(1)+' '+v.u],['PACE:',v.pace+'/'+v.u],['TIME:',hm(v.sc).toLowerCase()],['ELEV:',v.el0]].forEach(function(r,i){t(r[0],250,820+i*56,40,F.m);t(r[1],830,820+i*56,40,F.m,0,'r')})});
A('led','LED',function(v){G.shadowColor='#ff6a2b';G.shadowBlur=24;[v.d.toFixed(2),pT(v.sc),v.pk].forEach(function(s,i){MW=330;t(s,180+i*360,960,90,F.led,'#ff6a2b','c')});MW=0});
A('wasted','Wasted',function(v){G.lineJoin='round';G.font=fs(260,F.h);G.textAlign='center';G.lineWidth=14;G.strokeStyle='#000';G.strokeText('wasted',540,980);G.fillStyle='#d11a1a';G.fillText('wasted',540,980);var s=v.d.toFixed(2)+' '+(v.u=='mi'?'miles':'km')+', '+v.pace+'/'+v.u;G.font=fs(70,F.h);G.lineWidth=10;G.strokeText(s,540,1080);G.fillStyle='#fff';G.fillText(s,540,1080)});
A('lst','List',function(v){cs([v.d.toFixed(1)+' '+v.u,v.pace+'/'+v.u,pT(v.sc).replace(':','m ')+'s',v.el0.toLowerCase(),(v.cal||0)+' cal'],760,150,120,F.h)});
A('today','Today',function(v){t('today',540,900,150,F.h,0,'c');t(v.d.toFixed(1)+' '+v.u+' run',540,1060,110,F.h,0,'c')});
A('card1','Run Card',function(v){pnl(110,720,860,440,44,'rgba(28,28,34,.92)');t(v.title,170,820,60,F.ib,'#fff');t('Add a description here\u2026',170,880,30,F.i,'#8a8a96');[['DIST',v.d.toFixed(1)+' '+v.u],['PACE',v.pace+'/'+v.u],['TIME',pT(v.sc)],['ELEV',v.el0.toLowerCase()],['HR',(v.hr||0)+''],['CAL',(v.cal||0)+'']].forEach(function(a,i){var x=170+i%3*270,y=980+Math.floor(i/3)*100;t(a[0],x,y,22,F.m,'#8a8a96');t(a[1],x,y+40,40,F.ib,'#fff')})});
A('rcard','Running Card',function(v){pnl(150,840,780,260,60,'rgba(50,50,58,.88)');t('Running',210,930,48,F.ib,'#fff');t('\ud83c\udfc3',230,1030,70,F.i);t(v.d.toFixed(2)+' '+(v.u=='mi'?'miles':'km'),320,1030,64,F.ib,'#fff');t(pT(v.sc)+' \u00b7 '+v.pace+'/'+v.u,320,1080,30,F.i,'#cfcfd6')});
A('wd2','Date Row',function(v){t(v.day,90,900,60,F.h);t(v.sd.toUpperCase(),90,960,60,F.h);t(v.stt,90,1020,60,F.h);t(v.d.toFixed(1)+' '+v.U,990,900,60,F.h,0,'r');t(v.pace+'/'+v.U,990,960,60,F.h,0,'r');t(hm(v.sc),990,1020,60,F.h,0,'r')});
A('tight','Tight',function(v){t(v.d.toFixed(2)+' '+v.u,540,980,300,F.h,0,'c');t(v.pace+'/'+v.u,540,1080,48,F.m,0,'c')});
A('thin','Thin Row',function(v){t(v.title.toUpperCase(),90,960,64,F.th);t(v.d.toFixed(1)+' '+v.U,990,960,64,F.th,0,'r')});
A('post','Post Text',function(v){t('\u2039 Aura Run',110,820,34,F.ib,'#ffffffa0');wr(v.d.toFixed(1)+' '+(v.u=='mi'?'mile':'km')+' run at '+v.pace+'/'+v.u+' pace'+(v.city?' in '+v.city+(v.reg?', '+v.reg:''):''),110,900,52,F.ib,66,860,0,'l')});
A('vf','Viewfinder',function(v){G.strokeStyle='#ffd400';G.lineWidth=6;G.beginPath();rr(280,640,440,640,40);G.stroke();G.fillStyle='#ffd400';G.fillRect(280,600,200,40);t(v.d.toFixed(2)+'MI, '+v.pace+'/'+v.U,290,630,22,F.m,'#000');G.beginPath();G.arc(830,960,16,0,7);G.fill();G.lineWidth=4;for(var i=0;i<8;i++){var a=i*.785;G.beginPath();G.moveTo(830+Math.cos(a)*30,960+Math.sin(a)*30);G.lineTo(830+Math.cos(a)*44,960+Math.sin(a)*44);G.stroke()}});
A('vert','Vertical',function(v){['Run',v.d.toFixed(2)+' MI','Pace: '+v.pace,'Time: '+pT(v.sc),'Elev: '+v.el0].forEach(function(s,i){t(s,90,300+i*40,26,F.m)});G.save();G.translate(1000,500);G.rotate(Math.PI/2);t(v.title+' \u00b7 '+v.sd,0,0,26,F.m);G.restore();t(v.city,90,1760,26,F.m)});
A('pill','Place Pill',function(v){pnl(250,900,580,110,55,'#fff');t('\ud83d\udccd '+(v.city||'Here')+', '+v.d.toFixed(1)+' '+v.u,540,975,44,F.ib,'#111','c')});
A('sline','Serif Line',function(v){t(v.d.toFixed(1)+' '+v.u+', '+v.pace+'/'+v.u,540,980,110,F.s,0,'c')});
A('map','Map Card',function(v){var x=110,y=420,w=860,h=1000;G.save();G.shadowBlur=0;G.beginPath();rr(x,y,w,h,44);G.clip();G.fillStyle='#e9e6df';G.fillRect(x,y,w,h);G.save();G.translate(x+w/2,y+h/2);G.rotate(-.25);G.strokeStyle='#fff';G.lineWidth=7;for(var a=-1200;a<1200;a+=80){G.beginPath();G.moveTo(a,-1200);G.lineTo(a,1200);G.stroke();G.beginPath();G.moveTo(-1200,a);G.lineTo(1200,a);G.stroke()}G.strokeStyle='#fbe39a';G.lineWidth=16;for(var b=-1200;b<1200;b+=320){G.beginPath();G.moveTo(b,-1200);G.lineTo(b,1200);G.stroke()}G.restore();G.fillStyle='#cfe4c4';G.beginPath();G.ellipse(x+190,y+220,150,100,.4,0,7);G.fill();G.strokeStyle='#b4d6ee';G.lineWidth=60;G.lineCap='round';G.beginPath();G.moveTo(x-40,y+760);G.bezierCurveTo(x+300,y+560,x+520,y+900,x+w+40,y+640);G.stroke();rt(x+w/2,y+h/2-40,460,540,13,'#111');var e=S._e;if(e){[['#2ecc71',e[0]],['#ff3b30',e[1]]].forEach(function(q){G.fillStyle=q[0];G.strokeStyle='#fff';G.lineWidth=6;G.beginPath();G.arc(q[1][0],q[1][1],20,0,7);G.fill();G.stroke()})}G.fillStyle='#000';G.fillRect(x,y+h-200,w,200);t(v.d.toFixed(2)+' '+v.u,540,y+h-70,100,F.ib,'#fff','c');[[v.pace+'/'+v.u,x+40],[pT(v.sc),x+280]].forEach(function(q){pnl(q[1],y+40,210,64,32,'#fff');t(q[0],q[1]+105,y+84,30,F.ib,'#111','c')});G.restore()});
A('timer','Timer',function(v){pnl(130,740,820,420,44,'#fff');t('Timer',190,830,48,F.ib,'#111');var h=Math.floor(v.sc/3600),m=Math.floor(v.sc%3600/60),s=Math.round(v.sc%60);[[h,'hours'],[m,'minutes'],[s,'seconds']].forEach(function(a,i){var x=190+i*260,d=String(a[0]).padStart(2,'0');for(var j=0;j<2;j++){pnl(x+j*100,900,88,120,14,'#1f4bd8');t(d[j],x+j*100+44,985,80,F.ib,'#fff','c')}t(a[1],x+94,1070,22,F.m,'#888','c')})});
A('stt','Script Title',function(v){t(v.title,540,980,170,F.si,0,'c')});
A('pol','Polaroid',function(v){pnl(190,480,700,880,6,'#fff');ph(230,520,620,620);t(v.sd.toUpperCase(),230,1215,34,F.m,'#111');t(v.stt,230,1260,34,F.m,'#111');t(v.d.toFixed(1)+' '+v.U2+'S',850,1215,34,F.m,'#111','r');t(v.pace+' /'+v.U2,850,1260,34,F.m,'#111','r')});
A('pf','Photo Frame',function(v){G.shadowBlur=0;ph(190,590,700,700)});
A('note','Notes Card',function(v){pnl(130,700,820,420,36,'#f6f5ef');t('\u2039 workout notes',170,770,30,F.i,'#f09a00');t(v.d.toFixed(1)+' '+v.u+' \ud83c\udfc3',910,770,30,F.i,'#f09a00','r');t(v.title,170,870,76,F.ib,'#111');wr(v.notes||'add notes here',170,940,34,F.i,46,740,'#999','l')});
A('cert','Certified',function(v){t(v.mdy+' // '+pT(v.sc),540,830,32,F.m,0,'c');t(v.d.toFixed(1)+(v.u=='mi'?'MILES':'KM'),540,1010,190,F.h,0,'c');t('\u2713 RUN CERTIFIED',540,1075,34,F.m,0,'c');t(v.pace+' /'+v.U+' // '+v.el0,540,1130,30,F.m,0,'c')});
A('addr','Address',function(v){[v.dord.toUpperCase()+', '+v.mdy.slice(6),v.stt,(v.city+(v.reg?', '+v.reg:'')).toUpperCase(),v.d.toFixed(1)+' '+v.U,v.pace+'/'+v.U,hm(v.sc),v.el0,(v.cal||0)+' CAL'].forEach(function(s,i){t(s,100,640+i*92,84,F.h)})});
A('btime','Big Time',function(v){t(pT(v.sc),540,1000,380,F.h,0,'c');t(v.d.toFixed(1)+' '+v.U+'  '+v.pk+'  '+v.el0,540,1090,50,F.h,0,'c')});
A('wred','Day Red',function(v){t(v.w3,540,880,260,F.h,'#e3262a','c');t(v.dw+'   '+v.pace+'/'+v.U,540,990,64,F.h,0,'c');t(hm(v.sc)+'   '+v.el0,540,1070,64,F.h,0,'c')});
A('edit','Editorial',function(v){[v.d.toFixed(1)+' '+(v.u=='mi'?'miles':'km'),v.pace+'/'+v.u,pT(v.sc).replace(':','m ')+'s',(v.el||0)+' ft',(v.cal||0)+' cals',(v.hr||'--')+' bpm'].forEach(function(s,i){t(s,540,720+i*130,100,F.s,0,'c')});t((v.city+' '+v.reg).toUpperCase(),880,900,20,F.m);t(v.stt,170,1040,20,F.m,0,'r');t(v.title.toUpperCase(),880,1220,20,F.m)});
A('retro','Retro Window',function(v){pnl(190,760,700,560,18,'#ececec');G.fillStyle='#d4d4d4';G.fillRect(190,760,700,60);t('aura.run',540,802,28,F.m,'#333','c');[v.mdy,'Running',v.d.toFixed(2)+' '+(v.u=='mi'?'miles':'km'),v.pace+'/'+v.u,pT(v.sc),v.city].forEach(function(s,i){t(s,230,890+i*60,34,F.m,'#222')})});
A('ser1','Serif 1',function(v){sg([v.D],1,50,120,940,200)});
A('ser2','Serif 2',function(v){sg([v.D,v.P],2,44,88,940,200)});
A('ser3','Serif + Route',function(v){[v.D,v.P].forEach(function(it,i){MW=260;t(it[0],200+i*290,900,40,F.s,0,'c');t(it[1],200+i*290,980,60,F.si,0,'c')});MW=0;rt(900,950,160,250,5)});
A('ser4','Serif 3',function(v){sg([v.D,v.P,v.Ti],3,40,70,940,200)});
A('ser5','Serif 4',function(v){sg([v.D,v.P,v.Ti,v.E],2,44,86,820,240)});
A('ser6','Serif 6',function(v){sg([v.D,v.P,v.Ti,v.E,v.H,v.C],3,34,64,820,230)});
A('ser7','Serif Stack',function(v){sg([v.D,v.P,v.Ti],1,44,100,760,230)});
A('ser8','Serif Today',function(v){t('Today at '+v.stt,540,860,36,F.s,0,'c');t(v.title,540,980,110,F.s,0,'c');sg([v.D,v.P,v.Ti],3,28,48,1060,100)});
A('ser9','Serif Day',function(v){t(v.wd+':',540,900,120,F.s,0,'c');t(v.title+', '+v.stt.toLowerCase(),540,990,56,F.s,0,'c');sg([v.D,v.P,v.Ti],3,28,48,1080,100)});
A('bub3','Bubble Done',function(v){bub('Ran '+v.d.toFixed(1)+' '+v.u+', '+v.pace+'/'+v.u,1020,880,52);t('Completed',1020,1050,30,F.i,'#ffffffb0','r')});
A('hmini','Heavy Mini',function(v){t(v.dw,540,980,230,F.h,0,'c');[v.pk,hm(v.sc),v.el0].forEach(function(s,i){t(s,230+i*310,1050,48,F.h,0,'c')})});
A('rmini','Route Mini',function(v){rt(540,780,300,520,8);t(v.dw,540,1150,200,F.h,0,'c');[v.pk,hm(v.sc),v.el0].forEach(function(s,i){t(s,230+i*310,1220,40,F.h,0,'c')})});
A('dhead','Date + Route',function(v){t(v.sd.toUpperCase()+', '+v.mdy.slice(6),90,880,70,F.h);rt(170,1010,100,100,5);t(v.title.toUpperCase(),310,975,34,F.m);t(v.dw,310,1065,120,F.h)});
A('rblue','Blue Route',function(v){rt(540,780,420,620,12,'#2a6bff');t(v.dw,540,1210,190,F.h,0,'c');t(v.pk+'    '+pT(v.sc),540,1290,60,F.h,0,'c')});
A('rline','Route Line',function(v){rt(540,900,500,900,5)});
A('rtiny','Route Tiny',function(v){t(v.title,540,330,24,F.m,0,'c');rt(540,880,260,820,4);[['DIST',v.d.toFixed(1)],['PACE',v.pace],['TIME',pT(v.sc)],['ELEV',v.el0]].forEach(function(a,i){t(a[0],190+i*233,1440,18,F.m,'#ffffff90','c');t(a[1],190+i*233,1470,26,F.m,0,'c')})});
A('rred','Day Route',function(v){t(v.day,540,820,64,F.h,0,'c');rt(540,1000,300,260,8,'#e3262a');t(v.dw,540,1330,160,F.h,0,'c')});
A('tall','Tall',function(v){G.save();G.translate(540,1000);G.scale(1,1.8);t(v.d.toFixed(1)+' '+v.U,0,0,200,F.h,0,'c');G.restore();t(v.pk,300,1070,40,F.h,0,'c');t(hm(v.sc),760,1070,40,F.h,0,'c')});
A('wtall','Day Tall',function(v){t(v.day,540,720,70,F.h,0,'c');G.save();G.translate(540,1080);G.scale(1,1.7);t(v.d.toFixed(1)+' '+v.U,0,0,190,F.h,0,'c');G.restore()});
A('tl','Time List',function(v){t(v.stt+'   '+v.title,100,780,38,F.ib);t(v.dw,100,930,150,F.h);t(v.pk,100,1090,150,F.h);t(v.pad,100,1250,150,F.h)});
A('hl','Highlight',function(v){var s=v.d.toFixed(2)+' '+(v.u=='mi'?'miles':'km')+', '+v.pace+'/'+v.u;G.font=fs(64,F.ib);var w=Math.min(G.measureText(s).width,880),x=540-w/2;G.fillStyle='rgba(255,196,0,.55)';G.fillRect(x-6,900,w+12,90);t(s,540,968,64,F.ib,0,'c');G.fillStyle='#ffc400';G.beginPath();G.arc(x-6,886,14,0,7);G.fill();G.fillRect(x-8,886,4,14);G.beginPath();G.arc(x+w+6,1004,14,0,7);G.fill();G.fillRect(x+w+4,990,4,14)});
A('ver','Verified',function(v){var s=v.d.toFixed(1)+' '+(v.u=='mi'?'miles':'km');G.font=fs(88,F.ib);var w=G.measureText(s).width;t(s,480,980,88,F.ib,0,'c');var cx=480+w/2+60,cy=950;G.fillStyle='#1d9bf0';G.beginPath();G.arc(cx,cy,34,0,7);G.fill();G.strokeStyle='#fff';G.lineWidth=7;G.beginPath();G.moveTo(cx-14,cy);G.lineTo(cx-4,cy+11);G.lineTo(cx+15,cy-12);G.stroke()});
A('sent','Sentence',function(v){pnl(110,760,860,480,6,'#f4f1e8');var s='A '+v.d.toFixed(1)+' '+(v.u=='mi'?'mile':'km')+' run'+(v.city?' through '+v.city+(v.reg?', '+v.reg:''):'')+' in '+hm(v.sc).toLowerCase()+', at '+v.pace+'/'+v.u+' pace.',x=160,y=860,z=48;G.font=fs(z,F.s);s.split(' ').forEach(function(w){var ww=G.measureText(w+' ').width;if(x+ww>900){x=160;y+=70}if(/[0-9]/.test(w)){G.fillStyle='#ffd23f';G.fillRect(x-2,y-40,ww-6,52)}t(w,x,y,z,F.s,'#222');G.font=fs(z,F.s);x+=ww})});
A('heart','Heart Pill',function(v){pnl(360,900,360,110,55,'#ff2d55');t('\u2665 '+v.d.toFixed(1)+' '+v.u,540,975,50,F.ib,'#fff','c')});
A('stv','Title Stack',function(v){t(v.title.toUpperCase(),540,720,56,F.h,0,'c');t(v.dw,540,900,190,F.h,0,'c');t(v.pk,540,1070,190,F.h,0,'c');t(v.pad,540,1240,190,F.h,0,'c')});
A('wmi','Day + Distance',function(v){t(v.day,540,900,80,F.h,0,'c');t(v.dw,540,1090,200,F.h,0,'c')});
A('gauge','Pace Gauge',function(v){G.lineCap='round';G.lineWidth=46;G.strokeStyle='rgba(255,255,255,.2)';G.beginPath();G.arc(540,1000,330,Math.PI,0);G.stroke();var f=Math.max(.05,Math.min(1,1-((v.sc/(v.d||1))-180)/420));G.strokeStyle=S.acc;G.beginPath();G.arc(540,1000,330,Math.PI,Math.PI+Math.PI*f);G.stroke();t(v.pace,540,990,200,F.h,0,'c');t('PACE /'+v.U,540,1070,40,F.m,0,'c');t(v.dw+'   '+pT(v.sc),540,1180,44,F.m,0,'c')});
A('medal','Finisher Medal',function(v){G.shadowBlur=0;G.fillStyle=S.acc;G.beginPath();G.arc(540,900,330,0,7);G.fill();G.fillStyle='#111';G.beginPath();G.arc(540,900,290,0,7);G.fill();G.strokeStyle=S.acc;G.lineWidth=6;G.setLineDash([4,14]);G.beginPath();G.arc(540,900,255,0,7);G.stroke();G.setLineDash([]);t('FINISHER',540,740,44,F.m,S.acc,'c');t(v.d.toFixed(1),540,950,230,F.h,'#fff','c');t(v.U,540,1030,60,F.h,S.acc,'c');t(v.tm,540,1085,34,F.m,'#ffffffb0','c')});
A('cal','Calendar Tile',function(v){pnl(290,700,500,560,50,'#fff');pnl(290,700,500,150,50,'#ff3b30');G.fillStyle='#ff3b30';G.fillRect(290,800,500,50);t(v.sd.split(' ')[0].toUpperCase(),540,810,70,F.ib,'#fff','c');t(v.sd.split(' ')[1],540,1090,300,F.h,'#111','c');t(v.wd,540,1160,44,F.ib,'#888','c');t(v.dw,540,1225,40,F.ib,'#111','c')});
A('rcpt','Receipt',function(v){pnl(200,520,680,920,10,'#fbfaf5');var L=[['AURA RUN',''],['',''],['DATE',v.mdy],['START',v.stt],['DISTANCE',v.dw],['PACE',v.pace+'/'+v.u],['TIME',pT(v.sc)],['ELEVATION',v.el0],['',''],['TOTAL',v.dw]];L.forEach(function(r,i){var y=620+i*80;if(i==0)t(r[0],540,y,44,F.m,'#111','c');else if(r[0]){t(r[0],250,y,30,F.m,'#333');t(r[1],830,y,30,F.m,'#111','r')}else{G.fillStyle='#bbb';for(var x=250;x<830;x+=16)G.fillRect(x,y-12,8,3)}});t('THANK YOU FOR RUNNING',540,1380,24,F.m,'#666','c')});
A('neon','Neon',function(v){G.shadowColor=S.acc;G.shadowBlur=50;t(v.d.toFixed(2),540,980,330,F.h,S.acc,'c');t(v.dw.split(' ')[1],540,1070,60,F.h,'#fff','c');G.shadowBlur=0;t(v.pace+' /'+v.U+'   '+pT(v.sc),540,1190,44,F.m,'#fff','c')});
A('goal','Goal Bar',function(v){var g=v.u=='mi'?6.2:10,f=Math.min(1,v.d/g);t(Math.round(f*100)+'%',540,900,200,F.h,0,'c');G.shadowBlur=0;pnl(110,980,860,60,30,'rgba(255,255,255,.2)');pnl(110,980,Math.max(60,860*f),60,30,S.acc);t(v.d.toFixed(2)+' / '+g+' '+v.u,540,1110,44,F.m,0,'c')});
A('tot1','Totals Big',function(v){t(I.tp.toUpperCase(),540,820,44,F.m,0,'c');t(I.td+' '+v.U,540,1020,230,F.h,0,'c');t(I.tr+' RUNS   '+I.tt+'   '+I.te+' '+v.ef,540,1110,40,F.m,0,'c')},'t');
A('tot2','Totals Serif',function(v){t(I.tp,540,780,70,F.si,0,'c');sg([['Distance',I.td+' '+v.u],['Runs',I.tr],['Time',I.tt],['Elevation',I.te+' '+v.ef.toLowerCase()]],2,40,90,930,230)},'t');
A('tot3','Totals List',function(v){cs([I.tp.toUpperCase(),I.td+' '+v.U,I.tr+' RUNS',I.tt],760,170,120,F.h)},'t');
A('tot4','Totals Table',function(v){pnl(100,820,880,200,14,'rgba(255,255,255,.14)');[['Dist',I.td+' '+v.u],['Runs',I.tr],['Time',I.tt]].forEach(function(a,i){MW=260;t(a[0],140+i*290,875,26,F.m,'#ffffffa0');t(a[1],140+i*290,945,40,F.m);MW=0})},'t');
A('recap','Week Recap',function(v){var a=(I.rc||'').split(',').map(function(x){return parseFloat(x)||0}).slice(0,7);while(a.length<7)a.push(0);var mx=Math.max.apply(null,a)||1,sum=a.reduce(function(p,q){return p+q},0);t('WEEKLY RECAP',90,520,34,F.m,'#ffffffb0');t(sum.toFixed(1)+' '+v.U,90,700,170,F.h);a.forEach(function(q,i){var h=Math.max(8,q/mx*520),x=90+i*134;G.fillStyle=q==mx?S.acc:'#ffffff';G.fillRect(x,1300-h,96,h);t('MTWTFSS'[i],x+48,1360,34,F.m,0,'c');if(q)t(q+'',x+48,1280-h,30,F.m,0,'c')})},'r');

function bg(){
  var b=S.bg;if(b=='clear')return;
  if(b=='photo'&&S.img){var i=S.img,k=Math.max(W/i.width,H/i.height);G.filter=(S.flt+' brightness('+S.bri+'%) blur('+S.blur+'px)').trim();G.drawImage(i,(W-i.width*k)/2,(H-i.height*k)/2,i.width*k,i.height*k);G.filter='none';G.fillStyle='rgba(0,0,0,'+S.shade/100*.8+')';G.fillRect(0,0,W,H);return}
  var C={night:['#16161d','#0a0a0f'],sunset:['#ff7a3d','#c2185b','#2b0a3d'],ocean:['#0ea5e9','#1e3a8a','#0b1030'],forest:['#2f9e6b','#0f4c3a','#04140f'],mono:['#3a3a3f','#111114']}[b]||['#16161d','#0a0a0f'];
  var g=G.createLinearGradient(0,0,W*.4,H);C.forEach(function(c,i){g.addColorStop(i/(C.length-1),c)});G.fillStyle=g;G.fillRect(0,0,W,H);
}
function paint(c,k,sc){
  G=c.getContext('2d');G.setTransform(1,0,0,1,0,0);G.clearRect(0,0,c.width,c.height);G.scale(sc,sc);bg();
  G.shadowColor='rgba(0,0,0,.4)';G.shadowBlur=S.bg=='clear'||S.bg=='photo'?14:0;
  TP[k][1](X(V()));G.shadowBlur=0;t('AURA RUN',540,H-80,28,F.m,S.acc,'c');
}

function pTime(s){return pT(s)}
return {
  TP: TP, S: S, PR: PR, QS: QS, W: W, H: H, pT: pT,
  paint: paint,
  setInputs: function (i) { I = i },
  setState: function (o) { Object.assign(S, o) }
};
}
