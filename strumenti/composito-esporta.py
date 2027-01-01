# Composito romano: the "whole" formats for the app (frame with a transparent inside, top piece,
# back tile, shelf strip), built from the full-resolution photo by lib2. Prints the measures.
import sys, json; sys.path.insert(0,__import__('os').path.dirname(__file__))
import numpy as np
from PIL import Image
import composito as L
OUT='/home/claude/timber-and-tales-library/src/assets/photo-whole/'
def layout(W,bays):
    c,a,ew,bw,fw=L.cornice(W,bays)
    edges=[0]; x=ew
    for i in range(bays):
        x+=fw[i]
        if i<bays-1: edges.append(x+bw/2); x+=bw
    edges.append(W)
    return c,a,edges
def build(name,W,H,bays):
    Hc=L.CAP0-L.T; fH=L.fH; ih=H-Hc-fH; sw=int(round((277-L.X0)*L.S))
    c,a,edges=layout(W,bays)
    frame=np.zeros((H,W,4),np.float32)
    def over(x,y,col,al):
        h,w=col.shape[:2]; x=int(round(x)); y=int(round(y))
        x0,x1=max(0,x),min(W,x+w); cc=col[:,x0-x:x1-x]; aa=al[:,x0-x:x1-x]
        reg=frame[y:y+h,x0:x1]
        na=aa+reg[...,3:]*(1-aa)
        reg[...,:3]=(cc*aa+reg[...,:3]*reg[...,3:]*(1-aa))/np.maximum(na,1e-4)
        reg[...,3:]=na
    # base under each bay (opaque), cornice, columns
    x0,x1=sw,W-sw
    for i in range(bays):
        a0=int(edges[i]+(sw if i==0 else 0)); a1=int(edges[i+1]-(sw if i==bays-1 else 0))
        b=L.base(a1-a0); over(a0,Hc+ih,b,np.ones(b.shape[:2]+(1,),np.float32))
    over(0,0,c,a)
    mids=[]
    for kind,cx in [('L',None),('R',None)]+[('M',edges[i]) for i in range(1,bays)]:
        s_,f,cap=L.column(kind,H-Hc)
        if kind=='L': xs=xf=xc=0
        elif kind=='R': xs=W-s_[0].shape[1]; xf=W-f[0].shape[1]; xc=W-cap[0].shape[1]
        else:
            xs=cx-s_[0].shape[1]/2; xf=cx-f[0].shape[1]/2; xc=cx-cap[0].shape[1]/2
            mids.append((xs,xs+s_[0].shape[1]))
        over(xs,Hc+L.capH,s_[0],s_[1]); over(xf,H-fH,f[0],f[1]); over(xc,Hc,cap[0],cap[1])
    frame[...,3:]*=255
    Image.fromarray(frame.clip(0,255).astype(np.uint8),'RGBA').save(OUT+f'{name}-cornice.webp',quality=90,method=6)
    # the inside, across the whole width between the outer columns
    iw=x1-x0
    def across(rows):   # rows of the photo's inside -> each bay, at its width, side by side
        strip=np.zeros((rows.shape[0],iw,3),np.float32)
        for i in range(bays):
            a0=int(edges[i]+(sw if i==0 else 0)); a1=int(edges[i+1]-(sw if i==bays-1 else 0))
            strip[:,a0-x0:a1-x0]=L.rs(rows,a1-a0,rows.shape[0])
        return strip
    IX=L.IX
    top=across(L.IN[L.CAP0:830,IX[0]:IX[1]]); th_=top.shape[0]
    ta=np.ones((th_,iw,1),np.float32); n=170; ta[-n:]=np.linspace(1,0,n)[:,None,None]
    Image.fromarray(np.concatenate([top,ta*255],2).clip(0,255).astype(np.uint8),'RGBA').save(OUT+f'{name}-alto.webp',quality=90,method=6)
    back=L.IN[1010:1526,IX[0]:IX[1]]; back=np.concatenate([back,back[::-1]],0)
    bk=across(back); Image.fromarray(bk.clip(0,255).astype(np.uint8)).save(OUT+f'{name}-sfondo.webp',quality=88,method=6)
    sh=L.IN[1544:1604,IX[0]:IX[1]]; s=across(sh); sa=np.ones((s.shape[0],iw,1),np.float32)
    k=20; sa[-k:]=np.linspace(1,0,k)[:,None,None]
    Image.fromarray(np.concatenate([s,sa*255],2).clip(0,255).astype(np.uint8),'RGBA').save(OUT+f'{name}-mensola.webp',quality=90,method=6)
    # bays, from the left of the inside
    bl=[]; 
    for i in range(bays):
        a0=(0 if i==0 else mids[i-1][1]-x0); a1=(iw if i==bays-1 else mids[i][0]-x0)
        bl.append([int(round(a0)),int(round(a1))])
    p=514
    return dict(W=W,H=H,x0=x0,x1=x1,top=Hc,deck=Hc+ih,h=ih,p=p,rows=[p,p,p],bays=bl,th=22,sh=s.shape[0],stand=6,topH=th_,backH=bk.shape[0])
res={}
res['com-alto']=build('com-alto',1259,2190,1)
res['com-medio']=build('com-medio',1822,2367,1)
res['com-doppio']=build('com-doppio',2100,1560,2)
res['com-triplo']=build('com-triplo',2622,1560,3)
res['com-quadruplo']=build('com-quadruplo',3430,1560,4)
print(json.dumps(res))
