#!/usr/bin/env python3
"""新しいモンスター・SSRスキンを、設定ファイル1枚から最後まで作る。

  python3 tools/newmon.py new kaze --like fox --name カゼ        設定と設計図のひな形を作る(素体)
  python3 tools/newmon.py new kaze_ssr --of zan --like zan --name 風神   同じくSSRスキン
  python3 tools/newmon.py kaze                どこまで済んだかと、次にやることを見る
  python3 tools/newmon.py kaze model          1工程だけ(複数並べてよい)
  python3 tools/newmon.py kaze all            残りを順に全部
  python3 tools/newmon.py kaze code --dry-run 登録で入る行を見るだけ
  python3 tools/newmon.py kaze revert         登録した行をすべて取り消す

工程(この順): model 3Dを作って動きを並べる → stills アイコン・立ち絵・歩き → code 登録(release の日まで出ない)
             → moves 技のコマ → check 点検 → promo 告知の絵と投稿文 → sheet 見せる1枚
設定は tools/mon3d/specs/<id>.json(項目の説明は同じ場所の README.md)、形は tools/mon3d/species/<id>.py。
絵の出力先は --out(既定 shots/newmon/<id>)。まだ登録していない間は、ゲームのどこにも出ない。
"""
import argparse, json, os, re, subprocess, sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]; sys.path.insert(0, str(ROOT / 'tools'))
import monster_code as MC, monster_spec as MS  # noqa: E402
from monster_spec import js_str, js_value, js_move  # noqa: E402

SPECS, SPECIES = ROOT / 'tools/mon3d/specs', ROOT / 'tools/mon3d/species'
STEPS = ('model', 'stills', 'code', 'moves', 'check', 'promo', 'sheet')
FILES = ('data.js', 'ui.js', 'mon3d.js')
read = lambda f: (ROOT / f).read_text(encoding='utf-8')
rel = lambda p: os.path.relpath(p, ROOT)


def run(*cmd, quiet=False):
    """外の道具を呼ぶ。落ちたら止める"""
    r = subprocess.run([str(c) for c in cmd], cwd=ROOT, capture_output=True, text=True)
    if not quiet or r.returncode: print('\n'.join('    ' + x for x in (r.stdout + r.stderr).strip().split('\n')[-14:]))
    if r.returncode: raise SystemExit(f'× 失敗: {" ".join(str(c) for c in cmd[:4])}')
    return r.stdout


class Mon:
    """設定ファイル1枚ぶん。素体とSSRスキンの違いはここで吸収する"""
    def __init__(s, id_, out=None):
        s.id, s.path = id_, SPECS / f'{id_}.json'
        if not s.path.exists(): raise SystemExit(f'設定がありません: {rel(s.path)}(先に new で作る)')
        s.d = d = json.loads(s.path.read_text(encoding='utf-8'))
        s.ssr = bool(d.get('of')); s.element = d['of'] if s.ssr else id_; s.name = d['name']; s.release = d.get('release')
        s.out = Path(out) if out else ROOT / 'shots/newmon' / id_
        s.player = d.get('player') or (id_[:-4] + '_player_ssr' if id_.endswith('_ssr') else id_ + '_player')
        s.mark = f'/*@{id_}*/'

    def validate(s):
        """登録の前に、書き忘れと決まり違反を全部まとめて出す"""
        d, bad = s.d, []; data = read('data.js')
        if 'TODO' in json.dumps(d, ensure_ascii=False): bad.append('TODO のままの項目があります: ' + ', '.join(k for k, v in d.items() if 'TODO' in json.dumps(v, ensure_ascii=False)))
        if not re.fullmatch(r'[a-z][a-z0-9_]*', s.id) or s.ssr != s.id.endswith('_ssr'): bad.append('id は英小文字と数字。SSRスキンだけ末尾を _ssr にする')
        if d.get('aura') not in MS.AURAS: bad.append('aura は ' + '/'.join(MS.AURAS))
        if s.release and not re.fullmatch(r'\d{4}-\d\d-\d\d', s.release): bad.append('release は YYYY-MM-DD')
        others = [n for i, n in re.findall(r"^  (\w+)\s*:\s*\{[^\n]*?\b(?:label|name):'([^']+)'", data, re.M) if i != s.id]
        if s.name in others: bad.append(f'名前「{s.name}」はすでに使われています')
        if s.ssr:
            if not re.search(rf'^  {s.element}\s*:\s*\{{', MC_body(data, 'ELEMENTS'), re.M): bad.append(f'元のモンスター {s.element} がありません')
            if not (d.get('tier3') or {}).get('name'): bad.append('tier3.name(専用技の名前)がありません')
        else:
            if any((d.get('aptitude') or {}).get(k) not in MS.RANKS for k in MS.STAT_KEYS): bad.append('aptitude は6つとも S〜E')
            if len(d.get('moves') or []) != 3: bad.append('moves は3つ')
            if d.get('aura') in (d.get('skin') or {}).get('colors', []): bad.append('skin.colors にオーラと同じ色が入っています')
            if len((d.get('skin') or {}).get('colors', [])) != 5: bad.append('skin.colors は5色')
            if not {'region', 'temper', 'style', 'fleeHp'} <= set(d.get('explore') or {}): bad.append('explore は region・temper・style・fleeHp(探検で野生として出る土地と性格)')
            for k in ('color', 'dark'):
                if not MS.HEX_RE.match(d.get(k) or ''): bad.append(f'{k} は #rrggbb')
        rows_ = [l for l in (MC_body(data, 'MOVE_AURA') + MC_body(data, 'SSR_SKIN_TIER3')).split('\n') if s.mark not in l]
        used = set(re.findall(r"'([^']+)'\s*:\s*'", '\n'.join(rows_))) | set(re.findall(r"\{ name:'([^']+)'", '\n'.join(rows_)))
        for m in ([d['tier3']] if s.ssr and d.get('tier3') else d.get('moves') or []):
            if m.get('name') in used: bad.append(f'技名「{m["name"]}」はすでに使われています')
        # 書いた見た目の印が、立体の表に本当にあるか(書き間違えると黙って従来の描き方になる)
        fx = read('fx_vol.js') + read('render.js') + read('combat.js')
        for st in styles([d.get("moves"), d.get("tier3")]):
            if not re.search(rf"\b{re.escape(st)}\b", fx): bad.append(f'技の見た目 {st} が fx_vol.js / render.js にありません')
        if bad: raise SystemExit('\n'.join('× ' + b for b in bad))

    def moves(s):
        """素体の3つの技。範囲と威力まで書いた技はそのまま、書いていない技はひな形(template/icon)から"""
        if s.ssr: return []
        out = []
        for i, m in enumerate(s.d['moves']):
            m = dict(m); full = 'dmg' in m and 'range' in m; t = m.pop('template', None)
            base = {} if full and not t else dict(MS.TIER3_TEMPLATES[t] if t else (MS.MOVE_T1, MS.MOVE_T2)[min(i, 1)])
            out.append({**base, 'color': (s.d.get('accent') if i == 2 else None) or s.d['color'], **m, 'tier': i + 1})
        return out

    # ---------------------------------------------------------------- 登録の行
    def rows(s):
        """{(ファイル, 表の名前): 行}。どの行にも目印 /*@id*/ を付け、revert はそれを見て消す"""
        d, k, m = s.d, s.id, s.mark; pad = lambda x: (x + ':').ljust(16); out = {}
        if s.ssr:
            f = [f"element:{js_str(s.element)}", f"name:{js_str(s.name)}", f"iconImg:{js_str(k)}", f"playerImg:{js_str(s.player)}"]
            f += [f'{x}:true' for x in ('seasonExclusive', 'raidClearOnly', 'raidGachaOnly') if d.get('route') == x]
            out['SSR_SKINS'] = f"  {pad(k)}{{ {', '.join(f)} }}, {m}"; out['SSR_SKIN_AURA'] = f"  {pad(k)}{js_str(d['aura'])}, {m}"
            out['SSR_SKIN_TIER3'] = f"  {pad(k)}{js_value(d['tier3'])}, {m}"
        else:
            sp = dict(d, key=k, label=s.name); r = MC.render_rows(sp, s.moves()); r.pop('WALK_ANIM', None)
            out.update({t: '\n'.join(v) for t, v in r.items()})
            out['WALK_ANIM'] = f"  {pad(k)}{{ {m}\n    base: {{ front:_loadWalk('{k}_walk_f'), back:_loadWalk('{k}_walk_b') }},\n  }},"
        e = d.get('explore')
        if e and not s.ssr: out['NATURE'] = f"  {k}: {js_value({x: e[x] for x in ('temper', 'style', 'fleeHp')})}, {m}"
        if d.get('traitOnHit') and not s.ssr: out['TRAIT_ON_HIT'] = f"  {pad(d['trait'])}{js_value(d['traitOnHit'])}, {m}"
        out['MODELS'] = f"  {k}: {js_value(d.get('model') or {'scale': 1})}, {m}"
        if s.release: out['RELEASE'] = f"    {k}:{js_str(s.release)}, {m}"
        b = d.get('banner')
        if b:
            days = f", from:{js_str(b.get('from') or s.release)}, to:{js_str(b['to'])}" if b.get('to') else ''
            out['LOBBY_BANNERS'] = f"  {{ rar:{js_str('SSR' if s.ssr else 'NEW')}, name:{js_str(s.name)}, tag:{js_str(b['tag'])}, img:'monsters/{k}.png', size:'150%', pos:'50% 20%', open:{js_str(b.get('open', 'gacha'))}{days} }}, {m}"
        return out

    def apply(s, dry=False):
        t = {f: read(f) for f in FILES}
        if any(s.mark in x for x in t.values()): print('  登録済み(入れ直すなら revert してから code)'); return
        if s.release and not re.search(r'^  release: \{', t['data.js'], re.M): raise SystemExit('× data.js に SCHEDULE.release がありません。日付まで隠せないので、release 付きの登録はできません')
        for name, row in s.rows().items():
            fn, at = place(t, name, s)
            t[fn] = t[fn][:at] + row + '\n' + t[fn][at:]; print(f'  {fn} {name}\n' + '\n'.join('   +' + x[:200] for x in row.split('\n')))
        if s.ssr:
            t['data.js'], at = ssr_walk(t['data.js'], s); row = f"      {{ skinId:{js_str(s.id)}, front:_loadWalk('{s.id}_walk_f'), back:_loadWalk('{s.id}_walk_b') }}, {s.mark}"
            t['data.js'] = t['data.js'][:at] + row + '\n' + t['data.js'][at:]; print(f'  data.js WALK_ANIM.{s.element}\n   +{row}')
        elif d_ := s.d.get('explore'): t['data.js'] = region(t['data.js'], d_['region'], s.id); print(f"  data.js EXPLORE_REGIONS.{d_['region']} の wild に {s.id}")
        if dry: print('  (見るだけ。書いていません)'); return
        for f, x in t.items(): (ROOT / f).write_text(x, encoding='utf-8')
        for f in FILES: run('node', '--check', f, quiet=True)

    def revert(s):
        for f in FILES:
            out, depth, n = [], 0, 0
            for ln in read(f).split('\n'):
                hit = depth > 0 or s.mark in ln
                if hit: n += depth == 0; depth += sum(ln.count(c) for c in '{[') - sum(ln.count(c) for c in '}]')
                else: out.append(ln)
            if f == 'data.js': out = [re.sub(rf"(wild:\[[^\]]*?),?'{s.id}'", r'\1', ln) for ln in out]
            if n: (ROOT / f).write_text('\n'.join(out), encoding='utf-8'); print(f'  {f}: {n}か所を取り消し')
            run('node', '--check', f, quiet=True)


def MC_body(text, name):
    m = re.search(rf'^const {name}\s*=\s*\{{', text, re.M); return text[m.end():text.find('\n};', m.end())] if m else ''


def styles(d):
    """設定のどこかに書いてある技の見た目の印を全部拾う"""
    if isinstance(d, dict): return {v for k, v in d.items() if k in ('style', 'aoeStyle', 'projStyle') and isinstance(v, str)}.union(*map(styles, d.values()))
    return set().union(*map(styles, d)) if isinstance(d, list) else set()


def place(t, name, s):
    """表 name のどこへ挿すか"""
    if name == 'MODELS': x = t['mon3d.js']; return 'mon3d.js', x.index('\n};', x.index('export const MODELS = {')) + 1
    if name == 'NATURE': x = t['data.js']; return 'data.js', x.index('\n};', x.index('const EXPLORE_WILD_NATURE = {')) + 1
    if name == 'RELEASE': return 'data.js', re.search(r'^  release: \{[^\n]*\n', t['data.js'], re.M).end()
    if name == 'LOBBY_BANNERS': x = t['data.js']; return 'data.js', x.index('\n', x.index('const LOBBY_BANNERS = [')) + 1
    fn = 'ui.js' if name == 'TRAIT_DESC' else 'data.js'; m = MC.anchor_re(name).search(t[fn])
    if not m: raise SystemExit(f'× {fn} に目印 <<AUTO:{name}>> がありません')
    return fn, m.start()


def ssr_walk(x, s):
    """歩きは元のモンスターの ssr:[…] の末尾へ。無ければ箱を作る"""
    a = x.index('const WALK_ANIM = {'); m = re.compile(rf'^  {s.element}\s*:\s*\{{', re.M).search(x, a); end = x.index('\n  },', m.end())
    i = x.find('\n    ssr: [', m.end(), end)
    if i < 0: x = x[:end] + '\n    ssr: [\n    ],' + x[end:]; i = end
    return x, x.index('\n    ],', i + 1) + 1


def region(x, rid, k):
    """探検で野生として出る土地へ足す。日付まで出ないよう isReleased を通す"""
    m = re.search(rf"\{{ id:'{rid}',.*?wild:\[([^\]]*)\](\.filter\(isReleased\))?", x, re.S)
    if not m: raise SystemExit(f'× EXPLORE_REGIONS に {rid} がありません')
    return x[:m.end(1)] + f",'{k}'].filter(isReleased)" + x[m.end():]


# -------------------------------------------------------------------- 工程
def new(a):
    p = SPECS / f'{a.id}.json'; src = SPECIES / f'{a.like}.py'; dst = SPECIES / f'{a.id}.py'
    if p.exists(): raise SystemExit(f'もうあります: {rel(p)}')
    d = json.loads((SPECS / ('_ssr.json' if a.of else '_base.json')).read_text(encoding='utf-8')); d['name'] = a.name or 'TODO'
    if a.of: d['of'] = a.of
    p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'); print('  設定  ', rel(p))
    if not dst.exists():
        dst.write_text(re.sub(r"^NAME = .*$", f"NAME = '{a.id}'", src.read_text(encoding='utf-8'), count=1, flags=re.M), encoding='utf-8'); print('  設計図', rel(dst), f'({a.like} の写し。ここから姿に合わせて彫る)')
    for f, tbl in (('surface.py', 'TABLE'), ('face3d.py', 'FACE')):         # 質感と顔も、土台の行を写しておく
        fp = ROOT / 'tools/mon3d' / f; x = fp.read_text(encoding='utf-8'); m = re.search(rf"^    '{a.like}': .*\n", x, re.M)
        if m and f"    '{a.id}':" not in x: fp.write_text(x[:m.end()] + m.group().replace(f"'{a.like}'", f"'{a.id}'", 1) + x[m.end():], encoding='utf-8'); print(f'  {tbl}  tools/mon3d/{f} に {a.like} と同じ行を足した')
    print(f'次: 絵を見ながら設計図を彫る → python3 tools/newmon.py {a.id} model')


def model(s):
    s.out.mkdir(parents=True, exist_ok=True); run(sys.executable, 'tools/mon3d/build.py', s.id)
    ps = [subprocess.Popen(['node', 'tools/mon3d/check.mjs', s.id, '--shot', str(s.out / f), *x], cwd=ROOT, stdout=subprocess.DEVNULL) for f, x in (('look.jpg', ['--close']), ('acts.jpg', []))]
    if any([p.wait() for p in ps]): raise SystemExit('× 姿の撮影に失敗')
    print(f'  見る: {rel(s.out)}/look.jpg(4方向) acts.jpg(動き)')


def stills(s): run(sys.executable, 'tools/mon3d/stills.py', s.id, '--player', s.player)


def code(s, dry=False): s.validate(); s.apply(dry)


def moves(s):
    """技のコマ。SSRは専用技だけ、素体は3つ。撮るのは出る日(隠れている間は選べないため)"""
    if s.mark not in read('mon3d.js'): raise SystemExit('× 先に code(登録)を済ませる')
    extra = ['--moves', f'{s.element}:3', '--skin', s.id] if s.ssr else ['--moves', ','.join(f'{s.id}:{i}' for i in (1, 2, 3))]
    if s.release: extra += ['--date', s.release]
    run('node', 'tools/fx_shot.mjs', '--out', s.out / 'moves', '--sheet', '--frames', (s.d.get('fx') or {}).get('frames', '0.1,0.35,0.7,1.1,1.8'), *extra)
    print(f'  見る: {rel(s.out)}/moves/')


def check(s, quick=False):
    """登録・絵・重さ・出る日の前後・試合を続けて見る。1つでも落ちたら止まる"""
    s.validate(); f = [f'monsters/{s.id}.png', f'monsters/{s.player}.png', f'models/{s.id}.glb'] + [f'monsters/{s.id}_walk_{a}{i}.png' for a in 'fb' for i in range(1, 9)]
    miss = [x for x in f if not (ROOT / x).exists()]
    if miss: raise SystemExit('× 無い物: ' + ', '.join(miss))
    kb = (ROOT / f'models/{s.id}.glb').stat().st_size // 1024; print(f'  絵と3D ○({kb}KB)' + (' △ 1500KBを超えています' if kb > 1500 else ''))
    run(sys.executable, 'tools/check_monsters.py')
    run('node', 'tools/newmon_check.mjs', s.id, '--out', s.out, *(['--release', s.release] if s.release else []))
    run('node', 'tools/gear_shot.mjs', s.out / 'gear.jpg', s.id, quiet=True); print(f'  見る: {rel(s.out)}/codex.jpg(図鑑) gear.jpg(探検の装備)')
    if quick: return
    # 重さ: 同じ場面で全員をドラゴンにしたときと比べる(ほかの処理と同時に走らせると数字がぶれる)
    ms = [json.loads(re.search(r'\{"体".*\}', run('node', 'tools/mon3d/check.mjs', '--match', 5, '--bench', '--only', 'fire', '--shot', s.out / 'match.jpg', *w, quiet=True)).group())['fire'] for w in ([], ['--swap', f'fire={s.id}'])]
    print(f'  重さ {"○" if ms[1] < ms[0] * 1.4 else "△ 重い"} 30体全員で1コマ {ms[1]}ms(ドラゴン {ms[0]}ms)')
    day = ['--date', s.release] if s.release else []
    run('node', 'tools/playtest.mjs', '--only', 'br30', '--element', s.element, *day)


def promo(s):
    """告知の絵(登場・予告・技)と投稿文。文字は設定の promo から"""
    if not (ROOT / 'tools/promo_card.mjs').exists(): raise SystemExit('× tools/promo_card.mjs がありません')
    p = s.d.get('promo') or {}; out = s.out / 'promo'; out.mkdir(parents=True, exist_ok=True)
    md = lambda d: f'{d.month}/{d.day}({"月火水木金土日"[d.weekday()]})'
    day = date.fromisoformat(s.release) if s.release else None; end = p.get('to') and date.fromisoformat(p['to'])
    when = p.get('when') or (md(day) + ('〜' + md(end) if end else 'から') if day else ''); kind = p.get('kicker') or ('新SSRスキン' if s.ssr else '新モンスター')
    m = dict(el=s.element, skin=s.id if s.ssr else None, x=.68, y=1.0, h=p.get('h', .86), yaw=p.get('yaw', -.3)); base = dict(bg=p.get('bg', 'wild'), color=p.get('color') or s.d.get('color') or '#ffb43c')
    cards = [dict(base, id='debut', kicker=kind, title=s.name, foot='　'.join(filter(None, [when, p.get('foot')])), note=p.get('note'), mons=[m]),
             dict(base, id='tease', kicker=kind, title=p.get('tease', '近日登場'), foot=when, dark=.5, silhouette=True, mons=[dict(m, x=p.get('teaseX', .74))])]
    (out / 'cards.json').write_text(json.dumps(cards, ensure_ascii=False, indent=1), encoding='utf-8')
    run('node', 'tools/promo_card.mjs', '--cards', out / 'cards.json', '--out', out)
    tag, url = '#荒野モン動', 'https://komekome898-web.github.io/aramon/index.html'
    posts = [('予告' + (f' {md(day - timedelta(3))}' if day else ''), f'{kind}、{when}登場。\n{p.get("teaseText", "正体は、もうすぐ。")}'), ('登場' + (f' {md(day)}' if day else ''), f'{kind}「{s.name}」登場！\n{p.get("text", "")}')]
    txt = []
    for h, b in posts:
        body = f'{b.strip()}\n{tag}\n{url}'; n = sum(2 if ord(c) > 0x10ff else 1 for c in body.replace(url, '')) + 23; txt.append(f'【{h}】{n}/280{" ← 長すぎます" if n > 280 else ""}\n{body}\n')
    (out / 'posts.txt').write_text('\n'.join(txt), encoding='utf-8'); print(f'  見る: {rel(out)}/debut.png tease.png posts.txt')


def sheet(s):
    """おり3に見せる1枚。姿・動き・技・告知を縦に並べる"""
    from PIL import Image
    pics = [s.out / 'look.jpg', s.out / 'acts.jpg', *sorted((s.out / 'moves').glob('*sheet*')), s.out / 'promo/debut.png']; ims = []
    for f in pics:
        if f.exists(): i = Image.open(f).convert('RGB'); ims.append(i.resize((1600, round(i.height * 1600 / i.width)), Image.LANCZOS))
    c = Image.new('RGB', (1600, sum(i.height + 8 for i in ims))); y = 0
    for i in ims: c.paste(i, (0, y)); y += i.height + 8
    c.save(s.out / f'{s.id}_sheet.jpg', quality=88); print(f'  見せる1枚: {rel(s.out)}/{s.id}_sheet.jpg')


def status(s):
    """済んだかどうかは、出来た物の有無と新しさで見る"""
    new_ = lambda a, b: a.exists() and a.stat().st_mtime >= b.stat().st_mtime - 1
    glb = ROOT / f'models/{s.id}.glb'; reg = s.mark in read('mon3d.js'); o = s.out
    done = dict(model=new_(glb, SPECIES / f'{s.id}.py') and (o / 'look.jpg').exists(), stills=glb.exists() and new_(ROOT / f'monsters/{s.id}.png', glb), code=reg,
                moves=(o / 'moves').exists(), check=(o / 'check.json').exists(), promo=(o / 'promo/debut.png').exists(), sheet=(o / f'{s.id}_sheet.jpg').exists())
    return done


def main():
    if sys.argv[1:2] == ['new']:
        ap = argparse.ArgumentParser(); ap.add_argument('_'); ap.add_argument('id'); ap.add_argument('--like', required=True, help='形の土台にするモデル'); ap.add_argument('--of', help='SSRスキンのとき、元のモンスター'); ap.add_argument('--name')
        return new(ap.parse_args())
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('id'); ap.add_argument('steps', nargs='*', choices=[*STEPS, 'all', 'revert', []]); ap.add_argument('--out'); ap.add_argument('--dry-run', action='store_true'); ap.add_argument('--quick', action='store_true', help='check で試合を省く')
    a = ap.parse_args(); s = Mon(a.id, a.out); print(f'== {s.id} / {s.name}' + (f'({s.element} のSSR)' if s.ssr else '') + (f' / {s.release} から' if s.release else ''))
    done = status(s)
    if not a.steps:
        for k in STEPS: print(f'  {"✓" if done[k] else "○"} {k}')
        nxt = next((k for k in STEPS if not done[k]), None); print(f'次: python3 tools/newmon.py {s.id} {nxt}' if nxt else '全部済み。sw.js の CACHE_NAME を上げてコミット'); return
    steps = [k for k in STEPS if not done[k]] if 'all' in a.steps else a.steps
    for k in steps:
        print(f'[{k}]')
        if k == 'revert': s.revert()
        elif k == 'code': code(s, a.dry_run)
        elif k == 'check': check(s, a.quick)
        else: globals()[k](s)


if __name__ == '__main__': main()
