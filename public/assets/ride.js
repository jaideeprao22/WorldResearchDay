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
  p.clearRect(0,0,W,H);
  drawTrail(p);
  return (ctx,phase)=>{
    ctx.drawImage(texture,0,541,W,H-541,0,541,W,H-541);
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
  const rider=createCyclist();
  return seconds=>{
    const t=seconds%DURATION;
    ctx.clearRect(0,0,W,H);
    field(ctx,circle*t/DURATION);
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
