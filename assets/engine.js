/* ============================================================================
   GRADE 1 STUDY LAB — 초등 1학년 국어 · 영어 · 수학 학습 엔진
   ----------------------------------------------------------------------------
   · 매 응시마다 파라미터·어휘·숫자가 새로 조합되는 동적 출제 엔진
   · 국어 5영역 / 영어 4영역 / 수학 5영역
   · 모든 문항은 생성 직후 검증(보기 중복 없음 · 정답 1개 · 해설 존재)을 통과해야 함
   ========================================================================== */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------ 난수 */
  var _seed = (Date.now() ^ Math.floor(Math.random() * 4294967295)) >>> 0;
  function setSeed(s) { _seed = (s >>> 0) || 1; }
  function rnd() {
    _seed = (_seed + 0x6D2B79F5) >>> 0;
    var t = _seed;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function sample(arr, n) { return shuffle(arr).slice(0, n); }

  /* ------------------------------------------------------------- 문자열 유틸 */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function strip(html) {
    return String(html == null ? '' : html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  /* 받침 유무 (한글 음절 기준) */
  function hasJong(word) {
    if (!word) return false;
    var ch = String(word).charCodeAt(String(word).length - 1);
    if (ch < 0xAC00 || ch > 0xD7A3) return false;
    return (ch - 0xAC00) % 28 !== 0;
  }
  /* 조사 선택: josa('학교','을를') → '학교를' */
  function josa(word, pair) {
    var w = String(word == null ? '' : word);
    var flat = w.replace(/[^가-힣]/g, '');
    var jong = hasJong(flat || w);
    var table = {
      '은는': ['은', '는'], '이가': ['이', '가'], '을를': ['을', '를'],
      '과와': ['과', '와'], '으로로': ['으로', '로'], '아야': ['아', '야']
    };
    var t = table[pair] || ['', ''];
    return w + (jong ? t[0] : t[1]);
  }
  /* 숫자를 한국어로 읽었을 때의 받침에 맞춰 조사를 붙임: josaNum(3,'을를') → '3을' */
  function numKo(n) {
    n = Math.abs(Math.round(Number(n) || 0));
    var d = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
    if (n < 10) return d[n];
    if (n < 20) return '십' + (n % 10 ? d[n % 10] : '');
    if (n < 100) {
      var t = Math.floor(n / 10), o = n % 10;
      return d[t] + '십' + (o ? d[o] : '');
    }
    return String(n);
  }
  function josaNum(n, pair) {
    var table = {
      '은는': ['은', '는'], '이가': ['이', '가'], '을를': ['을', '를'],
      '과와': ['과', '와'], '으로로': ['으로', '로']
    };
    var t = table[pair] || ['', ''];
    return n + (hasJong(numKo(n)) ? t[0] : t[1]);
  }
  /* 서술격 조사: ieyo(13) → '이에요', ieyo(12) → '예요' */
  function ieyo(n) { return hasJong(numKo(n)) ? '이에요' : '예요'; }
  function ieyoStr(w) { return hasJong(w) ? '이에요' : '예요'; }
  /* 인용: ‘고양이’라고 / ‘책’이라고 */
  function qSay(w) {
    var str = String(w == null ? '' : w);
    var jong = /[가-힣]$/.test(str) ? hasJong(str) : true;
    return '‘' + esc(str) + '’' + (jong ? '이라고' : '라고');
  }

  /* --------------------------------------------------------------- 그림(SVG) */
  var ICONS = {
    apple: '<circle cx="50" cy="61" r="27" fill="#ef5350"/><circle cx="41" cy="53" r="6" fill="#ff8a80" opacity="0.65"/><path d="M50 35c-3-9 1-16 9-19" stroke="#8d6e63" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="62" cy="24" rx="12" ry="7" fill="#66bb6a" transform="rotate(-22 62 24)"/>',
    watermelon: '<path d="M12 50a38 38 0 0 0 76 0z" fill="#ef5350"/><path d="M12 50h76" stroke="#2e7d32" stroke-width="7" stroke-linecap="round"/><circle cx="36" cy="63" r="3" fill="#3e2723"/><circle cx="50" cy="69" r="3" fill="#3e2723"/><circle cx="64" cy="62" r="3" fill="#3e2723"/>',
    strawberry: '<path d="M50 88c-20 0-32-14-32-30 0-11 14-16 32-16s32 5 32 16c0 16-12 30-32 30z" fill="#e53935"/><path d="M32 40l18-10 18 10-18 7z" fill="#43a047"/><circle cx="42" cy="60" r="2.4" fill="#fff3e0"/><circle cx="58" cy="60" r="2.4" fill="#fff3e0"/><circle cx="50" cy="72" r="2.4" fill="#fff3e0"/>',
    banana: '<path d="M24 30c4 32 24 52 54 50" stroke="#f9c23c" stroke-width="20" fill="none" stroke-linecap="round"/><path d="M24 30c4 32 24 52 54 50" stroke="#f6b02a" stroke-width="8" fill="none" stroke-linecap="round" opacity="0.5"/><circle cx="78" cy="79" r="4" fill="#8d6e63"/>',
    grape: '<circle cx="50" cy="32" r="10" fill="#8e5bd0"/><circle cx="36" cy="50" r="10" fill="#9b6bdc"/><circle cx="64" cy="50" r="10" fill="#9b6bdc"/><circle cx="50" cy="50" r="10" fill="#8352c7"/><circle cx="43" cy="68" r="10" fill="#8e5bd0"/><circle cx="57" cy="68" r="10" fill="#9b6bdc"/><path d="M50 22v-8" stroke="#6d4c41" stroke-width="5"/><ellipse cx="64" cy="14" rx="12" ry="7" fill="#66bb6a" transform="rotate(-18 64 14)"/>',
    peach: '<circle cx="50" cy="60" r="28" fill="#ffab91"/><path d="M50 32c2-12 8-18 16-20" stroke="#8d6e63" stroke-width="5" fill="none"/><ellipse cx="70" cy="16" rx="13" ry="7" fill="#66bb6a" transform="rotate(-20 70 16)"/><path d="M50 36c-3 16-3 30 0 44" stroke="#ff8a65" stroke-width="3" fill="none"/>',
    pear: '<path d="M50 88c-16 0-26-12-26-26 0-12 10-16 10-28 0-6 6-10 16-10s16 4 16 10c0 12 10 16 10 28 0 14-10 26-26 26z" fill="#c5e17a"/><path d="M50 24V12" stroke="#8d6e63" stroke-width="5"/><ellipse cx="64" cy="10" rx="11" ry="6" fill="#66bb6a" transform="rotate(-20 64 10)"/>',
    flower: '<path d="M50 62v28" stroke="#43a047" stroke-width="6"/><ellipse cx="36" cy="82" rx="13" ry="6" fill="#66bb6a" transform="rotate(-18 36 82)"/><circle cx="50" cy="20" r="12" fill="#f48fb1"/><circle cx="30" cy="36" r="12" fill="#f8bbd0"/><circle cx="70" cy="36" r="12" fill="#f8bbd0"/><circle cx="36" cy="56" r="12" fill="#f48fb1"/><circle cx="64" cy="56" r="12" fill="#f48fb1"/><circle cx="50" cy="40" r="12" fill="#ffd54f"/>',
    dog: '<ellipse cx="50" cy="56" rx="27" ry="25" fill="#d2a679"/><ellipse cx="24" cy="42" rx="10" ry="17" fill="#b07f52" transform="rotate(-18 24 42)"/><ellipse cx="76" cy="42" rx="10" ry="17" fill="#b07f52" transform="rotate(18 76 42)"/><ellipse cx="50" cy="68" rx="15" ry="11" fill="#f2d5b8"/><circle cx="41" cy="50" r="4.5" fill="#3e2723"/><circle cx="59" cy="50" r="4.5" fill="#3e2723"/><ellipse cx="50" cy="63" rx="6" ry="4.5" fill="#3e2723"/><path d="M50 68v5" stroke="#3e2723" stroke-width="3"/>',
    cat: '<path d="M22 40l6-22 18 12z" fill="#c9c2b6"/><path d="M78 40l-6-22-18 12z" fill="#c9c2b6"/><circle cx="50" cy="56" r="27" fill="#d9d3c8"/><circle cx="40" cy="50" r="4.5" fill="#3e2723"/><circle cx="60" cy="50" r="4.5" fill="#3e2723"/><path d="M50 60l-5 5h10z" fill="#f48fb1"/><path d="M28 60h14M28 68h14M72 60H58M72 68H58" stroke="#8d6e63" stroke-width="2.5"/>',
    rabbit: '<ellipse cx="38" cy="26" rx="8" ry="20" fill="#e6d9cf"/><ellipse cx="62" cy="26" rx="8" ry="20" fill="#e6d9cf"/><ellipse cx="38" cy="26" rx="3.5" ry="13" fill="#f8bbd0"/><ellipse cx="62" cy="26" rx="3.5" ry="13" fill="#f8bbd0"/><circle cx="50" cy="63" r="25" fill="#ece0d6"/><circle cx="41" cy="58" r="4.5" fill="#3e2723"/><circle cx="59" cy="58" r="4.5" fill="#3e2723"/><path d="M50 68l-4 4h8z" fill="#f48fb1"/>',
    bird: '<ellipse cx="48" cy="58" rx="28" ry="23" fill="#4fc3f7"/><circle cx="34" cy="46" r="15" fill="#81d4fa"/><path d="M22 46l-12 6 12 6z" fill="#ffb300"/><circle cx="28" cy="44" r="3.6" fill="#3e2723"/><path d="M46 66c10 6 20 4 26-2-8-2-16-4-26 2z" fill="#29b6f6"/>',
    fish: '<ellipse cx="46" cy="54" rx="28" ry="20" fill="#ff8a65"/><path d="M74 54l18-14v28z" fill="#ff7043"/><circle cx="30" cy="48" r="4" fill="#3e2723"/><path d="M44 36c6-8 14-10 20-8" stroke="#ffab91" stroke-width="4" fill="none"/><path d="M46 62c6 8 12 10 18 8" stroke="#ffab91" stroke-width="4" fill="none"/>',
    tiger: '<circle cx="50" cy="56" r="27" fill="#ffb74d"/><path d="M24 40l6-20 16 11z" fill="#ffb74d"/><path d="M76 40l-6-20-16 11z" fill="#ffb74d"/><path d="M30 44l10 3M70 44l-10 3M42 74l8 4 8-4" stroke="#5d4037" stroke-width="4" fill="none"/><circle cx="40" cy="52" r="4.5" fill="#3e2723"/><circle cx="60" cy="52" r="4.5" fill="#3e2723"/><ellipse cx="50" cy="64" rx="7" ry="5" fill="#ffccbc"/>',
    lion: '<circle cx="50" cy="54" r="34" fill="#f9a825"/><circle cx="50" cy="56" r="24" fill="#ffcc80"/><circle cx="41" cy="50" r="4.5" fill="#3e2723"/><circle cx="59" cy="50" r="4.5" fill="#3e2723"/><ellipse cx="50" cy="62" rx="6" ry="4.5" fill="#8d6e63"/><path d="M50 66v4" stroke="#8d6e63" stroke-width="2.5"/>',
    butterfly: '<ellipse cx="30" cy="38" rx="18" ry="15" fill="#ba68c8" transform="rotate(-20 30 38)"/><ellipse cx="70" cy="38" rx="18" ry="15" fill="#ba68c8" transform="rotate(20 70 38)"/><ellipse cx="32" cy="64" rx="16" ry="14" fill="#ce93d8" transform="rotate(20 32 64)"/><ellipse cx="68" cy="64" rx="16" ry="14" fill="#ce93d8" transform="rotate(-20 68 64)"/><rect x="46" y="30" width="8" height="44" rx="4" fill="#6d4c41"/><path d="M50 32l-8-12M50 32l8-12" stroke="#6d4c41" stroke-width="2.5"/>',
    book: '<rect x="18" y="22" width="64" height="58" rx="6" fill="#42a5f5"/><rect x="24" y="26" width="52" height="50" rx="4" fill="#fff8e1"/><path d="M50 26v50" stroke="#42a5f5" stroke-width="4"/><path d="M30 40h14M30 50h14M56 40h14M56 50h14" stroke="#b0bec5" stroke-width="3"/>',
    school: '<rect x="20" y="42" width="60" height="44" fill="#ffd54f"/><path d="M14 42l36-24 36 24z" fill="#ef6c00"/><rect x="44" y="62" width="16" height="24" fill="#8d6e63"/><rect x="28" y="50" width="12" height="10" fill="#e3f2fd"/><rect x="62" y="50" width="12" height="10" fill="#e3f2fd"/>',
    umbrella: '<path d="M10 54a40 40 0 0 1 80 0z" fill="#ef5350"/><path d="M10 54a40 40 0 0 1 80 0" fill="none" stroke="#c62828" stroke-width="3"/><path d="M50 54v26a10 10 0 0 0 20 0" stroke="#8d6e63" stroke-width="6" fill="none" stroke-linecap="round"/>',
    sea: '<path d="M8 58q14 -12 28 0t28 0 28 0v16q-14 12 -28 0t-28 0 -28 0z" fill="#4fc3f7"/><path d="M8 44q14 -10 28 0t28 0 28 0" stroke="#81d4fa" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="70" cy="26" r="8" fill="#ffd54f"/>',
    kimchi: '<ellipse cx="50" cy="66" rx="34" ry="16" fill="#e0e0e0"/><path d="M20 60q8 -22 30 -22t30 22q-8 12 -30 12t-30 -12z" fill="#d84315"/><path d="M32 52q10 -8 22 -6M28 62q14 -6 30 -2" stroke="#ff8a65" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M42 40q4 -10 14 -12" stroke="#8bc34a" stroke-width="5" fill="none" stroke-linecap="round"/>',
    cloud: '<circle cx="36" cy="52" r="18" fill="#e1f5fe"/><circle cx="62" cy="50" r="22" fill="#e1f5fe"/><circle cx="48" cy="38" r="16" fill="#e1f5fe"/><rect x="26" y="56" width="48" height="16" rx="8" fill="#e1f5fe"/>',
    sun: '<circle cx="50" cy="50" r="24" fill="#ffca28"/><g stroke="#ffb300" stroke-width="6" stroke-linecap="round"><path d="M50 8v10M50 82v10M8 50h10M82 50h10M20 20l7 7M73 73l7 7M80 20l-7 7M27 73l-7 7"/></g>',
    moon: '<path d="M62 12a40 40 0 1 0 24 66A32 32 0 0 1 62 12z" fill="#ffe082"/><circle cx="52" cy="34" r="4" fill="#ffd54f" opacity="0.8"/><circle cx="66" cy="54" r="3" fill="#ffd54f" opacity="0.8"/>',
    star: '<polygon points="50,10 62,38 92,38 67,56 76,86 50,68 24,86 33,56 8,38 38,38" fill="#ffca28"/>',
    tree: '<rect x="44" y="58" width="12" height="32" fill="#8d6e63"/><circle cx="50" cy="34" r="22" fill="#66bb6a"/><circle cx="32" cy="50" r="16" fill="#81c784"/><circle cx="68" cy="50" r="16" fill="#81c784"/>',
    ball: '<circle cx="50" cy="52" r="34" fill="#ffa726"/><path d="M50 18c-8 12-8 56 0 68M18 44c16 8 48 8 64 0" stroke="#fff3e0" stroke-width="5" fill="none"/><circle cx="50" cy="52" r="34" fill="none" stroke="#ef6c00" stroke-width="3"/>',
    kite: '<path d="M50 8l30 32-30 34-30-34z" fill="#7e57c2"/><path d="M50 8v66M20 40h60" stroke="#4527a0" stroke-width="3"/><path d="M50 74c-6 8 6 12 0 20" stroke="#7e57c2" stroke-width="4" fill="none"/>',
    egg: '<ellipse cx="50" cy="56" rx="28" ry="34" fill="#fff8e1" stroke="#ffe0b2" stroke-width="3"/><circle cx="42" cy="46" r="6" fill="#fff" opacity="0.9"/>',
    hat: '<path d="M18 62a32 22 0 0 1 64 0z" fill="#42a5f5"/><rect x="12" y="62" width="76" height="10" rx="5" fill="#1e88e5"/><circle cx="50" cy="36" r="6" fill="#bbdefb"/>',
    ice: '<polygon points="38,48 62,48 50,90" fill="#d7a25a"/><circle cx="50" cy="38" r="20" fill="#f8bbd0"/><circle cx="50" cy="24" r="9" fill="#f48fb1"/>',
    bus: '<rect x="10" y="26" width="80" height="46" rx="8" fill="#ffca28"/><rect x="18" y="34" width="20" height="16" fill="#e3f2fd"/><rect x="44" y="34" width="20" height="16" fill="#e3f2fd"/><rect x="70" y="34" width="12" height="16" fill="#e3f2fd"/><circle cx="30" cy="76" r="8" fill="#4e342e"/><circle cx="70" cy="76" r="8" fill="#4e342e"/>',
    house: '<path d="M8 46L50 12l42 34z" fill="#ef5350"/><rect x="20" y="44" width="60" height="40" fill="#ffe0b2"/><rect x="42" y="60" width="16" height="24" fill="#8d6e63"/><rect x="26" y="52" width="12" height="12" fill="#90caf9"/>',
    flowerpot: '<path d="M28 48h44l-6 40H34z" fill="#a1887f"/><ellipse cx="50" cy="48" rx="22" ry="6" fill="#8d6e63"/><path d="M50 42V22" stroke="#43a047" stroke-width="5"/><circle cx="50" cy="18" r="10" fill="#f48fb1"/>'
  };

  function icon(name, size, alt) {
    var body = ICONS[name] || ICONS.star;
    var s = size || 96;
    return '<svg class="pic" viewBox="0 0 100 100" width="' + s + '" height="' + s +
      '" role="img" aria-label="' + esc(alt || '그림') + '">' + body + '</svg>';
  }

  /* --------------------------------------------------------- 과목 · 영역 정의 */
  var SUBJECTS = [
    { key: 'korean', name: '국어', color: '#ff7a5c', soft: '#ffe7e0', emoji: '📖', note: '낱말과 문장' },
    { key: 'english', name: '영어', color: '#3f9bf5', soft: '#e2f0ff', emoji: '🌎', note: '알파벳과 단어' },
    { key: 'math', name: '수학', color: '#1fb8a0', soft: '#dcf6f0', emoji: '🔢', note: '수와 모양' }
  ];
  var SUBJECT_BY_KEY = {};
  SUBJECTS.forEach(function (s) { SUBJECT_BY_KEY[s.key] = s; });

  var UNITS = [
    { key: 'k_letter', subject: 'korean', name: '글자·받침 찾기', short: '받침 구분', emoji: '✏️' },
    { key: 'k_opposite', subject: 'korean', name: '반대말·짝꿍말', short: '반대말', emoji: '↔️' },
    { key: 'k_sentence', subject: 'korean', name: '알맞은 문장 완성', short: '문장 완성', emoji: '🧩' },
    { key: 'k_reading', subject: 'korean', name: '글의 내용 이해', short: '내용 이해', emoji: '📚' },
    { key: 'k_order', subject: 'korean', name: '낱말 순서·문장 만들기', short: '낱말 순서', emoji: '🔤' },
    { key: 'e_alphabet', subject: 'english', name: '알파벳 대소문자 짝꿍', short: '알파벳', emoji: '🔠' },
    { key: 'e_phonics', subject: 'english', name: '기초 파닉스(첫소리)', short: '첫소리', emoji: '🎵' },
    { key: 'e_word', subject: 'english', name: '기초 영단어 뜻 연결', short: '단어 뜻', emoji: '🖼️' },
    { key: 'e_greeting', subject: 'english', name: '인사·생활 표현', short: '인사 표현', emoji: '👋' },
    { key: 'm_count', subject: 'math', name: '수 세기·크기 비교', short: '수 세기', emoji: '🔢' },
    { key: 'm_add', subject: 'math', name: '덧셈(한 자리·받아올림)', short: '덧셈', emoji: '➕' },
    { key: 'm_sub', subject: 'math', name: '뺄셈(음수 없이)', short: '뺄셈', emoji: '➖' },
    { key: 'm_shape', subject: 'math', name: '모양 찾기', short: '모양', emoji: '🔺' },
    { key: 'm_clock', subject: 'math', name: '시계 보기(정각·30분)', short: '시계 보기', emoji: '🕒' }
  ];
  var UNIT_BY_KEY = {};
  UNITS.forEach(function (u) { UNIT_BY_KEY[u.key] = u; });

  var MODES = [
    { key: 'full', label: '국·영·수 종합 테스트', count: 15, perSubject: 5, desc: '15문항 · 과목당 5문항 · 약 8분', recommend: true },
    { key: 'korean', label: '국어 집중', count: 10, desc: '10문항 · 국어 5개 영역 · 약 6분' },
    { key: 'english', label: '영어 집중', count: 10, desc: '10문항 · 영어 4개 영역 · 약 6분' },
    { key: 'math', label: '수학 집중', count: 10, desc: '10문항 · 수학 5개 영역 · 약 6분' }
  ];
  var MODE_BY_KEY = {};
  MODES.forEach(function (m) { MODE_BY_KEY[m.key] = m; });

  /* ================================================================ 국어 데이터 */
  var LETTER_POOL = [
    { w: '수박', x: '수밖', hint: '여름에 시원하게 먹는 커다란 과일이에요.', icon: 'watermelon', alt: '수박 그림', note: '‘박’의 받침은 ‘ㄱ’이에요. ‘밖’은 받침이 ‘ㄲ’이라서 이 낱말에는 쓰지 않아요.' },
    { w: '꽃', x: '꼳', hint: '봄에 피어서 냄새가 아주 좋아요.', icon: 'flower', alt: '꽃 그림', note: '‘꽃’의 받침은 ‘ㅊ’이에요. ‘ㄷ’ 받침으로는 쓰지 않아요.' },
    { w: '강아지', x: '강아찌', hint: '멍멍 하고 짖는 귀여운 동물이에요.', icon: 'dog', alt: '강아지 그림', note: '‘지’에는 받침이 없어요. ‘찌’처럼 세게 소리 내지 않아요.' },
    { w: '책상', x: '책쌍', hint: '책을 올려놓고 공부하는 가구예요.', icon: 'book', alt: '책 그림', note: '‘상’에는 받침 ‘ㅇ’이 있어요. ‘쌍’은 뜻이 다른 낱말이에요.' },
    { w: '학교', x: '학꾜', hint: '친구들과 함께 공부하러 가는 곳이에요.', icon: 'school', alt: '학교 그림', note: '‘교’는 세게 소리 내지 않고 ‘교’로 써요. ‘꾜’는 틀린 표기예요.' },
    { w: '사과', x: '사꽈', hint: '빨갛고 동그란 과일이에요.', icon: 'apple', alt: '사과 그림', note: '‘과’는 ‘ㄱ+ㅘ’로 써요. 세게 소리 내는 ‘꽈’로 쓰지 않아요.' },
    { w: '바다', x: '바당', hint: '넓고 파란 물이 있는 곳이에요.', icon: 'sea', alt: '바다 그림', note: '‘다’에는 받침이 없어요. ‘당’은 받침 ‘ㅇ’이 붙은 다른 말이에요.' },
    { w: '우산', x: '우싼', hint: '비가 올 때 머리 위로 펼쳐요.', icon: 'umbrella', alt: '우산 그림', note: '‘산’은 ‘ㅅ’으로 시작해요. ‘싼’처럼 세게 쓰지 않아요.' },
    { w: '구름', x: '구럼', hint: '하늘에 둥실둥실 떠 있어요.', icon: 'cloud', alt: '구름 그림', note: '‘름’은 ‘ㄹ+ㅡ+ㅁ’이에요. ‘럼’은 ‘ㄹ+ㅓ+ㅁ’이라 달라요.' },
    { w: '호랑이', x: '호랑히', hint: '줄무늬가 있고 용감한 동물이에요.', icon: 'tiger', alt: '호랑이 그림', note: '‘이’에는 받침이 없어요. ‘히’로 쓰지 않아요.' },
    { w: '사자', x: '사짜', hint: '동물원에 사는 용감한 동물이에요.', icon: 'lion', alt: '사자 그림', note: '‘자’는 세게 소리 내지 않고 ‘자’로 써요.' },
    { w: '딸기', x: '딸끼', hint: '빨갛고 작은 과일이에요.', icon: 'strawberry', alt: '딸기 그림', note: '‘기’에는 받침이 없어요. ‘끼’처럼 세게 쓰지 않아요.' },
    { w: '나비', x: '나피', hint: '꽃 사이를 팔랑팔랑 날아다녀요.', icon: 'butterfly', alt: '나비 그림', note: '‘비’는 ‘ㅂ’소리로 시작하는 ‘비’예요. ‘피’와 달라요.' },
    { w: '운동장', x: '운동짱', hint: '학교에서 친구들과 뛰어노는 넓은 곳이에요.', icon: 'school', alt: '운동장 그림', note: '‘장’에는 받침 ‘ㅇ’이 있어요. ‘짱’처럼 세게 쓰지 않아요.' },
    { w: '김치', x: '김취', hint: '빨갛고 매운 우리나라 반찬이에요.', icon: 'kimchi', alt: '김치 그림', note: '‘치’에는 받침이 없어요. ‘취’는 다른 글자예요.' }
  ];

  function genLetter() {
    var item = pick(LETTER_POOL);
    var rest = LETTER_POOL.filter(function (o) {
      return o.w !== item.w && o.w !== item.x && o.x !== item.w && o.x !== item.x;
    });
    var others = sample(rest, 2).map(function (o) { return o.w; });
    var opts = shuffle([item.w, item.x].concat(others));
    var stem = '그림과 설명을 보고 <b>바르게 쓴 낱말</b>을 골라 보세요.'
      + '<br><span class="q-hint">' + esc(item.hint) + '</span>';
    return {
      stem: stem,
      visual: icon(item.icon, 108, item.alt),
      options: opts.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
      answerIndex: opts.indexOf(item.w),
      explanation: '<b>‘' + esc(item.w) + '’</b>가 맞아요.<br>' + esc(item.note)
    };
  }

  /* --- 반대말 --- */
  var OPPOSITES = [
    { a: '작아요', t: '코끼리는 크고, 개미는 {}.', pair: '크다 ↔ 작다', tip: '크기의 반대말은 ‘작다’예요.' },
    { a: '짧아요', t: '기린의 목은 길고, 토끼의 꼬리는 {}.', pair: '길다 ↔ 짧다', tip: '길이의 반대말은 ‘짧다’예요.' },
    { a: '낮아요', t: '산은 높고, 작은 언덕은 {}.', pair: '높다 ↔ 낮다', tip: '높이의 반대말은 ‘낮다’예요.' },
    { a: '추워요', t: '여름은 덥고, 겨울은 {}.', pair: '덥다 ↔ 춥다', tip: '더위의 반대말은 ‘추위’예요.' },
    { a: '느려요', t: '자동차는 빠르고, 거북이는 {}.', pair: '빠르다 ↔ 느리다', tip: '속도의 반대말은 ‘느리다’예요.' },
    { a: '어두워요', t: '낮에는 밝고, 밤에는 {}.', pair: '밝다 ↔ 어둡다', tip: '밝기의 반대말은 ‘어둡다’예요.' },
    { a: '울어요', t: '기분이 좋으면 웃고, 슬프면 {}.', pair: '웃다 ↔ 울다', tip: '웃음의 반대말은 ‘울다’예요.' },
    { a: '닫아요', t: '문을 열고 들어간 뒤에는 문을 {}.', pair: '열다 ↔ 닫다', tip: '‘열다’의 반대말은 ‘닫다’예요.' },
    { a: '적어요', t: '친구가 많으면 즐겁고, 친구가 {} 쓸쓸해요.', pair: '많다 ↔ 적다', tip: '많음의 반대말은 ‘적다’예요.' },
    { a: '가벼워요', t: '코끼리는 무겁고, 새의 깃털은 {}.', pair: '무겁다 ↔ 가볍다', tip: '무게의 반대말은 ‘가볍다’예요.' },
    { a: '낡았어요', t: '새 신발은 새것이고, 오래 신은 신발은 {}.', pair: '새롭다 ↔ 낡다', tip: '새것의 반대말은 ‘낡은 것’이에요.' },
    { a: '좁아요', t: '운동장은 넓고, 작은 방은 {}.', pair: '넓다 ↔ 좁다', tip: '넓이의 반대말은 ‘좁다’예요.' },
    { a: '슬퍼요', t: '선물을 받으면 기쁘고, 친구가 아프면 {}.', pair: '기쁘다 ↔ 슬프다', tip: '기쁨의 반대말은 ‘슬픔’이에요.' }
  ];

  function genOpposite() {
    var item = pick(OPPOSITES);
    var others = sample(OPPOSITES.filter(function (o) { return o.a !== item.a; }), 3)
      .map(function (o) { return o.a; });
    var opts = shuffle([item.a].concat(others));
    var style = rnd() < 0.75;
    var stem = style
      ? '문장을 읽고 <b>빈칸에 알맞은 말</b>을 골라 보세요.<br><span class="q-body">' + esc(item.t.replace('{}', '○○')) + '</span>'
      : '<b>‘' + esc(item.pair.split(' ↔ ')[0]) + '’</b>의 반대말을 골라 보세요.'
        + '<br><span class="q-hint">문장에 넣어 보면 더 쉬워요.</span>';
    return {
      stem: stem,
      visual: '',
      options: opts.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
      answerIndex: opts.indexOf(item.a),
      explanation: '빈칸에는 <b>‘' + esc(item.a) + '’</b>가 들어가요.<br>'
        + esc(item.pair) + ' — ' + esc(item.tip)
    };
  }

  /* --- 문장 완성 (조사·서술어 호응) --- */
  var SUBJ_NOUNS = ['동생', '선생님', '형', '삼촌', '친구', '엄마', '아빠', '할머니', '고양이', '강아지', '토끼', '누나', '오빠'];
  var SUBJ_PREDS = ['학교에 갔어요', '밥을 맛있게 먹었어요', '노래를 신나게 불렀어요', '공원에서 신나게 놀았어요', '재미있는 책을 읽었어요'];
  var OBJ_ITEMS = [
    { w: '사과', p: '먹었어요' }, { w: '책', p: '읽었어요' }, { w: '우유', p: '마셨어요' },
    { w: '공', p: '찼어요' }, { w: '그림', p: '그렸어요' }, { w: '김밥', p: '먹었어요' }
  ];
  var VERB_FRAMES = [
    { s: '목이 말라서 물을 ___', a: '마셨어요', bad: ['먹었어요', '신었어요', '읽었어요'] },
    { s: '배가 고파서 밥을 ___', a: '먹었어요', bad: ['마셨어요', '읽었어요', '신었어요'] },
    { s: '발에 운동화를 ___', a: '신었어요', bad: ['읽었어요', '마셨어요', '먹었어요'] },
    { s: '도서관에서 재미있는 책을 ___', a: '읽었어요', bad: ['먹었어요', '신었어요', '마셨어요'] },
    { s: '공원에서 자전거를 ___', a: '탔어요', bad: ['읽었어요', '먹었어요', '마셨어요'] },
    { s: '도화지에 예쁜 그림을 ___', a: '그렸어요', bad: ['탔어요', '먹었어요', '마셨어요'] },
    { s: '노래를 신나게 ___', a: '불렀어요', bad: ['그렸어요', '탔어요', '마셨어요'] },
    { s: '운동장에서 친구와 공을 ___', a: '찼어요', bad: ['마셨어요', '읽었어요', '그렸어요'] },
    { s: '추운 겨울이라 두꺼운 옷을 ___', a: '입었어요', bad: ['마셨어요', '탔어요', '읽었어요'] },
    { s: '비가 와서 우산을 ___', a: '썼어요', bad: ['먹었어요', '탔어요', '그렸어요'] }
  ];

  function genSentence() {
    var form = pick(['subj', 'subj', 'obj', 'verb']);
    if (form === 'subj') {
      var noun = pick(SUBJ_NOUNS);
      var pred = pick(SUBJ_PREDS);
      var correct = josa(noun, '이가').slice(noun.length); /* 이 or 가 */
      var opts = shuffle([correct, correct === '이' ? '가' : '이', '를', '에']);
      return {
        stem: '문장을 읽고 <b>빈칸에 알맞은 조사</b>를 골라 보세요.<br><span class="q-body">' + esc(noun) + '___ ' + esc(pred) + '.</span>',
        visual: '',
        options: opts.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
        answerIndex: opts.indexOf(correct),
        explanation: '‘' + esc(noun) + '’의 마지막 글자에 받침이 ' + (hasJong(noun) ? '<b>있어서 ‘이’</b>' : '<b>없어서 ‘가’</b>')
          + '를 붙여요.<br>그래서 ‘' + esc(josa(noun, '이가')) + '’라고 말해요.'
      };
    }
    if (form === 'obj') {
      var it = pick(OBJ_ITEMS);
      var corr = josa(it.w, '을를').slice(it.w.length);
      var o2 = shuffle([corr, '가', '에', '이']);
      return {
        stem: '문장을 읽고 <b>빈칸에 알맞은 조사</b>를 골라 보세요.<br><span class="q-body">나는 ' + esc(it.w) + '___ ' + esc(it.p) + '.</span>',
        visual: '',
        options: o2.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
        answerIndex: o2.indexOf(corr),
        explanation: esc(josa(it.w, '은는')) + ' ‘무엇을’ 자리예요. 받침이 ' + (hasJong(it.w) ? '<b>있으니 ‘을’</b>' : '<b>없으니 ‘를’</b>')
          + '을 붙여요.<br>그래서 ‘' + esc(josa(it.w, '을를')) + ' ' + esc(it.p) + '.’처럼 말해요.'
      };
    }
    var fr = pick(VERB_FRAMES);
    var vopts = shuffle([fr.a].concat(fr.bad));
    return {
      stem: '문장을 읽고 <b>빈칸에 알맞은 말</b>을 골라 보세요.<br><span class="q-body">' + esc(fr.s.replace('___', '○○')) + '</span>',
      visual: '',
      options: vopts.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
      answerIndex: vopts.indexOf(fr.a),
      explanation: '이 문장에는 <b>‘' + esc(fr.a.replace('요', '')) + '’</b>가 자연스러워요.<br>'
        + '‘' + esc(fr.s.replace('___', fr.a)) + '’처럼 말해 보세요.'
    };
  }

  /* --- 글의 내용 이해 --- */
  var R_NAMES = ['지민', '서연', '민준', '하은', '도윤', '지우', '수아', '예준', '하린', '시우'];
  var R_FRIENDS = ['수진', '영호', '나래', '민서', '준수', '가온', '다온', '유나'];
  var R_PLACES = ['공원', '도서관', '운동장', '놀이터', '시장', '미술관'];
  var R_ACTS = ['그네를 탔어요', '책을 읽었어요', '축구를 했어요', '그림을 그렸어요', '비눗방울을 불었어요'];
  var R_FRUITS = ['사과', '바나나', '딸기', '포도', '수박'];
  var R_FLOWERS = ['민들레', '진달래', '해바라기', '코스모스', '장미'];
  var R_WEAR = ['두꺼운 외투', '빨간 목도리', '털장갑'];
  var R_SNOW = ['눈사람', '눈토끼', '눈싸움', '모래성'];
  var R_POT = ['화분', '화단', '책상', '마당'];

  function otherNames(list, answer, n) {
    return sample(list.filter(function (v) { return v !== answer; }), n);
  }

  function genReading() {
    var tpl = pick([1, 2, 3, 4, 5]);
    var hero = pick(R_NAMES);
    var H = josa(hero, '은는');      /* 서연은 / 지민은 */
    var Hg = josa(hero, '이가');     /* 서연이 / 지민이 */
    if (tpl === 1) {
      var place = pick(R_PLACES);
      var friend = pick(R_FRIENDS);
      var act = pick(R_ACTS);
      var story = H + ' 아침 일찍 ' + place + '에 갔어요. 그곳에서 ' + josa(friend, '을를') + ' 만나 함께 ' + act + '. '
        + H + ' 집에 돌아와서도 기분이 아주 좋았어요.';
      var which = pick(['friend', 'place', 'act']);
      if (which === 'friend') {
        var fw = otherNames(R_FRIENDS, friend, 3);
        var fo = shuffle([friend].concat(fw));
        return {
          stem: '글을 읽고 물음에 답해 보세요.<br><span class="q-story">' + esc(story) + '</span>'
            + '<br><b>' + esc(Hg) + ' 만난 친구의 이름은 무엇인가요?</b>',
          visual: '', options: fo.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
          answerIndex: fo.indexOf(friend),
          explanation: '글에 <b>‘' + esc(place) + '에서 ' + esc(josa(friend, '을를')) + ' 만나 함께 ' + esc(act) + '.’</b>라고 나와요.<br>그래서 만난 친구는 ' + qSay(friend) + ' 해요.'
        };
      }
      if (which === 'place') {
        var pw = otherNames(R_PLACES, place, 3);
        var po = shuffle([place].concat(pw));
        return {
          stem: '글을 읽고 물음에 답해 보세요.<br><span class="q-story">' + esc(story) + '</span>'
            + '<br><b>' + esc(H) + ' 어디에 갔나요?</b>',
          visual: '', options: po.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
          answerIndex: po.indexOf(place),
          explanation: '글의 첫 문장에 <b>‘아침 일찍 ' + esc(place) + '에 갔어요.’</b>라고 나와요.'
        };
      }
      var aw = otherNames(R_ACTS, act, 3);
      var ao = shuffle([act].concat(aw));
      return {
        stem: '글을 읽고 물음에 답해 보세요.<br><span class="q-story">' + esc(story) + '</span>'
          + '<br><b>' + esc(H) + ' 친구와 함께 한 일은 무엇인가요?</b>',
        visual: '', options: ao.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
        answerIndex: ao.indexOf(act),
        explanation: '글에 <b>‘함께 ' + esc(act) + '.’</b>라고 나와요. 그래서 함께 한 일은 ' + qSay(act) + ' 해요.'
      };
    }
    if (tpl === 2) {
      var wear = pick(R_WEAR);
      var thing = pick(R_SNOW.slice(0, 3));
      var story2 = '겨울이 되었어요. 밖에는 눈이 소복소복 내렸어요. ' + H + ' ' + wear + '를 입고 밖에 나갔어요. '
        + '눈을 모아 ' + josa(thing, '을를') + ' 만들었어요. 손이 시려웠지만 아주 즐거웠어요.';
      var tw = otherNames(R_SNOW.concat(['종이비행기', '집']), thing, 3);
      var to = shuffle([thing].concat(tw));
      return {
        stem: '글을 읽고 물음에 답해 보세요.<br><span class="q-story">' + esc(story2) + '</span>'
          + '<br><b>' + esc(H) + ' 무엇을 만들었나요?</b>',
        visual: '', options: to.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
        answerIndex: to.indexOf(thing),
        explanation: '글에 <b>‘눈을 모아 ' + esc(josa(thing, '을를')) + ' 만들었어요.’</b>라고 나와요.<br>그래서 만든 것은 ' + qSay(thing) + ' 해요.'
      };
    }
    if (tpl === 3) {
      var fr3 = pick(R_FRIENDS);
      var story3 = '오늘은 비가 왔어요. ' + H + ' 우산을 챙겼어요. 그런데 ' + josa(fr3, '은는') + ' 우산이 없었어요. '
        + H + ' ' + josa(fr3, '과와') + ' 우산을 같이 썼어요.';
      var f3w = otherNames(R_FRIENDS.concat(['선생님']), fr3, 3);
      var f3o = shuffle([fr3].concat(f3w));
      return {
        stem: '글을 읽고 물음에 답해 보세요.<br><span class="q-story">' + esc(story3) + '</span>'
          + '<br><b>' + esc(H) + ' 누구와 우산을 같이 썼나요?</b>',
        visual: '', options: f3o.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
        answerIndex: f3o.indexOf(fr3),
        explanation: '글의 마지막 문장에 <b>‘' + esc(josa(fr3, '과와')) + ' 우산을 같이 썼어요.’</b>라고 나와요.'
      };
    }
    if (tpl === 4) {
      var fruit = pick(R_FRUITS);
      var story4 = H + ' ' + josa(fruit, '을를') + ' 아주 좋아해요. 그래서 엄마와 함께 ' + josa(fruit, '을를') + ' 사러 갔어요. '
        + H + ' ' + josa(fruit, '을를') + ' 두 봉지나 샀어요.';
      var frw = otherNames(R_FRUITS, fruit, 3);
      var fro = shuffle([fruit].concat(frw));
      return {
        stem: '글을 읽고 물음에 답해 보세요.<br><span class="q-story">' + esc(story4) + '</span>'
          + '<br><b>' + esc(H) + ' 무엇을 사러 갔나요?</b>',
        visual: '', options: fro.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
        answerIndex: fro.indexOf(fruit),
        explanation: '글에 <b>‘' + esc(josa(fruit, '을를')) + ' 사러 갔어요.’</b>라고 나와요. 그래서 사러 간 것은 ' + qSay(fruit) + ' 해요.'
      };
    }
    var flower = pick(R_FLOWERS);
    var pot = pick(R_POT);
    var story5 = H + ' 공원에서 예쁜 ' + josa(flower, '을를') + ' 보았어요. '
      + H + ' 꽃을 집에 가져와 ' + pot + '에 심었어요. 매일 물을 주었어요.';
    var p5w = otherNames(R_POT, pot, 3);
    var p5o = shuffle([pot].concat(p5w));
    return {
      stem: '글을 읽고 물음에 답해 보세요.<br><span class="q-story">' + esc(story5) + '</span>'
        + '<br><b>' + esc(H) + ' 꽃을 어디에 심었나요?</b>',
      visual: '', options: p5o.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
      answerIndex: p5o.indexOf(pot),
      explanation: '글에 <b>‘꽃을 집에 가져와 ' + esc(pot) + '에 심었어요.’</b>라고 나와요.<br>그래서 꽃을 심은 곳은 ' + qSay(pot) + ' 해요.'
    };
  }

  /* --- 낱말 순서 --- */
  var ORDER_SETS = [
    { w: ['나는', '사과를', '맛있게', '먹었어요'], s: '나는 사과를 맛있게 먹었어요.' },
    { w: ['동생이', '공원에서', '신나게', '뛰었어요'], s: '동생이 공원에서 신나게 뛰었어요.' },
    { w: ['우리는', '도서관에서', '책을', '읽었어요'], s: '우리는 도서관에서 책을 읽었어요.' },
    { w: ['할머니가', '맛있는', '김치를', '만드셨어요'], s: '할머니가 맛있는 김치를 만드셨어요.' },
    { w: ['고양이가', '소파에서', '쿨쿨', '잤어요'], s: '고양이가 소파에서 쿨쿨 잤어요.' },
    { w: ['친구와', '운동장에서', '즐겁게', '놀았어요'], s: '친구와 운동장에서 즐겁게 놀았어요.' },
    { w: ['나는', '매일', '아침에', '우유를', '마셔요'], s: '나는 매일 아침에 우유를 마셔요.' },
    { w: ['아빠가', '주말에', '맛있는', '저녁을', '해 주셨어요'], s: '아빠가 주말에 맛있는 저녁을 해 주셨어요.' },
    { w: ['동생과', '함께', '비눗방울을', '불었어요'], s: '동생과 함께 비눗방울을 불었어요.' }
  ];

  function genOrder() {
    var set = pick(ORDER_SETS);
    var words = set.w;
    var verb = words[words.length - 1];
    var makeWrong = function (mode) {
      var arr = words.slice();
      var rest = arr.filter(function (w) { return w !== verb; });
      if (mode === 0) return [verb].concat(rest);
      if (mode === 1) {
        var cut = Math.max(1, Math.floor(rest.length / 2));
        return rest.slice(cut).concat([verb]).concat(rest.slice(0, cut));
      }
      return rest.concat(); /* 동사를 빼고 만든 문장 (동사가 마지막이 아님) */
    };
    var wrongs = [];
    [0, 1, 2].forEach(function (m) {
      var w = makeWrong(m).join(' ');
      if (w !== set.s && w.indexOf(verb) !== w.length - verb.length && wrongs.indexOf(w) === -1) wrongs.push(w);
    });
    if (wrongs.length < 3) {
      wrongs.push(verb + ' ' + words.slice(0, words.length - 1).join(' '));
      wrongs.push(words.slice(0, words.length - 1).concat(['그리고', verb]).join(' '));
    }
    wrongs = wrongs.filter(function (w, i, a) { return w !== set.s && a.indexOf(w) === i; }).slice(0, 3);
    var opts = shuffle([set.s].concat(wrongs));
    var cards = shuffle(words).map(function (w) {
      return '<span class="word-card">' + esc(w) + '</span>';
    }).join('');
    return {
      stem: '섞인 낱말 카드를 보고 <b>바른 문장</b>을 골라 보세요.<br><span class="q-hint">서술어(‘~요’)는 문장의 맨 뒤에 와요.</span>',
      visual: '<div class="word-cards">' + cards + '</div>',
      options: opts.map(function (o) { return { html: esc(o), label: o }; }),
      answerIndex: opts.indexOf(set.s),
      explanation: '바른 문장은 <b>‘' + esc(set.s) + '’</b>예요.<br>‘누가 · 어디서 · 무엇을 · 어떻게 했어요’ 순서로 놓으면 문장이 자연스러워요.'
    };
  }

  /* ================================================================ 영어 데이터 */
  var UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function genAlphabet() {
    var idx = ri(0, 25);
    var up = UPPER.charAt(idx);
    var low = up.toLowerCase();
    var u2l = rnd() < 0.5;
    var pool = [];
    UPPER.split('').forEach(function (ch, i) {
      if (i !== idx) pool.push(u2l ? ch.toLowerCase() : ch);
    });
    var opts = shuffle([u2l ? low : up].concat(sample(pool, 3)));
    var target = u2l ? up : low;
    return {
      stem: (u2l ? '대문자' : '소문자') + ' <b>' + target + '</b>의 짝이 되는 '
        + (u2l ? '<b>소문자</b>' : '<b>대문자</b>') + '를 골라 보세요.',
      visual: '<div class="alpha-card">' + esc(target) + '</div>',
      options: opts.map(function (o) { return { html: '<b class="letter">' + esc(o) + '</b>', label: o }; }),
      answerIndex: opts.indexOf(u2l ? low : up),
      explanation: '대문자 ‘' + esc(up) + '’의 짝은 소문자 ' + qSay(low) + ' 해요.<br>모양은 다르지만 같은 알파벳이에요.'
    };
  }

  var PHONICS = [
    { w: 'apple', ko: '사과', icon: 'apple', l: 'a' },
    { w: 'ball', ko: '공', icon: 'ball', l: 'b' },
    { w: 'cat', ko: '고양이', icon: 'cat', l: 'c' },
    { w: 'dog', ko: '강아지', icon: 'dog', l: 'd' },
    { w: 'egg', ko: '달걀', icon: 'egg', l: 'e' },
    { w: 'fish', ko: '물고기', icon: 'fish', l: 'f' },
    { w: 'hat', ko: '모자', icon: 'hat', l: 'h' },
    { w: 'ice', ko: '얼음', icon: 'ice', l: 'i' },
    { w: 'kite', ko: '연', icon: 'kite', l: 'k' },
    { w: 'lion', ko: '사자', icon: 'lion', l: 'l' },
    { w: 'moon', ko: '달', icon: 'moon', l: 'm' },
    { w: 'sun', ko: '해', icon: 'sun', l: 's' },
    { w: 'star', ko: '별', icon: 'star', l: 's' },
    { w: 'tree', ko: '나무', icon: 'tree', l: 't' },
    { w: 'book', ko: '책', icon: 'book', l: 'b' },
    { w: 'bus', ko: '버스', icon: 'bus', l: 'b' },
    { w: 'rabbit', ko: '토끼', icon: 'rabbit', l: 'r' },
    { w: 'bird', ko: '새', icon: 'bird', l: 'b' },
    { w: 'peach', ko: '복숭아', icon: 'peach', l: 'p' },
    { w: 'grape', ko: '포도', icon: 'grape', l: 'g' },
    { w: 'flower', ko: '꽃', icon: 'flower', l: 'f' },
    { w: 'house', ko: '집', icon: 'house', l: 'h' }
  ];
  var LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');

  function genPhonics() {
    var item = pick(PHONICS);
    if (rnd() < 0.6) {
      var pool = LETTERS.filter(function (l) { return l !== item.l; });
      var opts = shuffle([item.l].concat(sample(pool, 3)));
      return {
        stem: '그림을 보고 <b>첫소리 글자</b>를 골라 보세요.<br><span class="q-hint">' + esc(item.w) + ' · ' + esc(item.ko) + '</span>',
        visual: icon(item.icon, 116, item.ko + ' 그림'),
        options: opts.map(function (o) { return { html: '<b class="letter">' + esc(o) + '</b>', label: o }; }),
        answerIndex: opts.indexOf(item.l),
        explanation: '‘' + esc(item.w) + '’ 첫소리는 <b>‘' + esc(item.l) + '’</b>' + ieyoStr(item.l) + '.<br>‘' + esc(item.l) + '’ 소리를 크게 내어 말해 보세요.'
      };
    }
    var others = sample(PHONICS.filter(function (p) { return p.w !== item.w; }), 3).map(function (p) { return p.w; });
    var wopts = shuffle([item.w].concat(others));
    return {
      stem: '그림과 같은 뜻을 가진 <b>영어 단어</b>를 골라 보세요.<br><span class="q-hint">첫소리: ' + esc(item.l.toUpperCase()) + '</span>',
      visual: icon(item.icon, 116, item.ko + ' 그림'),
      options: wopts.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
      answerIndex: wopts.indexOf(item.w),
      explanation: '그림의 낱말은 ' + qSay(item.ko) + ' 해요. 영어로는 <b>' + qSay(item.w) + '</b> 해요.'
    };
  }

  var WORD_SETS = {
    animal: [
      { en: 'dog', ko: '개', icon: 'dog' }, { en: 'cat', ko: '고양이', icon: 'cat' },
      { en: 'bird', ko: '새', icon: 'bird' }, { en: 'fish', ko: '물고기', icon: 'fish' },
      { en: 'rabbit', ko: '토끼', icon: 'rabbit' }, { en: 'lion', ko: '사자', icon: 'lion' },
      { en: 'pig', ko: '돼지' }, { en: 'duck', ko: '오리' }, { en: 'cow', ko: '소' }, { en: 'tiger', ko: '호랑이', icon: 'tiger' }
    ],
    color: [
      { en: 'red', ko: '빨강', hex: '#ef5350' }, { en: 'blue', ko: '파랑', hex: '#42a5f5' },
      { en: 'yellow', ko: '노랑', hex: '#ffca28' }, { en: 'green', ko: '초록', hex: '#66bb6a' },
      { en: 'black', ko: '검정', hex: '#37474f' }, { en: 'white', ko: '하양', hex: '#ffffff' },
      { en: 'pink', ko: '분홍', hex: '#f48fb1' }, { en: 'orange', ko: '주황', hex: '#ff9800' },
      { en: 'purple', ko: '보라', hex: '#9575cd' }, { en: 'brown', ko: '갈색', hex: '#8d6e63' }
    ],
    number: [
      { en: 'one', ko: '1' }, { en: 'two', ko: '2' }, { en: 'three', ko: '3' }, { en: 'four', ko: '4' },
      { en: 'five', ko: '5' }, { en: 'six', ko: '6' }, { en: 'seven', ko: '7' }, { en: 'eight', ko: '8' },
      { en: 'nine', ko: '9' }, { en: 'ten', ko: '10' }
    ],
    fruit: [
      { en: 'apple', ko: '사과', icon: 'apple' }, { en: 'banana', ko: '바나나', icon: 'banana' },
      { en: 'grape', ko: '포도', icon: 'grape' }, { en: 'strawberry', ko: '딸기', icon: 'strawberry' },
      { en: 'watermelon', ko: '수박', icon: 'watermelon' }, { en: 'peach', ko: '복숭아', icon: 'peach' },
      { en: 'pear', ko: '배', icon: 'pear' }
    ],
    family: [
      { en: 'mom', ko: '엄마' }, { en: 'dad', ko: '아빠' }, { en: 'grandmother', ko: '할머니' },
      { en: 'grandfather', ko: '할아버지' }, { en: 'baby', ko: '아기' }, { en: 'family', ko: '가족' }
    ]
  };

  function genWord() {
    var catKey = pick(['animal', 'color', 'number', 'fruit', 'family']);
    var set = WORD_SETS[catKey];
    var item = pick(set);
    var en2ko = rnd() < 0.5;
    var others = sample(set.filter(function (x) { return x.en !== item.en; }), 3);
    var visual = '';
    if (catKey === 'color') {
      visual = '<div class="swatch" style="background:' + item.hex + '"></div>';
    } else if (item.icon) {
      visual = icon(item.icon, 110, item.ko + ' 그림');
    }
    if (en2ko) {
      var opts = shuffle([item.ko].concat(others.map(function (o) { return o.ko; })));
      return {
        stem: '<b>' + esc(item.en) + '</b>의 뜻을 골라 보세요.',
        visual: visual,
        options: opts.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
        answerIndex: opts.indexOf(item.ko),
        explanation: '‘' + esc(item.en) + '’는 <b>‘' + esc(item.ko) + '’</b>라는 뜻이에요.<br>소리 내어 세 번 읽어 보세요: ' + esc(item.en)
      };
    }
    var opts2 = shuffle([item.en].concat(others.map(function (o) { return o.en; })));
    return {
      stem: '<b>‘' + esc(item.ko) + '’</b>를 영어로 하면 무엇일까요?',
      visual: visual,
      options: opts2.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
      answerIndex: opts2.indexOf(item.en),
      explanation: '‘' + esc(item.ko) + '’는 영어로 <b>' + qSay(item.en) + '</b> 해요.'
    };
  }

  var GREETINGS = [
    { en: 'Good morning!', ko: '좋은 아침이에요!', scene: '아침에 일어나 가족에게 인사할 때', emoji: '🌅', bad: ['Good night!', 'Thank you!', 'Goodbye!'] },
    { en: 'Goodbye!', ko: '안녕히 가세요!', scene: '친구와 헤어질 때', emoji: '👋', bad: ['Hello!', 'Good morning!', "I'm sorry."] },
    { en: 'Thank you!', ko: '고마워요!', scene: '친구가 우산을 빌려주었을 때', emoji: '🙏', bad: ["I'm sorry.", 'Good night!', 'How are you?'] },
    { en: "I'm sorry.", ko: '미안해요.', scene: '친구의 신발을 밟았을 때', emoji: '😢', bad: ['Thank you!', 'Nice to meet you.', 'Good morning!'] },
    { en: 'Good night!', ko: '잘 자요!', scene: '밤에 잠자리에 들 때', emoji: '🌙', bad: ['Good morning!', 'Hello!', 'Excuse me.'] },
    { en: 'Nice to meet you.', ko: '만나서 반가워요.', scene: '처음 만난 친구에게 인사할 때', emoji: '🤝', bad: ['Goodbye!', "I'm sorry.", 'Thank you!'] },
    { en: "I'm fine, thank you.", ko: '잘 지내요, 고마워요.', scene: '친구가 “How are you?”라고 물었을 때', emoji: '🙂', bad: ["I'm sorry.", 'Good night!', 'Nice to meet you.'] },
    { en: 'Excuse me.', ko: '실례합니다.', scene: '사람들 사이를 지나갈 때', emoji: '🙋', bad: ['Thank you!', 'Good night!', 'How are you?'] },
    { en: 'See you tomorrow!', ko: '내일 만나!', scene: '오늘 헤어지며 내일 다시 만날 때', emoji: '📅', bad: ['Good morning!', 'Thank you!', "I'm sorry."] }
  ];

  function genGreeting() {
    var item = pick(GREETINGS);
    if (rnd() < 0.6) {
      var opts = shuffle([item.en].concat(item.bad.slice(0, 3)));
      return {
        stem: '<b>' + esc(item.scene) + '</b>에 알맞은 영어 표현을 골라 보세요.',
        visual: '<div class="greet-scene">' + esc(item.emoji || '💬') + '</div>',
        options: opts.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
        answerIndex: opts.indexOf(item.en),
        explanation: '이때는 <b>‘' + esc(item.en) + '’</b>라고 해요.<br>뜻: ‘' + esc(item.ko) + '’'
      };
    }
    var kopt = shuffle([item.ko].concat(sample(GREETINGS.filter(function (g) { return g.ko !== item.ko; }), 3).map(function (g) { return g.ko; })));
    return {
      stem: '<b>‘' + esc(item.en) + '’</b>의 뜻으로 알맞은 것을 골라 보세요.',
      visual: '<div class="bubble">' + esc(item.en) + '</div>',
      options: kopt.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
      answerIndex: kopt.indexOf(item.ko),
      explanation: '‘' + esc(item.en) + '’는 <b>‘' + esc(item.ko) + '’</b>라는 뜻이에요.'
    };
  }

  /* ================================================================ 수학 데이터 */
  function numOptions(ans, deltas, count) {
    var want = count || 4;
    var set = [ans];
    var guard = 0;
    while (set.length < want && guard < 300) {
      var v = ans + pick(deltas);
      if (v >= 0 && set.indexOf(v) === -1) set.push(v);
      guard++;
    }
    return shuffle(set);
  }

  function repeatIcon(name, n, size) {
    var out = '';
    for (var i = 0; i < n; i++) out += icon(name, size || 44, '그림');
    return '<div class="count-grid">' + out + '</div>';
  }

  var COUNT_ICONS = ['apple', 'star', 'ball', 'flower', 'fish', 'strawberry'];

  function genCount() {
    var form = pick(['count', 'count', 'compare', 'skip']);
    if (form === 'count') {
      var n = ri(3, 12);
      var ic = pick(COUNT_ICONS);
      var opts = numOptions(n, [1, 2, 3, -1, -2, -3, 4], 4).filter(function (v) { return v > 0; });
      while (opts.length < 4) opts = numOptions(n, [1, 2, 3, -1, -2, -3, 4, 5], 4).filter(function (v) { return v > 0; });
      return {
        stem: '그림은 모두 <b>몇 개</b>일까요? 하나씩 세어 보세요.',
        visual: repeatIcon(ic, n, 46),
        options: opts.map(function (o) { return { html: '<b>' + o + '개</b>', label: o + '개' }; }),
        answerIndex: opts.indexOf(n),
        explanation: '그림을 하나씩 세면 <b>' + n + '개</b>예요.<br>1부터 ' + n + '까지 손으로 짚으며 세어 보세요.'
      };
    }
    if (form === 'compare') {
      var same = rnd() < 0.18;
      var a = ri(1, 50), b = same ? a : ri(1, 50);
      var guard = 0;
      while (!same && a === b && guard++ < 20) b = ri(1, 50);
      var corr = a > b ? '>' : a < b ? '<' : '=';
      var opts2 = shuffle(['>', '<', '=']);
      return {
        stem: '두 수를 비교해 <b>알맞은 기호</b>를 골라 보세요.',
        visual: '<div class="cmp-nums"><span>' + a + '</span><span class="cmp-blank">?</span><span>' + b + '</span></div>',
        options: opts2.map(function (o) { return { html: '<b class="sym">' + esc(o) + '</b>', label: o }; }),
        answerIndex: opts2.indexOf(corr),
        explanation: corr === '='
          ? '두 수가 같아서 <b>=</b>를 써요. ' + a + ' = ' + b
          : (a > b ? josaNum(a, '은는') + ' ' + b + '보다 크니까 <b>' + a + ' > ' + b + '</b>' + ieyo(b) + '.'
            : josaNum(a, '은는') + ' ' + b + '보다 작으니까 <b>' + a + ' < ' + b + '</b>' + ieyo(b) + '.'),
        verify: function () { return (a > b ? '>' : a < b ? '<' : '=') === corr; }
      };
    }
    var step = pick([2, 5, 10]);
    var start = step;
    var seq = [start, start + step, start + step * 2, start + step * 3, start + step * 4];
    var blankAt = ri(1, 3);
    var answer = seq[blankAt];
    var shown = seq.map(function (v, i) { return i == blankAt ? '???' : String(v); }).join(' , ');
    var sopt = numOptions(answer, [step, -step, 1, -1, step * 2], 4).filter(function (v) { return v > 0; });
    while (sopt.length < 4) sopt = numOptions(answer, [step, -step, 1, -1, step * 2, 2, -2], 4).filter(function (v) { return v > 0; });
    return {
      stem: '<b>' + step + '씩</b> 뛰어서 세고 있어요. 빈칸에 들어갈 수를 골라 보세요.',
      visual: '<div class="seq-row">' + shown.split(' , ').map(function (v) {
        return '<span class="seq-chip' + (v === '???' ? ' is-blank' : '') + '">' + v + '</span>';
      }).join('') + '</div>',
      options: sopt.map(function (o) { return { html: '<b>' + o + '</b>', label: String(o) }; }),
      answerIndex: sopt.indexOf(answer),
      explanation: '<b>' + step + '씩</b> 커지고 있어요: ' + seq.join(', ') + '.<br>그래서 빈칸은 <b>' + answer + '</b>예요.'
    };
  }

  function genAdd() {
    var form = pick(['basic', 'basic', 'tow', 'tow', 'twotwo']);
    var a, b, sum;
    if (form === 'basic') {
      a = ri(2, 9); b = ri(2, 9);
    } else if (form === 'tow') {
      a = ri(11, 49); b = ri(2, 9);
    } else {
      a = ri(11, 44);
      b = ri(11, 44);
      var a1 = a % 10, b1 = b % 10;
      if (a1 + b1 > 9) b = b - b1 + Math.max(0, 9 - a1);
    }
    sum = a + b;
    var opts = numOptions(sum, [1, -1, 2, -2, 10, -10], 4).filter(function (v) { return v >= 0; });
    var guard = 0;
    while (opts.length < 4 && guard++ < 40) {
      opts = numOptions(sum, [1, -1, 2, -2, 10, -10, 3, -3], 4).filter(function (v) { return v >= 0; });
    }
    var visual = (a <= 9 && b <= 9)
      ? '<div class="calc-visual"><span class="grp">' + repeatIcon('apple', a, 30) + '</span><b class="plus">+</b><span class="grp">' + repeatIcon('apple', b, 30) + '</span></div>'
      : '<div class="calc-line"><span>' + a + '</span><b class="plus">+</b><span>' + b + '</span><b class="plus">=</b><span class="qmark">?</span></div>';
    var carry = a >= 10 && (a % 10) + (b % 10) >= 10;
    var expl;
    if (a < 10 && sum <= 10) {
      expl = a + '에서 ' + josaNum(b, '을를') + ' 더 세면 <b>' + sum + '</b>' + ieyo(sum) + '.<br>'
        + '손가락으로 ' + josaNum(a, '을를') + ' 먼저 세고, ' + josaNum(b, '을를') + ' 더 세어 보세요.';
    } else if (a < 10) {
      expl = a + '에 ' + josaNum(b, '을를') + ' 더하면 <b>' + sum + '</b>' + ieyo(sum) + '.<br>'
        + '먼저 ' + josaNum(10 - a, '을를') + ' 더해 10을 만들고, 남은 ' + josaNum(b - (10 - a), '을를') + ' 더해요. 그래서 ' + josaNum(sum, '이가') + ' 돼요.';
    } else if (carry) {
      expl = '일의 자리끼리 더하면 ' + (a % 10) + ' + ' + (b % 10) + ' = ' + ((a % 10) + (b % 10)) + ieyo((a % 10) + (b % 10)) + '.<br>'
        + '10을 넘으니까 십의 자리에 1을 올려요. 그래서 <b>' + a + ' + ' + b + ' = ' + sum + '</b>' + ieyo(sum) + '.';
    } else {
      expl = '일의 자리끼리 더하면 ' + (a % 10) + ' + ' + (b % 10) + ' = ' + ((a % 10) + (b % 10)) + '이고, 십의 자리는 그대로예요.<br>'
        + '그래서 <b>' + a + ' + ' + b + ' = ' + sum + '</b>' + ieyo(sum) + '.';
    }
    return {
      stem: '더하면 얼마일까요? <b>알맞은 답</b>을 골라 보세요.',
      visual: visual,
      options: opts.map(function (o) { return { html: '<b>' + o + '</b>', label: String(o) }; }),
      answerIndex: opts.indexOf(sum),
      explanation: expl,
      verify: function () { return a + b === sum; }
    };
  }

  function genSub() {
    var form = pick(['basic', 'basic', 'tow', 'tow', 'twotwo']);
    var a, b, diff;
    if (form === 'basic') {
      a = ri(5, 18); b = ri(1, a - 1);
    } else if (form === 'tow') {
      a = ri(11, 49); b = ri(2, 9);
      if (b >= a) b = a - 1;
    } else {
      a = ri(25, 49); b = ri(11, 19);
      if (b >= a) b = a - 1;
    }
    diff = a - b;
    var opts = numOptions(diff, [1, -1, 2, -2, 10, -10], 4).filter(function (v) { return v >= 0; });
    var guard = 0;
    while (opts.length < 4 && guard++ < 40) {
      opts = numOptions(diff, [1, -1, 2, -2, 10, -10, 3, -3], 4).filter(function (v) { return v >= 0; });
    }
    var visual = (a <= 9 && b <= 9)
      ? '<div class="calc-visual"><span class="grp">' + repeatIcon('apple', a, 30) + '</span><b class="plus">−</b><span class="grp">' + repeatIcon('apple', b, 30) + '</span></div>'
      : '<div class="calc-line"><span>' + a + '</span><b class="plus">−</b><span>' + b + '</span><b class="plus">=</b><span class="qmark">?</span></div>';
    var expl;
    if (a < 10) {
      expl = a + '에서 ' + josaNum(b, '을를') + ' 빼면 <b>' + diff + '</b>' + ieyo(diff) + '.<br>'
        + a + '개를 놓고 ' + josaNum(b, '을를') + ' 하나씩 지우면 ' + josaNum(diff, '이가') + ' 남아요.';
    } else if (b < 10) {
      var borrow = (a % 10) < b;
      if (borrow) {
        expl = '일의 자리 ' + (a % 10) + '에서 ' + josaNum(b, '을를') + ' 뺄 수 없어요.<br>'
          + '십의 자리에서 10을 하나 받아와 ' + (10 + (a % 10)) + ' − ' + b + ' = ' + josaNum(10 + (a % 10) - b, '으로로') + ' 계산해요. '
          + '그래서 <b>' + a + ' − ' + b + ' = ' + diff + '</b>' + ieyo(diff) + '.';
      } else {
        expl = '일의 자리끼리 빼면 ' + (a % 10) + ' − ' + b + ' = ' + ((a % 10) - b) + '이고, 십의 자리는 그대로예요.<br>'
          + '그래서 <b>' + a + ' − ' + b + ' = ' + diff + '</b>' + ieyo(diff) + '.';
      }
    } else {
      var a1 = a % 10, b1 = b % 10;
      var at = Math.floor(a / 10), bt = Math.floor(b / 10);
      if (a1 >= b1) {
        expl = '십의 자리끼리, 일의 자리끼리 빼요.<br>일의 자리 ' + a1 + ' − ' + b1 + ' = ' + (a1 - b1)
          + ', 십의 자리 ' + at + ' − ' + bt + ' = ' + (at - bt) + '.<br>그래서 <b>' + a + ' − ' + b + ' = ' + diff + '</b>' + ieyo(diff) + '.';
      } else {
        expl = '일의 자리 ' + a1 + '에서 ' + josaNum(b1, '을를') + ' 뺄 수 없어 십의 자리에서 10을 하나 받아와요.<br>'
          + (10 + a1) + ' − ' + b1 + ' = ' + (10 + a1 - b1) + ', 십의 자리는 ' + (at - 1) + ' − ' + bt + ' = ' + (at - 1 - bt) + '.<br>'
          + '그래서 <b>' + a + ' − ' + b + ' = ' + diff + '</b>' + ieyo(diff) + '.';
      }
    }
    return {
      stem: '빼면 얼마일까요? <b>알맞은 답</b>을 골라 보세요.<br><span class="q-hint">답은 0보다 작아지지 않아요.</span>',
      visual: visual,
      options: opts.map(function (o) { return { html: '<b>' + o + '</b>', label: String(o) }; }),
      answerIndex: opts.indexOf(diff),
      explanation: expl,
      verify: function () { return a - b === diff; }
    };
  }

  function starPoints(r) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var ang = (-90 + i * 36) * Math.PI / 180;
      var rr = i % 2 === 0 ? r : r * 0.44;
      pts.push((Math.cos(ang) * rr).toFixed(1) + ',' + (Math.sin(ang) * rr).toFixed(1));
    }
    return pts.join(' ');
  }
  function shapeBody(kind, s, color) {
    switch (kind) {
      case 'tri': return '<polygon points="0,' + (-s) + ' ' + (s * 0.9).toFixed(1) + ',' + (s * 0.62).toFixed(1) + ' ' + (-s * 0.9).toFixed(1) + ',' + (s * 0.62).toFixed(1) + '" fill="' + color + '"/>';
      case 'sq': return '<rect x="' + (-s * 0.82).toFixed(1) + '" y="' + (-s * 0.82).toFixed(1) + '" width="' + (s * 1.64).toFixed(1) + '" height="' + (s * 1.64).toFixed(1) + '" rx="5" fill="' + color + '"/>';
      case 'circ': return '<circle cx="0" cy="0" r="' + (s * 0.95).toFixed(1) + '" fill="' + color + '"/>';
      case 'star': return '<polygon points="' + starPoints(s) + '" fill="' + color + '"/>';
      case 'dia': return '<polygon points="0,' + (-s) + ' ' + s + ',0 0,' + s + ' ' + (-s) + ',0" fill="' + color + '"/>';
      default: return '<circle cx="0" cy="0" r="' + s + '" fill="' + color + '"/>';
    }
  }
  var SHAPE_NAMES = { tri: '세모', sq: '네모', circ: '동그라미', star: '별', dia: '마름모' };
  var SHAPE_COLORS = ['#ff8a65', '#4fc3f7', '#ffd54f', '#81c784', '#ba68c8'];

  function genShape() {
    var form = pick(['name', 'count', 'count', 'pick']);
    if (form === 'name') {
      var kind = pick(['tri', 'sq', 'circ', 'star', 'dia']);
      var nm = SHAPE_NAMES[kind];
      var opts = shuffle([nm].concat(otherNames(['세모', '네모', '동그라미', '별', '마름모'], nm, 3)));
      return {
        stem: '이 모양의 이름은 무엇일까요?',
        visual: '<svg class="shape-one" viewBox="0 0 220 200" width="220" height="200" role="img" aria-label="도형 그림">'
          + '<g transform="translate(110,100)">' + shapeBody(kind, 62, pick(SHAPE_COLORS)) + '</g></svg>',
        options: opts.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
        answerIndex: opts.indexOf(nm),
        explanation: '이 모양은 <b>' + nm + '</b>예요.'
          + (kind === 'tri' ? '<br>뾰족한 곳이 3개, 곧은 선이 3개예요.' : kind === 'sq' ? '<br>곧은 선 4개로 둘러싸여 있어요.' : kind === 'circ' ? '<br>뾰족한 곳이 하나도 없이 둥글어요.' : kind === 'star' ? '<br>뾰족한 곳이 5개예요.' : '<br>네모를 45도 돌려 놓은 모양이에요.')
      };
    }
    if (form === 'count') {
      var target = pick(['tri', 'sq', 'circ']);
      var kinds = ['tri', 'sq', 'circ'];
      var n = ri(2, 4);
      var items = [];
      for (var i = 0; i < n; i++) items.push({ k: target, x: 40 + i * 62, y: 50 + (i % 2) * 22 });
      var otherN = ri(2, 4);
      var guard = 0;
      while (items.length < n + otherN && guard++ < 60) {
        var k = pick(kinds.filter(function (kk) { return kk !== target; }));
        if (items.filter(function (it) { return it.k === k; }).length >= 2) continue;
        items.push({ k: k, x: 40 + (items.length * 53) % 300, y: 130 + (items.length % 2) * 18 });
      }
      items = shuffle(items);
      var perRow = Math.min(5, items.length);
      var rows = Math.ceil(items.length / perRow);
      var cell = 78;
      var vw = perRow * cell + 24;
      var vh = rows * cell + 20;
      var body = items.map(function (it, idx) {
        var x = 12 + cell / 2 + (idx % perRow) * cell;
        var y = 10 + cell / 2 + Math.floor(idx / perRow) * cell;
        return '<g transform="translate(' + x + ',' + y + ')">' + shapeBody(it.k, 24, SHAPE_COLORS[idx % SHAPE_COLORS.length]) + '</g>';
      }).join('');
      var ansCount = items.filter(function (it) { return it.k === target; }).length;
      var copts = numOptions(ansCount, [1, -1, 2, -2], 4).filter(function (v) { return v > 0; });
      while (copts.length < 4) copts = numOptions(ansCount, [1, -1, 2, -2, 3], 4).filter(function (v) { return v > 0; });
      return {
        stem: '그림 속 <b>' + SHAPE_NAMES[target] + '는 몇 개</b>일까요?',
        visual: '<svg class="shape-many" viewBox="0 0 ' + vw + ' ' + vh + '" width="' + vw + '" height="' + vh + '" role="img" aria-label="여러 도형 그림">' + body + '</svg>',
        options: copts.map(function (o) { return { html: '<b>' + o + '개</b>', label: o + '개' }; }),
        answerIndex: copts.indexOf(ansCount),
        explanation: SHAPE_NAMES[target] + '만 찾아 세면 <b>' + ansCount + '개</b>예요.<br>다른 모양과 섞여 있으니 하나씩 짚어 보세요.'
      };
    }
    /* 특징으로 모양 고르기: 보기 그림 3개 (글자 라벨 없이) */
    var want = pick(['tri', 'sq', 'circ']);
    var pool = shuffle(['tri', 'sq', 'circ']).slice(0, 3);
    if (pool.indexOf(want) === -1) pool[0] = want;
    var vopts = shuffle(pool);
    var desc = want === 'tri' ? '뾰족한 곳이 3개인 모양' : want === 'sq' ? '곧은 선 4개로 둘러싸인 모양' : '뾰족한 곳이 없이 둥근 모양';
    return {
      stem: '<b>' + desc + '</b>은 어느 것일까요?',
      visual: '',
      options: vopts.map(function (k, i) {
        return {
          html: '<svg viewBox="0 0 120 120" width="90" height="90" aria-hidden="true"><g transform="translate(60,64)">' + shapeBody(k, 42, SHAPE_COLORS[i]) + '</g></svg>',
          label: '보기 ' + (i + 1)
        };
      }),
      answerIndex: vopts.indexOf(want),
      explanation: '<b>' + SHAPE_NAMES[want] + '</b>가 정답이에요.<br>' + desc + '이 바로 ' + SHAPE_NAMES[want] + '예요.'
    };
  }

  function clockSvg(h, m) {
    var cx = 100, cy = 100;
    var parts = ['<circle cx="100" cy="100" r="88" fill="#fffdf6" stroke="#f0b429" stroke-width="8"/>'];
    for (var i = 1; i <= 12; i++) {
      var a = (i * 30 - 90) * Math.PI / 180;
      var x = cx + Math.cos(a) * 68, y = cy + Math.sin(a) * 68;
      parts.push('<text x="' + x.toFixed(1) + '" y="' + (y + 6.5).toFixed(1) + '" text-anchor="middle" class="clock-num">' + i + '</text>');
    }
    var hourAng = ((h % 12) + m / 60) * 30 - 90;
    var minAng = m * 6 - 90;
    parts.push('<line x1="100" y1="100" x2="' + (cx + Math.cos(hourAng * Math.PI / 180) * 44).toFixed(1) + '" y2="' + (cy + Math.sin(hourAng * Math.PI / 180) * 44).toFixed(1) + '" stroke="#2b2a33" stroke-width="10" stroke-linecap="round"/>');
    parts.push('<line x1="100" y1="100" x2="' + (cx + Math.cos(minAng * Math.PI / 180) * 66).toFixed(1) + '" y2="' + (cy + Math.sin(minAng * Math.PI / 180) * 66).toFixed(1) + '" stroke="#ff7a5c" stroke-width="6" stroke-linecap="round"/>');
    parts.push('<circle cx="100" cy="100" r="8" fill="#2b2a33"/>');
    return '<svg class="clock" viewBox="0 0 200 200" width="210" height="210" role="img" aria-label="아날로그 시계">' + parts.join('') + '</svg>';
  }

  function timeLabel(h, m) { return h + '시' + (m ? ' ' + m + '분' : ''); }

  function genClock() {
    var h = ri(1, 12);
    var m = rnd() < 0.5 ? 0 : 30;
    var ans = timeLabel(h, m);
    var h2 = h === 12 ? 1 : h + 1;
    var h0 = h === 1 ? 12 : h - 1;
    var pool = [
      timeLabel(h, m === 0 ? 30 : 0),
      timeLabel(h2, m),
      timeLabel(h0, m)
    ].filter(function (v, i, arr) { return v !== ans && arr.indexOf(v) === i; });
    var opts = shuffle([ans].concat(pool.slice(0, 3)));
    var expl = m === 0
      ? '긴바늘이 숫자 <b>12</b>를 가리키면 <b>정각</b>이에요.<br>짧은바늘이 <b>' + josaNum(h, '을를') + '</b> 가리키니 <b>' + ans + '</b>' + ieyoStr(ans) + '.'
      : '긴바늘이 숫자 <b>6</b>을 가리키면 <b>30분</b>이에요.<br>짧은바늘은 ' + josaNum(h, '과와') + ' ' + h2 + ' 사이에 있으니 <b>' + ans + '</b>' + ieyoStr(ans) + '.';
    return {
      stem: '시계가 가리키는 시각은 <b>몇 시</b>일까요?',
      visual: clockSvg(h, m),
      options: opts.map(function (o) { return { html: '<b>' + esc(o) + '</b>', label: o }; }),
      answerIndex: opts.indexOf(ans),
      explanation: expl,
      verify: function () { return timeLabel(h, m) === ans && opts.filter(function (o) { return o === ans; }).length === 1; }
    };
  }

  /* ================================================================ 검증 · 출제 */
  var GEN = {
    k_letter: genLetter,
    k_opposite: genOpposite,
    k_sentence: genSentence,
    k_reading: genReading,
    k_order: genOrder,
    e_alphabet: genAlphabet,
    e_phonics: genPhonics,
    e_word: genWord,
    e_greeting: genGreeting,
    m_count: genCount,
    m_add: genAdd,
    m_sub: genSub,
    m_shape: genShape,
    m_clock: genClock
  };

  var lastErrors = [];
  function validate(q) {
    var errs = [];
    if (!q || typeof q !== 'object') return ['no-question'];
    if (!q.stem || !strip(q.stem)) errs.push('stem');
    if (!Array.isArray(q.options) || q.options.length < 3) errs.push('options');
    else {
      if (q.answerIndex == null || q.answerIndex < 0 || q.answerIndex >= q.options.length) errs.push('answerIndex');
      var labels = q.options.map(function (o) {
        return String(o && o.label != null ? o.label : '').toLowerCase().replace(/\s+/g, ' ').trim();
      });
      if (labels.some(function (l) { return !l; })) errs.push('empty-label');
      var seen = {};
      labels.forEach(function (l) { seen[l] = (seen[l] || 0) + 1; });
      if (Object.keys(seen).some(function (k) { return seen[k] > 1; })) errs.push('dup-option');
      if (q.options.some(function (o) { return !o || !o.html; })) errs.push('option-html');
    }
    if (!q.explanation) errs.push('explanation');
    if (typeof q.verify === 'function') {
      try { if (!q.verify()) errs.push('verify'); } catch (e) { errs.push('verify-error'); }
    }
    return errs;
  }

  function buildQuestion(unitKey) {
    var gen = GEN[unitKey];
    if (!gen) return null;
    var errors = [];
    for (var t = 0; t < 30; t++) {
      var q = gen();
      var errs = validate(q);
      if (!errs.length) {
        q.unitKey = unitKey;
        q.subject = UNIT_BY_KEY[unitKey].subject;
        return q;
      }
      errors.push(errs.join(','));
    }
    lastErrors = errors;
    return null;
  }

  function planUnits(subjectKey, count) {
    var keys = UNITS.filter(function (u) { return u.subject === subjectKey; }).map(function (u) { return u.key; });
    var out = [];
    while (out.length < count) {
      var order = shuffle(keys);
      for (var i = 0; i < order.length && out.length < count; i++) out.push(order[i]);
    }
    return out;
  }

  function generateQuiz(modeKey) {
    var mode = MODE_BY_KEY[modeKey] || MODE_BY_KEY.full;
    var plan;
    if (modeKey === 'full' || !MODE_BY_KEY[modeKey]) {
      plan = planUnits('korean', 5).concat(planUnits('english', 5), planUnits('math', 5));
      plan = shuffle(plan);
    } else {
      plan = planUnits(modeKey, 10);
    }
    var out = [];
    var usedStems = {};
    plan.forEach(function (unitKey) {
      var q = null;
      for (var tries = 0; tries < 8; tries++) {
        var cand = buildQuestion(unitKey);
        if (!cand) continue;
        var key = strip(cand.stem) + '|' + cand.options.map(function (o) { return o.label; }).join(',');
        if (usedStems[key]) continue;
        usedStems[key] = 1;
        q = cand;
        break;
      }
      if (q) out.push(q);
    });
    return out;
  }

  global.StudyEngine = {
    setSeed: setSeed,
    SUBJECTS: SUBJECTS,
    SUBJECT_BY_KEY: SUBJECT_BY_KEY,
    UNITS: UNITS,
    UNIT_BY_KEY: UNIT_BY_KEY,
    MODES: MODES,
    MODE_BY_KEY: MODE_BY_KEY,
    generateQuiz: generateQuiz,
    buildQuestion: buildQuestion,
    validate: validate,
    lastErrors: function () { return lastErrors.slice(); },
    icon: icon
  };
})(typeof window !== 'undefined' ? window : globalThis);
