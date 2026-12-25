"""部位ごとの質感の表。build.py が読み、画素ごとの質感(やわらかさ・ざらつき・金属)と毛の長さを焼く。
見せ方は mon3d_surface.js。

書き方: '部品名の正規表現=質感' を ; で並べる。上から順に見て、最初に当てはまったものを使う。
  質感@条件   その色の画素だけに使う(条件は PICK)。外れた画素は次の行へ回る
  fur:.04     毛の長さ(モデル単位。体高は約2)
  scale:.03   うろこ1枚の大きさ。書くと、うろこの凹凸とつやを1枚ずつ焼く(書かなければなめらか)
どれにも当たらない画素は skin。
"""
import re

import numpy as np

# やわらかさ(-1=布 / 0=ふつう / 1=毛)、ざらつき、金属
KIND = {
    'skin': (-.18, .60, 0), 'hide': (0, .52, 0), 'scale': (0, .30, 0), 'horn': (0, .30, 0),
    'fur': (1, .92, 0), 'hair': (.85, .42, 0), 'feather': (.55, .62, 0),
    'cloth': (-1, .90, 0), 'silk': (-.75, .46, 0), 'leather': (-.10, .46, 0),
    'metal': (0, .30, 1), 'dull': (0, .46, .85), 'gold': (0, .24, 1), 'paint': (0, .26, .25),
    'wet': (0, .14, 0), 'gem': (0, .10, .15), 'rock': (0, .93, 0), 'ice': (0, .16, .10), 'leaf': (-.15, .44, 0),
    'wood': (0, .74, 0), 'glow': (0, .80, 0),
}
FUR = .024


def hsv(c):
    mx, mn = c.max(1), c.min(1); d = mx - mn + 1e-9
    r, g, b = c.T
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    return h, d / (mx + 1e-9), mx


PICK = {
    'red': lambda h, s, v: ((h < .045) | (h > .90)) & (s > .45),
    'gold': lambda h, s, v: (h > .07) & (h < .19) & (s > .38) & (v > .35),
    'amber': lambda h, s, v: (h > .045) & (h < .19) & (s > .25) & (v > .35),
    'blue': lambda h, s, v: (h > .52) & (h < .72) & (s > .25),
    'purple': lambda h, s, v: (h > .70) & (h < .90) & (s > .18),
    'green': lambda h, s, v: (h > .20) & (h < .47) & (s > .25),
    'dark': lambda h, s, v: v < .30,
    'pale': lambda h, s, v: (s < .28) & (v > .60),
    'grey': lambda h, s, v: (s < .24) & (v > .22),
    'warm': lambda h, s, v: (h < .13) & (s > .15) & (v > .3),
}

HEADY = 'eyes?|lid=wet'
TABLE = {
    # ---- 素体 ----
    'fire': 'teeth|claw|spur|wingclaw|tailblade=horn; web|fin=leather; .*=hide@amber; .*=scale:.034',
    'rock': 'eyes=gem; .*=rock',
    'mocchi': 'eyes=wet; leaf=leaf; beak|jaw=horn; .*=skin',
    'suezo': 'eye=wet; tongue=wet; .*=leather',
    'warm': 'eyes=wet; tusk|horn=horn; jaw=hide; .*=scale',
    'narga': 'eyes=gem; teeth|claws|crest|rib|tailtip=horn; earfin|armfin=leather; .*=scale:.029',
    'leaf': 'tongue=wet; root|stalk=wood; .*=leaf',
    'zan': 'visor|blade|sickle|talon|claw=metal; joint|hinge=dull; .*=paint',
    'ark': 'halo|sprout|stalk|flower|wing|petal|tail=leaf; .*=fur:.022',
    'gorota': 'shell|crystal|helm|tail|ball=ice; claw=ice; eyes=wet; arm=ice@blue; body|ear=skin; head=skin; .*=skin',
    'god': 'mask|rays=gold; collar=gold@gold; .*=cloth',
    # ---- 探検の大型 ----
    'doromag': 'eyes=gem; horns|nails=horn; cone|plates=rock; head|jaw=horn@pale; .*=rock',
    'yukizna': 'eyes=gem; crown=ice; talon|beak=horn; .*=feather',
    'uneb': 'eyes=gem; fang=horn; plate=rock; moss=leaf; .*=horn',
    'shidara': 'eyes=gem; blade|spine=horn; wing=leaf; vine|flower=leaf; .*=leaf',
    'jelly': 'lamp|bead=glow; eyes=wet; .*=wet',
    'joker': 'blade|shaft=metal; jewel=gem; mask|nose=horn; collar|mantle|coat|cuff=gold@gold; .*=cloth',
    'fox': 'tail|ears|fluff=fur:.040; hair|bangs|locks=hair; lamp=silk; geta=wood; leaf=leaf; dress|collar|hem=cloth; arm|legs=cloth; .*=skin',
    'illumine': 'beads=gem; curl|ears=hair; hood|veil|dress|sleeve|ribbon=silk; .*=skin',
    'aqua': 'hair|mane=hair; tail|fin=scale; water|bubble|wrap=wet; .*=skin',
    'centaur': 'spear=metal@gold; spear=metal@grey; spear=wood; beak=horn; grip|free=scale; horse|lower=fur:.014; tufts|tail=fur:.034; torso|head=feather; .*=skin',
    'dullahan': 'plume=fur:.030; mantle=cloth; joints|waist=dull; .*=gold@gold; .*=metal',
    'spark': 'nose=wet; claws|teeth=horn; jaw=fur:.012; mane=fur:.060; tail=fur:.055; ears=fur:.024; head=fur:.022; .*=fur:.034',
    'phoenix': 'beak|claws|brow=horn; legs=scale; .*=feather',
    'hum': 'nose=wet; jaw=hide; hair|tail=fur:.040; ears=skin@red; ears=fur:.018; head=wet@dark; head=fur:.022; .*=fur:.030',
    'pixie': 'horn=horn; hair|fringe=hair; web|wingbone|tail=leather; head=skin; .*=fur:.026@red; .*=fur:.014',
    'ogre': 'horn=horn; club=wood; mane|curl|bang|cap=hair; collar|wrap=fur:.048; arm=fur:.034; .*=fur:.012@dark; .*=fur:.030@pale; .*=skin',
    # ---- SSRスキン ----
    'mocchi_ssr': 'glasses=gem; leaf=leaf; beak|jaw=horn; lock=gold@gold; lock=fur:.022; body=cloth@dark; .*=skin',
    'kintsugi_ssr': 'eyes=gem; .*=gold@gold; .*=rock',
    'suezo_ssr': 'eye|lid=wet; core=wet; fringe|mane=fur:.020; swords=metal@grey; swords|foot=leather; .*=cloth',
    'rock_ssr': 'badge|buttons|buckle=gold; visor|belt|strap=leather; geta=wood; lining=silk; coat|collar|cap|pants|elbow=cloth; sleeve=cloth; underhair|mane=fur:.045; forearm|fist=rock; .*=skin',
    'glacies_ssr': 'claw|teeth|spur=ice; web|fin=ice; .*=ice',
    'zod_ssr': 'eyes=gem; horn|stump|talons|toenails|teeth|winghook|scutes=horn; web=leather; tail=hide; head|jaw=fur:.014; .*=fur:.028',
    'iblees_ssr': 'face=silk; wool=fur:.050; horns=horn; plate|halo|moon=gold@gold; clown|moon|halo=gem; wing=feather; leg|arm=fur:.016; .*=fur:.016',
    'mordrea_ssr': 'eyes|spore.*=glow; king|duke|small|stalk=wet; moss|cape=fur:.020; .*=wood',
    'vitra_ssr': 'frame|halo|stalk=gold; spine=gold@gold; gem=gem; head=skin@pale; .*=gem',
    'zeus_ssr': 'mask|eyes|rays=gold; beard=hair; collar=gold; .*=silk',
    'leaf_ssr': 'eye|reactor|laser=gem; sail=leather; port|exhaust|wire=dull; .*=gold@gold; .*=metal',
    'zan_ssr': 'plate|swords=metal@grey; swords=leather; fringe|locks=hair; face=skin; band|mask|coat|scarf|tails|obi|tie|hakama|gaiter|tabi=cloth; .*=skin',
    'narga_ssr': 'sensors|core=gem; feelers|joints|links|elbows|knees|hinges=dull; .*=paint',
    'tamamo_ssr': 'tail|fox=fur:.042; ruff|ears=fur:.030; hair|bangs|fringe|locks=hair; crown=gold@gold; lamp|fire=gem; dress|hem|sleeve|cuff|legs=cloth; .*=skin',
    'oki_ssr': 'horse|lower=fur:.014; spear=metal@grey; spear=metal@gold; spear=wood; armor|shoulder|central=metal; cuff_=metal; skirt|cape|cover=cloth; beak=horn; hair|beard|tail|tuft|pinion=hair; crown=gold@gold; .*=skin',
    'warm_ssr': 'eyes|laser=gem; ports|hitch|intake|claw|stinger|horn=metal; .*=paint',
    'metag_ssr': 'mask|chestplate|spineplate|pauldron|gauntlet|knives|collar|pipes=metal; missile|orca=paint; eyes=gem; talons|handclaws|fangs|jawfangs|horns=horn; wing=leather; jaw|gums|tongue|mouth=wet; .*=scale:.033',
    'phoenix_ssr': 'beak|claws|brow|crest=horn; legs=scale; .*=feather',
    'aqua_ssr': 'hair|bang|mane|side|rim=hair; tail|fin=scale; bodice|belt|dress|puff|sleeve=cloth; .*=skin',
    'joker_ssr': 'mask|diadem=gold@gold; mask=horn; staff|talons=gold@gold; staff=wood; locks=hair; ruff|silk|drape=silk; gown|train|tails|wrap|sleeve|cuff|cap=silk; .*=skin',
    'persephone_ssr': 'trident|crown|plate=gold; crystal|coral|pearl|stone|sphere|sea|spray|stream|jelly|thread=wet; skirt|petal|ribbon|body=silk; veil|cap=hair; .*=skin',
    'ganon_ssr': 'medal|clasp|cuirass|horn|finial=gold@gold; crystal=gem; beak|claws|mask=horn; legs|tails=scale; .*=feather',
    'guts_ssr': 'blade|knife|spikes|sprites|chain=metal; breast|shin|knees|pad|brace|swordbrace|boots?|fist=metal@grey; breast|pad|knees=gold@gold; hair=hair; head=skin; cape|collar|ties|grip|padding|sleeve|legs|swordarm=cloth; .*=leather',
    'guts_ssr_awake': 'cape|cowl|collar|ties|grip|mantle=cloth; mask|fangs|horns=metal; padding|neck|joint=leather; .*=metal',
    'garurumon_ssr': 'nose|gums=wet; claws|fangs=horn; plate=fur:.034; mane|fan|bib|ruff=fur:.055; tail=fur:.040; head|jaws|lower=fur:.014; .*=fur:.030',
    'hum_ssr': 'band|crest=gold; coat|sleeve=gold@gold; coat|sleeve|tassel=silk; collar=silk; rope=cloth; mallet|shaft=wood; nose=wet; hair=hair; ears|body|tail|paw|head=fur:.024; .*=skin',
    'choco_ssr': 'star|clasp|bell|charm=gold; horn=horn; hair|fringe|cap|side|curl|wisp=hair; wing|cover|plume=feather; ruff|cuff=fur:.034; dress|skirt|ribbon|wrist=silk; legs=leather@red; .*=skin',
    'satsuki_ssr': 'horn=horn; mane|pony|fringe|cap=hair; ribbon|tie=silk; tunic|collar|pleats|left|right|cuff|legs=cloth; legs=skin@warm; loafers=wet; rock|plates=rock; talon=horn; amber=gem; .*=skin',
    'satsuki_ssr_awake': 'horn=horn; mane|pony|fringe|cap=hair; ribbon|knot|trim=silk; tunic|pleats=cloth; rock|plates=rock; talon=horn; amber=gem; .*=skin',
    'tsukasa_ssr': 'leg=cloth; skirt|shirt=cloth; bow=silk; cardigan|sleeve=fur:.012; head|hand=skin; hair|fringe=hair; wing|membrane|tail=leather; .*=skin',
}
# 探検の村の人(species/_folk.py)。役が違っても部品名は同じ
FOLK = 'head|hand=skin; hair|beard=hair; leg=leather@dark; hat=metal@grey; tool=metal@grey; tool|basket=wood; fruit=skin; .*=cloth'
TABLE.update({f'folk_{r}': FOLK for r in ('smith', 'guard', 'merchant', 'elder', 'farmer', 'villager', 'sweeper', 'child')})


def rules(name):
    out = []
    for r in filter(None, (x.strip() for x in TABLE.get(name, '').split(';'))):
        k, v = r.split('=', 1); v, _, pick = v.partition('@'); kind, _, ln = v.partition(':')
        out.append((re.compile(f'(?:{k})'), kind, float(ln or FUR), pick))
    return out


def is_scale(name, part, col):
    """うろこの質感になる画素"""
    left = np.ones(len(col), bool); q = hsv(np.clip(col, 0, 1))
    for rx, kind, _, pick in rules(name):
        if not rx.match(part): continue
        m = left & PICK[pick](*q) if pick else left
        if kind == 'scale': return m
        left &= ~m
    return ~np.ones(len(col), bool)


def of_pixels(name, part, col, rough):
    """画素ごとの (やわらかさ 0〜1 / ざらつき / 金属)。元のざらつきの濃淡は残す"""
    n = len(col); out = np.tile(KIND['skin'], (n, 1)).astype(float); left = np.ones(n, bool); q = hsv(np.clip(col, 0, 1))
    for rx, kind, _, pick in rules(name):
        if not rx.match(part): continue
        m = left & PICK[pick](*q) if pick else left
        out[m] = KIND[kind]; left &= ~m
        if not left.any(): break
    r = np.clip(out[:, 1] + (rough - np.median(rough)) * .5, .06, 1)
    return np.c_[out[:, 0] * .5 + .5, r, out[:, 2]]


def scale_size(name, part):
    """うろこを焼く部品なら1枚の大きさ、焼かなければ 0"""
    for r in TABLE.get(name, '').split(';'):
        k, v = r.strip().split('=', 1); v = v.partition('@')[0]
        if v.startswith('scale:') and re.match(f'(?:{k})', part): return float(v[6:])
        if '@' not in r and re.match(f'(?:{k})', part): return 0.
    return 0.


def fur_len(name, part):
    """部品の毛の長さ。毛でなければ 0(毛と肌が混ざる部品は、画素のやわらかさで毛を出し分ける)"""
    ls = [ln for rx, kind, ln, _ in rules(name) if rx.match(part) and kind == 'fur']
    first = next((k for rx, k, _, p in rules(name) if rx.match(part) and not p), 'skin')
    return max(ls) if ls and (first == 'fur' or any(rx.match(part) and k == 'fur' and p for rx, k, _, p in rules(name))) else 0.


# 頭と一続きの形に描いてある目と口の場所(左右 x・高さ z。正面だけ)と、毛を短くする半径
FACE = {'hum': [(.103, 1.121, .045)], 'spark': [(.175, 1.655, .075)], 'ark': [(.238, 1.266, .085), (0, 1.20, .05)]}


def near_face(name, V, solid):
    """目・鼻・口の近くでは毛を短くする(顔が毛で隠れない)"""
    k = np.ones(len(V))
    for x, z, r in FACE.get(name, ()):
        d = np.hypot(np.abs(V[:, 0]) - x, V[:, 2] - z) + (V[:, 1] > 0); k = np.minimum(k, np.clip((d - r) / .07, 0, 1))
    if solid:
        from scipy.spatial import cKDTree
        k = np.minimum(k, np.clip((cKDTree(np.vstack(solid)).query(V)[0] - .012) / .08, 0, 1))
    return k
