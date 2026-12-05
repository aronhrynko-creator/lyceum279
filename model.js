// 3D-модель ліцею за контурами з OpenStreetMap (school-map.json) і кольорами з панорам.
// x — схід, z — південь, 1 одиниця = 1 метр.
(function(){
const FLOOR=4.0, FLOORS=4, H=FLOOR*FLOORS+.6;

function canvasTex(w,h,draw,repeat=true){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;
  if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;}return t;
}
// модуль фасаду: одне вікно на один поверх (3.3 × 3.6 м)
function facadeTex(wall,accent){
  return canvasTex(256,256,(g,w,h)=>{
    g.fillStyle=wall;g.fillRect(0,0,w,h);
    // легка фактура штукатурки
    for(let i=0;i<900;i++){g.fillStyle=`rgba(${Math.random()<.5?'255,255,255':'0,0,0'},${Math.random()*.035})`;g.fillRect(Math.random()*w,Math.random()*h,2,2);}
    if(accent){g.fillStyle=accent;g.fillRect(0,h*.06,w,h*.03);}
    const x0=w*.17,x1=w*.83,y0=h*.2,y1=h*.78;
    g.fillStyle='#f7f5ef';g.fillRect(x0-6,y0-6,x1-x0+12,y1-y0+12);          // рама
    const gr=g.createLinearGradient(0,y0,0,y1);gr.addColorStop(0,'#9fb9cf');gr.addColorStop(.55,'#6f8ea8');gr.addColorStop(1,'#56728a');
    g.fillStyle=gr;g.fillRect(x0,y0,x1-x0,y1-y0);                              // скло
    g.fillStyle='rgba(255,255,255,.22)';g.beginPath();g.moveTo(x0,y0);g.lineTo(x0+(x1-x0)*.45,y0);g.lineTo(x0,y0+(y1-y0)*.6);g.fill();
    g.fillStyle='#f7f5ef';g.fillRect((x0+x1)/2-3,y0,6,y1-y0);g.fillRect(x0,y0+(y1-y0)*.32,x1-x0,5);// імпости
    g.fillStyle='#e9e4d8';g.fillRect(x0-10,y1+6,x1-x0+20,7);                 // підвіконня
  });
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

class SchoolModel{
  constructor(wrap,data,opt={}){
    this.wrap=wrap;this.data=data;this.opt=opt;
    const r=this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    r.setPixelRatio(Math.min(devicePixelRatio,opt.maxDpr||2));r.outputEncoding=THREE.sRGBEncoding;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=.82;
    r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;
    wrap.prepend(r.domElement);
    const s=this.scene=new THREE.Scene();s.background=new THREE.Color('#cfe3f2');s.fog=new THREE.Fog('#cfe3f2',420,1100);
    const cam=this.camera=new THREE.PerspectiveCamera(32,1,1,2000);
    this._lights();this._build();
    const c=this.controls=new THREE.OrbitControls(cam,r.domElement);
    c.target.set(10,0,0);c.enableDamping=true;c.dampingFactor=.07;c.minDistance=55;c.maxDistance=360;c.maxPolarAngle=1.38;c.minPolarAngle=.25;
    c.enablePan=false;c.enableZoom=!!opt.zoom;c.autoRotate=true;c.autoRotateSpeed=.55;c.rotateSpeed=.6;
    cam.position.set(150,78,150);c.update();
    c.addEventListener('change',()=>this._need=true);c.addEventListener('start',()=>{c.autoRotate=false;clearTimeout(this._ar);this._loop();});
    c.addEventListener('end',()=>{if(!opt.noAutoResume)this._ar=setTimeout(()=>{c.autoRotate=true;this._loop();},5000);});
    this.labels=[];this.visible=true;
    new ResizeObserver(()=>this.resize()).observe(wrap);this.resize();
    new IntersectionObserver(e=>{this.visible=e[0].isIntersecting;if(this.visible)this._loop();}).observe(wrap);
    this._loop();
  }
  _lights(){
    const s=this.scene;s.add(new THREE.HemisphereLight('#dfeeff','#7a7a5a',.55));
    const sun=this.sun=new THREE.DirectionalLight('#fff1d6',1.9);sun.position.set(-120,190,140);sun.castShadow=true;
    const sc=sun.shadow.camera;sc.left=-190;sc.right=190;sc.top=190;sc.bottom=-190;sc.near=10;sc.far=600;
    sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.0004;sun.shadow.normalBias=.6;s.add(sun);s.add(sun.target);
  }
  _build(){
    const d=this.data,s=this.scene;
    // земля
    const ground=new THREE.Mesh(new THREE.CircleGeometry(900,64),new THREE.MeshLambertMaterial({color:'#9fb57c'}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;s.add(ground);
    const lawn=new THREE.MeshLambertMaterial({map:lineTex('#7fae55',(g,w,h)=>{for(let i=0;i<9000;i++){g.fillStyle=`rgba(${Math.random()<.5?'40,80,20':'190,220,120'},.12)`;g.fillRect(Math.random()*w,Math.random()*h,4,4);}})});
    lawn.map.wrapS=lawn.map.wrapT=THREE.RepeatWrapping;
    const gm=flat(d.grounds,.04,lawn);const uvs=gm.geometry.attributes.uv;for(let i=0;i<uvs.count;i++)uvs.setXY(i,uvs.getX(i)/40,uvs.getY(i)/40);s.add(gm);
    // асфальт: подвір'я між корпусом і майданчиками + смуга навколо будівлі
    const asph=new THREE.MeshLambertMaterial({color:'#b9b6ae'});
    const yard=[[18,-44],[60,-36],[64,40],[20,48]];s.add(flat(yard,.08,asph));
    const apron=new THREE.Mesh(new THREE.ShapeGeometry(shapeOf(d.school)),asph);// трохи ширше за будівлю
    const sp=new THREE.Shape();// розширений контур: просто масштабуємо від центру
    const cx=d.school.reduce((a,p)=>a+p[0],0)/d.school.length,cz=d.school.reduce((a,p)=>a+p[1],0)/d.school.length;
    // дороги та доріжки
    const roadMat=new THREE.MeshLambertMaterial({color:'#9c9a94'}),walkMat=new THREE.MeshLambertMaterial({color:'#c9c3b5'});
    d.roads.forEach(r=>{for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1];const L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const m=new THREE.Mesh(new THREE.PlaneGeometry(L+r.w*.5,r.w),r.w>3?roadMat:walkMat);m.rotation.x=-Math.PI/2;m.rotation.z=-Math.atan2(b[1]-a[1],b[0]-a[0]);
      m.position.set((a[0]+b[0])/2,.06+(r.w>5?.01:0),(a[1]+b[1])/2);m.receiveShadow=true;s.add(m);}});
    this._school();this._pitches();this._trees();this._houses();this._fence();this._details();
  }
  _school(){
    const d=this.data,s=this.scene;
    const yellow=facadeTex('#e7a84a','#f0c06a'),cream=facadeTex('#f0dcb0','#e7a84a');
    [yellow,cream].forEach(t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;});
    const mats=[new THREE.MeshStandardMaterial({map:cream,roughness:.9,side:THREE.DoubleSide}),new THREE.MeshStandardMaterial({map:yellow,roughness:.9,side:THREE.DoubleSide})];
    const p=d.school;const ccw=area(p)>0;const grp=new THREE.Group();
    p.forEach((a,i)=>{const b=p[(i+1)%p.length];const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.3)return;
      // довгі стіни кремові, короткі й торці — жовті (як на фото)
      const mat=mats[L>24?0:1];
      const pts=ccw?[a,b]:[b,a];
      const g=new THREE.BufferGeometry();const dx=b[0]-a[0],dz=b[1]-a[1];let nx=dz/L,nz=-dx/L;if(!ccw){nx=-nx;nz=-nz;}
      const mods=Math.max(1,Math.round(L/3.3));const y0=1.0,y1=H;
      g.setAttribute('position',new THREE.Float32BufferAttribute([a[0],y0,a[1],b[0],y0,b[1],b[0],y1,b[1],a[0],y1,a[1]],3));
      g.setAttribute('normal',new THREE.Float32BufferAttribute([nx,0,nz,nx,0,nz,nx,0,nz,nx,0,nz],3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,mods,0,mods,(y1-y0)/FLOOR,0,(y1-y0)/FLOOR],3===3?2:2));
      g.setIndex(ccw?[0,1,2,0,2,3]:[0,2,1,0,3,2]);
      const m=new THREE.Mesh(g,mat);m.castShadow=m.receiveShadow=true;grp.add(m);
      // цоколь з каменю
      const pl=new THREE.Mesh(new THREE.BoxGeometry(L+.4,1.0,.5),this._stone||(this._stone=new THREE.MeshStandardMaterial({color:'#8b7f74',roughness:1})));
      pl.position.set((a[0]+b[0])/2+nx*.1,.5,(a[1]+b[1])/2+nz*.1);pl.rotation.y=-Math.atan2(dz,dx);pl.castShadow=pl.receiveShadow=true;grp.add(pl);
      // білий карниз
      const co=new THREE.Mesh(new THREE.BoxGeometry(L+.6,.55,.6),this._white||(this._white=new THREE.MeshStandardMaterial({color:'#f4f1ea',roughness:.7})));
      co.position.set((a[0]+b[0])/2+nx*.15,H+.1,(a[1]+b[1])/2+nz*.15);co.rotation.y=-Math.atan2(dz,dx);co.castShadow=true;grp.add(co);
    });
    // дах
    const roof=flat(p,H-.05,new THREE.MeshStandardMaterial({map:lineTex('#5d6066',(g,w,h)=>{for(let i=0;i<30000;i++){g.fillStyle=`rgba(${Math.random()<.5?'255,255,255':'0,0,0'},.08)`;g.fillRect(Math.random()*w,Math.random()*h,2,2);}}),roughness:1}));roof.castShadow=true;grp.add(roof);
    // невеликі надбудови на даху (виходи, вентиляція)
    [[0,-25],[5,20],[22,55],[20,-55]].forEach(([x,z])=>{const b=new THREE.Mesh(new THREE.BoxGeometry(5,2.4,4),this._white);b.position.set(x,H+1.2,z);b.castShadow=true;grp.add(b);});
    s.add(grp);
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
      const tex=lineTex(soccer?'#3f9a4f':basket?'#c9694a':'#d48a52',(g,w,h)=>{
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
        const bd=new THREE.Mesh(new THREE.BoxGeometry(.08,1.05,1.8),this._white);bd.position.set(sd*(Ll/2-.9),3.3,0);grp.add(bd);});}
      s.add(grp);
      this['_'+(pt.sport||'court')]=new THREE.Vector3(cx,fh+2,cz);
    });
  }
  _trees(){
    const d=this.data,s=this.scene;const pts=[];
    const ok=(x,z,clear)=>pointIn(d.grounds,x,z)&&distPoly(d.school,x,z)>clear&&!pointIn(d.school,x,z)
      &&!d.pitches.some(p=>pointIn(p.p,x,z)||distPoly(p.p,x,z)<3)&&!(x>16&&x<62&&z>-42&&z<46);
    // алея вздовж огорожі
    const g=d.grounds;for(let i=0;i<g.length;i++){const a=g[i],b=g[(i+1)%g.length];const L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L;const sg=area(g)>0?-1:1;
      for(let t=6;t<L-6;t+=8.5){const x=a[0]+(b[0]-a[0])*t/L+nx*5*sg,z=a[1]+(b[1]-a[1])*t/L+nz*5*sg;if(ok(x,z,9))pts.push([x,z,1]);}}
    // окремі дерева на газонах
    let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
    for(let i=0;i<500&&pts.length<170;i++){const x=-110+rnd()*250,z=-115+rnd()*230;if(ok(x,z,10)&&pts.every(p=>Math.hypot(p[0]-x,p[1]-z)>7))pts.push([x,z,.8+rnd()*.5]);}
    // тополі біля майданчиків (видно на панорамі)
    [[96,-2],[100,-12],[58,-48]].forEach(([x,z])=>pts.push([x,z,-1]));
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
        o.scale.set(r,poplar?r*2.2:r*(.85+rnd()*.25),r);o.rotation.set(rnd(),rnd(),rnd());o.updateMatrix();crowns.setMatrixAt(ci,o.matrix);
        col.setHSL(.24+rnd()*.07,.42+rnd()*.15,.3+rnd()*.12);crowns.setColorAt(ci++,col);}
    });
    s.add(trunks,crowns);
    // ялівці біля будівлі
    const bush=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:'#2c5733',flatShading:true,roughness:1}),120);bush.castShadow=true;
    let bi=0;const p=d.school;const ccw=area(p)>0;
    for(let i=0;i<p.length&&bi<120;i++){const a=p[i],b=p[(i+1)%p.length];const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<10)continue;
      let nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L;if(!ccw){nx=-nx;nz=-nz;}
      for(let t=3;t<L-3&&bi<120;t+=4+rnd()*5){if(rnd()<.45)continue;o.position.set(a[0]+(b[0]-a[0])*t/L+nx*2.6,.5,a[1]+(b[1]-a[1])*t/L+nz*2.6);
        const r=1+rnd()*.8;o.scale.set(r*1.5,r*.7,r);o.rotation.set(0,rnd()*6,0);o.updateMatrix();bush.setMatrixAt(bi++,o.matrix);}}
    bush.count=bi;s.add(bush);
  }
  _houses(){
    const s=this.scene;const wall=new THREE.MeshLambertMaterial({color:'#dcd6ca'}),roof=new THREE.MeshLambertMaterial({color:'#8a6f63'});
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
  _details(){
    const s=this.scene;
    // навіс над входом до початкової школи (на східному фасаді, біля подвір'я)
    const ent=new THREE.Group();const brown=new THREE.MeshStandardMaterial({color:'#7a4a32',roughness:.6});
    // козирок: похилий дах на двох стовпах, сходи, вивіска «Ласкаво просимо»; локальна вісь +x дивиться від стіни
    const roofM=new THREE.MeshStandardMaterial({color:'#8c5a3c',roughness:.5});
    const cp=new THREE.Mesh(new THREE.BoxGeometry(6.4,.25,8),roofM);cp.position.set(3.2,4.3,0);cp.rotation.z=-.12;cp.castShadow=true;ent.add(cp);
    [[6,-3.6],[6,3.6]].forEach(([x,z])=>{const c=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,4,10),brown);c.position.set(x,2,z);c.castShadow=true;ent.add(c);});
    const stoneM=new THREE.MeshStandardMaterial({color:'#9a7d6c',roughness:1});
    for(let i=0;i<5;i++){const st=new THREE.Mesh(new THREE.BoxGeometry(6.6-i*1.1,.2,7.2),stoneM);st.position.set((6.6-i*1.1)/2,.1+i*.2,0);st.receiveShadow=st.castShadow=true;ent.add(st);}
    const ramp=new THREE.Mesh(new THREE.BoxGeometry(1.6,.6,9),stoneM);ramp.position.set(.8,.3,8.5);ent.add(ramp);
    const sign=new THREE.Mesh(new THREE.BoxGeometry(.1,.8,4.6),new THREE.MeshStandardMaterial({map:canvasTex(512,90,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#3d7fe0');gr.addColorStop(1,'#f5d33c');g.fillStyle=gr;g.fillRect(0,0,w,h);
      g.fillStyle='#fff';g.font='bold 52px Geologica,sans-serif';g.textAlign='center';g.fillText('ЛАСКАВО ПРОСИМО',w/2,64);},false)}));
    sign.position.set(6.1,4.9,0);sign.rotation.y=Math.PI/2;ent.add(sign);
    // ставимо на східну стіну центрального корпусу
    const sp=this.data.school,ccw=area(sp)>0;const ia=sp.findIndex(q=>q[0]===14&&q[1]===42.3);const A=sp[ia>=0?ia:10],B=sp[(ia>=0?ia:10)+1];
    const L=Math.hypot(B[0]-A[0],B[1]-A[1]);let nx=(B[1]-A[1])/L,nz=-(B[0]-A[0])/L;if(!ccw){nx=-nx;nz=-nz;}
    const ex=A[0]+(B[0]-A[0])*.25,ez=A[1]+(B[1]-A[1])*.25;
    ent.position.set(ex+nx*.3,0,ez+nz*.3);ent.rotation.y=-Math.atan2(nz,nx);s.add(ent);this._entrance=new THREE.Vector3(ex+nx*4,6,ez+nz*4);
    // флагшток
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.08,.1,11,8),new THREE.MeshStandardMaterial({color:'#c7ccd2',metalness:.6,roughness:.3}));pole.position.set(26,5.5,6);s.add(pole);
    const flag=this.flag=new THREE.Mesh(new THREE.PlaneGeometry(3,2,12,4),new THREE.MeshStandardMaterial({side:THREE.DoubleSide,map:canvasTex(64,64,(g,w,h)=>{g.fillStyle='#1f63d6';g.fillRect(0,0,w,h/2);g.fillStyle='#ffd400';g.fillRect(0,h/2,w,h/2);},false)}));
    flag.geometry.translate(1.5,0,0);flag.position.set(26.08,9.9,6);flag.castShadow=true;s.add(flag);this._flagBase=flag.geometry.attributes.position.array.slice();
    // лави та ліхтарі на подвір'ї
    const lampM=new THREE.MeshStandardMaterial({color:'#3a3f45'});
    [[30,-30],[30,-10],[30,15],[30,38],[52,-30],[52,38]].forEach(([x,z])=>{const l=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,4.5,6),lampM);l.position.set(x,2.25,z);l.castShadow=true;s.add(l);
      const hd=new THREE.Mesh(new THREE.SphereGeometry(.28,10,8),new THREE.MeshStandardMaterial({color:'#fff6d8',emissive:'#fff1c4',emissiveIntensity:.4}));hd.position.set(x,4.6,z);s.add(hd);});
    this._gym=new THREE.Vector3(5,H+4,-55);this._yard=new THREE.Vector3(40,3,0);
  }
  addLabel(text,pos,onClick){
    const el=document.createElement('button');el.className='mlabel';el.innerHTML=`<i></i><span>${text}</span>`;el.onclick=onClick;this.wrap.appendChild(el);
    this.labels.push({el,pos});return el;
  }
  resize(){const w=this.wrap.clientWidth,h=this.wrap.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);this.renderer.domElement.style.width=w+'px';this.renderer.domElement.style.height=h+'px';
    this._need=true;this.camera.aspect=w/h;this.camera.fov=w<700?42:32;this.camera.updateProjectionMatrix();}
  zoom(k){const c=this.controls,cam=this.camera;const v=cam.position.clone().sub(c.target);const L=Math.max(c.minDistance,Math.min(c.maxDistance,v.length()*k));
    const from=v.length(),t0=performance.now();const anim=()=>{const e=Math.min(1,(performance.now()-t0)/350);v.setLength(from+(L-from)*(1-Math.pow(1-e,3)));cam.position.copy(c.target).add(v);this._need=true;this._loop();if(e<1)requestAnimationFrame(anim);};anim();}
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
        l.el.style.transform=`translate(${(v.x+1)/2*w}px,${(1-v.y)/2*h}px)`;l.el.classList.toggle('on',vis);}
      this._raf=requestAnimationFrame(tick);};
    this._raf=requestAnimationFrame(tick);
  }
}
window.SchoolModel=SchoolModel;
})();
