// 3D-модель ліцею: план знято з аерофото, фасади — з панорам і фото будівлі; ділянка та сусідні будинки — з OpenStreetMap (school-map.json).
// x — схід, z — південь, 1 одиниця = 1 метр.
(function(){

function canvasTex(w,h,draw,repeat=true){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;
  if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;}return t;
}
function lineTex(base,draw){return canvasTex(1024,1024,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);
  for(let i=0;i<4000;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*.05})`;g.fillRect(Math.random()*w,Math.random()*h,3,3);}draw&&draw(g,w,h);},false);}
function meshTex(){return canvasTex(64,64,(g,w,h)=>{g.clearRect(0,0,w,h);g.strokeStyle='rgba(40,70,90,.55)';g.lineWidth=2;
  g.beginPath();g.moveTo(0,0);g.lineTo(w,h);g.moveTo(w,0);g.lineTo(0,h);g.stroke();});}

function area(p){let a=0;for(let i=0;i<p.length;i++){const[q,r]=[p[i],p[(i+1)%p.length]];a+=q[0]*r[1]-r[0]*q[1];}return a/2;}
function pointIn(p,x,z){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=[p[i],p[j]];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
function distSeg(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1];const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);}
function distPoly(p,x,z){let m=1e9;for(let i=0;i<p.length;i++)m=Math.min(m,distSeg(x,z,p[i],p[(i+1)%p.length]));return m;}
function shapeOf(p){return new THREE.Shape(p.map(([x,z])=>new THREE.Vector2(x,-z)));}
function flat(p,y,mat){const g=new THREE.ShapeGeometry(shapeOf(p));g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,mat);m.position.y=y;m.receiveShadow=true;return m;}

// ---------- фасади ----------
const ANG=5*Math.PI/180;
function toWorld(u,v){const c=Math.cos(ANG),s=Math.sin(ANG);return new THREE.Vector3(u*c+v*s,0,-u*s+v*c);}
const C={cream:'#f6ebcf',yel:'#fabb55',line:'#fbf6e8',joint:'#fdf3dc',stone:'#b7b3a8'};
function stoneTex(a='#b9b6ae',b='#8f8c84'){return canvasTex(256,64,(g,w,h)=>{g.fillStyle=b;g.fillRect(0,0,w,h);for(let r=0;r<4;r++)for(let c=-1;c<16;c++){g.fillStyle=a;g.globalAlpha=.75+Math.random()*.25;g.fillRect(c*17+(r%2)*8+1,r*16+1,15,14);}g.globalAlpha=1;});}
function frontTop(t){return 18.7+1.5*4*t*(1-t);}
// «олівець»: малює фасад у метрах
class Pen{
  constructor(g,L,y0,y1){this.g=g;this.L=L;this.y0=y0;this.y1=y1;this.seed=Math.round(L*131+y1*17);}
  rnd(){this.seed=(this.seed*16807+11)%2147483647;return this.seed/2147483647;}
  r(c,x,y,w,h){this.g.fillStyle=c;this.g.fillRect(x,y,w,h);return this;}
  poly(c,p,line){const g=this.g;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();if(c){g.fillStyle=c;g.fill();}if(line){g.strokeStyle=C.line;g.lineWidth=.13;g.stroke();}return this;}
  base(c=C.cream){this.r(c,0,this.y0,this.L,this.y1-this.y0);return this;}
  plinth(h=.9){if(this.y0>0)return this;this.r('#a8a499',0,0,this.L,h);for(let y=0,i=0;y<h;y+=.3,i++)for(let x=-(i%2)*.35;x<this.L;x+=.7)this.r('#c6c2b7',x+.04,y+.04,.62,.22);return this;}
  joints(x,w,ys){ys.forEach(y=>this.r(C.joint,x,y-.05,w,.1));return this;}
  // вікно: центр x, y; ширина, висота; кількість стулок
  win(x,y,w=2.3,h=2.1,n=3){const g=this.g,x0=x-w/2,y0=y-h/2;
    this.r('rgba(70,50,30,.45)',x0-.1,y0-.05,w+.2,h+.2);                      // тінь від відкосу
    this.r('#f8f8f5',x0,y0,w,h);const f=.09,t=h*.32,pw=(w-f)/n;
    for(let i=0;i<n;i++)[[y0+f,h-t-f*1.5],[y0+h-t+f*.5,t-f*1.5]].forEach(([yy,hh],j)=>{
      const gr=g.createLinearGradient(0,yy,0,yy+hh);const d=this.rnd()*.25;gr.addColorStop(0,'#40545f');gr.addColorStop(1,j?'#8fb0c4':'#6d8a9b');g.fillStyle=gr;g.fillRect(x0+f+i*pw,yy,pw-f,hh);
      if(d>.13){g.fillStyle=`rgba(226,232,226,${d*1.7})`;g.fillRect(x0+f+i*pw,yy,pw-f,hh);}});
    this.r('#d9d2bf',x0-.12,y0-.14,w+.24,.1);return this;}
  small(x,y){this.r('rgba(70,50,30,.4)',x-.45,y-.34,.9,.74);return this.r('#f4f3ee',x-.38,y-.3,.76,.6).r('#4b5d66',x-.29,y-.21,.58,.42);}
  glass(x0,y0,w,h,nx,ny){this.r('#f1f3f1',x0,y0,w,h);const f=.08,pw=(w-f)/nx,ph=(h-f)/ny;for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const q=this.rnd();this.r(q<.35?'#5b7584':q<.7?'#6f8c9c':'#8aa7b5',x0+f+i*pw,y0+f+j*ph,pw-f,ph-f);}return this;}
  attic(xs,y,yb=.8){this.r(C.yel,0,y-yb/2,this.L,yb).joints(0,this.L,[y-yb/2,y+yb/2]);xs.forEach(x=>{this.r(C.cream,x+.9,y-yb/2,.35,yb);this.small(x,y);});return this;}
  door(x,y,w=1.8,h=2.4){this.r('#f6f6f2',x-w/2,y,w,h);[-1,1].forEach(s=>this.r('#8aa0aa',x+(s<0?-w/2+.12:.06),y+.9,w/2-.2,h-1.05));return this;}
}
const R3=[3.4,7,10.6],R4=[2.3,5.8,9.3,12.8];
const cols=(L,n,m=0)=>Array.from({length:n},(_,i)=>m+(L-2*m)*(i+.5)/n);
const YJ=[2,4.4,6.6,8.8,11,13.2];
const PAINT={
  plain:p=>p.base().plinth(),
  yellow:(p,L)=>p.base(C.yel).joints(0,L,YJ).plinth(),
  lines:(p,L)=>p.base(C.yel).joints(0,L,[1.6,4.4,7.1,9.7,12.3,14.4]).plinth(),
  creamRib:p=>p.base(),
  // центральний корпус з боку подвір'я: дзеркально відносно скляної вежі
  centralEast:(p,L)=>{p.base();
    p.attic([1.9,5.3,8.7,12.3,15.9,19.5,27.2,30.8,34.4,38,41.5,44.6],13.6);
    const half=(e,s)=>{const X=d=>e+s*d;const b=(c0,d0,d1,y0,y1)=>p.r(c0,Math.min(X(d0),X(d1)),y0,Math.abs(d1-d0),y1-y0);
      const st=[[0,.9],[11.3,.9],[11.3,5.1],[7.6,5.1],[7.6,8.8],[4,8.8],[4,12.6],[0,12.6]].map(([d,y])=>[X(d),y]);p.poly(C.yel,st,true);
      b(C.yel,10.4,11.2,6,13.2);
      R3.forEach((y,r)=>{[2.1,5.8,9.2].forEach(d=>{if(r===0)[-.85,.85].forEach(o=>p.win(X(d+o),y-.05,1,2.1,1));else p.win(X(d),y);});[12.9,16.3,19.6].forEach(d=>p.win(X(d),y,2.5));});};
    half(21.6,-1);half(25.2,1);p.joints(0,L,[2.1]);p.plinth();},
  stairGlass:(p,L)=>{p.base().plinth(.5);p.glass(L/2-.95,5.2,1.9,9.6,2,12);p.door(L/2,.6,1.9,2.6);},
  stairGlassWing:(p,L)=>{p.base(C.yel).plinth(.5);p.glass(.5,3.4,L-1,13.4,3,16);p.door(L/2,.4,1.8,2.4);},
  stairDoor:(p,L)=>{p.base('#e9a146').plinth(.4);p.glass(L/2-.75,4.8,1.5,9.6,2,10);p.door(L/2,.4,1.6,2.4);},
  corner:(p,L)=>{p.base(C.yel).joints(0,L,YJ);R3.forEach(y=>p.win(L/2,y,2));p.small(L/2,13.6).plinth();},
  yellowSouth:(p,L)=>{p.base(C.yel).joints(0,L,YJ);p.r(C.cream,0,13.1,L,1).joints(0,L,[13.1,14.1]);R3.forEach(y=>{p.win(1.6,y,1.4,2.1,2);p.win(5.9,y,4.6,2.1,5);});[1.5,4.5,7.5].forEach(x=>p.small(x,13.6));p.plinth();},
  entrance:(p,L)=>{p.base();p.r(C.yel,0,14.1,L,2);p.r(C.yel,0,0,L,5.3);[7.2,10.7].forEach(y=>p.win(L/2,y,6.4,2.2,8));p.glass(.7,1.35,6,2.9,6,2);p.door(L/2-1,1.35,1.7,2.3).door(L/2+1,1.35,1.7,2.3);},
  towerEast:(p,L)=>{p.base(C.yel).joints(0,L,[1.6,5,8.7,12.3]);p.r(C.cream,0,13,L,1.1).joints(0,L,[13,14.1]);const xs=[1.8,4.2,6.6].map(x=>x*L/8.6);R3.forEach(y=>xs.forEach(x=>p.win(x,y,1.25,2.3,1)));xs.forEach(x=>p.small(x,13.6));p.plinth();},
  northEast:(p,L)=>{p.base();const xs=cols(L,12);p.attic(xs,13.6);const w=L/12;
    [[0,1],[4,5],[7,8],[11,12]].forEach(([a,b])=>p.poly(C.yel,[[a*w,.9],[b*w,.9],[b*w,12.4],[a*w,12.4]],true));p.r(C.yel,0,.9,L,1.2);
    R3.forEach(y=>xs.forEach(x=>p.win(x,y,2.4)));p.joints(0,L,[2.1]).plinth();},
  endTower:(p,L)=>{p.base(C.yel).joints(0,L,YJ);p.r(C.cream,0,13.2,L,1);p.glass(1.6,5,1.5,8,2,8);p.door(2.35,.4,1.6,2.3);p.plinth(.4);},
  // задні фасади (фото немає): ті самі вікна та кольори
  back:(p,L)=>{p.base();const n=Math.max(1,Math.round(L/3.5)),xs=cols(L,n);p.attic(xs,13.6);p.r(C.yel,0,.9,L,4.2).joints(0,L,[5.1]);R3.forEach(y=>xs.forEach(x=>p.win(x,y,Math.min(2.4,L/n-.8))));p.plinth();},
  link:(p,L)=>{p.base();[5.8,9.4,13].forEach(y=>p.win(L/2,y,Math.min(2.6,L-.9)));p.plinth();},
  glassBay:(p,L)=>{p.base().plinth();R3.forEach(y=>p.glass(1,y-1.1,L-2,2.3,8,2));p.r(C.yel,0,13.1,L,1).joints(0,L,[13.1,14.1]);},
  gym:(p,L)=>{p.base();p.r(C.yel,0,.9,L,3.4).joints(0,L,[4.3]);const xs=cols(L,5,1);xs.forEach(x=>{p.win(x,2.7,2.2,1.6,3);p.glass(x-2.1,6.6,4.2,4.6,5,3);});p.r(C.yel,0,12.4,L,.7).joints(0,L,[12.4,13.1]).plinth();},
  gymSide:(p,L)=>{p.base(C.yel).joints(0,L,YJ);R3.slice(0,2).forEach(y=>p.win(L/2,y,2.4));p.plinth();},
  // крила. ґанковий бік: жовта трапеція на зовнішньому куті, жовтий перший поверх
  wingSouthE:(p,L)=>wingSouth(p,L,false),wingSouthW:(p,L)=>wingSouth(p,L,true),
  wingEnd:(p,L)=>wingEnd(p,L,false),wingEndW:(p,L)=>wingEnd(p,L,true),
  wingNorth:(p,L)=>wingNorth(p,L,false),wingNorthW:(p,L)=>wingNorth(p,L,true),
  frontSideE:(p,L)=>frontSide(p,L,false),frontSideW:(p,L)=>frontSide(p,L,true),
  front:(p,L)=>{const g=p.g;p.base();
    [[0,.175],[.825,1]].forEach(([a,b])=>{p.r(C.yel,a*L,9.6,(b-a)*L,4.6);p.joints(a*L,(b-a)*L,[9.6,10.75,11.9,13.05,14.2]);});
    p.r('rgba(80,60,40,.35)',.185*L,9.25,.63*L,5.6);p.glass(.19*L,9.3,.62*L,5.4,17,6);p.r('#f1f3f1',.19*L,10.35,.62*L,.12);
    // наскрізні прорізи під дугою даху
    g.globalCompositeOperation='destination-out';[.055,.17,.285,.6,.715,.83].forEach(t=>{const a=t+.012,b=t+.1;g.beginPath();g.moveTo(a*L,frontTop(a)-1.35);g.lineTo(b*L,frontTop(b)-1.35);g.lineTo(b*L,frontTop(b)-.45);g.lineTo(a*L,frontTop(a)-.45);g.fill();});g.globalCompositeOperation='source-over';
    g.strokeStyle='#8d8577';g.lineWidth=.16;g.beginPath();for(let i=0;i<=30;i++){const t=i/30;i?g.lineTo(t*L,frontTop(t)-.08):g.moveTo(0,frontTop(0)-.08);}g.stroke();},
  front2:(p,L)=>{p.base(C.yel);[[.02,.31],[.335,.665],[.69,.98]].forEach(([a,b])=>p.glass(a*L,5.25,(b-a)*L,1.65,12,2));},
  front1:(p,L)=>{p.base(C.cream);[[.02,.3],[.7,.98]].forEach(([a,b])=>p.glass(a*L,2,(b-a)*L,1.6,10,2));p.glass(.36*L,1.2,.28*L,2.5,10,3);[.33,.65].forEach(a=>p.r(C.yel,a*L,1.2,.02*L,2.5));p.door(.45*L,1.2,1.7,2.1).door(.55*L,1.2,1.7,2.1);p.r('#2f7fd0',.312*L,2.1,.5,.9);},
  balcony:(p,L)=>{p.base('#eeb765');p.r('#c98f45',0,5.2,L,.15).r('#d9a04f',0,3.5,L,.1);}
};
// m=true — дзеркально
function mir(p,L,m){return x=>m?L-x:x;}
function wingSouth(p,L,m){const X=mir(p,L,m);p.base();p.attic([2.6,6.4,10.2,14.2,18].map(X),15.4,.7);
  p.poly(C.yel,[[X(L),4.1],[X(L-4.2),4.1],[X(L-2.4),14.2],[X(L),14.2]],true);[5.5,6.9,8.3,9.7,11.1,12.5].forEach(y=>{const w=4.2-(y-4.1)*.178;p.joints(m?0:L-w,w,[y]);});
  p.r(C.yel,0,.9,L,3.2).joints(0,L,[4.1]);R4.forEach(y=>[2.6,6.2,9.8].forEach(x=>p.win(X(x),y)));
  if(!m){const g=p.g;[['#c9ccc6',1.05],['#f7f7f2',.9],['#3f8f86',.62],['#e8c63d',.36]].forEach(([c,r])=>{g.fillStyle=c;g.beginPath();g.arc(X(14.6),11.6,r,0,7);g.fill();});}
  p.plinth();}
function wingEnd(p,L,m){const X=mir(p,L,m);p.base();p.attic([3.4,6.8,10.2,13].map(X),15.4,.7);p.poly(C.yel,[[X(0),4.1],[X(1),4.1],[X(.6),14.2],[X(0),14.2]],true);p.r(C.yel,0,.9,L,3.2).joints(0,L,[4.1]);R4.forEach(y=>[3.4,6.6,9.8,12.9].forEach(x=>p.win(X(x),y,2)));p.plinth();}
function wingNorth(p,L,m){const X=mir(p,L,m);p.base();p.attic([2,4.8,9.4,12.6,16].map(X),15.4,.7);
  p.poly(C.yel,[[X(6.4),4.1],[X(L),4.1],[X(L),14.2],[X(8),14.2]],true);p.r(C.yel,0,.9,L,3.2).joints(0,L,[4.1]);
  [7.5,11].forEach(y=>p.joints(m?0:7.4,L-7.4,[y]));
  R4.forEach((y,r)=>{[2,4.8].forEach(x=>p.win(X(x),y,1.9,2,2));(r?[9.4,12.6,16]:[9.4]).forEach(x=>p.win(X(x),y));});p.r('#6f7478',X(12)-.7,.6,1.4,2.3);[13.8,16.2].forEach(x=>p.small(X(x),2));p.plinth();}
function frontSide(p,L,m){const X=mir(p,L,m);p.base();p.poly(C.yel,[[X(0),9.6],[X(2.8),9.6],[X(2),14.2],[X(0),14.2]],true);p.r(C.yel,0,0,L,1.3);
  p.win(X(9),9.4,2.3);p.win(X(7.4),5.9,4,1.9,5);p.win(X(9),12.8,2.3);p.win(X(7.6),2.6,1.3,2,1);p.plinth();}

class SchoolModel{
  constructor(wrap,data,opt={}){
    this.wrap=wrap;this.data=data;this.opt=opt;
    const r=this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    r.setPixelRatio(Math.min(devicePixelRatio,opt.maxDpr||2));r.outputEncoding=THREE.sRGBEncoding;
    r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;// сцена нерухома — тіні рахуємо один раз
    wrap.prepend(r.domElement);
    const s=this.scene=new THREE.Scene();s.background=new THREE.Color('#cfe3f2').convertSRGBToLinear();s.fog=new THREE.Fog(s.background,260,640);
    const cam=this.camera=new THREE.PerspectiveCamera(32,1,1,2000);
    this._lights();this._build();
    const c=this.controls=new THREE.OrbitControls(cam,r.domElement);
    c.target.set(6,3,6);c.enableDamping=true;c.dampingFactor=.07;c.minDistance=55;c.maxDistance=360;c.maxPolarAngle=1.38;c.minPolarAngle=.25;
    c.enablePan=false;c.enableZoom=!!opt.zoom;c.autoRotate=true;c.autoRotateSpeed=.55;c.rotateSpeed=.6;
    wrap.clientWidth<700?(c.target.set(0,4,14),cam.position.set(54,80,186)):cam.position.set(92,62,148);c.update();
    c.addEventListener('change',()=>this._need=true);c.addEventListener('start',()=>{c.autoRotate=false;clearTimeout(this._ar);this._loop();});
    c.addEventListener('end',()=>{if(!opt.noAutoResume)this._ar=setTimeout(()=>{c.autoRotate=true;this._loop();},5000);});
    this.labels=[];this.visible=true;
    new ResizeObserver(()=>this.resize()).observe(wrap);this.resize();
    new IntersectionObserver(e=>{this.visible=e[0].isIntersecting;if(this.visible)this._loop();}).observe(wrap);
    this._loop();
  }
  _lights(){
    const s=this.scene;s.add(new THREE.HemisphereLight('#eef4ff','#b5ad95',.7));
    const sun=this.sun=new THREE.DirectionalLight('#fff2dc',.6);sun.position.set(130,190,150);sun.castShadow=true;
    const sc=sun.shadow.camera;sc.left=-135;sc.right=135;sc.top=135;sc.bottom=-135;sc.near=10;sc.far=600;
    const q=this.opt.lowPower?2048:4096;sun.shadow.mapSize.set(q,q);sun.shadow.bias=-.0004;sun.shadow.normalBias=.6;s.add(sun);s.add(sun.target);
  }
  _build(){
    const d=this.data,s=this.scene;
    // земля
    const ground=new THREE.Mesh(new THREE.CircleGeometry(900,64),new THREE.MeshLambertMaterial({color:'#a3b283'}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;s.add(ground);
    // огорожа за школою відсунута, щоб рівна задня стіна вміщалася на ділянці
    const gr=this.data.grounds;if(gr.length===9)gr.splice(8,0,[-29,-70]);
    this._site();
    this._school();this._pitches();this._trees();this._houses();this._fence();
    const seen=new Set();s.traverse(o=>{const m=o.material;if(m&&!m.map&&m.color&&!seen.has(m)){seen.add(m);m.color.convertSRGBToLinear();}});
  }
  // план ділянки з аерофото (координати 0…1600 = 220 × 220 м навколо центру)
  _site(){
    const N=this.opt.lowPower?2048:4096,d=this.data,X=x=>(x+110)/220*1600;
    const ring=[[500,835,95],[440,1140,62]];
    const drive=[
      [[925,110],[955,100],[1045,205],[1040,270],[1050,420],[1070,640],[1105,700],[1150,745],[1165,800],[1165,900],[1125,950],[1125,1080],[1145,1395],[1108,1395],[1100,1330],[1075,1312],[850,1312],[850,680],[1015,640],[1000,300]],
      [[608,440],[622,440],[662,740],[676,1000],[630,1000],[628,780],[560,700],[430,700],[470,640],[425,600],[600,470]],
      [[205,920],[300,915],[306,1120],[300,1290],[560,1290],[560,1392],[300,1392],[262,1440],[215,1440],[190,1200]],
      [[470,1010],[515,1010],[545,1290],[500,1300]],[[806,1360],[834,1360],[834,1440],[806,1440]]];
    const front=[[540,1276],[1090,1262],[1102,1330],[1010,1352],[850,1370],[560,1386]];
    const beds=[[[858,1240],[1062,1232],[1072,1120],[1088,1130],[1096,1215],[1072,1262],[925,1274]],[[556,1150],[572,1262],[730,1272],[725,1290],[590,1292],[548,1262],[528,1180]],[[1178,790],[1205,800],[1210,860],[1190,960],[1166,985],[1172,900],[1158,820]]];
    this.paved=(x,z,m=0)=>{const a=X(x),b=X(z),k=m*7.27;return[...drive,front].some(p=>pointIn(p,a,b)||distPoly(p,a,b)<k)||ring.some(([u,v,r])=>Math.hypot(a-u,b-v)<r+14+k)||(a>585&&a<650&&Math.abs(b-835)<20);};
    const t=canvasTex(N,N,(g,w)=>{const s=w/2618;g.scale(s,s);g.translate(509,509);         // полотно 360 × 360 м
      g.fillStyle='#a3b283';g.fillRect(-509,-509,2618,2618);
      const path=(p,c)=>{g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=c;g.fill();};
      path(d.grounds.map(([x,z])=>[X(x),X(z)]),'#8fb563');
      g.lineCap='round';g.lineJoin='round';d.roads.forEach(r=>{if(r.w<6)return;g.beginPath();r.p.forEach(([x,z],i)=>i?g.lineTo(X(x),X(z)):g.moveTo(X(x),X(z)));g.strokeStyle='#cbc5b8';g.lineWidth=(r.w+5)*7.27;g.stroke();g.strokeStyle='#8f8e8b';g.lineWidth=(r.w+1)*7.27;g.stroke();});
      const A='#b4b0a8';drive.forEach(p=>path(p,A));path(front,'#c2a596');
      ring.forEach(([x,y,r],i)=>{g.strokeStyle=A;g.lineWidth=20;g.beginPath();i?g.ellipse(x,y,r-10,112,-.12,0,7):g.arc(x,y,r-10,0,7);g.stroke();});
      g.fillStyle=A;g.fillRect(585,824,65,22);
      g.fillStyle='#6f9a4c';g.beginPath();g.arc(500,835,58,0,7);g.fill();
      beds.forEach(p=>path(p,'#7ea653'));
      [[884,832,30,34],[892,962,26,40],[1000,745,52,42]].forEach(([x,y,a,b])=>{g.fillStyle='#7ea653';g.beginPath();g.ellipse(x,y,a,b,0,0,7);g.fill();});
      // розмітка подвір'я
      g.strokeStyle='#f4f2ea';g.lineWidth=1.6;g.beginPath();g.moveTo(905,756);g.lineTo(931,996);g.lineTo(1047,982);g.lineTo(1022,770);g.moveTo(1008,770);g.lineTo(1031,984);g.stroke();
      // майданчики: сіра основа
      d.pitches.forEach(p=>{g.beginPath();p.p.forEach(([x,z],i)=>i?g.lineTo(X(x),X(z)):g.moveTo(X(x),X(z)));g.closePath();g.fillStyle=g.strokeStyle='#a9b3b0';g.lineWidth=22;g.stroke();g.fill();});
      // легка зернистість
      for(let i=0;i<60000;i++){g.fillStyle=Math.random()<.5?'rgba(255,255,255,.06)':'rgba(30,40,10,.05)';const q=.6+Math.random()*1.4;g.fillRect(Math.random()*2618-509,Math.random()*2618-509,q,q);}
    },false);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(360,360),new THREE.MeshLambertMaterial({map:t}));m.rotation.x=-Math.PI/2;m.position.y=.05;m.receiveShadow=true;this.scene.add(m);
  }
  // ---------- будівля ----------
  // План знято з аерофото: u — вздовж фасаду на схід, v — на південь (метри), група повернута на 5°.
  _school(){
    const T=THREE,k=this.opt.lowPower?18:28;
    const G=this.school=new T.Group();G.rotation.y=ANG;G.position.copy(toWorld(-2,-1.5));this.scene.add(G);
    const std=(color,o={})=>new T.MeshLambertMaterial({color,...o});
    const M=this.M={cream:std(C.cream),yel:std(C.yel),cap:std('#e9e6dc'),stone:std('#a9a59b'),red:std('#a98476'),white:std('#f4f2ec'),dark:std('#5b3a2c'),
      canopy:std('#f6c81e'),brown:std('#8a4a34',{side:T.DoubleSide}),steel:std('#c3c8cc'),roof:std('#70767a'),box:std('#dcdad2')};
    const box=this._box=(m,u0,u1,y0,y1,v0,v1,sh=true)=>{const b=new T.Mesh(new T.BoxGeometry(u1-u0,y1-y0,v1-v0),m);b.position.set((u0+u1)/2,(y0+y1)/2,(v0+v1)/2);b.castShadow=sh;b.receiveShadow=true;G.add(b);return b;};
    // стіна вздовж ламаної: точки йдуть за годинниковою стрілкою (вигляд згори), ліворуч для глядача — остання точка
    const strip=(pts,paint,y0,y1,o={})=>{
      const n=pts.length,s=[0];for(let i=1;i<n;i++)s.push(s[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
      const L=s[n-1],H=y1-y0;const kk=Math.min(k,2048/Math.max(L,H));
      const tex=canvasTex(Math.max(8,Math.round(L*kk)),Math.max(8,Math.round(H*kk)),(g,w,h)=>{
        g.setTransform(w/L,0,0,-h/H,0,h+y0*h/H);           // малюємо в метрах, y вгору від землі
        const p=new Pen(g,L,y0,y1);(paint||PAINT.plain)(p,L);},false);
      const nr=[];for(let i=0;i<n-1;i++){const dx=pts[i+1][0]-pts[i][0],dz=pts[i+1][1]-pts[i][1],l=Math.hypot(dx,dz);nr.push([dz/l,-dx/l]);}
      const pos=[],nor=[],uv=[],ix=[];
      for(let i=0;i<n-1;i++){const b=pos.length/3;
        [[i,0],[i+1,0],[i+1,1],[i,1]].forEach(([j,t])=>{
          const top=o.top?o.top(1-s[j]/L):y1;pos.push(pts[j][0],t?top:y0,pts[j][1]);uv.push(1-s[j]/L,t?(top-y0)/H:0);
          let N=nr[i];const q=j===i?nr[i-1]:nr[i+1];if(q&&q[0]*N[0]+q[1]*N[1]>.85){N=[N[0]+q[0],N[1]+q[1]];const l=Math.hypot(...N);N=[N[0]/l,N[1]/l];}
          nor.push(N[0],0,N[1]);});
        ix.push(b+1,b,b+3,b+1,b+3,b+2);}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
      const m=new T.Mesh(g,new T.MeshLambertMaterial({map:tex,side:T.DoubleSide,alphaTest:o.holes?.5:0}));m.castShadow=m.receiveShadow=true;m.material.shadowSide=T.DoubleSide;G.add(m);
      if(!o.nocap)for(let i=0;i<n-1;i++){const a=pts[i],b=pts[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
        const c=new T.Mesh(new T.BoxGeometry(l+.3,.14,.5),M.cap);c.position.set((a[0]+b[0])/2-nr[i][0]*.12,y1+.05,(a[1]+b[1])/2-nr[i][1]*.12);c.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);G.add(c);}
    };
    // об'єм: [малюнок|null, точка, точка…] — null означає спільну стіну з сусіднім корпусом
    const vol=(h,parts,o={})=>{const poly=[];parts.forEach(([p,...pts])=>{pts.slice(0,-1).forEach(q=>poly.push(q));if(p)strip(pts,p,o.y0||0,h);});
      const r=flat(poly,h-.7,M.roof);r.castShadow=true;G.add(r);(this.foot=this.foot||[]).push(poly.map(([u,v])=>{const w=toWorld(u-2,v-1.5);return[w.x,w.z];}));};
    const curve=(a,c,b,n=12)=>Array.from({length:n+1},(_,i)=>{const t=i/n,q=1-t;return[q*q*a[0]+2*q*t*c[0]+t*t*b[0],q*q*a[1]+2*q*t*c[1]+t*t*b[1]];});
    const P=PAINT;
    // центральний корпус
    vol(16,[[null,[-10.2,-12],[7,-12]],[P.corner,[7,-12],[7,-7.8]],[P.plain,[7,-7.8],[8.2,-7.8]],[P.centralEast,[8.2,-7.8],[8.2,38.3]],
      [P.plain,[8.2,38.3],[7,38.3]],[P.plain,[7,38.3],[7,41.5]],[P.plain,[7,41.5],[-11,41.5]],[P.back,[-11,41.5],[-11,27]],[P.back,[-11,27],[-6,27]],[P.back,[-6,27],[-6,19]],
      [P.glassBay,...curve([-6,19],[-10.4,15],[-6,11],14)],[P.back,[-6,11],[-6,3]],[P.back,[-6,3],[-10.2,3]],[P.back,[-10.2,3],[-10.2,-12]]]);
    // північний корпус із заокругленою вежею
    vol(16,[[null,[1,-30],[16.6,-30]],[null,[16.6,-30],[16.6,-67],[31,-67]],[P.endTower,[31,-67],[31,-60]],[P.northEast,[31,-60],[31,-18.2]],
      [P.yellow,[31,-18.2],[29.6,-18.2]],[P.stairDoor,[29.6,-18.2],[29.6,-14.8]],[P.yellow,[29.6,-14.8],[31.5,-14.8]],[P.towerEast,...curve([31.5,-14.8],[31.4,-10.6],[27.8,-8.3])],
      [P.lines,...curve([27.8,-8.3],[25.2,-9.8],[23.4,-12.2],8)],[P.creamRib,[23.4,-12.2],[23.4,-13.6]],[P.entrance,[23.4,-13.6],[16,-13.6]],[P.yellow,[16,-13.6],[16,-12]],[P.yellowSouth,[16,-12],[7,-12]],[null,[7,-12],[1,-12]],[null,[1,-12],[1,-30]]]);
    // спортзал: дах на одному рівні із сусідніми корпусами
    vol(16,[[null,[-17.2,-67],[16.6,-67]],[null,[16.6,-67],[16.6,-30]],[null,[16.6,-30],[1,-30]],[null,[1,-30],[1,-12]],[null,[1,-12],[-10.2,-12]],[P.gymSide,[-10.2,-12],[-17.2,-12]],[P.gym,[-17.2,-12],[-17.2,-67]]]);
    // задня стіна: одна рівна площина на обидва корпуси (уступ прибрано на прохання замовника)
    strip([[-17.2,-67],[31,-67]],P.back,0,16);
    // перехід між корпусами
    vol(15.3,[[P.link,[-13.5,41.5],[-11,41.5]],[null,[-11,41.5],[7,41.5]],[P.link,[7,41.5],[10.8,41.5]],[P.plain,[10.8,41.5],[10.8,44]],[null,[10.8,44],[10.8,54]],[null,[10.8,54],[-13.5,54]],[null,[-13.5,54],[-13.5,44]],[P.plain,[-13.5,44],[-13.5,41.5]]]);
    // крила головного фасаду: східне й дзеркальне західне
    vol(17.2,[[null,[10.8,44],[13.9,44]],[null,[13.9,44],[13.9,47]],[P.wingNorth,[13.9,47],[32.3,47]],[P.wingEnd,[32.3,47],[32.3,61.4]],[P.wingSouthE,[32.3,61.4],[10.8,61.4]],[null,[10.8,61.4],[10.8,54]],[P.plain,[10.8,54],[10.8,44]]]);
    vol(17.2,[[P.wingNorthW,[-35,47],[-16.6,47]],[null,[-16.6,47],[-16.6,44]],[null,[-16.6,44],[-13.5,44]],[P.plain,[-13.5,44],[-13.5,54]],[null,[-13.5,54],[-13.5,61.4]],[P.wingSouthW,[-13.5,61.4],[-35,61.4]],[P.wingEndW,[-35,61.4],[-35,47]]]);
    // сходові вежі та надбудови
    const tower=(u0,u1,v0,v1,h,p={},y0=0)=>{[['n',[u0,v0],[u1,v0]],['e',[u1,v0],[u1,v1]],['s',[u1,v1],[u0,v1]],['w',[u0,v1],[u0,v0]]].forEach(([s,a,b])=>strip([a,b],p[s]||p.all||P.plain,y0,h));
      const r=flat([[u0,v0],[u1,v0],[u1,v1],[u0,v1]],h-.4,M.roof);r.castShadow=true;G.add(r);};
    tower(1.9,8.75,13.1,16.7,19.3,{e:P.stairGlass});
    tower(23.8,31.02,-18.3,-14.7,19.4,{all:P.yellow},15.2);
    tower(25,31.05,-64.2,-60.4,19.4,{all:P.yellow},15.2);
    tower(-10.5,.5,37.3,41.6,19.3,{},15.2);
    tower(1.4,16.5,-30.2,-24.2,18.7,{},15.2);
    tower(10.75,13.95,43.9,47.3,18.6,{n:P.stairGlassWing,e:P.yellow});
    tower(-16.65,-13.45,43.9,47.3,18.6,{n:P.stairGlassWing,w:P.yellow});
    tower(-7.6,4.9,51,54.1,17.6,{},14);
    // скляний купол
    const dome=new T.Mesh(new T.SphereGeometry(6.1,16,6,0,Math.PI,0,Math.PI/2),new T.MeshPhongMaterial({color:'#7fa3b1',shininess:90,specular:'#ffffff',flatShading:true,side:T.DoubleSide}));dome.scale.y=.5;dome.scale.z=-1;dome.position.set(-1.35,14.6,51);G.add(dome);
    this._front(strip,curve);
    // вентиляція й виходи на дах
    [[27.4,-60,16],[27.3,-50,16],[26.6,-40,16],[26,-29,16],[17.5,-19,16],[2.4,-8,16],[-3,-9.5,16],[-2,-31.5,16],[-2,-26,16],[-11.5,-13.6,16],[-10.8,-41.2,16],[-2,-41.2,16],[7,-41.2,16],[4.6,3.7,16],[-3.4,1.2,16],[2,9.6,16],[1.8,20.5,16],[.6,30,16],[15,49,17.2],[24.6,51,17.2],[25.4,55,17.2],[24.3,58,17.2],[-28,48,17.2],[-18.8,49,17.2],[-28,56,17.2],[-17.4,58,17.2]]
      .forEach(([u,v,h],i)=>box(M.box,u-.6-(i%3)*.25,u+.6+(i%3)*.25,h-.7,h+.75,v-.55,v+.55));
    this._porch();
    // жовті навіси над спусками в підвал
    const well=(u,v,ry,w=3)=>{const g=new T.Group();const c=new T.Mesh(new T.BoxGeometry(2.6,.12,w),M.canopy);c.position.set(1.1,1,0);c.rotation.z=-.34;c.castShadow=true;g.add(c);
      const b=new T.Mesh(new T.BoxGeometry(2.1,.7,w-.3),M.stone);b.position.set(1.05,.35,0);g.add(b);g.position.set(u,0,v);g.rotation.y=ry;G.add(g);};
    [-46,-35.5,-24].forEach(v=>well(31,v,0,3.6));[6.6,24].forEach(v=>well(8.2,v,0,3.2));well(18.5,61.4,-Math.PI/2);well(-21.2,61.4,-Math.PI/2);well(9.6,-12,-Math.PI/2,2.6);
  }
  // головний фасад: вигнута стіна з великим вікном, балкони, колони, ґанок
  _front(strip,curve){
    const T=THREE,G=this.school,M=this.M,P=PAINT,box=this._box;
    const arc=(inset,n=20)=>curve([10.8-(inset?.15:0),66-inset],[-1.35,70.4-inset],[-13.5+(inset?.15:0),66-inset],n);
    strip([[-13.5,54],[10.8,54]],P.plain,0,18.8);
    strip([[10.8,54],[10.8,66]],P.frontSideE,0,18.8);
    strip([[-13.5,66],[-13.5,54]],P.frontSideW,0,18.8);
    strip(arc(0,24),P.front,6.9,20.3,{top:frontTop,holes:true,nocap:true});
    strip(arc(.6),P.front2,5.2,7,{nocap:true});
    strip(arc(3),P.front1,1.2,3.7,{nocap:true});
    const slab=(inset,y,m)=>{const a=arc(inset);const f=flat([[10.7,57],...a,[-13.4,57]],y,m);G.add(f);const d=f.clone();d.material=m.clone();d.material.side=T.BackSide;G.add(d);return f;};
    const r=slab(.05,18.05,M.roof);r.castShadow=true;slab(.05,6.92,M.cream);slab(.3,3.6,M.cream);
    // балкони: три гранчасті секції
    const at=t=>{const q=1-t;return[q*q*10.8+2*q*t*-1.35+t*t*-13.5,q*q*66+2*q*t*70.4+t*t*66];};
    [[.01,.31],[.33,.67],[.69,.99]].forEach(([a,b])=>{const A=at(a),B=at(b),d=(b-a)*.13,A2=at(a+d),B2=at(b-d);
      const p=[[A[0],A[1]-.6],[A2[0],A2[1]+1],[B2[0],B2[1]+1],[B[0],B[1]-.6]];
      strip(p,P.balcony,3.5,5.35,{nocap:true});const f=flat([...p,[B[0],B[1]-2.2],[A[0],A[1]-2.2]],3.52,M.yel);f.material=M.yel.clone();f.material.side=T.DoubleSide;G.add(f);});
    // колони
    [.012,.32,.68,.988].forEach(t=>{const q=at(t);box(M.cream,q[0]-.4,q[0]+.4,1.2,6.95,q[1]-1.1,q[1]-.35);});
    // ґанок: тераса з сірого каменю, сходи, пандуси
    const st=new T.MeshLambertMaterial({map:stoneTex()});
    const terr=(u0,u1,v0,v1,y)=>{const b=box(st,u0,u1,0,y,v0,v1);return b;};
    terr(-13.4,10.7,62.5,70,1.2);terr(-13.4,-5.4,70,72,1.2);terr(2.7,10.7,70,72,1.2);
    for(let i=0;i<7;i++)box(M.red,-5.4,2.7,0,1.2-i*.17,70+i*.36,70.36+i*.36);
    [[-22,-13.4,1],[10.7,19.3,-1]].forEach(([a,b,s])=>{const sh=new T.Shape();s>0?(sh.moveTo(a,0),sh.lineTo(b,0),sh.lineTo(b,1.2)):(sh.moveTo(a,0),sh.lineTo(b,0),sh.lineTo(a,1.2));
      const g=new T.ExtrudeGeometry(sh,{depth:1.8,bevelEnabled:false});const m=new T.Mesh(g,M.stone);m.position.z=70;m.castShadow=m.receiveShadow=true;G.add(m);});
    const rail=(u0,u1,v)=>{[1.75,2.15].forEach(y=>box(M.steel,u0,u1,y,y+.07,v,v+.07,false));for(let u=u0;u<=u1;u+=1.9)box(M.steel,u,u+.07,1.2,2.2,v,v+.07,false);};
    rail(-13.2,-5.6,71.7);rail(2.9,10.5,71.7);
    // щогла на даху
    const red=new T.MeshLambertMaterial({color:'#b5483c'}),mz=68;const bar=(a,b)=>{const d=new T.Vector3().subVectors(b,a),m=new T.Mesh(new T.CylinderGeometry(.06,.06,d.length(),5),red);m.position.addVectors(a,b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());G.add(m);};
    const V=(x,y,z)=>new T.Vector3(-1.35+x,y,mz+z),w=.6;const cs=[[-w,-w],[w,-w],[w,w],[-w,w]];
    cs.forEach(([x,z],i)=>{const[x2,z2]=cs[(i+1)%4];bar(V(x,16.8,z),V(x,21.6,z));for(let y=16.8;y<21.5;y+=1.2){bar(V(x,y,z),V(x2,y+1.2,z2));bar(V(x,y+1.2,z),V(x2,y+1.2,z2));}bar(V(x,21.6,z),V(0,23.4,0));});bar(V(0,23.4,0),V(0,25,0));
    // емблема ліцею на східному крилі намальована на стіні; прапор — на балконі
    const pole=new T.Mesh(new T.CylinderGeometry(.05,.05,3.4,6),M.steel);pole.position.set(-1.35,6.6,69.3);pole.rotation.x=.35;G.add(pole);
    const flag=this.flag=new T.Mesh(new T.PlaneGeometry(3,2,12,4),new T.MeshLambertMaterial({side:T.DoubleSide,map:canvasTex(64,64,(g,w,h)=>{g.fillStyle='#1f63d6';g.fillRect(0,0,w,h/2);g.fillStyle='#ffd400';g.fillRect(0,h/2,w,h/2);},false)}));
    flag.geometry.translate(1.5,0,0);flag.scale.set(.75,.75,.75);flag.position.set(-1.35,7.4,69.75);flag.castShadow=true;G.add(flag);this._flagBase=flag.geometry.attributes.position.array.slice();
  }
  // вхід до початкової школи: у кутку подвір'я, під вигнутим дашком
  _porch(){
    const T=THREE,G=this.school,M=this.M,box=this._box;const cu=19.7,rs=new T.MeshLambertMaterial({map:stoneTex('#b08a78','#8b6a5c')});
    box(rs,11.6,16.4,0,1.35,-11.9,-7.4);box(rs,23,26.2,0,1.35,-12,-7.6);box(M.red,16.2,23.2,0,1.35,-13.5,-8.2);
    for(let i=0;i<8;i++)box(M.red,16.4-i*.22,23+i*.22,0,1.18-i*.15,-8.2+i*.36,-7.84+i*.36);
    // пандус уздовж вежі
    const pts=[[26.2,-7.6],[29.5,-6.2],[32.4,-8.8],[33.6,-12.4]];pts.slice(0,-1).forEach((a,i)=>{const b=pts[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);const m=new T.Mesh(new T.BoxGeometry(l+.8,1.1-i*.4,1.5),rs);m.position.set((a[0]+b[0])/2,.55-i*.2,(a[1]+b[1])/2);m.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);m.castShadow=m.receiveShadow=true;G.add(m);});
    // дашок
    const R=6.2,half=.62;const g=new T.CylinderGeometry(R,R,4.4,20,1,true,Math.PI-half,half*2);g.rotateX(Math.PI/2);
    const roof=new T.Mesh(g,M.brown);roof.position.set(cu,4.9+1.25-R,-9.9);roof.castShadow=true;G.add(roof);
    [[-2.9,-8.3],[2.9,-8.3]].forEach(([u,v])=>box(M.dark,cu+u-.1,cu+u+.1,1.35,5.1,v-.1,v+.1));
    const sign=new T.Mesh(new T.PlaneGeometry(6,1),new T.MeshLambertMaterial({map:canvasTex(768,128,(c,w,h)=>{c.fillStyle='#5b9bd6';c.fillRect(0,0,w,h/2);c.fillStyle='#f3dc4d';c.fillRect(0,h/2,w,h/2);
      c.fillStyle='#b3344a';c.font='italic bold 74px Georgia,serif';c.textAlign='center';c.textBaseline='middle';c.fillText('Ласкаво просимо!',w/2,h/2+4);},false)}));sign.position.set(cu,5.3,-7.62);G.add(sign);
    // дашок над входом у центральну вежу
    box(M.dark,8.7,10.6,4.1,4.25,13.3,16.5);box(M.stone,8.7,10.8,0,.5,13,16.8);box(M.dark,29.6,32,3.9,4.05,-18,-15);
    const W=(u,y,v)=>{const w=toWorld(u-2,v-1.5);return new T.Vector3(w.x,y,w.z);};
    this._entrance=W(cu,6.6,-8);this._gym=W(-6,17,-30);this._main=W(-1.35,9,70);this._yard=W(24,2,14);
  }
  _pitches(){
    const s=this.scene;
    const fenceMat=new THREE.MeshStandardMaterial({color:'#2f8fc4',roughness:.5,metalness:.3});
    const net=new THREE.MeshBasicMaterial({map:meshTex(),transparent:true,depthWrite:false,side:THREE.DoubleSide});
    this.data.pitches.forEach(pt=>{
      const p=pt.p;const soccer=pt.sport==='soccer',basket=pt.sport==='basketball';
      // поле рахуємо як прямокутник: центр, кут, розміри
      const e1=[p[1][0]-p[0][0],p[1][1]-p[0][1]],e2=[p[3][0]-p[0][0],p[3][1]-p[0][1]];
      const L1=Math.hypot(...e1),L2=Math.hypot(...e2);const cx=(p[0][0]+p[2][0])/2,cz=(p[0][1]+p[2][1])/2;
      const long=L1>L2?e1:e2,Ll=Math.max(L1,L2),Ls=Math.min(L1,L2);const ang=-Math.atan2(long[1],long[0]);
      const tex=lineTex(soccer?'#3f8f4a':basket?'#8ea6b8':'#e0a868',(g,w,h)=>{
        if(soccer){for(let i=0;i<10;i++){g.fillStyle=i%2?'rgba(255,255,255,.05)':'rgba(0,0,0,.05)';g.fillRect(i*w/10,0,w/10,h);}}
        g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=8;g.strokeRect(30,30,w-60,h-60);
        g.beginPath();g.moveTo(w/2,30);g.lineTo(w/2,h-30);g.stroke();g.beginPath();g.arc(w/2,h/2,h*.17,0,7);g.stroke();
        if(basket){g.beginPath();g.arc(30,h/2,h*.42,-1.3,1.3);g.stroke();g.beginPath();g.arc(w-30,h/2,h*.42,Math.PI-1.3,Math.PI+1.3);g.stroke();}
        if(soccer){g.strokeRect(30,h*.25,w*.14,h*.5);g.strokeRect(w-30-w*.14,h*.25,w*.14,h*.5);}
      });
      const f=new THREE.Mesh(new THREE.PlaneGeometry(Ll,Ls),new THREE.MeshLambertMaterial({map:tex}));f.rotation.x=-Math.PI/2;f.rotation.z=ang;f.position.set(cx,.12,cz);f.receiveShadow=true;s.add(f);
      // огорожа з синіх стовпів і сітки
      const fh=soccer?5:4;const corners=[[-Ll/2-1,-Ls/2-1],[Ll/2+1,-Ls/2-1],[Ll/2+1,Ls/2+1],[-Ll/2-1,Ls/2+1]];
      const grp=new THREE.Group();grp.position.set(cx,0,cz);grp.rotation.y=ang;
      for(let i=0;i<4;i++){const a=corners[i],b=corners[(i+1)%4];const L=Math.hypot(b[0]-a[0],b[1]-a[1]);const n=Math.ceil(L/3);
        for(let k=0;k<=n;k++){const t=k/n;const post=new THREE.Mesh(new THREE.BoxGeometry(.14,fh,.14),fenceMat);post.position.set(a[0]+(b[0]-a[0])*t,fh/2,a[1]+(b[1]-a[1])*t);post.castShadow=true;grp.add(post);}
        const rail=new THREE.Mesh(new THREE.BoxGeometry(L,.12,.12),fenceMat);rail.position.set((a[0]+b[0])/2,fh,(a[1]+b[1])/2);rail.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);grp.add(rail);
        const nt=net.clone();nt.map=net.map.clone();nt.map.needsUpdate=true;nt.map.repeat.set(L/.5,fh/.5);
        const m=new THREE.Mesh(new THREE.PlaneGeometry(L,fh),nt);m.position.set((a[0]+b[0])/2,fh/2,(a[1]+b[1])/2);m.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);grp.add(m);}
      if(soccer){[-1,1].forEach(sd=>{const goal=new THREE.Group();const w=new THREE.MeshStandardMaterial({color:'#ffffff'});
        [[0,1.1,-1.6],[0,1.1,1.6]].forEach(([x,y,z])=>{const pp=new THREE.Mesh(new THREE.BoxGeometry(.1,2.2,.1),w);pp.position.set(x,y,z);goal.add(pp);});
        const cb=new THREE.Mesh(new THREE.BoxGeometry(.1,.1,3.3),w);cb.position.y=2.2;goal.add(cb);goal.position.set(sd*(Ll/2-.6),0,0);grp.add(goal);});}
      if(basket){[-1,1].forEach(sd=>{const st=new THREE.Mesh(new THREE.BoxGeometry(.15,3.3,.15),fenceMat);st.position.set(sd*(Ll/2-.4),1.65,0);grp.add(st);
        const bd=new THREE.Mesh(new THREE.BoxGeometry(.08,1.05,1.8),this.M.white);bd.position.set(sd*(Ll/2-.9),3.3,0);grp.add(bd);});}
      s.add(grp);
      this['_'+(pt.sport||'court')]=new THREE.Vector3(cx,fh+2,cz);
    });
  }
  _trees(){
    const d=this.data,s=this.scene;const pts=[];
    const ok=(x,z,clear)=>pointIn(d.grounds,x,z)&&this.foot.every(f=>!pointIn(f,x,z)&&distPoly(f,x,z)>clear)&&!this.paved(x,z,2)
      &&!d.pitches.some(p=>pointIn(p.p,x,z)||distPoly(p.p,x,z)<3);
    // алея вздовж огорожі
    const g=d.grounds;for(let i=0;i<g.length;i++){const a=g[i],b=g[(i+1)%g.length];const L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L;const sg=area(g)>0?-1:1;
      for(let t=6;t<L-6;t+=8.5){const x=a[0]+(b[0]-a[0])*t/L+nx*5*sg,z=a[1]+(b[1]-a[1])*t/L+nz*5*sg;if(ok(x,z,9)&&!(z>66&&x>-45))pts.push([x,z,.9]);}}
    // окремі дерева на газонах
    let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
    for(let i=0;i<500&&pts.length<120;i++){const x=-110+rnd()*250,z=-115+rnd()*230;if(ok(x,z,10)&&!(z>62&&x>-45&&x<58)&&pts.every(p=>Math.hypot(p[0]-x,p[1]-z)>7))pts.push([x,z,.8+rnd()*.5]);}
    // тополі біля майданчиків (видно на панорамі)
    [[48,42],[51,46],[99,-4]].forEach(([x,z])=>pts.push([x,z,-1]));
    const trunkG=new THREE.CylinderGeometry(.22,.35,1,6);trunkG.translate(0,.5,0);
    const crownG=new THREE.IcosahedronGeometry(1,1);
    const trunkM=new THREE.MeshStandardMaterial({color:'#6b5341',roughness:1});
    const crownM=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.95,flatShading:true});
    const n=pts.length;const trunks=new THREE.InstancedMesh(trunkG,trunkM,n),crowns=new THREE.InstancedMesh(crownG,crownM,n*3);
    trunks.castShadow=crowns.castShadow=true;crowns.receiveShadow=true;
    const o=new THREE.Object3D(),col=new THREE.Color();let ci=0;
    pts.forEach(([x,z,k],i)=>{
      const poplar=k<0;const sc=poplar?1.1:k;const th=poplar?3:2.6*sc;
      o.position.set(x,0,z);o.rotation.set(0,rnd()*6,0);o.scale.set(1,th,1);o.updateMatrix();trunks.setMatrixAt(i,o.matrix);
      for(let j=0;j<3;j++){
        const r=poplar?2.2:(2.4+rnd()*1.2)*sc;o.position.set(x+(rnd()-.5)*2.2*sc,th+(poplar?6+j*4:r*.8+j*1.1*sc),z+(rnd()-.5)*2.2*sc);
        o.scale.set(r,poplar?r*2.2:r*(.85+rnd()*.25),r);o.rotation.set(poplar?0:rnd(),rnd()*3,poplar?0:rnd());o.updateMatrix();crowns.setMatrixAt(ci,o.matrix);
        col.setHSL(.24+rnd()*.07,.36+rnd()*.12,.42+rnd()*.12).convertSRGBToLinear();crowns.setColorAt(ci++,col);}
    });
    s.add(trunks,crowns);
    const bush=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:'#5d8a4e',flatShading:true,roughness:1}),120);bush.castShadow=true;
    let bi=0;const put=(u,v,r=1)=>{if(bi>=120)return;const w=toWorld(u,v);o.position.set(w.x,.45*r,w.z);o.scale.set(r*1.4,r*.75,r);o.rotation.set(0,rnd()*6,0);o.updateMatrix();bush.setMatrixAt(bi++,o.matrix);};
    // клумби вздовж фасадів, ялівець біля подвір'я, живопліт уздовж вулиці
    [[8,2],[8.4,4.6],[8.2,10],[8.4,18],[8.6,20.6],[8.2,25],[30,-12],[31.5,-9.5],[29,-5.5],[27,-4.6],[15,62.6],[19,62.8],[23,62.6],[27,62.8],[-19,62.4],[-24,62.6],[-29,62.4],[32,50],[32.2,55],[32,59]].forEach(([u,v])=>put(u,v,.8+rnd()*.5));
    for(let i=0;i<14;i++)put(43+rnd()*4,-4+i*1.9,1.2+rnd()*.7);
    for(let u=-33;u<34;u+=1.9)if(Math.abs(u+1.4)>3.4)put(u,78.6,.85);
    bush.count=bi;s.add(bush);
  }
  _houses(){
    const s=this.scene;const wall=new THREE.MeshLambertMaterial({color:'#e6dfd0'}),roof=new THREE.MeshLambertMaterial({color:'#a8705c'});
    this.data.houses.forEach((h,i)=>{if(h.length<3)return;const hgt=5.5+(i%3);
      const g=new THREE.ExtrudeGeometry(shapeOf(h),{depth:hgt,bevelEnabled:false});g.rotateX(-Math.PI/2);
      const m=new THREE.Mesh(g,wall);m.castShadow=m.receiveShadow=true;this.scene.add(m);
      const r=flat(h,hgt+.02,roof);this.scene.add(r);});
  }
  _fence(){
    const g=this.data.grounds;const mat=new THREE.MeshStandardMaterial({color:'#4b5a50',roughness:.8});
    for(let i=0;i<g.length;i++){const a=g[i],b=g[(i+1)%g.length];const L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const m=new THREE.Mesh(new THREE.BoxGeometry(L,1.8,.06),new THREE.MeshBasicMaterial({map:meshTex(),transparent:true,depthWrite:false}));
      m.material.map.repeat.set(L/.25,1.8/.25);m.position.set((a[0]+b[0])/2,.9,(a[1]+b[1])/2);m.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);this.scene.add(m);
      const top=new THREE.Mesh(new THREE.BoxGeometry(L,.08,.08),mat);top.position.set(m.position.x,1.8,m.position.z);top.rotation.y=m.rotation.y;this.scene.add(top);}
  }
  addLabel(text,pos,onClick){
    const el=document.createElement('button');el.className='mlabel';el.innerHTML=`<i></i><span>${text}</span>`;el.onclick=onClick;this.wrap.appendChild(el);
    this.labels.push({el,pos});return el;
  }
  resize(){const w=this.wrap.clientWidth,h=this.wrap.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);this.renderer.domElement.style.width=w+'px';this.renderer.domElement.style.height=h+'px';
    this._need=true;this.camera.aspect=w/h;this.camera.fov=w<700?42:32;this.camera.updateProjectionMatrix();}
  zoom(k){const c=this.controls,cam=this.camera;const v=cam.position.clone().sub(c.target);const L=Math.max(c.minDistance,Math.min(c.maxDistance,v.length()*k));
    const from=v.length(),t0=performance.now();const anim=()=>{const e=Math.min(1,(performance.now()-t0)/350);v.setLength(from+(L-from)*(1-Math.pow(1-e,3)));cam.position.copy(c.target).add(v);this._need=true;this._loop();if(e<1)requestAnimationFrame(anim);};anim();}
  // підписи не налазять один на одного: ближча мітка важливіша, біля правого краю підпис стає ліворуч
  _declutter(w){
    const on=this.labels.filter(l=>l.vis).sort((a,b)=>a.z-b.z),busy=on.map(l=>({l,a:l.x-15,b:l.x+15,t:l.y-15,d:l.y+15}));
    on.forEach(l=>{const s=l.el.lastChild,m=l.mini?6:0;l.w=s.offsetWidth||l.w||90;
      const free=(a,b)=>a>=4&&b<=w-4&&busy.every(o=>o.l===l||b+m<o.a||a-m>o.b||l.y+15+m<o.t||l.y-15-m>o.d);
      const R=[l.x+22,l.x+22+l.w],L=[l.x-22-l.w,l.x-22];const order=l.left?[L,R]:[R,L];const pick=order.find(q=>free(...q));
      l.mini=!pick;if(pick){l.left=pick===L;busy.push({l,a:pick[0],b:pick[1],t:l.y-15,d:l.y+15});}
      l.el.classList.toggle('mini',l.mini);l.el.classList.toggle('left',!!l.left);s.style.transform=l.left?`translateX(${-(l.w+44)}px)`:'';});
  }
  _loop(){
    if(this._raf)return;
    const tick=t=>{this._raf=0;if(!this.visible||document.hidden)return;
      this.controls.update();
      const live=this.controls.autoRotate||this._need||!this.opt.lowPower;this._need=false;
      if(!live){this._idleFrames=(this._idleFrames||0)+1;if(this._idleFrames>20){this._raf=0;return;}}else this._idleFrames=0;
      // прапор майорить
      if(this.flag){const a=this.flag.geometry.attributes.position,b=this._flagBase;for(let i=0;i<a.count;i++){const x=b[i*3];a.array[i*3+2]=Math.sin(x*1.6-t*.004)*.18*(x/3);}a.needsUpdate=true;}
      this.renderer.render(this.scene,this.camera);
      const w=this.wrap.clientWidth,h=this.wrap.clientHeight;const v=new THREE.Vector3();
      for(const l of this.labels){v.copy(l.pos).project(this.camera);const vis=v.z<1&&Math.abs(v.x)<1.05&&Math.abs(v.y)<1.05;
        l.x=(v.x+1)/2*w;l.y=(1-v.y)/2*h;l.z=v.z;l.vis=vis;
        l.el.style.transform=`translate(${l.x}px,${l.y}px)`;l.el.classList.toggle('on',vis);}
      this._declutter(w);
      this._raf=requestAnimationFrame(tick);};
    this._raf=requestAnimationFrame(tick);
  }
}
window.SchoolModel=SchoolModel;
})();
