// A small, articulated bicycle and rider. All coordinates below are in metres.
// The origin moves with the rear wheel. Positive Z leads into the valley.
const {PI,sin,cos,hypot,sqrt,max,min,abs}=Math;
const TAU=PI*2;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,n)=>[a[0]*n,a[1]*n,a[2]*n];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(hypot(...a)||1));
const clamp=(x,lo=0,hi=1)=>max(lo,min(x,hi));
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const basis=(origin,x=X,y=Y,z=Z)=>[...x,0,...y,0,...z,0,...origin,1];
const transform=(m,[x,y,z])=>[0,1,2].map(i=>m[12+i]+m[i]*x+m[i+4]*y+m[i+8]*z);
function aim(a,b) {
  const v=unit(sub(b,a));
  const w=unit(cross(abs(v[0])>.94?Z:X,v));
  return basis(a,cross(v,w),v,w);
}
const axle=(o,p)=>basis(o,X,[0,cos(p),sin(p)],[0,-sin(p),cos(p)]);
const tyre=.35;
// Equidistant fisheye with a gentle upward pitch. The camera is just left
// of the rider's initial line, then the trail straightens into the pass.
const height=1.95,focus=660,pan=.258,pitch=.188;
function project([x,y,z]) {
  const u=x*cos(pan)+z*sin(pan),d=z*cos(pan)-x*sin(pan);
  const v=(y-height)*cos(pitch)-d*sin(pitch);
  const w=(y-height)*sin(pitch)+d*cos(pitch);
  const r=hypot(u,v)||.00001,scale=focus*Math.atan2(r,w)/r;
  return [851+scale*u,462-scale*v];
}
function trail(z) {
  const bend=z-28;
  return -1.3*Math.tanh(.219*z)+1.65*(1+Math.tanh((z-18)/12))-.11+
    .22*sin(.088*z)-.102*(bend+Math.hypot(bend,5));
}
// Two-link inverse kinematics keeps the feet on the pedals and hands on the bars.
function joint(from,to,first,second,bend) {
  const delta=sub(to,from),len=hypot(...delta),u=unit(delta);
  const mid=(first*first-second*second+len*len)/(2*len);
  const v=unit(sub(bend,mul(u,dot(u,bend))));
  return add(add(from,mul(u,mid)),mul(v,sqrt(max(0,first*first-mid*mid))));
}
export const DURATION=19.2;
export function posture(seconds) {
  const t=seconds%DURATION;
  const z=-1.25+1.89*t+.213*t*t;
  const x=trail(z),slope=trail(z+1.03)-x;
  const yaw=Math.atan2(slope,1.03),turn=(trail(z+1)+trail(z-1)-2*x);
  const phase=TAU*(.84*t+.016*t*t);
  const lean=clamp(turn*(1.89+.426*t)**2/9.81,-.1,.1)+.016*sin(phase);
  const dir=[sin(yaw),0,cos(yaw)],side=[cos(yaw),0,-sin(yaw)];
  const root=basis([x,0,z],sub(mul(side,cos(lean)),mul(Y,sin(lean))),add(mul(side,sin(lean)),mul(Y,cos(lean))),dir);
  const hip=[-.018*sin(phase),1.036+.005*cos(2*phase),.253];
  const shoulders=add(hip,[-.018*sin(phase+.32),.392+.006*sin(phase*2),.338]);
  const torso=aim(hip,shoulders);
  const head=add(shoulders,[.004*sin(phase),.136,.127]);
  const wheel=(z+1.25)/tyre;
  const crank=[0,.312,.431];
  const bones=[basis([0,0,0]),axle([0,tyre,0],wheel),axle([0,tyre,1.03],wheel),
    axle(crank,phase),torso,axle(head,.17+.018*cos(phase*2))];
  const limbs=[];
  for(const side of [-1,1]){
    const thigh=add(hip,[.086*side,0,0]);
    const pedal=add(crank,[.123*side,.17*side*cos(phase),.17*side*sin(phase)]);
    const angle=.09+.11*side*sin(phase);
    const shoe=axle(pedal,angle);
    const ankle=transform(shoe,[0,.089,-.106]);
    const knee=joint(thigh,ankle,.436,.428,[.08*side,0,1]);
    const shoulder=add(shoulders,[.167*side,-.043,-.011+side*.011*cos(phase)]);
    const hand=[.301*side,.995,.958];
    const elbow=joint(shoulder,hand,.312,.282,[side*.85,-1,-.78]);
    bones.push(aim(thigh,knee),aim(knee,ankle),shoe,aim(shoulder,elbow),aim(elbow,hand));
    limbs.push({thigh,knee,ankle,pedal,shoulder,elbow,hand});
  }
  const haze=clamp((z-76)/31);
  return {z,root,bones,limbs,hip,head,shoulders,opacity:1-haze*haze*(3-2*haze),
    at:p=>project(transform(root,p))};
}


// A solid silhouette needs only the outer contours of each part. Projecting
// these volumes directly avoids moving a 3D framebuffer to the page each frame.
function model() {
  const volumes=[];
  function shape(bone,rings,n=12) {
    const vertices=[];
    for(const [y,r,d=r,z=0,x=0] of rings) {
      for(let i=0;i<n;i++){
        const a=TAU*i/n;
        vertices.push([x+r*cos(a),y,z+d*sin(a)]);
      }
    }
    volumes.push({bone,vertices});
  }
  function oval(bone,[x,y,z],[rx,ry,rz]) {
    shape(bone,Array.from({length:9},(_,i)=>{
      const t=PI*(i/8-.5);
      return [y+ry*sin(t),rx*cos(t),rz*cos(t),z,x];
    }));
  }
  // Pelvis, fitted jacket, shoulders, neck and helmet.
  shape(4,[[-.069,.038,.06],[-.037,.133,.104],[.02,.155,.128],[.09,.153,.113],[.13,.14,.104]]);
  shape(4,[[.024,.149,.135,-.008],[.061,.161,.13,-.018],[.095,.166,.127,-.014],
    [.12,.158,.124,-.01],[.17,.155,.125],[.23,.15,.121],[.28,.163,.125]]);
  shape(4,[[.204,.148,.117],[.3,.171,.125],[.38,.18,.128],[.455,.21,.124],
    [.482,.215,.11],[.51,.212,.103],[.532,.196,.092],[.55,.156,.074],[.57,.077,.056]],18);
  shape(4,[[.53,.106,.079],[.579,.085,.079]]);
  shape(5,[[-.174,.066,.061,-.082],[-.132,.055,.066,-.072],[-.066,.06,.066,-.026],[0,.07,.078]]);
  shape(5,[[-.106,.043,.055,.022],[-.064,.078,.096,.008],[-.026,.087,.105],[.044,.09,.105]]);
  shape(5,[[.002,.077,.094,-.017],[.021,.101,.135,-.017],[.049,.112,.144,-.017],
    [.078,.11,.141,-.012],[.102,.103,.128,-.006],[.126,.083,.103],
    [.142,.054,.075],[.152,.012,.019]],24);
  oval(0,[0,.957,.26],[.085,.037,.125]);
  for(let i=0;i<2;i++){
    const b=6+i*5;
    const side=i*2-1;
    oval(5,[side*.085,-.016,.001],[.012,.025,.017]);
    // Thigh, knee, calf, ankle, shoe and heel.
    shape(b,[[-.065,.015],[.002,.081,.104],[.099,.087,.101],[.206,.079,.087],
      [.342,.06,.068],[.358,.059,.068]]);
    shape(b,[[.342,.055,.058],[.414,.05,.06],[.446,.046,.055],[.477,.027,.032]]);
    shape(b+1,[[-.031,.024],[.029,.045,.055],[.128,.05,.062],
      [.175,.047,.057],[.268,.036,.043],[.355,.029,.035],[.428,.027,.032]]);
    shape(b+2,[[-.005,.035,.134,-.05],[.014,.057,.144,-.049],
      [.056,.053,.127,-.051],[.091,.043,.061,-.11],[.107,.029,.041,-.109]]);
    // Sleeves taper towards the elbows. The wrists meet the grips.
    shape(b+3,[[-.044,.018],[-.019,.052],[.017,.069,.077],[.073,.064,.069],
      [.155,.06,.065],[.211,.053,.058]]);
    shape(b+3,[[.192,.05,.052],[.269,.045,.048],[.315,.039,.041],[.341,.022]]);
    shape(b+4,[[-.023,.022],[.015,.04,.045],[.076,.041,.046],[.175,.03,.036],[.287,.03,.033]]);
    oval(0,[side*.294,1,.951],[.049,.044,.056]);
  }
  return volumes;
}
function turn(a,b,c) {return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function contour(ctx,vertices) {
  vertices.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const hull=[];
  for(const p of vertices) {
    while(hull.length>=2&&turn(hull[hull.length-2],hull[hull.length-1],p)<=0) hull.pop();
    hull.push(p);
  }
  const first=hull.length;
  for(let j=vertices.length-2;j>=0;j--){
    const p=vertices[j];
    while(hull.length>first&&turn(hull[hull.length-2],hull[hull.length-1],p)<=0) hull.pop();
    hull.push(p);
  }
  ctx.moveTo(...hull[0]);
  for(let j=1;j<hull.length;j++)ctx.lineTo(...hull[j]);
  ctx.closePath();
}

function stroke(ctx,points,width,tint='#000') {
  ctx.lineWidth=width;
  ctx.strokeStyle=tint;
  ctx.lineCap=ctx.lineJoin='round';
  ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.stroke();
}
function oval(ctx,[x,y],rx,ry,tint){
  ctx.fillStyle=tint;
  ctx.beginPath();
  ctx.ellipse(x,y,rx,ry,0,0,TAU);
  ctx.fill();
}
function circlePoints(z) {
  return Array.from({length:41},(_,i)=>[0,tyre*(1+cos(TAU*i/40)),z+tyre*sin(TAU*i/40)]);
}
const wheels=[circlePoints(0),circlePoints(1.03)];
function drawBike(ctx,m) {
  const {at,limbs,bones}=m,k=focus/max(1.25,m.z+.44);
  const line=(points,width)=>stroke(ctx,points.map(at),max(.48,width*k));
  const crank=[0,.312,.431],seat=[0,.954,.26],stem=[0,.962,.854],rear=[0,.35,0],front=[0,.35,1.03];
  for(let j=1;j>=0;j--){
    const scale=focus/max(1,m.z+j*1.03);
    stroke(ctx,wheels[j].map(at),max(.77,.067*scale));
    if(m.z<14){
      for(let i=0;i<14;i++){
        const angle=TAU*i/14;
        line([j?front:rear,transform(bones[j+1],[0,.33*cos(angle),.33*sin(angle)])],.0014);
      }
    }
  }
  line([rear,[0,.785,.31],[0,.852,.885],crank,rear],.03);
  line([seat,crank],.036);
  line([front,stem,[0,1.014,1.022]],.043);
  line([limbs[0].hand,[0,1.014,1.022],limbs[1].hand],.035);
  for(const l of limbs){
    line([crank,l.pedal],.017);
    line([l.pedal,add(l.pedal,[Math.sign(l.pedal[0])*.049,0,0])],.022);
  }
}
function shadow(ctx,m) {
  if(m.z<1.45)return;
  const k=focus/(m.z+.2);
  const cast=p=>{
    const [x,y,z]=transform(m.root,p);
    return project([x-.22*y,0,z-1.8*y]);
  };
  const shade=(points,width,color)=>stroke(ctx,points.map(cast),k*width,color);
  shade([[0,0,0],m.hip,m.shoulders,m.head],.49,'#0d090834');
  shade([[0,0,0],m.hip,m.shoulders,m.head],.27,'#0b070743');
  shade(m.limbs.map(l=>l.shoulder),.25,'#07060e4f');
  for(const l of m.limbs)shade([l.thigh,l.knee,l.ankle],.138,'#0e090938');
  for(const z of [0,1.03]){
    shade(wheels[z?1:0],.055,'#05051664');
    oval(ctx,m.at([0,0,z]),k*.065,k*.023,'#0a0611b8');
  }
}
export function drawTrail(ctx) {
  // A narrow band of compressed grass. The route uses the wheel projection.
  const line=[];
  for(let z=2.35;z<108;z*=1.022)line.push(z);
  ctx.save();
  function strip(offset,width,tint) {
    const edge=(z,s)=>project([trail(z)+offset+s*width*(1+.038*sin(z*7)+.023*sin(z*3)),0,z]);
    ctx.beginPath();
    for(const z of line)ctx.lineTo(...edge(z,1));
    for(let i=line.length-1;i>=0;i--)ctx.lineTo(...edge(line[i],-1));
    ctx.closePath();ctx.fillStyle=tint;ctx.fill();
  }
  const track=ctx.createLinearGradient(0,592,0,924);
  track.addColorStop(0,'#24150900');
  track.addColorStop(.18,'#3b240a08');
  track.addColorStop(.48,'#86532109');
  track.addColorStop(1,'#c4863b04');
  for(let i=1;i<=14;i++)strip(0,.042*i,track);
  strip(-.23,.039,'#ebad601a');
  strip(.23,.036,'#e7a6581e');
  strip(0,.05,'#170f0a15');
  ctx.restore();
}


export function createCyclist() {
  const parts=model();
  return (ctx,seconds)=>{
    const m=posture(seconds);
    if(m.z<-.61 || m.opacity<=0)return;
    ctx.save();
    ctx.globalAlpha=m.opacity;
    shadow(ctx,m);
    drawBike(ctx,m);
    ctx.beginPath();
    for(const {bone,vertices} of parts){
      const matrix=m.bones[bone];
      contour(ctx,vertices.map(p=>m.at(transform(matrix,p))));
    }
    ctx.fillStyle='#000';
    ctx.fill();
    ctx.restore();
  };
}
