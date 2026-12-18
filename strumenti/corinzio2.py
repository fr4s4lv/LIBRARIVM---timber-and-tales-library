"""Corinzio 2: dalle foto intere del mobile (senza mensole) ai pezzi usati dall'app.

Uso:  python3 strumenti/corinzio2.py            (scrive in src/assets/photo-whole/)
      python3 strumenti/corinzio2.py --verifica (scrive anche le immagini di controllo in /tmp)

Per ogni formato (alto = iPhone, medio = iPad, doppio = due campate) e per ogni legno produce:
  c2-<legno>-<formato>-cornice.webp  la foto intera con il vano trasparente (colonne e capitelli restano)
  c2-<legno>-<formato>-alto.webp     il vano così come è fotografato, dall'architrave al fondo
  c2-<legno>-<formato>-sfondo.webp   un tratto di fondo ripetibile (metà bassa del vano, specchiata)
  c2-<legno>-<formato>-mensola.webp  la mensola, ricavata dal piano del vano della stessa foto
  c2-<legno>-campione.webp           il campione del legno per il menu degli stili
e stampa le misure da copiare in src/lib/bookcase/photo-whole.ts.

Le misure sono in pixel della foto originale (vedi strumenti/zoom.py per ritrovarle):
  cols   bordo interno del fusto di ogni colonna verso il vano, (x, lato): lato +1 se il vano è a destra
  top    sotto l'architrave;  deck  linea di fondo del piano (dove poggiano i libri)
  arris  spigolo anteriore del piano;  face  altezza della faccia anteriore del piano
  floor  tratti di piano liberi dagli zoccoli delle colonne, da cui si ricava la mensola
  k      grandezza dei capitelli rispetto a quelli dell'iPad
  frieze il fregio liscio sotto i dentelli (alto, basso), dove l'app incide LIBRARIVM
Per il doppio scrive anche i pezzi di una sola campata (-campata), per comporre su Mac e Windows
un mobile con tante campate quante ne servono a riempire la finestra.
"""

import json
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "strumenti" / "foto" / "corinzio2"
OUT = ROOT / "src" / "assets" / "photo-whole"
CHECK = "--verifica" in sys.argv

WOODS = {"ciliegio": "ciliegio-americano", "mogano": "mogano-sapelli", "noce": "noce"}

FORMATS = {
    "medio": dict(
        photo="ipad", cols=[(303, 1), (1425, -1)], top=325, deck=1980, arris=2025, face=16,
        floor=[(340, 1385)], k=1.0, frieze=(254, 322),
    ),
    "alto": dict(
        photo="iphone", cols=[(243, 1), (1113, -1)], top=361, deck=2124, arris=2173, face=16,
        floor=[(278, 1078)], k=0.86, frieze=(288, 360),
    ),
    "doppio": dict(
        photo="doppio", cols=[(649, 1), (1252, -1), (1322, 1), (1925, -1)], top=201, deck=1195,
        arris=1245, face=9, floor=[(676, 1232), (1340, 1900)], k=0.6, frieze=(162, 200),
    ),
}

# The capital (and the base) seen from the vano, measured on the left column of the iPad:
# (inward from the edge of the shaft, down from under the architrave); the base up from the deck.
CAPITAL = [(0, 0), (37, 0), (41, 25), (41, 50), (35, 57), (33, 100), (25, 116), (21, 146), (17, 170), (0, 176)]
BASE = [(0, -48), (8, -48), (12, -20), (16, 0), (0, 0)]
INSET = 4  # px kept on the column side of every edge (a sliver of shade, never a bite out of a shaft)


def polygons(f):
    out = []
    for x, side in f["cols"]:
        k = f["k"]
        cap = [(x + side * (dx * k + INSET * (dx > 0)), f["top"] + dy * k) for dx, dy in CAPITAL]
        base = [(x + side * (dx * k + INSET * (dx > 0)), f["deck"] + dy * k) for dx, dy in BASE]
        out += [np.array(cap, np.int32), np.array(base, np.int32)]
    return out


def bays(f):
    """the open spans between the shafts, each (left, right)"""
    xs = sorted(f["cols"])
    return [(xs[i][0] + INSET, xs[i + 1][0] - INSET) for i in range(0, len(xs), 2)]


def cutout(img):
    """alpha: the white studio background connected to the border goes"""
    h, w = img.shape[:2]
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    white = ((img.min(2) > 196) & (hsv[..., 1] < 34)).astype(np.uint8)
    n, lab = cv2.connectedComponents(white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    bg = np.isin(lab, [b for b in border if b != 0] or [-1])
    # soft shadow on the floor and anti-aliased edges: partly transparent by how white they are
    m = img.min(2).astype(np.float32)
    a = np.where(bg, 0, 255).astype(np.float32)
    near = cv2.dilate(bg.astype(np.uint8), np.ones((5, 5))) > 0
    soft = near & ~bg
    a[soft] = np.clip((215 - m[soft]) / (215 - 120) * 255, 0, 255)
    return a.astype(np.uint8)


def fill_from_inside(img, f, area):
    """pixels of capitals/bases inside the vano get the wall next to them, mirrored (they scroll
    with the books, so they must look like the wall, not like a piece of capital): one polygon at
    a time, mirrored on its edge towards the vano"""
    out = img.copy()
    W = img.shape[1]
    sides = [side for _, side in f["cols"] for _ in (0, 1)]  # capital and base of each column
    for poly, side in zip(polygons(f), sides):
        m = np.zeros(img.shape[:2], np.uint8)
        cv2.fillPoly(m, [poly], 1)
        m &= area
        ys, xs = np.where(m > 0)
        for y in np.unique(ys):
            row = xs[ys == y]
            edge = (row.max() + 1) if side > 0 else (row.min() - 1)
            out[y, row] = img[y, np.clip(2 * edge - row, 0, W - 1)]
    return out


def shelf(img, f, width):
    """the shelf: the top of the vano's own floor (shallower) and its front edge, with the shadow it
    casts on the back below; one strip across the whole interior"""
    deck, arris, face = f["deck"], f["arris"], f["face"]
    depth = arris - deck
    pieces = []
    spans = bays(f)
    for i, (fx0, fx1) in enumerate(f["floor"]):
        top = img[deck:arris, fx0:fx1]
        front = img[arris : arris + face + 1, fx0:fx1]
        # the share of the strip for this stretch (all of it with one bay; halves around the middle column)
        if len(spans) == 1:
            w = width
        else:
            mid = (spans[0][1] + spans[1][0]) / 2 - spans[0][0]
            w = round(mid) if i == 0 else width - round(mid)
        t = cv2.resize(top, (w, max(6, round(depth * 0.55))), interpolation=cv2.INTER_AREA)
        fr = cv2.resize(front, (w, round(face * 1.35)), interpolation=cv2.INTER_CUBIC)
        pieces.append(np.vstack([t, fr]))
    board = np.hstack(pieces)
    bh = board.shape[0]
    # a thin dark line under the front edge, then the soft shadow on the back
    sh_h = round(depth * 0.9)
    strip = np.zeros((bh + sh_h, width, 4), np.uint8)
    strip[:bh, :, :3] = board
    strip[:bh, :, 3] = 255
    yy = np.arange(sh_h, dtype=np.float32) / sh_h
    alpha = (0.62 * (1 - yy) ** 1.8 * 255).astype(np.uint8)
    strip[bh:, :, 3] = alpha[:, None]
    strip[bh : bh + 2, :, 3] = 235
    # the ends darker: the shelf runs into the side walls in shade
    ramp = np.ones(width, np.float32)
    e = max(4, width // 40)
    ramp[:e] = np.linspace(0.55, 1, e)
    ramp[-e:] = np.linspace(1, 0.55, e)
    strip[:bh, :, :3] = (strip[:bh, :, :3] * ramp[None, :, None]).astype(np.uint8)
    return strip, 0, bh


def build(fid, f, wood, measures, crop):
    img = cv2.imread(str(SRC / f"{f['photo']}-{wood}.jpg"))
    H0, W0 = img.shape[:2]
    alpha = cutout(img)
    cx0, cx1, cy0, cy1 = crop

    spans = bays(f)
    x0, x1 = spans[0][0], spans[-1][1]
    top, deck = f["top"], f["deck"]
    if (deck - top) % 2:
        deck -= 1
    h = deck - top

    hole = np.zeros((H0, W0), np.uint8)
    for a, b in spans:
        hole[top:deck, a:b] = 255
    solid = np.zeros_like(hole)
    cv2.fillPoly(solid, polygons(f), 255)
    hole[solid > 0] = 0
    frame = np.dstack([img, alpha])
    frame[hole > 0, 3] = 0

    area = ((np.arange(W0)[None, :] >= x0) & (np.arange(W0)[None, :] < x1)
            & (np.arange(H0)[:, None] >= top) & (np.arange(H0)[:, None] < deck)).astype(np.uint8)
    inner = fill_from_inside(img, f, area)
    interior = inner[top:deck, x0:x1]
    half = interior[h // 2 :]
    back = np.vstack([half[::-1], half])  # mirrored: seamless below the photographed part and with itself
    strip, stand, board_h = shelf(img, f, x1 - x0)

    name = f"c2-{WOODS[wood]}-{fid}"
    q = [cv2.IMWRITE_WEBP_QUALITY, 90]
    cv2.imwrite(str(OUT / f"{name}-cornice.webp"), frame[cy0:cy1, cx0:cx1], q)
    cv2.imwrite(str(OUT / f"{name}-alto.webp"), interior, q)
    cv2.imwrite(str(OUT / f"{name}-sfondo.webp"), back, q)
    cv2.imwrite(str(OUT / f"{name}-mensola.webp"), strip, q)
    if len(spans) > 1:
        # one bay, for a bookcase of any number of bays: the bay alone (the middle column is
        # the frame's, the gap is left empty by the page)
        bw = spans[0][1] - spans[0][0]
        cv2.imwrite(str(OUT / f"{name}-alto-campata.webp"), interior[:, :bw], q)
        cv2.imwrite(str(OUT / f"{name}-sfondo-campata.webp"), back[:, :bw], q)
        cv2.imwrite(str(OUT / f"{name}-mensola-campata.webp"), shelf(img, {**f, "floor": f["floor"][:1], "cols": f["cols"][:2]}, bw)[0], q)
        # the cornice above and the plinth below, a stretch of each repeatable without a seam
        # (a piece from the middle of the first bay and its mirror image)
        a, b = spans[0][0] + bw // 4, spans[0][0] + 3 * bw // 4
        for part, y0, y1 in (("fascia-alta", cy0, top), ("fascia-bassa", f["arris"] + 1, cy1)):
            seg = frame[y0:y1, a:b]
            cv2.imwrite(str(OUT / f"{name}-{part}.webp"), np.hstack([seg, seg[:, ::-1]]), q)
    if fid == "medio":
        sw = interior[h // 3 : h // 3 + 400, (x1 - x0) // 2 - 200 : (x1 - x0) // 2 + 200]
        cv2.imwrite(str(OUT / f"c2-{WOODS[wood]}-campione.webp"), sw, q)

    a = b = 0
    if len(spans) > 1:
        bw = spans[0][1] - spans[0][0]
        a, b = spans[0][0] + bw // 4, spans[0][0] + 3 * bw // 4
    measures[fid] = dict(
        W=cx1 - cx0, H=cy1 - cy0, x0=x0 - cx0, x1=x1 - cx0, top=top - cy0, deck=deck - cy0, h=h,
        p=h // 3, rows=[h // 3] * 3, bays=[[a - x0, b - x0] for a, b in spans],
        th=board_h, sh=strip.shape[0], stand=stand, topH=h, backH=back.shape[0],
        frieze=[f["frieze"][0] - cy0, f["frieze"][1] - cy0],
        **({"base": f["arris"] + 1 - cy0, "band": b - a} if len(spans) > 1 else {}),
    )
    if CHECK:
        check(name, frame[cy0:cy1, cx0:cx1], interior, back, strip, measures[fid])


def check(name, frame, interior, back, strip, m):
    """the bookcase put together with four shelves, on a grey wall"""
    H, W = frame.shape[:2]
    wall = np.full((H, W, 3), 200, np.uint8)
    inn = np.vstack([interior, back, back])[: m["deck"] - m["top"]].copy()
    n = 4
    p = m["h"] / n
    for i in range(1, n + 1):
        y = round(i * p) - m["stand"]
        s = strip[: max(0, min(strip.shape[0], inn.shape[0] - y))]
        if not len(s):
            continue
        a = s[..., 3:4] / 255.0
        inn[y : y + len(s)] = (inn[y : y + len(s)] * (1 - a) + s[..., :3] * a).astype(np.uint8)
    wall[m["top"] : m["deck"], m["x0"] : m["x1"]] = inn
    a = frame[..., 3:4] / 255.0
    out = (wall * (1 - a) + frame[..., :3] * a).astype(np.uint8)
    cv2.imwrite(f"/tmp/{name}-prova.jpg", out)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    all_m = {}
    for fid, f in FORMATS.items():
        # one crop for all the woods (the same bookcase): the union of what each photo shows
        boxes = []
        for wood in WOODS:
            img = cv2.imread(str(SRC / f"{f['photo']}-{wood}.jpg"))
            ys, xs = np.where(cutout(img) > 0)
            boxes.append((xs.min(), xs.max(), ys.min(), ys.max(), img.shape))
        H0, W0 = boxes[0][4][:2]
        crop = (max(0, min(b[0] for b in boxes) - 3), min(W0, max(b[1] for b in boxes) + 4),
                max(0, min(b[2] for b in boxes) - 3), min(H0, max(b[3] for b in boxes) + 4))
        for wood in WOODS:
            all_m.setdefault(wood, {})
            build(fid, f, wood, all_m[wood], crop)
    assert all_m["noce"] == all_m["ciliegio"] == all_m["mogano"]
    # the geometry is the same in every wood: one set of measures per format
    print(json.dumps(all_m["noce"], indent=1, default=int))


if __name__ == "__main__":
    main()
