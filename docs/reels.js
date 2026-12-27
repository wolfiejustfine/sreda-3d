// Девять миниатюр бумажного театра. Отрисовка не зависит от частоты кадров.
// Каждая деталь строится в координатах декорации 960 × 520.
export function makeReel(canvas){
 const g=canvas.getContext('2d',{alpha:false});
 if(!g)throw Error('Canvas 2D недоступен');
 const {sin,cos,PI:pi}=Math, tau=2*pi;
 const cream='#ffebba',gold='#eab864',red='#bc3c30',navy='#111f32',ink='#141c29';
 const ease=(a,b,t)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)};
 const wave=(a,b,t)=>sin(pi*ease(a,b,t));
 const rand=i=>{const r=sin(i*137.1+9.32)*4375.3;return r-Math.floor(r)};
 const layer=(x,y,r,k,fn,ky=k)=>{g.save();g.translate(x,y);g.rotate(r);g.scale(k,ky);fn();g.restore()};
 const fade=(a,fn)=>{g.save();g.globalAlpha*=a;fn();g.restore()};
 const path=(p,c,s,w=2)=>{
   if(c){g.fillStyle=c;g.fill(p)}
   if(s){g.lineWidth=w;g.strokeStyle=s;g.stroke(p)}
 };
 const draw=(d,c,s,w)=>path(new Path2D(d),c,s,w);
 const poly=(pts,c,s,w)=>{const p=new Path2D();p.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)p.lineTo(pts[i],pts[i+1]);p.closePath();path(p,c,s,w)};
 const line=(x,y,X,Y,c,w=2)=>{g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.lineWidth=w;g.strokeStyle=c;g.stroke()};
 const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const dot=(x,y,r,c,s,w=2,ry=r)=>{let p=new Path2D();p.ellipse(x,y,r,ry,0,0,tau);path(p,c,s,w)};
 const grad=(x,y,X,Y,...stops)=>{let v=g.createLinearGradient(x,y,X,Y);stops.forEach((c,i)=>v.addColorStop(i/(stops.length-1),c));return v};
 const sky=(...c)=>box(0,0,960,520,grad(0,0,0,520,...c));
 function glow(x,y,r,c){
   const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,c);f.addColorStop(1,c.slice(0,7)+'00');box(x-r,y-r,2*r,2*r,f);
 }
 function spark(x,y,r,c=cream,a=0){
   const p=[];for(let i=0;i<16;i++){
    const b=a+i*pi/8,h=r*(i%2?.23:i%4?.58:1);
    p.push(x+sin(b)*h,y+cos(b)*h)
   }poly(p,c);
 }
 function stars(t,n=63,h=304){
   for(let i=0;i<n;i++){
     const x=rand(i)*960,y=rand(i+223)*h;
     fade(.64+.32*sin(t*2+i),()=>i%6?dot(x,y,1+rand(41+i)*1.3,cream):spark(x,y,4+6*rand(70+i)));
   }
 }
 function snow(t,n=100){
   for(let i=0;i<n;i++){
     const u=rand(16+i);
     const x=rand(i+5)*994-18+17*sin(i+t*u*2),y=(rand(i+31)*570+t*(26+52*u))%570-25;
     if(i%11===0)spark(x,y,5+5*u,'#fff5dcce',t*.35);
     else dot(x,y,.9+u*2.7,'#fff8e4ad');
   }
 }
 function sun(x,y,r,c=cream){
   glow(x,y,r*1.65,'#ffb95588');dot(x,y,r,c);
   for(const j of [7,15])dot(x,y,r+j,null,'#ffecbb8c',j===7?2:1);
 }
 function hills(t,y,c,shift=0){
   const p=[-10,540];for(let x=-10;x<995;x+=32)p.push(x,y+21*sin(.009*x+t)+12*sin(.023*x+shift+t*.8));
   p.push(988,540);poly(p,c);
 }
 function fir(x,y,k,c,light){
   layer(x,y,0,k,()=>{
     box(-4,-134,8,134,c);
     for(let i=0;i<5;i++){
       let v=-186+i*27,r=26+i*7;
       poly([0,v,-r,v+61,-7,v+51,2,v+55,r,v+61],c);
       if(light)poly([0,v,-r,v+61,-5,v+36],light);
     }
   });
 }
 function town(t,y,k,c,warm){
   for(let i=0;i<21;i++){
     const x=-35+i*52,r=44+rand(i)*25,a=17+rand(60+i)*65,h=a+15+rand(i+53)*26;
     layer(x,y,0,k,()=>{
       box(0,-a,r,a+50,c);poly([-4,-a,r*.42,-h,r+5,-a],c);box(5,-h,5,h-a,c);
       if(warm){
         line(-4,-a,r*.42,-h,'#ede6ca',3);line(r*.42,-h,r+4,-a,'#ffe7c0',3);
         for(let j=0;j<3;j++)if(rand(11*i+j)>.35||t>5)box(7+j*12,-a+7,6,11,gold);
       }
     })
   }
 }
 function stage(x,y,w){
   dot(x,y+13,w,'#0e1a29ac',null,0,26);box(x-w,y-4,w*2,22,'#6e2929');
   dot(x,y+17,w,'#782923',gold,3,13);dot(x,y,w,'#b85436',gold,3,16);
   for(let i=-5;i<=5;i++)spark(x+i*w*.17,y+17,4.5,cream);
 }
 function winter(t){
   sky('#0c1c38','#2a5875','#91afaa');
   stars(t);sun(480,201,146,'#ffe7af');
   hills(0,335,'#527c8b');town(t,393,.97,'#2b5066',true);
   for(let s of [-1,1])for(let i=0;i<8;i++){
     fir(480+s*(169+i*42)+sin(t*.72)*i,444+9*sin(i),.72+i*.158+(i%2)*.28,i%2?'#153248':'#214157','#598397');
   }
   hills(.5,429,'#d7e5d7');hills(2.4,470,'#7aa6b5');
   for(let i=0;i<5;i++){const x=[114,241,719,835,612][i],y=65+98*rand(i)+4*sin(t*2+i);
     line(x,0,x,y,gold,1.3);spark(x,y,14+9*sin(t+i)**2,gold,t*.15);
   }
   stage(480,441,138);
   // A wound-up tin guard marches, salutes and lifts the evening star.
   const parade=wave(.05,3.8,t),salute=ease(2,3.2,t)-ease(4.75,5.63,t);
   const stride=sin(t*6)*parade,bob=5*Math.abs(stride)-9*wave(5.2,6.1,t);
   const turn=sin(t*2.5)*.032*parade;
   layer(480+stride*7,436-bob,turn,1,()=>{
     for(let s of [-1,1]){
       layer(21*s,-102,s*stride*.265,1,()=>{
         box(-14,0,28,65,'#e1bd85');box(-17,42,34,58,navy);
         box(-19,43,38,7,gold);dot(s*8,96,24,ink,null,0,10);line(-14,99,15,99,gold,2)
       });
     }
     poly([-55,-211,54,-211,42,-126,52,-87,-53,-87,-41,-127],grad(-56,0,55,0,'#81222e','#de5335','#a92326'),navy,3);
     box(-48,-127,96,14,navy);box(-12,-130,24,20,gold);box(-6,-125,12,10,navy);
     for(let j=0;j<3;j++){
       const y=-185+j*20;draw('M-25 '+y+'q25 12 50 0',null,gold,4);
       for(let s of [-1,1])dot(25*s,y,5,cream);
     }
     for(const s of [-1,1]){
       let angle=s*.10+stride*.16+(s<0?.48*salute:1.04*ease(3.9,5.46,t));
       layer(s*56,-197,angle,1,()=>{
         box(-13,0,26,69,red);box(-16,-4,32,14,gold);dot(0,62,14,'#86272a');
         layer(0,62,s<0?2.54*salute:-.55-.82*ease(3.9,5.46,t),1,()=>{
           box(-12,-2,24,53,'#bf3827');box(-14,37,28,14,navy);box(-14,40,28,5,gold);
           dot(0,57,14,'#ffe3bd',navy,2);
         })
       });
     }
     for(const s of [-1,1])for(let i=0;i<3;i++)dot(s*44,-267+i*20,16,cream,'#b9865b',2);
     box(-43,-287,86,75,'#eeba83');box(-37,-281,74,61,'#f8cb91');
     box(-23,-242,46,24,'#6e2427');box(-19,-238,38,13,'#fff3c8');
     for(let i=-1;i<=1;i++)line(i*9,-238,i*9,-225,'#9b6244',2);
     for(let s of [-1,1]){
       dot(20*s,-265,5,navy);dot(30*s,-248,7,'#cb5541');
       layer(0,-247,0,s,()=>draw('M0 0Q15 -4 23 0Q33 4 37 -6Q36 14 0 6Z',navy),1);
     }
     poly([-4,-266,0,-251,11,-253],'#cc7140');
     poly([-43,-288,-51,-353,51,-353,43,-288],grad(-55,0,55,0,'#982027','#de5034','#87202e'),navy,3);
     box(-51,-353,102,9,gold);box(-48,-303,96,10,gold);box(-54,-294,108,10,navy);
     spark(0,-322,21,cream);dot(0,-322,6,gold);
   });
   const p=ease(.4,6.25,t),x=225+428*p,y=242-153*sin(pi*p)+17*cos(3*t);
   glow(x,y,66,'#ffbf57a3');spark(x,y,27+15*wave(5,7,t),cream,t*.4);
   snow(t,89);
 }
 function puppet(t){
   sky('#41192a','#a64030','#d7844e');stars(t,43,392);
   for(let i=0;i<20;i++){const a=i*tau/20;poly([480,256,480+750*cos(a),256+750*sin(a),480+750*cos(a+.10),256+750*sin(a+.10)],'#ffebac13')}
   sun(480,247,177,'#f6c477');stage(480,443,209);
   const bow=wave(4,6.6,t),sway=sin(3*t),fly=wave(1.4,3.8,t);
   const x=480+87*sway*(1-bow)*.72,y=269-83*fly+23*bow+9*cos(t*6);
   const hand=(s)=>[x+s*(120+24*fly),y-70+s*52*sway+119*bow];
   line(309,38+14*sway,651,38-14*sway,ink,12);
   line(398,18-12*sway,545,64+12*sway,'#592532',10);
   line(480,0,480,38,gold,3);line(480,38,x,y-85,navy,2);
   for(let s of [-1,1]){
     const [a,b]=hand(s),kx=x+s*37+44*sway,ky=y+87-32*fly+15*s*sway;
     line(480+145*s,37-14*s*sway,a,b,'#fae3b2',2);
     line(480+81*s,32,kx,ky,'#ffeecc8c',1.5);
     const limb=(u,v,U,V,c)=>{line(u,v,U,V,ink,26);line(u,v,U,V,c,19);dot(u,v,10,cream,ink,4)};
     const ex=x+75*s,ey=y+20+20*s*sway+32*bow;
     limb(x+25*s,y,ex,ey,'#ad3b38');limb(ex,ey,a,b,'#246076');dot(a,b,13,cream,ink,3);
     const ankleX=x+s*42-32*sway+42*s*fly,ankleY=420-35*(1+s*sway)-61*fly;
     limb(x+s*15,y+51,kx,ky,'#25485a');limb(kx,ky,ankleX,ankleY,'#aa3531');
     dot(ankleX+9*s,ankleY,24,navy,null,0,12)
   }
   layer(x,y,.15*sway-.39*bow,1,()=>{
     poly([-33,-12,33,-12,46,54,0,72,-46,54],navy,ink,4);
     for(let i=0;i<3;i++)dot(0,10+i*20,5,gold);
     for(let s of [-1,1])poly([0,5,s*39,19,s*49,-11],red,cream,3);
     dot(0,-49,48,'#ffe5b4',ink,4);dot(-16,-47,5,ink);dot(17,-47,5,ink);dot(0,-34,8,'#c7442f');
     draw('M-14 -23Q0 -11 14 -23',null,red,4);
     poly([-52,-61,-6,-140,50,-65],navy,ink,3);line(-48,-69,50,-67,red,13);dot(-5,-138,15,cream,red,4);
   });
   for(let s of [-1,1])for(let j=0;j<3;j++){
     let xx=480+s*(302+50*j+13*sin(t+j));let yy=118+j*104;
     line(xx,0,xx,yy,gold,1);spark(xx,yy,23,gold,t*.35);
   }
 }
 function arc(t){
   sky('#437b95','#b3d4d7','#f6dfbd');
   const p=ease(0,6,t),y=290-153*p;
   sun(267+410*p,y,83,'#fff0c1');
   for(let i=0;i<14;i++){const x=(rand(i)*1300+t*(8+i%6))%1300-259;box(x,60+rand(i*4)*175,45+rand(i+30)*173,4,'#fffcdd66')}
   for(let i=0;i<25;i++){
     let h=40+112*rand(31+i);box(40*i,409-h,42,h,i%2?'#567e86':'#678d93');
     for(let k=1;k<h/12;k++)box(40*i+6,408-h+12*k,24,2,'#ced4b4');
   }
   box(0,409,960,111,'#1d4051');
   for(let i=-10;i<11;i++)line(464,329,480+110*i,520,'#72a2a3',1.8);
   for(let i=0;i<8;i++)box(0,410+i*i*2.2,960,1.8,'#7da1a1');
   const h=ease(.45,3.4,t),v=ease(2.38,4.19,t);
   const a=282-24*p,b=588+24*p,Y=395-h*280;
   fade(.78-.42*v,()=>{
     for(let x of [a,a+64,b,b+64])line(x,47,x,478,cream,2);
     for(let y of [83,144,395])line(113,y,841,y,cream,2);
     line(73,440,883,30,'#f3c778',2);line(197,31,772,498,'#f3c778',2);
   });
   for(let x of [a,b]){
     poly([x+65,Y,x+130,Y+42,x+130,380,x+65,405],'#284a5a');
     box(x,Y,65,405-Y,grad(x,0,x+65,0,'#f7deb0','#fff4d5'));
     for(let j=0;j<5;j++)line(x+j*13,Y,x+j*13,405,'#b295753b',1.5);
     for(let j=0;j<17*h;j++)line(x,Y+j*17,x+65,Y+j*17,'#a37b6638',1.8);
   }
   const roof=49+66*v;
   fade(v,()=>{poly([a,roof,b+65,roof,b+130,roof+42,a+77,roof+42],'#71979c');box(a,roof-46,b+65-a,55,cream);poly([b+65,roof-46,b+130,roof+2,b+130,roof+42,b+65,roof+9],'#456879')});
   for(let i=0;i<9;i++)box(a-23-i*7,405+i*4,435+49*p+14*i,3,i%2?'#73959a':'#ffe6b7');
   let x=40+860*ease(3,7.8,t);layer(x,166-46*sin(t),-.19,.9,()=>poly([-37,-5,43,-8,-16,11,0,0],red));
 }
 function paper(t){
   sky('#0c302f','#28604d','#598375');stars(t);
   const p=ease(.1,2.1,t);
   sun(480,224-38*p,112,'#ffe9b6');
   hills(0,320,'#163d3b');
   for(let i=0;i<6;i++)for(let s of [-1,1])fir(480+s*(272+i*38),439-i*4,1.08+i*.18,'#0e3331','#477667');
   layer(480,418,0,1,()=>{
     for(let s of [-1,1])layer(0,0,(1-p)*s*1.04,s,()=>{
       draw('M0 26L56 61L336 26L322 40L64 78L0 59Z','#691d27',gold,4);
       for(let j=0;j<5;j++)layer(0,0,-.045*j,1,()=>draw('M0 29Q113 -8 314 4L341 22Q102 21 0 59Z','#fff1c7','#c4985d',2));
     },1);
   });
   layer(480,441,0,p,()=>{

     box(-221,-100,440,107,'#2d4d47');
     for(let s of [-1,1])for(let i=0;i<4;i++){
       let x=s*(74+56*i),y=-83+25*sin(i*1.5);
       box(x-28,y,56,-y-5,i%2?'#b54832':'#793235');poly([x-33,y,x,y-46,x+33,y],'#193035',cream,4);
       for(let j=-1;j<2;j++)box(x+j*14-4,y+12,8,17,cream)
     }
     box(-48,-142,96,142,'#972e28');poly([-56,-142,0,-224,56,-142],'#112331',gold,4);dot(0,-111,30,cream,gold,3);
     layer(0,-111,t*2,1,()=>line(0,0,0,-24,navy,4));line(0,-111,14,-109,navy,4);
     box(-17,-44,34,41,'#ffe6aa');dot(0,-44,17,'#ffe6aa');
   });
   for(let i=-1;i<=1;i++){
     let u=ease(.86+i*.4,5.8+i*.35,t),x=480+i*171+89*sin(5*u+i*3)*(1-u),y=367-(218+(i===0?42:0))*u+10*sin(t*3+i*2);
     glow(x,y,65,'#fead41a6');spark(x,y,10+19*u,cream,(1-u)*pi);
   }
   snow(t,74)
 }
 function painting(t){
   sky('#271534','#693345','#ba5944');
   for(let x=28;x<935;x+=42)for(let y=42;y<518;y+=48)spark(x+13*sin(y),y,6,'#ffb87134',.4);
   const arch='M218 450V259C218 -33 742 -33 742 259V450Z';
   for(let i=0;i<5;i++)layer(480,453,0,1.19-.042*i,()=>{g.translate(-480,-453);draw(arch,['#32182a','#98502b','#ebbd6c','#713729','#f1c681'][i],cream,1.2)});
   g.save();g.clip(new Path2D(arch));sky('#232043','#ad533e','#f2af5f');stars(t);
   const center=170-32*ease(1,5,t);
   glow(480,center,164,'#ffad3bca');
   for(let i=0;i<30;i++)layer(480,center,i*tau/30,1,()=>poly([0,0,-3,360,7,360],'#ffd15e30'));
   hills(.4,320,'#7c3c4a');hills(2.6,350,'#512942');town(t,414,.84,'#252640',true);
   for(let i=0;i<8;i++)fir(249+i*23,434,1-.085*i,'#131d30','#584141');
   const u=ease(0,4.8,t),xx=250+230*u,yy=center+123*(1-u)-50*sin(u*pi);
   spark(xx,yy,37+18*wave(4,7,t),cream,(1-u)*pi*.66);
   dot(xx,yy,61,null,'#ffebba9e',1.8);
   g.restore();
   for(let i=0;i<2;i++)box(171+i*8,453+i*10,618-i*16,9,i?'#c98645':gold);
   layer(215+527*ease(.24,5.6,t),410-25*sin(t*3),-.69,1,()=>{
     box(-7,-3,14,192,'#813427');box(-10,-19,20,45,'#e1bd78');
     draw('M-10 -19Q-20 -51 7 -81Q0 -61 11 -19Z','#f8c46a')
   });
   const tip=177+527*ease(.24,5.6,t);
   for(let i=0;i<7;i++)line(158,346+i*2,tip,346+i*2+10*sin(i),'#ffe89a55',2)
 }
 function language(t){
   sky('#143035','#24605c','#3e8177');
   for(let i=0;i<8;i++)dot(480,284,100+i*55,null,'#ffdaa338',2,45+i*33);
   const marks=['А','B','Я','Ñ','ß','Ü','?','W','Ö','Ж','Ç','Ё','!'];
   function letter(l,x,y,r,size,c){
     layer(x,y,r,1,()=>{g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.font='600 '+size+'px "Sreda Display",Georgia,serif';g.fillText(l,0,0)});
   }
   for(let i=0;i<marks.length;i++){
     const a=i/marks.length*tau+.26*t;
     letter(marks[i],480+389*cos(a),254+178*sin(a),.21*sin(i+t),38+24*rand(i),i%2?'#faca719a':'#d7e2bb8a')
   }
   const flight=ease(.2,6.42,t);
   function speech(x,y,s,c,label){
     layer(x,y,.023*sin(t*3),s,()=>{
       draw('M-108 -87H108Q131 -87 131 -64V46Q131 71 106 71H-7L-67 116L-62 71H-108Q-131 71 -131 46V-62Q-131 -87 -108 -87Z',c,ink,4);
       letter(label,0,-1,0,83,c===cream?navy:cream)
     });
   }
   speech(328,229+11*sin(t*2),.82+.23*wave(0,4,t),cream,'Аа');
   speech(633,277+13*cos(t*2),.82+.23*wave(4,8,t),'#bd4534','Aa');
   const x=42+880*flight,y=382-267*sin(flight*pi);
   draw('M33 384Q480 -142 926 388',null,'#f5cb8766',3);
   layer(x,y,Math.atan(-.92*cos(flight*pi)),.95,()=>{
     poly([-88,-38,75,0,-81,31,-48,-2],cream,'#755c40',1);
     poly([-48,-2,75,0,-40,20,-68,51],'#df9f58');poly([-40,20,75,0,-68,51],gold)
   });
 }
 function road(t){
   sky('#412031','#bd5633','#fac16c');
   sun(659-t*4,199,119,'#ffc471');hills(t*.24,288,'#914134');hills(t*.63,343,'#b05737');
   for(let i=0;i<20;i++)fir(1060-((i*69+57*t)%1200),360,.47+rand(i)*.67,'#7b3731');
   hills(t*.95,396,'#82442e');box(0,408,960,112,'#311e25');
   for(let j=0;j<19;j++){let x=1000-(j*114+211*t)%1120;line(x,442+21*rand(j),x+38,448+22*rand(j),'#df956665',3)}
   for(let i=0;i<14;i++){const x=265+36*sin(t*5+i)-rand(i*3)*210;dot(x,402+17*rand(i)-((t*68+i*10)%50),7+9*rand(i),'#e9ad6548')}
   const q=sin(9*t);
   layer(432+17*sin(t*.71),356+3*q,0,1,()=>{
     line(82,8,225,-28,navy,7);
     for(const x of [-86,86]){
       layer(x,14,-t*4.4,1,()=>{
         dot(0,0,48,ink,gold,5);for(let i=0;i<10;i++)line(0,0,45*cos(i*tau/10),45*sin(i*tau/10),gold,2.7);dot(0,0,9,gold);
       })
     }
     layer(0,0,.026*q,1,()=>{
       draw('M-97 -10L-135 -112Q-76 -143 -41 -65H82L111 -113L139 -87L97 -10Z','#9f3026',gold,5);
       draw('M-87 -51L-118 -173Q-6 -224 74 -172L57 -53Z',navy,gold,5);
       box(-82,-156,60,74,'#fec276');box(-14,-156,54,74,'#ffd891');dot(12,-113,16,navy);box(-5,-102,35,23,navy);
       line(-128,-175,86,-178,navy,11);
       box(115,-113,21,30,cream);glow(127,-99,61,'#ffa933cf')
     })
   });
   layer(676+17*sin(t*.71),345+6*q,0,1,()=>{
     for(let side of [-1,1])for(let k of [-1,1]){
       let x=side*43,f=x+k*24*q,r=side*42+k*41*sin(t*9+.9);
       line(x,3,f,36,ink,11);line(f,36,r,66,ink,8);line(r,66,r+9,66,gold,4);
     }
     draw('M-48 -17Q-86 -52 -116 7Q-71 -20 -99 35Q-68 25 -48 -17Z',ink);
     dot(0,-4,69,ink,null,0,32);
     layer(41,-15,.085*q,1,()=>{
       draw('M-27 4L7 -75L31 -101L34 -81L72 -61L83 -36L68 -28L35 -43L21 6Z',ink);
       dot(41,-66,3,cream);line(33,-51,72,-46,'#b67a46',4);line(70,-39,-105,-60,'#dfa052',2);
     });
     line(-29,-34,-23,18,gold,6);
   });
   for(let j=0;j<2;j++)fir(1155-((j*620+295*t)%1320),558,1.08,'#141824');
 }
 function calm(t){
   sky('#092831','#18575c','#659782');
   const e=ease(1,6,t),r=91+55*wave(.35,6.9,t);
   for(let i=0;i<6;i++)dot(480,243,r+32*i,null,'#ffe6b043',2);
   stars(t,38,195);sun(480,242,r*.66,'#ffe3a3');
   for(let i=0;i<5;i++){
     let p=new Path2D();p.moveTo(-2,530);
     for(let x=-2;x<=970;x+=6){
       const y=281+i*39+((1-e)*64+9)*sin(x*.019+i+t*2)*(1-.14*i)+16*cos(x*.011-t*.77);
       p.lineTo(x,y)
     }
     p.lineTo(970,530);p.closePath();
     path(p,['#7ab69c','#388581','#226465','#0c4851','#103441'][i],'#9cceac',3);
   }
   for(let j=0;j<18;j++){const v=314+j*10;line(465-j*2.7+14*sin(t+j),v,503+j*2.7+13*cos(3*t+j),v,'#fee6a07d',2.4)}
   const x=232+480*ease(0,8,t),y=211-60*sin(pi*t/8)+27*sin(t*3)*(1-e);
   layer(x,y,.25*sin(t*2),1,()=>{
     const d=19+16*sin(t*4);
     poly([-52,-d,0,0,47,-d,10,8,-11,11],cream);poly([4,8,29,-9,45,-8,14,15],gold);
   });
 }
 function opening(t){
   sky('#101d2f','#2b6074','#ffa35d');stars(t);
   sun(480,312-108*ease(1,7,t),71);
   for(let j=0;j<7;j++)hills(1.7+j*.53+t*.46,338+23*j,['#de945e','#be6751','#96434a','#692f42','#1a3445','#162433','#132032'][j]);
   for(let s of [-1,1])layer(480,0,0,s,()=>{
     box(166,0,314,520,'#173835');
     for(let j=0;j<9;j++)box(182+j*38,4,22,510,j%2?'#2a5445':'#21493d');
     box(166,53,22,399,gold);
     const k=ease(.5,4,t),w=166-188*k;
     poly([166,69,166-w,69-48*k,166-w,447+59*k,166,447],'#ae4432',gold,5);
     for(let j=0;j<2;j++)if(w>18)box(177-w,100+165*j,w-27,142,'#842d29');
     dot(193-w,271,8,cream);
     for(let j=0;j<4;j++)box(0,449+18*j,208+17*j,9,gold);
   },1);
   poly([249,76,480,-12,711,76],'#305243',gold,5);spark(480,43,25,gold,.4);
   for(let i=0;i<33;i++){
     const x=480+(rand(i)-.5)*752,y=49+(rand(i+61)*338+t*36)%376;
     fade(ease(1,4,t),()=>spark(x,y,4+10*rand(i+3),cream,t*.4+i));
   }
   for(let i=0;i<3;i++){
     const x=295+180*i,y=158+25*(i%2),a=(t*.56+i*.33)%1;
     for(let j=0;j<17;j++){
       const u=j*tau/17+i,R=92*a;
       fade(ease(1.5,3,t)*(1-a),()=>line(x+R*cos(u),y+R*sin(u)+33*a*a,x+R*1.29*cos(u),y+R*1.29*sin(u)+33*a*a,cream,3))
     }
   }
 }
 const shows={winter,puppet,arc,paper,painting,language,road,calm,opening};
 const grain=document.createElement('canvas');grain.width=grain.height=142;
 const gc=grain.getContext('2d'),noise=gc.createImageData(142,142);
 for(let i=0;i<noise.data.length;i+=4){
   let v=rand(i+731);noise.data[i]=noise.data[i+1]=noise.data[i+2]=v>.5?255:0;noise.data[i+3]=Math.floor(25*Math.abs(v-.5));
 }
 gc.putImageData(noise,0,0);
 const pat=g.createPattern(grain,'repeat');
 return (key,t)=>{
   const scene=shows[key];if(!scene)return;
   g.save();g.setTransform(canvas.width/960,0,0,canvas.height/520,0,0);
   g.lineJoin='round';g.lineCap='round';
   scene(t);
   const shade=g.createRadialGradient(480,236,136,480,250,530);
   shade.addColorStop(0,'#1c102700');shade.addColorStop(1,'#0805148a');box(0,0,960,520,shade);
   box(0,0,960,520,pat);
   g.strokeStyle='#ffdb9096';g.lineWidth=2;g.strokeRect(13,13,934,494);
   g.strokeStyle='#ffdb904f';g.lineWidth=1;g.strokeRect(20,20,920,480);
   for(let x of [19,941])for(let y of [19,501])spark(x,y,11,gold);
   g.restore();
 }
}
