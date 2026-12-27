// Цвета в этом эскизе заданы в экранном sRGB (0–255). Пятна света в мировых координатах.
import * as T from './vendor/three.js';
export function palette(){
  let seed=1057;
  const bytes=new Uint8Array(256*256);
  for(let i=0;i<bytes.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0; bytes[i]=seed>>>24}
  const map=new T.DataTexture(bytes,256,256,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  const uniforms={travel:{value:0},mood:{value:new T.Vector3()},cue:{value:1},grain:{value:map},show:{value:0},forest:{value:map},closeUp:{value:0}};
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
  const functions=`
    uniform sampler2D grain,forest;
    uniform float show,closeUp,cue,travel;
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
  varying vec3 pos,n;
  varying vec2 tex;
  varying vec4 style;
  void main(){
    vec4 p=vec4(position,1.);
    vec3 local=normal;
    #ifdef USE_INSTANCING
        p=instanceMatrix*p;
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
    void main(){
      vec3 P=pos,N=normalize(n),V=normalize(cameraPosition-P);
      if(dot(V,N)<0.) N=-N;
      float T=style.a,x=P.x,y=P.y,z=P.z,X=abs(x);
      float rim=1.-abs(dot(N,V));
      float rnd=gr(gl_FragCoord.xy*.85);
      float intensity=.33+.67*cue;
      vec3 C=style.rgb*texture2D(atlas,tex).rgb;
      if(abs(T-6.)<.48){
        float fold=cos(x*20.+.44*sin(x*44.)+sin(y*2.+x*9.)*.16+.79*sin(x*4.)*bell((y-.51)*5.));
        float sh=pow(max(fold,0.),4.);
        C=vec3(11.,10.,8.)+vec3(20.,15.,7.)*(.27+.18*fold+.67*sh)*(.22+bell((x+1.8)*.89)*.81+bell((y-.87)*2.)*.49);
        C*=.86+gr(P.xy*95.)*.21;
        if(show>.0001){
          float sy=(y-.89)/3.33;vec2 uv=vec2(.258+.485*(x/6.27+.5),.452+.454*sy);
          vec3 film=texture2D(forest,uv).rgb*255.;
          C=mix(C,sy<0.||sy>1.?C*.39:film*vec3(1.05,1.04,1.02),show);
        }
      } else if (abs(T-7.)<.48){
        float u=-x,d=z-u*.26;
        float beam=bell((x-.04)*.768)*bell(z*1.27);
        float pool=bell(x*.47)*bell((z-.24)*.87);
        float shade=1.;
        if(travel<.5){
        float rad=.027+.029*max(u,0.);
        float pole=bell(d/rad)*smoothstep(-.01,.11,u)*(1.-smoothstep(1.51,1.71,u));
        float head=bell(length(vec2((u-1.682)*4.41,d*9.7)));
        float baseShadow=bell(length(vec2((u-.032)*3.95,z*5.51)));
        shade=1.-.812*clamp(baseShadow+pole+1.04*head,0.,1.)*(1.-show);
         }else{
          shade-=.62*bell(x*4.)*bell(z*5.5)*(1.-show);
        }
        float nearStage=smoothstep(.35,.5,y);
        vec3 lit=key*(beam*151.+pool*39.+14.*bell(x*.91)*bell((z-.47)*7.))*intensity;
        vec3 woodDetail=clamp(C/vec3(76.,47.,32.),.65,1.18);
        C=mix(C*.89,C+lit*(.64+.36*woodDetail),nearStage)*shade;
        C=mix(C,C*.43+woodDetail*vec3(72.,79.,89.)*pool+vec3(61.,47.,25.)*bell((X-1.86)*1.8)*pool,show);
      }else if(abs(T-4.)<.48||abs(T-15.)<.48){
        float hot=.82+.18*intensity;
        C*=hot*(1.-.36*smoothstep(3.9,7.63,z));
        C+=vec3(33.,14.,8.)*(pow(max(N.y,0.),3.)+.39*pow(rim,2.4))*hot;
        C*=.99+.203*gr(P.xy*148.)+.095*rnd;
        C=mix(C,vec3(6.,4.,6.),.19*show);
      }else if(abs(T-2.)<.45||abs(T-3.)<.45){
        vec3 R=reflect(-V,N);
        float b=bell((R.x-.65)*6.8)*smoothstep(-.64,.35,R.z);
        float r=bell((R.x+.78)*8.3);
        float w=bell((R.y-.44)*4.1);
        if(T>2.5){
          vec3 L=normalize(vec3(3.55,5.5,.4)-P);
          float gl=pow(max(0.,dot(R,L)),26.);
          float silver=bell((N.x-.273)*18.)+.56*bell((N.x+.765)*21.);
          float reflected=.16+.36*max(0.,dot(N,L))+.37*rim+.25*w+.11*N.y;
          C=C*(reflected+.07*gr(P.xy*600.))+key*(b*163.+r*81.+gl*264.)+vec3(83.,63.,45.)*pow(rim,3.);
          C+=vec3(189.,198.,202.)*silver*(.49+.51*intensity);
          if(z<1.&&X<.235){
            if(y<1.66) C=C*.48+vec3(94.,85.,70.)*silver*intensity;
            else C+=(vec3(159.,160.,175.)*bell((x-.047)*36.)+key*62.*bell((x+.08)*62.))*(.50+.50*smoothstep(1.93,2.18,y));
            C*=.42+.58*intensity;
          }
          C*=1.-.64*show;
        }else{
          C=C*(.52+.37*w+.2*rim)+key*(b*88.+r*59.+31.*pow(rim,3.));
        }
      }else if(abs(T-11.)<.45){
        C*=.92+.40*gr(P.xy*170.)+.20*gr(P.xy*39.);C*=1.-.40*show;
      }else if(abs(T-12.)<.45){
        vec2 st=P.xy*254.;
        float t=sin(st.x*4.+st.y*2.7)*sin(st.x*4.-st.y*2.7);
        C=vec3(14.,11.,10.)+vec3(52.,43.,29.)*(.52+.48*t)*(.44+.42*N.y)*(.74+.32*rnd);
      }else if(abs(T-5.)<.45){
        C+=key*11.*pow(rim,1.45);
      }else if(abs(T-1.)<.45&&z<2.){
        C+=key*27.*bell(x*.53)*bell((z-.92)*1.79)*cue;
      }
      // Light from the matte screen. It reaches the proscenium, boards and
      // chair backs with a wide falloff, picking up colour from the projection.
      if(mood.x>.001&&z<8.){
        float spill=bell(max(0.,X-2.37)*1.17)*bell((y-2.40)*.47)*bell((z+1.6)*.28);
        float white=bell(x*.33)*bell((y-2.72)*.67);
        vec3 sky=vec3(108.,159.,218.);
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
      C+=rnd*4.;
      gl_FragColor=vec4(clamp(C/255.,0.,1.),1.);
    }`;
  const finish=texture=>new T.ShaderMaterial({uniforms:{...uniforms,atlas:{value:texture}},vertexShader:geometry,fragmentShader,side:T.DoubleSide});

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
        c+=mood.x*show*vec3(130.,185.,242.)*reach*(.061+.124*shaft*fans)*smoothstep(.59,1.58,pos.y);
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
      gl_FragColor=vec4(c/255.,1.);
    }`,side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,forceSinglePass:true});
   return {finish,light,uniforms};
}
