#!/usr/bin/env python3
"""Gera os ícones do PWA EngMat UFPel."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BASE = Path(__file__).resolve().parent
DESTINO = BASE / "docs" / "icons"
DESTINO.mkdir(parents=True, exist_ok=True)

FUNDO = "#164e3c"
BRANCO = "#ffffff"
VERDE = "#8fcbb0"
CLARO = "#cce4d8"

ESCALA = 4
TAMANHO = 512


def fonte(tamanho):
    return ImageFont.load_default(
        size=tamanho * ESCALA
    )


def gerar(tamanho, maskable=False):

    img = Image.new(
        "RGB",
        (TAMANHO * ESCALA, TAMANHO * ESCALA),
        FUNDO
    )

    draw = ImageDraw.Draw(img)

    fator = 0.80 if maskable else 1.0

    def ponto(x, y):
        return (
            round((256 + (x - 256) * fator) * ESCALA),
            round((256 + (y - 256) * fator) * ESCALA)
        )

    vertices = [
        (151, 154),
        (301, 154),
        (301, 304),
        (151, 304),
        (211, 94),
        (361, 94),
        (361, 244),
        (211, 244)
    ]

    arestas = [
        (0, 1), (1, 2), (2, 3), (3, 0),
        (4, 5), (5, 6), (6, 7), (7, 4),
        (0, 4), (1, 5), (2, 6), (3, 7)
    ]

    for a, b in arestas:
        draw.line(
            [ponto(*vertices[a]), ponto(*vertices[b])],
            fill=BRANCO,
            width=round(8 * fator * ESCALA)
        )

    def atomo(x, y, raio, cor):
        cx, cy = ponto(x, y)
        r = round(raio * fator * ESCALA)

        draw.ellipse(
            (cx-r, cy-r, cx+r, cy+r),
            fill=cor
        )

    for x, y in vertices:
        atomo(x, y, 15, BRANCO)

    atomo(256, 199, 19, VERDE)

    draw.text(
        ponto(256, 365),
        "EngMat",
        font=fonte(round(55 * fator)),
        fill=BRANCO,
        anchor="mm"
    )

    draw.text(
        ponto(256, 414),
        "UFPel",
        font=fonte(round(29 * fator)),
        fill=CLARO,
        anchor="mm"
    )

    return img.resize(
        (tamanho, tamanho),
        Image.Resampling.LANCZOS
    )


arquivos = [
    ("icon-192.png", 192, False),
    ("icon-512.png", 512, False),
    ("icon-maskable-512.png", 512, True),
    ("apple-touch-icon.png", 180, False),
    ("favicon.png", 64, False)
]

for nome, tamanho, maskable in arquivos:
    caminho = DESTINO / nome
    gerar(tamanho, maskable).save(caminho)

    print(f"Gerado: {nome} ({tamanho} x {tamanho})")

print("\nTodos os ícones foram gerados.")
