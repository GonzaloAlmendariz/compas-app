# Letra de pluma. Dibujada el 30 dic 2026 para Compás y apartada para otra app.
# Cada letra es un esqueleto (una lista de trazos) que se barre con una pluma de punta ancha:
#   W    ancho de la pluma, en unidades de un cuadro de 64
#   ANG  ángulo de la pluma en grados. El trazo sale grueso al cruzar la pluma y fino al seguirla
# Medidas: línea base en y = 52, altura de x cerca de 25.5, mayúscula cerca de 12.6, descendente en 64.7.
# Letras que existen: C, o, m, p, a, á y s. Una letra nueva se añade a G con sus trazos y sus márgenes l y r.
# Uso: python3 pluma.py "Compás"   escribe <palabra>-pluma.svg y a-pluma.svg en la carpeta actual.
import math, json
W, ANG, N = 5.4, 28, 22
a=math.radians(ANG); NX,NY=W/2*math.cos(a),-W/2*math.sin(a)
def cub(p0,p1,p2,p3,n=N):
    return [((1-t)**3*p0[0]+3*(1-t)**2*t*p1[0]+3*(1-t)*t*t*p2[0]+t**3*p3[0], (1-t)**3*p0[1]+3*(1-t)**2*t*p1[1]+3*(1-t)*t*t*p2[1]+t**3*p3[1]) for t in [i/n for i in range(n+1)]]
def une(*partes):
    out=list(partes[0])
    for p in partes[1:]: out+=list(p)[1:] if out[-1]==p[0] or abs(out[-1][0]-p[0][0])+abs(out[-1][1]-p[0][1])<1e-6 else list(p)
    return out
K=0.5523
def elipse(cx,cy,rx,ry,n=N):
    return une(cub((cx,cy-ry),(cx-K*rx,cy-ry),(cx-rx,cy-K*ry),(cx-rx,cy),n),cub((cx-rx,cy),(cx-rx,cy+K*ry),(cx-K*rx,cy+ry),(cx,cy+ry),n),cub((cx,cy+ry),(cx+K*rx,cy+ry),(cx+rx,cy+K*ry),(cx+rx,cy),n),cub((cx+rx,cy),(cx+rx,cy-K*ry),(cx+K*rx,cy-ry),(cx,cy-ry),n))
cola=lambda x,y: cub((x,y),(x,y+3.7),(x+1.7,y+5.3),(x+5.1,y+4.5),10)
G={}
G["C"]=dict(t=[une(cub((32,20.2),(29,15.6),(24.8,13.9),(20.5,13.9)),cub((20.5,13.9),(10.5,13.9),(4,22),(4,32.8)),cub((4,32.8),(4,43.6),(10.5,51.6),(20.5,51.6)),cub((20.5,51.6),(25.5,51.6),(29.8,49.4),(32.8,45.4)))],l=1.4,r=0.6)
G["o"]=dict(t=[elipse(14.6,38.95,10.6,12.65)],l=1.4,r=1.4)
G["m"]=dict(t=[[(4,27.6),(4,51.6)],une(cub((4,34.6),(5.6,28.6),(17.4,23.6),(17.4,34)),[(17.4,34),(17.4,51.6)]),une(cub((17.4,34.6),(19,28.6),(30.8,23.6),(30.8,34)),[(30.8,34),(30.8,46.5)],cola(30.8,46.5))],l=2.4,r=0.4)
G["p"]=dict(t=[[(4,27.6),(4,63.4)],une(cub((4,34.6),(7,28),(23.4,22.6),(23.4,38.6)),cub((23.4,38.6),(23.4,51),(11,54.6),(4,47)))],l=2.4,r=1.4)
G["a"]=dict(t=[une(cub((21.5,32),(24,25.5),(40.5,23),(40.5,34)),[(40.5,34),(40.5,46.5)],cola(40.5,46.5)),une(cub((40.5,38.6),(32,37.4),(20.6,38.6),(20.6,45.6)),cub((20.6,45.6),(20.6,53.4),(34.5,53.4),(40.5,45)))],l=1.6,r=0.4)
G["á"]=dict(t=G["a"]["t"]+[[(32.2,19.6),(40,9.4)]],l=1.6,r=0.4)
G["s"]=dict(t=[une(cub((18,31),(16,27.8),(13,26.7),(10.8,26.7)),cub((10.8,26.7),(6.8,26.7),(4.2,29.2),(4.2,32.4)),cub((4.2,32.4),(4.2,40.6),(18.4,37.6),(18.4,45.4)),cub((18.4,45.4),(18.4,49.3),(14.8,51.6),(10.8,51.6)),cub((10.8,51.6),(7.6,51.6),(4.8,50.2),(3,46.8)))],l=1.4,r=1.4)
def quads(trazos,dx=0):
    d=[]
    for pts in trazos:
        for p,q in zip(pts,pts[1:]):
            qd=[(p[0]+NX+dx,p[1]+NY),(q[0]+NX+dx,q[1]+NY),(q[0]-NX+dx,q[1]-NY),(p[0]-NX+dx,p[1]-NY)]
            ar=sum(qd[i][0]*qd[(i+1)%4][1]-qd[(i+1)%4][0]*qd[i][1] for i in range(4))
            if abs(ar)<1e-6: continue
            if ar<0: qd.reverse()
            d.append("M"+"L".join("%.1f %.1f"%c for c in qd)+"Z")
    return "".join(d)
def limites(trazos):
    xs=[p[0]+s*NX for t in trazos for p in t for s in (1,-1)]; return min(xs),max(xs)
def palabra(texto, kern={}):
    x=0; partes=[]; AIRE=1.2
    for i,c in enumerate(texto):
        g=G[c]; lo,hi=limites(g["t"]); x+=kern.get(texto[i-1:i+1],0) if i else 0
        dx=x+g["l"]+AIRE-lo; partes.append((c,quads(g["t"],dx))); x=dx+hi+g["r"]+AIRE
    return partes, x
if __name__=="__main__":
    import sys
    texto = sys.argv[1] if len(sys.argv) > 1 else "Compás"
    partes, ancho = palabra(texto, {"pá":1.6,"Co":0.6,"ás":0.8})
    TINTA, VIOLETA = "#1B1724", "#74389A"
    pth = lambda d, c: '<path d="%s" fill="%s" stroke="%s" stroke-width="1.1" stroke-linejoin="round"/>' % (d, c, c)
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 6 %.1f 60" role="img" aria-label="%s">%s</svg>' % (ancho + 2, texto, "".join(pth(d, VIOLETA if c == "á" else TINTA) for c, d in partes))
    open(texto.lower().replace("á", "a") + "-pluma.svg", "w", encoding="utf-8").write(svg)
    open("a-pluma.svg", "w", encoding="utf-8").write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 4 36 56" role="img" aria-label="á">%s</svg>' % pth(quads(G["á"]["t"]), VIOLETA))
    print("ancho", round(ancho, 1))
