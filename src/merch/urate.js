// The words a buyer may not have printed on a product: swear words, slurs and hate signs in the shop's six languages
// (Romanian, English, Italian, Spanish, German, French) and the commonest of the neighbouring ones. It is a net with
// holes on purpose: a word is caught where it is plainly meant, never inside an ordinary name ("Ignazio", "Dickson",
// "Analia", "Sexton" pass). Each word says how it is looked for:
//   IN    anywhere in the text, also when written apart or with digits for letters (F U C K, sh1t)
//   START at the start of a word
//   WORD  as a whole word, or as the whole text written apart
// The lists are in letters without marks: the text is brought to the same form before it is looked through.
const IN = [
  // Romanian
  'pizd', 'muie', 'muist', 'fututi', 'futui', 'futere', 'futemas', 'sugipula', 'sugeo', 'cacat', 'coaie', 'labagi', 'poponar', 'bulangi', 'jidan', 'bozgor', 'homalau', 'handicapat', 'retardat', 'curvar', 'curvist',
  // English
  'fuck', 'fvck', 'phuck', 'fuxk', 'cunt', 'bitch', 'nigger', 'nigga', 'faggot', 'asshole', 'arsehole', 'bastard', 'whore', 'wanker', 'bollocks', 'dildo', 'jizz', 'penis', 'vagina', 'hitler', 'bullshit', 'dipshit', 'blowjob', 'handjob', 'dickhead', 'cocksuck', 'jackass', 'dumbass',
  // Italian
  'stronz', 'fanculo', 'puttan', 'minchia', 'coglion', 'frocio', 'pompin', 'zoccola', 'porcodio', 'diocane', 'mignotta', 'sborra', 'cornuto', 'ricchion',
  // Spanish
  'mierda', 'joder', 'gilipoll', 'cabron', 'maricon', 'pendej', 'cojone', 'carajo', 'hijoputa', 'hijodeput', 'putamadre', 'chingad',
  // German
  'scheiss', 'arschloch', 'fotze', 'wichser', 'schlampe', 'schwuchtel', 'missgeburt', 'hurensohn', 'kanake', 'siegheil', 'ficken', 'gefickt', 'fickdich', 'titten', 'pimmel', 'bumsen',
  // French
  'putain', 'connard', 'connasse', 'encule', 'couille', 'branleur', 'batard', 'niquetamere', 'tapette', 'bougnoul', 'youpin', 'foutre', 'enfoire', 'petasse', 'trouduc',
  // neighbours
  'kurwa', 'kurva', 'pierdol', 'jebac', 'jebem', 'bazdmeg', 'baszd', 'govno',
];
const START = ['pula', 'curva', 'shit', 'porn', 'retard', 'spast', 'boob', 'vaffa', 'chinga'];
const WORD = [
  // Romanian
  'pule', 'pulii', 'fut', 'fute', 'futu', 'futut', 'futai', 'matii', 'cur', 'curu', 'tarfa', 'tarfe', 'gaoz', 'gaoaza', 'tigan', 'tigani', 'tiganca', 'tiganii',
  // English
  'fuk', 'fck', 'fcuk', 'fuq', 'fack', 'ass', 'arse', 'dick', 'dicks', 'cock', 'cocks', 'cum', 'tit', 'tits', 'twat', 'prick', 'fag', 'fags', 'sex', 'anal', 'anus', 'rape', 'rapist', 'nazi', 'nazis', 'kkk', 'chink', 'paki', 'coon', 'milf', 'bdsm', 'slut', 'sluts', 'slutty', 'pussy', 'pussies', 'incel', 'piss', 'pissed', 'pissoff', 'wank', 'wanking',
  // Italian
  'merda', 'culo', 'figa', 'froci', 'cazzo', 'cazzi', 'cazzone',
  // Spanish
  'puta', 'puto', 'putas', 'putos', 'polla', 'zorra', 'mamon', 'pinche', 'follar',
  // German
  'fick', 'arsch', 'hure', 'huren', 'schwanz', 'neger', 'nutte', 'nutten',
  // French
  'merde', 'pute', 'putes', 'chier', 'pede', 'niquer', 'salaud', 'salope', 'salopes', 'ntm', 'fdp', 'bicot',
  // neighbours
  'chuj', 'huj', 'fasz', 'picsa', 'jebi', 'kurac', 'kurve',
];
// (a few are swear words only with their mark, and ordinary words without it)
const MARKED = ['coño', 'coños'];

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };
const PLAIN = { ß: 'ss', ł: 'l', đ: 'd', ø: 'o', æ: 'ae', œ: 'oe' };
// a text as bare lower-case letters: marks taken off, digits read as the letters they stand for
const bare = (s) => s.toLowerCase().replace(/[ßłđøæœ]/g, (c) => PLAIN[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[0134578@$!]/g, (c) => LEET[c]);
// Letters drawn out are read as written once: three or more in a row become two ("asss" is "ass"), and in a text that
// draws letters out so, every run becomes one ("fuuuck" is "fuck"). A plain double stays a double: "Pennisi" is a name.
const two = (s) => s.replace(/(.)\1{2,}/g, '$1$1'), one = (s) => s.replace(/(.)\1+/g, '$1'), drawn = (s) => /(.)\1{2,}/.test(s);

// Whether a text holds a word that is not printed
export function foul(text) {
  const raw = String(text || '').toLowerCase();
  if (MARKED.some((w) => raw.split(/[^\p{L}]+/u).includes(w))) return true;
  const words = bare(raw).split(/[^a-z]+/).filter(Boolean), joined = words.join('');
  if (!joined) return false;
  if (IN.some((w) => joined.includes(w) || two(joined).includes(w) || (drawn(joined) && one(w).length >= 4 && one(joined).includes(one(w))))) return true;
  // written letter by letter ("P U L A"), the text is one word
  const apart = words.length > 1 && words.every((x) => x.length <= 2), read = apart ? [joined] : words;
  if (START.some((w) => read.some((x) => x.startsWith(w) || two(x).startsWith(w)))) return true;
  return WORD.some((w) => read.some((x) => x === w || two(x) === w || (drawn(x) && one(w).length >= 3 && one(x) === one(w))));
}
