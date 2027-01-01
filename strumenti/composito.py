# Composito romano, any size and any number of bays, from the full-resolution photo.
from PIL import Image, ImageFilter, ImageDraw
import numpy as np
S=0.8
src=Image.open('/mnt/user-data/uploads/2d270006-Composito_iphone.jpeg').convert('RGB')
A=np.asarray(src).astype(np.float32); HH,WW=A.shape[:2]
X0,X1=90,1349
T,CAP0,CAP1,FOOT,B1=122,332,548,2065,2365
DEN=(166,196); PER=27; CARVE=(216,308)
# ---- matte: white background out, plus the capitals' inner outline traced by hand
mn=A.min(axis=2); AL=np.clip((236-mn)/44,0,1)
inner=[(312,332),(315,348),(322,380),(326,415),(326,450),(318,465),(311,480),(300,495),(290,505),(285,520),(280,548)]
m=Image.new('L',(WW,HH),255); d=ImageDraw.Draw(m)
d.polygon([(x,y) for x,y in inner]+[(400,548),(400,332)],fill=0)                       # left capital
d.polygon([(WW-1-x+ (X0+X1-(WW-1)),y) for x,y in inner]+[(1039,548),(1039,332)],fill=0)   # right, mirrored about the bookcase axis
AL=AL*np.asarray(m.filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32)/255
AL=np.asarray(Image.fromarray((AL*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))).astype(np.float32)/255
solid=np.asarray(src.filter(ImageFilter.MinFilter(5))).astype(np.float32)
COL=np.where(AL[...,None]<0.98,np.minimum(A,solid*0.5+A*0.5),A)
# the inside without the old capitals' inner parts (they are redrawn smaller on top)
IN=A.copy()
IN[CAP0:450,277:331]=IN[CAP0:450,331:332]
IN[CAP0:450,1108:1162]=IN[CAP0:450,1107:1108]
IN[450:CAP1,277:331]=IN[CAP1+2:CAP1+3,277:331]
IN[450:CAP1,1108:1162]=IN[CAP1+2:CAP1+3,1108:1162]
# soften the two joins
for y in (450,):
    for xa,xb in ((277,331),(1108,1162)):
        n=16; w=np.linspace(0,1,n)[:,None,None]
        IN[y-n//2:y+n//2,xa:xb]=IN[y-n//2-1:y-n//2,xa:xb]*(1-w)+IN[y+n//2:y+n//2+1,xa:xb]*w
def rs(a,w,h):
    return np.asarray(Image.fromarray(a.clip(0,255).astype(np.uint8)).resize((max(1,int(round(w))),max(1,int(round(h)))),Image.LANCZOS)).astype(np.float32)
def piece(xa,xb,ya,yb,w,h,mirror=False):
    pre=np.concatenate([COL[ya:yb,xa:xb]*AL[ya:yb,xa:xb,None],AL[ya:yb,xa:xb,None]*255],axis=2)
    if mirror: pre=pre[:,::-1]
    p=np.asarray(Image.fromarray(pre.clip(0,255).astype(np.uint8),'RGBA').resize((max(1,int(round(w))),max(1,int(round(h)))),Image.LANCZOS)).astype(np.float32)
    al=p[...,3:4]/255; al=np.where(al<0.15,0,al)
    return np.clip(p[...,:3]/np.maximum(al,0.15),0,255), al
cur=Image.open('/tmp/comp-iphone.png').convert('RGB')
def wall(w,h):
    k=1259/cur.width; st=cur.crop((0,400,34,1300)).resize((int(34*k),int(900*k)),Image.LANCZOS)
    t=np.asarray(st).astype(np.float32); t=np.concatenate([t,t[:,::-1]],axis=1); t=np.concatenate([t,t[::-1]],axis=0)
    return np.tile(t,(int(np.ceil(h/t.shape[0])),int(np.ceil(w/t.shape[1])),1))[:h,:w]
_g=A[1040:1500,330:1110].mean(axis=2); _g=np.rot90(_g)
_g=_g-np.asarray(Image.fromarray(_g.clip(0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(25))).astype(np.float32)
_g=np.concatenate([_g,_g[:,::-1]],1); _g=np.concatenate([_g,_g[::-1]],0); GRAIN=np.tile(_g,(4,8))
def grain(h,w,off=0): return GRAIN[off:off+h,:w][...,None]*0.3
# ---- a frieze unit (from the end of one block to the start of the next) at any width
FU=(280,1159)
def frieze(w):
    u=COL[T:CAP0,FU[0]:FU[1]]; uw=u.shape[1]
    plain=np.concatenate([COL[T:CAP0,280:299],COL[T:CAP0,1140:1159]],1)
    field=np.median(plain,axis=1,keepdims=True)          # row colour of the flat frieze
    if w>uw*1.15:
        return frieze_units(w,int(np.ceil(w/uw)))
    if w>=uw:
        add=w-uw; aL=add//2; aR=add-aL
        def band(n,off):
            b=np.repeat(field,n,1)+grain(u.shape[0],n,off); return b
        out=np.concatenate([u[:,:12],band(aL,3),u[:,12:870],band(aR,41),u[:,870:]],1)
        # fade the inserted bands into their neighbours
        for x0,n in ((12,aL),(12+aL+858,aR)):
            f=min(60,n//2)
            if f<2: continue
            wl=np.linspace(1,0,f)[None,:,None]
            out[:,x0:x0+f]=out[:,x0-1:x0]*wl+out[:,x0:x0+f]*(1-wl)
            out[:,x0+n-f:x0+n]=out[:,x0+n:x0+n+1]*wl[:,::-1]+out[:,x0+n-f:x0+n]*(1-wl[:,::-1])
        return out
    return frieze_units(w,1)
def frieze_units(w,k):
    """k copies of the carved frieze side by side, scaled together (never enlarged) to fill w."""
    u=COL[T:CAP0,FU[0]:FU[1]]; uw=u.shape[1]
    # the whole frieze: k units side by side, the joins crossfaded, then fitted to w
    ov=16
    def chain(rows):
        seq=rows[:,:-20].copy()
        for i in range(k-1):
            nxt=rows[:,20:-20] if i<k-2 else rows[:,20:]
            wl=np.linspace(1,0,ov)[None,:,None]
            seq=np.concatenate([seq[:,:-ov],seq[:,-ov:]*wl+nxt[:,:ov]*(1-wl),nxt[:,ov:]],1)
        return seq
    mid=uw//2
    if w>uw:
        add=w-uw; med=np.median(u[:,mid-80:mid+80],axis=1,keepdims=True)
        out=np.concatenate([u[:,:mid],np.repeat(med,add,1)+grain(u.shape[0],add,23),u[:,mid:]],1)
        f_=min(60,add//2); wl=np.linspace(1,0,f_)[None,:,None]
        out[:,mid:mid+f_]=out[:,mid-1:mid]*wl+out[:,mid:mid+f_]*(1-wl)
        out[:,mid+add-f_:mid+add]=out[:,mid+add:mid+add+1]*wl[:,::-1]+out[:,mid+add-f_:mid+add]*(1-wl[:,::-1])
    else:
        out=rs(u,w,u.shape[0])
    c0,c1=CARVE[0]-T,CARVE[1]-T; bh=c1-c0
    f=w/(k*uw); ch=int(round(bh*f))
    band=rs(chain(u[c0:c1]),w,ch)
    if f<0.97:   # scaled down: give back the crispness of the carving
        band=np.asarray(Image.fromarray(band.clip(0,255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=1.2,percent=70,threshold=2))).astype(np.float32)             # the carving: scaled as a whole
    y=(bh-ch)//2
    full=np.concatenate([np.repeat(band[:1],y,0),band,np.repeat(band[-1:],bh-ch-y,0)],0)
    # the rows added above and below fade into the frieze's own plain rows
    yb=bh-ch-y
    if y>0:
        wv=np.linspace(0,1,y)[:,None,None]
        full[:y]=out[c0:c0+y]*(1-wv)+full[:y]*wv
    if yb>0:
        wv=np.linspace(1,0,yb)[:,None,None]
        full[bh-yb:]=full[bh-yb:]*wv+out[c1-yb:c1]*(1-wv)
    out[c0:c1]=full
    return out
def cornice(W,bays,fw=None):
    endL=rs(COL[T:CAP0,X0:280],(280-X0)*S,CAP0-T); aL=rs(AL[T:CAP0,X0:280,None].repeat(3,2),(280-X0)*S,CAP0-T)[...,:1]/1
    endR=rs(COL[T:CAP0,1159:X1],(X1-1159)*S,CAP0-T); aR=rs(AL[T:CAP0,1159:X1,None].repeat(3,2),(X1-1159)*S,CAP0-T)[...,:1]
    blk=rs(COL[T:CAP0,140:280],140*S,CAP0-T)
    fixed=endL.shape[1]+endR.shape[1]+blk.shape[1]*(bays-1)
    if fw is None:
        # equal bays between the columns: the end friezes make room for the outer columns' shafts
        sw=(277-X0)*S; mw=2*(212-X0)*S; B=(W-2*sw-(bays-1)*mw)/bays
        if bays==1: fw=[W-fixed]
        else:
            end=sw+B+mw/2-endL.shape[1]-blk.shape[1]/2; midf=B+mw-blk.shape[1]
            fw=[end]+[midf]*(bays-2)+[end]
            fw=[int(round(v)) for v in fw]; fw[-1]+=W-fixed-sum(fw)
    parts=[endL]; alp=[np.clip(aL,0,1)]
    for i in range(bays):
        f=frieze(fw[i]); parts.append(f); alp.append(np.ones(f.shape[:2]+(1,),np.float32))
        if i<bays-1: parts.append(blk); alp.append(np.ones(blk.shape[:2]+(1,),np.float32))
    parts.append(endR); alp.append(np.clip(aR,0,1))
    c=np.concatenate(parts,1)[:,:W]; a=np.concatenate(alp,1)[:,:W]
    d0,d1=DEN[0]-T,DEN[1]-T; per=COL[DEN[0]:DEN[1],700:700+PER]
    x_in=40; n=(W-2*x_in)//PER; span=n*PER; xs=(W-span)//2
    c[d0:d1,xs:xs+span]=np.tile(per,(1,n,1))
    # the top edge of the slab: the photo's white background shows through there; make it clear
    top=c[:14]; ta=np.clip((236-top.min(axis=2,keepdims=True))/44,0,1); a[:14]=np.minimum(a[:14],ta)
    c[:14]=np.where(ta>0.02,np.minimum(top,np.median(c[14:22],axis=0,keepdims=True)*1.05),top)
    return c,a, endL.shape[1], blk.shape[1], fw
def base(w):
    b=IN[FOOT:B1,290:1149]; bw=b.shape[1]
    if w>bw:
        med=np.median(b[:,380:760],axis=1,keepdims=True)
        add=w-bw; ins=np.repeat(med,add,1)+grain(b.shape[0],add,17)
        mid=bw//2; b=np.concatenate([b[:,:mid],ins,b[:,mid:]],1)
        f=min(60,add//2); wl=np.linspace(1,0,f)[None,:,None]
        b[:,mid:mid+f]=b[:,mid-1:mid]*wl+b[:,mid:mid+f]*(1-wl)
        b[:,mid+add-f:mid+add]=b[:,mid+add:mid+add+1]*wl[:,::-1]+b[:,mid+add-f:mid+add]*(1-wl[:,::-1])
    return rs(b,w,(B1-FOOT)*S)
IX=(277,1162)
def interior(w,h,D=45,unit=None):
    r=lambda a,b: IN[a:b,IX[0]:IX[1]]
    head=r(CAP0,560); top=r(560,954); wall_=r(1010,1528); shelf=r(1528,1600); last=r(1600,FOOT)
    SH=shelf.shape[0]; unit=unit or 442+SH; iw=IX[1]-IX[0]
    N=max(2,round((h-head.shape[0]+115+D)/unit)); wh=(h-head.shape[0]+115+D-SH*(N-1))//N
    parts=[head,rs(top,iw,wh-115),shelf]
    for i in range(N-2): parts+=[rs(wall_,iw,wh),shelf]
    used=sum(p.shape[0] for p in parts); parts.append(rs(last,iw,h-used))
    return rs(np.concatenate(parts,0),w,h)
capH=int(round((CAP1-CAP0)*S)); fH=int(round((B1-FOOT)*S))
def column(kind,h):
    if kind=='L':
        return (piece(X0,277,CAP1,FOOT,(277-X0)*S,h-capH-fH), piece(X0,292,FOOT,B1,(292-X0)*S,fH), piece(X0,330,CAP0,CAP1,240*S,capH))
    if kind=='R':
        return (piece(1162,X1,CAP1,FOOT,(X1-1162)*S,h-capH-fH), piece(1147,X1,FOOT,B1,(X1-1147)*S,fH), piece(1109,X1,CAP0,CAP1,240*S,capH))
    def dbl(ax,ya,yb,hh):
        w=(ax-X0)*S; L=piece(X0,ax,ya,yb,w,hh); R=piece(X0,ax,ya,yb,w,hh,True)
        return np.concatenate([L[0],R[0]],1),np.concatenate([L[1],R[1]],1)
    return (dbl(212,CAP1,FOOT,h-capH-fH), dbl(197,FOOT,B1,fH), dbl(201,CAP0,CAP1,capH))
def over(dst,x,y,col,al):
    h,w=col.shape[:2]; x=int(round(x)); y=int(round(y))
    x0,x1=max(0,x),min(dst.shape[1],x+w)
    reg=dst[y:y+h,x0:x1]; c=col[:,x0-x:x1-x]; a=al[:,x0-x:x1-x]
    dst[y:y+h,x0:x1]=c*a+reg*(1-a)
def bookcase(W,H,bays=1,unit=None):
    out=wall(W,H); Hc=CAP0-T; ih=H-Hc-fH
    c,a,ew,bw,fw=cornice(W,bays)
    # bay centres follow the friezes; the middle columns stand under the blocks
    edges=[0]; x=ew
    for i in range(bays):
        x+=fw[i]
        if i<bays-1: edges.append(x+bw/2); x+=bw
    edges.append(W)
    sw=(277-X0)*S
    for i in range(bays):
        a0=int(edges[i]+(sw if i==0 else 0)); a1=int(edges[i+1]-(sw if i==bays-1 else 0))
        out[Hc:Hc+ih,a0:a1]=interior(a1-a0,ih,unit=unit)
        out[Hc+ih:H,a0:a1]=base(a1-a0)
    over(out,0,0,c,a)
    colh=H-Hc
    for kind,cx in [('L',None),('R',None)]+[('M',edges[i]) for i in range(1,bays)]:
        s_,f,cap=column(kind,colh)
        if kind=='L': xs=xf=xc=0
        elif kind=='R': xs=W-s_[0].shape[1]; xf=W-f[0].shape[1]; xc=W-cap[0].shape[1]
        else: xs=cx-s_[0].shape[1]/2; xf=cx-f[0].shape[1]/2; xc=cx-cap[0].shape[1]/2
        over(out,xs,Hc+capH,s_[0],s_[1]); over(out,xf,H-fH,f[0],f[1]); over(out,xc,Hc,cap[0],cap[1])
    return Image.fromarray(out.clip(0,255).astype(np.uint8))
