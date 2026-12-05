// Простий 360°-переглядач кубічних панорам на WebGL2.
// Вміє: тягнути мишкою/пальцем, інерцію, автоповорот, зум, «маленьку планету» на вході, мітки (hotspots).
(function(){
const VS=`#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p;gl_Position=vec4(p,0.,1.);}`;
const FS=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;
uniform samplerCube tex;uniform float yaw,pitch,ftan,aspect,dist,fade;
void main(){
  vec3 v=normalize(vec3(uv.x*aspect*ftan,uv.y*ftan,-1.));
  vec3 C=vec3(0.,0.,dist);float b=dot(C,v),c=dot(C,C)-1.;float t=-b+sqrt(max(b*b-c,0.));
  vec3 q=C+t*v;
  float cp=cos(pitch),sp=sin(pitch);q=vec3(q.x,q.y*cp-q.z*sp,q.y*sp+q.z*cp);
  float cy=cos(yaw),sy=sin(yaw);q=vec3(q.x*cy-q.z*sy,q.y,q.x*sy+q.z*cy);
  vec3 col=texture(tex,vec3(-q.x,q.y,q.z)).rgb;
  col=pow(col,vec3(.9));float l=dot(col,vec3(.299,.587,.114));col=mix(vec3(l),col,1.18);col*=vec3(1.04,1.01,.95);
  o=vec4(mix(col,vec3(.067,.086,.227),fade),1.);
}`;
const FACES=['l','r','u','d','b','f'];// +X -X +Y -Y +Z -Z
const D2R=Math.PI/180;

class Pano{
  constructor(canvas,opt={}){
    this.c=canvas;this.opt=opt;
    const gl=this.gl=canvas.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:false});
    if(!gl){this.failed=true;return;}
    const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(x));return x;};
    const pr=this.pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    this.u={};['yaw','pitch','ftan','aspect','dist','fade'].forEach(n=>this.u[n]=gl.getUniformLocation(pr,n));
    this.tex=null;
    this.yaw=(opt.yaw||0)*D2R;this.pitch=(opt.pitch||0)*D2R;this.fov=opt.fov||75;this.dist=0;this.fade=0;
    this.vy=0;this.vp=0;this.auto=opt.autoRotate||0;this.idle=0;this.hot=[];this.visible=true;
    this.minFov=opt.minFov||35;this.maxFov=opt.maxFov||100;
    this._bind();this._resize();
    new ResizeObserver(()=>this._resize()).observe(canvas);
    new IntersectionObserver(e=>{this.visible=e[0].isIntersecting;if(this.visible)this._kick();},{threshold:0}).observe(canvas);
    this._t=performance.now();this._raf=0;this._kick();
  }
  _resize(){const d=Math.min(devicePixelRatio||1,this.opt.maxDpr||2);const w=Math.round(this.c.clientWidth*d),h=Math.round(this.c.clientHeight*d);
    if(w&&h&&(this.c.width!==w||this.c.height!==h)){this.c.width=w;this.c.height=h;}this.dirty=true;this._kick();}
  async load(base,size){
    // спершу маленька версія, потім велика
    const max=this.gl.getParameter(this.gl.MAX_CUBE_MAP_TEXTURE_SIZE);
    const want=Math.min(size,max);
    const seq=want>1024?[1024,want]:[want];
    const token=this._token=Symbol();
    for(let i=0;i<seq.length;i++){
      const imgs=await Promise.all(FACES.map(f=>new Promise((res,rej)=>{const im=new Image();im.decoding='async';im.onload=()=>res(im);im.onerror=rej;im.src=`${base}-${seq[i]}-${f}.jpg`;})));
      if(token!==this._token)return;
      this._upload(imgs);
      if(i===0&&this.onfirst){this.onfirst();}
    }
    if(this.onready)this.onready();
  }
  _upload(imgs){
    const gl=this.gl;const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_CUBE_MAP,t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    imgs.forEach((im,i)=>gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im));
    gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(this.tex)gl.deleteTexture(this.tex);this.tex=t;this.dirty=true;this._kick();
  }
  _bind(){
    const c=this.c;let down=null,last=null,pts=new Map(),pinch0=0,fov0=0;
    c.style.touchAction=this.opt.touchAction||'pan-y';
    let mode=null,sv=0,sl=null,mom=0;const scrollMode=this.opt.scrollPass&&('ontouchstart' in window);
    if(scrollMode)c.style.touchAction='none';
    c.addEventListener('pointerdown',e=>{cancelAnimationFrame(mom);mode=null;sv=0;sl={y:e.clientY,t:performance.now()};pts.set(e.pointerId,e);if(pts.size===2){const[a,b]=[...pts.values()];pinch0=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);fov0=this.fov;}
      down={x:e.clientX,y:e.clientY,t:performance.now(),moved:false};last={x:e.clientX,y:e.clientY,t:performance.now()};this.vy=this.vp=0;this.idle=performance.now();try{c.setPointerCapture(e.pointerId);}catch(_){}c.classList.add('grab');});
    c.addEventListener('pointermove',e=>{if(!down)return;pts.set(e.pointerId,e);
      if(pts.size===2){const[a,b]=[...pts.values()];const d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(pinch0)this.setFov(fov0*pinch0/d);return;}
      if(scrollMode&&e.pointerType==='touch'&&pts.size<2){
        const tx=e.clientX-down.x,ty=e.clientY-down.y;
        if(!mode&&Math.hypot(tx,ty)>9)mode=Math.abs(ty)>Math.abs(tx)*1.6?'scroll':'rotate';
        if(!mode)return;
        if(mode==='scroll'){const d=e.clientY-sl.y,now=performance.now();window.scrollBy(0,-d);sv=sv*.6+(-d/Math.max(8,now-sl.t))*.4;sl={y:e.clientY,t:now};last={x:e.clientX,y:e.clientY,t:now};down.moved=true;return;}
      }
      const k=this.fov*D2R/c.clientHeight;const dx=e.clientX-last.x,dy=e.clientY-last.y;
      if(Math.abs(e.clientX-down.x)+Math.abs(e.clientY-down.y)>4)down.moved=true;
      this.yaw-=dx*k;this.pitch+=dy*k;this._clamp();
      const dt=Math.max(8,performance.now()-last.t);const cap=.035;const nvy=Math.max(-cap,Math.min(cap,-dx*k/dt*16)),nvp=Math.max(-cap,Math.min(cap,dy*k/dt*16));this.vy=this.vy*.55+nvy*.45;this.vp=this.vp*.55+nvp*.45;
      last={x:e.clientX,y:e.clientY,t:performance.now()};this.idle=performance.now();this.dirty=true;this._kick();});
    const up=e=>{
      if(mode==='scroll'){this.vy=this.vp=0;let v=sv*16;const go=()=>{if(Math.abs(v)<.5)return;window.scrollBy(0,v);v*=.95;mom=requestAnimationFrame(go);};if(performance.now()-sl.t<90)mom=requestAnimationFrame(go);}
      if(last&&performance.now()-last.t>90){this.vy=0;this.vp=0;}pts.delete(e.pointerId);if(pts.size<2)pinch0=0;if(!pts.size){c.classList.remove('grab');
      if(down&&!down.moved&&this.onpick){const r=c.getBoundingClientRect();this.onpick(this.pick(e.clientX-r.left,e.clientY-r.top));}down=null;this._kick();}};
    c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
    if(this.opt.wheel)c.addEventListener('wheel',e=>{e.preventDefault();this.setFov(this.fov*(1+e.deltaY*.0012));},{passive:false});
  }
  _clamp(){const lim=85*D2R;this.pitch=Math.max(-lim,Math.min(lim,this.pitch));}
  setFov(f){this.fov=Math.max(this.minFov,Math.min(this.maxFov,f));this.dirty=true;this._kick();}
  // напрямок під пікселем → yaw/pitch у градусах (для налаштування міток)
  pick(x,y){const w=this.c.clientWidth,h=this.c.clientHeight;const ft=Math.tan(this.fov*D2R/2),a=w/h;
    let v=[(x/w*2-1)*a*ft,(1-y/h*2)*ft,-1];const n=Math.hypot(...v);v=v.map(q=>q/n);
    const cp=Math.cos(this.pitch),sp=Math.sin(this.pitch);v=[v[0],v[1]*cp-v[2]*sp,v[1]*sp+v[2]*cp];
    const cy=Math.cos(this.yaw),sy=Math.sin(this.yaw);v=[v[0]*cy-v[2]*sy,v[1],v[0]*sy+v[2]*cy];
    return{yaw:+(Math.atan2(v[0],-v[2])/D2R).toFixed(1),pitch:+(Math.asin(v[1])/D2R).toFixed(1)};}
  project(yawDeg,pitchDeg){
    const Y=yawDeg*D2R,P=pitchDeg*D2R;let v=[Math.sin(Y)*Math.cos(P),Math.sin(P),-Math.cos(Y)*Math.cos(P)];
    const cy=Math.cos(-this.yaw),sy=Math.sin(-this.yaw);v=[v[0]*cy-v[2]*sy,v[1],v[0]*sy+v[2]*cy];
    const cp=Math.cos(-this.pitch),sp=Math.sin(-this.pitch);v=[v[0],v[1]*cp-v[2]*sp,v[1]*sp+v[2]*cp];
    if(v[2]>-0.05)return null;const ft=Math.tan(this.fov*D2R/2),a=this.c.clientWidth/this.c.clientHeight;
    return{x:(v[0]/-v[2]/(a*ft)+1)/2*this.c.clientWidth,y:(1-v[1]/-v[2]/ft)/2*this.c.clientHeight};}
  setHotspots(list){this.hot.forEach(h=>h.el.remove());this.hot=list;list.forEach(h=>this.c.parentElement.appendChild(h.el));this.dirty=true;this._kick();}
  lookAt(yawDeg,pitchDeg,fov){this.yaw=yawDeg*D2R;this.pitch=pitchDeg*D2R;if(fov)this.fov=fov;this.dirty=true;this._kick();}
  animate(to,ms,ease=t=>1-Math.pow(1-t,3)){
    const from={yaw:this.yaw/D2R,pitch:this.pitch/D2R,fov:this.fov,dist:this.dist,fade:this.fade};const t0=performance.now();
    return new Promise(res=>{this._anim=now=>{const k=Math.min(1,(now-t0)/ms),e=ease(k);
      for(const key in to){const v=from[key]+(to[key]-from[key])*e;if(key==='yaw')this.yaw=v*D2R;else if(key==='pitch')this.pitch=v*D2R;else this[key]=v;}
      this.dirty=true;if(k>=1){this._anim=null;res();}};this.idle=performance.now();this._kick();});}
  _kick(){if(!this._raf)this._raf=requestAnimationFrame(t=>this._frame(t));}
  _frame(now){
    this._raf=0;const dt=Math.min(64,now-this._t);this._t=now;
    if(this._anim)this._anim(now);
    let moving=!!this._anim;
    if(Math.abs(this.vy)>1e-5||Math.abs(this.vp)>1e-5){this.yaw+=this.vy*dt/16;this.pitch+=this.vp*dt/16;this._clamp();const f=Math.pow(.9,dt/16);this.vy*=f;this.vp*=f;moving=true;this.dirty=true;}
    if(this.auto&&!this._anim&&now-this.idle>3500&&this.visible&&!document.hidden){this.yaw+=this.auto*D2R*dt/1000;this.pitch*=.995;this.dirty=true;moving=true;}
    if(this.dirty&&this.tex&&this.visible){this._draw();this.dirty=false;}
    if(moving&&this.visible)this._kick();
  }
  _draw(){const gl=this.gl,u=this.u;gl.viewport(0,0,this.c.width,this.c.height);
    gl.uniform1f(u.yaw,this.yaw);gl.uniform1f(u.pitch,this.pitch);gl.uniform1f(u.ftan,Math.tan(Math.min(this.fov,170)*D2R/2));
    gl.uniform1f(u.aspect,this.c.width/this.c.height);gl.uniform1f(u.dist,this.dist);gl.uniform1f(u.fade,this.fade);
    gl.drawArrays(gl.TRIANGLES,0,3);
    for(const h of this.hot){const p=this.dist<.05?this.project(h.yaw,h.pitch):null;
      if(p&&p.x>-50&&p.x<this.c.clientWidth+50&&p.y>-50&&p.y<this.c.clientHeight+50){h.el.style.transform=`translate(${p.x}px,${p.y}px)`;h.el.classList.add('on');}
      else h.el.classList.remove('on');}
  }
}
window.Pano=Pano;
})();
