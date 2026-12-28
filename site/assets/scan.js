// Draws the real street scan with plain WebGL. No libraries.
const cv=document.querySelector('#scan'),gl=cv.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:false});
const still=matchMedia('(prefers-reduced-motion: reduce)').matches,small=innerWidth<760;
if(gl)fetch(small?'/assets/scan-small.bin':'/assets/scan.bin').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(start).catch(()=>cv.classList.add('failed'));
else cv.classList.add('failed');
function start(buf){
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o},p=gl.createProgram();
  gl.attachShader(p,sh(gl.VERTEX_SHADER,`attribute vec3 p;attribute float g;uniform vec2 r;uniform vec3 c;uniform vec2 s;uniform float rise,px;varying float v,f;
  void main(){vec3 q=p/200.;q.z*=rise;q.xy=mat2(r.x,r.y,-r.y,r.x)*q.xy;
  float y=q.y+c.x;float z=q.z-c.y;float a=c.z;float d=y*cos(a)-z*sin(a);float u=y*sin(a)+z*cos(a);
  gl_Position=vec4(q.x*s.x,u*s.y,d*1.002-1.,d);gl_PointSize=clamp(px*78./d,1.,px*3.4);v=g;f=smoothstep(60.,150.,d);}`));
  gl.attachShader(p,sh(gl.FRAGMENT_SHADER,`precision mediump float;varying float v,f;uniform float dark;
  void main(){float t=dark>.5?mix(.26,1.,pow(v,.6)):mix(.02,.74,pow(v,1.1));t=mix(t,dark>.5?.05:.93,f*.8);gl_FragColor=vec4(vec3(t),1.);}`));
  gl.linkProgram(p);gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,buf,gl.STATIC_DRAW);
  const at=(n,s,t,nm,o)=>{const l=gl.getAttribLocation(p,n);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,t,nm,8,o)};
  at('p',3,gl.SHORT,false,0);at('g',1,gl.UNSIGNED_BYTE,true,6);gl.enable(gl.DEPTH_TEST);
  const U=n=>gl.getUniformLocation(p,n),n=buf.byteLength/8;
  let yaw=3.6,pitch=.36,dist=78,rise=still?1:0,t0=0,last=0,drag=null,seen=true,idle=true;
  function draw(){
    const k=Math.min(devicePixelRatio,2),w=cv.clientWidth,h=cv.clientHeight;
    if(cv.width!==w*k|0||cv.height!==h*k|0){cv.width=w*k|0;cv.height=h*k|0}
    gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const F=w/h>1.2?1.95*Math.max(1,w/h/2.1):1.22;
    gl.uniform2f(U('r'),Math.cos(yaw),Math.sin(yaw));gl.uniform3f(U('c'),dist*Math.cos(pitch),dist*Math.sin(pitch)+2.5,pitch);
    gl.uniform2f(U('s'),F*h/w,F);gl.uniform1f(U('rise'),rise);gl.uniform1f(U('px'),k*(small?.85:1.15));
    gl.uniform1f(U('dark'),document.documentElement.dataset.theme==='dark'?1:0);gl.drawArrays(gl.POINTS,0,n);
  }
  function tick(t){
    if(!seen){last=0;return}
    t0||=t;const dt=last?Math.min(t-last,50):0;last=t;
    if(!still){const e=Math.min(1,Math.max(0,(t-t0-350)/1900));rise=1-Math.pow(1-e,4);if(idle&&!drag)yaw+=dt*.00005}
    draw();if(!still||drag)requestAnimationFrame(tick);
  }
  const go=()=>still?draw():(last=0,requestAnimationFrame(tick));
  new IntersectionObserver(([e])=>{const was=seen;seen=e.isIntersecting;if(seen&&!was)go()}).observe(cv);
  cv.onpointerdown=e=>{drag=[e.clientX,e.clientY];idle=false;cv.setPointerCapture(e.pointerId)};
  cv.onpointermove=e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.005;if(e.pointerType!=='touch')pitch=Math.min(1.45,Math.max(.08,pitch+(e.clientY-drag[1])*.004));drag=[e.clientX,e.clientY];if(still)draw()};
  cv.onpointerup=cv.onpointercancel=()=>{drag=null};
  cv.onkeydown=e=>{const d={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.08],ArrowDown:[0,-.08]}[e.key];if(!d)return;e.preventDefault();idle=false;yaw+=d[0];pitch=Math.min(1.45,Math.max(.08,pitch+d[1]));if(still)draw()};
  addEventListener('resize',draw);addEventListener('theme',draw);cv.classList.add('on');go();
}
