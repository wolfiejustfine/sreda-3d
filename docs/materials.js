// Цвета в этом эскизе заданы в экранном sRGB (0–255). Пятна света в мировых координатах.
import * as T from './vendor/three.js';
export const followShader=`
// The scene camera projects the spot once for each frame. Its screen
// centre is shared by the drapes, backdrop and the moving cutouts.
uniform vec4 focusLamp; // framebuffer centre, inverse radius, intensity
uniform vec3 lampGel;
vec3 strike(vec3 rgb,vec3 world,float response){
 if(world.z>1.55||world.y<.46)return rgb;
 vec2 delta=(gl_FragCoord.xy-focusLamp.xy)*vec2(1.,.945)*focusLamp.z;
 float d2=dot(delta,delta);
 vec3 base=rgb*(1.-.18*focusLamp.w);
 if(d2>6.25)return base;
 float rim=1.-smoothstep(.59,.78,sqrt(d2));
 float field=(.64*rim+.52*exp(-2.18*d2)+.16*exp(-d2*.87))*focusLamp.w;
 // Reflectance preserves grain and pleats inside the pool.
 vec3 lit=lampGel*(.145+.46*sqrt(max(rgb,vec3(0.))))*response;
 return base+lit*field*(1.-.31*rgb);
}
`;
export function palette(){
  let seed=1057;
  const bytes=new Uint8Array(256*256);
  for(let i=0;i<bytes.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0; bytes[i]=seed>>>24}
  const map=new T.DataTexture(bytes,256,256,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  const uniforms={spill:{value:new T.Vector4()},reply:{value:new T.Vector3(1,.836,.54)},chairGlow:{value:-1},focusLamp:{value:new T.Vector4(0,0,0,0)},lampGel:{value:new T.Vector3(1,.70,.32)},screenKind:{value:0},tint:{value:new T.Vector3(108,159,218)},topic:{value:0},travel:{value:0},mood:{value:new T.Vector3()},cue:{value:1},grain:{value:map},show:{value:0},forest:{value:map},closeUp:{value:0}};
  const vertexShader=`
  attribute vec4 surface;
  varying vec3 pos,n;
  varying vec2 tex;
  varying vec4 style;
  void main(){
    style=surface;tex=uv;
    pos=(modelMatrix*vec4(position,1.)).xyz;
    n=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  }`;
  const functions=followShader+`
    uniform sampler2D grain,forest;
    uniform float show,closeUp,cue,travel,screenKind,topic;
    uniform vec3 tint,reply;uniform vec4 spill;
    uniform vec3 mood; // screen spill, microphone key, work lamp
    varying vec3 pos,n;varying vec2 tex;varying vec4 style;
    float sq(float x){return x*x;}
    float bell(float v){return exp(-v*v);}
    float noise2(vec2 uv){return texture2D(grain,uv*.00390625).r;}
    float gr(vec2 uv){return noise2(uv)-.5;}
    const vec3 honey=vec3(1.,.55,.238);
    const vec3 bulb=vec3(1.,.73,.40);
    const vec3 key=vec3(1.,.76,.55);
  `;
  // Light is linear in the GLB. Convert once at the vertices, the two image
  // samplers below are evaluated directly in their encoded display space.
  const geometry=`
  attribute vec4 baked;
  attribute float kind;
  varying float weave,heat,chairId;uniform float chairGlow;
    varying vec2 badge;
  varying vec3 pos,n;
  varying vec2 tex;
  varying vec4 style;
  void main(){
    vec4 p=vec4(position,1.);
    vec3 local=normal;
    chairId=-2.;heat=0.;weave=0.;badge=vec2(4.);
    #ifdef USE_INSTANCING
        p=instanceMatrix*p;chairId=float(gl_InstanceID);heat=abs(float(gl_InstanceID)-chairGlow)<.25?1.:0.;
        badge=vec2(position.x,position.y-.777);
        weave=fract(sin(dot(instanceMatrix[3].xz,vec2(7.21,21.02)))*154.61)-.5;
        local=mat3(instanceMatrix)*local;
    #endif
    vec3 c=baked.rgb;
    style=vec4(255.*mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(.4166667))-.055,step(vec3(.0031308),c)),kind);
    tex=uv;
    pos=(modelMatrix*p).xyz;
    n=mat3(modelMatrix)*local;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  }`;
  const fragmentShader=functions+`
    uniform sampler2D atlas;
    varying float weave,heat,chairId;uniform float chairGlow;
    varying vec2 badge;
    float band(float q,float width){return 1.-smoothstep(width*.33,width,abs(q));}
    float rosette(vec2 p){
      vec2 a=abs(p),b=vec2(a.x+a.y,abs(a.x-a.y))*.707107;
      float u=max(a.x,a.y)+min(a.x,a.y)*4.;
      float v=max(b.x,b.y)+min(b.x,b.y)*4.;
      return 1.-smoothstep(.94,1.08,min(u,1.39*v));
    }
    float ring(vec2 p,float r,float width){return band(length(p)-r,width);}
    float boxFrame(vec2 p,vec2 bounds,float width){
      vec2 d=abs(p)-bounds;
      return band(max(d.x,d.y),width);
    }
    void main(){
      vec3 P=pos,N=normalize(n),V=normalize(cameraPosition-P);
      if(dot(V,N)<0.) N=-N;
      float T=style.a,x=P.x,y=P.y,z=P.z,X=abs(x);
      float rim=1.-abs(dot(N,V));
      float rnd=gr(gl_FragCoord.xy*.85);
      float intensity=.33+.67*cue;
      // Foyer props share tiny atlas islands. Lower mip levels mix these with
      // unused texels on WebKit, turning the glass and ticket sign black.
      #ifdef LOBBY
        vec3 C=style.rgb*textureLod(atlas,tex,0.).rgb;
      #else
        // WebKit can sample empty atlas neighbours at extreme magnification.
        vec3 C=style.rgb*((spill.x>.0||(closeUp>.99&&cameraPosition.z<.66))?textureLod(atlas,tex,0.).rgb:texture2D(atlas,tex).rgb);
      #endif
      if(abs(T-6.)<.48){
        float fold=cos(x*20.+.44*sin(x*44.)+sin(y*2.+x*9.)*.16+.79*sin(x*4.)*bell((y-.51)*5.));
        float sh=pow(max(fold,0.),4.);
        C=vec3(11.,10.,8.)+vec3(20.,15.,7.)*(.27+.18*fold+.67*sh)*(.22+bell((x+1.8)*.89)*.81+bell((y-.87)*2.)*.49);
        C*=.86+gr(P.xy*95.)*.21;
        if(show>.0001){
          float sy=(y-.89)/3.33;vec2 uv=vec2(.258+.485*(x/6.27+.5),.452+.454*sy);
          vec2 normalized=clamp(vec2(x/6.27+.5,sy),0.,1.);
          vec3 film=texture2D(forest,screenKind>1.5?normalized:uv).rgb*255.;
          if(screenKind<0.){
            vec2 q=vec2(x,y-2.55);
            float ray=pow(max(0.,cos(8.*atan(q.y,q.x+.0001))*.5+.5),9.);
            float signet=1.-smoothstep(.17,.22,length(q)-ray*.45);
            film=vec3(19.,13.,14.)+vec3(174.,119.,48.)*(signet+.48*ring(q,.86,.025)+.17*bell(length(q)));
          }
          C=mix(C,sy<0.||sy>1.?C*.39:film*vec3(1.05,1.04,1.02),show);
        }
        // Low-intensity patterns thrown on the curtain, behind the microphone.
        if(topic>.5&&mood.y>.01){
          vec2 q=vec2(x,y-2.36);
          vec2 p=vec2(abs(x)-.85,q.y);
          vec3 color=vec3(0.);
          if(topic<1.5){
            vec2 rect=vec2(.335,.47);
            float edge=boxFrame(p,rect,.016)+boxFrame(p,rect*.92,.012);
            color=vec3(68.,84.,55.)*.82*bell(q.x*.74)+vec3(117.,78.,29.)*edge;
            color+=vec3(107.,57.,29.)*smoothstep(.28,.41,.52-length(p+vec2(.045,-.04)));
          }else if(topic<2.5){
            p.y+=.23*p.x;
            float tape=ring(p+vec2(.056,-.043),.209,.027)+ring(p-vec2(.046,-.104),.186,.027);
            tape+=band(p.y-.058,.021)*band(p.x+.043,.16);
            color=vec3(27.,72.,97.)*bell(q.x*.55)+vec3(108.,133.,136.)*.6*tape;
          }else{
            float ripples=pow(.5+.5*cos(length(q)*23.-.55),8.);
            color=vec3(109.,57.,47.)*(.54+ripples*.66)*bell(q.y*.65);
          }
          C+=color*mood.y*clamp(.65+C.r*.025,.64,1.3);
        }
      } else if (abs(T-7.)<.48){
        float u=-x,d=z-u*.26;
        float beam=bell((x-.04)*.768)*bell(z*1.27);
        float pool=bell(x*.47)*bell((z-.24)*.87);
        float shade=1.;
        if(travel<.5){
        float rad=.019+.064*max(u,0.);
        float pole=(.94-.29*clamp(u,0.,1.))*bell(d/rad)*smoothstep(-.01,.11,u)*(1.-smoothstep(1.51,1.71,u));
        float head=bell(length(vec2((u-1.682)*4.03,d*6.9)));
        float baseShadow=bell(length(vec2((u-.032)*3.95,z*5.51)));
        shade=1.-.88*clamp(baseShadow+pole+.61*head,0.,1.)*(1.-show);
         }else{
          shade-=.62*bell(x*4.)*bell(z*5.5)*(1.-show);
        }
        float nearStage=smoothstep(.35,.5,y);
        vec3 lit=key*(beam*151.+pool*39.+14.*bell(x*.91)*bell((z-.47)*7.))*intensity;
        vec3 woodDetail=clamp(C/vec3(76.,47.,32.),.65,1.18);
        C=mix(C*.89,C+lit*(.64+.36*woodDetail),nearStage)*shade;
        // Long, cross-laid boards. Fade fine grain and joints with distance.
        vec2 st=vec2(x*.74,(z+1.86)*4.95);
        float plank=floor(st.y);
        float j=fract(st.x*.47+fract(plank*.618)*2.);
        float wide=gr(vec2(plank*12.7,floor(st.x*.47+fract(plank*.618)*2.)*31.));
        float knot=sin(st.x*2.+plank)*.48+.38*gr(vec2(st.x*2.,plank));
        float grain=gr(vec2(st.x*4.,st.y*24.+knot*2.));
        float seam=1.-smoothstep(.005,.058,min(j,1.-j)*3.);
        seam=max(seam,1.-smoothstep(.003,.052,min(fract(st.y),1.-fract(st.y))));
        C*=(1.+.139*wide+.085*grain-.15*seam*clamp(.105/(.025+fwidth(st.y)),0.,1.));
        C+=vec3(36.,21.,8.)*bell((z-.58)*4.8)*bell((x-.1)*1.5)*nearStage*shade;
        C=mix(C,C*.43+woodDetail*vec3(72.,79.,89.)*pool+vec3(61.,47.,25.)*bell((X-1.86)*1.8)*pool,show);
      }else if(abs(T-4.)<.48||abs(T-15.)<.48){
        float hot=.82+.18*intensity;
        C*=hot*(1.-.36*smoothstep(3.9,7.63,z));
        float nap=dot(normalize(vec3(.29*sign(weave),.85,.58)),N);
        float edge=pow(rim,2.65)*(.67+.34*nap);
        float pile=gr(P.xy*vec2(117.,192.)+vec2(y*weave*67.,weave*184.));
        C*=vec3(1.05+.19*weave,.952+.11*weave,1.02-.10*weave);
        C+=vec3(43.,17.,11.)*(pow(max(N.y,0.),3.)+edge)*hot*(1.+.27*weave);
        C+=vec3(19.,4.,4.)*max(nap,0.)*max(.18,1.-.078*z);
        C*=.987+.161*pile+.061*rnd+.075*gr(P.xy*32.);
        if(T>14.)C+=vec3(7.,4.,1.)*(.56+.44*rim);
        C=mix(C,vec3(6.,4.,6.),.19*show);
      }else if(abs(T-2.)<.45||abs(T-3.)<.45){
        vec3 R=reflect(-V,N);
        float b=bell((R.x-.65)*8.25)*smoothstep(-.64,.35,R.z);
        float r=bell((R.x+.78)*8.3);
        float w=bell((R.y-.44)*4.1);
        if(T>2.5){
          vec3 L=normalize(vec3(3.55,5.5,.4)-P);
          float gl=pow(max(0.,dot(R,L)),39.);
          float silver=bell((N.x-.273)*18.)+.56*bell((N.x+.765)*21.);
          float reflected=.16+.36*max(0.,dot(N,L))+.37*rim+.25*w+.11*N.y;
          C=C*(reflected+.07*gr(P.xy*600.))+key*(b*163.+r*81.+gl*223.)+vec3(83.,63.,45.)*pow(rim,3.);
          C+=vec3(189.,198.,202.)*silver*(.49+.51*intensity);
          if(z<1.&&X<.235){
            if(y<1.66) C=C*.48+vec3(94.,85.,70.)*silver*intensity;
            else C+=(vec3(159.,160.,175.)*bell((x-.047)*47.)+key*62.*bell((x+.08)*62.))*(.50+.50*smoothstep(1.93,2.18,y));
            C*=.42+.58*intensity;
            float groove=bell((R.y+.16)*9.)+.36*bell((N.x+.29)*34.);
            C*=1.-.43*groove;
            C=mix(C,vec3(179.)+80.*(1.-exp(-max(C-179.,vec3(0.))/88.)),smoothstep(179.,219.,C));
          }
          C*=1.-.64*show;
        }else{
          C=C*(.52+.37*w+.2*rim)+key*(b*85.+r*51.+29.*pow(rim,3.));
        }
      }else if(abs(T-11.)<.45){
        float side=.49+.51*abs(N.x);
        C*=.85+.22*gr(P.xy*vec2(148.,214.))+.16*gr(P.xy*37.)+.11*side;
        C+=vec3(36.,10.,6.)*pow(rim,2.3)*(.5+.5*side)*smoothstep(.51,1.2,y);C*=1.-.40*show;
      }else if(abs(T-12.)<.45){
        vec2 st=P.xy*254.;
        float t=sin(st.x*4.+st.y*2.7)*sin(st.x*4.-st.y*2.7);
        C=vec3(14.,11.,10.)+vec3(52.,43.,29.)*(.52+.48*t)*(.44+.42*N.y)*(.74+.32*rnd);
      }else if(abs(T-5.)<.45){
        C+=key*11.*pow(max(rim,0.),1.45);
        if(z>13.20&&x>.98&&x<2.06&&y<2.54&&y>1.38){
          // Amber light behind the fluted panes. Ribbing stays attached to the door.
          vec2 uv=vec2((x-1.521)/.536,(y-1.961)/.572);
          float broad=bell((uv.x-.31)*1.6)*bell((uv.y-.1)*1.21);
          float edge=clamp(dot(uv,uv)*.55,0.,1.);
          float fibre=gr(P.xy*285.)*.039+gr(P.xy*89.)*.032;
          float rib=sin(384.*x)*.027*(1.-smoothstep(1.,3.,fwidth(x)*384.));
          C=mix(vec3(237.,159.,78.),vec3(255.,222.,158.),broad);
          C+=vec3(6.,15.,12.)*uv.y;
          C*=.998+fibre+rib-.21*edge;
        }
      }else if(abs(T-1.)<.45&&z<2.){
        C+=key*27.*bell(x*.53)*bell((z-.92)*1.79)*cue;
      }
      // Light from the matte screen. It reaches the proscenium, boards and
      // chair backs with a wide falloff, picking up colour from the projection.
      if(mood.x>.001&&z<8.){
        float spill=bell(max(0.,X-2.37)*1.17)*bell((y-2.40)*.47)*bell((z+1.6)*.28);
        float white=bell(x*.33)*bell((y-2.72)*.67);
        vec3 sky=tint;
        if(abs(T-6.)<.48&&y>=.89&&y<4.22){
          C=mix(C,C*(.87+.18*white)*vec3(.959,1.,1.039)+sky*(.027+.058*white),mood.x);
        }else{
          float front=clamp(.27-.33*N.z+.4*N.y,.14,.97);
          vec3 echo=texture2D(forest,vec2(.5+clamp(x*.069,-.241,.241),.506)).rgb;
          vec3 bounced=mix(sky,echo*vec3(181.,190.,216.),.26);
          float source=bell((y-1.6)*.76)*bell(z*.67);
          C=mix(C,C*vec3(.67,.75,.91)+bounced*(.29*spill+.074*source)*front+sky*.043*rim,mood.x);
        }
      }
      if(mood.y>.001&&z<7.){
        vec3 L=normalize(vec3(1.7,3.8,.42)-P);
        float edge=pow(1.-abs(dot(N,V)),2.);
        float core=bell(x*5.2)*bell((y-2.067)*4.3)*bell(z*5.8);
        float shine=pow(max(0.,dot(N,normalize(L+V))),22.);
        float focus=bell((x+.08)*1.28)*bell((y-1.95)*1.41);
        vec3 C2=C*vec3(.61,.55,.49)+vec3(7.,4.,4.)+vec3(42.,22.,7.)*focus;
        if(abs(z)<.22&&X<.21&&y>1.55){
          C2=C*vec3(1.04,.957,.815)+vec3(255.,174.,94.)*(.44*shine+.153*edge)*core;
          C2+=vec3(48.,71.,89.)*edge*max(0.,-N.x);
        }
        C=mix(C,C2,mood.y);
      }
      if(mood.z>.001&&z>9.){
        // A pool on the worktop, and transmitted amber through folded paper.
        vec3 toLamp=vec3(3.958,2.095,11.431)-P;
        float fall=bell((x-3.52)*1.16)*bell((y-1.54)*1.32)*bell((z-11.16)*1.51);
        float lamp=bell(length(toLamp)*2.65);
        float side=.3+.7*max(0.,dot(N,normalize(toLamp)));
        float paper=step(10.82,z)*step(z,11.81)*step(1.305,y)*step(y,2.37)*step(2.69,x)*step(x,3.9);
        float fibre=gr(P.xy*vec2(276.,710.))*.075+gr((P.xz+P.yy)*137.)*.092;
        float softness=.53+.40*fall+.33*lamp;
        vec3 lit=C*(softness*vec3(1.042,.985,.91)+vec3(fibre*paper));
        lit+=vec3(114.,62.,19.)*fall*(side*.66+.215*rim+.071);
        lit+=vec3(48.,22.,6.)*lamp+vec3(9.,6.,5.);
        C=mix(C,lit,mood.z);
      }
      // At insert distance resolve the fluted shell and the engraved brass
      // directly on the model, beyond the resolution of the baked atlas.
      if(closeUp>.01 && z<.096 && ((cameraPosition.z<.66 && z>.066 && abs(x+.01964)<.019 && abs(y-2.066)<.019)||(z>.079 && abs(x+.0196)<.017 && abs(y-2.066)<.017))){
        vec2 face=vec2((x+.01964)*1.025,y-2.066);
        float fine=rosette(face/.0136);
        float edge=ring(face,.0148,.0006);
        if(cameraPosition.z<.66){
          vec2 uv=face/.0148;
          float d=length(uv);
          float glint=bell((uv.x-.33*uv.y+.21)*2.7);
          vec3 enamel=vec3(19.,15.,14.)+vec3(8.,13.,17.)*glint;
          vec3 brass=mix(vec3(182.,107.,44.),vec3(255.,220.,141.),.56+.31*uv.y+.39*glint);
          float facet=step(0.,uv.x*uv.y*(uv.x*uv.x-uv.y*uv.y));
          brass+=vec3(27.,20.,16.)*(facet-.5);
          float line=ring(face,.0148,.00072)+.37*ring(face,.0159,.00032);
          C=mix(C,mix(enamel,brass,clamp(fine+line,0.,1.)),1.-smoothstep(1.09,1.14,d));
        }else C+=vec3(233.,191.,106.)*(fine+.76*edge)*closeUp;
      }
      // Hand-inlaid details. World space keeps the brass fixed during a move.
      if(abs(T-8.)<.48&&z>-.5&&z<2.1&&y>.91&&y<2.41){
        vec2 q=vec2((z-.83)*.51,y-1.784);
        float arch=q.y<0.?max(abs(q.x),-q.y-.24):length(q);
        vec3 brass=vec3(139.,89.,42.)*(.75+.39*bell((y-1.92)*5.)+.14*gr(P.yz*68.));
        if(arch<.475){
          C*=.58;
          if(arch<.432){
            C=vec3(11.,25.,23.)*(.84+.39*bell((q.y-.08)*3.)+.124*gr(P.yz*42.));
            vec2 starPoint=q-vec2(0.,-.084);
            float medallion=rosette(starPoint/.204);
            float decor=ring(starPoint,.234,.009)+ring(starPoint,.264,.006);
            if(q.y>=0.&&length(q)>.294&&length(q)<.398)
              decor+=.55*pow(abs(cos(atan(q.y,q.x)*16.)),48.);
            if(q.y<-.31)decor+=.43*band(q.y+.47,.008)+.92*rosette((q+vec2(0.,.471))/.068);
            C+=brass*(.62*decor+medallion*1.14);
          }
          C+=brass*(.88*band(arch-.446,.018)+.59*band(arch-.399,.008));
        }
      }
      if(abs(T-2.)<.4&&abs(badge.x)<.044&&abs(badge.y)<.014){
        float seal=rosette(badge/.011);
        C+=vec3(156.,111.,59.)*(.27+.24*weave+.66*seal+.22*band(badge.y-.009,.003));
      }
      if(abs(T-9.)<.45&&z<7.82&&X<.552){
        float height=smoothstep(1.59,2.32,z);
        float edge=band(X-.488,.007)+.53*band(X-.462,.004);
        float fibre=gr(P.xz*vec2(189.,260.));
        float bloom=bell((X-.516)*10.)*pow(max(0.,cos((z-3.94)*7.06)),3.);
        vec3 runner=vec3(65.,19.,15.)*(.84+.21*cos(z*7.06-2.59)+.38*fibre+.96*bloom);
        vec2 motif=vec2(x,mod(z-3.419,.89)-.445);
        runner+=vec3(145.,98.,55.)*(.76*edge+.225*rosette(motif/.081));
        C=mix(C,runner,height*(.88-.45*show));
      }
      if(abs(T-1.)<.48){
        // Fine polish follows the height of the timber along the foyer walls.
        float grain=gr(vec2((x+z)*110.+.52*sin(y*5.+x),y*2.5));
        float stripe=sin(21.*(x+z)+.21*sin(y*5.));
        C*=1.+.09*grain+.038*stripe;
        C+=vec3(11.,6.,2.)*rim*rim;
      }
      if(z>9.&&abs(T-9.)<.5){
        float banding=gr(P.xz*154.);
        C*=.96+.12*banding;
        C+=vec3(21.,10.,4.)*bell(x*1.1)*bell((z-11.45)*.7);
      }
      // Show light follows the room geometry, with no screen-space filter.
      if(spill.x>0.){
        float dusk=spill.y;
        vec3 glow=mix(vec3(1.,.462,.15),vec3(.135,.462,.925),dusk);
        float fill=.27+.73*max(0.,dot(N,normalize(vec3(.48,2.1,-.38)-P)));
        float aisle=bell((x-.4)*.35);
        if(abs(T-4.)<.48||abs(T-15.)<.48){
          // Top seam and nap of the seat backs. Keep the shadow below the piping.
          float lip=bell((badge.y-.151)*24.);
          float edge=clamp(.65*max(N.y,0.)+rim*.32+lip*.3,0.,1.);
          float lit=fill*edge*(.75+.25*aisle);
          float reach=1.-step(.25,abs(chairId-spill.w));
          vec3 seats=C*mix(vec3(.81,.69,.66),vec3(.425,.49,.695),dusk);
          seats+=glow*(lit*99.+edge*9.)+reply*(spill.z*reach*edge*140.*(.14+.86*lip));
          C=mix(C,seats,spill.x);
        }else if(z<2.10&&y<.69&&X<3.82){
          float rimLight=bell((y-.516)*17.)*bell((z-.90)*1.13);
          float s=bell((x-.44)*.67);
          float shadow=1.-.56*smoothstep(1.86,2.67,X);
          float reflection=bell((x+.05)*1.3)*bell((y-.50)*10.);
          vec3 deck=C*mix(vec3(.91,.71,.50),vec3(.32,.43,.63),dusk);
          deck+=glow*(11.+rimLight*(.23+.77*s)*73.)+reply*(spill.z*reflection*(spill.w<-.5?105.:14.));
          C=mix(C,deck*shadow,spill.x);
        }else if(z<8.85){
          float wing=bell((X-3.51)*1.3)*bell((z-.72)*.71);
          vec3 side=C*mix(vec3(.90,.77,.71),vec3(.545,.602,.736),dusk);
          side+=glow*wing*fill*25.;
          if(X>3.94&&y>2.42&&y<3.12)side*=vec3(1.64,1.33,1.02);
          C=mix(C,side,spill.x);
        }
      }
      if(heat>.5)C+=vec3(117.,68.,22.)*(.25+.49*pow(max(0.,1.-abs(dot(N,V))),1.6)+.46*max(0.,N.y));
      if(focusLamp.w>0.)C=255.*strike(C/255.,P,abs(T-6.)<.48?1.31:.93);
      C+=rnd*3.25;
      gl_FragColor=vec4(clamp(C/255.,0.,1.),1.);
    }`;
  const finish=(texture,foyer)=>new T.ShaderMaterial({defines:foyer?{LOBBY:1}:{},uniforms:{...uniforms,atlas:{value:texture}},vertexShader:geometry,fragmentShader,side:T.DoubleSide});

   const light=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:functions+`
    void main(){
      vec3 c=style.rgb;
      if(style.a<.5){
        float h=pos.y-.48;
        float t=clamp(h/5.,0.,1.);
        float axis=h*mix(.816,.40,closeUp)-.475*bell((h-1.3)*.65)+.27*(1.-cue);
        axis=mix(axis,.45*(h-1.57),mood.y);
        float d=(pos.x-axis)/mix(1.61-t*1.04,.52-.29*t,mood.y);
        float g=bell(d*1.23)*(.76+.12*bell(d*3.))+.18*bell(d*.58);
        float dust=.93,fleck=0.;
        if(travel<.5){
        dust=.93+.10*gr(pos.xy*4.)+.10*gr(pos.xy*23.)+.073*gr(vec2(d*28.,h*.7))+.13*gr(gl_FragCoord.xy*.79);
        vec2 st=pos.xy*36.+vec2(.42,.91)*cue;
        fleck=smoothstep(.967,1.,noise2(floor(st)+.5))*bell(length(fract(st)-.5)*5.);
        }
        float scatter=.74+.35*bell((h-1.84)*.89);
        c=vec3(1.,.768,.55)*g*(dust+fleck*.9*(1.-closeUp))*(72.+75.*t)*smoothstep(-.075,.73,h)*(1.-show)*scatter*(.15+.85*cue);
        // The beam stays behind the grille, so its silhouette remains crisp.
        c*=mix(vec3(1.),vec3(.88,.775,.652)*(.59+.53*bell(d*1.82)),mood.y);
        float halo=bell(pos.x*3.4)*bell((pos.y-2.14)*3.75);
        c+=mood.y*vec3(53.,32.,13.)*halo;
        float reach=bell(max(abs(pos.x)-2.54,0.)*1.71)*bell(max(abs(pos.y-2.58)-1.21,0.)*2.07);
        float spread=clamp((4.78-pos.y)*.25,0.,1.);
        float shaft=bell((pos.x-.08)/(.52+spread*3.26));
        float fans=1.+.11*gr(vec2(pos.x/(spread+.45)*24.,1.));
        c+=mood.x*show*(tint+vec3(20.))*reach*(.061+.124*shaft*fans)*smoothstep(.59,1.58,pos.y);
      }else if(style.a<1.5){
        vec2 v=(tex-.5)*2.;
        float r=length(v);
        c*=bell(2.4*r)*.44+bell(4.4*r)*.48+bell(9.*r)*.58;
        c*=1.-.41*mood.x-.45*mood.y+mood.z*(pos.x>3.1?.23:-.52);
      }else if(style.a>2.5){
        vec2 v=(tex-vec2(.586,.537))*2.;
        float glint=.69+.31*bell((cue-.8)*14.);
        c*=(.28*bell(length(v)*2.45)+.29*bell(length(v)*6.8))*(1.-show)*cue*glint*(1.-closeUp);
      }else{
        vec2 v=tex*2.-1.;
        float head=bell(length((v-vec2(-.22,.68))*vec2(6.6,9.)));
        float nose=bell(length((v-vec2(-.39,.65))*vec2(10.,24.)));
        float body=bell(length((v-vec2(.04,-.15))*vec2(2.3,1.52)));
        float arm=bell(length(vec2((v.x-.33)*15.,(v.y-.12)*3.1)));
        float hand=bell(length(vec2((v.x-v.y-.37)*10.,(v.y+.34)*5.)));
        c*=(head*.57+nose*.52+body*.13+arm*.42+hand*.51)*(1.-show);
      }
      if(style.a<.5)c*=1.-.94*focusLamp.w;
      gl_FragColor=vec4(c/255.,1.);
    }`,side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,forceSinglePass:true});
   return {finish,light,uniforms};
}
