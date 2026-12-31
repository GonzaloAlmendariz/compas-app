# Letra del nombre de Compás, construida con circunferencias exactas.
# Cuatro radios en proporción 2:3:4:6 (6, 9, 12 y 18), rectas tangentes y cortes a 45 grados.
# Todo se mide sobre el eje del trazo: línea base en y = 50, altura de x en 26, mayúscula en 14, descendente en 62.
# Uso: python3 letra.py   escribe letra.json (símbolos SVG) y letra.html (lámina de prueba) en la carpeta actual.
import json, math

R1, R2, R3, R4 = 6, 9, 12, 18          # s, arcos de la m, círculo base (o, p, a), C
BASE, EQUIS, MAYUS, DESC = 50, 26, 14, 62
ANG = 45                               # cortes de la C y de la s, e inclinación de la tilde
PESOS = {"ligera": 2.6, "media": 3.8, "fuerte": 5.2}


def n(v):
    return ("%.2f" % v).rstrip("0").rstrip(".")


def p(cx, cy, r, grados):
    a = math.radians(grados)
    return cx + r * math.cos(a), cy - r * math.sin(a)


def arco(cx, cy, r, desde, hasta, horario):
    """Arco de circunferencia entre dos ángulos (grados, sentido matemático)."""
    x1, y1 = p(cx, cy, r, desde)
    x2, y2 = p(cx, cy, r, hasta)
    barrido = (desde - hasta) % 360 if horario else (hasta - desde) % 360
    return "M%s %sA%s %s 0 %d %d %s %s" % (n(x1), n(y1), n(r), n(r), barrido > 180, horario, n(x2), n(y2))


def circulo(cx, cy, r):
    return "M%s %sa%s %s 0 1 0 %s 0a%s %s 0 1 0 %s 0Z" % (n(cx - r), n(cy), n(r), n(r), n(2 * r), n(r), n(r), n(-2 * r))


def letras(g):
    """Devuelve por letra: trazo, extremo izquierdo, extremo derecho, tipo de borde (r redondo, a asta, c abierto) y círculos de construcción."""
    m = g / 2
    cy = (BASE + EQUIS) / 2
    L = {}
    L["C"] = (arco(R4, BASE - R4, R4, ANG, 360 - ANG, False), 0, R4 + 13.2, "rc", [(R4, BASE - R4, R4)])
    L["o"] = (circulo(R3, cy, R3), 0, 2 * R3, "rr", [(R3, cy, R3)])
    ya = EQUIS + R2
    L["m"] = ("M0 %sV%sM0 %sA%s %s 0 0 1 %s %sV%sM%s %sA%s %s 0 0 1 %s %sV%s" % (
        n(EQUIS - m), n(BASE + m), n(ya), R2, R2, 2 * R2, n(ya), n(BASE + m), 2 * R2, n(ya), R2, R2, 4 * R2, n(ya), n(BASE + m)),
        0, 4 * R2, "aa", [(R2, ya, R2), (3 * R2, ya, R2)])
    L["p"] = ("M0 %sV%s" % (n(EQUIS - m), n(DESC + m)) + circulo(R3, cy, R3), 0, 2 * R3, "ar", [(R3, cy, R3)])
    a = circulo(R3, cy, R3) + "M%s %sV%s" % (2 * R3, n(EQUIS - m), n(BASE + m))
    L["a"] = (a, 0, 2 * R3, "ra", [(R3, cy, R3)])
    d = R2 * math.cos(math.radians(ANG))            # la tilde mide un radio de la m
    x0, y0 = R3 - d / 2 + 1, MAYUS + d
    L["á"] = (a + "M%s %sL%s %s" % (n(x0), n(y0), n(x0 + d), n(MAYUS)), 0, 2 * R3, "ra", [(R3, cy, R3)])
    s = arco(R1, EQUIS + R1, R1, ANG, 270, False) + arco(R1, BASE - R1, R1, 90, 180 + ANG, True).replace("M%s %s" % (n(R1), n(cy)), "", 1)
    L["s"] = (s, 0, 2 * R1, "rr", [(R1, EQUIS + R1, R1), (R1, BASE - R1, R1)])
    return L


AIRE = {"r": 1.8, "a": 2.5, "c": 0.0}   # distancia de la tinta al borde de la letra, según el tipo de borde


def palabra(texto, g):
    L = letras(g)
    x = 0
    partes, guias = [], []
    for c in texto:
        d, izq, der, bordes, circulos = L[c]
        x += AIRE[bordes[0]] + g / 2
        partes.append((c, x - izq, d))
        guias += [(cx + x - izq, cy, r) for cx, cy, r in circulos]
        x += der - izq + g / 2 + AIRE[bordes[1]]
    return partes, x, guias


def simbolos(texto="Compás"):
    S = {}
    for v, g in PESOS.items():
        partes, ancho, guias = palabra(texto, g)
        caja = "0 6 %s 60" % n(ancho)
        traz = lambda c, dx, d: '<path transform="translate(%s 0)" stroke="%s" d="%s"/>' % (n(dx), "var(--nombre-a, var(--lapiz))" if c == "á" else "currentColor", d)
        S["nombre-" + v] = '<symbol id="nombre-%s" viewBox="%s"><g fill="none" stroke-width="%s">%s</g></symbol>' % (v, caja, g, "".join(traz(*t) for t in partes))
        # la á sola: su caja va de x = 0 a 24 y de y = 14 a 50, con centro en (12, 32)
        S["a-" + v] = '<symbol id="a-%s" viewBox="0 0 64 64"><path transform="translate(32 32) scale(1.28) translate(-12 -32.6)" fill="none" stroke="currentColor" stroke-width="%s" d="%s"/></symbol>' % (v, g, letras(g)["á"][0])
        S["iso-" + v] = '<symbol id="iso-%s" viewBox="0 0 64 64"><rect width="64" height="64" rx="15.4" fill="var(--iso-fondo, var(--marca))"/><use href="#a-%s" transform="translate(32 32) scale(.84) translate(-32 -32)" style="color: var(--iso-trazo, #fff)"/></symbol>' % (v, v)
        if v == "media":   # lámina de construcción: guías, circunferencias completas y el nombre encima
            lineas = "".join('<path d="M-6 %sH%s"/>' % (y, n(ancho + 6)) for y in (MAYUS, EQUIS, BASE, DESC))
            circ = "".join('<circle cx="%s" cy="%s" r="%s"/>' % (n(cx), n(cy), r) for cx, cy, r in guias)
            puntos = "".join('<circle cx="%s" cy="%s" r=".9"/>' % (n(cx), n(cy)) for cx, cy, r in guias)
            vistos, rotulos = set(), ""
            for cx, cy, r in guias:          # un rótulo por radio, salvo el de la s, que no cabe
                if r not in vistos and r != R1:
                    vistos.add(r)
                    rotulos += '<text x="%s" y="%s">%s</text>' % (n(cx), n(cy + 5.2), r)
            S["construccion"] = '<symbol id="construccion" viewBox="-6 4 %s 64"><g fill="none" stroke="var(--lapiz)" stroke-width=".35" stroke-dasharray="1.2 1.2">%s</g><g fill="none" stroke="var(--lapiz)" stroke-width=".45">%s</g><g fill="none" stroke="currentColor" stroke-width="%s">%s</g><g fill="none" stroke="var(--papel)" stroke-width=".3">%s</g><g fill="var(--lapiz)" text-anchor="middle" style="font: 600 3.4px system-ui, sans-serif">%s%s</g></symbol>' % (
                n(ancho + 12), lineas, circ, g, "".join('<path transform="translate(%s 0)" d="%s"/>' % (n(dx), d) for c, dx, d in partes), circ, puntos, rotulos)
    return S


if __name__ == "__main__":
    import re
    S = simbolos()
    json.dump(S, open("letra.json", "w"))
    h = '<meta charset="utf-8"><body style="margin:24px;background:#F3F2F6;font:13px -apple-system;color:#1B1724;--lapiz:#74389A;--marca:#74389A;--papel:#F3F2F6"><svg width="0" height="0" style="position:absolute">%s</svg>' % "".join(S.values())
    caja = lambda k: re.search(r'viewBox="([^"]*)"', S[k]).group(1).split(" ")
    c = caja("construccion")
    h += '<svg height="230" viewBox="0 0 %s %s"><use href="#construccion"/></svg>' % (c[2], c[3])
    for v in PESOS:
        h += '<div style="display:flex;align-items:center;gap:22px;margin:6px 0"><b style="width:50px">%s</b><svg height="120" viewBox="0 0 %s 60"><use href="#nombre-%s"/></svg><svg width="100" height="100" style="color:#74389A"><use href="#a-%s"/></svg>' % (v, caja("nombre-" + v)[2], v, v)
        for t in (64, 40, 24, 16):
            h += '<svg width="%d" height="%d"><use href="#iso-%s"/></svg>' % (t, t, v)
        h += '<svg height="27" viewBox="0 0 %s 60"><use href="#nombre-%s"/></svg></div>' % (caja("nombre-" + v)[2], v)
    open("letra.html", "w").write(h)
    print({k: len(v) for k, v in S.items()})
