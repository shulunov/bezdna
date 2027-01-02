// Пиксельные спрайты: в строках левая половина, правая — зеркально. Один символ — цвет из палитры.
const A = {
  warrior: [{ k: '#17111b', h: '#aeb4c2', H: '#7d8494', s: '#e0a77d', e: '#1b1420', c: '#a93b2c', d: '#7a2820', b: '#4a3328', g: '#d9b04a' },
    '...kkkk ..khhhg .khhhhg .khHHkk .khHsek ..kHsss .kkkHkk khhkccc khhkccc kHkcccg ksk.ddd .k.kddd ...kbbk ...kbk.'],
  mage: [{ k: '#17111b', c: '#3f63c4', d: '#2c4691', s: '#e8b48e', e: '#1b1420', w: '#e9e4f2', b: '#3a2f4a', g: '#e2c14f' },
    '.....kk ....kcc ...kccc ..kcccc .kdddgg kkkkkkk ..kssek ..kwwss .kkwwww kcckwww kcckccg ksk.ccc ..kcccc ..kdddd'],
  ranger: [{ k: '#17111b', c: '#3f8a4a', d: '#2b6136', s: '#e6b08a', e: '#1b1420', b: '#5a3d28', h: '#b5532d', g: '#caa24a' },
    '....kkk ...kccc ..kcccc ..kcdhh ..kdhse ..kdsss ..khkkk .kckccc .kckccg .kskbbb ..k.ccc ...kddd ...kbbk ...kbk.'],
  zombie: [{ k: '#141216', s: '#7fa56a', d: '#5b7c4c', e: '#e84b3a', c: '#6b5a4a', b: '#4a3e34' },
    '....kkk ...ksss ..kssss ..ksesd ..kssss ...kkdk .kkkccc kssckcc ksk.ccc kk..kcc ....kbb ....kbk'],
  rat: [{ k: '#141216', s: '#8d6a86', d: '#6a4c66', e: '#ffcf3a', w: '#efe6da' },
    '.kk.... kssk... kdsskkk .kkssss ..ksess ..kssss .kkdssw kskkdwk kk.ksss ...kkkk'],
  archer: [{ k: '#141216', w: '#e4dccb', d: '#b3a88f', e: '#d23c2c', b: '#5c4630' },
    '...kkkk ..kwwww ..kwwww ..kkeww ..kwwwk ...kwdw ..kkkkw .kwkwww .kwkkkw .kwkwww ..k.kbb ...kwk. ...kwk. ...kk..'],
  bomber: [{ k: '#141216', s: '#c9b23a', d: '#93801f', e: '#2a1a10', r: '#e4582c' },
    '.....kk ...kkrr ..ksssr .kssrss ksssess ksrssss kssskkk kdsssss .kddsss ..kkddd ...kbkk ...kk..'],
  brute: [{ k: '#141216', s: '#b0705a', d: '#80483a', e: '#ffd23a', c: '#4b4452', w: '#efe6da' },
    '....kkk ...ksss ...kses ...kssw .kkkkss kssskkk kssssss kssksss kdskddd kdskccc .kk.ccc ...kccc ...kddk ..kdddk ..kkkkk'],
  imp: [{ k: '#141216', s: '#d2442f', d: '#962a1e', e: '#ffe14a', w: '#efe6da' },
    '.kk.... .kwk... ..kwkkk ..kssss ..kseds ..kssss ...kkww kk..kss ksk.sss kdsksss .kk.kdd ....kdk ....kk.'],
  shaman: [{ k: '#141216', c: '#4f3f78', d: '#372b56', w: '#e4dccb', e: '#58e0d8', g: '#58e0d8' },
    '.k..... kwk..kk kwkkkcc .kwkccc ..kcwww ..kcwee ..kcwww .kkkcwk .kckccc kcckccg kkkcccc ..kcccc ..kdddd ..kkkkk'],
  b0: [{ k: '#120d12', s: '#c08468', d: '#8b5441', c: '#6d1d1d', C: '#8f2a27', e: '#ffd23a', b: '#3c2c26', w: '#c7c9d2' },
    '....kkkk ...kcccc ..kccccc ..kcCCCC ..kcCeek ..kccccc .kkkcccc kssskccc ksssssss kssksssC kdskCCCC kssk.CCC kwwk.CCC .kk.kccc ...kccck ...kbbk. ...kkkk.'],
  b1: [{ k: '#120d12', s: '#6d4a86', d: '#4a3060', e: '#ff4d3a', w: '#efe6da', g: '#8fd14a' },
    'kk....kk .kk..kss ..kkksss kk.kssee .kkkseek ..ksssss kkkssssw .kksskwk kk.kssss .kkddggd ..kdgggg kkkdgggg .k.kdggd k...kddd ....kkkk'],
  b2: [{ k: '#120d12', c: '#2f4a72', d: '#20324f', w: '#e8e2d2', e: '#5ff0ff', g: '#e2c14f', D: '#b3a88f' },
    '...g..g. ...gg.gg ...ggggg ..kwwwww ..kwkkww ..kwkeww ..kwwwwk ...kwDwD .kkkkkkk kcccgccc kcckcccg kwk.cccg kwk.cccc .k.kcccc ..kccccc ..kddddd ..kkkkkk'],
  b3: [{ k: '#120809', s: '#c23a22', d: '#7f1f16', e: '#fff07a', w: '#f1e3c8', o: '#ff9a2e', g: '#2a1617' },
    'kwk..... kwwk.... .kwwkkkk ..kkssss ..ksssss ..kseess ..kssssk ...kswkw .kkkkkss ksssksss kssssoos kdsksooo kdskssoo .kk.kddd ...kgggg ...kddk. ..kdddk. ..kkkkk.'],
};
// Первый акт
Object.assign(A, {
  rotter: [{ k: '#141216', s: '#8a9a5a', d: '#63713d', e: '#ffd23a', w: '#efe6da', r: '#8f3a34' }, '....kkkk ...kssss ..ksssse ..ksskss ...kssww .kkksssr ksskssrr kssksssr kskkssss kdkdssss .kkdddss ...kdddd ...kddkk ..kkkk..'],
  crawler: [{ k: '#141216', s: '#8aa07c', d: '#5d7052', e: '#ff4a3a' }, 'kk..kkk kskksss .ksssse ..kssss kkskdsd ksk.kkk'],
  skel: [{ k: '#141216', w: '#ded6c4', d: '#a89e86', e: '#7fd8ff' }, '...kkkk ..kwwww ..kweww ..kwwwk ...kwdw ..kkkkw .kwkwww kwkkkdw kwk.www .k.kkdw ...kwk. ...kwk. ...kk..'],
  infected: [{ k: '#141216', s: '#7fa56a', e: '#eaff6a', g: '#a8d84a', b: '#4a3e34', d: '#5b7c4c' }, '....kkk ...ksss ..kssss ..ksegs ..kssss .kkkdkg kssgggs kssksgg ksk.ggg kk.kgss ...kbbb ....kbk'],
  priest: [{ k: '#141216', r: '#4a2430', g: '#8fd14a', e: '#b6ff5a', d: '#2f1620', s: '#9fae8a' }, '....kkk ...krrr ..krrrg ..krkkk ..krkek ..krrkk .kkrrrr krrkrgg krrkrrg kskkrrg kk.krrr ..krrrr ..kdddd ..kkkkk'],
  shield: [{ k: '#141216', h: '#7d8494', H: '#565c6a', e: '#e84b3a', b: '#4a3e34' }, '...kkkk ..khhhh ..khhhh ..khkek ..khhkk .kkkhhh khhkhhh khhkhHh kk.kHHH ...khhh ...kbbk ...kbk.'],
  reaper: [{ k: '#141216', w: '#e4dccb', d: '#a89e86', e: '#ff6a4a', c: '#5a2a2a' }, '...kkkkk ..kwwwww ..kwewww ..kwwwkk ...kwdwd .kkkkkww kwwkwwww kwkkkkdw kwk.kwww kwk.kkdw .k..kccc ....kwk. ...kwwk. ...kkk..'],
  altar: [{ k: '#141216', h: '#5f5668', H: '#453d4d', r: '#ff4a2e', y: '#ffe08a' }, '...k..r ..kr.rr ..krrry .kkkkkk khhhhhh khHrHHr khhhhhh .kHHHHH .kHrHHr .kHHHHH khhhhhh kkkkkkk'],
  palach: [{ k: '#120d12', b: '#a08a62', s: '#9aa878', r: '#8f2f2a', d: '#6f7c52', c: '#4a2a26' }, '....kkkk ...kbbbb ...kbbbb ...kbkbb ...kbbbb .kkkbbkk kssskkss kssssssr ksskssss kddkssrs kddkcccc .kk.cccc ...kcccc ...kccck ...kddk. ..kkkkk.'],
  eyra: [{ k: '#120d12', c: '#2f5a3a', d: '#1f3d28', m: '#b9bfcc', e: '#ff3a2a', s: '#c9b8b0', g: '#8f7a3a', b: '#3a2f2a' }, '....kkk ...kccc ..kcccc ..kcmmm ..kcmem ..kcsss ..kkccc .kcckcc .kcckcg .kskccc .kckccc kcckddd kcc.kbk kk..kbk'],
});
Object.assign(A, {
  helm: [{ k: '#17111b', h: '#aeb4c2', H: '#747b8c', g: '#d9b04a', r: '#a93b2c' }, '....krr ....krr ..kkkkg .khhhhg khhhhhg khhhhhg khhHHHg khHkkkg khHkkkk khhHkkk khhhHkk kHhhhkk .kHhhk. ..kkkk.'],
  chest: [{ k: '#17111b', h: '#aeb4c2', H: '#747b8c', g: '#d9b04a' }, '.kkk... khhhkk. khhhhkk khHhhhh kkkhhhg ..khhhg ..khHHg ..khhhg ..khhHg ..kHHHg ..kgggg ..khhHk .khhHHk .kkkkkk'],
  hat: [{ k: '#17111b', h: '#5a4bb0', H: '#3d3280', g: '#e2c04a' }, '....kkk ...kkhh ...khhh ..khhhh ..khhhH ..khhhg ..khhhh .khhhhH .khhhHH .kggggg .kggggg khhhhhh kHHHHHH kkkkkkk'],
  hood: [{ k: '#17111b', h: '#5f7f43', H: '#41582f', d: '#1a1512', g: '#8a5a2e' }, '....kkk ...khhh ..khhhh ..khhHH .khhHdd .khHddd .khHddd .khHddd .khhHdd .khhHHd khhhhHH khhhhhg kHHHHHg kkkkkkk'],
  robe: [{ k: '#17111b', h: '#5a4bb0', H: '#3d3280', g: '#e2c04a' }, '..kkkk. .khhhhk khhhhhg khHhhhg kkkhhhg ..khhhg ..kgggg ..khhhg .khhhhg .khhHhg .khhHhg khhHhhg kHHHHHg kkkkkkk'],
  leather: [{ k: '#17111b', h: '#9a6a3c', H: '#6d4726', g: '#d8b98a' }, '.kkk... khhhkk. khhhhkk khHhhhh kkkhhgh ..khhhg ..khHgH ..khhhg ..kHHHH ..kgggg ..khhhH ..khHhH ..kHHHH ..kkkkk'],
  quiver: [{ k: '#17111b', w: '#e8e2d4', h: '#9a6a3c', H: '#6d4726', g: '#d8b98a' }, '..kwkkw ..kwkkw ..kkwkw ..kkwkw .kgggggg .khhhhh .khHhhh .khHhhh .khHhhh .khHhhh .kggggg .khhhhh ..khhhh ..kkkkk'.replace('kgggggg', 'kggggg')],
  potion: [{ k: '#17111b', w: '#cfd8e6', r: '#d8392e', R: '#ff7a66', b: '#8a5a2e' }, '....kbb ....kbb ....kkk ....kww ....kww ...kwww ..kwwww .kwrrrr .krRrrr krRRrrr krRrrrr krrrrrr .krrrrr ..kkkkk'],
});
A.mpotion = [{ ...A.potion[0], r: '#3767d8', R: '#8db4ff' }, A.potion[1]];
const cache = {};
// frame 0/1 — шаг левой/правой, white — вспышка при ударе или заморозке
export function sprite(name, frame = 0, tint) {
  const key = name + frame + (tint || ''); if (cache[key]) return cache[key];
  const [pal, str] = A[name], rows = str.split(' '), h = rows.length, w = rows[0].length * 2, c = document.createElement('canvas'); c.width = w; c.height = h + 1; const g = c.getContext('2d');
  rows.forEach((row, y) => { for (let x = 0; x < w; x++) { const right = x >= w / 2, ch = row[right ? w - 1 - x : x]; if (!ch || ch === '.') continue; const leg = y >= h - 2, up = leg && (frame === 1 ? !right : frame === 2 ? right : false); g.fillStyle = tint || pal[ch] || '#f0f'; g.fillRect(x, y + (up ? 0 : 1), 1, 1); } });
  return cache[key] = c;
}
// Значок из эмодзи, огрублённый до пикселей.
const icons = {};
export function icon(ch, size = 20) {
  if (A[ch]) return icons[ch] ||= sprite(ch).toDataURL(); const k = ch + size; if (icons[k]) return icons[k]; const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true }); g.font = `${size * .8}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, size / 2, size * .55);
  const d = g.getImageData(0, 0, size, size); for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i + 3] > 110 ? 255 : 0; for (let j = 0; j < 3; j++) d.data[i + j] = Math.round(d.data[i + j] / 36) * 36; } g.putImageData(d, 0, 0);
  return icons[k] = c.toDataURL();
}
export const LOOKS = { 1: ['#ff8b2e', '#ffe08a'], 2: ['#8fb8ff', '#fff'], 3: ['#d8c39a', '#fff'], 4: ['#b58a5c', '#e8cda0'], 5: ['#7fd8ff', '#eaffff'], 6: ['#c7ccd8', '#fff'], 7: ['#c9bda2', '#fff'], 8: ['#ff5a2e', '#ffd08a'], 9: ['#58e0d8', '#e0fffc'], 10: ['#ff3a2a', '#ffd0c0'], 11: ['#8fd14a', '#eaffc0'] };
export const DT = { phys: '#e8dcc0', fire: '#ff8b2e', cold: '#7fd8ff', light: '#b9ccff', foe: '#ff4a2e', up: '#ffe08a', heal: '#7be07b', dark: '#a86be0', poison: '#8fd14a' };
