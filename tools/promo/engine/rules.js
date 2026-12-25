/* 宣伝に出してよいもの。ブラウザでも node でも読む。
   ここに無いモンスター・スキンは撮影の入口で止まる(選べない)。

   スキンの多くは他社の作品を思い出させる姿なので、名前も姿も荒モン独自と言えるものだけを並べる。
   新しいスキンを足すときは、発注者の用意した元の絵が他社のキャラクターではないと確かめてから1行足す。 */
export const OK_SKINS = ['phoenix_ssr', 'tamamo_ssr', 'iblees_ssr', 'mocchi_ssr', 'zeus_ssr', 'choco_ssr', 'persephone_ssr',
  'glacies_ssr', 'kintsugi_ssr', 'hum_ssr', 'vitra_ssr', 'mordrea_ssr'];
/* 探検の大型は、荒モンのために作った4体だけ(残りの4体はスキンの姿を借りているので出さない) */
export const OK_BOSSES = ['uneb', 'yukizna', 'doromag', 'shidara'];
const isSkin = (k)=> /_ssr/.test(k);
export const okMon = (k)=> isSkin(k) ? OK_SKINS.includes(k) : true;
export function guardMon(k){ if(!okMon(k)) throw new Error(`「${k}」は宣伝に出せません(tools/promo/engine/rules.js の一覧に無いスキン)`); }

/* 文字・投稿文に入れない言葉(他社の作品と会社の名前) */
export const NG_WORDS = ['モンハン', 'モンスターハンター', '荒野行動', 'apex', 'エーペックス', 'フォートナイト', 'fortnite', 'pubg', 'モンスターファーム', 'モンファ',
  'ポケモン', 'ポケットモンスター', 'デジモン', 'ドラクエ', 'ドラゴンクエスト', 'ファイナルファンタジー', 'パズドラ', 'モンスト', '原神', 'スプラトゥーン', 'ベルセルク', 'ガノン', 'マリオ', 'カプコン', 'コーエー', '任天堂'];
export const GACHA_NOTE = '※映像はイメージです。排出は抽選です';
export const URL_LINE = 'https://komekome898-web.github.io/aramon/';
