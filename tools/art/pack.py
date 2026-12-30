"""Turn the raw drawings into the small files the page loads.

    python tools/art/pack.py            everything
    python tools/art/pack.py sprites    one part: sprites, glow, tail, places, story

Reads art/raw, writes web/art. Sprite sheets are drawn on flat green, which is keyed out here.
Where a frame's feet, neck and tail are is in web/js/poses.js, read off the drawings by eye.
"""
import concurrent.futures, hashlib, json, os, pickle, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
RAW, OUT = os.path.join(ROOT, 'art/raw'), os.path.join(ROOT, 'web/art')

# sheet: (columns, rows, height of a cell in the atlas, frame names; None is left out)
SHEETS = {
    'hero-run': (3, 2, 256, ['run1', 'run2', 'run3', 'run4', 'run5', 'run6']),
    'hero-air': (3, 2, 256, ['leap', 'apex', 'fall', 'dash', 'cling', 'flip']),
    'hero-strike': (3, 2, 256, ['wind', 'swipe', 'follow', 'up', 'down', 'hurt']),
    'hero-rest': (3, 2, 256, ['idle1', 'idle2', 'look', 'mend', 'sit', 'off']),
    'hero-water': (3, 2, 256, ['swim1', 'swim2', 'tread', 'tuck', None, 'push']),
    # These have no eyes: js/body.js draws them in the colour that fits how it feels.
    'hero-weary': (3, 2, 256, ['weary1', 'weary2', 'limp1', 'limp2', 'sink', 'rise']),
    'foe-crawler': (2, 2, 220, ['crawl1', 'crawl2', 'coil', 'charge']),
    'foe-wisp': (2, 2, 256, ['wisp1', 'wisp2', 'angry', 'dive']),
    'foe-sentry': (2, 2, 256, ['asleep', 'awake', 'aim', 'recoil']),
    'foe-warden': (3, 2, 512, ['guard', 'crouch', 'midair', 'slam', 'rush', 'kneel']),
    'foe-moth': (2, 2, 220, ['moth1', 'moth2', 'moth3', 'mothOh']),
    'foe-roller': (2, 2, 220, ['roll0', 'dizzy', 'ball1', 'ball2']),
    'foe-stoker': (3, 2, 400, ['stoker', 'stokeWind', 'stokeBall', 'stokeIn', 'stokeOut', 'stokeSit']),
    'npc-lokero': (2, 2, 330, ['lokero', 'lokeroHi', 'lokeroSort', 'lokeroYay']),
    'props': (4, 2, 256, [None, None, 'claws', 'dashgem', None, 'page', 'cell', 'lantern']),
    'props-2': (4, 2, 256, ['stamp4', 'stamp5', 'stamp6', 'envelope', 'coal', 'oldFox', 'oldFoxHi', 'grate']),
    'props-3': (4, 2, 230, [None, None, 'wreck', 'nut', 'mapItem', 'oil', 'coil2', 'nuts']),
    'props-4': (3, 2, 256, ['tape0', 'tape1', 'eye0', 'eye1', 'chart', 'crayon']),
    'props-5': (3, 2, 330, ['station0', 'station1', 'bed', 'wheel0', 'wheel1', 'can']),
    'props-6': (3, 2, 200, ['sticker0', 'sticker1', 'sticker2', 'sticker3', 'sticker4', 'sticker5']),
    'props-7': (2, 2, 230, ['stamper', 'stamped', 'capsule', 'postmark']),
    'flare-2': (1, 1, 330, ['flare']),
    'kiosk': (1, 1, 560, ['kiosk']),
    'doors': (3, 2, 330, ['shutterA', 'shutterB', 'shutterEye', 'furnaceDoor', 'gate', 'bulkhead']),
    'hatches': (2, 2, 280, ['hatchA', 'hatchB', 'hatchGate', 'hatchFurnace']),
    'props-9': (3, 2, 230, ['button0', 'button1', 'seed', 'flapBox', 'strip', 'plaque']),
    'foe-doorman': (3, 2, 300, ['door1', None, 'doorWind', 'doorSlam', 'doorOpen', 'doorTurn']),
    'foe-carrier': (3, 2, 240, ['carry1', 'carry2', 'carryWind', 'carryLeap', 'carryOpen', 'carryHusk']),
    'foe-mite': (2, 2, 130, ['mite1', 'mite2', 'miteHop', 'miteTumble']),
    # The night shift stands exactly as its daytime self does. Its names end in X.
    'night-crawler': (2, 2, 220, ['crawl1X', 'crawl2X', 'coilX', 'chargeX']),
    'night-wisp': (2, 2, 256, ['wisp1X', 'wisp2X', 'angryX', 'diveX']),
    'night-sentry': (2, 2, 256, ['asleepX', 'awakeX', 'aimX', 'recoilX']),
    'night-roller': (2, 2, 220, ['roll0X', 'dizzyX', 'ball1X', 'ball2X']),
    'night-doorman': (3, 2, 300, ['door1X', None, 'doorWindX', 'doorSlamX', 'doorOpenX', 'doorTurnX']),
    'night-stamper': (2, 2, 230, ['stamperX', 'stampedX', None, None]),
    'night-carrier': (3, 2, 240, ['carry1X', 'carry2X', 'carryWindX', 'carryLeapX', 'carryOpenX', 'carryHuskX']),
    'night-mite': (2, 2, 130, ['mite1X', 'mite2X', 'miteHopX', 'miteTumbleX']),
    'props-10': (3, 2, 256, ['valve0', 'valve1', 'clock0', 'clock1', 'diver', 'card']),
    'props-11': (3, 2, 230, ['crack0', 'crack1', 'airdial', 'deckchair', 'teacup', 'suitcase']),
    'foe-eel': (3, 2, 210, ['eel1', 'eel2', 'eel3', 'eelCoil', 'eelZap', 'eelLimp']),
    'npc-tuuli': (3, 2, 300, ['tuuli', 'tuuliTalk', 'tuuliLaugh', 'tuuliLamp', 'tuuliYawn', 'tuuliWave']),
    'props-12': (3, 2, 300, ['podShut', 'podOpen', 'mainspring', 'oilcan', 'bell', 'nightlight']),
    'props-13': (3, 2, 200, ['tray', 'cushion', 'seat', 'lid', 'whistle', 'dyes']),
    'props-14': (3, 2, 230, ['ember', 'mothlamp', 'book', 'zapper', 'tubesign']),
    'props-15': (3, 1, 256, [None, None, 'lastbulb']),
    'props-18': (3, 1, 300, ['tank0', 'tank1', None]),
    'props-19': (3, 1, 230, ['purse', 'drop', 'plate']),
    'props-20': (3, 2, 330, ['pile', 'fallen', None, 'dentedCan', 'pillow', None]),
    # Courier 17 stands exactly as Kipinä does. Its names begin with old.
    'old-run': (3, 2, 256, ['oldRun1', 'oldRun2', 'oldRun3', 'oldRun4', 'oldRun5', 'oldRun6']),
    'old-air': (3, 2, 256, ['oldLeap', 'oldApex', 'oldFall', 'oldDash', 'oldCling', 'oldFlip']),
    'old-strike': (3, 2, 256, ['oldWind', 'oldSwipe', 'oldFollow', 'oldUp', 'oldDown', 'oldHurt']),
    'old-rest': (3, 2, 256, ['oldIdle1', 'oldIdle2', 'oldLook', None, 'oldSit', 'oldOff']),
    'props-17': (3, 1, 340, ['stop0', 'stop1', 'stop2']),
    'foe-curfew': (2, 2, 330, ['curfew', 'curfewSees', 'curfewRuns', 'curfewZzz']),
    'meter-bulbs': (2, 1, 190, ['bulb1', 'bulb0']),
    'meter-ring': (1, 1, 170, ['ring']),
    'meter-boss': (1, 1, 330, ['gauge']),
    'brass-nose': (1, 1, 330, ['nose']),
    'plants': (4, 4, 230, [f'plant{kind}{step}' for kind in range(4) for step in range(1, 5)]),
}


def key_out(im):
    """Green to transparent, with the green spill taken out of soft edges."""
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    excess = g - np.maximum(r, b)
    alpha = 1 - np.clip((excess - 24) / 150, 0, 1)
    alpha[alpha < 0.06] = 0
    safe = np.maximum(alpha, 0.05)[..., None]
    c = (a - (1 - alpha[..., None]) * np.array([0, 255, 0], np.float32)) / safe
    c[..., 1] = np.minimum(c[..., 1], np.maximum(c[..., 0], c[..., 2]))
    c = np.clip(c, 0, 255)
    return np.dstack([c * alpha[..., None], alpha * 255])  # premultiplied


# Lamps drawn with a soft halo, which keeps some of the green behind it.
LAMPLIT = {'station1', 'wheel1', 'nightlight', 'mothlamp', 'lastbulb'}
# Shown so small that they need a thicker outline, and no halo.
METERS = {'bulb1', 'bulb0', 'ring', 'gauge'}


def amber(im):
    """Give the see-through light round a lamp the colour of lamplight."""
    a = np.asarray(im).astype(np.float32).copy()
    r, g, b, alpha = (a[..., i] for i in range(4))
    halo = (alpha < 245) & (a[..., :3].max(2) - a[..., :3].min(2) > 22) | (g > r - 6) & (g > b + 50)
    light = np.maximum(r, g)
    a[halo, 0], a[halo, 1], a[halo, 2] = light[halo], light[halo] * 0.74, light[halo] * 0.36
    return Image.fromarray(a.round().astype(np.uint8), 'RGBA')


def shrink(pm, size):
    """Scale premultiplied pixels, then undo the premultiplication."""
    planes = [Image.fromarray(pm[..., i]).resize(size, Image.LANCZOS) for i in range(4)]
    p = np.dstack([np.asarray(x) for x in planes])
    alpha = np.clip(p[..., 3:4], 0, 255)
    rgb = np.where(alpha > 1, p[..., :3] * 255 / np.maximum(alpha, 1), 0)
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha]).round().astype(np.uint8), 'RGBA')


def inked(im, by):
    """The same picture with a line of ink of this many pixels round it."""
    pad = round(by) + 3
    big = Image.new('RGBA', (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
    big.paste(im, (pad, pad))
    far = ndimage.distance_transform_edt(np.asarray(big)[..., 3] < 128)
    ink = Image.new('RGBA', big.size, (10, 12, 21, 0))
    ink.putalpha(Image.fromarray((np.clip(by + 1 - far, 0, 1) * 255).astype(np.uint8)))
    ink.alpha_composite(big)
    return ink, pad


def cells(sheet):
    """The frames of one sheet, trimmed: name, picture, where it sat in its cell, the size of the cell."""
    cols, rows, high, names = SHEETS[sheet]
    pieces = []
    im = Image.open(os.path.join(RAW, sheet + '.jpg'))
    pm = key_out(im)
    ch, cw = im.height / rows, im.width / cols
    k = high / ch
    # A pose may reach into the next cell, so cut by connected shape: each shape belongs to
    # the cell its middle is in.
    labels, count = ndimage.label(pm[..., 3] > 20)
    middles = ndimage.center_of_mass(pm[..., 3], labels, range(1, count + 1))
    home = np.zeros(count + 1, int) - 1
    for n, (my, mx) in enumerate(middles):
        home[n + 1] = min(int(my // ch), rows - 1) * cols + min(int(mx // cw), cols - 1)
    owner = home[labels]
    # Soft edges fall outside every shape, so they go with the shape next to them.
    near = ndimage.distance_transform_edt(labels == 0, return_distances=False, return_indices=True)
    owner = owner[near[0], near[1]]
    for i, name in enumerate(names):
        if not name: continue
        here = owner == i
        seen = here & (pm[..., 3] > 20)
        rows_used = np.where(seen.any(1))[0]
        cols_used = np.where(seen.any(0))[0]
        y0, y1 = max(rows_used[0] - 6, 0), min(rows_used[-1] + 7, im.height)
        x0, x1 = max(cols_used[0] - 6, 0), min(cols_used[-1] + 7, im.width)
        size = (round((x1 - x0) * k), round((y1 - y0) * k))
        small = shrink(pm[y0:y1, x0:x1] * here[y0:y1, x0:x1, None], size)
        if name in LAMPLIT: small = amber(small)
        at = (round((x0 - (i % cols) * cw) * k), round((y0 - (i // cols) * ch) * k))
        if name in METERS:
            hard = np.asarray(small).copy()
            hard[hard[..., 3] < 235, 3] = 0
            small, pad = inked(Image.fromarray(hard, 'RGBA'), 4)
            at = (at[0] - pad, at[1] - pad)
        pieces.append((name, small, at, (round(cw * k), high)))
    return pieces


def kept(sheet):
    """Cutting takes a second or two a sheet, so what has not changed is kept in out/cells."""
    raw = os.path.join(RAW, sheet + '.jpg')
    with open(__file__, 'rb') as f: tools = f.read().split(b'SHEETS = {')[1].split(b'\n}\n', 1)[1]
    key = hashlib.sha1(repr((os.stat(raw).st_mtime_ns, SHEETS[sheet])).encode() + tools).hexdigest()
    path = os.path.join(ROOT, 'out/cells', sheet + '.pickle')
    if os.path.exists(path):
        with open(path, 'rb') as f: was, pieces = pickle.load(f)
        if was == key: return pieces
    pieces = cells(sheet)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f: pickle.dump((key, pieces), f)
    return pieces


def sprites():
    """One atlas: every frame trimmed, with where it came from in its cell."""
    frames = {}
    with concurrent.futures.ProcessPoolExecutor(3) as pool:
        pieces = [p for sheet in pool.map(kept, SHEETS) for p in sheet]
    pieces.sort(key=lambda p: -p[1].height)
    W, x, y, row = 3072, 0, 0, 0  # some phones take no picture over 4096 either way
    spots = []
    for name, im, box, size in pieces:
        if x + im.width + 4 > W:
            x, y, row = 0, y + row + 4, 0
        spots.append((name, im, box, size, x, y))
        x += im.width + 4
        row = max(row, im.height)
    atlas = Image.new('RGBA', (W, y + row), (0, 0, 0, 0))
    for name, im, box, size, x, y in spots:
        atlas.paste(im, (x, y))
        # x, y, w, h in the atlas, then the trimmed offset inside a cell of this size
        frames[name] = [x, y, im.width, im.height, box[0], box[1], size[0], size[1]]
    atlas.save(os.path.join(OUT, 'sprites.webp'), quality=90, method=6)
    # A script rather than JSON, so that the page also works straight from a folder.
    with open(os.path.join(ROOT, 'web/js/atlas.js'), 'w', newline='\n') as f:
        f.write('// Written by tools/art/pack.py. name: [x, y, w, h] in art/sprites.webp, then where that\n')
        f.write('// trimmed picture sits inside its cell, and the size of the cell.\n')
        f.write("'use strict';\nK.ATLAS = {\n")
        for name in sorted(frames):
            f.write(f'  {name}: {json.dumps(frames[name])},\n')
        f.write('};\n')
    print('atlas', atlas.size, len(frames), 'frames')
    glow()


def glow():
    """What shines in the drawings of the machines, cut out of the atlas: their eyes and lamps as they are, and
    everything red in the blue of a machine without orders. The page cannot do this by itself, since a browser
    does not let it look at its own pictures when it is opened from a folder."""
    sheet = np.asarray(Image.open(os.path.join(OUT, 'sprites.webp')).convert('RGBA')).astype(np.int32)
    path = os.path.join(ROOT, 'web/js/atlas.js')
    text = open(path, encoding='utf8').read().split('// What shines')[0]
    where = {m[1]: json.loads(m[2]) for m in re.finditer(r'^  (\w+): (\[.*?\]),$', text, re.M)}
    machines = [n for s, v in SHEETS.items() if s.startswith(('foe-', 'night-')) and s != 'foe-moth' for n in v[3] if n] + ['stamper', 'stamped']
    pieces = []
    for name in dict.fromkeys(machines):
        x, y, w, h = where[name][:4]
        px = sheet[y:y + h, x:x + w]
        r, g, b, a = (px[..., i] for i in range(4))
        shines = (a > 0) & (((r > 200) & (g < r * .5) & (b < r * .5)) | ((r > 238) & (g > 120) & (b < 130)) | ((b > 215) & (g > 190) & (r < 190)))
        # Red light, but not copper and rust. The pale middle of a light has red on both sides of it.
        red = (a > 0) & (r > 130) & (g < r * .46) & (b < r * .46) & (abs(g - b) < r * .2)
        side = lambda axis, way: ndimage.maximum_filter1d(red.astype(np.uint8), 33, axis=axis, origin=way * 16, mode='constant') > 0
        between = (side(1, 1) & side(1, -1)) | (side(0, 1) & side(0, -1))
        change = red | ((a > 0) & (r > 170) & (g < r * .86) & (abs(g - b) < 56) & between)
        blue = np.stack([g * .7, np.minimum(255, r * .62 + g * .35), np.minimum(255, r * 1.06), a], -1)
        for kind, mask, colour in (('eyes', shines, px), ('calm', change, blue)):
            if mask.sum() < 6: continue
            ys, xs = np.where(mask)
            x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
            cut = np.where(mask[..., None], colour, 0)[y0:y1, x0:x1].astype(np.uint8)
            pieces.append((kind, name, Image.fromarray(cut, 'RGBA'), int(x0), int(y0)))
    pieces.sort(key=lambda p: -p[2].height)
    W, x, y, row = 1024, 0, 0, 0
    spots = {'eyes': {}, 'calm': {}}
    for kind, name, im, dx, dy in pieces:
        if x + im.width + 2 > W: x, y, row = 0, y + row + 2, 0
        spots[kind][name] = [x, y, im.width, im.height, dx, dy]
        x += im.width + 2
        row = max(row, im.height)
    atlas = Image.new('RGBA', (W, y + row), (0, 0, 0, 0))
    for kind, name, im, _, _ in pieces: atlas.paste(im, tuple(spots[kind][name][:2]))
    atlas.save(os.path.join(OUT, 'glow.webp'), quality=90, method=6)
    with open(path, 'w', newline='\n') as f:
        f.write(text)
        f.write('// What shines in the drawings of the machines: [x, y, w, h] in art/glow.webp, then where in the drawing.\n')
        for kind, all in spots.items():
            f.write(f'K.{"SHINES" if kind == "eyes" else "CALMED"} = {{\n')
            for name in sorted(all): f.write(f'  {name}: {json.dumps(all[name])},\n')
            f.write('};\n')
    print('glow', atlas.size, len(pieces), 'pieces')


def tail():
    """The straight tail, which js/fox.js bends. It is drawn small, so it gets a thicker outline."""
    pm = key_out(Image.open(os.path.join(RAW, 'tail.jpg')))
    ys, xs = np.where(pm[..., 3] > 60)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    wide, high = 420, round(420 * (y1 - y0) / (x1 - x0))
    im = shrink(pm[y0:y1, x0:x1], (wide, high))
    pad = 10
    big = Image.new('RGBA', (wide + pad, high + pad * 2), (0, 0, 0, 0))
    big.paste(im, (0, pad))
    far = ndimage.distance_transform_edt(np.asarray(big)[..., 3] < 128)
    edge = (np.clip(pad - 1 - far, 0, 1) * 255).astype(np.uint8)
    ink = Image.new('RGBA', big.size, (10, 12, 21, 0))
    ink.putalpha(Image.fromarray(edge))
    ink.alpha_composite(big)
    ink.save(os.path.join(OUT, 'tail.webp'), quality=92, method=6)
    print('tail', ink.size)


# The big sound word goes in the top right corner, so what matters has to be on the left.
MIRRORED = {'get-diver'}


def outside(im):
    """The foxes in the dark of end-red. The model drew about thirty-five of them, as small as stickers. The story
    says seventy-eight eyes, so they are counted out here: one in front, four behind it, and then all the others."""
    k = im.width / 2720
    a = np.asarray(im).astype(np.float32)
    # First they go out, and leave the black that is around them.
    x0, x1, y0, y1 = (round(v * k) for v in (2062, 2672, 280, 560))
    a[y0:y1, x0:x1] = np.median(a[y1:y1 + round(120 * k), x0:x1].reshape(-1, 3), axis=0)
    im = Image.fromarray(a.astype(np.uint8))
    big = 4
    heads = Image.new('L', (im.width * big, im.height * big))
    eyes = Image.new('L', heads.size)
    h, e = ImageDraw.Draw(heads), ImageDraw.Draw(eyes)
    # How many, where the first and the last of the row stand, how high, and how large.
    for n, left, right, y, r in [(12, 2110, 2660, 330, 17), (11, 2125, 2645, 405, 20), (11, 2115, 2655, 492, 23), (4, 2190, 2580, 620, 33), (1, 2385, 2385, 800, 52)]:
        for i in range(n):
            x = left + (right - left) * (i / (n - 1) if n > 1 else 0)
            q = lambda *v: [c * k * big for c in v]
            h.rounded_rectangle(q(x - r * 0.52, y + r * 0.4, x + r * 0.52, y + r * 2.1), q(r * 0.4)[0], fill=105)
            h.ellipse(q(x - r, y - r * 0.8, x + r, y + r * 0.8), fill=215)
            for side in (-1, 1): h.polygon(q(x + side * r * 0.95, y - r * 0.2, x + side * r * 0.85, y - r * 1.7, x + side * r * 0.15, y - r * 0.7), fill=215)
            for side in (-1, 1): e.ellipse(q(x + side * r * 0.42 - r * 0.2, y - r * 0.24, x + side * r * 0.42 + r * 0.2, y + r * 0.24), fill=255)
    heads, eyes = (np.asarray(m.resize(im.size, Image.LANCZOS)).astype(np.float32)[..., None] / 255 for m in (heads, eyes))
    glow = np.asarray(Image.fromarray((eyes[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(13 * k))).astype(np.float32)[..., None] / 255
    a = np.asarray(im).astype(np.float32)
    a = a * (1 - heads * 0.9) + np.float32([20, 25, 38]) * heads * 0.9
    a = a + np.float32([255, 30, 20]) * glow * 1.5
    a = a * (1 - eyes) + np.float32([255, 58, 44]) * eyes
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def small(name, wide, quality=80, soften=0):
    im = Image.open(os.path.join(RAW, name + '.jpg')).convert('RGB')
    if name == 'end-red': im = outside(im)
    if name in MIRRORED: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if im.width > wide:
        im = im.resize((wide, round(im.height * wide / im.width)), Image.LANCZOS)
    if soften:
        im = im.filter(ImageFilter.GaussianBlur(soften))
    path = os.path.join(OUT, name + '.webp')
    im.save(path, quality=quality, method=6)
    print(name, im.size, os.path.getsize(path) // 1024, 'KB')


def places():
    for f in sorted(os.listdir(RAW)):
        if f.startswith('bg-'): small(f[:-4], 1120 if any(tall in f for tall in ('spine', 'chimney', 'memory')) else 1920, 78, 1.4)  # softer than the foreground
        if f.startswith('wall-'): small(f[:-4], 768, 80)


# Drawn again with everybody in the right size: the file with a b at the end of its name is the one in use.
# The foxes of end-39 came home laughing. Now they stand outside, in end-red.
AGAIN = {'page-1', 'page-2', 'page-5', 'end-3', 'end-letter', 'end-39', 'end-window'}


def story():
    for f in sorted(os.listdir(RAW)):
        name = f[:-4]
        if name in AGAIN: continue
        if name.startswith(('intro-', 'get-', 'end-')) or name in ('title-art', 'boss', 'boss-stoker', 'shop'): small(name, 1600, 80)
        if name.startswith('page-'): small(name, 1200, 80)
        if name.startswith('choose-'): small(name, 900, 80)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    parts = {'sprites': sprites, 'glow': glow, 'tail': tail, 'places': places, 'story': story}
    for part in sys.argv[1:] or parts:
        parts[part]()
