/* タイトルの絵を動かす(WebGLの板1枚)。元の絵 images/title_bg.jpg はそのまま使い、
   images/title_map.png(赤=奥行き / 緑=稲妻の光る所 / 青=空)を手がかりに、奥行きのずれ・稲妻の明滅・雲・火の粉・銃口の光を足す。
   使えない端末では何もしない(下の #titleBg の絵がそのまま見える)。ロビーへ入ったら止めて捨てる。 */
(function(){
  const host = document.getElementById('titleBg'); if(!host) return;
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { alpha:false, antialias:false, powerPreference:'low-power' });
  if(!gl) return;
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;varying vec2 v;uniform sampler2D A,M;uniform vec2 R,P;uniform float T,G,Q;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){return n(p)*.55+n(p*2.1+7.)*.28+n(p*4.3+3.)*.17;}
  float spark(vec2 u,float s,float sp){vec2 q=u*s;q.y+=T*sp;q.x+=sin(q.y*.7+floor(q.x)*2.)*.35;vec2 c=floor(q),f=fract(q)-.5;float k=h(c+s);if(k<.90)return 0.;vec2 o=vec2(h(c+1.3)-.5,h(c+4.1)-.5)*.6;return smoothstep(.10,.0,length((f-o)*vec2(1.,.55)))*(.4+.6*sin(T*(5.+k*20.)+k*90.));}
  void main(){
    vec2 a=vec2(1600./842.,1.),s=R.x/R.y>a.x?vec2(1.,a.x/(R.x/R.y)):vec2((R.x/R.y)/a.x,1.);
    vec2 u=vec2(v.x,1.-v.y);vec2 c=vec2(.365,.225);
    float z=1.055+.02*sin(T*.21);u=(u-.5)*s/z+vec2(s.x<.999?.56:.5,s.y<.999?.46:.5);
    u=mix(u,c+(u-c)*.42,G*G);
    vec2 sw=vec2(sin(T*.33)*.010,cos(T*.27)*.006)+P*.012;
    float d=texture2D(M,u).r;d=texture2D(M,u+sw*(d-.35)).r;vec2 q=u+sw*(d-.35);
    vec3 m=texture2D(M,q).rgb;
    float sky=m.b*(1.-smoothstep(.10,.5,m.g));
    vec2 w=vec2(fb(q*vec2(5.,8.)+vec2(T*.10,0.))-.5,fb(q*vec2(6.,9.)-vec2(T*.08,4.))-.5);
    vec3 k=texture2D(A,q+w*.016*sky).rgb;
    float f1=pow(n(vec2(T*7.,1.)),2.)*1.5,f2=pow(n(vec2(T*9.,5.)),2.)*1.5;
    float arc=mix(f1,f2,smoothstep(.26,.42,q.x)),lg=smoothstep(.16,.62,m.g);
    k+=k*lg*(arc*1.5-.18);
    float beat=mod(T+1.2,6.5),fl=exp(-beat*7.)+.7*exp(-abs(beat-.22)*16.);
    float dc=length((q-c)*vec2(1.9,1.));
    k*=1.+fl*(1.5*exp(-dc*3.2)+.30*m.b+.16);
    k+=vec3(1.,.86,.55)*exp(-dc*(26.-9.*arc))*(.35+.5*arc+fl);
    k+=vec3(.55,.42,.85)*fl*m.b*.10;
    vec2 g1=(q-vec2(.253,.560))*vec2(1.9,1.),g2=(q-vec2(.383,.573))*vec2(1.9,1.);
    float b1=step(.55,h(vec2(floor(T*11.),1.)))*step(.45,n(vec2(T*.9,3.))),b2=step(.5,h(vec2(floor(T*13.),2.)))*step(.5,n(vec2(T*.8,9.)));
    k+=vec3(1.,.72,.32)*(b1*exp(-length(g1)*46.)+b2*exp(-length(g2)*46.))*1.5;
    float fog=fb(vec2(q.x*4.-T*.12,q.y*7.+T*.03))*smoothstep(.45,.95,q.y)*(1.-smoothstep(.55,.95,m.r));
    k=mix(k,vec3(.40,.36,.36),fog*.26);
    vec2 e=vec2(v.x*R.x/R.y,1.-v.y);
    float em=spark(e,9.,.55)+spark(e+3.1,14.,.8)*.8+spark(e+7.7,21.,1.0)*.6;
    k+=vec3(1.,.50,.16)*em*(.35+.65*e.y)*1.15;
    float gl=exp(-length((q-vec2(.838,.462))*vec2(1.9,1.))*60.)*pow(max(0.,sin(T*.9)),12.);k+=vec3(1.,.95,.8)*gl*1.2;
    k=mix(k,vec3(1.,.93,.76),smoothstep(.45,1.,G)*.92);
    gl_FragColor=vec4(k*Q,1.);}`;
  const sh = (t, s)=>{ const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if(!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  let pr; try{ pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr); }
  catch(e){ console.warn('タイトルの動く絵を使えません', e); return; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = {}; ['A','M','R','P','T','G','Q'].forEach(k=> U[k] = gl.getUniformLocation(pr, k));
  const tex = (i, src)=> new Promise((ok, ng)=>{ const im = new Image(); im.onerror = ng; im.onload = ()=>{ gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, x])=> gl.texParameteri(gl.TEXTURE_2D, k, x)); ok(); }; im.src = src; });
  let t0 = 0, last = 0, go = 0, dead = false, px = 0, py = 0, tx = 0, ty = 0;
  const move = e=>{ const p = e.touches ? e.touches[0] : e; if(p){ tx = p.clientX/innerWidth*2 - 1; ty = p.clientY/innerHeight*2 - 1; } };
  const end = ()=>{ dead = true; window.removeEventListener('pointermove', move); const x = gl.getExtension('WEBGL_lose_context'); if(x) x.loseContext(); cv.remove(); };
  function frame(now){
    if(dead) return;
    const scr = document.getElementById('titleScreen');
    if(!scr || scr.classList.contains('hidden')){ end(); return; }
    requestAnimationFrame(frame);
    if(now - last < 30) return;                       // 毎秒30コマまで(起動中の読み込みをじゃましない)
    const dt = Math.min(.1, (now - last)/1000); last = now; if(!t0) t0 = now;
    const w = host.clientWidth, h = host.clientHeight, k = Math.min(1.5, window.devicePixelRatio || 1, 1280/Math.max(1, w)), W = Math.round(w*k), H = Math.round(h*k);
    if(cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); }
    px += (tx - px)*dt*3; py += (ty - py)*dt*3;
    if(go) go = Math.min(1, go + dt/.42);
    gl.uniform2f(U.R, W, H); gl.uniform2f(U.P, px, py); gl.uniform1f(U.T, (now - t0)/1000); gl.uniform1f(U.G, go); gl.uniform1f(U.Q, Math.min(1, (now - t0)/500)); gl.uniform1i(U.A, 0); gl.uniform1i(U.M, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if(!cv.parentNode) host.appendChild(cv);
  }
  Promise.all([tex(0, 'images/title_bg.jpg'), tex(1, 'images/title_map.png')]).then(()=>{ window.addEventListener('pointermove', move, { passive:true }); requestAnimationFrame(frame); }).catch(()=>{ dead = true; });
  window.__aramonTitleGo = ()=>{ if(!go) go = .001; };   // タップした瞬間: 稲妻のぶつかる所へ吸い込まれて白く飛ぶ
})();
