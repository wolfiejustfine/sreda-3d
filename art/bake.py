"""Render original vector artwork as compressed matte projections. No source photography."""
from pathlib import Path
from base64 import b64encode,b64decode
from playwright.sync_api import sync_playwright
import sys
root=Path(__file__).parent
with sync_playwright() as pw:
 with pw.chromium.launch(**({'executable_path':sys.argv[1]} if len(sys.argv)>1 else {})) as b:

  for src in root.glob('*.svg'):
   p=b.new_page()
   result=p.evaluate("""async data=>{
    const im=new Image(); im.src='data:image/svg+xml;base64,'+data;await im.decode();
    const c=document.createElement('canvas'),w=c.width=1808,h=c.height=960,ctx=c.getContext('2d');
    ctx.drawImage(im,0,0,w,h);
    // Signed fine ink grain and coarse fibres, fixed seed across editions.
    let z=128204;const rnd=()=>((z=Math.imul(z,1664525)+1013904223>>>0)/4294967296)-.5;
    const texture=ctx.getImageData(0,0,w,h),a=texture.data;
    let seed=0;
    for(let y=0;y<h;y++){
     let row=rnd()*.023;
     for(let x=0;x<w;x++){
       let i=(y*w+x)*4;
       seed=.88*seed+rnd()*.12;
       let v=.99-.19*((x/w-.5)**2+(y/h-.5)**2)+row+.11*seed;
       let fleck=7*rnd()+4*rnd()+3*rnd();
       for(let ch=0;ch<3;ch++)a[i+ch]=v*a[i+ch]+fleck;
     }
    }
    ctx.putImageData(texture,0,0);
    return c.toDataURL('image/webp',.81).split(',')[1];
   }""",b64encode(src.read_bytes()).decode())
   p.close()
   raw=b64decode(result)
   assert raw[8:12]==b'WEBP'
   (root.parent/'docs/assets'/('plate-'+src.stem+'.webp')).write_bytes(raw)
   print(src.name,len(raw),flush=True)
