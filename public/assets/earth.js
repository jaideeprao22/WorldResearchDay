// Orthographic Earth with independently moving surface and cloud coordinates.
// Local, compact light density and weather fields. Repeated texture coordinates
// complete a full turn with no visible cut, including the noise and cloud layer.
const vertex=`
attribute vec2 point;
void main() { gl_Position=vec4(point,0.,1.); }`;

const fragment=`
precision highp float;
uniform sampler2D ground, clouds, grain;
uniform vec2 size;
uniform float turn, radius, crown, tilt, sunX;
const float pi=3.14159265;

vec2 sphereUV(vec2 pos,float r) {
  vec2 normal=pos/r;
  float z=sqrt(max(0.,1.-dot(normal,normal)));
  float latitude=asin(clamp(normal.y*cos(tilt)+z*sin(tilt),-1.,1.));
  float longitude=atan(normal.x,z*cos(tilt)-normal.y*sin(tilt));
  return vec2(.5+longitude/(2.*pi),.5-latitude/pi);
}
void main() {
  vec2 p=gl_FragCoord.xy;
  vec2 d=vec2(p.x-size.x*.5,p.y+radius-crown);
  float limb=length(d)-radius;
  float scale=size.y/900.;
  float height=limb/scale;
  float sx=(sunX-.5)*size.x;
  vec2 light=(d-vec2(sx,sqrt(radius*radius-sx*sx)))/scale;
  float distanceToSun=length(light*vec2(.77,1.));
  float warmth=exp(-pow(abs(light.x)/min(420.,size.x/scale*.34),2.));
  vec3 rim=mix(vec3(.04,.38,.94),vec3(1.,.49,.17),warmth);
  vec3 sky=vec3(.015,.024,.084);
  vec3 color=sky;
  if(limb<1.) {
    vec2 uv=sphereUV(d,radius)+vec2(turn,0.);
    // Density combines coastline and settlements. Detail stays fixed to the rotating terrain.
    float value=texture2D(ground,uv).r;
    float land=smoothstep(.03,.16,value);
    float density=clamp((value-.165)*1.24,0.,1.);
    vec2 cell=uv*vec2(92.,48.);
    float spark=texture2D(grain,cell,.15).r;
    float block=texture2D(grain,cell*.5+vec2(.18,.07)).r;
    float suburb=texture2D(grain,cell*.25+vec2(.13,.64)).r;
    float spread=clamp(.8*density+.28*(suburb-.5)+.18*(block-.5),0.,1.);
    float electricity=density*(.51+.64*block)+smoothstep(.50,.97,spark+spread*.31+(block-.5)*.54)*min(.75,density*6.);
    vec3 terrain=mix(vec3(.012,.032,.096),vec3(.064,.087,.16),land);
    terrain+=vec3(1.,.398,.155)*(.635*electricity+.153*density);
    terrain+=vec3(.83,.81,.69)*pow(max(0.,electricity-.47),1.32)*.61;
    float phase=turn*(2.*pi);
    vec2 weather=sphereUV(d,radius*1.0021)+vec2(turn-.021+.003*cos(phase),.003*sin(phase));
    vec2 flow=texture2D(grain,weather*vec2(4.,2.)).rg-.5;
    weather+=flow*vec2(.002,.004);
    float cloud=texture2D(clouds,weather).r;
    float shade=texture2D(clouds,weather+vec2(.00033,-.0019)).r;
    float curl=texture2D(clouds,weather*4.+vec2(0.,.14)).r;
    float fine=texture2D(grain,weather*vec2(36.,18.)).r;
    float lightness=max(0.,cloud+.52*(cloud-shade))*(.56+curl+.54*fine);
    float bright=exp(height*.008);
    vec3 vapor=mix(vec3(.42,.5,.67),vec3(.95,.73,.62),warmth*bright);
    vec3 planet=terrain*(1.-.5*cloud)+vapor*lightness*(.48+.26*bright);
    planet+=vec3(.028,.052,.115)*bright+rim*(.13*exp(height*.026));
    color=mix(planet,sky,smoothstep(-.75,.75,limb));
  }
  // Thin atmosphere, a warmer scattering lobe and the white solar core.
  color+=rim*(.45*exp(-abs(height)*.16)+.13*exp(-abs(height)*.04));
  color+=mix(vec3(.025,.075,.2),vec3(.21,.12,.13),warmth)*exp(-abs(height-5.)*.034);
  color+=vec3(.42,.61,.84)*exp(-abs(height)*1.37);
  color+=vec3(.97,.53,.21)*(.53*exp(-distanceToSun*.031)+1.18*exp(-distanceToSun*.14));
  color+=vec3(1.,.81,.52)*(.45*exp(-abs(light.x)*.018-abs(light.y)*.76)+.37*exp(-abs(light.x)*.8-abs(light.y)*.06));
  color+=vec3(1.,1.,.9)*exp(-distanceToSun*.21);
  float fade=smoothstep(.0,.16,p.y/size.y);
  color=mix(vec3(.0235,.0275,.067),color,fade);
  gl_FragColor=vec4(color,1.-smoothstep(.405,.52,p.y/size.y));
}`;

export async function createEarth(horizon) {
  const canvas=document.createElement('canvas');
  canvas.className='earth';
  canvas.setAttribute('aria-hidden','true');
  const gl=canvas.getContext('webgl',{depth:false,antialias:false,premultipliedAlpha:false,powerPreference:'low-power'});
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE)<2048) return;
  const program=gl.createProgram();
  function attach(type,source) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,vertex);
  attach(gl.FRAGMENT_SHADER,fragment);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const pos=gl.getAttribLocation(program,'point');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  const uniform=name=>gl.getUniformLocation(program,name);
  const angle=uniform('turn');
  const grain=new Uint8Array(64*64);
  let seed=3112;
  for(let i=0;i<grain.length;i++) {
    seed=seed*16807%2147483647;
    grain[i]=seed%256;
  }
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,64,64,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,grain);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform1i(uniform('grain'),2);
  async function surface(unit,name,file) {
    const image=new Image();
    image.decoding='async';
    image.src='/assets/'+file+'.webp';
    await image.decode();
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(uniform(name),unit);
  }
  await Promise.all([surface(0,'ground','lights'),surface(1,'clouds','clouds')]);
  if (gl.isContextLost() || gl.getError()!==gl.NO_ERROR) return;
  horizon.querySelector('.night').before(canvas);
  canvas.addEventListener('webglcontextlost',()=>{
    canvas.remove();
    horizon.classList.add('quiet-sky');
  },{once:true});
  let w=0,h=0,detail=1;
  function size(width,height,quality) {
    w=width;h=height;detail=quality;
    const density=quality*Math.min(devicePixelRatio||1,1.6,1920/w,Math.sqrt(2100000/(w*h)));
    const px=Math.round(w*density),py=Math.round(h*density);
    canvas.width=px;
    canvas.height=Math.ceil(py*.52);
    gl.viewport(0,0,canvas.width,canvas.height);
    const radius=Math.max(.82*py,1.05*px,.76*px*px/py);
    const crown=py*(w<700?.292:.325);
    const tilt=.36+.64*Math.acos(1-crown/radius)-Math.PI/2;
    gl.uniform2f(uniform('size'),px,py);
    gl.uniform1f(uniform('radius'),radius);
    gl.uniform1f(uniform('crown'),crown);
    gl.uniform1f(uniform('tilt'),tilt);
    gl.uniform1f(uniform('sunX'),w<700?.66:.6);
  }
  return (width,height,seconds,quality)=>{
    if(!canvas.isConnected || !width || !height) return false;
    if(w!==width || h!==height || detail!==quality) size(width,height,quality);
    gl.uniform1f(angle,87/360-(seconds%400)/400);
    gl.drawArrays(gl.TRIANGLES,0,3);
    return true;
  };
}
