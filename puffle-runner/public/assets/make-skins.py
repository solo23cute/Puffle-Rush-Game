"""Make the model skin pictures and colours from the two character sheets.

Run from this folder:  python make-skins.py

Each sheet holds 12 Puffles in a 4 x 3 grid (front view and back view). A model
is drawn with thousands of tiny dots through the whole body, so a picture of a
Puffle cannot show a face on it. The dots do take the picture's colours, so
each skin gets the colours of its Puffle: a picture of its body and a base
colour that the model is tinted with.
"""
from PIL import Image

SHEETS = ['ft.jpeg', 'bak.jpeg']  # front views first
COLS, ROWS = 4, 3
OUT = 512


def cell(col, row):
    im = Image.open(SHEETS[row // ROWS]).convert('RGB')
    r = row % ROWS
    w, h = im.size
    return im.crop((int(col * w / COLS), int(r * h / ROWS),
                    int((col + 1) * w / COLS), int((r + 1) * h / ROWS)))


def body(row, col):
    """The middle of the Puffle's body, brightened so the dots take its colour."""
    im = cell(col, row)
    w, h = im.size
    # The studio backdrop is grey; trimming to the middle keeps mostly fur.
    mid = im.crop((int(w * 0.38), int(h * 0.34), int(w * 0.62), int(h * 0.62)))
    mid = mid.resize((OUT, OUT), Image.LANCZOS)
    out = Image.new('RGB', (OUT, OUT))
    src = mid.load()
    dst = out.load()
    for y in range(OUT):
        for x in range(OUT):
            r, g, b = src[x, y]
            mx, mn = max(r, g, b), min(r, g, b)
            sat = (mx - mn) / mx if mx else 0
            # Grey studio light lifts the colours; give rich colours more pull.
            boost = 1.05 + 0.55 * sat
            dst[x, y] = (min(255, int(r * boost)), min(255, int(g * boost)),
                         min(255, int(b * boost)))
    return out


def base_colour(im):
    """The average colour of the strong pixels: the skin's main colour."""
    px = im.resize((64, 64)).load()
    r = g = b = n = 0
    for y in range(64):
        for x in range(64):
            p = px[x, y]
            mx, mn = max(p), min(p)
            if mx > 40 and (mx - mn) / mx > 0.22:
                r += p[0]; g += p[1]; b += p[2]; n += 1
    if not n:
        return (128, 128, 128)
    return (r // n, g // n, b // n)


# id: (row, column, what shows on the Puffle)
SKINS = {
    'galaxy': (0, 0, 'Galaxy: violet night sky with stars'),
    'lava': (0, 1, 'Lava: dark stone with orange cracks'),
    'gold': (0, 2, 'Gold: honey fur with a crown'),
    'neon': (3, 2, 'Neon: black with cyan lines'),
}

if __name__ == '__main__':
    for name, (row, col, note) in SKINS.items():
        im = body(row, col)
        im.save('model-%s.jpg' % name, quality=92)
        print(name, base_colour(im), note)
