"""Vector originals for stage projections. Rebuild with Python 3, then bake.py via Playwright."""
import math, random
from pathlib import Path
from math import sin,cos,pi
out=Path(__file__).parent
rng=random.Random(137)
R=rng.uniform
def shape(d,f,s='none',w=1,opacity=1):return f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{w}" opacity="{opacity}"/>'
def line(x,y,u,v,s,w=1,o=1):return shape(f'M{x:.1f} {y:.1f}L{u:.1f} {v:.1f}','none',s,w,o)
def circ(x,y,r,f,s='none',w=1):return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
def box(x,y,w,h,f):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{f}"/>'
def group(contents,t='',alpha=1):return f'<g opacity="{alpha}" transform="{t}">'+contents+'</g>'
def grad(k,colors,radial=False):
 el='radialGradient' if radial else 'linearGradient'
 return '<'+el+' id="'+k+'" '+('' if radial else 'x1="0" x2="0" y1="0" y2="1"')+'>'+''.join(f'<stop offset="{i/(len(colors)-1):.3f}" stop-color="{col}"/>'for i,col in enumerate(colors))+'</'+el+'>'
def star(x,y,r,ink,low):
 a=''
 for j in range(8):
  l=r if j%2==0 else r*.67
  a+=group(shape(f'M0 0 L0 {-l} L{r*.132} {-r*.257}Z',ink)+shape(f'M0 0 L0 {-l} L{-r*.132} {-r*.257}Z',low),f'rotate({j*45})')
 return group(a,f'translate({x} {y})')
def frame(name,defs,inside,tint='#ead4a2'):
 trim=shape('M22 22H1334V698H22Z','none',tint,2,.75)+shape('M31 31H1325V689H31Z','none',tint,.8,.68)
 for x in [31,1325]:
  for y in [31,689]:trim+=star(x,y,15,tint,tint)
 src=f'<svg xmlns="http://www.w3.org/2000/svg" width="1808" height="960" viewBox="0 0 1356 720"><defs>{defs}</defs>'+inside+trim+'</svg>'
 (out/(name+'.svg')).write_text(src)
def stars(num,col):
 a=''
 for j in range(num):
  x=round(R(5,1351));y=round(R(0,637));r=round(R(.5,2.4),1)
  a+=circ(x,y,r,col) if j%11 else star(x,y,round(R(7,15)),col,col)
 return a
def arc():
 # Perspective grid, stone portal, sea of buildings and measured lines.
 d=grad('sky',['#153451','#42668a','#86b7c1','#f3d09f'])+grad('sun',['#fff5cd','#ffad69','#dc6b46'])
 a=box(0,0,1356,720,'url(#sky)')+circ(706,440,178,'url(#sun)')
 for y in range(15,720,40):a+=line(0,y,1356,y,'#b3d2db',1,.29)
 for x in range(18,1356,40):a+=line(x,0,x,605,'#bbd6e0',1,.23)
 for x,y in [(175,164),(948,376),(263,266),(1080,110),(750,214)]:
  for i in range(6):
   y1=y+i*5;l=R(35,203);a+=line(x-l,y1,x+R(60,184),y1,'#daefec',R(.8,2.4),.52)
 for layer in range(3):
  x=0
  while x<1360:
   h=round(R(55,123)+abs(x-680)*R(.05,.4)-layer*18);w=round(R(12,48));y=596-h
   a+=box(x,y,w,h,['#6d909d','#345675','#193850'][layer])
   if x<390 or x>973:
    for z in range(y+4,590,7):a+=line(x+2,z,x+w-5,z,'#92b6bc',1.2,.51)
    if w<22:a+=line(x+w*.6,y,x+w*.6,y-R(10,65),'#294a64',2)
   x+=w+2
 a+=box(0,585,1356,135,'#0e293d')
 for i in range(-16,17):
  a+=line(702,539,706+i*100,720,'#7bb1b9',1.2,.54)
 for x in range(110,1250,66):a+=line(x,579,x-180,720,'#bde3e1',1,.4)
 a+=shape('M374 581V105L903 61L1025 152V586L947 602L900 553V172L499 181V555Z','#193455')
 a+=shape('M374 594V105L904 61V604L825 602V147L441 176V590Z','#f3e8cd')
 a+=shape('M904 61L1036 147V576L904 604Z','#839eac')
 a+=shape('M441 176L825 147V206L526 231L526 550L441 590Z','#4a728b')
 a+=shape('M441 176L825 147V206L526 231Z','#234867')
 a+=shape('M441 176L525 230V550L441 590Z','#91b1b8')
 for i in range(18):
  u=i*29
  a+=line(375,106+u*.955,440,101+u*.965,'#9b9f9e',1,.78)+line(825,68+u*1.04,904,61+u*1.078,'#9b9f9e',1,.8)
  a+=line(906,63+u*1.077,1035,147+u*.87,'#d7e4dc',1.2,.66)
 for i in range(20):
  x=378+i*26.6;a+=line(x,105-i*2.15,x,179-i*1.64,'#94a2a3',1)
  a+=line(904+i*6.6,61+i*4.3,904+i*6.6,604-i*1.4,'#2d4d69',1,.55)
 for z in range(11):
  y=553+z*6;a+=box(527-z*24,y,298+z*48,6,'#adaca1' if z%2 else '#f7e5bf')
 for x in (347,374,904,1068):
  a+=line(x,0,x,665,'#fbedbd',1.5,.9)
 for y in (61,104,587):a+=line(148,y,1171,y,'#fbedbd',1,.75)
 for x in (347,1068):
  for y in (61,104,587):a+=circ(x,y,5,'#ffb96a')
 a+=shape('M653 599L624 698L647 684L667 598Z','#26415d')+circ(658,548,6,'#101d2c')+shape('M646 578L651 554L665 554L670 582H665V602H661L657 581L654 602H650V578Z','#122437')
 for x,y,w in [(738,341,31),(783,318,21),(693,323,17),(755,293,15)]:a+=shape(f'M{x-w} {y-11}q{w*.75} 0 {w} 7q9 -12 {w} -11q{-w*.6} 4 {-w} 17Z','#0a3549')
 frame('arc',d,a,'#f3d69b')
def opening():
 d=grad('room',['#19584f','#103832','#071d24'])+grad('dawn',['#326a72','#efa56b','#ffdd8d'])+grad('carpet',['#622d22','#d9633b'])+grad('fog',['#f6dd90','#fbb360','#ed8745'],True)
 a=box(0,0,1356,720,'url(#room)')
 for x in range(-4,1360,16):a+=line(x,29,x,580,'#466451',3,.51)+line(x+6,30,x+6,580,'#051c20',2,.52)
 for x in (141,1215,305,1051):
  a+=box(x-9,0,18,592,'#0d2326')+line(x-9,0,x-9,594,'#ae7d43',2)
 for r in [305,284,264,248,237]:
  a+=shape(f'M{678-r} 583V343a{r} {r} 0 0 1 {2*r} 0V583','#0c302d','#d5a96a',3 if r!=264 else 10)
 for j in range(19):
  angle=j*pi/18
  a+=line(678+287*cos(angle),343-287*sin(angle),678+304*cos(angle),343-304*sin(angle),'#e7b765',4)
 a+=shape('M441 343A237 237 0 0 1 915 343Z','#204a45','#d9a962',4)
 for j in range(13):
  angle=j*pi/12;a+=line(678,343,678+237*cos(angle),343-237*sin(angle),'#c8914e',3)
 for r in (67,129,181):
  a+=shape(f'M{678-r} 343a{r} {r} 0 0 1 {r*2} 0','none','#e1b06d',2)
 a+=circ(678,237,80,'#122c30','#efca77',3)+circ(678,237,70,'#132f32','#c8965c',2)
 a+=star(678,237,62,'#fff2bb','#e39746')
 a+=box(440,351,476,224,'url(#dawn)')+circ(678,490,58,'#ffedac')+box(463,497,425,78,'#ac6450')
 for j in range(39):
  x=R(530,791);y=R(497,575);a+=line(x,y,x+R(11,54),y,'#ffc177',2)
 a+=box(0,575,1356,145,'#111f22')+shape('M492 576H864L1275 720H81Z','url(#carpet)')+shape('M556 573H800L988 720H368Z','#ffcb6e')
 for side in ['','translate(1356 0) scale(-1 1)']:
  h=shape('M441 351L584 383V564L441 592Z','#0c3636','#dfb26c',5)
  for y in [373,456,511]:h+=shape(f'M460 {y}l104 {int((466-y)*.2)}v46L460 {y+55}Z','#204746','#b4824a',2)
  h+=box(579,380,7,186,'#fac96f')+circ(558,479,7,'#f7cf71')+line(429,580,80,698,'#ffbf68',3)
  for y in [175,415]:h+=shape(f'M187 {y}H261V{y+103}H187Z','#0a2223','#835b38',2)+star(224,y+51,26,'#edc586','#996136')
  h+=circ(224,342,36,'#a35630')+circ(224,342,30,'#ffd380')+circleRays(224,342)
  a+=group(h,side)
 for j in range(92):
  x=R(403,953);y=R(28,647)
  a+=circ(int(x),int(y),R(.8,2.3),'#fada88')
 frame('opening',d,a)
def circleRays(x,y):
 return ''.join(line(x+40*cos(i*.314),y+40*sin(i*.314),x+57*cos(i*.314),y+57*sin(i*.314),'#f6c575',2) for i in range(20))
def puppet():
 d=grad('ruby',['#300e20','#8a2831','#41101e'])+grad('moon',['#fff1c1','#ffcb73','#da7839'])+grad('silk',['#bc493d','#641c28','#d67247'])
 a=box(0,0,1356,720,'url(#ruby)')+stars(160,'#d68550')
 a+=circ(678,354,295,'none','#edb065',2)+circ(678,354,282,'none','#f8c071',1)+circ(678,354,258,'url(#moon)')
 for side in ['','translate(1356 0) scale(-1 1)']:
  o=shape('M0 0H319Q268 246 141 357L318 720H0Z','#350d22')
  for j in range(6):
   o+=shape(f'M{39+j*52} 0Q{22+j*48} 189 121 357Q{61+j*39} 209 {62+j*52} 0Z','url(#silk)')+shape(f'M122 357 Q{37+j*39} 520 {31+j*49} 720H{61+j*49}Z','#a1362c')
  o+=shape('M15 0H564Q369 235 173 269L126 371L0 333Z','url(#silk)')
  for r in range(6):
   o+=shape(f'M{531-r*55} 0Q302 {200-r*12} 84 {263-r*26}Q346 {239-r*17} {564-r*56} 0','#631524')
  o+=shape('M555 7Q394 215 174 269L121 371L12 347','none','#f5c578',5)+line(15,351,121,378,'#faac58',4)
  for j in range(10):
   x=195+37*j;y=265-j*16-j*j*1.3
   o+=line(x,y,x,y+20,'#f8cb72',2)+circ(x,y+21,4,'#f6c477')
  a+=group(o,side)
 ink='#241926'
 for x,y,xx in [(471,327,538),(807,282,776),(670,194,658),(605,501,582),(823,459,896)]:a+=line(xx,0,x,y,ink,2)
 def joint(x,y):return circ(x,y,13,ink)+circ(x,y,5,'#f2bd61')
 def stick(x,y,u,v,w):return line(x,y,u,v,ink,w)+joint(x,y)+joint(u,v)
 a+=stick(634,304,546,380,26)+stick(546,380,471,326,21)+stick(682,308,763,352,25)+stick(763,352,806,280,22)
 a+=stick(679,439,615,505,30)+stick(615,505,657,579,24)+stick(715,429,822,458,28)+stick(822,458,782,540,23)
 a+=shape('M619 305L692 284L756 434L644 459Z',ink)+shape('M612 297L689 282L714 302L687 331L662 310L642 338L619 322Z','#ae3a28')
 a+=circ(649,236,48,ink)+shape('M651 240L731 218L684 255Z',ink)+shape('M572 230Q620 103 708 191L709 198Z',ink)
 a+=circ(574,226,11,ink)+circ(670,224,6,'#ffe79d')+line(609,249,597,213,'#b84028',7)
 a+=shape('M646 596L639 569L662 564L706 581L710 590Z M768 551L776 531L793 535L823 567L819 571Z M462 330L435 289L458 301L469 287L481 324 M794 286L800 244L819 249L825 239L818 279Z',ink)
 for x,y in [(668,343),(681,382),(694,420)]:a+=star(x,y,13,'#edb75c','#e48341')
 for x,y,r in [(318,381,60),(988,256,47),(1027,441,67),(384,520,30),(443,170,28),(887,595,26)]:a+=star(x,y,r,'#ffd283','#dd7741')
 frame('puppet',d,a)
def road():
 d=grad('page',['#ba8863','#ecd5a4','#f3deab','#d6ae78'])
 a=box(0,0,1356,720,'url(#page)')
 for j in range(50):a+=line(18,18+j*14,1338,18+j*14,'#885339',1,.29)
 for x in [125,130,1192,1198]:a+=line(x,18,x,702,'#9b5032',1.5,.57)
 a+=circ(730,283,161,'#a13e28')
 for i in range(40):
  x=R(18,1200);y=R(70,327)
  a+=line(x,y,x+R(19,258),y,'#fae3b2',R(1,3),.55)
 for j in range(4):
  x=583+j*64;y=[236,251,197,245][j]
  a+=box(x,y,39,145,'#3b3132')+shape(f'M{x-4} {y}l23 -41l24 41Z','#2e2830')+line(x+19,y-40,x+19,y-59,'#302930',2)+line(x+13,y-52,x+25,y-52,'#302930',2)
  for n in range(3):a+=box(x+7+n*10,y+12,4,10,'#edc28a')
 for j,c in enumerate(['#a17154','#82503c','#4f3733','#28262b']):
  y=335+j*78
  a+=shape(f'M0 {y} Q215 {y-109+j*41} 563 {y+10} T1356 {y-39} V720H0Z',c)
  for i in range(150):
   x=R(20,1334);yy=y+R(22,107)
   a+=line(x,yy,x+R(7,29),yy-2,'#daa974',1.1,.42)
 a+=shape('M709 334 C1015 360 275 405 674 455 S1122 548 991 611 Q883 662 707 720H119 Q420 639 789 588 C1078 511 364 511 454 420 S914 370 709 334Z','#ecd29b')
 for x in (185,310,1139,1221,1065,263):
  h=R(.46,1.26);tree=''
  def branch(x,y,ang,l,lev):
   nonlocal tree
   u=x+cos(ang)*l;v=y+sin(ang)*l
   tree+=line(x,y,u,v,'#252328',max(.65,lev**2*.34))
   if lev>0:
    for side in (-1,1):branch(u,v,ang+side*R(.12,.62),l*R(.52,.92),lev-1)
  branch(0,0,-1.56,104,6)
  a+=group(tree,f'translate({x} {466+h*91}) scale({h:.3f})')
 for x,y,z in [(430,121,16),(477,104,12),(497,146,23),(896,195,17),(914,127,13)]:
  a+=shape(f'M{x-z} {y-z*.41}q{z*.65} -2 {z} 5q{z*.63} -10 {z*1.12} -9q{-z*.75} 6 {-z*1.07} 17Z','#2b2626')
 for x,y,r in [(695,566,1.12),(750,555,.94)]:
  a+=group(shape('M-13 0 L-8 -48L-31 -25L-21 -81L-7 -94L7 -95L20 -76L29 -28L8 -41L14 0L6 0 L0 -35L-6 0Z','#201f26')+circ(-2,-105,13,'#212026')+box(-16,-130,26,23,'#212026')+box(-24,-110,44,4,'#212026')+line(18,-60,33,1,'#212026',3)+shape('M-15 0H19L-164 44L-287 36Z','#82543e','none',1,.7),f'translate({x} {y}) scale({r})')
 frame('road',d,a,'#e1ba7c')
def house():
 d=grad('night',['#724229','#2d1f24','#15131e'],True)
 a=box(0,0,1356,720,'url(#night)')+stars(144,'#ba8144')
 for j in range(132):
  w=j*2*pi/132
  a+=line(678+116*cos(w),360+116*sin(w),678+(310 if j%3==0 else 242)*cos(w),360+(310 if j%3==0 else 242)*sin(w),'#be863b',1.4,.77)
 for r in [95,112,213,225]:a+=circ(678,360,r,'none','#edc386',2)
 a+=star(678,360,144,'#fff2bf','#e19249')
 frame('house',d,a)
if __name__=='__main__':arc();opening();puppet();road();house()
