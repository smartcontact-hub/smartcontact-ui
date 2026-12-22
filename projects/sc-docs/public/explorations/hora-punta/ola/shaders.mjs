// Todos los shaders. Sin texturas externas: ruido, nubes, montañas y agua salen de fórmulas.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D;
const float PI=3.14159265;
uniform vec3 uSun;
const vec3 SUNC=vec3(1.0,.84,.62)*5.2;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 atm(vec3 d){
 float e=max(d.y,0.),s=max(dot(d,uSun),0.);
 vec3 c=mix(vec3(.60,.74,.88),vec3(.085,.235,.56),1.-exp(-e*3.6));
 float w=pow(max(dot(normalize(d.xz),normalize(uSun.xz)),0.),2.);
 c=mix(c,vec3(1.05,.90,.68),exp(-e*9.)*(.30+.55*w));
 c+=vec3(1.,.80,.52)*(.34*pow(s,5.)+.55*pow(s,28.)+1.5*pow(s,220.));
 return c;}
float el2v(float y){float e=asin(clamp(y,-1.,1.))/(PI*.5);return e<=0.?0.:(-.2+sqrt(.04+3.2*e))/1.6;}
vec2 dir2uv(vec3 d){return vec2(atan(d.x,-d.z)/(2.*PI)+.5,el2v(d.y));}
`;
const WAVEGL = `
uniform sampler2D uT1,uT2;uniform vec2 uEdge;uniform float uTime,uAlto;
const float PMIN=-160.,PMAX=100.,NP=261.,NS=256.;
vec4 tab(sampler2D t,float p,float s){vec2 u=vec2(clamp(s,0.,1.)*(NS-1.),(clamp(p,PMIN,PMAX)-PMIN)/(PMAX-PMIN)*(NP-1.));
 ivec2 i=ivec2(min(floor(u),vec2(NS-2.,NP-2.)));vec2 f=u-vec2(i);
 return mix(mix(texelFetch(t,i,0),texelFetch(t,i+ivec2(1,0),0),f.x),mix(texelFetch(t,i+ivec2(0,1),0),texelFetch(t,i+ivec2(1,1),0),f.x),f.y);}
float hmod(float x){return uAlto*(.95+.06*sin(x*.031)+.04*sin(x*.077+1.));}
float phaseAt(float x){float a=x-uEdge.x,b=uEdge.y-x,k=14.,h=clamp(.5+.5*(b-a)/k,0.,1.);
 return clamp(mix(b,a,h)-k*h*(1.-h)+2.*sin(x*.21)+1.2*sin(x*.53),PMIN,PMAX);}
`;
export const S = {};
S.quadVS = `#version 300 es
out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0,1);}`;

// ---------- horneados al cargar ----------
S.waterTex = HEAD + `in vec2 uv;out vec4 o;
void main(){vec2 g=vec2(0);float h=0.;
 for(int i=0;i<72;i++){float fi=float(i);vec2 r=hash2(vec2(fi,7.3)),q=hash2(vec2(fi,91.7));
  float k=2.+pow(r.x,1.7)*52.;float a=(q.x-.5)*3.6+(q.y>.8?1.6:0.);
  vec2 w=floor(vec2(sin(a),cos(a))*k+.5);float l=length(w);if(l<1.)continue;
  float ph=dot(w,uv)*2.*PI+r.y*40.;float am=.055*pow(l/6.,-.12);
  float sn=sin(ph);h+=am/l*6.*sn; // crestas algo afiladas
  g+=normalize(w)*am*cos(ph)*(1.+.7*sn);}
 o=vec4(g,h,dot(g,g));}`;
S.foamTex = HEAD + `in vec2 uv;out vec4 o;
float cell(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);float a=9.,b=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=vec2(x,y);vec2 r=c+hash2(mod(i+c,n)+n)-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}
 return sqrt(b)-sqrt(a);}
float pn(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(mod(i,n)),hash(mod(i+vec2(1,0),n)),f.x),mix(hash(mod(i+vec2(0,1),n)),hash(mod(i+vec2(1,1),n)),f.x),f.y);}
float fb(vec2 p,float n){return pn(p,n)*.5+pn(p,n*2.)*.25+pn(p,n*4.)*.13+pn(p,n*8.)*.07+pn(p,n*16.)*.05;}
void main(){vec2 w=uv+vec2(fb(uv,5.),fb(uv+.37,5.))*.11-.05;w=fract(w);
 float a=1.-smoothstep(.0,.32,cell(w,9.)),b=1.-smoothstep(0.,.38,cell(fract(w+.3),21.)),c=1.-smoothstep(0.,.45,cell(uv,47.));
 float lace=a*.5+b*.32+c*.18;float f=fb(uv,6.);
 o=vec4(clamp(lace*.75+f*.35,0.,1.),f,fb(uv+.61,14.),1);}`;
S.sky = HEAD + `in vec2 uv;out vec4 o;uniform sampler3D uN;
float cov(vec2 p){return texture(uN,vec3(p/21000.,.13)).r*.62+texture(uN,vec3(p/8300.,.57)).r*.38;}
float dens(vec3 p,bool hi){
 float h=(p.y-950.)/1500.;if(h<0.||h>1.)return 0.;
 float c=smoothstep(.545,.74,cov(p.xz));if(c<=0.)return 0.;
 vec4 a=texture(uN,p/2600.);
 float top=.22+.78*c*a.r*1.5;
 float d=c*1.15+(a.g-.5)*.85-.42-smoothstep(top*.25,top,h)*.85;
 d*=smoothstep(0.,.05,h);
 if(d<=0.)return 0.;
 if(hi){vec4 b=texture(uN,p/780.+.2);d-=(1.-b.g)*.34*(1.-.5*d);d-=(1.-texture(uN,p/230.).g)*.13;}
 return clamp(d*2.6,0.,1.);}
float ridge(vec2 p){float s=0.,a=.5,w=1.;for(int i=0;i<7;i++){float n=1.-abs(vn(p)*2.-1.);n*=n*w;w=clamp(n*1.7,0.,1.);s+=n*a;a*=.5;p=mat2(1.62,1.18,-1.18,1.62)*p;}return s;}
float bump(vec2 p,vec2 c,vec2 r){vec2 q=(p-c)/r;return max(0.,1.-dot(q,q));}
float land(vec2 p){
 vec2 w=p+vec2(vn(p/310.),vn(p/310.+9.))*170.-85.;float h=0.;
 float a=bump(w,vec2(-2150,1250),vec2(1150,850));if(a>0.)h=max(h,pow(a,.62)*900.*(.30+.92*ridge(w/620.)));
 a=bump(w,vec2(-3700,2300),vec2(1500,1300));if(a>0.)h=max(h,pow(a,.7)*1000.*(.35+.8*ridge(w/800.+3.)));
 a=bump(w,vec2(500,3500),vec2(2700,1500));if(a>0.)h=max(h,pow(a,.6)*900.*(.22+.95*ridge(w/760.+5.)));
 a=bump(w,vec2(3300,2500),vec2(1500,1050));if(a>0.)h=max(h,pow(a,.8)*560.*(.45+.6*ridge(w/900.+1.)));
 a=bump(w,vec2(-900,-5600),vec2(420,300));if(a>0.)h=max(h,a*260.*(.4+.8*ridge(w/330.)));
 a=bump(w,vec2(1500,-6000),vec2(700,300));if(a>0.)h=max(h,a*200.*(.4+.8*ridge(w/300.+4.)));
 return h-6.;}
void main(){
 float az=(uv.x-.5)*2.*PI,el=(.2*uv.y+.8*uv.y*uv.y)*PI*.5;
 vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)),c=atm(d);
 float s=dot(d,uSun);
 // cirros peinados
 if(d.y>.02){vec2 p=d.xz/(d.y+.14);p=mat2(.82,.57,-.57,.82)*p;
  float w=texture(uN,vec3(p*vec2(.05,.30)+.1,.3)).r*.6+texture(uN,vec3(p*vec2(.13,1.1),.7)).r*.4;
  float m=texture(uN,vec3(p*.07,.9)).r;
  float k=smoothstep(.50,.78,w)*smoothstep(.42,.62,m)*smoothstep(.02,.2,d.y);
  c=mix(c,vec3(.95,.93,.92)+vec3(1.,.8,.55)*pow(max(s,0.),6.)*1.0,k*.6);}
 // cúmulos por marcha de rayos
 if(d.y>.004){
  float t0=950./d.y,t1=min(2450./d.y,60000.);
  if(t0<46000.){float T=1.;vec3 L=vec3(0);const int N=110;float dt=(t1-t0)/float(N),t=t0+dt*hash(gl_FragCoord.xy);float dist=0.;
   float ph=.55+1.5*pow(max(s,0.),8.)+.5*pow(max(s,0.),2.);
   for(int i=0;i<N;i++){vec3 p=d*t;float q=dens(p,true);
    if(q>.002){float l=0.;for(int j=1;j<=5;j++)l+=dens(p+uSun*float(j*j)*26.,j<3)*float(2*j-1)*26.;
     float h=(p.y-950.)/1500.;
     float sh=exp(-l*.011)*.8+exp(-l*.0022)*.24;float pw=1.-exp(-q*5.);
     vec3 col=vec3(1.,.90,.76)*2.1*sh*ph*mix(.55,1.,pw)+mix(vec3(.30,.38,.52),vec3(.50,.60,.76),h)*.75;
     float a=1.-exp(-q*min(dt,90.)*.03);L+=T*a*col;dist+=T*a*t;T*=1.-a;if(T<.01)break;}
    t+=dt;}
   float A=1.-T;if(A>.001){dist/=A;float f=exp(-dist/21000.);c=mix(c,c*T+L,f);}}}
 // montañas
 if(d.y<.42){float t=500.;bool hit=false;vec3 p;float y0=2.;
  for(int i=0;i<340;i++){p=vec3(0,y0,0)+d*t;float h=land(p.xz);if(p.y<h){hit=true;break;}t+=max(3.5,(p.y-h)*.32);if(t>8200.)break;}
  if(hit){float e=2.5+t*.0006;float h=land(p.xz);vec3 n=normalize(vec3(h-land(p.xz+vec2(e,0)),e,h-land(p.xz+vec2(0,e))));vec2 bq=p.xz/19.;float b0=vn(bq)+.6*vn(bq*2.7);n=normalize(n+vec3(b0-vn(bq+vec2(.4,0))-.6*vn(bq*2.7+vec2(1.08,0)),0,b0-vn(bq+vec2(0,.4))-.6*vn(bq*2.7+vec2(0,1.08)))*.95);
   float sh=1.,tt=12.;for(int i=0;i<34;i++){vec3 q=p+uSun*tt;float g=q.y-land(q.xz);sh=min(sh,.5+g*9./tt);if(sh<0.)break;tt+=max(12.,g*.5);}sh=clamp(sh,0.,1.);
   float g1=vn(p.xz/26.),g2=vn(p.xz/7.),dry=smoothstep(2300.,3300.,p.x)*.8;
   vec3 veg=mix(vec3(.012,.036,.008),vec3(.060,.092,.018),g1*.6+g2*.4);veg=mix(veg,vec3(.12,.092,.045),dry*(.6+.4*g1));
   vec3 rock=mix(vec3(.050,.040,.030),vec3(.095,.075,.052),g2);
   vec3 al=mix(rock,veg,smoothstep(.22,.48,n.y+.16*(g1-.5)));
   al=mix(vec3(.62,.52,.38),al,smoothstep(2.,16.,p.y+g1*7.));
   float ao=.45+.55*smoothstep(0.,.7,ridge(p.xz/620.));
   vec3 col=al*(SUNC*.72*max(dot(n,uSun),0.)*sh+vec3(.34,.46,.66)*(.5+.5*n.y)*1.05*ao+vec3(.25,.24,.12)*max(0.,.4-n.y)*.5);
   float f=1.-exp(-t/13000.);f=max(f,.34*exp(-p.y/45.));vec3 hz=atm(normalize(vec3(d.x,.05,d.z)));
   c=mix(col,hz*.86,f);}
  // rompiente blanca al pie de la costa
  float hh=land(normalize(d.xz)*1.);
 }
 o=vec4(min(c,vec3(60.)),1);}`;

// ---------- espuma persistente (coordenadas x,s del perfil) ----------
S.fmap = HEAD + WAVEGL + `in vec2 uv;out vec4 o;uniform sampler2D uPrev;uniform vec4 uWin;uniform float uDt;
uniform vec4 uR0,uR1;uniform float uWake;
void main(){float x=uWin.x+uv.x*uWin.z,s=uv.y,p=phaseAt(x);vec4 g=tab(uT1,p,s);float ds=max(length(g.zw),1.);
 float v=sqrt(max(225.-19.6*g.y,20.));float sp=s+v/ds*uDt;float xp=(x-uWin.y)/uWin.z;
 vec2 f=(xp<0.||xp>1.||sp>1.)?vec2(0):texture(uPrev,vec2(xp,sp)).rg;
 f*=vec2(exp(-uDt*.42),exp(-uDt*1.6));
 if(uWake>0.){vec2 a=uR0.xy,b=uR1.xy,q=vec2(x,s),k=vec2(1,uR1.z);vec2 A=(q-a)*k,B=(b-a)*k;float h=clamp(dot(A,B)/(dot(B,B)+1e-5),0.,1.);
  float D=length(A-B*h);f=max(f,vec2(1,1)*uWake*smoothstep(uR1.w,uR1.w*.35,D));}
 float k=s*15.;
 float src=mix(.45,1.,smoothstep(-110.,-45.,p))*smoothstep(-16.,-32.,p)*smoothstep(3.2,4.6,k)*smoothstep(13.6,12.9,k);
 src=max(src,smoothstep(-2.,-9.,p)*exp(-pow((k-12.85)/.35,2.))*.9);
 f.r=max(f.r,src*.96);o=vec4(f,0,1);}`;

// ---------- agua ----------
S.waterVS = HEAD + WAVEGL + `layout(location=0)in vec3 a;uniform mat4 uVP;uniform vec3 uCam,uRider;uniform sampler2D uW,uFT;
out vec3 vP,vN,vT;out vec2 vQ,vPS;out vec4 vL;out float vZ;
float ridges(float x,float z){float h=0.;
 if(z<-60.){float m=smoothstep(-70.,-125.,z);h+=m*5.2*exp(-pow((z+185.+9.*sin(x*.011))/27.,2.))+m*4.2*exp(-pow((z+330.+12.*sin(x*.009+2.))/33.,2.));
  h+=m*(1.1*sin(z*.045+x*.008)+.7*sin(z*.09-x*.02+1.));}
 if(z>70.){float m=smoothstep(75.,110.,z)*smoothstep(900.,500.,z);h+=m*(1.3*exp(-pow((z-150.+7.*sin(x*.03))/7.,2.))+1.2*exp(-pow((z-250.+9.*sin(x*.021+1.))/8.,2.))+1.*exp(-pow((z-380.)/9.,2.)));}
 return h;}
void main(){
 float g=a.x,x=uCam.x+95.*g+3900.*g*g*g*g*g,s=a.y;
 float e=.06+.6*abs(g);float p=phaseAt(x),pa=phaseAt(x-e),pb=phaseAt(x+e);
 vec4 w=tab(uT1,p,s),wa=tab(uT1,pa,s),wb=tab(uT1,pb,s);vec4 l=tab(uT2,p,s);
 float m=hmod(x);vec3 P=vec3(x,w.y*m,w.x+a.z);
 vec3 Px=normalize(vec3(2.*e,wb.y*hmod(x+e)-wa.y*hmod(x-e),wb.x-wa.x)),Ps=normalize(vec3(0,w.w*m,w.z));
 float fade=exp(-abs(g)*2.2);
 if(a.z!=0.){float r=ridges(x,P.z),d=1.;P.y+=r;Ps=normalize(vec3(0,(ridges(x,P.z+d)-ridges(x,P.z-d))/(2.*d),1));Px=normalize(vec3(1,(ridges(x+d,P.z)-ridges(x-d,P.z))/(2.*d),0));l=vec4(1,1,1,l.w);}
 vec3 N=normalize(cross(Ps,Px));
 float q=l.w+a.z+uTime*15.;
 // picado del mar: ondas medias, apagadas junto a la tabla
 float near=smoothstep(1.5,7.,distance(P,uRider));
 float amp=(.62+1.15*smoothstep(-16.,-60.,P.z)+.45*smoothstep(22.,60.,P.z))*near*mix(.45,1.,smoothstep(9.,-1.,P.y*step(abs(P.z),40.)))*step(0.,1.);
 vec2 c1=vec2(x/63.,q/41.)+uTime*vec2(.006,.013),c2=vec2(x/23.,q/19.)-uTime*vec2(.012,-.02);
 vec4 n1=textureLod(uW,c1,3.),n2=textureLod(uW,c2,3.);
 float D=amp*(n1.b*1.5+n2.b*.55)*fade;
 vec2 G=amp*fade*(n1.rg*.55+n2.rg*.40);
 // espumón: volumen que hierve
 float k=s*15.;float bore=smoothstep(-20.,-38.,p)*smoothstep(3.6,5.,k)*smoothstep(13.5,12.3,k)*step(a.z,0.)*step(0.,a.z+.001);
 if(bore>0.){vec2 b1=vec2(x/19.,q/60.+uTime*.11),b2=vec2(x/7.,q/21.+uTime*.2);
  float b=textureLod(uFT,b1,3.).g*1.6+textureLod(uFT,b2,3.).b*.7-.9;D+=bore*b*3.4*smoothstep(-190.,-60.,p)+bore*b*.8;
  float bx=textureLod(uFT,b1+vec2(.05,0),3.).g*1.6+textureLod(uFT,b2+vec2(.12,0),3.).b*.7-.9,bq=textureLod(uFT,b1+vec2(0,.016),3.).g*1.6+textureLod(uFT,b2+vec2(0,.045),3.).b*.7-.9;
  G+=bore*vec2(bx-b,bq-b)*4.2;}
 P+=N*D;N=normalize(N-Px*G.x-Ps*G.y);
 vP=P;vN=N;vT=Ps;vQ=vec2(x,q);vPS=vec2(p,s);vL=l;vZ=a.z;
 gl_Position=uVP*vec4(P,1);}`;
S.waterFS = HEAD + `in vec3 vP,vN,vT;in vec2 vQ,vPS;in vec4 vL;in float vZ;out vec4 o;
uniform vec3 uCam;uniform sampler2D uW,uFT,uF,uSky;uniform float uTime;uniform vec4 uWin;uniform vec3 uCapA[9],uCapB[9];uniform float uCapR[9];uniform vec3 uRider;
float capSh(vec3 ro,vec3 rd,vec3 a,vec3 b,float r){vec3 ba=b-a,oa=ro-a;float bb=dot(ba,ba),bd=dot(ba,rd),bo=dot(ba,oa),od=dot(oa,rd);
 float den=max(bb-bd*bd,1e-5);float t=clamp((bo-bd*od)/den,0.,1.);float u=max(dot(a+ba*t-ro,rd),0.);t=clamp(dot(ro+rd*u-a,ba)/bb,0.,1.);
 float d=length(ro+rd*u-a-ba*t);return smoothstep(r*.55,r*1.25+u*.012,d);}
void main(){
 vec3 V=uCam-vP;float dist=length(V);V/=dist;vec3 N=normalize(vN);float prof0=step(abs(vZ),.001);float rev=prof0*smoothstep(-.02,-.12,dot(N,V));
 vec3 T=normalize(vT-N*dot(vT,N)),X=normalize(cross(T,N));if(X.x<0.)X=-X;
 float p=vPS.x,s=vPS.y,k=s*15.;bool prof=abs(vZ)<.001;
 float wall=prof?smoothstep(1.5,7.,vP.y)*smoothstep(-6.,1.,vP.z):0.;
 // normales de detalle: tres escalas, estiradas donde el agua trepa por la pared
 float st=mix(1.,.42,wall);
 vec2 q=vec2(vQ.x,vQ.y*st);
 vec4 a=texture(uW,q/29.+uTime*vec2(.011,.018)),b=texture(uW,q/8.7-uTime*vec2(.031,-.022)),c=texture(uW,q/2.3+uTime*vec2(.05,.07));
 vec2 g=a.rg*.62+b.rg*.52+c.rg*.36;
 float var=max(0.,a.a-dot(a.rg,a.rg))*.38+max(0.,b.a-dot(b.rg,b.rg))*.27+max(0.,c.a-dot(c.rg,c.rg))*.13;
 g*=mix(1.,.62,wall);var*=mix(1.,.5,wall);
 vec3 n=normalize(N-X*g.x-T*g.y);
 float nv=dot(n,V);if(nv<.02){n=normalize(n+V*(.02-nv));nv=.02;}
 float Tr=vL.x,L=vL.y,ao=vL.z;
 // sombra del surfista
 vec3 toR=uRider-vP;float along=dot(toR,uSun);
 if(along>-1.5&&length(toR-uSun*along)<2.){float sh=1.;for(int i=0;i<9;i++)sh=min(sh,capSh(vP,uSun,uCapA[i],uCapB[i],uCapR[i]));L*=sh;Tr*=mix(.35,1.,sh);}
 // reflejo
 float F=.02+.98*pow(1.-nv,5.)/(1.+7.*var);
 vec3 R=reflect(-V,n);float self=1.;if(R.y<.0){self=.35;R.y=-R.y*.5+.02;R=normalize(R);}
 float lod=2.2+log2(1.+var*160.);
 vec3 refl=textureLod(uSky,dir2uv(R),lod).rgb*self*mix(.22,1.,ao)*.86;
 // brillo del sol
 vec3 H=normalize(V+uSun);float nh=max(dot(n,H),0.),al=.0022+var*1.1,t2=(1.-nh*nh)/max(nh*nh,1e-4);
 float D=exp(-t2/al)/(PI*al*nh*nh*nh*nh+1e-5);float Fs=.02+.98*pow(1.-max(dot(H,V),0.),5.);
 vec3 spec=SUNC*min(D*Fs*.25/max(nv,.12),14.)*L*step(0.,dot(N,uSun)+.15);
 // cuerpo del agua
 vec3 sky=vec3(.36,.52,.74);
 float back=pow(max(dot(-V,uSun),0.),3.);
 vec3 deep=vec3(.005,.036,.058)*(.5+.9*ao)+vec3(.0,.017,.024)*L;
 float up=.5+.5*dot(n,V);
 vec3 teal=vec3(.020,.25,.285)*Tr*(1.-.80*L)*(.60+1.9*back)*(.72+.55*(a.b+b.b)*1.4+.3*g.y);
 teal+=vec3(.10,.38,.33)*pow(Tr,4.)*(1.-.85*L)*(.30+back)*.8;
 float shore=smoothstep(60.,700.,vP.z);
 vec3 body=deep+max(teal,0.)+vec3(.01,.12,.13)*shore*.7+vec3(0.,.016,.020)*max(a.b,0.)*ao;
 vec3 col=body*(1.-F)+(refl*F+spec)*(1.-rev);
 // espuma
 float cv=0.;
 if(prof){float fx=(vP.x-uWin.x)/uWin.z;float ed=smoothstep(0.,.04,fx)*smoothstep(1.,.96,fx);
  vec2 f=texture(uF,vec2(fx,s)).rg;cv=f.r*ed*.92;cv=max(cv,f.g*ed);
  float far=smoothstep(-16.,-32.,p)*smoothstep(3.2,4.6,k)*smoothstep(13.9,12.9,k)*mix(.50,1.,smoothstep(-130.,-45.,p));far=max(far,smoothstep(-24.,-50.,p)*.55*smoothstep(0.,4.,k));
  float brk=smoothstep(.25,.62,texture(uFT,vQ/vec2(23.,31.)).g+.55*smoothstep(-95.,-30.,p));cv*=mix(1.,.45+.55*brk,smoothstep(-24.,-45.,p));cv=max(cv,far*mix(1.,.97,ed)*(.42+.58*brk));
  cv=max(cv,smoothstep(-13.,-23.,p)*smoothstep(7.2,8.2,k)*smoothstep(13.2,12.,k));cv=max(cv,rev*smoothstep(-8.,-18.,p));
  cv=max(cv,exp(-pow((k-6.9)/.75,2.))*smoothstep(9.,-1.,p)*.9);              // filo del labio
  cv=max(cv,exp(-pow((k-5.4)/.8,2.))*smoothstep(34.,10.,p)*.52);              // cresta que humea
  cv=max(cv,smoothstep(3.,-14.,p)*smoothstep(3.8,5.,k)*smoothstep(8.3,7.,k)*.62); // cara exterior del labio
 }
 vec4 f1=texture(uFT,vec2(vQ.x,vQ.y*mix(1.,.55,wall))/vec2(9.5,9.5)),f2=texture(uFT,vQ/3.1+.4),f3=texture(uFT,vec2(vQ.x/17.,vQ.y/71.)),f0=texture(uFT,vQ/61.);
 float streak=wall*smoothstep(.52,.74,f3.g)*.50+ (prof?.0:smoothstep(.55,.75,f0.g)*.42*step(0.,vP.z))+smoothstep(.60,.80,f0.b)*.30;
 if(!prof&&vP.z>70.)cv=max(cv,smoothstep(.35,1.1,(vP.y))*.85*smoothstep(.3,.5,f0.g+.12)+smoothstep(420.,1000.,vP.z)*.7);
 if(!prof&&vP.z<-70.)cv=max(cv,smoothstep(4.6,6.6,vP.y)*.22);
 cv=max(cv,streak);
 float lace=f1.r*.62+f2.r*.38;float m=smoothstep(1.02-cv*1.02,1.32-cv*.92,lace+.12)*smoothstep(0.,.12,cv);m=max(m,smoothstep(.72,1.,cv)*.93);
 vec3 fn=normalize(N-X*(f2.g-.5)*1.3-T*(f1.g-.5)*1.5);
 vec3 fc=vec3(.90,.93,.95)*(SUNC*.30*L*(max(dot(fn,uSun),0.)*.75+.25)+sky*(.30+.50*ao)*(.30+.62*f2.b+.62*f1.g)+vec3(.12,.42,.42)*Tr*(1.-L)*.55);
 col=mix(col,fc,clamp(m,0.,1.)*mix(1.,.62,wall*step(cv,.6)));
 // bruma hacia el horizonte
 vec3 hz=atm(normalize(vec3(-V.x,.035,-V.z)));float fg=1.-exp(-pow(dist/2600.,1.35));col=mix(col,hz*.92,fg);
 float an=atan(T.y,T.z);
 o=vec4(col,prof||vP.z>-900.?1.+(an+PI)/(2.*PI):1.5);}`;
S.skyFS = HEAD + `in vec2 uv;out vec4 o;uniform mat4 uIVP;uniform vec3 uCam;uniform sampler2D uSky;
void main(){vec4 h=uIVP*vec4(uv*2.-1.,1,1);vec3 d=normalize(h.xyz/h.w-uCam);vec3 c=textureLod(uSky,dir2uv(d),0.).rgb;
 float s=dot(d,uSun);float occ=1.;c+=vec3(1.,.9,.72)*(smoothstep(.99990,.99996,s)*26.+.9*pow(max(s,0.),1800.));
 o=vec4(c,0);}`;

// ---------- surfista: esqueleto con volumen por campo de distancias ----------
S.rider = HEAD + `in vec2 uv;out vec4 o;uniform mat4 uIVP;uniform vec3 uCam,uRP;uniform mat3 uRM;uniform vec3 J[16];uniform float uLit,uPx,uSide;uniform sampler2D uDepth,uSky;uniform vec4 uBox;
float cap(vec3 p,vec3 a,vec3 b,float r,float q){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-mix(r,q,h);}
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float board(vec3 p){float x=p.x/1.12;float w=.285*pow(max(1.-pow(abs(x+.05),2.6),.0),.62)+.004;float rk=.17*pow(max(x,0.),3.)+.05*pow(max(-x,0.),3.);
 vec3 q=vec3(max(abs(p.x)-1.1,0.),(p.y-rk+.035)/.034,p.z/w);float l=length(q.yz);float d=(l-1.)*min(.034,w)*1.;d=max(d,(length(vec2(max(abs(p.z)-w,0.),max(abs(p.y-rk+.035)-.034,0.)))));return max(min(d,.4),abs(p.x)-1.12)*.8;}
float fins(vec3 p){vec3 q=p-vec3(-.88,-.13,0);q.z=abs(q.z)-.0;float a=max(abs(q.z)-.008,max(abs(q.x+q.y*.5)-.07-q.y*.4,abs(q.y)-.09));q=p-vec3(-.7,-.12,0);q.z=abs(q.z)-.13;return min(a,max(abs(q.z)-.008,max(abs(q.x+q.y*.5)-.06-q.y*.4,abs(q.y)-.08)));}
// 0 pelvis 1 pecho 2 cuello 3 cabeza 4,5 caderas 6,7 rodillas 8,9 tobillos 10,11 hombros 12,13 codos 14,15 manos
vec2 body(vec3 p){
 float t=cap(p,J[0],J[1],.125,.150);t=sm(t,cap(p,J[10],J[11],.075,.075),.10);t=sm(t,cap(p,J[1],J[2],.09,.055),.06);
 float sh=1e3,lg=1e3,ar=1e3;
 for(int i=0;i<2;i++){sh=min(sh,cap(p,J[4+i],mix(J[4+i],J[6+i],.72),.112,.105));lg=min(lg,sm(cap(p,J[4+i],J[6+i],.095,.062),cap(p,J[6+i],J[8+i],.064,.040),.05));
  vec3 f=J[8+i];lg=sm(lg,cap(p,f+vec3(0,-.03,-.05*uSide),f+vec3(0,-.045,.13*uSide),.042,.032),.04);
  ar=min(ar,sm(cap(p,J[10+i],J[12+i],.056,.042),cap(p,J[12+i],J[14+i],.043,.030),.03));ar=min(ar,length(p-J[14+i])-.043);}
 sh=sm(sh,cap(p,J[4],J[5],.125,.125),.07);
 float sk=sm(sm(t,lg,.05),ar,.05);
 vec3 u=normalize(J[3]-J[2]);float hd=length((p-J[3])*vec3(1.,.88,1.))-.105;hd=min(hd,cap(p,J[2],J[3],.052,.05));sk=sm(sk,hd,.03);
 float hr=length(p-J[3]-u*.035+vec3(0,0,.022*uSide))-.114;
 vec2 r=vec2(sk,1);if(sh<r.x)r=vec2(sh,2);if(hr<r.x&&dot(p-J[3],u)>-.03)r=vec2(hr,3);return r;}
vec2 map(vec3 p){vec2 r=body(p);float b=board(p);if(b<r.x)r=vec2(b,4);float f=fins(p);if(f<r.x)r=vec2(f,5);return r;}
void main(){
 vec2 nd=uBox.xy+uv*uBox.zw;vec4 h=uIVP*vec4(nd,1,1);vec3 rdw=normalize(h.xyz/h.w-uCam);
 vec3 ro=(uCam-uRP)*uRM,rd=rdw*uRM; // v*M = traspuesta
 float b=dot(ro-vec3(0,.6,0),rd),c=dot(ro-vec3(0,.6,0),ro-vec3(0,.6,0))-1.75*1.75,q=b*b-c;if(q<0.)discard;q=sqrt(q);
 float t=max(-b-q,.05),te=-b+q,cov=0.,md=1e3,mt=t;vec2 r;bool hit=false;
 for(int i=0;i<90;i++){r=map(ro+rd*t);float px=uPx*t;if(r.x/px<md){md=r.x/px;mt=t;}if(r.x<px*.25){hit=true;break;}t+=r.x*.85;if(t>te)break;}
 if(!hit){cov=clamp(1.-md,0.,1.);if(cov<=.01)discard;t=mt;}else cov=1.;
 vec3 pw=uCam+rdw*t;
 float dz=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r;vec4 w=uIVP*vec4(nd,dz*2.-1.,1);float sd=length(w.xyz/w.w-uCam);if(t>sd+.05)discard;
 vec3 p=ro+rd*t;r=map(p);vec2 e=vec2(.004,0);
 vec3 n=normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));
 vec3 L=uSun*uRM;float sh=1.,tt=.05;for(int i=0;i<16;i++){float d=map(p+L*tt+n*.01).x;sh=min(sh,6.*d/tt+.2);tt+=max(d,.04);if(tt>1.4||sh<.0)break;}sh=clamp(sh,0.,1.)*uLit;
 float ao=clamp(.35+map(p+n*.13).x/.13*.65,0.,1.);
 vec3 al;float gl=.25;
 if(r.y<1.5)al=vec3(.56,.31,.19);
 else if(r.y<2.5){al=vec3(.055,.065,.10);float z=sin(p.x*26.+p.y*9.);al=mix(al,vec3(.62,.14,.09),step(.72,z));gl=.12;}
 else if(r.y<3.5){al=vec3(.16,.09,.045);gl=.3;}
 else if(r.y<4.5){float top=step(0.,n.y);al=vec3(.86,.84,.78);float x=p.x;
  al=mix(al,vec3(.80,.13,.07),max(step(.50,x)*step(x,.60)+step(.66,x),step(x,-.80)));al=mix(al,vec3(.05,.07,.12),step(abs(p.z),.006)*top);
  al=mix(al,vec3(.10,.10,.12),top*step(abs(x+.60),.19)*step(abs(p.z),.17));gl=1.;}
 else al=vec3(.03);
 vec3 nw=uRM*n;float dif=max(dot(n,L),0.)*sh;float wrap=r.y<3.5?.18*max(0.,dot(n,L)*.5+.5)*uLit:0.;
 vec3 col=al*(SUNC*(dif*.62+wrap*.35)+vec3(.42,.56,.76)*(.42+.38*nw.y)*ao*1.25+vec3(.03,.22,.25)*(.5-.5*nw.y)*ao);
 vec3 R=reflect(rdw,nw);float fr=pow(1.-max(-dot(rdw,nw),0.),5.);
 R.y=abs(R.y);col+=textureLod(uSky,dir2uv(normalize(R)),6.).rgb*(.03+.6*fr)*gl*ao;
 vec3 H=normalize(uSun-rdw);col+=SUNC*pow(max(dot(nw,H),0.),70.)*gl*sh*.55;
 col+=SUNC*.16*pow(1.-max(-dot(rdw,nw),0.),3.)*pow(max(dot(rdw,uSun),0.),2.)*uLit;
 o=vec4(col*cov,cov);}`;

// ---------- spray ----------
S.partVS = HEAD + `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;
uniform mat4 uVP;uniform vec3 uCam,uRight,uUp;uniform vec2 uEdge;uniform float uTube,uAlto;out vec2 q;out vec4 v;out float lit;out float vd;
void main(){vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;vec3 P=a.xyz;float sz=a.w;
 vec2 vs=vec2(dot(b.xyz,uRight),dot(b.xyz,uUp));float sp=length(vs);vec2 ax=sp>.3?vs/sp:vec2(cos(c.y*6.3),sin(c.y*6.3));
 float st=sz*(1.+min(sp*c.z,2.6));vec2 of=ax*k.x*st+vec2(-ax.y,ax.x)*k.y*sz;
 P+=uRight*of.x+uUp*of.y;q=k;v=vec4(b.w,c.y,c.x,c.w);vd=distance(a.xyz,uCam);
 float te=uSun.y/-uSun.z;float line=12.4*uAlto-max(a.z,0.)*te;float e=min(a.x-uEdge.x,uEdge.y-a.x);line=mix(line,5.-max(a.z-4.,0.)*te,smoothstep(-14.,-40.,e));
 lit=a.z<0.?1.:smoothstep(-1.5,2.,a.y-line);
 v.x*=smoothstep(.6,3.,vd)*mix(1.,.14,uTube*smoothstep(15.,6.,vd));
 gl_Position=v.x<.003?vec4(2,2,2,1):uVP*vec4(P,1);}`;
S.partFS = HEAD + `in vec2 q;in vec4 v;in float lit;in float vd;out vec4 o;uniform sampler2D uFT,uDepth;uniform vec2 uNF;uniform vec3 uCam;uniform mat4 uIVP;uniform vec2 uRes;
void main(){float r=dot(q,q);if(r>1.)discard;
 vec2 u=q*.13+vec2(v.y*7.1,v.y*3.7);vec4 n=texture(uFT,u),n2=texture(uFT,u*2.7+.3);
 float a;if(v.w<.5){a=smoothstep(1.,.05,r+ (n.g-.5)*1.5+(n2.b-.5)*.6);a*=a;}
 else{float d=texture(uFT,q*.42+v.y*5.).b;a=smoothstep(.60,.74,d)*(1.-r)*1.6;}
 a*=v.x;if(a<.004)discard;
 float dz=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r;float A=uNF.x,B=uNF.y;float zs=2.*A*B/(B+A-(dz*2.-1.)*(B-A)),zp=2.*A*B/(B+A-(gl_FragCoord.z*2.-1.)*(B-A));
 a*=clamp((zs-zp)/v.z,0.,1.);if(a<.004)discard;
 vec4 w=uIVP*vec4(gl_FragCoord.xy/uRes*2.-1.,1,1);vec3 d=normalize(w.xyz/w.w-uCam);float s=max(dot(d,uSun),0.);
 float bump=.8+.4*n2.g+.25*dot(q,vec2(.3,.8));
 vec3 c=(SUNC*(.17+.10*pow(s,3.)+.38*pow(s,14.))*lit*bump+vec3(.38,.50,.68)*(.62+.25*n.g));
 o=vec4(c*a,a);}`;

// ---------- posproceso ----------
S.mblur = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uC,uDepth;uniform mat4 uIVP,uPVP;uniform float uShut,uDt;
void main(){vec4 c=texture(uC,uv);float z=texture(uDepth,uv).r;vec4 w=uIVP*vec4(uv*2.-1.,z*2.-1.,1);vec3 P=w.xyz/w.w;
 if(z<.999999&&c.a>.9){float an=(c.a-1.)*2.*PI-PI;P+=vec3(0,sin(an),cos(an))*(abs(P.z)<40.?11.:15.)*uDt;}
 vec4 q=uPVP*vec4(P,1);vec2 pv=q.xy/q.w*.5+.5;vec2 v=(uv-pv)*uShut;float l=length(v);if(q.w<=0.||l<.0004){o=vec4(c.rgb,1);return;}
 v*=min(l,.035)/l;float j=hash(gl_FragCoord.xy)-.5;vec3 s=vec3(0);for(int i=0;i<12;i++){float t=(float(i)+.5+j)/12.-.5;s+=min(texture(uC,uv+v*t).rgb,vec3(12.));}
 o=vec4(s/12.,1);}`;
S.down = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uC;uniform vec2 uTx;uniform float uFirst;
vec3 t(vec2 d){vec3 c=texture(uC,uv+d*uTx).rgb;return uFirst>0.?min(c,vec3(20.)):c;}
void main(){vec3 c=t(vec2(0))*.25+(t(vec2(1,1))+t(vec2(-1,1))+t(vec2(1,-1))+t(vec2(-1,-1)))*.125+(t(vec2(2,0))+t(vec2(-2,0))+t(vec2(0,2))+t(vec2(0,-2)))*.0625;
 if(uFirst>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.9,2.6,l);}o=vec4(c,1);}`;
S.up = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uC;uniform vec2 uTx;
void main(){vec3 c=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture(uC,uv+vec2(x,y)*uTx).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(c/16.,1);}`;
S.final = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uC,uB,uFT;uniform float uTime,uAsp,uWet,uFade;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=uv;
 // gotas en la lente
 if(uWet>.01){for(int k=0;k<2;k++){float n=k==0?9.:17.;vec2 g=vec2(uv.x*uAsp,uv.y+uTime*.012*float(k+1))*n;vec2 i=floor(g),f=fract(g)-.5;vec2 r=hash2(i+float(k)*31.);
  if(r.x<uWet*.38){vec2 d=f-(r-.5)*.5;d.y*=.8;float R=.07+.15*fract(r.y*7.);float l=length(d);if(l<R)u-=d/n*1.9*smoothstep(R,R*.4,l)*vec2(1./uAsp,1);}}}
 vec3 c=texture(uC,u).rgb;vec2 q=u-.5;
 c+=texture(uB,u).rgb*.30;
 c*=1.-dot(q,q)*.62;c*=.93;
 c=aces(c);c=pow(c,vec3(1./2.2));
 float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.10);c=mix(c,c*vec3(1.045,1.0,.945),smoothstep(.25,.9,l));c+=vec3(-.004,.002,.012)*(1.-l);
 c+=(hash(gl_FragCoord.xy+fract(uTime)*97.)-.5)*.014;
 o=vec4(c*uFade,1);}`;
S.copy = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uC;void main(){o=texture(uC,uv);}`;
