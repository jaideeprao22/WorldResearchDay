// Points of light drift out from the evening sky. The page still works without canvas.
(() => {
  const horizon = document.querySelector('.horizon');
  const canvas = horizon?.querySelector('.night');
  const control = horizon?.querySelector('.motion');
  const ctx = canvas?.getContext('2d',{alpha:true});
  if (!ctx || !control) return;
  const sky = horizon.querySelector('picture img');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection=navigator.connection;
  const saver=()=>connection?.saveData||['slow-2g','2g'].includes(connection?.effectiveType);
  const feature = document.querySelector('.question-art');
  const orbit = feature?.appendChild(document.createElement('canvas'));
  const pen = orbit?.getContext('2d');
  orbit?.setAttribute('aria-hidden','true');
  const tau=2*Math.PI;
  const clamp=x=>Math.max(0,Math.min(1,x));
  let seed=3271;
  function r() { seed=seed*16807%2147483647; return seed/2147483647; }
  const normal=()=>Math.sqrt(-2*Math.log(r()))*Math.sin(tau*r());
  function sprite(rgb,beams=false) {
    const tile=document.createElement('canvas');
    tile.width=tile.height=96;
    const p=tile.getContext('2d');
    const glow=p.createRadialGradient(48,48,0,48,48,48);
    for (const [stop,a] of [[0,1],[.055,.95],[.14,.52],[.35,.17],[.7,.04],[1,0]]) {
      glow.addColorStop(stop,'rgba('+rgb+','+a+')');
    }
    p.fillStyle=glow;
    p.fillRect(0,0,96,96);
    if(beams) {
      p.translate(48,48);
      p.fillStyle='#fffcec';
      for(let i=0;i<4;i++) {
        p.beginPath();
        p.moveTo(-4,0);p.quadraticCurveTo(-1,2,0,45);
        p.quadraticCurveTo(1,2,4,0);p.fill();
        p.rotate(Math.PI/2);
      }
    }
    return tile;
  }
  const gold=sprite('255,163,81'),amber=sprite('255,217,155',true);
  const blue=sprite('103,158,255'),silver=sprite('195,220,255',true);
  const ice=sprite('185,207,255'),sun=sprite('255,177,112',true);
  let w,h,hw,hh,dpr,mobile,dust=[],stars=[],cities=[],sunrise;
  let visible=true, nearFeature=false, frame=0,previous=0,t=0;
  let surface,requested=false;
  let quality=1,slowFrames=0;
  function loadEarth() {
    if(requested || !visible || paused || reduced.matches || saver() || document.hidden) return;
    requested=true;
    import('/assets/earth.js').then(({createEarth})=>createEarth(horizon)).then(render=>{
      surface=render;
    }).catch(()=>{ /* The original night sky stays in place when 3D is unavailable. */ });
  }
  let x=0,y=0,tx=0,ty=0,paused=false;
  try { paused=sessionStorage.getItem('wrd-motion')==='off'; } catch {}
  const tracks=[
    [[.23,.80],[.30,.55],[-.09,.59],[.14,.13]],
    [[.735,.78],[.73,.53],[1.09,.47],[.845,.10]]
  ];
  const small=[
    [[.27,.82],[.14,.65],[-.16,.60],[.075,.14]],
    [[.84,.84],[.69,.56],[1.24,.57],[.88,.16]]
  ];
  function renderSize() {
    w=horizon.clientWidth; h=horizon.clientHeight;
    mobile=w<700;
    dpr=quality*Math.min(devicePixelRatio||1,mobile?1.5:1.6);
    canvas.width=Math.round(w*dpr);
    canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.globalCompositeOperation='lighter';
    if (pen) {
      hw=feature.clientWidth;hh=feature.clientHeight;
      orbit.width=Math.round(hw*dpr);orbit.height=Math.round(hh*dpr);
      pen.setTransform(dpr,0,0,dpr,0,0);
      pen.globalCompositeOperation='lighter';
    }
    // Match the object-fit crop at every viewport, including a rotated phone.
    const scale=Math.max(w/1860,sky.clientHeight/845);
    const pos=getComputedStyle(sky).objectPosition.split(' ').map(n=>parseFloat(n)/100);
    const project=(a,b)=>[a*scale+(w-1860*scale)*pos[0],
      b*scale+(sky.clientHeight-845*scale)*pos[1]+h-sky.clientHeight];
    sunrise=project(1124,467);
    seed=3271;
    cities=[[594,737],[1243,579],[1495,570],[547,592],[309,597],[731,565],[995,615],[1112,670],[1191,688],[538,693],[1338,561],[1573,597],[183,627],[854,570],[647,593]].map(([a,b])=>[...project(a,b),r()*tau]);
    stars=Array.from({length:mobile?80:260},()=>({u:r(),v:r()*.68,depth:r(),seed:r()*tau}));
    const count=Math.round(quality*(mobile?520:Math.min(2500,w*1.55)));
    dust=Array.from({length:count},(_,i)=>({
      side:i%2, phase:r(),speed:.025+.025*r(),depth:r(),delta:normal(),drift:normal(),
      angle:tau*r(),brightness:.12+r()**3*.84,scale:1.4+r()**4*6.7,glint:i%131===0
    }));
    draw();
  }
  function glow(surface,shape,a,b,size,alpha) {
    surface.globalAlpha=clamp(alpha);
    surface.drawImage(shape,a-size/2,b-size/2,size,size);
  }
  function draw() {
    x+=(tx-x)*.055; y+=(ty-y)*.055;
    if(visible) {
      ctx.clearRect(0,0,w,h);
      const moving=surface?.(w,h,t,quality);
      for(const star of stars) {
        const {u,v,depth,seed}=star;
        const k=.55+.45*Math.sin(t*(.55+depth)+seed);
        const s=2+depth**5*10;
        const a=u*w+depth*(x*19+Math.sin(.17*t+seed)*6);
        const b=v*h+depth*(y*12+Math.cos(.16*t+seed)*6);
        if(!moving || b<.64*h) glow(ctx,s>9?silver:ice,a,b,s,(.14+.55*k)*(Math.abs(u-.5)<.29?.48:1));
      }
      const pulse=.5+.5*Math.sin(.92*t);
      if(!moving) {
        glow(ctx,sun,sunrise[0],sunrise[1],mobile?53:86,.19+.23*pulse);
        glow(ctx,gold,sunrise[0],sunrise[1],(mobile?98:195)+60*pulse,.14+.14*pulse);
      }
      if(!moving) for(const [a,b,phase] of cities){
        const light=Math.pow(.5+.5*Math.sin(t*1.4+phase),3);
        glow(ctx,amber,a,b,7+light*14,.22+.45*light);
        glow(ctx,gold,a,b,18+light*25,.13+.23*light);
      }
      // Project two loose streams. Each follows a different gently precessing path in depth.
      const rail=mobile?small:tracks;
      for (const p of dust) {
        const a=(p.phase+t*p.speed)%1,b=1-a;
        const [A,B,C,D]=rail[p.side];
        const phase=a*12+t*.24+p.angle;
        const z=.36*p.depth+.21*Math.sin(phase);
        const perspective=1/(1-z*.29);
        const width=(9+74*a+20*Math.sin(phase))*(mobile?.47:1);
        const centerX=(b*b*b*A[0]+3*b*b*a*B[0]+3*b*a*a*C[0]+a*a*a*D[0])*w;
        const centerY=(b*b*b*A[1]+3*b*b*a*B[1]+3*b*a*a*C[1]+a*a*a*D[1])*h;
        const sway=Math.sin(a*9+t*.35+p.side*3);
        const u=centerX+perspective*(width*(p.delta+.4*Math.sin(phase))+(x*27+sway*17)*p.depth);
        const v=centerY+perspective*(width*(p.drift+.4*Math.cos(phase))*.49+y*18*p.depth);
        const alpha=Math.sin(a*Math.PI)**1.4*(.7+.3*Math.sin(t*1.5+phase));
        const warm=p.side ? p.depth>.88 || a<.25 : p.depth>.22 && a<.7;
        const size=p.scale*perspective*(mobile?.82:1);
        glow(ctx,warm?gold:ice,u,v,size,p.brightness*alpha);
        if (p.glint) {
          glow(ctx,warm?amber:silver,u,v,10+size*2.4,alpha*.85);
          glow(ctx,warm?gold:blue,u,v,35+size*8,alpha*.26);
        }
      }
    }
    if (nearFeature && pen) {
      pen.clearRect(0,0,hw,hh);
      for (let i=0;i<3;i++) {
        const theta=[-.42,.65,-1.15][i];
        for(let j=0;j<34;j++){
          const angle=t*(.32+i*.05)+i*2.1-j*.012;
          const a=(515+i*9)*Math.cos(angle),b=(187+i*52)*Math.sin(angle);
          const u=(590+a*Math.cos(theta)-b*Math.sin(theta))*hw/1200;
          const v=(619+a*Math.sin(theta)+b*Math.cos(theta))*hh/1200;
          glow(pen,i===0?gold:ice,u,v,7,(1-j/34)**2*.67);
          if(!j) glow(pen,i===0?amber:silver,u,v,21,.92);
        }
      }
    }
  }
  function tick(now) {
    const elapsed=now-previous;
    if(elapsed>=(mobile?40:32)){
      t+=Math.min(.15,elapsed/1000);
      previous=now;
      // Only reduce drawing resolution after sustained slow frames.
      if(visible && surface && quality===1)
        slowFrames=Math.max(0,slowFrames+(elapsed>68?1:-1));
      if(slowFrames>=14) {
        quality=.76;
        slowFrames=0;
        renderSize();
      } else draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    control.hidden=reduced.matches||!!saver();
    control.classList.toggle('paused',paused);
    control.setAttribute('aria-label',paused?'Play motion':'Pause motion');
    if(!paused&&!control.hidden&&!document.hidden&&(visible||nearFeature)){
      loadEarth();
      previous=performance.now();
      frame=requestAnimationFrame(tick);
    }
  }
  control.addEventListener('click',()=>{
    paused=!paused;
    try {sessionStorage.setItem('wrd-motion',paused?'off':'on');} catch {}
    sync();
  });
  horizon.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch') return;
    tx=e.clientX/w-.5; ty=e.clientY/h-.5;
  },{passive:true});
  horizon.addEventListener('pointerleave',()=>{tx=0;ty=0;});
  if('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries) {
        if(entry.target===horizon) visible=entry.isIntersecting;
        else nearFeature=entry.isIntersecting;
      }
      sync();
    });
    observer.observe(horizon);
    if(feature) observer.observe(feature);
  }
  if('ResizeObserver' in window) {
    const observer=new ResizeObserver(renderSize);
    observer.observe(horizon);
    if(feature) observer.observe(feature);
  } else window.addEventListener('resize',renderSize);
  reduced.addEventListener?.('change',sync);
  connection?.addEventListener?.('change',sync);
  document.addEventListener('visibilitychange',sync);
  renderSize();
  sync();
})();
