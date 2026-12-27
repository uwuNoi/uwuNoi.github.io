export const PLACE_NAMES = {
  okhema: ['「永恆聖城」奧赫瑪', '“Eternal Holy City” Okhema'], bloodbathed: ['「浴血戰端」懸鋒城', '“Bloodbathed Battlefront” Castrum Kremnos'], strife: ['「紛爭荒墟」懸鋒城', '“Strife Ruins” Castrum Kremnos'],
  sanctum: ['「神諭聖地」雅努薩波利斯', '“Sanctum of Prophecy” Janusopolis'], abyss: ['「命運重淵」雅努薩波利斯', '“Abyss of Fate” Janusopolis'], murmuring: ['「囈語密林」神悟樹庭', '“Murmuring Woods” Grove of Epiphany'],
  demigod: ['「半神議院」黎明雲崖', '“Demigod Council” Dawncloud'], dragonbone: ['「龍骸古城」斯緹科西亞', '“Dragonbone City” Styxia'], fortress: ['「穹頂關塞」晨昏之眼', '“Fortress of Dome” Eye of Twilight'],
  cloudedge: ['「雲端遺堡」晨昏之眼', '“Cloudedge Bastion Ruins” Eye of Twilight'], lightless: ['「無暉祈堂」黎明雲崖', '“Lightless Chapel” Dawncloud'], fallen: ['「沉淪暮城」奧赫瑪', '“Fallen Twilight City” Okhema'],
  aedes: ['哀麗秘榭', 'Aedes Elysiae'], warbling: ['「酣歌海垠」斯緹科西亞', '“Warbling Shores” Styxia'], radiant: ['「輝痕聖林」神悟樹庭', '“Radiant Scarwood” Grove of Epiphany'],
  universal: ['「全世矩陣」無名泰坦大墓', '“Universal Matrix” Great Tomb of the Nameless Titan'], nightmare: ['「災夢餘溫」無名泰坦大墓', '“Nightmare’s Echo” Great Tomb of the Nameless Titan'], memortis: ['「葬憶彼岸」時光歸墟', '“Memortis Shore” Ruins of Time'], vortex: ['創世渦心', 'Vortex of Genesis'], eternal: ['「歲月彼岸」一頁永恆', '“Beyond Time” An Eternal Page'],
};
export const ORDER = Object.keys(PLACE_NAMES);
export const HEIRS = {
  aglaea: ['阿格萊雅', '黃金的織者', 'Aglaea', 'Weaver of Gold'], mydei: ['萬敵', '亡國的王儲', 'Mydei', 'The Last Prince'], tribbie: ['緹寶', '命運的三子', 'Tribbie', 'Triplets of Fate'], anaxa: ['那刻夏', '歿世的學士', 'Anaxa', 'Demised Scholar'],
  castorice: ['遐蝶', '死蔭的侍女', 'Castorice', 'Servant of Death'], hyacine: ['風堇', '搖光的醫師', 'Hyacine', 'Healer of Light'], cipher: ['賽飛兒', '捷足的羈客', 'Cipher', 'Fleet-Footed Traveler'], phainon: ['白厄', '無名的英雄', 'Phainon', 'The Nameless Hero'],
  hysilens: ['海瑟音', '奏浪的劍騎', 'Hysilens', 'Wave-Strumming Knight'], cerydra: ['刻律德菈', '執棋的君主', 'Cerydra', 'Chessmaster Monarch'], danheng: ['丹恆•騰荒', '騰飛的荒龍', 'Dan Heng • Permansor Terrae', 'Soaring Dragon Without Restraint'],
  evernight: ['長夜月', '隱密的陌客', 'Evernight', 'Mysterious Foreign Guest'], cyrene: ['昔漣', '往昔的漣漪', 'Cyrene', 'Ripples of Past Reverie'],
};
export const CITY = { okhema: ['okhema', 'fallen'], kremnos: ['bloodbathed', 'strife'], janus: ['sanctum', 'abyss'], grove: ['radiant', 'murmuring'], cloud: ['demigod', 'lightless'], styxia: ['warbling', 'dragonbone'], eye: ['fortress', 'cloudedge'], tomb: ['universal', 'nightmare'], aedes: ['aedes'], memortis: ['memortis'], vortex: ['vortex'], eternal: ['eternal'] };
export const spotOf = (map) => Object.keys(CITY).find((k) => CITY[k].includes(map)), hourOf = (map) => { const c = CITY[spotOf(map)]; return map === 'eternal' ? 2 : c?.[1] ? c.indexOf(map) : -1; };

export const FORMS = { khaslana: ['卡厄斯蘭那', '負火的囚徒', 'Khaslana', 'The Prisoner of Flames'] };
export const titleOf = (who, lang) => (HEIRS[who] ?? FORMS[who]).slice(lang === 'en' ? 2 : 0, lang === 'en' ? 4 : 2);
export const TITAN_OF = { aglaea: 'romance', mydei: 'strife', tribbie: 'passage', anaxa: 'reason', castorice: 'death', hyacine: 'sky', cipher: 'trickery', phainon: 'worldbearing', hysilens: 'ocean', cerydra: 'law', danheng: 'earth', evernight: 'time', cyrene: 'genesis', khaslana: 'worldbearing' };
export const HOUSE = { okhema: 'worldbearing', kremnos: 'strife', janus: 'passage', grove: 'reason', cloud: 'worldbearing', styxia: 'ocean', eye: 'sky', tomb: 'genesis', aedes: 'worldbearing', memortis: 'worldbearing', vortex: 'genesis', eternal: 'genesis' };
export const TITANS = ['passage', 'law', 'time', 'earth', 'ocean', 'sky', 'worldbearing', 'reason', 'romance', 'strife', 'death', 'trickery'];
export const TITAN_AT = { okhema: ['worldbearing'], bloodbathed: ['strife'], strife: ['strife'], sanctum: ['passage'], abyss: ['passage', 'time'], murmuring: ['reason'], demigod: ['worldbearing'], dragonbone: ['death', 'ocean'], fortress: ['sky'], cloudedge: ['sky'], lightless: ['worldbearing', 'sky'], fallen: ['worldbearing', 'trickery'], aedes: ['worldbearing'], warbling: ['ocean', 'law'], radiant: ['earth', 'reason'], universal: ['time'], memortis: ['worldbearing'], vortex: TITANS, eternal: ['time'] };
export const EPITHETS = { aglaea: 'Thank you for your|hard work all these years.', mydei: 'Mydeimos,|become king.', tribbie: 'From now on,|no more goodbyes.', anaxa: 'The seeds you’ve sown|are already sprouting.', castorice: 'The place you reside|is the gentle sea of flowers.', hyacine: 'It’s you who|healed the sky.', cipher: 'Homeward you come,|distant wind.', phainon: 'Did you see?|Amphoreus has ushered in the dawn.', hysilens: 'May the next feast|be eternal.', cerydra: 'The stars shall sing|of the Imperator’s great journey.', danheng: 'Let’s walk towards|tomorrow together!', evernight: 'We were never|apart.', cyrene: 'People pronounce first encounter|as reunion.', khaslana: 'Even if that dawn|would consume all in its fire.' };
