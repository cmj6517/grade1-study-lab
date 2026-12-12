/* ============================================================================
   GRADE 1 STUDY LAB — 파트너 캐릭터 도감 (오리지널 SVG 6종)
   ----------------------------------------------------------------------------
   모든 캐릭터는 이 파일에서 직접 그린 SVG입니다. 외부 이미지·상표를 쓰지 않았어요.
   · Lv.1 피카링(노란 전기 꼬마 토끼) · Lv.2 삐약이(새싹 병아리)
   · Lv.3 뭉치(구름 강아지)       · Lv.4 토리(불꽃 아기 여우)
   · Lv.5 퐁이(물방울 펭귄)       · Lv.6 루나(별빛 드래곤)
   ========================================================================== */
(function (global) {
  'use strict';

  var CHARACTERS = [
    {
      id: 'pikaring', name: '피카링', level: 1, color: '#ffc93c',
      tag: '노란 전기 꼬마 토끼', greet: '삐리리! 오늘도 반짝반짝!',
      cheers: ['삐리리~ 같이 풀면 신나!', '한 문제씩 차근차근 가자!', '너의 반짝이는 생각을 보여 줘!', '틀려도 괜찮아, 다시 하면 되니까!']
    },
    {
      id: 'ppiyak', name: '삐약이', level: 2, color: '#ffe27a',
      tag: '새싹 병아리', greet: '삐약! 새싹처럼 쑥쑥 자라자!',
      cheers: ['삐약삐약! 잘 하고 있어!', '오늘도 한 뼘 자랐어!', '새싹처럼 쑥쑥!', '너는 할 수 있어, 삐약!']
    },
    {
      id: 'mungchi', name: '뭉치', level: 3, color: '#8fd0f5',
      tag: '구름 강아지', greet: '멍! 구름처럼 가볍게 가자!',
      cheers: ['멍멍! 천천히 읽어도 괜찮아!', '구름 위를 걷는 기분이야!', '내가 옆에 있을게, 멍!', '한 번 더 생각하면 반짝!']
    },
    {
      id: 'tori', name: '토리', level: 4, color: '#ff8a4c',
      tag: '불꽃 아기 여우', greet: '후끈! 오늘은 불꽃처럼!',
      cheers: ['후끈! 집중력 최고야!', '불꽃처럼 반짝이고 있어!', '포기하지 않는 게 멋져!', '틀린 문제가 보물이야!']
    },
    {
      id: 'pongi', name: '퐁이', level: 5, color: '#54c8ee',
      tag: '물방울 펭귄', greet: '퐁! 물방울처럼 반짝!',
      cheers: ['퐁! 마음이 차분해진다!', '물방울처럼 동글동글 생각해 봐!', '퐁퐁! 조금씩 앞으로!', '숨 고르고, 다시 한 번!']
    },
    {
      id: 'luna', name: '루나', level: 6, color: '#b79bff',
      tag: '별빛 드래곤', greet: '반짝! 별빛처럼 빛나자!',
      cheers: ['반짝반짝, 별처럼 빛나!', '루나가 별빛으로 응원할게!', '네 안에 별이 하나 더 켜졌어!', '어떤 문제도 무섭지 않아!']
    }
  ];

  var BY_ID = {};
  CHARACTERS.forEach(function (c) { BY_ID[c.id] = c; });

  /* ------------------------------------------------------------- 레벨 · XP */
  var LEVEL_XP = [0, 120, 300, 540, 840, 1200]; /* index = level-1 */

  function levelFor(xp) {
    xp = Math.max(0, Number(xp) || 0);
    var lv = 1;
    for (var i = 0; i < LEVEL_XP.length; i++) if (xp >= LEVEL_XP[i]) lv = i + 1;
    return Math.min(lv, CHARACTERS.length);
  }
  function xpForLevel(lv) { return LEVEL_XP[Math.max(0, Math.min(LEVEL_XP.length - 1, lv - 1))]; }
  function levelInfo(xp) {
    var lv = levelFor(xp);
    var cur = xpForLevel(lv);
    var next = lv >= CHARACTERS.length ? null : xpForLevel(lv + 1);
    return {
      level: lv,
      xp: Math.max(0, Number(xp) || 0),
      levelStart: cur,
      nextXp: next,
      intoLevel: Math.max(0, Math.max(0, Number(xp) || 0) - cur),
      need: next == null ? 0 : next - Math.max(0, Number(xp) || 0),
      span: next == null ? 1 : next - cur,
      pct: next == null ? 100 : Math.max(0, Math.min(100, Math.round((Math.max(0, Number(xp) || 0) - cur) / (next - cur) * 100))),
      max: lv >= CHARACTERS.length,
      unlocked: CHARACTERS.filter(function (c) { return c.level <= lv; })
    };
  }
  /* 테스트 1회 완료 시 XP */
  function xpGain(res) {
    var base = 50;
    var perCorrect = 8;
    var perfect = 0;
    (res.subjects || []).forEach(function (s) { if (s.total > 0 && s.correct === s.total) perfect++; });
    return base + (res.correct || 0) * perCorrect + perfect * 20 + ((res.score || 0) >= 80 ? 15 : 0);
  }

  /* --------------------------------------------------------------- 그림자 */
  function shadow() {
    return '<ellipse cx="100" cy="184" rx="54" ry="9" fill="#e9d9c6" opacity="0.55"/>';
  }
  function eyes(lx, rx, y, r, opts) {
    var o = opts || {};
    var col = o.color || '#3b2f4a';
    var out = '';
    out += '<ellipse cx="' + lx + '" cy="' + y + '" rx="' + r + '" ry="' + (r * 1.12) + '" fill="' + col + '"/>';
    out += '<ellipse cx="' + rx + '" cy="' + y + '" rx="' + r + '" ry="' + (r * 1.12) + '" fill="' + col + '"/>';
    out += '<circle cx="' + (lx - r * 0.3) + '" cy="' + (y - r * 0.45) + '" r="' + (r * 0.38) + '" fill="#fff"/>';
    out += '<circle cx="' + (rx - r * 0.3) + '" cy="' + (y - r * 0.45) + '" r="' + (r * 0.38) + '" fill="#fff"/>';
    out += '<circle cx="' + (lx + r * 0.3) + '" cy="' + (y + r * 0.4) + '" r="' + (r * 0.18) + '" fill="#fff" opacity="0.8"/>';
    out += '<circle cx="' + (rx + r * 0.3) + '" cy="' + (y + r * 0.4) + '" r="' + (r * 0.18) + '" fill="#fff" opacity="0.8"/>';
    return out;
  }
  function blush() {
    return '<ellipse cx="66" cy="128" rx="10" ry="6.5" fill="#ff9aa2" opacity="0.6"/>'
      + '<ellipse cx="134" cy="128" rx="10" ry="6.5" fill="#ff9aa2" opacity="0.6"/>';
  }
  function smile(y, w) {
    var half = (w || 16) / 2;
    return '<path d="M' + (100 - half) + ' ' + y + ' q' + half + ' ' + (half * 0.95) + ' ' + (w || 16) + ' 0" stroke="#3b2f4a" stroke-width="3.4" fill="none" stroke-linecap="round"/>';
  }

  var ART = {
    /* -------------------------------------------------- Lv.1 피카링 (전기 토끼) */
    pikaring: function (u) {
      return '<defs>'
        + '<linearGradient id="pk' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a8"/><stop offset="1" stop-color="#ffc42e"/></linearGradient>'
        + '<linearGradient id="pk2' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd95e"/><stop offset="1" stop-color="#f2a71b"/></linearGradient>'
        + '</defs>'
        + shadow()
        /* 귀 */
        + '<path d="M72 74 C58 40 60 18 74 12 C88 6 94 26 92 60 Z" fill="url(#pk' + u + ')" stroke="#e0a413" stroke-width="2.5"/>'
        + '<path d="M128 74 C142 40 140 18 126 12 C112 6 106 26 108 60 Z" fill="url(#pk' + u + ')" stroke="#e0a413" stroke-width="2.5"/>'
        + '<path d="M74 16 l6 12 -8 3 7 11" fill="none" stroke="#f2a71b" stroke-width="3" stroke-linecap="round"/>'
        /* 몸통 */
        + '<ellipse cx="100" cy="118" rx="52" ry="48" fill="url(#pk' + u + ')" stroke="#e0a413" stroke-width="3"/>'
        + '<ellipse cx="86" cy="150" rx="34" ry="20" fill="#fff6c9" opacity="0.75"/>'
        /* 볼 전기 표시 */
        + '<path d="M52 118 l10 0 -6 9 8 -1 -11 13 3 -11 -7 1 Z" fill="#f5a623" opacity="0.9"/>'
        + '<path d="M148 118 l-10 0 6 9 -8 -1 11 13 -3 -11 7 1 Z" fill="#f5a623" opacity="0.9"/>'
        + blush()
        + eyes(82, 118, 110, 7.4)
        + '<ellipse cx="100" cy="126" rx="5" ry="3.6" fill="#3b2f4a"/>'
        + smile(133, 18)
        + '<ellipse cx="80" cy="172" rx="13" ry="8" fill="#ffd95e" stroke="#e0a413" stroke-width="2.5"/>'
        + '<ellipse cx="120" cy="172" rx="13" ry="8" fill="#ffd95e" stroke="#e0a413" stroke-width="2.5"/>'
        + '<path d="M150 138 l12 10 -10 4 8 12 -13 -3" fill="none" stroke="#f2a71b" stroke-width="3.5" stroke-linecap="round"/>';
    },
    /* -------------------------------------------------- Lv.2 삐약이 (새싹 병아리) */
    ppiyak: function (u) {
      return '<defs>'
        + '<linearGradient id="pp' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="1" stop-color="#ffcc47"/></linearGradient>'
        + '</defs>'
        + shadow()
        /* 새싹 */
        + '<path d="M100 62 C100 48 100 40 100 34" stroke="#4caf50" stroke-width="5" stroke-linecap="round"/>'
        + '<path d="M100 36 C86 34 76 26 74 14 C88 12 98 22 100 36 Z" fill="#7bd389" stroke="#4caf50" stroke-width="2"/>'
        + '<path d="M100 36 C114 34 124 26 126 14 C112 12 102 22 100 36 Z" fill="#a7e3ae" stroke="#4caf50" stroke-width="2"/>'
        /* 몸통 */
        + '<ellipse cx="100" cy="118" rx="54" ry="50" fill="url(#pp' + u + ')" stroke="#e8b424" stroke-width="3"/>'
        + '<ellipse cx="84" cy="152" rx="32" ry="20" fill="#fff8d8" opacity="0.7"/>'
        + blush()
        + eyes(82, 118, 108, 7.8)
        /* 부리 */
        + '<path d="M100 120 l11 7 -11 7 -11 -7 Z" fill="#ff9f2e" stroke="#e8811f" stroke-width="2"/>'
        /* 날개 */
        + '<path d="M50 122 q-12 10 -4 22 q12 4 16 -10 Z" fill="#ffd95e" stroke="#e8b424" stroke-width="2.5"/>'
        + '<path d="M150 122 q12 10 4 22 q-12 4 -16 -10 Z" fill="#ffd95e" stroke="#e8b424" stroke-width="2.5"/>'
        + '<ellipse cx="80" cy="172" rx="12" ry="7.5" fill="#ffb84d" stroke="#e8811f" stroke-width="2"/>'
        + '<ellipse cx="120" cy="172" rx="12" ry="7.5" fill="#ffb84d" stroke="#e8811f" stroke-width="2"/>'
        + '<circle cx="62" cy="150" r="6" fill="#fff3b0" opacity="0.8"/>';
    },
    /* -------------------------------------------------- Lv.3 뭉치 (구름 강아지) */
    mungchi: function (u) {
      return '<defs>'
        + '<linearGradient id="mg' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d6ecfb"/></linearGradient>'
        + '</defs>'
        + shadow()
        /* 귀 */
        + '<ellipse cx="54" cy="112" rx="16" ry="26" fill="#bedcf3" stroke="#8fbdd9" stroke-width="2.5" transform="rotate(-14 54 112)"/>'
        + '<ellipse cx="146" cy="112" rx="16" ry="26" fill="#bedcf3" stroke="#8fbdd9" stroke-width="2.5" transform="rotate(14 146 112)"/>'
        /* 구름 몸통 */
        + '<circle cx="72" cy="96" r="30" fill="url(#mg' + u + ')" stroke="#a9cfe6" stroke-width="2.5"/>'
        + '<circle cx="128" cy="96" r="30" fill="url(#mg' + u + ')" stroke="#a9cfe6" stroke-width="2.5"/>'
        + '<ellipse cx="100" cy="118" rx="50" ry="46" fill="url(#mg' + u + ')" stroke="#a9cfe6" stroke-width="2.5"/>'
        + '<circle cx="100" cy="80" r="28" fill="url(#mg' + u + ')" stroke="#a9cfe6" stroke-width="2.5"/>'
        + blush()
        + eyes(82, 118, 110, 7.6, { color: '#2f4057' })
        + '<ellipse cx="100" cy="128" rx="7" ry="5" fill="#5b7a96"/>'
        + '<path d="M100 133 v5" stroke="#5b7a96" stroke-width="2.6" stroke-linecap="round"/>'
        + smile(142, 16)
        + '<ellipse cx="78" cy="170" rx="14" ry="8.5" fill="#ffffff" stroke="#a9cfe6" stroke-width="2.5"/>'
        + '<ellipse cx="122" cy="170" rx="14" ry="8.5" fill="#ffffff" stroke="#a9cfe6" stroke-width="2.5"/>'
        + '<circle cx="46" cy="70" r="5" fill="#ffffff" opacity="0.9"/>'
        + '<circle cx="156" cy="64" r="4" fill="#ffffff" opacity="0.9"/>';
    },
    /* -------------------------------------------------- Lv.4 토리 (불꽃 여우) */
    tori: function (u) {
      return '<defs>'
        + '<linearGradient id="tr' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb877"/><stop offset="1" stop-color="#ff7a3d"/></linearGradient>'
        + '<linearGradient id="tr2' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#ff9f43"/></linearGradient>'
        + '</defs>'
        + shadow()
        /* 꼬리 불꽃 */
        + '<path d="M148 150 c22 -6 34 -26 26 -46 c-4 14 -14 18 -18 12 c4 -14 -6 -22 -12 -14 c8 10 -4 18 -10 14 c6 12 4 26 14 34 Z" fill="url(#tr2' + u + ')" stroke="#ef7a2b" stroke-width="2.5"/>'
        /* 귀 */
        + '<path d="M60 82 L52 34 L92 58 Z" fill="url(#tr' + u + ')" stroke="#e2622a" stroke-width="2.5"/>'
        + '<path d="M140 82 L148 34 L108 58 Z" fill="url(#tr' + u + ')" stroke="#e2622a" stroke-width="2.5"/>'
        + '<path d="M64 74 L60 46 L84 60 Z" fill="#ffd9c2"/>'
        + '<path d="M136 74 L140 46 L116 60 Z" fill="#ffd9c2"/>'
        /* 몸통 */
        + '<ellipse cx="100" cy="116" rx="52" ry="48" fill="url(#tr' + u + ')" stroke="#e2622a" stroke-width="3"/>'
        + '<ellipse cx="100" cy="138" rx="30" ry="24" fill="#fff1e4" opacity="0.95"/>'
        + blush()
        + eyes(82, 118, 106, 7.6)
        + '<ellipse cx="100" cy="128" rx="6" ry="4.4" fill="#3b2f4a"/>'
        + smile(140, 16)
        + '<path d="M44 122 q-12 16 0 26 q14 -2 12 -18 Z" fill="#ffb877" stroke="#e2622a" stroke-width="2.5"/>'
        + '<ellipse cx="80" cy="172" rx="13" ry="8" fill="#ffd9c2" stroke="#e2622a" stroke-width="2.2"/>'
        + '<ellipse cx="120" cy="172" rx="13" ry="8" fill="#ffd9c2" stroke="#e2622a" stroke-width="2.2"/>'
        + '<circle cx="158" cy="44" r="4" fill="#ffcf6b" opacity="0.9"/>';
    },
    /* -------------------------------------------------- Lv.5 퐁이 (물방울 펭귄) */
    pongi: function (u) {
      return '<defs>'
        + '<linearGradient id="pg' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ee0f7"/><stop offset="1" stop-color="#3aa6d6"/></linearGradient>'
        + '<linearGradient id="pg2' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e2f6ff"/></linearGradient>'
        + '</defs>'
        + shadow()
        /* 물방울 */
        + '<path d="M100 14 c10 14 16 22 16 30 a16 16 0 0 1 -32 0 c0 -8 6 -16 16 -30 Z" fill="#7fd4f5" stroke="#3aa6d6" stroke-width="2.5"/>'
        + '<ellipse cx="94" cy="38" rx="4" ry="6" fill="#ffffff" opacity="0.85" transform="rotate(-20 94 38)"/>'
        /* 몸통 */
        + '<ellipse cx="100" cy="118" rx="52" ry="52" fill="url(#pg' + u + ')" stroke="#2f8fbb" stroke-width="3"/>'
        + '<ellipse cx="100" cy="126" rx="34" ry="38" fill="url(#pg2' + u + ')" opacity="0.95"/>'
        + eyes(84, 116, 106, 7.2, { color: '#26364a' })
        + '<path d="M100 120 l10 7 -10 6 -10 -6 Z" fill="#ffb54d" stroke="#e08f22" stroke-width="2"/>'
        + blush()
        + '<path d="M48 116 q-14 12 -6 26 q14 2 16 -12 Z" fill="#6bc9ea" stroke="#2f8fbb" stroke-width="2.5"/>'
        + '<path d="M152 116 q14 12 6 26 q-14 2 -16 -12 Z" fill="#6bc9ea" stroke="#2f8fbb" stroke-width="2.5"/>'
        + '<ellipse cx="80" cy="172" rx="14" ry="8" fill="#ffb54d" stroke="#e08f22" stroke-width="2.2"/>'
        + '<ellipse cx="120" cy="172" rx="14" ry="8" fill="#ffb54d" stroke="#e08f22" stroke-width="2.2"/>'
        + '<circle cx="62" cy="96" r="4" fill="#ffffff" opacity="0.8"/>';
    },
    /* -------------------------------------------------- Lv.6 루나 (별빛 드래곤) */
    luna: function (u) {
      return '<defs>'
        + '<linearGradient id="ln' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3d4ff"/><stop offset="1" stop-color="#a98bff"/></linearGradient>'
        + '<linearGradient id="ln2' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c9"/><stop offset="1" stop-color="#ffd24d"/></linearGradient>'
        + '</defs>'
        + shadow()
        /* 날개 */
        + '<path d="M52 118 C22 108 12 84 20 66 c14 10 24 12 34 10 c-6 16 -4 30 -2 42 Z" fill="#c9b3ff" stroke="#8f6fe0" stroke-width="2.5"/>'
        + '<path d="M148 118 C178 108 188 84 180 66 c-14 10 -24 12 -34 10 c6 16 4 30 2 42 Z" fill="#c9b3ff" stroke="#8f6fe0" stroke-width="2.5"/>'
        /* 뿔 */
        + '<path d="M76 70 l-8 -26 l18 14 Z" fill="#ffe9a8" stroke="#d9b542" stroke-width="2"/>'
        + '<path d="M124 70 l8 -26 l-18 14 Z" fill="#ffe9a8" stroke="#d9b542" stroke-width="2"/>'
        /* 몸통 */
        + '<ellipse cx="100" cy="116" rx="52" ry="50" fill="url(#ln' + u + ')" stroke="#8f6fe0" stroke-width="3"/>'
        + '<ellipse cx="100" cy="140" rx="32" ry="22" fill="#fff3d6" opacity="0.92"/>'
        /* 이마 별 */
        + '<polygon points="100,74 104,86 116,86 106,93 110,105 100,97 90,105 94,93 84,86 96,86" fill="url(#ln2' + u + ')" stroke="#d9b542" stroke-width="1.6"/>'
        + eyes(80, 120, 122, 6.8, { color: '#3a2d59' })
        + blush()
        + smile(140, 16)
        + '<path d="M100 132 c-6 8 -22 8 -24 18 c10 8 30 8 40 0 c-2 -10 -10 -10 -16 -18 Z" fill="#fff3d6" opacity="0.7"/>'
        + '<ellipse cx="78" cy="172" rx="13" ry="8" fill="#d9c7ff" stroke="#8f6fe0" stroke-width="2.2"/>'
        + '<ellipse cx="122" cy="172" rx="13" ry="8" fill="#d9c7ff" stroke="#8f6fe0" stroke-width="2.2"/>'
        + '<polygon points="40,44 43,52 51,52 45,57 47,65 40,60 33,65 35,57 29,52 37,52" fill="#ffe9a8" opacity="0.95"/>'
        + '<polygon points="164,58 166,64 172,64 167,68 169,74 164,70 159,74 161,68 156,64 162,64" fill="#ffe9a8" opacity="0.9"/>';
    }
  };

  var counter = 0;
  function svg(id, size, opts) {
    var o = opts || {};
    var c = BY_ID[id] || CHARACTERS[0];
    var u = 'u' + (++counter);
    var s = size || 160;
    var label = o.alt || (c.name + ' 캐릭터');
    return '<svg class="char-svg" viewBox="0 0 200 200" width="' + s + '" height="' + s
      + '" role="img" aria-label="' + String(label).replace(/"/g, '&quot;') + '">'
      + ART[c.id](u) + '</svg>';
  }

  function cheer(charId, seed) {
    var c = BY_ID[charId] || CHARACTERS[0];
    var list = c.cheers || [];
    if (!list.length) return c.greet;
    var i = typeof seed === 'number' ? Math.abs(seed) % list.length : Math.floor(Math.random() * list.length);
    return list[i];
  }

  var QUIZ_CHEERS = [
    '잘 하고 있어!', '한 문제씩 힘내자!', '너의 생각이 반짝반짝!', '천천히 읽어도 괜찮아!',
    '이번 문제도 화이팅!', '틀려도 괜찮아, 배우는 중이야!', '집중력 최고!', '멋진 답을 찾아 보자!'
  ];
  function quizCheer(seed) {
    var i = typeof seed === 'number' ? Math.abs(seed) % QUIZ_CHEERS.length : Math.floor(Math.random() * QUIZ_CHEERS.length);
    return QUIZ_CHEERS[i];
  }

  global.Characters = {
    LIST: CHARACTERS,
    byId: function (id) { return BY_ID[id] || CHARACTERS[0]; },
    svg: svg,
    cheer: cheer,
    quizCheer: quizCheer,
    levelFor: levelFor,
    xpForLevel: xpForLevel,
    levelInfo: levelInfo,
    xpGain: xpGain,
    UNLOCK_XP: LEVEL_XP
  };
})(typeof window !== 'undefined' ? window : globalThis);
