import { createCyclist, drawTrail, DURATION } from './cyclist.js?v=8';

const W=1702,H=924;
const circle=Math.PI*2;
function bloom(color) {
  const tile=document.createElement('canvas');
  tile.width=tile.height=72;
  const pen=tile.getContext('2d');
  const gradient=pen.createRadialGradient(36,36,0,36,36,36);
  for(const [at,alpha] of [[0,1],[.05,.94],[.16,.43],[.4,.135],[1,0]])
    gradient.addColorStop(at,'rgba('+color+','+alpha+')');
  pen.fillStyle=gradient;
  pen.fillRect(0,0,72,72);
  return tile;
}

// Drifting mist is denser where the valley narrows. Bake the fine variations
// into a small transparent strip once. Only the offset changes during the ride.
function valleyMist() {
  const width=400,height=188;
  const sheet=document.createElement('canvas');
  sheet.width=width;
  sheet.height=height;
  const pen=sheet.getContext('2d');
  const pixels=pen.createImageData(width,height);
  const bell=n=>Math.exp(-n*n);
  const mix=(a,b,t)=>a+(b-a)*t*t*(3-2*t);
  let seed=713;
  const pattern=new Float32Array(256*80);
  for(let i=0;i<pattern.length;i++)pattern[i]=(seed=seed*16807%2147483647)/2147483647;
  function noise(x,y){
    const u=x%1,v=y%1,i=Math.floor(x)+Math.floor(y)*256;
    return mix(mix(pattern[i],pattern[i+1],u),mix(pattern[i+256],pattern[i+257],u),v);
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const u=x/width,v=y/height,i=4*(y*width+x);
    const valley=bell((u-.52)/.324);
    const level=v-.536-.071*valley;
    const wisp=.59*noise(u*7,v*14)+.28*noise(u*17,v*31)+.13*noise(u*49,v*65);
    const warmth=bell(level/.1);
    const vapour=bell((level+.026+.11*(wisp-.5))/.062);
    const depth=.024+.035*bell((v-.39)/.35)+.069*bell(level/.16);
    const fog=depth*(.64+.62*wisp)+vapour*(.022+.205*wisp*wisp);
    pixels.data[i]=171+69*warmth;
    pixels.data[i+1]=194+20*warmth;
    pixels.data[i+2]=226-40*warmth;
    pixels.data[i+3]=255*fog;
  }
  pen.putImageData(pixels,0,0);
  return (ctx,phase)=>ctx.drawImage(sheet,26+8*Math.sin(phase),0,width-52,height,0,0,W,H);
}

// Anchor small points of light to bright stars and individual blades of grass.
// Every oscillation completes an integer number of cycles per pass.
function meadow(image) {
  const texture=document.createElement('canvas');
  texture.width=W;
  texture.height=H;
  const p=texture.getContext('2d',{willReadFrequently:true});
  p.drawImage(image,0,0,W,H);
  const pixels=p.getImageData(0,0,W,H).data;
  let seed=31122026;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const amber=bloom('255,166,58'),ice=bloom('129,198,255');
  const lights=[];
  for(let y=4;y<H-42;y+=42){
    for(let x=0;x<W-42;x+=42){
      const sky=y<515;
      if(sky && (x<390 || x>1220) || !sky && y<560)continue;
      if(rand()<.42)continue;
      let px,py,best=0;
      for(let a=x;a<x+42;a+=2) for(let b=y;b<y+42;b+=2) {
        const i=4*(b*W+a);
        const light=sky?pixels[i+2]+.19*pixels[i]:pixels[i]-.2*pixels[i+2];
        if(light>best) {px=a;py=b;best=light;}
      }
      if(best<(sky?241:204)) continue;
      lights.push({x:px,y:py,texture:sky?ice:amber,
        size:(sky?14:11)+19*rand(),frequency:2+Math.floor(9*rand()),seed:circle*rand()});
    }
  }
  // Keep some fine detail by blending a softly focused copy into the existing
  // trail layer. Both the downsampling and the blend happen just once.
  const soft=document.createElement('canvas');
  soft.width=Math.round(W/3);
  soft.height=Math.round(H/3);
  const lens=soft.getContext('2d');
  lens.imageSmoothingQuality='high';
  lens.drawImage(image,0,0,soft.width,soft.height);
  p.clearRect(0,0,W,H);
  p.globalAlpha=.53;
  p.drawImage(soft,0,0,W,H);
  p.globalAlpha=1;
  drawTrail(p);
  return (ctx,phase)=>{
    ctx.drawImage(texture,0,0);
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(const p of lights){
      const weight=.5+.5*Math.sin(p.frequency*phase+p.seed);
      const d=p.size*(.55+.65*weight);
      ctx.globalAlpha=.52*weight**4;
      ctx.drawImage(p.texture,p.x-d/2,p.y-d/2,d,d);
    }
    ctx.restore();
  };
}

// One fixed lens for the whole pass. Neither the panorama nor the camera resets.
export function renderer(canvas,image) {
  const ctx=canvas.getContext('2d');
  const field=meadow(image);
  const mist=valleyMist();
  const rider=createCyclist();
  return seconds=>{
    const t=seconds%DURATION,phase=circle*t/DURATION;
    ctx.clearRect(0,0,W,H);
    field(ctx,phase);
    mist(ctx,phase);
    rider(ctx,t);
  };
}

export async function startRide(scene) {
  const image=scene.querySelector('img');
  const canvas=scene.querySelector('canvas');
  const button=scene.querySelector('.movie-control');
  const full=scene.querySelector('.movie-screen');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const connection=navigator.connection;
  const save=()=>connection?.saveData||['slow-2g','2g'].includes(connection?.effectiveType);
  await image.decode();
  const paint=renderer(canvas,image);
  let visible=false,paused=false,requested=false,frame=0,previous=0;
  let seconds=reduce.matches||save()?3.8:.32;
  function tick(now) {
    const delta=now-previous;
    if(delta>=15) {
      seconds=(seconds+Math.min(.085,delta/1000))%DURATION;
      previous=now;
      paint(seconds);
    }
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    const play=visible&&!document.hidden&&!paused&&(requested||(!reduce.matches&&!save()));
    button.setAttribute('aria-label',play?'Pause the ride':'Play the ride');
    button.classList.toggle('playing',play);
    if(play) {
      previous=performance.now();
      paint(seconds);
      frame=requestAnimationFrame(tick);
    }
  }
  button.addEventListener('click',()=>{
    paused=button.classList.contains('playing');
    requested=!paused;
    sync();
  });
  // Entering the scene starts the code directly. No media player or click required.
  function check() {
    const rect=scene.getBoundingClientRect();
    const fraction=(Math.min(rect.bottom,innerHeight)-Math.max(rect.top,0))/Math.max(1,rect.height);
    const onScreen=fraction>=.2 || document.fullscreenElement===scene;
    if(visible!==onScreen){visible=onScreen;sync();}
  }
  if(document.fullscreenEnabled&&scene.requestFullscreen){
    full.hidden=false;
    full.addEventListener('click',async()=>{
      try {
        if(document.fullscreenElement===scene) await document.exitFullscreen();
        else await scene.requestFullscreen();
      } catch {full.hidden=true;}
    });
    document.addEventListener('fullscreenchange',()=>{
      const expanded=document.fullscreenElement===scene;
      full.setAttribute('aria-label',expanded?'Exit fullscreen':'Enter fullscreen');
      if(!expanded)full.focus({preventScroll:true});
      check();
    });
  }
  function preference(){
    requested=false;
    sync();
  }
  reduce.addEventListener?.('change',preference);
  connection?.addEventListener?.('change',preference);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pageshow',check);
  if('IntersectionObserver' in window)
    new IntersectionObserver(check,{threshold:[0,.2,.5,1]}).observe(scene);
  else {
    window.addEventListener('scroll',check,{passive:true});
    window.addEventListener('resize',check);
  }
  button.hidden=false;
  paint(seconds);
  check();
}
