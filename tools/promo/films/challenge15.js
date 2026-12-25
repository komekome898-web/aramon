/* 毎週の挑戦(12/28 開幕)の15秒。設定の書き方の見本を兼ねる */
const RES = `openChallengeResult({week:challengeWeekNow(),score:4712,best:4712,isBest:true,runs:3,target:3000,beat:true,rows:challengeScore({isWin:true,kills:8,damage:1210,hp:0.4,sec:152}).rows,gained:[],nextGoal:null})`;
const slam = (s, a, o={})=> [{ t:'slam', s, a, z:160, y:.82, ...o }];
const film = (src, n, o={})=> ({ k:'h', src, n, s:0, ...o }), cap = (src, s, n, o={})=> ({ k:'c', src, s, n, ...o });
export default {
  title:'毎週の挑戦 開幕', post:'2026-12-28', sec:15, tune:1, key:0,
  shots:{
    dragon:{ tpl:'hero', mon:'fire', spot:'wild', move:'low', act:'angry', at:26, n:48, col:'#ff9a40', fi:12 },
    face:  { tpl:'hero', mon:'fire', spot:'wild', move:'face', act:'sp', at:4, n:24, col:'#ff7a20', fx:'fire' },
    ten:   { tpl:'lineup', mons:['suezo','leaf','aqua','spark','rock','dullahan','fox','centaur','joker','zan'], spot:'wild', n:36, at:4 },
    turn:  { tpl:'hero', mon:'fire', spot:'wild', move:'orbit', act:'angry', at:4, n:24, col:'#ffb040', fl:.10, pop:.06 },
    title: { tpl:'title', n:72, guards:['fire','spark'] },
  },
  scenes:{
    fight:{ tpl:'battle', el:'fire', map:'wild', we:'sunset', foes:['rock','leaf','spark'], pos:[[420,-60],[520,190],[560,-260]], hp:[.4,.3,.35], sc:[[4,0,2],[20,0,3,30],[40,1,3,25],[62,2,3,20],[84,2,3,20]], n:104 },
    ch:   { tpl:'screen', setup:'openChallengeScreen()', css:'#netErrorBanner{display:none!important}', wait:8000, n:48, date:'2026-12-29T20:00:00+09:00' },
    chres:{ tpl:'screen', setup:'', css:'.chr-sub,#chrAgainBtn,#chrLobbyBtn{visibility:hidden!important}', begin:RES, wait:5000, n:72, date:'2026-12-29T20:00:00+09:00' },
  },
  cuts:[
    film('dragon', 48, { mu:'dawn', se:[[26,'roar',.8]], tx:[{ t:'min', s:'月曜、荒野に集え。', a:8, b:44, y:.86, z:76 }] }),
    cap('fight', 14, 48, { mu:'battle', z:[1.14,1.26], c:[.5,.55], hits:[[6,1.3],[26,1.4]], exp:1.5, fl:.3, fc:[3,1.8,.8], tx:slam('全員、同じ条件。', 6, { b:42 }) }),
    film('face', 24),
    film('ten', 36, { tx:slam('相手は、同じ10体。', 5) }),
    cap('fight', 62, 36, { z:[1.10,1.24], c:[.5,.52], hits:[[2,1.2],[24,1.4]], exp:1.5, fl:.3, fc:[3,1.6,.6], tx:slam('違うのは、腕だけ。', 4) }),
    cap('ch', 4, 36, { mu:'bright', e:1, z:[.92,1.0], yaw:[-.28,-.08], hits:[[2,.8]], exp:2.0, fl:.3, tate:{ tw:.5, yaw:0, cx:[.28,.62] } }),
    cap('chres', 14, 36, { z:[1.0,1.10], c:[.5,.45], hits:[[4,1.2]], exp:1.9, fl:.3, se:[[4,'coins']], tx:slam('最高点を、刻め。', 6, { y:.86 }), tate:{ tw:.52, cx:.36 } }),
    film('turn', 24, { mu:'rise', tx:slam('超えてみろ。', 3, { z:200 }) }),
    film('title', 72),
  ],
  end:{ line:'毎週の挑戦 12/28 開幕' },
  text:'【毎週の挑戦、12/28(月)開幕】\n同じモンスター、同じ地形、同じ10体。\n違うのは、あなたの腕だけ。\n\n何度でも挑めて、最高点だけが残ります。\n結果はリンクで友だちに送れます。\n最初の相棒はドラゴン。あなたは何点?\n\nブラウザですぐ・無料\n#荒野モン動',
};
