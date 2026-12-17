from PIL import Image, ImageDraw, ImageFilter
import math

S = 1024
def lerp(a, b, t): return tuple(int(a[i] + (b[i]-a[i])*t) for i in range(len(a)))

def draw_icon(size=1024, maskable=False):
    img = Image.new('RGBA', (S, S), (0,0,0,0))
    d = ImageDraw.Draw(img)
    # background gradient rounded square
    grad = Image.new('RGBA', (S, S), (0,0,0,0))
    gd = ImageDraw.Draw(grad)
    c1 = (13, 27, 58); c2 = (28, 68, 140)
    for y in range(S):
        for_t = y / (S - 1)
        gd.line([(0, y), (S, y)], fill=lerp(c1, c2, for_t))
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S-1, S-1], radius=228, fill=255)
    img.paste(grad, (0, 0), mask)

    # soft highlight circle top-left
    hl = Image.new('RGBA', (S, S), (0,0,0,0))
    ImageDraw.Draw(hl).ellipse([-260, -380, 640, 520], fill=(120, 170, 255, 34))
    img = Image.alpha_composite(img, Image.composite(hl, Image.new('RGBA',(S,S),(0,0,0,0)), mask))

    d = ImageDraw.Draw(img)
    # scale factor: maskable shrinks content into safe zone
    k = 0.78 if maskable else 1.0
    def P(x, y):
        return (S/2 + (x - S/2)*k, S/2 + (y - S/2)*k)
    def R(x0, y0, x1, y1):
        a = P(x0, y0); b = P(x1, y1)
        return [a[0], a[1], b[0], b[1]]

    # calendar card (white)
    card = [236, 286, 788, 800]
    d.rounded_rectangle(R(*card), radius=int(90*k), fill=(255,255,255,255))

    # blue top band clipped to card shape
    band_h = 150
    band = Image.new('RGBA', (S, S), (0,0,0,0))
    bd = ImageDraw.Draw(band)
    bd.rounded_rectangle(R(*card), radius=int(90*k), fill=(47, 107, 255, 255))
    bd.rectangle(R(card[0], card[1] + band_h, card[2], card[1] + band_h + 120), fill=(0,0,0,0))
    # square off bottom of band
    bd.rectangle(R(card[0], card[1] + band_h - 90, card[2], card[1] + band_h), fill=(47, 107, 255, 255))
    cardmask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(cardmask).rounded_rectangle(R(*card), radius=int(90*k), fill=255)
    # only keep band up to band bottom
    cut = Image.new('L', (S, S), 0)
    ImageDraw.Draw(cut).rectangle(R(card[0]-10, card[1]-10, card[2]+10, card[1]+band_h), fill=255)
    bm = Image.composite(cardmask, Image.new('L',(S,S),0), cut)
    img.paste(band, (0,0), Image.composite(bm, Image.new('L',(S,S),0), band.split()[3]))

    d = ImageDraw.Draw(img)
    # binder rings (white capsules) above the card
    for cx in (372, 652):
        rx0 = cx - 30; rx1 = cx + 30
        ry0 = 190; ry1 = 344
        a = P(rx0, ry0); b = P(rx1, ry1)
        d.rounded_rectangle([a[0], a[1], b[0], b[1]], radius=int(30*k), fill=(255,255,255,255))

    # clock circle inside body
    ccx, ccy, cr = 512, 590, 132
    a = P(ccx-cr, ccy-cr); b = P(ccx+cr, ccy+cr)
    d.ellipse([a[0], a[1], b[0], b[1]], fill=(29, 78, 216, 255))
    # clock hands (white)
    def hand(ang_deg, length, width):
        ang = math.radians(ang_deg - 90)
        c = P(ccx, ccy)
        ex = ccx + math.cos(ang)*length; ey = ccy + math.sin(ang)*length
        e = P(ex, ey)
        d.line([c, e], fill=(255,255,255,255), width=int(width*k))
        # rounded caps
        r = int(width*k/2)
        for (px,py) in (c, e):
            d.ellipse([px-r, py-r, px+r, py+r], fill=(255,255,255,255))
    hand(300, 78, 30)   # hour ~ 10 o'clock
    hand(65, 100, 26)   # minute ~ 2 o'clock
    c = P(ccx, ccy)
    rr = int(17*k)
    d.ellipse([c[0]-rr, c[1]-rr, c[0]+rr, c[1]+rr], fill=(29, 78, 216, 255))

    # small green check badge at bottom-right of card
    bx, by, br = 748, 770, 78
    a = P(bx-br-10, by-br-10); b = P(bx+br+10, by+br+10)
    d.ellipse([a[0], a[1], b[0], b[1]], fill=(255,255,255,255))
    a = P(bx-br, by-br); b = P(bx+br, by+br)
    d.ellipse([a[0], a[1], b[0], b[1]], fill=(16, 163, 112, 255))
    # check mark
    pts = [P(bx-34, by+2), P(bx-10, by+26), P(bx+36, by-24)]
    d.line(pts, fill=(255,255,255,255), width=int(20*k), joint='curve')
    r = int(10*k)
    for (px, py) in pts:
        d.ellipse([px-r, py-r, px+r, py+r], fill=(255,255,255,255))

    return img

base = draw_icon(1024, False)
mask = draw_icon(1024, True)
out = '/workspace/attendance/icons'
for name, size in [('icon-512.png', 512), ('icon-192.png', 192), ('apple-touch-icon.png', 180), ('icon-32.png', 32), ('icon-16.png', 16)]:
    base.resize((size, size), Image.LANCZOS).save(f'{out}/{name}')
mask.resize((512, 512), Image.LANCZOS).save(f'{out}/icon-512-maskable.png')
mask.resize((192, 192), Image.LANCZOS).save(f'{out}/icon-192-maskable.png')
print('icons done')
