# Paletas de Compás. Cada una sale de un color de marca: los grises, los fondos suaves y el tema oscuro
# conservan la claridad y la saturación de la paleta violeta y solo cambian de tono (en OKLCH),
# de modo que el contraste entre texto y fondo se mantiene.
# Uso: python3 paletas.py   escribe paletas.css en la carpeta actual e imprime el contraste de cada paleta.
import math

PALETAS = [  # id, nombre, color de marca
    ("violeta", "Violeta y gris", "#74389A"),
    ("indigo", "Índigo y gris azulado", "#4347B0"),
    ("marino", "Marino y acero", "#1D4E89"),
    ("pizarra", "Pizarra y niebla", "#46607A"),
    ("petroleo", "Petróleo y gris frío", "#0E6470"),
    ("bosque", "Bosque y gris verdoso", "#1F6F54"),
    ("vino", "Vino y gris cálido", "#8C2F45"),
    ("cobre", "Cobre y lino", "#A4552B"),
]
BASE = "#74389A"
CLARO = {"papel": "#F3F2F6", "hoja": "#FFFFFF", "hoja-2": "#F8F7FB", "hundido": "#EAE8F0", "linea": "#E3E0EA", "linea-fuerte": "#CBC6D6",
         "linea-control": "#857F93", "tinta": "#1B1724", "tinta-2": "#4D4759", "tinta-3": "#6A6477", "lapiz": "#74389A", "lapiz-fondo": "#F0E8F7",
         "lapiz-linea": "#D2BDE4", "sobre-lapiz": "#FFFFFF", "senal": "#8E4FD0", "lapiz-inverso": "#CFAEF0",
         "incompleto": "#575164", "incompleto-fondo": "#EAE8F0", "incompleto-dato": "#A9A4B6"}
OSCURO = {"papel": "#141219", "hoja": "#1C1A23", "hoja-2": "#23202C", "hundido": "#0E0D12", "linea": "#2F2B3A", "linea-fuerte": "#4A4559",
          "linea-control": "#7E788E", "tinta": "#EFEDF3", "tinta-2": "#BAB5C6", "tinta-3": "#958FA3", "lapiz": "#C9A7EC", "lapiz-fondo": "#2A2038",
          "lapiz-linea": "#523A70", "sobre-lapiz": "#1E1030", "senal": "#B48AF0", "lapiz-inverso": "#74389A",
          "incompleto": "#BAB5C6", "incompleto-fondo": "#25232E", "incompleto-dato": "#6E697C"}
DE_MARCA = {"lapiz", "lapiz-fondo", "lapiz-linea", "sobre-lapiz", "senal", "lapiz-inverso"}   # su saturación sigue a la del color de marca
SOMBRA = "#4E2270"


def a_lineal(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def de_lineal(c):
    return 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055


def rgb(h):
    return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]


def oklch(h):
    r, g, b = (a_lineal(c) for c in rgb(h))
    l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) ** (1 / 3)
    m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) ** (1 / 3)
    s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b) ** (1 / 3)
    L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s
    A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s
    B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    return L, math.hypot(A, B), math.atan2(B, A)


def a_rgb(L, C, H):
    A, B = C * math.cos(H), C * math.sin(H)
    l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
    m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
    s = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3
    return (4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
            -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
            -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)


def hexa(L, C, H):
    while True:   # si el color no existe en pantalla, se baja la saturación hasta que exista
        v = a_rgb(L, C, H)
        if all(-0.0005 <= c <= 1.0005 for c in v) or C < 0.001:
            return "#%02X%02X%02X" % tuple(round(255 * de_lineal(min(1, max(0, c)))) for c in v)
        C *= 0.97


def contraste(a, b):
    lum = lambda h: sum(k * a_lineal(c) for k, c in zip((0.2126, 0.7152, 0.0722), rgb(h)))
    x, y = sorted((lum(a), lum(b)), reverse=True)
    return (x + 0.05) / (y + 0.05)


def derivar(marca):
    _, cm, hm = oklch(marca)
    _, cb, _ = oklch(BASE)
    def girar(tabla):
        out = {}
        for k, v in tabla.items():
            L, C, _ = oklch(v)
            out[k] = hexa(L, C * (cm / cb if k in DE_MARCA else 1), hm)
        return out
    claro, oscuro = girar(CLARO), girar(OSCURO)
    claro["lapiz"] = marca
    oscuro["lapiz-inverso"] = marca
    L, C, _ = oklch(SOMBRA)
    return claro, oscuro, rgb(hexa(L, C, hm))


def css():
    out, informe = [], []
    for pid, nombre, marca in PALETAS:
        claro, oscuro, sombra = (dict(CLARO), dict(OSCURO), rgb(SOMBRA)) if pid == "violeta" else derivar(marca)
        fila = lambda t: " ".join("--%s: %s;" % kv for kv in t.items())
        s = " ".join(str(round(255 * c)) for c in sombra)
        out.append(':root[data-paleta="%s"], .paleta[data-paleta="%s"] { --marca: %s; %s --sombra: 0 1px 2px rgb(%s / .05), 0 14px 30px rgb(%s / .10); }' % (pid, pid, marca, fila(claro), s, s))
        d = "--marca: %s; %s --sombra: 0 1px 3px rgb(0 0 0 / .4), 0 14px 36px rgb(0 0 0 / .5);" % (marca, fila(oscuro))
        out.append('@media (prefers-color-scheme: dark) { :root[data-paleta="%s"]:not([data-theme="light"]), :root:not([data-theme="light"]) .paleta[data-paleta="%s"] { %s } }' % (pid, pid, d))
        out.append(':root[data-theme="dark"][data-paleta="%s"], :root[data-theme="dark"] .paleta[data-paleta="%s"] { %s }' % (pid, pid, d))
        informe.append((pid, round(contraste(marca, claro["papel"]), 2), round(contraste(marca, "#FFFFFF"), 2), round(contraste(claro["tinta-3"], claro["papel"]), 2),
                        round(contraste(claro["lapiz"], claro["lapiz-fondo"]), 2), round(contraste(oscuro["lapiz"], oscuro["hoja-2"]), 2), round(contraste(oscuro["sobre-lapiz"], oscuro["lapiz"]), 2),
                        round(contraste(oscuro["tinta-3"], oscuro["hoja"]), 2), round(contraste("#FFFFFF", marca), 2)))
    return "\n".join(out), informe


if __name__ == "__main__":
    hoja, informe = css()
    open("paletas.css", "w", encoding="utf-8").write(hoja)
    print("paleta    marca/papel marca/hoja gris/papel marca/suave | oscuro: marca/hoja2 texto/marca gris/hoja | blanco/marca")
    for f in informe:
        print("%-9s %s" % (f[0], "  ".join("%5.2f" % v for v in f[1:])))
