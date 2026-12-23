"""咲津鬼・北【覚醒】。素の姿(satsuki_ssr.py)と同じ体に、たくましい腕と脚、紫の胴着と長いスカート。"""
import satsuki_ssr_v1 as S
from satsuki_ssr_v1 import MOTION, CRISP, EXTRA, SHADE, BONES, BONE_R, TEXEL, sheets, displace, detail

NAME = 'satsuki_ssr_awake'
PALETTE = {**S.PALETTE, 'cloth': (88, 28, 138), 'clothd': (46, 10, 82), 'clothl': (142, 74, 196)}


def parts(): return S.parts(awake=True)
def paint(part, P, N, C, noise): return S.coat(PALETTE, part, P, N, C, noise, awake=True)
