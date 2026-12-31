/* 全画面の撮影(開発用。ゲームには読み込まない)。
   layout_test.mjs が寸法を数字で見るのに対し、こちらは**目で見て採点するための絵**を出す。
     node tools/ui_shot.mjs --out <dir> [--only 名前の一部,…] [--port] [--scale 2]
   --port は縦持ち(強制横向き)。絵は実機を手に持った向きへ戻して保存する。
   --emoji は絵の代わりに「端末の絵文字のまま出ている字」を画面ごとに書き出す(0なら全部荒モンの絵。
   出たら tools/icon_font.py へ絵を足すか、その場所の font-family を直す)。
   画面を1つ足したら SHOTS へ1行足す。battle は本物の試合を始めて数秒後を撮る。 */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (n, d)=>{ const i = argv.indexOf('--'+n); return i>=0 ? argv[i+1] : d; };
const OUT = path.resolve(opt('out', '/tmp/ui_shot'));
const ONLY = opt('only', null);
const PORT = argv.includes('--port');
const DATE = opt('date', null);   // --date 2026-12-27 でその日のつもりにして撮る(シーズンの切り替わりの確認)
const EMOJI = argv.includes('--emoji');
const SCALE = +opt('scale', 1);
const { chromium } = createRequire(import.meta.url)('playwright');

const click = id => `document.getElementById('${id}').click()`;
const SHOTS = [
  ['title',    null],
  ['lobby',    `0`],
  ['mode',     click('openModePickBtn')],
  ['map',      click('openMapPickBtn')],
  ['monpick',  click('lobbyMonsterStage')],
  ['gacha',    click('openGachaBtn')],
  ['shop',     click('openShopBtn')],
  ['bag',      click('openBagBtn')],
  // 探検の受付(依頼・交換・図鑑)と工房の強化
  ['hunt1', `localStorage.removeItem('aramon_explore_hunt_v1');exploreHuntView.sel=undefined;openExploreHunt('quest')`],
  ['hunt4', `saveExploreHunt({ pts:6000, tokens:44, clr:{up1:1,h1a:3,h4a:1}, book:{ gandrock:{ k:18, br:9, st:4, t:154 }, galvark:{ k:6, br:3, st:3, t:201 } } });exploreHuntView.sel='h5b';openExploreHunt('quest')`],
  ['huntlose', `exploreQuestBegin('h4a!');game.selectedElement='fire';exploreShowResult({reason:'faint',ratio:0.5,element:'fire',name:'ドラゴン',gear:{},bosses:[],items:[{key:'boss_horn',got:3,kept:1,lost:2,toBag:null}],gold:120,goldRows:[],timeSec:320,kills:4,faints:3,crates:1,breaks:0,hunt:{quest:'h4a',star:4,tough:true,kind:'hunt',done:false,near:{now:88,best:64},jewels:[],best:[],opened:[],pts:0,tokens:0,from:{ar:19,have:300,need:500,gate:null},to:{ar:19,have:300,need:500,gate:null}}})`],
  ['hunttough', `saveExploreHunt({ pts:6000, tokens:44, clr:{up1:1,h1a:3,h4a:1,h4b:1}, tf:{h4b:1}, book:{ gandrock:{ k:18, br:9, st:4, t:154 } } });exploreHuntView.sel='h4a!';openExploreHunt('quest')`],
  ['hunt9', `saveExploreHunt({ pts:60000, tokens:44, clr:{up1:1,up2:1,h1a:3,h4a:1}, book:{ gandrock:{ k:18, br:9, st:4, t:154 }, galvark:{ k:6, br:3, st:3, t:201 } } });exploreHuntView.sel='h9b';openExploreHunt('quest')`],
  ['huntresult', `exploreQuestBegin('h5b');game.selectedElement='fire';const it=(k,n)=>({key:k,got:n,kept:n,lost:0,toBag:EXPLORE_MATERIALS[k].toBag||null});exploreShowResult({reason:'quest',ratio:1,element:'fire',name:'ドラゴン',gear:{weapon:'horn_bow',head:'horn_head',body:'horn_body',arms:'horn_arms'},items:[it('gem_volgreim',1),it('boss_scale_hi',3),it('boss_fang_hi',2),it('volcano_heart',2),it('volcano_ore',7),it('frost_shard',5)],gold:1240,goldRows:[{label:'依頼の報酬',gold:600},{label:'大型の討伐',gold:640}],timeSec:412,kills:9,faints:1,breaks:2,crates:4,best:'mythic',bosses:['galvark','volgreim'],hunt:{quest:'h5b',star:5,done:true,first:true,dia:20,gold:600,pts:520,tokens:4,from:{ar:19,have:375,need:550,gate:null},to:{ar:20,have:345,need:575,gate:null},best:['galvark'],opened:['h6a','h6b'],daily:true,jewels:['power','eye','life'],survey:{i:7,b:'doromag',s:5,v:1,l:8,f:1,r:4,u:3}}})`],
  ['huntshare', `exploreQuestBegin('h5b');game.selectedElement='fire';const it=(k,n)=>({key:k,got:n,kept:n,lost:0,toBag:EXPLORE_MATERIALS[k].toBag||null});exploreShowResult({reason:'quest',ratio:1,element:'fire',name:'ドラゴン',gear:{weapon:'horn_bow',head:'horn_head',body:'horn_body',arms:'horn_arms'},items:[it('gem_volgreim',1),it('boss_scale_hi',3),it('boss_fang_hi',2),it('volcano_heart',2),it('volcano_ore',7),it('frost_shard',5)],gold:1240,goldRows:[{label:'依頼の報酬',gold:600},{label:'大型の討伐',gold:640}],timeSec:412,kills:9,faints:1,breaks:2,crates:4,best:'mythic',bosses:['galvark','volgreim'],hunt:{quest:'h5b',star:5,done:true,first:true,dia:20,gold:600,pts:520,tokens:4,from:{ar:19,have:375,need:550,gate:null},to:{ar:20,have:345,need:575,gate:null},best:['galvark'],opened:['h6a','h6b'],daily:true,jewels:['power','eye','life'],survey:{i:7,b:'doromag',s:5,v:1,l:8,f:1,r:4,u:3}}});setTimeout(()=>document.getElementById('exploreResultShareBtn').click(),7000)`, 14000],
  ['hunttrade', `saveExploreHunt({ pts:6000, tokens:44, clr:{up1:1,h1a:3,h4a:1}, book:{ gandrock:{ k:18, br:9, st:4, t:154 }, galvark:{ k:6, br:3, st:3, t:201 } } });openExploreHunt('trade')`],
  ['huntbook', `saveExploreHunt({ pts:6000, tokens:44, clr:{up1:1,h1a:3,h4a:1}, book:{ gandrock:{ k:18, br:9, st:4, t:154 }, galvark:{ k:6, br:3, st:3, t:201 } } });openExploreHunt('book')`],
  ['hunt2week', `const T0=(o)=>saveExploreHunt({ pts:6000, tokens:44, clr:{up1:1,h1a:3,h4a:1}, book:{ gandrock:{ k:18, br:9, st:4, t:154 }, uneb:{ k:6, br:3, st:3, t:201 } }, sn:9, jw:{life:2,power:3,aim:1,roar:1,eye:1}, sv:[{i:7,b:'doromag',s:4,v:1,l:8,f:1,r:4,u:2},{i:8,b:'shidara',s:5,v:0,l:12,f:3,r:1,u:3},{i:9,b:'gandrock',s:5,v:1,l:10,f:2,r:2,u:1}] });T0();exploreHuntView.sel='wk';openExploreHunt('quest')`],
  ['hunt2sv', `const T0=(o)=>saveExploreHunt({ pts:6000, tokens:44, clr:{up1:1,h1a:3,h4a:1}, book:{ gandrock:{ k:18, br:9, st:4, t:154 }, uneb:{ k:6, br:3, st:3, t:201 } }, sn:9, jw:{life:2,power:3,aim:1,roar:1,eye:1}, sv:[{i:7,b:'doromag',s:4,v:1,l:8,f:1,r:4,u:2},{i:8,b:'shidara',s:5,v:0,l:12,f:3,r:1,u:3},{i:9,b:'gandrock',s:5,v:1,l:10,f:2,r:2,u:1}] });T0();exploreHuntView.sel='sv7';openExploreHunt('quest')`],
  ['hunt2free', `const T0=(o)=>saveExploreHunt({ pts:6000, tokens:44, clr:{up1:1,h1a:3,h4a:1}, book:{ gandrock:{ k:18, br:9, st:4, t:154 }, uneb:{ k:6, br:3, st:3, t:201 } }, sn:9, jw:{life:2,power:3,aim:1,roar:1,eye:1}, sv:[{i:7,b:'doromag',s:4,v:1,l:8,f:1,r:4,u:2},{i:8,b:'shidara',s:5,v:0,l:12,f:3,r:1,u:3},{i:9,b:'gandrock',s:5,v:1,l:10,f:2,r:2,u:1}] });T0();exploreHuntView.sel=null;openExploreHunt('quest')`],
  ['hunt2jw', `const T0=(o)=>saveExploreHunt({ pts:6000, tokens:44, clr:{up1:1,h1a:3,h4a:1}, book:{ gandrock:{ k:18, br:9, st:4, t:154 }, uneb:{ k:6, br:3, st:3, t:201 } }, sn:9, jw:{life:2,power:3,aim:1,roar:1,eye:1}, sv:[{i:7,b:'doromag',s:4,v:1,l:8,f:1,r:4,u:2},{i:8,b:'shidara',s:5,v:0,l:12,f:3,r:1,u:3},{i:9,b:'gandrock',s:5,v:1,l:10,f:2,r:2,u:1}] });T0();exploreHuntView.book='jewel';openExploreHunt('book')`],
  ['hunt2book', `const T0=(o)=>saveExploreHunt({ pts:6000, tokens:44, clr:{up1:1,h1a:3,h4a:1}, book:{ gandrock:{ k:18, br:9, st:4, t:154 }, uneb:{ k:6, br:3, st:3, t:201 } }, sn:9, jw:{life:2,power:3,aim:1,roar:1,eye:1}, sv:[{i:7,b:'doromag',s:4,v:1,l:8,f:1,r:4,u:2},{i:8,b:'shidara',s:5,v:0,l:12,f:3,r:1,u:3},{i:9,b:'gandrock',s:5,v:1,l:10,f:2,r:2,u:1}] });T0();exploreHuntView.book='uneb';openExploreHunt('book')`],
  ['forge2', `const T0=(o)=>saveExploreHunt({ pts:6000, tokens:44, clr:{up1:1,h1a:3,h4a:1}, book:{ gandrock:{ k:18, br:9, st:4, t:154 }, uneb:{ k:6, br:3, st:3, t:201 } }, sn:9, jw:{life:2,power:3,aim:1,roar:1,eye:1}, sv:[{i:7,b:'doromag',s:4,v:1,l:8,f:1,r:4,u:2},{i:8,b:'shidara',s:5,v:0,l:12,f:3,r:1,u:3},{i:9,b:'gandrock',s:5,v:1,l:10,f:2,r:2,u:1}] });T0();saveExploreStash({ boss_horn:5, boss_horn_hi:4, meadow_fiber:20 });saveExploreGear({ owned:['horn_bow','horn_head','horn_body','horn_arms'], equip:{ weapon:'horn_bow', head:'horn_head', body:'horn_body', arms:'horn_arms' }, lv:{ horn_body:8, horn_bow:4 }, jw:{ horn_body:['power'] } });exploreForgeState.sel='horn_body';openExploreForge();`],
  ['forge2jw', `const T0=(o)=>saveExploreHunt({ pts:6000, tokens:44, clr:{up1:1,h1a:3,h4a:1}, book:{ gandrock:{ k:18, br:9, st:4, t:154 }, uneb:{ k:6, br:3, st:3, t:201 } }, sn:9, jw:{life:2,power:3,aim:1,roar:1,eye:1}, sv:[{i:7,b:'doromag',s:4,v:1,l:8,f:1,r:4,u:2},{i:8,b:'shidara',s:5,v:0,l:12,f:3,r:1,u:3},{i:9,b:'gandrock',s:5,v:1,l:10,f:2,r:2,u:1}] });T0();saveExploreStash({ boss_horn:5, boss_horn_hi:4, meadow_fiber:20 });saveExploreGear({ owned:['horn_bow','horn_head','horn_body','horn_arms'], equip:{ weapon:'horn_bow', head:'horn_head', body:'horn_body', arms:'horn_arms' }, lv:{ horn_body:8, horn_bow:4 }, jw:{ horn_body:['power'] } });exploreForgeState.sel='horn_body';openExploreForge();document.getElementById('exploreForgeJewelBtn').click()`],
  ['forgeup', `saveExploreStash({ boss_horn:5, boss_horn_hi:4, meadow_fiber:20 });addWallet(5000,0);saveExploreGear({ owned:['horn_bow','horn_head','horn_body','horn_arms'], equip:{ weapon:'horn_bow', head:'horn_head', body:'horn_body', arms:'horn_arms' }, lv:{ horn_body:4, horn_bow:3 } });exploreForgeState.sel='horn_body';openExploreForge()`],
  ['forgeupfx', `saveExploreStash({ boss_horn:5, boss_horn_hi:4, meadow_fiber:20 });addWallet(5000,0);saveExploreGear({ owned:['horn_bow','horn_head','horn_body','horn_arms'], equip:{ weapon:'horn_bow', head:'horn_head', body:'horn_body', arms:'horn_arms' }, lv:{ horn_body:4, horn_bow:3 } });exploreForgeState.sel='horn_body';openExploreForge();document.getElementById('exploreForgeUpBtn').click()`],
  ['forgelack', `saveExploreStash({ boss_horn:5, boss_horn_hi:4, meadow_fiber:20 });addWallet(5000,0);saveExploreGear({ owned:['horn_bow','horn_head','horn_body','horn_arms'], equip:{ weapon:'horn_bow', head:'horn_head', body:'horn_body', arms:'horn_arms' }, lv:{ horn_body:4, horn_bow:3 } });saveExploreGoal('frost_head');exploreForgeState.sel='frost_head';openExploreForge()`],
  // 段位。RPを入れて各画面を撮る(rankup* は昇格の演出を、指定した時刻で止めて撮る)
  ['rkinfo',  `saveRank({...loadRank(), rp:1120, best:'plat'});updateAccountBar();openRankInfo()`],
  ['chmain', `openChallengeScreen()`, 7000],   // 毎週の挑戦は --date 2026-12-29 を付けて撮る
  ['chresult', `openChallengeResult({ week:challengeWeekNow(), score:4712, best:4712, isBest:true, runs:3, target:3000, beat:true, rows:challengeScore({ isWin:true, kills:8, damage:1210, hp:0.4, sec:152 }).rows, gained:[], nextGoal:{ need:6000, left:1288, reward:{ dia:25 } } })`, 5000],
  ['rkcarry', `localStorage.removeItem('aramon_rank_carry_seen_v1');localStorage.setItem('aramon_rank_v1', JSON.stringify({seasonId:'old',rp:2300,best:'dia',elem:{}}));showRankCarry()`],
  ['rkroom', `document.getElementById('lobbyScreen').classList.remove('hidden');Object.assign(netState,{raid:false,capacity:8,hostId:'p0',isHost:true,myPlayerId:'p0',humanPlayers:{p0:{name:'テスト',element:'suezo'},p1:{name:'そら',element:'phoenix',rp:3300},p2:{name:'りく',element:'dragon',rp:1700},p3:{name:'あおい',element:'mocchi'}}});renderLobbyPlayerList()`, 5000],
  ['rkrank', `const el=['phoenix','dragon','suezo'];window.__aramonFetchRanking=async()=>[3400,2300,1600,1120,640,320,40].map((rp,i)=>({name:['りく','そら','ゆうき','あおい','はると','ひなた','みなと'][i],element:el[i%3],rankPoint:rp,rankRpSum:rp,season:seasonStateKey(),seasonKey:seasonStateKey(),kills:3,damage:900,mode:'solo',ts:Date.now()}));` + `openRankingScreen(false)` + `;setTimeout(()=>{document.querySelector('.rank-map-tab[data-maptype=rank]').click()},600)`, 5000],
  ['rkstats', `saveRank({...loadRank(), rp:1120, best:'plat'});openMyStatsScreen&&openMyStatsScreen()`, 5000],
  ['rkresult', `saveRank({...loadRank(), rp:990, best:'plat'});game.selectedElement='suezo';startGame()`, 2500, `player.kills=9;player.damageDealt=2240;player.placement=1;showResultNow(true,1);window.__hold=false`],
  ['rkresultp2', `saveRank({...loadRank(), rp:1500, shield:2, best:'plat'});game.selectedElement='suezo';startGame()`, 2500, `player.kills=1;player.damageDealt=240;player.placement=25;showResultNow(false,25);resultGoPage(1)`],
  ['rklobby', `saveRank({...loadRank(), rp:1120, best:'plat'});updateAccountBar()`],
  ['rkmypage', `saveRank({...loadRank(), rp:1120, best:'plat'});` + click('headerMyPageBtn'), 5000],
  ['rkshare', `saveRank({...loadRank(), rp:1120, best:'plat'});const s=buildResultShare({element:'suezo',isWin:true,placement:1,kills:9,dmg:2210,timeText:'6:12',mapLabel:'荒野',best:true});openShareOverlay(s.spec,s.text)`, 8000],
  ...[['a','big',.3],['b','big',1.2],['c','big',1.5],['d','big',1.72],['e','big',2.6],['f','div',.5],['g','div',.66],['h','div',1.3]].map(([n,k,t])=> ['rankup_'+n, `window.rsScreenHidden=()=>false;rankUpPlay({before:{...RANKS[${k==='big'?3:4}],div:${k==='big'?1:3}},after:{...RANKS[4],div:${k==='big'?3:2},label:'金 ${k==='big'?'III':'II'}'},promoted:${k==='big'}});rankUpRun.at=${t}`, 1500]),
  ['titles',   `(()=>{ const t = loadTitles(), skip = ['kill40','dmg20000','win50','match300','tk1000','td200k','lord_leaf']; TITLES.forEach(d=>{ if(!skip.includes(d.id)) t.unlocked[d.id] = 1; }); t.equipped = ['kill30','win10','lord_fire']; saveTitles(t); updateHeaderTitle(); document.getElementById('openBagBtn').click(); document.querySelectorAll('.bag-tab')[1].click(); })()`],
  ['titlesend',   `(()=>{ const t = loadTitles(), skip = ['kill40','dmg20000','win50','match300','tk1000','td200k','lord_leaf']; TITLES.forEach(d=>{ if(!skip.includes(d.id)) t.unlocked[d.id] = 1; }); t.equipped = ['kill30','win10','lord_fire']; saveTitles(t); updateHeaderTitle(); document.getElementById('openBagBtn').click(); document.querySelectorAll('.bag-tab')[1].click(); document.getElementById('bagTitleGrid').scrollTop = 99999; })()`],
  ['titleshead',   `(()=>{ const t = loadTitles(), skip = ['kill40','dmg20000','win50','match300','tk1000','td200k','lord_leaf']; TITLES.forEach(d=>{ if(!skip.includes(d.id)) t.unlocked[d.id] = 1; }); t.equipped = ['kill30','win10','lord_fire']; saveTitles(t); updateHeaderTitle(); })()`],
  ['gallery',  click('openGalleryBtn')],
  // 中身が入った状態(持ち物・スキン・ガチャの結果)
  ['fullbag',  `Object.keys(PLAYER_ITEMS).slice(0,14).forEach((k,i)=>addBagItem(k,i+1));` + click('openBagBtn')],
  ['fullgallery', `const s=loadSkins();allSsrSkinIds().slice(0,9).concat(allColorSkinIds().slice(0,8)).forEach(i=>s.owned[i]=true);saveSkins(s);` + click('openGalleryBtn')],
  ['gacharaid', click('openGachaBtn') + `;setGachaMode('raid')`],
  ['gacharesult', click('openGachaBtn') + `;setGachaIdleUiVisible(false);showGachaResults([['phoenix_ssr','SSR'],['mocchi_ssr','SSR']].map(([skinId,rarity])=>({kind:'skin',skinId,rarity})).concat(allColorSkinIds().slice(0,3).map(skinId=>({kind:'skin',skinId,rarity:'SR'})),GACHA_N_ITEMS.slice(0,5).map(key=>({kind:'item',key,rarity:'N'}))),[])`],
  ['mission',  click('openMissionBtn')],
  ['expedition', click('openExpeditionBtn')],
  ['settings', click('headerSettingsBtn')],
  ['changelog', click('changelogBtn')],
  ['ranking',  `window.__aramonFetchRanking=async()=>Object.keys(ELEMENTS).flatMap((k,i)=>[0,1].map(j=>({name:['りく','そら','ゆうき','あおい','はると','ひなた'][(i+j)%6]+(i+j),element:k,kills:19-i,damage:2400-i*90-j*20,killsNormal:19-i-j,damageNormal:2400-i*90,mastermonName:j?'ぷりん':null,rankPoint:900-i*30,rankRpSum:120-i*9,skin:i===0?'phoenix_ssr':null})));openRankingScreen()`],
  ['expeditionrun', `const d=EXPEDITIONS;saveExpeditions({slots:[{dest:d[1].id,mmKey:'suezo',startAt:Date.now()-3600e3,done:false}]});` + click('openExpeditionBtn'), 5000],
  ['expedition3', `const m=loadMastermons();['fire','dullahan','undine','phoenix','worm'].forEach((k,i)=>{if(ELEMENTS[k])m[k]={...m.suezo,element:k,name:['レッド','ガレオス','しずく','ほむら','ワム'][i],level:40+i}});saveMastermons(m);saveExpeditions({slots:[{dest:'trail',mmKey:'fire',startAt:Date.now()-5*3600e3,done:false},{dest:'library',mmKey:'suezo',startAt:Date.now(),done:true},null]});` + click('openExpeditionBtn'), 7000],
  ['expeditionpick', `const m=loadMastermons();['fire','dullahan','phoenix'].forEach((k,i)=>{m[k]={...m.suezo,element:k,name:['レッド','ガレオス','ほむら'][i],level:40+i}});saveMastermons(m);` + click('openExpeditionBtn') + `;openExpeditionPick(0);expeditionPickState.destId='crater';expeditionPickState.mmKey='fire';renderExpeditionPick()`, 7000],
  ['share', `const r=buildMastermonShare('suezo');openShareOverlay(r.spec,r.text)`, 7000],
  ['expeditionresult', `saveExpeditions({slots:[{dest:'abyss',mmKey:'suezo',startAt:Date.now(),done:true}]});` + click('openExpeditionBtn') + `;expeditionClaim(0)`, 4000],
  ['missionseason', click('openMissionBtn') + `;missionShowTab('season')`],
  ['missionlife', click('openMissionBtn') + `;missionShowTab('lifetime')`],
  ['mystats',  `const st=defaultLocalStats();Object.assign(st.solo,{totalMatches:128,totalWins:31,totalKills:876,totalDamage:256780,bestKills:14,bestDamage:3240});st.solo.byElement.phoenix.matches=64;saveLocalStats(st);openMyStatsScreen()`],
  ['monlist',  `openMonsterListScreen()`],
  ['mmlist',   `openMastermonScreen()`],
  ['mmdetail', `openMastermonScreen();openMastermonDetail('suezo')`],
  // 3Dのモンスターを借りて出す画面(モデルの読み込みを待つ)
  ['mondetail', `openMonsterListScreen();openMonsterDetail('phoenix')`, 5000],
  ['mmdress',  `openMastermonScreen();openMastermonDetail('suezo');mmOpenTab('dressup')`, 5000],
  ['skinview', click('openGachaBtn') + `;showSkinPreview('guts_ssr')`, 5000],
  ['ssrreveal', click('openGachaBtn') + `;showSsrReveal('zeus_ssr')`, 5000],
  ['forge',    `openExploreForge()`],
  ['map-wild', `document.querySelector('.map-tab[data-map=papas]').click();` + click('openMapPickBtn')],
  ['mode-pvp', `setLobbyMode('single');setLobbySubMode('pvp4');` + click('openModePickBtn')],
  ['mode-team', `setLobbyMode('team');` + click('openModePickBtn')],
  ['mode-raid', `setLobbyMode('raid');` + click('openModePickBtn')],
  ['mode-explore', `setLobbyMode('explore');` + click('openModePickBtn')],
  // 部屋(通信の口だけ見本に差し替え、描くのは本物の関数)
  ['roomlist', `window.__aramonListOpenRooms=async()=>['りく','そらまめ','ゆうき','あおいの部屋'].map((n,i)=>({roomId:'r'+i,lobbyKey:'k'+i,hostName:n,capacity:i%2?8:4,count:i+1,teamSize:i%2?2:1,sub:null,mapPick:'random'}));window.__aramonNetFailed=()=>false;document.getElementById('roomListScreen').classList.remove('hidden');roomListSig='';refreshRoomList()`],
  ['waitroom', `document.getElementById('lobbyScreen').classList.remove('hidden');Object.assign(netState,{raid:false,capacity:8,hostId:'p0',isHost:true,myPlayerId:'p0',humanPlayers:Object.fromEntries(['りく','そらまめ','ゆうき'].map((n,i)=>['p'+i,{name:n,element:['suezo','phoenix','dullahan'][i]}]))});renderLobbyPlayerList();updateLobbyWaitState();showLobbyButtonsForRole()`, 6000],
  ['waitexplore', `document.getElementById('lobbyScreen').classList.remove('hidden');exploreHuntPick='n4a';Object.assign(netState,{raid:false,explore:true,roomId:'x',capacity:3,hostId:'p0',isHost:true,myPlayerId:'p0',humanPlayers:Object.fromEntries(['りく','そらまめ'].map((n,i)=>['p'+i,{name:n,element:['suezo','phoenix','dullahan'][i]}]))});renderLobbyPlayerList();updateLobbyWaitState();showLobbyButtonsForRole()`, 6000],
  ...['battle','start','aura','items','states','modes','grow','save','words'].map(c=> ['guide_' + c, `openHowToPlayScreen('${c}')`, c==='states' ? 6000 : 1500]),
  ['setcontrol', click('headerSettingsBtn') + `;` + click('controlSettingsBtn')],
  ['setother', click('headerSettingsBtn') + `;` + click('otherSettingsBtn')],
  ['audio',    click('headerSettingsBtn') + `;` + click('audioSettingsBtn')],
  ['look',     click('headerSettingsBtn') + `;` + click('lookSettingsBtn')],
  ['hudedit',  `enterHudCustomize()`],
  ['mypage',   click('headerMyPageBtn')],
  ['account',  `openAccountOverlay()`],
  ['bgmpick',  `openLobbyBgmOverlay()`],
  ['bgmpickssr', `const s=loadSkins();allSsrSkinIds().forEach(i=>s.owned[i]=true);saveSkins(s);openLobbyBgmOverlay()`, 5000],
  ['ghostnews', `openGhostNewsOverlay()`],
  ['ghostnewslist', `accountState.loggedIn=true;accountState.key='x';window.__aramonFetchGhostReports=async()=>ghostNewsCache.list;const mm=Object.values(loadMastermons())[0].name;ghostNewsCache={at:Date.now(),list:([[3,0,'','りく'],[1,1,'ほむら','あおい'],[7,0,'','そら'],[0,1,'','はる'],[2,1,'ガレオス','ゆうき']].map(([k,dead,by,vs],i)=>({at:Date.now()-i*9e6,mm,k,dead,by,vs})))};openGhostNewsOverlay()`, 5000],
  ['mmtraining', `openMastermonScreen();openMastermonDetail('suezo');mmOpenTab('training')`],
  ['mmedit',   `openMastermonScreen();openMastermonDetail('suezo');mmOpenTab('edit')`],
  ['mmayumi',  `openMastermonScreen();openMastermonDetail('suezo');mmOpenTab('ayumi')`],
  ['mmgrow',   `openMastermonScreen();openMastermonDetail('suezo');mmOpenTab('grow')`],
  ['mmdressfull', `const s=loadSkins();allSsrSkinIds().concat(allColorSkinIds()).filter(i=>skinMeta(i).element==='suezo').forEach(i=>s.owned[i]=true);saveSkins(s);openMastermonScreen();openMastermonDetail('suezo');mmOpenTab('dressup')`, 6000],
  ['mmtrainsel', `openMastermonScreen();openMastermonDetail('suezo');document.querySelector('.mm-train-btn[data-key=weight]').click()`],
  ['mmtrainpop', `openMastermonScreen();openMastermonDetail('suezo');document.querySelector('.mm-train-btn[data-key=weight]').click();setTimeout(()=>document.getElementById('mastermonExecuteTrainBtn').click(),2200)`, 2750],
  ['mminfo',   `openMastermonScreen();openMastermonDetail('suezo');mmOpenTab('info')`],
  // 遊び方ガイドの写真(guide/*.jpg)。焼き直し方は guide/README.md
  ['g_lobby', `const d=loadMastermons();d.suezo.name='めだま';d.suezo.tickets=5;saveMastermons(d);game.selectedElement='suezo';game.selectedMastermonKey='suezo';refreshLobby();renderSelectorCards()`, 6000],
  ['g_mode', `const d=loadMastermons();d.suezo.name='めだま';d.suezo.tickets=5;saveMastermons(d);game.selectedElement='suezo';game.selectedMastermonKey='suezo';` + click('openModePickBtn')],
  ['g_map', `const d=loadMastermons();d.suezo.name='めだま';d.suezo.tickets=5;saveMastermons(d);game.selectedElement='suezo';game.selectedMastermonKey='suezo';document.querySelector('.map-tab[data-map=palepale]').click();` + click('openMapPickBtn')],
  ['g_monster', `const d=loadMastermons();d.suezo.name='めだま';d.suezo.tickets=5;saveMastermons(d);game.selectedElement='suezo';game.selectedMastermonKey='suezo';openMonsterListScreen()`, 6000],
  ['g_training', `const d=loadMastermons();d.suezo.name='めだま';d.suezo.tickets=5;saveMastermons(d);game.selectedElement='suezo';game.selectedMastermonKey='suezo';openMastermonScreen();openMastermonDetail('suezo');mmOpenTab('training');document.querySelector('.mm-train-btn[data-key=weight]').click()`, 3000],
  ['g_dress', `const d=loadMastermons();d.suezo.name='めだま';d.suezo.tickets=5;saveMastermons(d);game.selectedElement='suezo';game.selectedMastermonKey='suezo';const s=loadSkins();['suezo_ssr'].concat(allColorSkinIds().filter(i=>skinMeta(i).element==='suezo')).forEach(i=>s.owned[i]=true);saveSkins(s);openMastermonScreen();openMastermonDetail('suezo');mmOpenTab('dressup')`, 6000],
  ['g_grow', `const d=loadMastermons();Object.assign(d.suezo,{name:'めだま',level:100,tickets:5});saveMastermons(d);openMastermonScreen();openMastermonDetail('suezo');mmOpenTab('grow')`, 3000],
  // 召喚を飛ばし、敵を2体前へ置いて撃ち合っているところ(ガイドの「操作」。番号の位置は ui.js の GUIDE_BATTLE_MARKS)
  ['g_battle', `const d=loadMastermons();d.suezo.name='めだま';saveMastermons(d);game.selectedElement='suezo';game.selectedMastermonKey='suezo';setRealMapMode(true);game.selectedMap='palepale';startGame()`, 9000,
    `game.tipTimer=0;endSummonIntro();player.moveTierUnlocked=3;player.kills=3;player.damageDealt=640;const E=entities.filter(x=>x!==player&&['dragon','phoenix'].includes(x.element)).slice(0,2);const put=()=>[[330,-90],[430,140]].forEach(([f,s],i)=>{const a=camState.yaw,o=E[i];if(!o)return;o.x=player.x+Math.cos(a)*f-Math.sin(a)*s;o.y=player.y+Math.sin(a)*f+Math.cos(a)*s;o.hp=o.maxHp*(i?.6:.85)});for(let i=0;i<150;i++){put();player.hp=player.maxHp*.8;player.guts=70;update(1/30)}put();document.getElementById('toastFeed')?.replaceChildren();updateHUD();render()`],
  ['g_result', `const d=loadMastermons();d.suezo.name='めだま';d.suezo.tickets=5;saveMastermons(d);game.selectedElement='suezo';game.selectedMastermonKey='suezo';startGame()`, 2500, `player.kills=5;player.damageDealt=1240;player.placement=1;showResultNow(true,1)`],
  ['lobbymon', `game.selectedElement='suezo';refreshLobby()`],
  ['battle',   `game.selectedElement='suezo';startGame()`, 9000],
  // 結果の画面(勝ち・負け)。数字は見本を入れる。演出が出そろうまで待つ
  ['resultwin',  `game.selectedElement='suezo';startGame()`, 2500, `player.kills=5;player.damageDealt=1240;player.placement=1;showResultNow(true,1)`],
  ['resultlose', `game.selectedElement='suezo';startGame()`, 2500, `player.kills=2;player.damageDealt=430;player.placement=9;showResultNow(false,9)`],
  ['resultpage2',`game.selectedElement='suezo';startGame()`, 2500, `player.kills=5;player.damageDealt=1240;player.placement=1;showResultNow(true,1);resultGoPage(1)`],
  ['battlereal', `setRealMapMode(true);game.selectedElement='suezo';startGame()`, 14000],
].filter(s => !ONLY || ONLY.split(',').some(k => s[0].includes(k)));

const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json',
  '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.mp3':'audio/mpeg', '.mp4':'video/mp4', '.webm':'video/webm', '.woff2':'font/woff2' };
const server = http.createServer((req, res)=>{
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
  const f = path.resolve(ROOT, rel);
  if(rel==='sw.js' || !f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl'] });
fs.mkdirSync(OUT, { recursive:true });
const [w, h] = PORT ? [390, 844] : [844, 390];

// 端末の絵文字の字形で描かれた字を探す(見えている要素だけ。ブラウザ自身に「何のフォントで描いたか」を聞く)
async function deviceEmoji(page){
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  const texts = await page.evaluate(()=>{
    const re = /[\p{Extended_Pictographic}\u2139]/u, out = [];
    document.querySelectorAll('body *').forEach(e=>{
      const t = [...e.childNodes].filter(n=> n.nodeType === 3).map(n=> n.data).join('');
      if(re.test(t) && e.getClientRects().length && !/^(SCRIPT|STYLE)$/.test(e.tagName)){ e.setAttribute('data-emj', out.length); out.push(t.trim().slice(0, 24)); }
    });
    return out;
  });
  const { root } = await cdp.send('DOM.getDocument', { depth:0 });
  const found = [];
  for(let i=0;i<texts.length;i++){
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId:root.nodeId, selector:`[data-emj="${i}"]` });
    if(!nodeId) continue;
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    if(fonts.some(f=> /emoji/i.test(f.familyName))) found.push(texts[i]);
  }
  return { seen:texts.length, found:[...new Set(found)] };
}
let emojiLeft = 0;

for(const [name, js, wait, after] of SHOTS){
  const page = await browser.newPage({ viewport:{width:w,height:h}, screen:{width:w,height:h}, deviceScaleFactor:SCALE, isMobile:true, hasTouch:true });
  page.on('pageerror', e => console.log(`[${name}] JSエラー`, String(e).slice(0, 300)));
  if(DATE) await page.addInitScript(d=>{ const off = new Date(d + 'T12:00').getTime() - Date.now(), D = Date; window.Date = class extends D{ constructor(...a){ if(a.length) super(...a); else super(D.now() + off); } static now(){ return D.now() + off; } }; }, DATE);
  await page.addInitScript(()=>{
    // 撮る直前にゲームのループを止める(ソフトウェア描画では次のコマが重く、撮影が終わらない)
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = f => window.__hold ? 0 : raf(f);
    localStorage.setItem('aramon_tutorial_v1', JSON.stringify({ state:'done' }));
    localStorage.setItem('aramon_mastermons_v1', JSON.stringify({ suezo:{ element:'suezo', name:'テスト', level:23, exp:0, tickets:3,
      stats:{ life:90, power:110, wisdom:150, accuracy:130, evasion:90, vitality:90 } } }));
  });
  await page.goto(origin + '/index.html', { waitUntil:'load' });
  await page.waitForFunction(()=>{ const t = document.getElementById('titleTapStart'); return t && !t.classList.contains('hidden'); }, null, { timeout:60000 });
  if(js !== null){
    await page.evaluate(()=> document.getElementById('titleScreen').click());
    await page.waitForTimeout(900);
    await page.evaluate(()=> document.querySelectorAll('.mastermon-confirm-overlay:not(.hidden)').forEach(o => o.classList.add('hidden')));
    if(js !== '0') await page.evaluate(js).catch(e => console.log(`[${name}]`, String(e).slice(0, 200)));
  }
  await page.waitForTimeout(wait || 1300);
  if(wait) await page.evaluate(()=>{ window.__hold = true; });
  if(after){   // 試合のあとの画面: ループを止めてから開き、演出が出そろうまで待つ
    await page.evaluate(after).catch(e => console.log(`[${name}]`, String(e).slice(0, 200)));
    await page.evaluate(()=>{ window.__hold = false; });
    await page.waitForTimeout(4500);
  }
  if(EMOJI){
    const r = await deviceEmoji(page); emojiLeft += r.found.length;
    console.log(`[${name}] 絵文字を含む所 ${r.seen} / 端末の絵のまま ${r.found.length}${r.found.length ? '  ' + r.found.join(' | ') : ''}`);
    await page.close(); continue;
  }
  const file = path.join(OUT, `${name}${PORT ? '_port' : ''}.png`);
  let buf = await page.screenshot({ timeout:120000 });
  if(PORT){   // 90度戻して、手に持ったときの向きで保存する
    const b64 = await page.evaluate(async src => {
      const im = new Image(); im.src = src; await im.decode();
      const c = document.createElement('canvas'); c.width = im.height; c.height = im.width;
      const g = c.getContext('2d'); g.translate(0, c.height); g.rotate(-Math.PI/2); g.drawImage(im, 0, 0);
      return c.toDataURL('image/png').split(',')[1];
    }, 'data:image/png;base64,' + buf.toString('base64'));
    buf = Buffer.from(b64, 'base64');
  }
  fs.writeFileSync(file, buf);
  console.log(file);
  await page.close();
}
if(EMOJI) console.log(emojiLeft ? `端末の絵文字が ${emojiLeft} か所残っています` : '端末の絵文字は残っていません');
await browser.close(); server.close();
