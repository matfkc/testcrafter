"""TestCrafter gravür arı logosunu üretir.
Kullanım: pip install numpy opencv-python-headless && python3 tools/logo.py  ->  img/logo.png, logo.webp, icon-*.png"""
import numpy as np, cv2
K=2.4; N=int(1000*K)           # 1000 birimlik tuval
INK=(22,20,20); PAP=(222,238,245)   # BGR
def make(coarse=1.0, seed=3, tile=(38,190,255), mini=False):
    """mini: aynı arı, küçük boylar için — seyrek tarama, daha az ama güçlü bant, kalın kontur"""
    R=np.random.default_rng(seed)
    img=np.zeros((N,N,4),np.uint8)
    def poly(p,c): cv2.fillPoly(img,[np.round(np.asarray(p)*K*16).astype(np.int32)],(*c,255),cv2.LINE_AA,4)
    def stroke(p,w,c,taper='both'):
        p=np.asarray(p,float); d=np.gradient(p,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]+1e-9
        n=np.c_[-d[:,1],d[:,0]]; t=np.linspace(0,1,len(p))
        f={'both':np.sin(np.pi*np.clip(t*.94+.03,0,1))**.7,'tip':(1-t)**.7+.05,'none':np.ones_like(t)}[taper]
        o=n*(w*f/2)[:,None]; poly(np.r_[p+o,(p-o)[::-1]],c)
    def bez(*P,n=40):
        P=np.asarray(P,float); t=np.linspace(0,1,n)[:,None]
        while len(P)>1 and P.ndim==2: P=[(1-t)*a+t*b for a,b in zip(P[:-1],P[1:])]; P=np.stack(P); break
        while len(P)>1: P=np.stack([(1-t)*a+t*b for a,b in zip(P[:-1],P[1:])])
        return P[0]
    def path(*segs): return np.concatenate([bez(*s) for s in segs])
    def hair(x,y,a,L,w,c,curl=0.):
        t=np.linspace(0,1,6); ang=a+curl*t
        px=x+np.r_[0,np.cumsum(np.cos(ang[1:])*L/5)]; py=y+np.r_[0,np.cumsum(np.sin(ang[1:])*L/5)]
        stroke(np.c_[px,py],w,c,'tip')
    def wig(p,s): return p+np.cumsum(R.normal(0,s,p.shape),0)
    cs=coarse; dens=1/cs**1.7

    # ---------- kanatlar
    def wing(top,bot,veins,shade):
        """top/bot: kökten uca kenar eğrileri; veins (u0,v0,u1,v1,...)"""
        def at(u,v):
            i=np.clip(np.asarray(u)*(len(top)-1),0,len(top)-1); j=np.arange(len(top))
            a=np.c_[np.interp(i,j,top[:,0]),np.interp(i,j,top[:,1])]; b=np.c_[np.interp(i,j,bot[:,0]),np.interp(i,j,bot[:,1])]
            v=np.asarray(v)[:,None]; return a*(1-v)+b*v
        out_=np.r_[top,bot[::-1]]; poly(out_,PAP)
        m=int(2600*dens*shade*(.45 if mini else 1))   # ince tarama
        for _ in range(m):
            u=R.random()**1.15*.93+.03; v=R.random()
            dark=.10+.75*(1-u)**1.6+.28*v
            if R.random()>dark: continue
            l=R.uniform(.03,.07); s=np.linspace(0,1,5)
            stroke(at(u+l*s,np.clip(v+.05*s*(v-.4),.02,.98)),1.25*cs,INK)
        for V in veins:
            V=np.array(V,float).reshape(-1,2); q=np.linspace(0,len(V)-1,40); k=np.arange(len(V))
            stroke(at(np.interp(q,k,V[:,0]),np.interp(q,k,V[:,1])),5.6*cs,INK,'none')
        stroke(out_,(7 if mini else 6.5)*cs,INK,'none'); stroke(top,11*cs,INK,'tip')
    root=(500,372)
    # arka kanat çifti (uzak)
    t=bez(root,(455,230),(470,50),(590,30),(655,72)); b=bez(root,(560,330),(690,230),(715,110),(655,72))
    wing(t,b,[(0,.5,.4,.45,.95,.4),(.3,.45,.6,.8,.85,.9),(.45,.45,.55,.05),(.65,.43,.7,.05)],1.0)

    # ---------- uzak bacaklar
    def leg(pts,ws,dark=.6):
        for (a,b),(w0,w1) in zip(zip(pts[:-1],pts[1:]),ws):
            a=np.array(a,float);b=np.array(b,float);d=b-a;L=np.hypot(*d);u=d/L;n=np.array([-u[1],u[0]])
            tt=np.linspace(0,1,24); prof=(w0*(1-tt)+w1*tt)*(1+.22*np.sin(np.pi*tt))/2
            c=a+d*tt[:,None]; sh=np.r_[c+n*prof[:,None],(c-n*prof[:,None])[::-1]]
            poly(sh,INK)
            for e,ww in((a,w0),(b,w1)): cv2.circle(img,tuple(np.round(e*K*16).astype(int)),int(ww*.5*K*16),(*INK,255),-1,cv2.LINE_AA,4)
            for _ in range(int(L*1.1*dens)):
                s=R.random(); k=R.uniform(-.75,.35); r=np.interp(s,tt,prof)
                p=a+d*s*.9+n*r*k
                hair(*p,np.arctan2(*u[::-1])+R.normal(0,.2),R.uniform(9,18),2.4*cs,PAP)
            for _ in range(int(L*.8*dens)):
                s=R.random(); sg=R.choice([-1,1]); r=np.interp(s,tt,prof); p=a+d*s+n*r*sg*.9
                hair(*p,np.arctan2(*u[::-1])+sg*R.uniform(.35,.8),R.uniform(12,24),2.4*cs,INK)
    leg([(395,600),(330,690),(345,790),(290,850)],[(36,28),(26,20),(17,11)])
    leg([(520,610),(560,720),(520,830),(540,930)],[(38,30),(30,24),(18,12)])

    # ---------- karın
    ax=bez((535,500),(690,520),(850,640),(872,868),n=300)
    dx=np.gradient(ax,axis=0); dx/=np.linalg.norm(dx,axis=1)[:,None]; nx=np.c_[-dx[:,1],dx[:,0]]   # +n aşağı/sol
    ss=np.linspace(0,1,300); wd=150*np.interp(ss,[0,.08,.3,.55,.8,.93,1],[.62,.83,1.0,.97,.66,.33,.03])
    wd=cv2.GaussianBlur(wd[None].astype(np.float32),(0,0),6)[0]; wd[-1]=2
    def ab(s,t):
        s=np.clip(s,0,1); f=lambda A:np.interp(s,ss,A)
        w=f(wd); return np.stack([f(ax[:,0])+f(nx[:,0])*w*t,f(ax[:,1])+f(nx[:,1])*w*t],-1), np.arctan2(f(dx[:,1]),f(dx[:,0]))
    poly(np.r_[ab(ss,-1)[0],ab(ss,1)[0][::-1]],INK)
    seg=np.array([0,.25,.5,.74,1.01] if mini else [0,.17,.34,.51,.67,.82,1.01])
    bulge=lambda t:.045*(1-t*t)
    # açık bantlar: krem taban + enine/boyuna tarama
    for i in range(len(seg)-1):
        a,bb=seg[i],seg[i+1]; f0,f1=(.05,.43) if i<len(seg)-2 else (.05,.3)
        tt=np.linspace(-.985,.985,50)
        e0=ab(a+(bb-a)*f0+bulge(tt),tt)[0]; e1=ab(a+(bb-a)*f1+bulge(tt),tt)[0]
        poly(np.r_[e0,e1[::-1]],PAP)
        for _ in range(int((900 if mini else 2300)*dens)):     # bant içi gölge
            t=R.uniform(-1,1); dark=np.clip(.10+.95*max(0,t)**1.3+.55*max(0,-t-.72)*3,0,1)
            if R.random()>dark: continue
            s=a+(bb-a)*R.uniform(f0-.02,f1)+bulge(t); p,an=ab(s,t)
            hair(*p,an+R.normal(0,.13)+.25*t,R.uniform(12,26),1.8*cs,INK)
        for _ in range(int(430*dens)):      # bant kenarında tüy saçakları
            t=R.uniform(-1,1); s=a+(bb-a)*(f1-.05)+bulge(t); p,an=ab(s,t)
            hair(*p,an+R.normal(0,.16),R.uniform(10,24),2.3*cs,PAP if t<.62 or R.random()<.3 else INK)
        for _ in range(int((0 if mini else 420)*dens)):      # koyu bantta parlama
            t=R.normal(-.38,.17); s=a+(bb-a)*R.uniform(f1+.1,.93)+bulge(t); p,an=ab(s,t)
            c=ab(s+np.linspace(-1,1,5)*0+bulge(t+np.linspace(-.05,.05,5))-bulge(t),t+np.linspace(-.05,.05,5)*R.uniform(.7,2))[0]
            stroke(c,1.9*cs,PAP)
    for sg in(-1,1):                         # siluet tüyleri
        for _ in range(int(420*dens)):
            s=R.uniform(.02,.95); p,an=ab(s,sg*.98); hair(*p,an+sg*R.uniform(.15,.6),R.uniform(12,26),2.3*cs,INK)
    hair(*ab(.985,0)[0],1.65,42,9,INK)       # iğne

    # ---------- yakın kanatlar
    t=bez(root,(600,310),(740,270),(895,285),(900,385)); b=bez(root,(560,430),(730,520),(890,490),(900,385))
    wing(t,b,[(0,.5,.5,.45,.95,.45),(.2,.48,.5,.8,.8,.92),(.5,.45,.62,.86)],1.0)
    t=bez(root,(545,240),(690,70),(890,30),(945,120)); b=bez(root,(640,390),(840,330),(985,240),(945,120))
    wing(t,b,[(0,.45,.35,.32,.7,.22,.97,.3),(0,.6,.35,.62,.62,.6,.95,.62),(.34,.32,.42,.62),(.52,.27,.56,.6),(.68,.23,.73,.6),
              (.3,.62,.45,.82,.6,.97),(.62,.6,.74,.8,.8,.95),(.7,.05,.74,.22)],1.15)

    # ---------- tüylü toraks
    def fur(cx,cy,rx,ry,rot,n,flow,L,light=(-.45,-.75),bias=(.22 if mini else 0.),over=1.0,w=3.0,ring=None):
        c,s=np.cos(rot),np.sin(rot); P=[]
        for _ in range(int(n*dens)):
            r=np.sqrt(R.random())*over; a=R.uniform(0,2*np.pi); P.append((r*np.cos(a),r*np.sin(a)))
        P=np.array(P); P=P[np.argsort(-np.hypot(P[:,0],P[:,1])+R.normal(0,.12,len(P)))]
        q=np.linspace(0,2*np.pi,80); e=np.c_[np.cos(q)*rx,np.sin(q)*ry]*.97
        poly(np.c_[cx+e[:,0]*c-e[:,1]*s,cy+e[:,0]*s+e[:,1]*c],INK)
        for u,v in P:
            X=cx+u*rx*c-v*ry*s; Y=cy+u*rx*s+v*ry*c
            nxx,ny=(X-cx)/rx,(Y-cy)/ry; z=np.sqrt(max(0,1-min(1,nxx**2+ny**2)))
            lit=nxx*light[0]+ny*light[1]+z*.55+bias
            if ring: lit+=ring(X,Y)
            tone=1/(1+np.exp(-(lit-.18)*4.2))
            col=PAP if R.random()<tone*.93 else INK
            k=1+.5*(np.hypot(u,v)); hair(X,Y,flow(X,Y)+R.normal(0,.2),R.uniform(.6,1.2)*L*k,w*cs*R.uniform(.7,1.2),col,R.normal(0,.35))
    fx=lambda X,Y:np.arctan2(Y-470,X-300)          # yüzden geriye doğru akış
    fur(440,480,158,150,.1,8200,fx,25,w=2.4,ring=lambda X,Y:-.75*np.exp(-(((X-470)-.25*(Y-430))/38)**2)*(Y<520))
    # kanat kökü
    for _ in range(int(160*dens)): hair(505+R.normal(0,18),378+R.normal(0,13),-.5+R.normal(0,.5),24,3*cs,PAP if R.random()<.55 else INK)

    # ---------- yakın bacaklar
    leg([(350,585),(262,668),(238,775),(170,812)],[(46,34),(32,23),(19,11)])
    leg([(440,612),(425,735),(368,842),(388,940)],[(50,38),(38,26),(21,12)])
    leg([(545,600),(655,715),(640,850),(700,945)],[(56,44),(44,54),(27,13)])
    fur(648,800,33,62,.12,620,lambda X,Y:np.pi/2+(X-648)/60,17,bias=.25)   # polen sepeti

    # ---------- baş
    def antenna(p,w):
        stroke(p,w+5,INK,'none'); 
        for k in range(2,len(p)-1,2): stroke(np.array([p[k]+[-w*.28,-w*.28],p[k]+[w*.12,w*.1]]),3.2*cs,PAP,'none')
    antenna(path(((262,430),(268,370),(238,318)),((238,318),(190,262),(118,268))),12)
    fur(262,535,92,122,.22,4200,lambda X,Y:np.arctan2(Y-560,X-150)+.15,18,w=2.3)
    antenna(path(((212,452),(190,400),(150,372)),((150,372),(90,352),(52,398))),14)
    # göz
    ec,er,eo=(282,520),(47,84),.25
    def eye(r,a): 
        u,v=r*np.cos(a)*er[0],r*np.sin(a)*er[1]; return np.stack([ec[0]+u*np.cos(eo)-v*np.sin(eo),ec[1]+u*np.sin(eo)+v*np.cos(eo)],-1)
    q=np.linspace(0,2*np.pi,70); poly(eye(1.13,q),PAP); poly(eye(1.0,q),INK)
    for i in range(-9,10):
        for j in range(-15,16):
            u=i/8.5+(j%2)*.058; v=j/15; r=np.hypot(u,v)
            if r>.9: continue
            l=np.exp(-((u+.38)**2/.10+(v+.42)**2/.12))+.35*np.exp(-((u-.55)**2/.04+(v-.3)**2/.2))
            rad=(.6+4.3*l)
            if l>.10: p=eye(r,np.arctan2(v,u)); cv2.circle(img,tuple(np.round(p*K*16).astype(int)),int(rad*K*16*.62*cs**.5),(*PAP,255),-1,cv2.LINE_AA,4)
    # çene ve hortum
    poly(bez((205,628),(172,668),(196,694),(236,652)),INK); stroke(bez((205,650),(188,668),(200,682)),4*cs,PAP)
    stroke(bez((222,650),(226,712),(190,752)),15,INK,'tip'); stroke(bez((222,660),(224,706),(196,740)),4*cs,PAP,'tip')

    # ---------- karo
    big=img.astype(np.float32)/255; A=big[...,3:]
    M=np.zeros((N,N),np.uint8); r=int(.23*N)
    cv2.rectangle(M,(r,0),(N-r,N),255,-1); cv2.rectangle(M,(0,r),(N,N-r),255,-1)
    for x in(r,N-r):
        for y in(r,N-r): cv2.circle(M,(x,y),r,255,-1,cv2.LINE_AA)
    rgb=np.array(tile,np.float32)/255*(1-A)+big[...,:3]*A
    res=np.dstack([rgb*255,M]).astype(np.uint8)
    return res
def shrink(im,n):
    """Alan ortalamasıyla küçült, küçük boylarda hafif keskinleştir"""
    o=cv2.resize(im,(n,n),interpolation=cv2.INTER_AREA)
    if n<200:
        f=o[...,:3].astype(np.float32); f+=.6*(f-cv2.GaussianBlur(f,(0,0),.8)); o[...,:3]=np.clip(f,0,255)
    return o
if __name__ == '__main__':
    big,small=make(),make(2.0,mini=True)
    cv2.imwrite('img/logo.png',shrink(big,1024),[cv2.IMWRITE_PNG_COMPRESSION,9])
    cv2.imwrite('img/logo.webp',shrink(big,384),[cv2.IMWRITE_WEBP_QUALITY,92])
    for n in(32,48,96): cv2.imwrite(f'img/icon-{n}.png',shrink(small,n),[cv2.IMWRITE_PNG_COMPRESSION,9])
