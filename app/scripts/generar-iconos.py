"""Genera los iconos de Al Gramo (Pucherito) en assets/images.

Dibuja el logo con Pillow a partir de las mismas medidas que assets/images/logo.svg
(espacio de 120 x 120). Uso: python scripts/generar-iconos.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'assets' / 'images'
SS = 4  # supermuestreo para bordes suaves

# Colores de src/constants/theme.ts; el fondo y el oscuro se repiten en app.json.
OLLA = '#FBF6EC'  # crema
DETALLES = '#D8EBE1'  # tapa, asas y vapor
CARA = '#0E2B1E'  # ojos y sonrisa
MEJILLA = '#F08C72'
FONDO = '#24704F'  # verde principal

# Caja del dibujo en el espacio de 120: x 12..108, y 9..103.
CX, CY, ANCHO = 60, 56, 96


def cubic(p0, p1, p2, p3, n=80):
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        yield (
            u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
            u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1],
        )


def quad(p0, p1, p2, n=60):
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        yield (u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1])


def dibujar(size, ancho_px, fondo=None, mono=False, vapor=True, centro_y=None):
    """Devuelve una imagen RGBA de size x size con Pucherito de ancho_px de ancho."""
    S = size * SS
    k = ancho_px * SS / ANCHO
    cy_px = (centro_y if centro_y is not None else size / 2) * SS

    def P(x, y):
        return ((x - CX) * k + S / 2, (y - CY) * k + cy_px)

    def R(x0, y0, x1, y1):
        a, b = P(x0, y0), P(x1, y1)
        return [a[0], a[1], b[0], b[1]]

    if mono:
        img = Image.new('L', (S, S), 0)
        color = lambda _c: 255  # noqa: E731
        hueco = 0
    else:
        img = Image.new('RGBA', (S, S), fondo or (0, 0, 0, 0))
        color = lambda c: c  # noqa: E731
        hueco = CARA
    d = ImageDraw.Draw(img)

    def trazo(puntos, w, c):
        r = w * k / 2
        for x, y in puntos:
            px, py = P(x, y)
            d.ellipse([px - r, py - r, px + r, py + r], fill=c)

    if vapor:
        for x0, y0 in ((44, 30), (60, 26), (76, 30)):
            trazo(cubic((x0, y0), (x0 - 5, y0 - 6), (x0 + 5, y0 - 10), (x0, y0 - 17)), 4, color(DETALLES))

    d.ellipse(R(55, 35, 65, 45), fill=color(DETALLES))  # pomo
    d.rounded_rectangle(R(22, 44, 98, 53), radius=4.5 * k, fill=color(DETALLES))  # tapa
    d.rounded_rectangle(R(12, 62, 28, 71), radius=4.5 * k, fill=color(DETALLES))  # asas
    d.rounded_rectangle(R(92, 62, 108, 71), radius=4.5 * k, fill=color(DETALLES))
    d.rounded_rectangle(R(26, 53, 94, 103), radius=24 * k, fill=color(OLLA), corners=(False, False, True, True))
    for ex in (48, 72):  # ojos
        d.ellipse(R(ex - 4.5, 67.5, ex + 4.5, 76.5), fill=hueco)
    if not mono:
        for mx in (39, 81):  # mejillas
            d.ellipse(R(mx - 4.5, 77.5, mx + 4.5, 86.5), fill=MEJILLA)
    trazo(quad((52, 83), (60, 90), (68, 83)), 3.5, hueco)  # sonrisa

    img = img.resize((size, size), Image.LANCZOS)
    if mono:
        blanco = Image.new('RGBA', (size, size), (255, 255, 255, 0))
        blanco.putalpha(img)
        return blanco
    return img


def main():
    # Icono general (Expo / tiendas): fondo verde, olla grande.
    dibujar(1024, 700, fondo=FONDO).save(OUT / 'icon.png')
    # Android adaptativo: el sistema recorta; la zona segura es el 66 % central.
    Image.new('RGBA', (512, 512), FONDO).save(OUT / 'android-icon-background.png')
    dibujar(512, 224).save(OUT / 'android-icon-foreground.png')
    # Monocromo (iconos temáticos de Android 13): blanco con transparencia, al mismo tamaño que el normal.
    dibujar(432, 189, mono=True).save(OUT / 'android-icon-monochrome.png')
    # Notificaciones: más grande, porque se ve diminuto.
    dibujar(432, 250, mono=True).save(OUT / 'notification-icon.png')
    # Pantalla de carga: el fondo, claro y oscuro, se pone en app.json.
    dibujar(384, 370).save(OUT / 'splash-icon.png')
    dibujar(48, 42, fondo=FONDO).save(OUT / 'favicon.png')


if __name__ == '__main__':
    main()
