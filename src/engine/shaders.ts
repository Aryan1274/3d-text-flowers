export const noiseGLSL = /* glsl */ `
float hash11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float hash21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash31(vec3 p3){ p3=fract(p3*.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float vn(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);
}
mat2 rot2(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
`;

export const skyGLSL = /* glsl */ `
float tri(float x){ return clamp(abs(fract(x)-.5),.01,.49); }
vec2 tri2(vec2 p){ return vec2(tri(p.x)+tri(p.y),tri(p.y+tri(p.x))); }
float triNoise(vec2 p, float spd){
  float z=1.8, z2=2.5, rz=0.;
  p*=rot2(p.x*.06);
  vec2 bp=p;
  for(int i=0;i<5;i++){
    vec2 dg=tri2(bp*1.85)*.75;
    dg*=rot2(uTime*spd);
    p-=dg/z2;
    bp*=1.3; z2*=.45; z*=.42;
    p*=1.21+(rz-1.)*.02;
    rz+=tri(p.x+tri(p.y))*z;
    p*=-mat2(.95534,.29552,-.29552,.95534);
  }
  return clamp(1./pow(max(rz*29.,1e-4),1.3),0.,.55);
}
vec3 aurora(vec3 rd, vec2 frag){
  vec3 col=vec3(0.), avg=vec3(0.);
  float dither=hash21(frag);
  for(int i=0;i<AURORA_STEPS;i++){
    float fi=float(i)*AURORA_STRIDE;
    float pt=(.8+pow(max(fi,1e-4),1.4)*.0026)/max(rd.y*2.+.4,0.08);
    pt-=dither*.006*smoothstep(0.,15.,fi);
    vec2 p=(rd*pt).zx;
    float rz=triNoise(p,.06);
    vec3 c2=(sin(1.-vec3(2.15,-.5,1.2)+fi*.043)*.5+.5)*rz;
    avg=mix(avg,c2,.5);
    col+=avg*exp2(-fi*.065-2.5)*smoothstep(0.,5.,fi)*AURORA_STRIDE;
  }
  col*=clamp(rd.y*15.+.4,0.,1.);
  return col*1.0;
}
vec3 stars(vec3 rd){
  vec3 col=vec3(0.);
  for(int k=0;k<2;k++){
    float sc=k==0?150.:280.;
    float th=k==0?.975:.985;
    vec3 p=rd*sc; vec3 id=floor(p); vec3 f=fract(p)-.5;
    float h=hash31(id+float(k)*17.);
    vec3 off=(vec3(hash31(id+3.1),hash31(id+7.7),hash31(id+1.3))-.5)*.6;
    float d=length(f-off);
    float m=step(th,h)*smoothstep(.14,.0,d);
    float tw=.65+.35*sin(uTime*(1.+h*3.)+h*50.);
    col+=m*tw*mix(vec3(.7,.85,1.),vec3(1.,.9,.8),fract(h*91.))*((h-th)/(1.-th))*1.6;
  }
  return col;
}
float ridged(vec2 p){
  float h=0., a=.5;
  for(int i=0;i<4;i++){ h+=(1.-abs(2.*vn(p)-1.))*a; p*=2.07; a*=.5; }
  return h;
}
vec3 skyColor(vec3 rd, vec2 frag){
  float y=rd.y;
  vec3 col=mix(vec3(.012,.035,.07),vec3(.0,.004,.016),smoothstep(0.,.7,y));
  col+=vec3(.025,.08,.12)*exp(-max(y,0.)*8.);
  vec3 au=vec3(0.);
  if(y>-.05){
    col+=stars(rd)*smoothstep(.0,.12,y);
    au=aurora(rd,frag);
    col+=au;
  }
  vec2 dir=normalize(rd.xz+1e-5);
  float mFar=.012+.2*pow(max(ridged(dir*1.4+vec2(3.,7.)),1e-4),2.4);
  float mNear=.004+.14*pow(max(ridged(dir*2.3+vec2(11.,2.)),1e-4),2.8);
  if(y<mFar){
    float t=smoothstep(mFar-.06,mFar,y);
    vec3 m=mix(vec3(.02,.04,.07),vec3(.09,.17,.24),t*t);
    m+=au*.35*t;
    m+=vec3(.35,.55,.65)*smoothstep(mFar-.003,mFar,y)*.35;
    col=m;
  }
  if(y<mNear){
    float t=smoothstep(mNear-.05,mNear,y);
    col=mix(vec3(.004,.008,.016),vec3(.03,.06,.09),t*t)+au*.12*t;
    col+=vec3(.2,.4,.5)*smoothstep(mNear-.002,mNear,y)*.18;
  }
  col+=vec3(.03,.09,.12)*exp(-abs(y)*30.)*.7;
  if(y<0.) col=mix(col,vec3(.004,.01,.018),smoothstep(0.,-.05,y));
  return pow(max(col,vec3(1e-5)),vec3(1.7))*1.35;
}
`;

export const skyVert = /* glsl */ `
varying vec3 vDir;
void main(){
  vDir=position;
  vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_Position=p.xyww;
}
`;

export const skyFrag = /* glsl */ `
uniform float uTime;
varying vec3 vDir;
${noiseGLSL}
${skyGLSL}
void main(){
  vec3 c=skyColor(normalize(vDir),gl_FragCoord.xy);
  c=clamp(c,vec3(0.),vec3(8.));
  gl_FragColor=vec4(c,1.);
}
`;

export const waterVert = /* glsl */ `
varying vec3 vWorld;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  vWorld=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}
`;

export const waterFrag = /* glsl */ `
uniform float uTime;
varying vec3 vWorld;
${noiseGLSL}
${skyGLSL}
vec3 vor(vec2 p){
  vec2 ip=floor(p), fp=fract(p);
  float f1=8., f2=8., id=0.;
  for(int j=-1;j<=1;j++){
    for(int i=-1;i<=1;i++){
      vec2 g=vec2(float(i),float(j));
      vec2 o=hash22(ip+g);
      vec2 r=g+o-fp;
      float d=dot(r,r);
      if(d<f1){ f2=f1; f1=d; id=hash21(ip+g); }
      else if(d<f2){ f2=d; }
    }
  }
  return vec3(sqrt(f1),sqrt(f2),id);
}
void main(){
  vec3 V=vWorld-cameraPosition;
  float dist=max(length(V),1e-4);
  V/=dist;
  vec2 p=vWorld.xz;
  float near=exp(-dist*.02);
  vec3 n=normalize(vec3((vn(p*1.9)-.5)*.06*near,1.,(vn(p*1.9+9.)-.5)*.06*near));
  vec3 R=reflect(V,n);
  R.y=abs(R.y);
  float ndv=clamp(dot(n,-V),0.,1.);
  float F=mix(.3,1.,pow(max(1.-ndv,1e-4),3.));
  vec3 col=skyColor(normalize(R),gl_FragCoord.xy)*F;
  float mask=smoothstep(.2,.7,vn(p*.09+3.));
  vec3 a=vor(p/3.4);
  float ea=(a.y-a.x);
  float wa=.035+fwidth(ea)*1.2;
  float ca=(1.-smoothstep(0.,wa,ea))*step(.15,a.z);
  vec3 b=vor(p/1.05+17.);
  float eb=(b.y-b.x);
  float wb=.05+fwidth(eb)*1.4;
  float cb=(1.-smoothstep(0.,wb,eb))*step(.55,b.z);
  float pulse=.5+.5*sin(uTime*.8+a.z*40.+length(p)*.08);
  float fade=exp(-dist*.014);
  float glowA=exp(-ea*7.)*.07;
  vec3 crackCol=vec3(.25,.85,1.);
  col+=crackCol*(ca*(.35+.6*pulse)*(.4+.6*mask)+cb*.16*mask+glowA*.5*mask)*fade*.9;
  col+=vec3(.9,1.,1.)*ca*(pulse*pulse*pulse)*.25*fade;
  col+=vec3(.001,.004,.008);
  float far=smoothstep(300.,780.,dist);
  col=mix(col,vec3(.003,.012,.02),far*.5);
  col=clamp(col,vec3(0.),vec3(8.));
  gl_FragColor=vec4(col,.82);
}
`;

export const petalVert = /* glsl */ `
attribute float aLayer;
attribute float aSeed;
attribute vec4 aInst;
uniform float uTime;
uniform float uMirror;
uniform float uSway;
uniform float uGrow;
uniform float uTile;
varying vec3 vWorld;
varying vec3 vN;
varying vec2 vUv;
varying float vLayer;
varying float vSeed;
varying float vTint;
varying float vBright;
varying float vGrowVis;
varying float vTileFade;
void main(){
  vec3 p=position;
  float tip=uv.y*uv.y;
  float ph=uTime*.7+aSeed*6.2831+aInst.y;
  p.y+=sin(ph)*.014*tip*uSway;
  p.xz*=1.+sin(ph*.8)*.012*tip*uSway;
  // Petal bloom growth from outer/base to inner/tip
  float startT=0.34+0.32*(aLayer*0.85+aSeed*0.15);
  float g=smoothstep(startT,min(1.,startT+0.34),uGrow);
  vGrowVis=g;
  float unfold=mix(0.18,1.,g);
  p.xz*=unfold;
  p.y*=mix(0.35,1.,g);
  mat4 M=modelMatrix*instanceMatrix;
  vec4 wp=M*vec4(p,1.);
  vTileFade=1.0;
  if(uTile>0.5){
    vec2 c=vec2(M[3][0],M[3][2]);
    vec2 rel=mod(c-cameraPosition.xz+uTile*0.5,uTile)-uTile*0.5;
    vec2 wc=cameraPosition.xz+rel;
    wp.xz+=wc-c;
    vTileFade=1.0-smoothstep(uTile*0.36,uTile*0.49,length(rel));
  }
  vec3 nr=normalize(mat3(M)*normal);
  wp.y+=(.014+.012*sin(uTime*.6+aInst.y))*uSway;
  if(uMirror>.5){ wp.y=-wp.y; nr.y=-nr.y; }
  vWorld=wp.xyz; vN=nr; vUv=uv; vLayer=aLayer; vSeed=aSeed; vTint=aInst.x; vBright=aInst.z;
  gl_Position=projectionMatrix*viewMatrix*wp;
}
`;

export const petalFrag = /* glsl */ `
uniform float uTime;
uniform float uMirror;
uniform float uSolid;
uniform float uFogK;
uniform float uMirrorGain;
uniform float uGain;
varying vec3 vWorld;
varying vec3 vN;
varying vec2 vUv;
varying float vLayer;
varying float vSeed;
varying float vTint;
varying float vBright;
varying float vGrowVis;
varying float vTileFade;
${noiseGLSL}
void main(){
  if(vGrowVis<=0.005 || vTileFade<=0.005) discard;
  vec3 N=normalize(vN);
  if(!gl_FrontFacing) N=-N;
  vec3 Vv=normalize(cameraPosition-vWorld);
  float ndv=abs(dot(N,Vv));
  float fres=pow(max(1.-ndv,1e-4),2.2);
  vec2 cell=vec2(vUv.x*6.,vUv.y*11.);
  float h=hash21(floor(cell)+vSeed*31.);
  vec2 cf=fract(cell);
  float fe=smoothstep(0.,.08,min(min(cf.x,1.-cf.x),min(cf.y,1.-cf.y)));
  float vd=abs(fract(vUv.x*14.)-.5);
  float vein=smoothstep(.4,.5,vd);
  float mid=exp(-pow((vUv.x-.5)*9.,2.));
  vec3 ice=vec3(.34,.72,.98);
  vec3 pale=vec3(.76,.9,.98);
  vec3 warm=vec3(.96,.48,.22);
  vec3 pink=vec3(.9,.5,.96);
  vec3 col=mix(ice,pale,smoothstep(.2,1.,vUv.y)*.75+fres*.25);
  col=mix(col,pink,vTint*.45*smoothstep(.4,1.,vUv.y));
  float baseGlow=(1.-smoothstep(0.,.45,vUv.y))*(.25+.55*vLayer);
  col=mix(col,warm,baseGlow*.72);
  float edge=smoothstep(.78,1.,abs(vUv.x*2.-1.))*smoothstep(0.,.18,vUv.y);
  // Attenuate dense center overlap so individual petals and veins stay crisp
  float centerDamp=mix(0.32,1.,smoothstep(0.05,0.55,vUv.y));
  float a=(.04+fres*.36+vein*.11+mid*.06+edge*.24+h*.05+baseGlow*.12+(1.-fe)*.06)*centerDamp;
  a+=smoothstep(.92,1.,vUv.y)*.14;
  float up=N.y*.5+.5;
  col+=vec3(.04,.28,.26)*up*.35*fres+vec3(.2,.08,.34)*(1.-up)*.22*fres;
  col*=vBright;
  float dist=length(cameraPosition-vWorld);
  float fog=exp(-pow(max(dist*uFogK,1e-4),1.6));
  float mf=mix(1.,exp(-abs(vWorld.y)*.8)*uMirrorGain,uMirror);
  gl_FragColor=vec4(col*0.78*uGain,clamp(a*.42*uGain*uSolid*fog*mf*vGrowVis*vTileFade,0.,0.92));
}
`;

export const crystalVert = /* glsl */ `
attribute vec4 aInst;
uniform float uMirror;
uniform float uTile;
varying vec3 vWorld;
varying vec3 vN;
varying float vH;
varying float vRnd;
varying float vTileFade;
void main(){
  mat4 M=modelMatrix*instanceMatrix;
  vec4 wp=M*vec4(position,1.);
  vTileFade=1.0;
  if(uTile>0.5){
    vec2 c=vec2(M[3][0],M[3][2]);
    vec2 rel=mod(c-cameraPosition.xz+uTile*0.5,uTile)-uTile*0.5;
    vec2 wc=cameraPosition.xz+rel;
    wp.xz+=wc-c;
    vTileFade=1.0-smoothstep(uTile*0.36,uTile*0.49,length(rel));
  }
  vec3 nr=normalize(mat3(M)*normal);
  if(uMirror>.5){ wp.y=-wp.y; nr.y=-nr.y; }
  vWorld=wp.xyz; vN=nr; vH=clamp(position.y,0.,1.); vRnd=aInst.x;
  gl_Position=projectionMatrix*viewMatrix*wp;
}
`;

export const crystalFrag = /* glsl */ `
uniform float uTime;
uniform float uMirror;
uniform float uFogK;
uniform float uMirrorGain;
varying vec3 vWorld;
varying vec3 vN;
varying float vH;
varying float vRnd;
varying float vTileFade;
void main(){
  if(vTileFade<=0.005) discard;
  vec3 N=normalize(vN);
  if(!gl_FrontFacing) N=-N;
  vec3 V=normalize(cameraPosition-vWorld);
  float fres=pow(max(1.-abs(dot(N,V)),1e-4),2.);
  float spec=pow(max(dot(reflect(-V,N),normalize(vec3(.3,.8,-.5))),1e-4),24.);
  vec3 c=mix(vec3(.3,.75,1.),vec3(.7,.5,1.),vRnd);
  c=mix(c,vec3(.95,.98,1.),vH*.5);
  float core=(1.-vH)*.28;
  float a=.08+fres*.5+core+spec*.6;
  float dist=length(cameraPosition-vWorld);
  float fog=exp(-pow(max(dist*uFogK,1e-4),1.6));
  float mf=mix(1.,exp(-abs(vWorld.y)*.8)*uMirrorGain,uMirror);
  float pulse=.85+.15*sin(uTime*1.1+vRnd*30.);
  gl_FragColor=vec4(c*1.15*pulse,a*fog*mf*vTileFade);
}
`;

export const glowVert = /* glsl */ `
attribute float aScale;
uniform float uMirror;
uniform float uSize;
uniform float uViewH;
uniform float uTile;
varying float vFog;
uniform float uFogK;
void main(){
  vec3 p=position;
  float tileFade=1.0;
  if(uTile>0.5){
    vec2 rel=mod(p.xz-cameraPosition.xz+uTile*0.5,uTile)-uTile*0.5;
    p.xz=cameraPosition.xz+rel;
    tileFade=1.0-smoothstep(uTile*0.36,uTile*0.49,length(rel));
  }
  if(uMirror>.5) p.y=-p.y;
  vec4 mv=viewMatrix*modelMatrix*vec4(p,1.);
  float d=max(-mv.z,.05);
  gl_PointSize=clamp(uSize*aScale*projectionMatrix[1][1]*uViewH*.5/d,1.,700.);
  vFog=exp(-pow(max(d*uFogK,1e-4),1.6))*(uMirror>.5?.35:1.)*tileFade;
  gl_Position=projectionMatrix*mv;
}
`;

export const glowFrag = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
varying float vFog;
void main(){
  vec2 c=gl_PointCoord-.5;
  float r=length(c)*2.;
  if(r>1.) discard;
  float g=exp(-r*r*10.)*smoothstep(1.,0.75,r);
  vec3 col=mix(vec3(1.,.5,.2),vec3(1.,.9,.8),exp(-r*r*14.));
  float a=g*uIntensity*.38*vFog*(.9+.1*sin(uTime*1.3));
  gl_FragColor=vec4(col*1.1,a);
}
`;

export const stripVert = /* glsl */ `
attribute vec3 aPos;
attribute vec3 aU;
attribute vec3 aV;
attribute vec2 aSize;
attribute vec4 aMeta;
attribute vec4 aExtra;
uniform float uGrow;
varying vec2 vUv;
varying vec3 vWorld;
varying vec4 vMeta;
varying vec4 vExtra;
varying float vGrowVis;
void main(){
  float startT=0.36+0.34*(aMeta.z*0.7+aMeta.y*0.3);
  float g=smoothstep(startT,min(1.,startT+0.3),uGrow);
  vGrowVis=g;
  vec3 p=aPos;
  p.xz*=mix(0.2,1.,g);
  p.y*=mix(0.35,1.,g);
  vec3 local=p+aU*position.x*aSize.x*g+aV*position.y*aSize.y*g;
  vec4 wp=modelMatrix*vec4(local,1.);
  vWorld=wp.xyz;
  vUv=position.xy+.5;
  vMeta=aMeta;
  vExtra=aExtra;
  gl_Position=projectionMatrix*viewMatrix*wp;
}
`;

export const stripFrag = /* glsl */ `
uniform sampler2D uAtlas;
uniform float uTime;
uniform float uRows;
uniform float uTypo;
uniform float uHeroGlow;
uniform float uFocus;
uniform float uDof;
varying vec2 vUv;
varying vec3 vWorld;
varying vec4 vMeta;
varying vec4 vExtra;
varying float vGrowVis;
void main(){
  if(vGrowVis<=0.005) discard;
  vec2 uv=vUv;
  if(!gl_FrontFacing) uv.x=1.-uv.x;
  float crop=vMeta.w;
  float cx=(uv.x-.5)*crop+.5;
  float dist=length(cameraPosition-vWorld);
  float coc=abs(dist-uFocus)*uDof;
  float bias=min(coc*3.,6.);
  float row=vMeta.x;
  float g=texture2D(uAtlas,vec2(cx,(row+1.-uv.y)/uRows),bias).r;
  float rnd=vMeta.y;
  float layer=vMeta.z;
  float hero=vExtra.y;
  float tw=.65+.35*sin(uTime*1.5+rnd*60.);
  float spark=pow(max(0.,sin(uTime*.55+rnd*91.)),48.)*1.2;
  vec3 base=mix(vec3(.45,.78,1.),vec3(.9,.96,1.),rnd*.7);
  float warm=(1.-smoothstep(0.,.42,vExtra.x))*(.2+.65*layer);
  base=mix(base,vec3(.95,.55,.28),warm*.75);
  base=mix(base,vec3(.88,.55,.98),step(.93,rnd)*.4);
  float rect=smoothstep(0.,.12,uv.x)*smoothstep(1.,.88,uv.x)*smoothstep(0.,.2,uv.y)*smoothstep(1.,.8,uv.y);
  float centerDamp=mix(0.32,1.,smoothstep(0.08,0.55,vExtra.x));
  float I=(g*(.68+spark)*tw+rect*.02+warm*.03)*uTypo*centerDamp;
  I*=1.-.45*layer*(1.-smoothstep(0.,.5,vExtra.x));
  float dim=1.-.55*uHeroGlow*(1.-hero);
  I*=dim;
  I*=1.+hero*uHeroGlow*(.55+.18*sin(uTime*2.));
  vec3 col=base+vec3(.18)*hero*uHeroGlow;
  float soft=1./(1.+coc*coc*2.);
  gl_FragColor=vec4(col*0.95,clamp(I*soft*vGrowVis,0.,0.85));
}
`;

export const particleVert = /* glsl */ `
attribute vec4 aData;
uniform float uTime;
uniform float uViewH;
uniform float uFocus;
uniform float uDof;
uniform vec3 uBox;
uniform float uSize;
uniform float uFall;
uniform float uFloor;
uniform float uMaxPx;
varying float vA;
varying float vSoft;
varying float vStar;
varying vec3 vC;
void main(){
  vec3 p=position;
  p.y-=uTime*aData.y*uFall;
  p.x+=sin(uTime*.35+aData.x*6.2831)*.6;
  p.z+=cos(uTime*.28+aData.x*12.)*.6;
  vec3 rel=mod(p-cameraPosition+uBox*.5,uBox)-uBox*.5;
  vec3 wp=cameraPosition+rel;
  vec4 mv=viewMatrix*vec4(wp,1.);
  float d=max(-mv.z,.02);
  float coc=abs(d-uFocus)*uDof;
  float k=1.+coc*.9;
  float sz=uSize*aData.z*k;
  gl_PointSize=clamp(sz*projectionMatrix[1][1]*uViewH*.5/d,1.,uMaxPx);
  vec3 q=abs(rel)/(uBox*.5);
  float edge=1.-smoothstep(.75,1.,max(q.x,max(q.y,q.z)));
  float tw=.6+.4*sin(uTime*(1.+aData.w*3.)+aData.x*40.);
  vA=edge*tw/(k*k)*step(uFloor,wp.y);
  vSoft=clamp(coc*.5,0.,1.);
  vStar=step(.82,aData.w);
  float h=fract(aData.x*7.31);
  vC=h<.6?mix(vec3(.6,.85,1.),vec3(1.),fract(h*9.)):(h<.85?vec3(1.,.82,.55):vec3(.9,.65,1.));
  gl_Position=projectionMatrix*mv;
}
`;

export const particleFrag = /* glsl */ `
varying float vA;
varying float vSoft;
varying float vStar;
varying vec3 vC;
void main(){
  vec2 c=gl_PointCoord-.5;
  float r=length(c)*2.;
  if(r>1.) discard;
  float core=exp(-r*r*mix(14.,3.,vSoft))*smoothstep(1.,0.76,r);
  float ang=atan(c.y,c.x+1e-5);
  float rays=pow(abs(cos(ang*3.)),30.)*exp(-r*3.5)*vStar*(1.-vSoft)*smoothstep(1.,0.76,r);
  float a=max((core+rays*.9)*vA,0.);
  gl_FragColor=vec4(vC*1.4,a);
}
`;

export const lensVert = /* glsl */ `
void main(){ gl_Position=vec4(position.xy,0.,1.); }
`;

export const lensFrag = /* glsl */ `
uniform sampler2D uTex;
uniform vec2 uCenter;
uniform float uRadius;
uniform float uTime;
uniform float uAlpha;
void main(){
  vec2 p=gl_FragCoord.xy-uCenter;
  float d=length(p);
  float R=uRadius;
  if(d>R+26.) discard;
  vec2 uv=p/(2.*R)+.5;
  vec2 dir=p/max(d,1.);
  float ab=smoothstep(.6,1.,d/R)*.006;
  vec3 col;
  col.r=texture2D(uTex,uv+dir*ab).r;
  col.g=texture2D(uTex,uv).g;
  col.b=texture2D(uTex,uv-dir*ab).b;
  col*=1.35;
  float inside=1.-smoothstep(R-1.5,R,d);
  float nd=d/R;
  col*=mix(1.,.55,smoothstep(.55,1.,nd));
  col+=vec3(.01,.025,.04)*(1.-nd*nd);
  vec2 hp=p/R-vec2(-.45,.5);
  float hl=smoothstep(.55,.0,length(hp*vec2(1.,1.6)))*.07;
  col+=vec3(.7,.9,1.)*hl;
  float ring=smoothstep(R-3.,R-1.,d)*(1.-smoothstep(R,R+1.5,d));
  float ang=atan(p.y,p.x+1e-5);
  vec3 ringCol=mix(vec3(.55,.85,1.),vec3(.95,.8,1.),.5+.5*sin(ang*2.+uTime*.8));
  float halo=exp(-max(d-R,0.)*.18)*step(R,d)*.55;
  vec3 outc=col*inside+ringCol*(ring*1.2+halo);
  float a=clamp(inside+ring+halo,0.,1.);
  outc/=max(a,.001);
  gl_FragColor=vec4(pow(max(outc,0.),vec3(1./2.2)),a*uAlpha);
}
`;

export const stemVert = /* glsl */ `
attribute vec2 aGrowRange;
attribute float aPart;
uniform float uTime;
uniform float uGrow;
varying vec3 vWorld;
varying vec3 vN;
varying vec2 vUv;
varying float vPart;
varying float vVis;
varying float vEdge;
void main(){
  float g=smoothstep(aGrowRange.x,aGrowRange.y,uGrow);
  vVis=g;
  vEdge=smoothstep(aGrowRange.x,aGrowRange.y,uGrow)*(1.-smoothstep(aGrowRange.y,min(1.,aGrowRange.y+0.12),uGrow));
  vec3 p=position;
  // Gentle sway when grown
  float sway=sin(uTime*0.8+p.y*1.5)*0.012*smoothstep(-1.6,0.1,p.y);
  p.x+=sway;
  if(aPart>0.5 && aPart<1.5){
    // Leaf unfurl scale from base (uv.y = 0)
    float sc=mix(0.1,1.,g);
    p=mix(p*0.92,p,sc);
  }
  vec4 wp=modelMatrix*vec4(p,1.);
  vec3 nr=normalize(mat3(modelMatrix)*normal);
  vWorld=wp.xyz;
  vN=nr;
  vUv=uv;
  vPart=aPart;
  gl_Position=projectionMatrix*viewMatrix*wp;
}
`;

export const stemFrag = /* glsl */ `
uniform float uTime;
varying vec3 vWorld;
varying vec3 vN;
varying vec2 vUv;
varying float vPart;
varying float vVis;
varying float vEdge;
void main(){
  if(vVis<=0.005) discard;
  vec3 N=normalize(vN);
  if(!gl_FrontFacing) N=-N;
  vec3 V=normalize(cameraPosition-vWorld);
  float ndv=abs(dot(N,V));
  float fres=pow(max(1.-ndv,0.),2.1);
  vec3 stemCol=vec3(0.16,0.68,0.58);
  vec3 leafCol=vec3(0.22,0.78,0.68);
  vec3 iceRim=vec3(0.55,0.9,1.0);
  vec3 col=mix(stemCol,leafCol,step(0.5,vPart));
  // Subtle leaf veins
  float vein=0.0;
  if(vPart>0.5 && vPart<1.5){
    float mid=exp(-pow((vUv.x-0.5)*10.,2.));
    float ribs=smoothstep(0.42,0.5,abs(fract((vUv.y*8.+abs(vUv.x-0.5)*3.))-0.5));
    vein=mid*0.35+ribs*0.12;
  }
  col=mix(col,iceRim,fres*0.65+vein*0.4);
  col+=vec3(0.75,0.95,1.0)*vEdge*0.55;
  float a=(0.14+fres*0.46+vein*0.2+vEdge*0.25)*vVis;
  gl_FragColor=vec4(col*0.85,clamp(a,0.,0.72));
}
`;

export const sparkleVert = /* glsl */ `
attribute vec4 aSpark;
uniform float uTime;
uniform float uViewH;
uniform float uGrow;
varying float vAlpha;
varying vec3 vCol;
void main(){
  // aSpark: x = phase [0..1], y = radius, z = speed, w = hue
  float t=aSpark.x;
  // Active window around growth front
  float front=uGrow;
  float distToFront=abs(t-front);
  float active=smoothstep(0.28,0.0,distToFront)*smoothstep(0.0,0.06,uGrow)*(1.-smoothstep(0.92,1.0,uGrow));
  // Spiral around stem (-1.65 to 0.05) then expand into flower crown (0.05 to 0.75)
  float y=mix(-1.65,0.75,t);
  float spread=smoothstep(0.35,0.95,t);
  float r=mix(0.05+aSpark.y*0.14,0.18+aSpark.y*0.95,spread);
  float ang=t*18.0+uTime*1.8*aSpark.z+aSpark.y*6.2831;
  vec3 p=vec3(cos(ang)*r,y+sin(uTime*3.+aSpark.y*12.)*0.04,sin(ang)*r);
  vec4 mv=viewMatrix*modelMatrix*vec4(p,1.);
  float d=max(-mv.z,0.05);
  float sz=(0.025+0.045*aSpark.z)*(0.6+0.4*sin(uTime*6.+aSpark.y*30.));
  gl_PointSize=clamp(sz*projectionMatrix[1][1]*uViewH*0.5/d,1.5,38.0);
  vAlpha=active*(0.65+0.35*sin(uTime*5.+aSpark.y*20.));
  vCol=mix(vec3(0.45,0.88,1.0),vec3(1.0,0.78,0.48),aSpark.w);
  gl_Position=projectionMatrix*mv;
}
`;

export const sparkleFrag = /* glsl */ `
varying float vAlpha;
varying vec3 vCol;
void main(){
  if(vAlpha<=0.01) discard;
  vec2 c=gl_PointCoord-0.5;
  float r=length(c)*2.0;
  if(r>1.0) discard;
  float g=exp(-r*r*8.0)*smoothstep(1.0,0.7,r);
  gl_FragColor=vec4(vCol*1.25,g*vAlpha);
}
`;
