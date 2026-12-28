/* ============================================================
   Tamil Unicode -> Tanglish Transliteration
   ============================================================ */

(function () {
  const VOWELS = {
    '\u0B85': 'a', '\u0B86': 'aa', '\u0B87': 'i', '\u0B88': 'ee',
    '\u0B89': 'u', '\u0B8A': 'oo', '\u0B8E': 'e', '\u0B8F': 'ae',
    '\u0B90': 'ai', '\u0B92': 'o', '\u0B93': 'oo', '\u0B94': 'au',
    '\u0B83': 'ak'
  };

  const CONSONANTS = {
    '\u0B95': 'k', '\u0B99': 'ng', '\u0B9A': 'ch', '\u0B9C': 'j',
    '\u0B9E': 'nj', '\u0B9F': 't', '\u0BA3': 'n', '\u0BA4': 'th',
    '\u0BA8': 'n', '\u0BA9': 'n', '\u0BAA': 'p', '\u0BAE': 'm',
    '\u0BAF': 'y', '\u0BB0': 'r', '\u0BB1': 'r', '\u0BB2': 'l',
    '\u0BB3': 'l', '\u0BB4': 'zh', '\u0BB5': 'v', '\u0BB6': 'sh',
    '\u0BB7': 'sh', '\u0BB8': 's', '\u0BB9': 'h'
  };

  const VOWEL_SIGNS = {
    '\u0BBE': 'aa', '\u0BBF': 'i', '\u0BC0': 'ee', '\u0BC1': 'u',
    '\u0BC2': 'oo', '\u0BC6': 'e', '\u0BC7': 'ae', '\u0BC8': 'ai',
    '\u0BCA': 'o', '\u0BCB': 'oo', '\u0BCC': 'au'
  };

  const VIRAMA = '\u0BCD';

  function tamilToTanglish(text) {
    if (!text || !/[\u0B80-\u0BFF]/.test(text)) return text;
    let out = '';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (VOWELS[ch]) {
        out += VOWELS[ch];
      } else if (CONSONANTS[ch]) {
        const next = text[i + 1];
        if (next === VIRAMA) {
          out += CONSONANTS[ch];
          i++;
        } else if (VOWEL_SIGNS[next]) {
          out += CONSONANTS[ch] + VOWEL_SIGNS[next];
          i++;
        } else {
          out += CONSONANTS[ch] + 'a';
        }
      } else {
        out += ch;
      }
    }
    return out;
  }

  window.tamilToTanglish = tamilToTanglish;
})();
