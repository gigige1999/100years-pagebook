// 八章机关页的布局表：每件 = { key, cap（图注键）, kind（pieces.js 里的构件）, args, x, y, lean?, quiet? }。
// 页面坐标：X ∈ [0, 20]（订口 → 书口），Y ∈ [0, 27]（页脚 → 页眉，Y 越大越远）。
// 纸件折平时向页眉方向躺平，所以占位是 [x + fp.x0, x + fp.x1] × [y, y + fp.depth]：
// 约束是 x + fp.x0 ≥ 0.2、x + fp.x1 ≤ 19.8、y + fp.depth ≤ 27（超出会在控制台警告）。
import { C } from './prints.js';

export const LAYOUTS = {
  // ---------------------------------------------------------------------------------------------------------
  // 第一章 · 世界新生：马孔多村口，吉普赛人的冰
  // ---------------------------------------------------------------------------------------------------------
  1: [
    { key: 'hillA', cap: 'hills', kind: 'hill', args: { w: 14.5, h: 3.5, col: '#a9b08a', seed: 2 }, x: 10.4, y: 23.1 },
    { key: 'hillB', cap: 'hills', kind: 'hill', args: { w: 10.5, h: 3.0, col: '#8f9c66', seed: 5 }, x: 12.6, y: 22.2 },
    { key: 'reeds2', cap: 'reeds', kind: 'reeds', args: { h: 2.2, seed: 83 }, x: 2.2, y: 22.2, lean: 0.02 },
    { key: 'hut1', cap: 'hut', kind: 'hut', args: {}, x: 5.9, y: 20.4 },
    { key: 'palm2', cap: 'palm', kind: 'palm', args: { h: 5.4, seed: 9 }, x: 3.8, y: 20.0, lean: -0.02 },
    { key: 'grass4', kind: 'grass', args: { seed: 98 }, x: 18.4, y: 21.2, lean: 0.03, quiet: true },
    { key: 'rock1', kind: 'rock', args: { seed: 73 }, x: 2.6, y: 18.6 },
    { key: 'tree', kind: 'tree', args: { h: 8.4, w: 6.4, seed: 3 }, x: 16.6, y: 18.0 },
    { key: 'house', kind: 'house', args: {}, x: 10.2, y: 17.0 },
    { key: 'bush1', kind: 'bush', args: {}, x: 14.6, y: 16.4, quiet: true },
    { key: 'bush3', kind: 'bush', args: { w: 2.8, h: 1.4, seed: 65 }, x: 18.2, y: 16.2, quiet: true },
    { key: 'reeds1', cap: 'reeds', kind: 'reeds', args: {}, x: 3.4, y: 16.2, lean: -0.03 },
    { key: 'grass3', kind: 'grass', args: { seed: 97 }, x: 6.9, y: 16.6, quiet: true },
    { key: 'buendia', kind: 'figure', args: 'buendia', x: 9.2, y: 15.4 },
    { key: 'ursula', kind: 'figure', args: 'ursula', x: 12.4, y: 15.2 },
    { key: 'palm1', cap: 'palm', kind: 'palm', args: { h: 6.2, seed: 5 }, x: 5.8, y: 14.6, lean: 0.02 },
    { key: 'grass1', kind: 'grass', args: {}, x: 11.2, y: 13.2, quiet: true },
    { key: 'hut2', cap: 'hut', kind: 'hut', args: { seed: 17 }, x: 17.4, y: 12.4 },
    { key: 'bush2', kind: 'bush', args: { w: 2.6, h: 1.3, seed: 63 }, x: 3.9, y: 11.8, quiet: true },
    { key: 'butterfly', kind: 'butterfly', args: {}, x: 12.8, y: 10.8 },
    { key: 'rock2', kind: 'rock', args: {}, x: 15.6, y: 9.6 },
    { key: 'flowers3', kind: 'flowers', args: { seed: 97 }, x: 18.0, y: 8.8, quiet: true },
    { key: 'tent', kind: 'tent', args: {}, x: 8.6, y: 8.4 },
    { key: 'grass2', kind: 'grass', args: { seed: 96 }, x: 16.6, y: 7.4, quiet: true },
    { key: 'crate', kind: 'crate', args: {}, x: 12.4, y: 6.6 },
    { key: 'melquiades', kind: 'figure', args: 'melquiades', x: 10.2, y: 6.0 },
    { key: 'telescope', kind: 'telescope', args: {}, x: 7.4, y: 5.8 },
    { key: 'aureliano', kind: 'figure', args: 'aureliano', x: 14.7, y: 5.6 },
    { key: 'flowers1', kind: 'flowers', args: {}, x: 15.4, y: 5.2, quiet: true },
    { key: 'boat', kind: 'boat', args: {}, x: 2.7, y: 4.6 },
    { key: 'flowers2', kind: 'flowers', args: { seed: 93 }, x: 9.6, y: 4.0, quiet: true },
  ],

  // ---------------------------------------------------------------------------------------------------------
  // 第二章 · 翻山越岭：二十户人家，与贴在万物上的标签
  // 玩法「贴标签」：先点一张空白的标签，再点它该贴上的那样东西（左页写着那六个名字）
  // ---------------------------------------------------------------------------------------------------------
  2: [
    { key: 'hillA', cap: 'hills', kind: 'hill', args: { w: 14.5, h: 3.5, col: '#a9b08a', seed: 2 }, x: 10.4, y: 23.1 },
    { key: 'hillB', cap: 'hills', kind: 'hill', args: { w: 10.5, h: 3.0, col: '#8f9c66', seed: 5 }, x: 12.8, y: 21.6 },
    { key: 'hut1', cap: 'hut', kind: 'hut', args: { seed: 13 }, x: 3.6, y: 18.4 },
    { key: 'hut2', cap: 'hut', kind: 'hut', args: { seed: 17 }, x: 7.4, y: 18.0 },
    { key: 'hut3', cap: 'hut', kind: 'hut', args: { seed: 23 }, x: 15.4, y: 17.6 },
    { key: 'reeds1', cap: 'reeds', kind: 'reeds', args: { seed: 83 }, x: 2.4, y: 16.4, lean: 0.02 },
    { key: 'cow', cap: 'cow', kind: 'cow', args: {}, x: 4.4, y: 15.2, play: 'cow' },
    { key: 'lowwall', cap: 'lowwall', kind: 'wall', args: { w: 3.8, h: 2.4, win: false, seed: 283 }, x: 10.2, y: 15.0, play: 'wall' },
    { key: 'door', cap: 'door', kind: 'door', args: {}, x: 16.2, y: 14.8, play: 'door' },
    { key: 'buendia', cap: 'buendia', kind: 'figure', args: 'buendia', x: 2.6, y: 12.2 },
    { key: 'ursula', cap: 'ursula', kind: 'figure', args: 'ursula', x: 17.8, y: 11.8 },
    { key: 'desk', cap: 'desk', kind: 'table', args: { w: 3.2, d: 1.8, h: 1.3, seed: 255 }, x: 5.4, y: 11.2, play: 'desk' },
    { key: 'chair', cap: 'chair', kind: 'chair', args: {}, x: 10.8, y: 11.0, play: 'chair' },
    { key: 'clock', cap: 'clock', kind: 'clock', args: {}, x: 15.6, y: 10.8, play: 'clock' },
    { key: 'tag1', cap: 'tag', kind: 'tag', args: { text: '牛' }, x: 3.0, y: 7.8, play: 'tag1' },
    { key: 'tag2', cap: 'tag', kind: 'tag', args: { text: '门', seed: 103 }, x: 5.9, y: 7.6, play: 'tag2' },
    { key: 'tag3', cap: 'tag', kind: 'tag', args: { text: '桌子', seed: 105 }, x: 8.8, y: 7.8, play: 'tag3' },
    { key: 'tag4', cap: 'tag', kind: 'tag', args: { text: '钟', seed: 107 }, x: 11.7, y: 7.6, play: 'tag4' },
    { key: 'tag5', cap: 'tag', kind: 'tag', args: { text: '椅子', seed: 109 }, x: 14.6, y: 7.8, play: 'tag5' },
    { key: 'tag6', cap: 'tag', kind: 'tag', args: { text: '墙', seed: 111 }, x: 17.5, y: 7.6, play: 'tag6' },
    { key: 'grass1', kind: 'grass', args: { seed: 98 }, x: 18.4, y: 4.6, quiet: true },
  ],

  // ---------------------------------------------------------------------------------------------------------
  // 第三章 · 丽贝卡：骨殖袋与自动钢琴
  // 玩法「弹钢琴」：纸卷上的孔从左到右排成一段旋律，孔在哪一行就按哪个颜色的琴键
  // ---------------------------------------------------------------------------------------------------------
  3: [
    { key: 'tree', cap: 'tree', kind: 'tree', args: { h: 8.4, w: 6.4, seed: 3 }, x: 16.2, y: 18.2 },
    { key: 'wall', cap: 'window', kind: 'wall', args: { w: 9, h: 6.2 }, x: 6.2, y: 18.0 },
    { key: 'roll', cap: 'roll', kind: 'roll', args: { seq: [2, 0, 4, 1, 3] }, x: 15.2, y: 13.6, play: 'roll' },
    { key: 'piano', cap: 'piano', kind: 'piano', args: {}, x: 9.8, y: 12.2 },
    { key: 'bag', cap: 'bag', kind: 'bag', args: {}, x: 4.2, y: 11.4 },
    { key: 'ursula', cap: 'ursula', kind: 'figure', args: 'ursula', x: 16.8, y: 9.0 },
    { key: 'key1', cap: 'key', kind: 'pianoKey', args: { col: C.oxblood, seed: 301 }, x: 7.2, y: 8.8, play: 'key0' },
    { key: 'key2', cap: 'key', kind: 'pianoKey', args: { col: C.ochre, seed: 303 }, x: 8.5, y: 8.8, play: 'key1' },
    { key: 'key3', cap: 'key', kind: 'pianoKey', args: { col: C.leaf, seed: 305 }, x: 9.8, y: 8.8, play: 'key2' },
    { key: 'key4', cap: 'key', kind: 'pianoKey', args: { col: C.iceDeep, seed: 307 }, x: 11.1, y: 8.8, play: 'key3' },
    { key: 'key5', cap: 'key', kind: 'pianoKey', args: { col: C.violet, seed: 309 }, x: 12.4, y: 8.8, play: 'key4' },
    { key: 'rebeca', cap: 'rebeca', kind: 'figure', args: 'rebeca', x: 4.6, y: 6.2 },
    { key: 'crespi', cap: 'crespi', kind: 'figure', args: 'crespi', x: 10.2, y: 5.6 },
    { key: 'remedios', cap: 'remedios', kind: 'figure', args: 'remedios', x: 15.6, y: 6.0 },
    { key: 'flowers1', kind: 'flowers', args: { seed: 97 }, x: 2.8, y: 4.4, quiet: true },
    { key: 'grass1', kind: 'grass', args: { seed: 96 }, x: 18.2, y: 4.2, quiet: true },
  ],

  // ---------------------------------------------------------------------------------------------------------
  // 第四章 · 战争：上校的作坊，熔了又做的小金鱼
  // 玩法「排序」：按个头从小到大依次点五条小金鱼
  // ---------------------------------------------------------------------------------------------------------
  4: [
    { key: 'hill', cap: 'hills', kind: 'hill', args: { w: 15, h: 3.2, col: '#a9b08a', seed: 4 }, x: 10.2, y: 23.4 },
    { key: 'flagA', cap: 'flag', kind: 'flag', args: { col: C.oxblood, seed: 131 }, x: 3.4, y: 19.6 },
    { key: 'flagB', cap: 'flag', kind: 'flag', args: { col: C.violet, seed: 133 }, x: 16.4, y: 19.2 },
    { key: 'crowd', cap: 'crowd', kind: 'crowd', args: { n: 9, w: 7.4, h: 2.6, seed: 171 }, x: 10.2, y: 17.4 },
    { key: 'table', cap: 'workbench', kind: 'table', args: {}, x: 9.4, y: 11.4 },
    { key: 'colonel', cap: 'colonel', kind: 'figure', args: 'colonel', x: 17.6, y: 12.6 },
    { key: 'fish1', cap: 'fish', kind: 'fishOne', args: { s: 1.1, h: 2.6, seed: 161 }, x: 3.6, y: 8.6, play: 'fish0' },
    { key: 'fish2', cap: 'fish', kind: 'fishOne', args: { s: 0.55, h: 1.8, seed: 163 }, x: 6.6, y: 8.2, play: 'fish1' },
    { key: 'fish3', cap: 'fish', kind: 'fishOne', args: { s: 1.35, h: 2.9, seed: 165 }, x: 9.8, y: 7.8, play: 'fish2' },
    { key: 'fish4', cap: 'fish', kind: 'fishOne', args: { s: 0.9, h: 2.3, seed: 167 }, x: 13.0, y: 7.4, play: 'fish3' },
    { key: 'fish5', cap: 'fish', kind: 'fishOne', args: { s: 0.72, h: 2.0, seed: 169 }, x: 16.2, y: 7.0, play: 'fish4' },
    { key: 'treaty', cap: 'treaty', kind: 'scroll', args: { w: 4.6, h: 1.9, seed: 113 }, x: 5.6, y: 4.6 },
    { key: 'rock1', kind: 'rock', args: { seed: 73 }, x: 16.8, y: 4.4, quiet: true },
  ],

  // ---------------------------------------------------------------------------------------------------------
  // 第五章 · 香蕉公司：黄色火车，与空无一人的广场
  // 玩法「迷宫」：点轨道块转 90°，让铁轨从左边的短轨一路通到右边
  // ---------------------------------------------------------------------------------------------------------
  5: [
    { key: 'pole1', cap: 'pole', kind: 'pole', args: { h: 6.4, seed: 151 }, x: 2.6, y: 20.2 },
    { key: 'pole2', cap: 'pole', kind: 'pole', args: { h: 6.4, seed: 153 }, x: 17.6, y: 20.0 },
    { key: 'train', cap: 'train', kind: 'train', args: {}, x: 6.4, y: 15.0 },
    { key: 'wagon1', cap: 'wagon', kind: 'wagon', args: {}, x: 11.6, y: 14.8 },
    { key: 'wagon2', cap: 'wagon', kind: 'wagon', args: { seed: 273 }, x: 15.6, y: 14.6 },
    { key: 'palm1', cap: 'palm', kind: 'palm', args: { h: 5.4, seed: 9 }, x: 3.2, y: 10.8, lean: -0.02 },
    { key: 'palm2', cap: 'palm', kind: 'palm', args: { h: 5.0, seed: 11 }, x: 5.0, y: 13.0, lean: 0.02 },
    { key: 'tree', cap: 'tree', kind: 'tree', args: { h: 8.4, w: 4.8, seed: 3 }, x: 17.2, y: 10.8 },
    { key: 'railIn', cap: 'rail', kind: 'rail', args: { kind: 'straight', rot: 1, seed: 320 }, x: 6.4, y: 8.6, flat: true, quiet: true },
    { key: 'railOut', cap: 'rail', kind: 'rail', args: { kind: 'straight', rot: 1, seed: 322 }, x: 14.4, y: 8.6, flat: true, quiet: true },
    { key: 'rail00', cap: 'rail', kind: 'rail', args: { kind: 'straight', rot: 0, seed: 324 }, x: 8.4, y: 10.6, flat: true, quiet: true, play: 'rail00' },
    { key: 'rail10', cap: 'rail', kind: 'rail', args: { kind: 'corner', rot: 1, seed: 326 }, x: 10.4, y: 10.6, flat: true, quiet: true, play: 'rail10' },
    { key: 'rail20', cap: 'rail', kind: 'rail', args: { kind: 'corner', rot: 0, seed: 328 }, x: 12.4, y: 10.6, flat: true, quiet: true, play: 'rail20' },
    { key: 'rail01', cap: 'rail', kind: 'rail', args: { kind: 'straight', rot: 0, seed: 330 }, x: 8.4, y: 8.6, flat: true, quiet: true, play: 'rail01' },
    { key: 'rail11', cap: 'rail', kind: 'rail', args: { kind: 'corner', rot: 3, seed: 332 }, x: 10.4, y: 8.6, flat: true, quiet: true, play: 'rail11' },
    { key: 'rail21', cap: 'rail', kind: 'rail', args: { kind: 'corner', rot: 2, seed: 334 }, x: 12.4, y: 8.6, flat: true, quiet: true, play: 'rail21' },
    { key: 'rail02', cap: 'rail', kind: 'rail', args: { kind: 'corner', rot: 1, seed: 336 }, x: 8.4, y: 6.6, flat: true, quiet: true, play: 'rail02' },
    { key: 'rail12', cap: 'rail', kind: 'rail', args: { kind: 'straight', rot: 1, seed: 338 }, x: 10.4, y: 6.6, flat: true, quiet: true, play: 'rail12' },
    { key: 'rail22', cap: 'rail', kind: 'rail', args: { kind: 'corner', rot: 2, seed: 340 }, x: 12.4, y: 6.6, flat: true, quiet: true, play: 'rail22' },
    { key: 'crowd', cap: 'crowd', kind: 'crowd', args: { n: 7, w: 4.0, h: 2.3, seed: 173 }, x: 3.2, y: 7.2 },
    { key: 'bench', cap: 'bench', kind: 'bench', args: {}, x: 3.4, y: 4.2 },
    { key: 'grass1', kind: 'grass', args: { seed: 98 }, x: 17.6, y: 4.6, quiet: true },
  ],

  // ---------------------------------------------------------------------------------------------------------
  // 第六章 · 四年多的雨：雨中的家，与栗树下的人
  // 玩法「闸门」：点一个闸门会连带它旁边的闸门一起开合——把三个都打开，水才退得下去
  // ---------------------------------------------------------------------------------------------------------
  6: [
    { key: 'house', cap: 'house', kind: 'house', args: { seed: 11 }, x: 8.6, y: 18.0 },
    { key: 'tree', cap: 'tree', kind: 'tree', args: { h: 8.4, w: 6.4, seed: 3 }, x: 16.2, y: 17.8 },
    { key: 'buendia', cap: 'buendia', kind: 'figure', args: 'buendia', x: 14.0, y: 14.4 },
    { key: 'rain1', cap: 'rain', kind: 'rain', args: { n: 12, w: 6.6, h: 6.0, seed: 181 }, x: 5.2, y: 11.6 },
    { key: 'rain2', cap: 'rain', kind: 'rain', args: { n: 10, w: 5.6, h: 5.4, seed: 183 }, x: 13.4, y: 8.6 },
    { key: 'ursula', cap: 'ursula', kind: 'figure', args: 'ursula', x: 9.4, y: 9.0 },
    { key: 'reeds', cap: 'reeds', kind: 'reeds', args: { seed: 83 }, x: 2.8, y: 8.6, lean: 0.02 },
    { key: 'level', cap: 'level', kind: 'level', args: {}, x: 17.8, y: 8.4, play: 'level' },
    { key: 'gate1', cap: 'gate', kind: 'gate', args: { seed: 331 }, x: 5.0, y: 5.0, play: 'gate0' },
    { key: 'gate2', cap: 'gate', kind: 'gate', args: { seed: 333 }, x: 9.6, y: 4.6, play: 'gate1' },
    { key: 'gate3', cap: 'gate', kind: 'gate', args: { seed: 335 }, x: 14.2, y: 5.0, play: 'gate2' },
    { key: 'flowers1', cap: 'flowers', kind: 'flowers', args: { seed: 97, bloom: C.butterfly, w: 2.2, h: 1.3 }, x: 2.8, y: 3.4 },
    { key: 'flowers2', cap: 'flowers', kind: 'flowers', args: { seed: 93, bloom: C.butterfly, w: 2.0, h: 1.2 }, x: 17.4, y: 3.4 },
  ],

  // ---------------------------------------------------------------------------------------------------------
  // 第七章 · 美人儿蕾梅黛丝：载着床单升空的人，与羊皮卷
  // 玩法「看顺序」：三只黄蝴蝶轮流飞起，看清顺序后照着点一遍（四轮）
  // ---------------------------------------------------------------------------------------------------------
  7: [
    { key: 'sheet', cap: 'sheet', kind: 'sheet', args: {}, x: 10.2, y: 18.2 },
    { key: 'tree', cap: 'tree', kind: 'tree', args: { h: 8.4, w: 6.4, seed: 3 }, x: 16.4, y: 17.6 },
    { key: 'remedios', cap: 'remedios', kind: 'figure', args: 'remedios', x: 10.4, y: 13.6 },
    { key: 'butterfly1', cap: 'butterfly', kind: 'butterfly', args: {}, x: 5.6, y: 12.4, play: 'fly0' },
    { key: 'butterfly2', cap: 'butterfly', kind: 'butterfly', args: { s: 0.9, stalk: 3.6 }, x: 14.6, y: 11.8, play: 'fly1' },
    { key: 'butterfly3', cap: 'butterfly', kind: 'butterfly', args: { s: 0.8, stalk: 3.0 }, x: 8.0, y: 7.6, play: 'fly2' },
    { key: 'scroll', cap: 'scroll', kind: 'scroll', args: {}, x: 14.2, y: 6.8 },
    { key: 'tub', cap: 'tub', kind: 'tub', args: {}, x: 4.2, y: 6.2 },
    { key: 'bush1', kind: 'bush', args: {}, x: 17.6, y: 13.0, quiet: true },
    { key: 'flowers1', kind: 'flowers', args: { seed: 97 }, x: 10.6, y: 5.2, quiet: true },
  ],

  // ---------------------------------------------------------------------------------------------------------
  // 第八章 · 羊皮卷：最后一行，与飓风
  // 玩法「拼句子」：按顺序点词块，拼出羊皮卷的最后一行（左页写着那一行）
  // ---------------------------------------------------------------------------------------------------------
  8: [
    { key: 'hill', cap: 'hills', kind: 'hill', args: { w: 13, h: 3.0, col: '#b3a58c', seed: 7 }, x: 10.4, y: 23.6 },
    { key: 'scroll', cap: 'scroll', kind: 'scroll', args: { w: 8.4, h: 3.0, seed: 115 }, x: 10.2, y: 20.2 },
    { key: 'lastAureliano', cap: 'lastAureliano', kind: 'figure', args: 'lastAureliano', x: 7.4, y: 15.6 },
    { key: 'table', cap: 'table', kind: 'table', args: { w: 4.6, d: 2.0, h: 1.4, seed: 253 }, x: 11.8, y: 14.6 },
    { key: 'ants', cap: 'ants', kind: 'ants', args: {}, x: 5.2, y: 10.6 },
    { key: 'spiral', cap: 'hurricane', kind: 'spiral', args: {}, x: 16.2, y: 9.4 },
    { key: 'baby', cap: 'baby', kind: 'baby', args: {}, x: 9.6, y: 7.6 },
    { key: 'reeds', cap: 'reeds', kind: 'reeds', args: { seed: 85 }, x: 3.0, y: 6.2, lean: 0.02 },
    { key: 'word1', cap: 'word', kind: 'word', args: { text: '最后一个人', seed: 351 }, x: 5.0, y: 4.8, play: 'word0' },
    { key: 'word2', cap: 'word', kind: 'word', args: { text: '家族', seed: 353 }, x: 9.4, y: 4.6, play: 'word1' },
    { key: 'word3', cap: 'word', kind: 'word', args: { text: '正被蚂蚁吃掉', seed: 355 }, x: 14.2, y: 4.8, play: 'word2' },
    { key: 'word4', cap: 'word', kind: 'word', args: { text: '的第一个人', seed: 357 }, x: 6.8, y: 2.6, play: 'word3' },
    { key: 'word5', cap: 'word', kind: 'word', args: { text: '被绑在树上', seed: 359 }, x: 12.2, y: 2.6, play: 'word4' },
    { key: 'grass1', kind: 'grass', args: { seed: 96 }, x: 17.8, y: 6.0, quiet: true },
  ],
};
