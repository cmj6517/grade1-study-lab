/* ============================================================================
   1학년 학습 놀이터 — 회원가입/로그인 · 학습 · 약점 분석 · 부모님 리포트
   ========================================================================== */
(function () {
  'use strict';

  var E = window.StudyEngine;
  var C = window.Characters;

  var USERS_KEY = 'g1lab.users.v1';
  var SESSION_KEY = 'g1lab.session.v1';
  var MAX_ATTEMPTS = 30;
  var MAX_VISITS = 30;

  var state = {
    mode: 'full',
    user: null,
    questions: [],
    answers: [],
    idx: 0,
    sel: null,
    qStart: 0,
    startedAt: 0,
    totalMs: 0,
    timerId: null,
    result: null
  };

  function $(sel) { return document.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function stripHtml(html) {
    return String(html == null ? '' : html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDateTime(iso) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fmtShort(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function nowIso() { return new Date().toISOString(); }
  function emailValid(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim()); }

  /* ------------------------------------------------------------------ 토스트 */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-on');
      setTimeout(function () { el.hidden = true; }, 260);
    }, 2600);
  }

  /* ------------------------------------------------------------------ 저장소 */
  function loadUsers() {
    try { return JSON.parse(localStorage.getItem(USERS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveUsers(all) {
    try { localStorage.setItem(USERS_KEY, JSON.stringify(all)); } catch (e) { /* private mode */ }
  }
  function getUser(email) {
    var all = loadUsers();
    return all[String(email || '').toLowerCase()] || null;
  }
  function putUser(user) {
    var all = loadUsers();
    all[String(user.email).toLowerCase()] = user;
    saveUsers(all);
  }
  function getSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; }
  }
  function setSession(email) {
    try { localStorage.setItem(SESSION_KEY, JSON.stringify({ email: String(email).toLowerCase(), at: nowIso() })); } catch (e) {}
  }
  function clearSession() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }
  function hashPw(pw, email) {
    var s = String(email || '').toLowerCase() + '|' + String(pw || '') + '|g1lab';
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return 'h' + h.toString(16);
  }
  function recordVisit(user) {
    var stamp = fmtDateTime(nowIso());
    user.visits = Array.isArray(user.visits) ? user.visits : [];
    if (user.visits[user.visits.length - 1] !== stamp) user.visits.push(stamp);
    if (user.visits.length > MAX_VISITS) user.visits = user.visits.slice(user.visits.length - MAX_VISITS);
    user.lastLoginAt = nowIso();
    putUser(user);
  }
  function newUser(name, email, parentEmail, pw) {
    return {
      name: name,
      email: String(email).toLowerCase(),
      parentEmail: parentEmail || '',
      pw: hashPw(pw, email),
      createdAt: nowIso(),
      lastLoginAt: nowIso(),
      visits: [],
      xp: 0,
      level: 1,
      partner: C.LIST[0].id,
      unlocked: [C.LIST[0].id],
      attempts: []
    };
  }

  /* ------------------------------------------------------------------ 화면 전환 */
  function showScreen(id) {
    $$('.screen').forEach(function (el) { el.hidden = el.id !== id; });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ------------------------------------------------------------------ 초대 */
  var inviteName = '';
  function initInvite() {
    var params = new URLSearchParams(window.location.search || '');
    var inv = params.get('invite');
    if (inv) {
      inviteName = String(inv).slice(0, 20);
      $('#inviteName').textContent = inviteName;
      $('#inviteBanner').hidden = false;
    }
    $('#inviteClose').addEventListener('click', function () { $('#inviteBanner').hidden = true; });
    $('#inviteGo').addEventListener('click', function () {
      $('#inviteBanner').hidden = true;
      if (state.user) {
        var el = $('#startBtn');
        if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); }
      } else {
        showAuthTab('signup');
        var n = $('#suName');
        if (n) n.focus();
      }
    });
  }

  /* ------------------------------------------------------------------ 헤더 */
  function renderHeader() {
    var u = state.user;
    var chip = $('#userChip');
    if (!u) { chip.hidden = true; $('#shareTopBtn').hidden = false; return; }
    var info = C.levelInfo(u.xp);
    $('#lvBadge').textContent = 'Lv.' + info.level;
    $('#userNameChip').textContent = u.name;
    chip.hidden = false;
    $('#shareTopBtn').hidden = false;
  }

  /* ------------------------------------------------------------------ 인증 */
  function showAuthTab(tab) {
    $$('.auth-tab').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-tab') === tab); });
    $('#signupForm').hidden = tab !== 'signup';
    $('#loginForm').hidden = tab !== 'login';
  }
  function renderSavedProfiles() {
    var all = loadUsers();
    var emails = Object.keys(all);
    var box = $('#savedProfiles');
    if (!emails.length) { box.hidden = true; return; }
    box.hidden = false;
    $('#savedList').innerHTML = emails.slice(0, 4).map(function (em) {
      var u = all[em];
      return '<button type="button" class="profile-chip" data-email="' + esc(em) + '">'
        + '<b>' + esc(u.name) + '</b><span>Lv.' + C.levelFor(u.xp) + ' · ' + esc(em) + '</span></button>';
    }).join('');
    $$('#savedList .profile-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        var u = getUser(b.getAttribute('data-email'));
        if (!u) return;
        setSession(u.email);
        enterApp(u);
        toast(u.name + '님, 다시 만나서 반가워요!');
      });
    });
  }
  function showAuth() {
    state.user = null;
    renderHeader();
    renderAuthChars();
    renderSavedProfiles();
    showAuthTab('login');
    if (Object.keys(loadUsers()).length === 0) showAuthTab('signup');
    showScreen('screen-auth');
  }
  function renderAuthChars() {
    var box = $('#authChars');
    if (!box) return;
    box.innerHTML = C.LIST.slice(0, 4).map(function (c, i) {
      return '<div class="auth-char" style="animation-delay:' + (i * 0.25) + 's" title="' + esc(c.name) + ' Lv.' + c.level + '">'
        + C.svg(c.id, 72, { alt: c.name }) + '</div>';
    }).join('');
  }

  function signupHandler(e) {
    if (e) e.preventDefault();
    var name = ($('#suName').value || '').trim().slice(0, 12);
    var email = ($('#suEmail').value || '').trim().toLowerCase();
    var parent = ($('#suParent').value || '').trim();
    var pw = $('#suPw').value || '';
    var errBox = $('#signupError');
    function fail(msg, focusSel) {
      errBox.hidden = false;
      errBox.textContent = msg;
      if (focusSel) $(focusSel).focus();
    }
    if (name.length < 1) return fail('학생 이름(닉네임)을 적어 주세요.', '#suName');
    if (!emailValid(email)) return fail('이메일 주소를 정확히 적어 주세요. (아이디로 사용해요)', '#suEmail');
    if (parent && !emailValid(parent)) return fail('부모님 이메일 주소를 확인해 주세요.', '#suParent');
    if (pw.length < 4) return fail('비밀번호는 4자 이상으로 정해 주세요.', '#suPw');
    if (getUser(email)) return fail('이미 가입된 이메일이에요. [로그인] 탭에서 들어와 주세요.', '#liEmail');
    errBox.hidden = true;
    var user = newUser(name, email, parent, pw);
    putUser(user);
    setSession(email);
    enterApp(user);
    toast(name + '님, 가입을 환영해요! 🎉');
  }

  function loginHandler(e) {
    if (e) e.preventDefault();
    var email = ($('#liEmail').value || '').trim().toLowerCase();
    var pw = $('#liPw').value || '';
    var errBox = $('#loginError');
    function fail(msg, focusSel) {
      errBox.hidden = false;
      errBox.textContent = msg;
      if (focusSel) $(focusSel).focus();
    }
    if (!emailValid(email)) return fail('이메일 주소를 정확히 적어 주세요.', '#liEmail');
    var user = getUser(email);
    if (!user) return fail('가입된 이메일이 없어요. [회원가입] 탭에서 먼저 가입해 주세요.', '#suName');
    if (user.pw !== hashPw(pw, email)) return fail('비밀번호가 맞지 않아요. 다시 확인해 주세요.', '#liPw');
    errBox.hidden = true;
    setSession(email);
    enterApp(user);
    toast(user.name + '님, 오늘도 만나서 반가워요!');
  }

  function enterApp(user) {
    state.user = user;
    state.mode = 'full';
    recordVisit(user);
    renderHeader();
    renderHome();
    showScreen('screen-home');
  }

  function logout() {
    clearSession();
    state.user = null;
    state.result = null;
    renderHeader();
    showAuth();
    toast('로그아웃했어요. 다음에 또 만나요!');
  }

  /* ------------------------------------------------------------------ 대시보드 */
  function renderHome() {
    var u = state.user;
    if (!u) return;
    $('#homeName').textContent = u.name;
    var info = C.levelInfo(u.xp);
    var partner = C.byId(u.partner);
    var seed = Math.floor(Date.now() / 900000);
    $('#partnerBox').innerHTML =
      '<div class="partner-art">' + C.svg(partner.id, 138, { alt: partner.name + ' 파트너' }) + '</div>'
      + '<div class="bubble">'
      + '<b>' + esc(partner.name) + ' <span class="lv-small">Lv.' + partner.level + '</span></b>'
      + '<span>' + esc(C.cheer(partner.id, seed)) + '</span>'
      + '</div>';

    renderModes();

    $('#levelCard').innerHTML =
      '<div class="card-title-row"><h2 class="card-title">나의 레벨</h2><span class="lv-chip">Lv.' + info.level + '</span></div>'
      + '<div class="xp-line"><b>' + info.xp + ' XP</b><span>' + (info.max ? '최고 레벨이에요!' : '다음 레벨까지 ' + info.need + ' XP') + '</span></div>'
      + '<div class="xp-bar"><span style="width:' + info.pct + '%"></span></div>'
      + '<div class="lv-foot">모은 캐릭터 <b>' + info.unlocked.length + ' / ' + C.LIST.length + '</b> · 응시 <b>' + (u.attempts || []).length + '회</b></div>';

    var visits = (u.visits || []).slice().reverse().slice(0, 5);
    $('#visitsCard').innerHTML =
      '<div class="card-title-row"><h2 class="card-title">최근 접속 기록</h2><span class="muted-small">총 ' + (u.visits || []).length + '회</span></div>'
      + (visits.length ? '<ul class="visit-list">' + visits.map(function (v, i) {
        return '<li><span class="visit-when">' + esc(v) + '</span>' + (i === 0 ? '<span class="visit-now">방금</span>' : '') + '</li>';
      }).join('') + '</ul>' : '<p class="muted">아직 접속 기록이 없어요.</p>');

    var attempts = u.attempts || [];
    var last = attempts[attempts.length - 1];
    $('#homeRecent').innerHTML = last
      ? '지난 학습: <b>' + esc(modeLabel(last.mode)) + '</b> · ' + last.score + '점 (' + last.correct + '/' + last.total + ') · ' + esc(fmtShort(last.at)) + ' · 약점 <b>' + esc(last.weakest || '없음') + '</b>'
      : '첫 학습을 시작해 볼까요? 문제는 매번 새로 만들어져요.';

    renderDex();
  }

  function modeLabel(key) {
    var m = null;
    E.MODES.forEach(function (x) { if (x.key === key) m = x; });
    return m ? m.label : key;
  }

  function renderModes() {
    var box = $('#modeList');
    box.innerHTML = E.MODES.map(function (m) {
      return '<button type="button" class="mode-card' + (state.mode === m.key ? ' is-on' : '') + '" data-mode="' + m.key + '">'
        + '<span class="mode-radio" aria-hidden="true"></span>'
        + '<span class="mode-body"><b>' + esc(m.label) + (m.recommend ? ' <em class="rec">추천</em>' : '') + '</b><span>' + esc(m.desc) + '</span></span>'
        + '</button>';
    }).join('');
    $$('#modeList .mode-card').forEach(function (b) {
      b.addEventListener('click', function () {
        state.mode = b.getAttribute('data-mode');
        renderModes();
      });
    });
  }

  function renderDex() {
    var u = state.user;
    var info = C.levelInfo(u.xp);
    var cards = C.LIST.map(function (c) {
      var unlocked = info.unlocked.some(function (x) { return x.id === c.id; });
      var active = u.partner === c.id;
      return '<article class="dex-item' + (unlocked ? '' : ' is-locked') + (active ? ' is-active' : '') + '">'
        + '<div class="dex-art">' + C.svg(c.id, 96, { alt: c.name }) + (unlocked ? '' : '<span class="lock-badge">🔒</span>') + '</div>'
        + '<div class="dex-name">' + esc(c.name) + ' <span class="lv-small">Lv.' + c.level + '</span></div>'
        + '<div class="dex-tag">' + esc(c.tag) + '</div>'
        + (unlocked
          ? (active
            ? '<div class="dex-state is-mine">내 파트너 ✓</div>'
            : '<button type="button" class="btn btn-small btn-ghost dex-pick" data-pick="' + c.id + '">파트너로 선택</button>')
          : '<div class="dex-state">Lv.' + c.level + ' 달성하면 해금</div>')
        + '</article>';
    }).join('');

    var nextChar = null;
    C.LIST.forEach(function (c) { if (!nextChar && c.level > info.level) nextChar = c; });

    $('#dexCard').innerHTML =
      '<div class="dex-head">'
      + '<h2 class="card-title">파트너 캐릭터 도감 <span class="dex-count">' + info.unlocked.length + ' / ' + C.LIST.length + '</span></h2>'
      + '<p class="card-sub">문제를 풀 때마다 XP를 받아요. 레벨이 오르면 새 친구가 열려요.</p>'
      + '</div>'
      + '<div class="dex-grid">' + cards + '</div>'
      + '<div class="dex-next">'
      + (nextChar
        ? '다음 친구 <b>' + esc(nextChar.name) + '</b>까지 <b>' + info.need + ' XP</b> 남았어요'
        : '모든 친구를 만났어요! 🎉')
      + '<div class="xp-bar sm"><span style="width:' + info.pct + '%"></span></div>'
      + '</div>';

    $$('#dexCard .dex-pick').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-pick');
        state.user.partner = id;
        putUser(state.user);
        renderHeader();
        renderHome();
        toast(C.byId(id).name + '가 내 파트너가 되었어요!');
      });
    });
  }

  /* ------------------------------------------------------------------ 문제 풀이 */
  function startQuiz() {
    var qs = E.generateQuiz(state.mode);
    if (!qs || !qs.length) { toast('문제를 만들지 못했어요. 잠시 후 다시 시도해 주세요.'); return; }
    state.questions = qs;
    state.answers = [];
    state.idx = 0;
    state.sel = null;
    state.startedAt = Date.now();
    state.totalMs = 0;
    renderQuestion();
    showScreen('screen-quiz');
    if (state.timerId) clearInterval(state.timerId);
    state.timerId = setInterval(tickTimer, 500);
    tickTimer();
  }

  function tickTimer() {
    $('#qTimer').textContent = fmtTime((Date.now() - state.startedAt) / 1000);
  }

  function currentQ() { return state.questions[state.idx]; }

  function renderQuestion() {
    var q = currentQ();
    var total = state.questions.length;
    var subj = E.SUBJECT_BY_KEY[q.subject];
    var unit = E.UNIT_BY_KEY[q.unitKey];
    $('#qIndex').textContent = (state.idx + 1) + ' / ' + total;
    $('#qProgressBar').style.width = Math.round((state.idx / total) * 100) + '%';
    $('#qProgressBar').style.background = 'linear-gradient(90deg,' + subj.color + ',#ffc94a)';
    var subjEl = $('#qSubject');
    subjEl.textContent = subj.emoji + ' ' + subj.name;
    subjEl.style.setProperty('--c', subj.color);
    subjEl.style.setProperty('--soft', subj.soft);
    $('#qUnit').textContent = unit ? unit.name : '';
    $('#qStem').innerHTML = q.stem;
    var v = $('#qVisual');
    v.innerHTML = q.visual || '';
    v.hidden = !q.visual;
    $('#qOptions').innerHTML = q.options.map(function (o, i) {
      return '<button type="button" class="opt" data-i="' + i + '">'
        + '<span class="opt-no">' + (i + 1) + '</span>'
        + '<span class="opt-body">' + o.html + '</span>'
        + '</button>';
    }).join('');
    $('#qOptions').className = 'opts' + (q.options.length === 3 ? ' opts-3' : '');
    $('#nextBtn').textContent = state.idx === total - 1 ? '결과 보기 🎉' : '다음 문제 →';
    $('#nextBtn').disabled = true;
    state.sel = null;
    state.qStart = performance.now();
    $$('#qOptions .opt').forEach(function (b) {
      b.addEventListener('click', function () { selectOption(parseInt(b.getAttribute('data-i'), 10)); });
    });
    renderQuizSide();
  }

  function renderQuizSide() {
    var u = state.user;
    var partner = C.byId(u ? u.partner : C.LIST[0].id);
    var q = currentQ();
    var subj = q ? E.SUBJECT_BY_KEY[q.subject] : null;
    var total = state.questions.length;
    var counts = { korean: 0, english: 0, math: 0 };
    state.questions.forEach(function (x) { counts[x.subject] = (counts[x.subject] || 0) + 1; });
    var dots = E.SUBJECTS.filter(function (s) { return counts[s.key]; }).map(function (s) {
      return '<span class="subj-pill" style="--c:' + s.color + ';--soft:' + s.soft + '">' + s.emoji + ' ' + s.name + ' ' + counts[s.key] + '</span>';
    }).join('');
    $('#quizSide').innerHTML =
      '<div class="quiz-partner">'
      + '<div class="partner-art sm">' + C.svg(partner.id, 96) + '</div>'
      + '<div class="bubble sm"><b>' + esc(partner.name) + '</b><span>' + esc(C.quizCheer(state.idx)) + '</span></div>'
      + '</div>'
      + '<div class="quiz-progress-info">'
      + '<div class="qp-line">' + (state.idx + 1) + '번째 문제 · 남은 문제 <b>' + (total - state.idx - 1) + '개</b></div>'
      + '<div class="subj-pills">' + dots + '</div>'
      + '<p class="qp-tip">정답은 결과 화면에서 쉬운 해설과 함께 확인할 수 있어요.</p>'
      + '</div>';
  }

  function selectOption(i) {
    $$('#qOptions .opt').forEach(function (b) {
      b.classList.toggle('is-sel', parseInt(b.getAttribute('data-i'), 10) === i);
    });
    state.sel = i;
    $('#nextBtn').disabled = false;
  }

  function nextQuestion() {
    if (state.sel == null) return;
    var q = currentQ();
    var ms = performance.now() - state.qStart;
    state.answers.push({ i: state.idx, choice: state.sel, correct: state.sel === q.answerIndex, ms: ms });
    state.totalMs += ms;
    state.sel = null;
    if (state.idx === state.questions.length - 1) finish();
    else { state.idx += 1; renderQuestion(); }
  }

  function quitQuiz() {
    if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
    state.questions = [];
    state.answers = [];
    renderHome();
    showScreen('screen-home');
    toast('학습을 그만뒀어요. 이번 기록은 저장되지 않았어요.');
  }

  /* ------------------------------------------------------------------ 결과 계산 */
  var TIPS = {
    k_letter: '받침 소리를 또박또박 내어 읽어 보세요. “수박”을 천천히 말하며 마지막 글자의 받침을 손으로 짚어 주면 좋아요.',
    k_opposite: '“크다-작다”처럼 반대말 카드를 만들어 집 안 물건에 붙여 보세요. 냉장고는 크다, 컵은 작다!',
    k_sentence: '문장을 만들 때 “누가-무엇을-어떻게 했어요”를 세 손가락으로 짚어 말해 보게 해 주세요.',
    k_reading: '짧은 동화를 읽고 “누가 나왔어요? 어디에 갔어요?”를 함께 물어보세요. 이야기 속에서 답을 찾는 연습이에요.',
    k_order: '낱말 카드를 섞어 놓고 “서술어는 맨 뒤”라는 규칙을 함께 찾아보세요. 문장을 소리 내어 읽으면 틀린 순서가 들려요.',
    e_alphabet: '알파벳 대소문자 카드로 짝 맞추기 놀이를 해 보세요. A-a, B-b처럼 소리 내어 짝지어 주세요.',
    e_phonics: '그림을 보며 첫소리를 크게 말해 보게 해 주세요. “apple”은 “애” 소리로 시작한다는 것을 함께 확인해요.',
    e_word: '집 안 물건에 영어 이름 스티커를 붙여 주세요. 하루에 세 개씩만 붙여도 좋아요.',
    e_greeting: '아침·저녁 인사를 “Good morning!”, “Good night!”로 함께 말해 보세요. 실생활에서 쓰면 오래 기억해요.',
    m_count: '계단을 오르며 2씩, 5씩 세어 보세요. 과일을 접시에 놓고 몇 개인지 세는 놀이도 좋아요.',
    m_add: '블록이나 손가락으로 10을 먼저 만드는 연습을 해 주세요. “8에 2를 더하면 10!”을 소리 내어 말해 보세요.',
    m_sub: '사탕 10개에서 몇 개를 빼면 몇 개가 남는지 실제로 세어 보게 해 주세요. 먹어 보면 더 잘 기억해요.',
    m_shape: '집 안에서 세모·네모·동그라미 모양 물건을 찾아보세요. “창문은 네모!”처럼 말해 보게 해요.',
    m_clock: '벽시계를 보며 정각과 30분을 함께 읽어 보세요. “짧은바늘은 시, 긴바늘은 분”을 반복해서 알려 주세요.'
  };

  function computeResult() {
    var qs = state.questions;
    var subjMap = {}, unitMap = {};
    var subjects = E.SUBJECTS.map(function (s) {
      var o = { key: s.key, name: s.name, color: s.color, soft: s.soft, emoji: s.emoji, total: 0, correct: 0, ms: 0, accuracy: 0, avgSec: 0 };
      subjMap[s.key] = o; return o;
    });
    var units = E.UNITS.map(function (u) {
      var subj = E.SUBJECT_BY_KEY[u.subject];
      var o = { key: u.key, name: u.name, short: u.short, emoji: u.emoji, subject: u.subject, subjectName: subj.name, color: subj.color, total: 0, correct: 0, ms: 0, accuracy: 0, avgSec: 0 };
      unitMap[u.key] = o; return o;
    });
    var correct = 0, totalMs = 0;
    state.answers.forEach(function (a) {
      var q = qs[a.i];
      var s = subjMap[q.subject], un = unitMap[q.unitKey];
      if (s) { s.total++; s.ms += a.ms; if (a.correct) s.correct++; }
      if (un) { un.total++; un.ms += a.ms; if (a.correct) un.correct++; }
      if (a.correct) correct++;
      totalMs += a.ms;
    });
    subjects.forEach(function (s) {
      s.accuracy = s.total ? s.correct / s.total : 0;
      s.avgSec = s.total ? Math.round(s.ms / s.total / 100) / 10 : 0;
    });
    units.forEach(function (u) {
      u.accuracy = u.total ? u.correct / u.total : 0;
      u.avgSec = u.total ? Math.round(u.ms / u.total / 100) / 10 : 0;
    });
    var total = qs.length;
    var accuracy = total ? correct / total : 0;
    var res = {
      at: nowIso(),
      mode: state.mode,
      modeLabel: modeLabel(state.mode),
      studentName: state.user ? state.user.name : '',
      email: state.user ? state.user.email : '',
      parentEmail: state.user ? state.user.parentEmail : '',
      total: total,
      correct: correct,
      score: Math.round(accuracy * 100),
      accuracy: accuracy,
      durationSec: Math.round(totalMs / 1000),
      avgSec: total ? Math.round(totalMs / total / 100) / 10 : 0,
      subjects: subjects.filter(function (s) { return s.total > 0; }),
      units: units.filter(function (u) { return u.total > 0; }),
      answers: state.answers.map(function (a) {
        var q = qs[a.i];
        return {
          subject: q.subject,
          unitKey: q.unitKey,
          unitName: (E.UNIT_BY_KEY[q.unitKey] || {}).name || '',
          stem: q.stem,
          visual: q.visual || '',
          explanation: q.explanation,
          options: q.options.map(function (o) { return { html: o.html, label: o.label }; }),
          choice: a.choice,
          answerIndex: q.answerIndex,
          correct: a.correct,
          sec: Math.round(a.ms / 100) / 10
        };
      })
    };
    res.weak = weakOf(res);
    res.badges = badgesOf(res);
    return res;
  }

  function badgesOf(res) {
    var out = [];
    if (res.score >= 90) out.push({ emoji: '🏆', label: '슈퍼 학습 탐험가' });
    else if (res.score >= 75) out.push({ emoji: '🌟', label: '튼튼한 학습 탐험가' });
    else if (res.score >= 55) out.push({ emoji: '🌱', label: '성실한 탐험가' });
    else out.push({ emoji: '🐣', label: '용감한 첫걸음' });
    res.subjects.forEach(function (s) {
      if (s.total >= 3 && s.correct === s.total) {
        out.push({ emoji: '👑', label: s.key === 'math' ? '수학 박사' : s.key === 'korean' ? '낱말 요정' : '영어 스타' });
      }
    });
    if (res.score >= 70 && res.avgSec <= 12) out.push({ emoji: '⚡', label: '빠른 풀이 대장' });
    if ((res.weak || []).length === 0 && res.total >= 10) out.push({ emoji: '🧠', label: '고른 실력' });
    return out.slice(0, 4);
  }

  function weakOf(res) {
    var sorted = res.units.slice().sort(function (a, b) {
      return a.accuracy - b.accuracy || b.avgSec - a.avgSec;
    });
    var weak = sorted.filter(function (u) { return u.accuracy < 1; }).slice(0, 2);
    return weak.map(function (u, i) {
      return {
        key: u.key,
        name: u.name,
        short: u.short,
        subjectName: u.subjectName,
        color: u.color,
        rank: i + 1,
        accuracy: u.accuracy,
        correct: u.correct,
        total: u.total,
        avgSec: u.avgSec,
        headline: u.subjectName + ' ‘' + u.short + '’ ' + u.correct + '/' + u.total + '문제',
        tip: TIPS[u.key] || '비슷한 문제를 한 번 더 풀어 보게 해 주세요.'
      };
    });
  }

  function finish() {
    if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
    var u = state.user;
    if (!u) { showAuth(); return; }
    var res = computeResult();
    res.visitedAt = (u.visits && u.visits.length) ? u.visits[u.visits.length - 1] : fmtDateTime(nowIso());
    u.attempts = u.attempts || [];
    var prev = u.attempts.length ? u.attempts[u.attempts.length - 1] : null;
    res.prev = prev;

    var lvBefore = C.levelFor(u.xp || 0);
    res.xpGain = C.xpGain(res);
    u.xp = (u.xp || 0) + res.xpGain;
    var lvAfter = C.levelFor(u.xp);
    res.levelBefore = lvBefore;
    res.levelAfter = lvAfter;
    res.levelUp = lvAfter > lvBefore;
    res.newChars = [];
    C.LIST.forEach(function (c) {
      if (c.level <= lvAfter && (u.unlocked || []).indexOf(c.id) === -1) {
        u.unlocked = u.unlocked || [];
        u.unlocked.push(c.id);
        res.newChars.push(c.id);
      }
    });
    if (res.newChars.length && u.partner === C.LIST[0].id) u.partner = res.newChars[res.newChars.length - 1];
    u.level = lvAfter;

    var weakestShort = res.weak.length ? res.weak[0].subjectName + ' ' + res.weak[0].short : '없음';
    u.attempts.push({
      at: res.at,
      mode: res.mode,
      score: res.score,
      correct: res.correct,
      total: res.total,
      durationSec: res.durationSec,
      weakest: weakestShort,
      xp: res.xpGain,
      subjects: res.subjects.reduce(function (o, s) { o[s.key] = { correct: s.correct, total: s.total, avgSec: s.avgSec }; return o; }, {})
    });
    if (u.attempts.length > MAX_ATTEMPTS) u.attempts = u.attempts.slice(u.attempts.length - MAX_ATTEMPTS);
    putUser(u);
    state.result = res;

    renderHeader();
    renderResult(res);
    showScreen('screen-result');
    if (res.levelUp) setTimeout(function () { showLevelModal(res); }, 500);
  }

  /* ------------------------------------------------------------------ 차트 */
  function ringSvg(pct, color) {
    var r = 54, c = 2 * Math.PI * r;
    var col = color || '#ff7a5c';
    return '<svg class="ring" viewBox="0 0 130 130" aria-hidden="true">'
      + '<circle cx="65" cy="65" r="' + r + '" fill="none" stroke="#f6ead9" stroke-width="12"/>'
      + '<circle cx="65" cy="65" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="12" stroke-linecap="round" '
      + 'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - pct / 100)).toFixed(1) + '" transform="rotate(-90 65 65)"/>'
      + '</svg>';
  }

  function trendSvg(points) {
    if (!points.length) return '';
    var w = 520, h = 200, padL = 34, padR = 18, padT = 22, padB = 34;
    var innerW = w - padL - padR, innerH = h - padT - padB;
    var n = points.length;
    function px(i) { return n === 1 ? padL + innerW / 2 : padL + innerW * i / (n - 1); }
    function py(v) { return padT + innerH * (1 - Math.max(0, Math.min(100, v)) / 100); }
    var grid = '';
    [0, 25, 50, 75, 100].forEach(function (v) {
      grid += '<line x1="' + padL + '" y1="' + py(v).toFixed(1) + '" x2="' + (w - padR) + '" y2="' + py(v).toFixed(1) + '" stroke="#f4ead9" stroke-width="1"/>';
      grid += '<text x="' + (padL - 8) + '" y="' + (py(v) + 4).toFixed(1) + '" text-anchor="end" class="axis-text">' + v + '</text>';
    });
    var poly = points.map(function (p, i) { return px(i).toFixed(1) + ',' + py(p.score).toFixed(1); }).join(' ');
    var dots = points.map(function (p, i) {
      var isLast = i === n - 1;
      return '<circle cx="' + px(i).toFixed(1) + '" cy="' + py(p.score).toFixed(1) + '" r="' + (isLast ? 7 : 5) + '" fill="' + (isLast ? '#ff7a5c' : '#fff') + '" stroke="' + (isLast ? '#ff7a5c' : '#ffb08f') + '" stroke-width="3"/>'
        + '<text x="' + px(i).toFixed(1) + '" y="' + (py(p.score) - 14).toFixed(1) + '" text-anchor="middle" class="point-text' + (isLast ? ' is-last' : '') + '">' + p.score + '</text>'
        + '<text x="' + px(i).toFixed(1) + '" y="' + (h - 12) + '" text-anchor="middle" class="axis-text">' + esc(p.label) + '</text>';
    }).join('');
    return '<svg class="trend" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="회차별 점수 추이 그래프">'
      + grid
      + (n > 1 ? '<polyline points="' + poly + '" fill="none" stroke="#ffb08f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' : '')
      + dots + '</svg>';
  }

  function subjectBars(res) {
    return res.subjects.map(function (s) {
      var pct = Math.round(s.accuracy * 100);
      return '<div class="bar-row">'
        + '<div class="bar-head"><span class="bar-name"><i style="background:' + s.color + '"></i>' + esc(s.name) + '</span>'
        + '<span class="bar-num">' + s.correct + '/' + s.total + ' · <b>' + pct + '%</b></span></div>'
        + '<div class="bar-track"><div class="bar-fill" style="width:' + Math.max(3, pct) + '%;background:' + s.color + '"></div></div>'
        + '<div class="bar-meta">평균 ' + s.avgSec + '초</div>'
        + '</div>';
    }).join('');
  }

  function unitBars(res) {
    var groups = {};
    res.units.forEach(function (u) { (groups[u.subject] = groups[u.subject] || []).push(u); });
    return E.SUBJECTS.filter(function (s) { return groups[s.key]; }).map(function (s) {
      var rows = groups[s.key].map(function (u) {
        var pct = Math.round(u.accuracy * 100);
        var tone = u.accuracy >= 0.8 ? 'good' : u.accuracy >= 0.5 ? 'mid' : 'low';
        return '<div class="unit-row">'
          + '<div class="unit-name">' + esc(u.emoji + ' ' + u.short) + '</div>'
          + '<div class="unit-track"><span class="unit-fill ' + tone + '" style="width:' + Math.max(4, pct) + '%"></span></div>'
          + '<div class="unit-num">' + u.correct + '/' + u.total + ' <b>' + pct + '%</b></div>'
          + '</div>';
      }).join('');
      return '<div class="unit-group"><div class="unit-group-head" style="--c:' + s.color + '">' + s.emoji + ' ' + esc(s.name) + '</div>' + rows + '</div>';
    }).join('');
  }

  function comparisonHtml(res) {
    var prev = res.prev;
    if (!prev) {
      return '<section class="card cmp-card"><h2 class="card-title">이전 회차 대비 변화</h2>'
        + '<p class="card-sub">이번이 첫 학습이에요. 다음부터는 점수와 단원별 변화를 함께 보여 드릴게요.</p></section>';
    }
    var rows = [{ label: '전체 점수', now: res.score, before: prev.score, unit: '' }];
    res.subjects.forEach(function (s) {
      var p = prev.subjects && prev.subjects[s.key];
      if (!p || !p.total) return;
      rows.push({ label: s.name, now: Math.round(s.accuracy * 100), before: Math.round(p.correct / p.total * 100), unit: '%' });
    });
    var body = rows.map(function (r) {
      var d = r.now - r.before;
      var tone = d > 0 ? 'up' : d < 0 ? 'down' : 'flat';
      var mark = d > 0 ? '▲' : d < 0 ? '▼' : '–';
      return '<tr><th>' + esc(r.label) + '</th>'
        + '<td class="cmp-before">' + r.before + r.unit + '</td>'
        + '<td class="cmp-now">' + r.now + r.unit + '</td>'
        + '<td class="cmp-diff ' + tone + '">' + mark + ' ' + (d > 0 ? '+' : '') + d + r.unit + '</td></tr>';
    }).join('');
    return '<section class="card cmp-card">'
      + '<h2 class="card-title">이전 회차 대비 변화</h2>'
      + '<p class="card-sub">' + esc(fmtDateTime(prev.at)) + ' 응시(' + prev.correct + '/' + prev.total + ', ' + prev.score + '점)와 비교했어요.</p>'
      + '<table class="cmp-table"><thead><tr><th>항목</th><th>이전</th><th>이번</th><th>변화</th></tr></thead><tbody>' + body + '</tbody></table>'
      + (prev.weakest ? '<p class="cmp-foot">지난번 약점: <b>' + esc(prev.weakest) + '</b> · 이번 약점: <b>' + esc(res.weak.length ? res.weak[0].subjectName + ' ' + res.weak[0].short : '없음') + '</b></p>' : '')
      + '</section>';
  }

  function trendCardHtml(res) {
    var u = state.user;
    var attempts = (u.attempts || []).slice(-6);
    var points = attempts.map(function (a, i) {
      return { label: i === attempts.length - 1 ? '이번' : fmtShort(a.at), score: a.score };
    });
    if (!points.length) points = [{ label: '이번', score: res.score }];
    return '<section class="card trend-card">'
      + '<h2 class="card-title">점수 추이</h2>'
      + '<p class="card-sub">최근 ' + points.length + '회 응시 점수예요. 오른쪽이 이번 점수!</p>'
      + '<div class="trend-wrap">' + trendSvg(points) + '</div>'
      + '</section>';
  }

  /* ------------------------------------------------------------------ 결과 화면 */
  function renderResult(res) {
    var u = state.user;
    var partner = C.byId(u.partner);
    var badges = res.badges.map(function (b) {
      return '<span class="badge-pill"><span class="badge-emoji">' + b.emoji + '</span>' + esc(b.label) + '</span>';
    }).join('');

    var weakHtml = res.weak.length
      ? res.weak.map(function (w) {
        return '<article class="weak-card">'
          + '<div class="weak-top"><span class="weak-rank">집중 코칭 ' + w.rank + '</span>'
          + '<span class="weak-data">' + w.correct + '/' + w.total + '문제 · 평균 ' + w.avgSec + '초</span></div>'
          + '<h3>' + esc(w.subjectName) + ' ‘' + esc(w.short) + '’가 아직 헷갈려요</h3>'
          + '<p class="weak-tip"><b>집에서 이렇게 해 보세요</b>' + esc(w.tip) + '</p>'
          + '</article>';
      }).join('')
      : '<article class="weak-card is-great"><div class="weak-top"><span class="weak-rank">집중 코칭</span></div>'
        + '<h3>이번엔 약한 단원이 없었어요! 🎉</h3>'
        + '<p class="weak-tip"><b>다음 한 걸음</b>같은 단원을 한 번 더 풀어 오래 기억하게 해 주세요. 맞힌 문제도 해설을 함께 읽으면 더 단단해져요.</p></article>';

    var visits = (u.visits || []).slice().reverse().slice(0, 5);
    var visitsHtml = visits.map(function (v, i) {
      return '<li><span class="visit-when">' + esc(v) + '</span>' + (i === 0 ? '<span class="visit-now">이번 접속</span>' : '') + '</li>';
    }).join('');

    var reviewHtml = res.answers.map(function (a, i) {
      var mine = a.options[a.choice] || { html: '', label: '' };
      var right = a.options[a.answerIndex] || { html: '', label: '' };
      var subj = E.SUBJECT_BY_KEY[a.subject];
      return '<details class="rev-item' + (a.correct ? '' : ' rev-wrong') + '">'
        + '<summary>'
        + '<span class="rev-no">' + (i + 1) + '</span>'
        + '<span class="rev-subj" style="--c:' + (subj ? subj.color : '#999') + '">' + esc(a.unitName) + '</span>'
        + '<span class="rev-stem">' + esc(stripHtml(a.stem).slice(0, 40)) + (stripHtml(a.stem).length > 40 ? '…' : '') + '</span>'
        + (a.correct ? '<span class="tag ok">정답</span>' : '<span class="tag no">오답</span>')
        + '<span class="rev-sec">' + a.sec + '초</span>'
        + '</summary>'
        + '<div class="rev-body">'
        + '<div class="rev-stem-full">' + a.stem + '</div>'
        + (a.visual ? '<div class="rev-visual">' + a.visual + '</div>' : '')
        + '<div class="rev-ans">'
        + '<div class="' + (a.correct ? 'ans-right' : 'ans-wrong') + '"><span>내 답</span>' + mine.html + '</div>'
        + '<div class="ans-right"><span>정답</span>' + right.html + '</div>'
        + '</div>'
        + '<div class="rev-expl"><div class="rev-expl-title">쉬운 해설</div>' + a.explanation + '</div>'
        + '</div></details>';
    }).join('');

    var html = ''
      + '<section class="card sum-card">'
      + '<div class="sum-main">'
      + '<div class="score-ring">' + ringSvg(res.score) + '<div class="score-in"><b>' + res.score + '</b><span>점</span></div></div>'
      + '<div class="sum-meta">'
      + '<span class="eyebrow">' + esc(res.modeLabel) + ' · ' + esc(fmtDateTime(res.at)) + '</span>'
      + '<h1>' + esc(res.studentName) + '님, 수고했어요!</h1>'
      + '<div class="sum-stats">'
      + '<div class="stat"><b>' + res.correct + '<span>/' + res.total + '</span></b><em>정답</em></div>'
      + '<div class="stat"><b>' + res.score + '<span>%</span></b><em>정답률</em></div>'
      + '<div class="stat"><b>' + fmtTime(res.durationSec) + '</b><em>총 소요</em></div>'
      + '<div class="stat"><b>+' + res.xpGain + '<span> XP</span></b><em>경험치</em></div>'
      + '</div>'
      + '<div class="badges">' + badges + '</div>'
      + '</div>'
      + '</div>'
      + '<div class="sum-partner">'
      + '<div class="partner-art sm">' + C.svg(partner.id, 104) + '</div>'
      + '<div class="bubble sm"><b>' + esc(partner.name) + '</b><span>' + esc(C.cheer(partner.id, res.score)) + '</span></div>'
      + '</div>'
      + '</section>'

      + '<div class="result-grid">'
      + '<section class="card chart-card">'
      + '<h2 class="card-title">과목별 성과</h2>'
      + '<p class="card-sub">과목별 정답률과 평균 풀이 시간이에요.</p>'
      + '<div class="bars">' + subjectBars(res) + '</div>'
      + '<h2 class="card-title mt">단원별 성과</h2>'
      + '<p class="card-sub">어느 단원이 아직 약한지 한눈에 볼 수 있어요.</p>'
      + '<div class="units">' + unitBars(res) + '</div>'
      + '</section>'

      + '<div class="result-side">'
      + '<section class="card level-card">'
      + '<div class="card-title-row"><h2 class="card-title">레벨 · 경험치</h2><span class="lv-chip">Lv.' + res.levelAfter + '</span></div>'
      + (function () {
        var info = C.levelInfo(u.xp);
        return '<div class="xp-line"><b>' + info.xp + ' XP</b><span>' + (info.max ? '최고 레벨!' : '다음 레벨까지 ' + info.need + ' XP') + '</span></div>'
          + '<div class="xp-bar"><span style="width:' + info.pct + '%"></span></div>'
          + (res.levelUp ? '<p class="lv-up-note">🎉 Lv.' + res.levelBefore + ' → <b>Lv.' + res.levelAfter + '</b> 레벨업! 새 친구 ' + res.newChars.map(function (id) { return '<b>' + esc(C.byId(id).name) + '</b>'; }).join(', ') + ' 해금!</p>' : '')
          + '<div class="lv-foot">이번 학습 +' + res.xpGain + ' XP</div>';
      })()
      + '</section>'
      + '<section class="card visits-card">'
      + '<div class="card-title-row"><h2 class="card-title">최근 접속 기록</h2><span class="muted-small">총 ' + (u.visits || []).length + '회</span></div>'
      + '<ul class="visit-list">' + visitsHtml + '</ul>'
      + '</section>'
      + '</div>'
      + '</div>'

      + '<section class="weak-sec">' + weakHtml + '</section>'

      + comparisonHtml(res)
      + trendCardHtml(res)

      + '<section class="card mail-card">'
      + '<h2 class="card-title">부모님께 리포트 보내기</h2>'
      + '<p class="card-sub">접속 일시, 이번 점수, 지난 회차 대비 변화, 약한 단원과 집에서 할 학습 팁을 담아 보내 드려요.</p>'
      + '<label for="parentEmailInput">부모님 이메일</label>'
      + '<input id="parentEmailInput" type="email" inputmode="email" autocomplete="email" placeholder="parent@example.com" value="' + esc(res.parentEmail || '') + '">'
      + '<div class="mail-actions">'
      + '<button class="btn btn-primary" id="sendReportBtn" type="button">부모님께 리포트 보내기</button>'
      + '<button class="btn btn-ghost" id="previewReportBtn" type="button">리포트 미리보기</button>'
      + '</div>'
      + '<div class="mail-status" id="mailStatus" hidden></div>'
      + '</section>'

      + '<section class="card rev-card">'
      + '<h2 class="card-title">문항별 오답 노트 · 쉬운 해설</h2>'
      + '<p class="card-sub">문항을 누르면 내가 고른 답, 정답, 1학년 눈높이 해설을 볼 수 있어요.</p>'
      + '<div class="rev-list">' + reviewHtml + '</div>'
      + '</section>'

      + '<div class="result-foot">'
      + '<button class="btn btn-primary" id="retryBtn" type="button">한 번 더 학습하기</button>'
      + '<button class="btn btn-ghost" id="shareResultBtn" type="button">👋 친구에게 자랑하기</button>'
      + '<button class="btn btn-ghost" id="resultHomeBtn" type="button">대시보드로</button>'
      + '</div>';

    $('#resultRoot').innerHTML = html;

    $('#retryBtn').addEventListener('click', function () { renderHome(); showScreen('screen-home'); });
    $('#resultHomeBtn').addEventListener('click', function () { renderHome(); showScreen('screen-home'); });
    $('#shareResultBtn').addEventListener('click', function () { shareInvite(true); });
    $('#sendReportBtn').addEventListener('click', function () { sendReport(true); });
    $('#previewReportBtn').addEventListener('click', openReportPreview);
  }

  /* ------------------------------------------------------------------ 리포트 */
  function buildReportHtml(res) {
    var u = state.user;
    var info = C.levelInfo(u.xp);
    var prev = res.prev;
    var deltaLine = prev
      ? '지난 회차 ' + prev.score + '점 → 이번 ' + res.score + '점 (' + (res.score - prev.score > 0 ? '+' : '') + (res.score - prev.score) + '점)'
      : '이번이 첫 응시예요.';
    var subjRows = res.subjects.map(function (s) {
      return '<tr><td style="padding:8px 10px;border-bottom:1px solid #f2e6d6;">' + esc(s.name) + '</td>'
        + '<td style="padding:8px 10px;border-bottom:1px solid #f2e6d6;text-align:center;">' + s.correct + '/' + s.total + '</td>'
        + '<td style="padding:8px 10px;border-bottom:1px solid #f2e6d6;text-align:center;font-weight:700;color:' + s.color + ';">' + Math.round(s.accuracy * 100) + '%</td>'
        + '<td style="padding:8px 10px;border-bottom:1px solid #f2e6d6;text-align:center;color:#8a7f70;">' + s.avgSec + '초</td></tr>';
    }).join('');
    var weakBlocks = res.weak.length
      ? res.weak.map(function (w) {
        return '<div style="margin:10px 0 0;padding:14px 16px;background:#fffaf0;border-left:4px solid ' + w.color + ';border-radius:8px;">'
          + '<div style="font-weight:800;color:#3a2f3f;font-size:15px;">' + esc(w.subjectName) + ' ‘' + esc(w.short) + '’ — ' + w.correct + '/' + w.total + '문제</div>'
          + '<div style="margin-top:6px;color:#5d544c;font-size:14px;line-height:1.7;"><b>집에서 이렇게 해 보세요</b><br>' + esc(w.tip) + '</div>'
          + '</div>';
      }).join('')
      : '<p style="font-size:14px;color:#5d544c;">이번에는 약한 단원이 없었어요. 같은 단원을 한 번 더 풀어 오래 기억하게 해 주세요.</p>';

    return '<div style="font-family:-apple-system,\'Malgun Gothic\',sans-serif;max-width:620px;margin:0 auto;background:#ffffff;color:#2f2a3a;">'
      + '<div style="padding:26px 24px 20px;background:linear-gradient(135deg,#ff8a5c,#ffc94a);color:#fff;">'
      + '<div style="font-size:12px;letter-spacing:2px;opacity:.9;">1학년 학습 놀이터 · 부모님 리포트</div>'
      + '<div style="font-size:23px;font-weight:800;margin-top:8px;">' + esc(res.studentName) + '의 학습 리포트</div>'
      + '<div style="font-size:13px;opacity:.95;margin-top:6px;">' + esc(res.modeLabel) + ' · 응시 ' + esc(fmtDateTime(res.at)) + '</div>'
      + '</div>'
      + '<div style="padding:22px 24px;">'
      + '<table style="width:100%;border-collapse:collapse;"><tr>'
      + '<td style="text-align:center;padding:10px;"><div style="font-size:28px;font-weight:800;color:#ff7a5c;">' + res.score + '</div><div style="font-size:12px;color:#8a7f70;">이번 점수</div></td>'
      + '<td style="text-align:center;padding:10px;"><div style="font-size:26px;font-weight:800;">' + res.correct + '/' + res.total + '</div><div style="font-size:12px;color:#8a7f70;">정답</div></td>'
      + '<td style="text-align:center;padding:10px;"><div style="font-size:26px;font-weight:800;">' + fmtTime(res.durationSec) + '</div><div style="font-size:12px;color:#8a7f70;">총 소요</div></td>'
      + '<td style="text-align:center;padding:10px;"><div style="font-size:26px;font-weight:800;">Lv.' + info.level + '</div><div style="font-size:12px;color:#8a7f70;">레벨</div></td>'
      + '</tr></table>'
      + '<div style="margin-top:14px;padding:14px 16px;background:#f4fbff;border-radius:10px;font-size:13.5px;line-height:1.8;color:#3f5a70;">'
      + '<b>접속 일시</b> ' + esc(res.visitedAt || '-') + '<br>'
      + '<b>지난 회차 대비</b> ' + esc(deltaLine)
      + '</div>'
      + '<h3 style="font-size:16px;margin:24px 0 8px;">과목별 성과</h3>'
      + '<table style="width:100%;border-collapse:collapse;font-size:13.5px;">'
      + '<tr style="background:#fdf6ec;color:#8a7f70;"><th style="padding:8px 10px;text-align:left;">과목</th><th style="padding:8px;">정답</th><th style="padding:8px;">정답률</th><th style="padding:8px;">평균 시간</th></tr>'
      + subjRows + '</table>'
      + '<h3 style="font-size:16px;margin:24px 0 6px;">아직 헷갈리는 단원 &amp; 집에서 할 학습 팁</h3>'
      + weakBlocks
      + '<h3 style="font-size:16px;margin:24px 0 6px;">이번에 받은 보상</h3>'
      + '<p style="font-size:13.5px;line-height:1.8;color:#5d544c;margin:0;">+' + res.xpGain + ' XP 를 받아 <b>Lv.' + res.levelAfter + '</b>가 되었어요. '
      + res.badges.map(function (b) { return b.emoji + ' ' + esc(b.label); }).join(' · ')
      + '</p>'
      + '<p style="font-size:12px;color:#a99e92;line-height:1.8;margin-top:22px;">'
      + '이 리포트는 아이의 학습 기록을 바탕으로 자동 만들었어요. 점수보다 “어디가 헷갈리는지”를 함께 봐 주세요. '
      + '문항별 해설은 결과 화면에서 바로 확인할 수 있어요.'
      + '</p>'
      + '</div></div>';
  }

  function buildReportText(res) {
    var u = state.user;
    var info = C.levelInfo(u.xp);
    var lines = [];
    lines.push('[1학년 학습 놀이터] ' + res.studentName + ' 학습 리포트');
    lines.push('응시: ' + fmtDateTime(res.at) + ' · 접속: ' + (res.visitedAt || '-'));
    lines.push('이번 점수: ' + res.score + '점 (' + res.correct + '/' + res.total + ') · ' + res.modeLabel + ' · 총 ' + fmtTime(res.durationSec));
    lines.push('지난 회차 대비: ' + (res.prev ? res.prev.score + '점 → ' + res.score + '점' : '첫 응시'));
    lines.push('');
    lines.push('[과목별]');
    res.subjects.forEach(function (s) {
      lines.push('- ' + s.name + ': ' + s.correct + '/' + s.total + ' (' + Math.round(s.accuracy * 100) + '%), 평균 ' + s.avgSec + '초');
    });
    lines.push('');
    lines.push('[아직 헷갈리는 단원]');
    if (!res.weak.length) lines.push('- 없음 (모든 단원 만점)');
    res.weak.forEach(function (w) {
      lines.push('- ' + w.subjectName + ' ' + w.short + ' (' + w.correct + '/' + w.total + ')');
      lines.push('  팁: ' + w.tip);
    });
    lines.push('');
    lines.push('레벨: Lv.' + info.level + ' · 이번 학습 +' + res.xpGain + ' XP');
    return lines.join('\n');
  }

  function openReportPreview() {
    var res = state.result;
    if (!res) return;
    $('#reportModalBody').innerHTML = buildReportHtml(res);
    $('#reportModal').hidden = false;
    document.body.classList.add('modal-open');
  }
  function closeModal(id) {
    $(id).hidden = true;
    document.body.classList.remove('modal-open');
  }

  function setMailStatus(kind, html) {
    var box = $('#mailStatus');
    if (!box) return;
    box.hidden = false;
    box.className = 'mail-status ' + kind;
    box.innerHTML = html;
  }

  function sendReport(manual) {
    var res = state.result;
    if (!res || !state.user) return;
    var input = $('#parentEmailInput');
    var to = input ? input.value.trim() : (state.user.parentEmail || '');
    if (!emailValid(to)) {
      setMailStatus('warn', '부모님 이메일 주소를 정확히 적어 주세요. 예: parent@example.com');
      if (input) input.focus();
      return;
    }
    if (state.user.parentEmail !== to) {
      state.user.parentEmail = to;
      putUser(state.user);
    }
    res.parentEmail = to;
    var btn = $('#sendReportBtn');
    if (btn) { btn.disabled = true; btn.textContent = '보내는 중…'; }
    if (manual) setMailStatus('info', '리포트를 준비하고 있어요…');

    var payload = {
      email: to,
      studentName: res.studentName,
      loginEmail: res.email,
      modeLabel: res.modeLabel,
      visitedAt: res.visitedAt,
      score: res.score,
      correct: res.correct,
      total: res.total,
      durationSec: res.durationSec,
      previousScore: res.prev ? res.prev.score : null,
      level: C.levelInfo(state.user.xp).level,
      xpGain: res.xpGain,
      badges: res.badges.map(function (b) { return b.label; }),
      weakAreas: res.weak.map(function (w) { return { name: w.subjectName + ' ' + w.short, headline: w.headline, how: w.tip }; }),
      subjects: res.subjects.map(function (s) {
        return { name: s.name, correct: s.correct, total: s.total, accuracy: s.accuracy, avgSec: s.avgSec };
      }),
      reportHtml: buildReportHtml(res)
    };

    fetch('/api/send-result', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json().catch(function () { return { ok: false, reason: 'bad_response' }; }); })
      .then(function (data) {
        if (btn) { btn.disabled = false; btn.textContent = '부모님께 다시 보내기'; }
        if (data && data.ok) {
          setMailStatus('ok', '<b>부모님께 리포트를 보냈어요.</b> ' + esc(to) + ' 받은편지함을 확인해 주세요. (스팸함도 함께 확인)');
        } else if (data && data.reason === 'mail_not_configured') {
          setMailStatus('warn', '<b>메일 발송 서버 키가 아직 연결되지 않았어요.</b> 지금은 <b>리포트 미리보기</b>에서 내용을 확인하거나 복사해 보낼 수 있어요.');
          if (manual) openReportPreview();
        } else if (data && data.reason === 'rate_limited') {
          setMailStatus('warn', '요청이 너무 잦아요. 잠시 뒤에 다시 시도해 주세요.');
        } else if (data && data.reason === 'invalid_email') {
          setMailStatus('warn', '부모님 이메일 주소 형식이 올바르지 않아요. 다시 확인해 주세요.');
        } else {
          setMailStatus('warn', '메일을 보내지 못했어요. 미리보기로 내용을 확인하고 복사해 주세요.');
          if (manual) openReportPreview();
        }
      })
      .catch(function () {
        if (btn) { btn.disabled = false; btn.textContent = '부모님께 다시 보내기'; }
        setMailStatus('warn', '메일 서버에 연결하지 못했어요. <b>리포트 미리보기</b>로 내용을 확인해 주세요.');
      });
  }

  /* ------------------------------------------------------------------ 공유 */
  function shareUrl() {
    var name = state.user ? state.user.name : '친구';
    return window.location.origin + window.location.pathname + '?invite=' + encodeURIComponent(name);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (e) { reject(e); }
    });
  }
  function shareInvite(withScore) {
    var name = state.user ? state.user.name : '친구';
    var url = shareUrl();
    var text = (withScore && state.result)
      ? name + '님이 초등 1학년 국·영·수 퀴즈에서 ' + state.result.score + '점을 받았어요! 같이 풀어보자!'
      : name + '님이 초등 1학년 국·영·수 퀴즈에 초대했어요! 같이 풀어보자!';
    var doCopy = function () {
      copyText(text + '\n' + url).then(function () {
        toast('초대 문구를 복사했어요! 친구에게 붙여넣기만 하면 돼요 😊');
      }).catch(function () {
        toast('복사하지 못했어요. 주소창의 링크를 복사해 주세요.');
      });
    };
    /* 휴대폰처럼 공유 시트가 확실한 환경에서만 네이티브 공유를 쓰고, 데스크톱은 복사로 안내합니다. */
    var mobileShare = !!navigator.share && (navigator.maxTouchPoints > 0 || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || ''));
    if (mobileShare) {
      try {
        navigator.share({ title: '1학년 학습 놀이터', text: text, url: url }).catch(function (err) {
          if (err && err.name === 'AbortError') return; /* 사용자가 공유를 취소 */
          doCopy();
        });
        return;
      } catch (e) { /* 공유를 쓸 수 없으면 복사로 */ }
    }
    doCopy();
  }

  /* ------------------------------------------------------------------ 레벨업 모달 */
  function showLevelModal(res) {
    var ids = res.newChars && res.newChars.length ? res.newChars : [state.user.partner];
    var main = C.byId(ids[ids.length - 1]);
    var body = '<div class="lv-tag">LEVEL UP!</div>'
      + '<div class="lv-art">' + C.svg(main.id, 170, { alt: main.name }) + '</div>'
      + '<h2 class="lv-title">Lv.' + res.levelAfter + ' 달성!</h2>'
      + '<p class="lv-name">' + esc(main.name) + ' <span class="lv-small">' + esc(main.tag) + '</span></p>'
      + '<p class="lv-desc">' + esc(main.greet) + '<br>새 친구가 도감에 열렸어요. 내 파트너로 선택해 함께 공부해 보세요!</p>'
      + (ids.length > 1 ? '<p class="lv-more">이번에 ' + ids.map(function (id) { return esc(C.byId(id).name); }).join(', ') + ' 해금!</p>' : '')
      + '<div class="lv-actions">'
      + '<button class="btn btn-primary" id="lvPickBtn" type="button">' + esc(main.name) + '를 내 파트너로!</button>'
      + '<button class="btn btn-ghost" id="lvCloseBtn" type="button">나중에 할게요</button>'
      + '</div>';
    $('#levelModalBody').innerHTML = body;
    $('#levelModal').hidden = false;
    document.body.classList.add('modal-open');
    $('#lvPickBtn').addEventListener('click', function () {
      state.user.partner = main.id;
      putUser(state.user);
      closeModal('#levelModal');
      renderHeader();
      renderHome();
      toast(main.name + '가 내 파트너가 되었어요!');
    });
    $('#lvCloseBtn').addEventListener('click', function () { closeModal('#levelModal'); });
  }

  /* ------------------------------------------------------------------ 바인딩 */
  function bind() {
    $$('.auth-tab').forEach(function (b) {
      b.addEventListener('click', function () { showAuthTab(b.getAttribute('data-tab')); });
    });
    $('#signupForm').addEventListener('submit', signupHandler);
    $('#loginForm').addEventListener('submit', loginHandler);
    $('#logoutBtn').addEventListener('click', logout);
    $('#homeLogoutBtn').addEventListener('click', logout);
    $('#startBtn').addEventListener('click', startQuiz);
    $('#nextBtn').addEventListener('click', nextQuestion);
    $('#quitBtn').addEventListener('click', quitQuiz);
    $('#shareTopBtn').addEventListener('click', function () { shareInvite(false); });
    $('#homeShareBtn').addEventListener('click', function () { shareInvite(false); });
    $('#brandLink').addEventListener('click', function (e) {
      e.preventDefault();
      if (state.user) { renderHome(); showScreen('screen-home'); } else { showAuth(); }
    });
    $('#reportModalClose').addEventListener('click', function () { closeModal('#reportModal'); });
    $('#reportModal').addEventListener('click', function (e) { if (e.target === $('#reportModal')) closeModal('#reportModal'); });
    $$('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { closeModal('#reportModal'); });
    });
    $('#reportCopyBtn').addEventListener('click', function () {
      if (!state.result) return;
      copyText(buildReportText(state.result)).then(function () {
        $('#reportCopyBtn').textContent = '복사되었습니다 ✓';
        setTimeout(function () { $('#reportCopyBtn').textContent = '텍스트로 복사'; }, 1800);
      }).catch(function () { toast('복사하지 못했어요.'); });
    });
    $('#reportPrintBtn').addEventListener('click', function () { window.print(); });
    $('#levelModal').addEventListener('click', function (e) { if (e.target === $('#levelModal')) closeModal('#levelModal'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('#levelModal').hidden) closeModal('#levelModal');
        if (!$('#reportModal').hidden) closeModal('#reportModal');
      }
      if ($('#screen-quiz').hidden) return;
      var n = parseInt(e.key, 10);
      if (n >= 1 && n <= 4 && currentQ() && n <= currentQ().options.length) selectOption(n - 1);
      if (e.key === 'Enter' && !$('#nextBtn').disabled) { e.preventDefault(); nextQuestion(); }
    });
  }

  function init() {
    initInvite();
    bind();
    renderAuthChars();
    var s = getSession();
    if (s && s.email) {
      var u = getUser(s.email);
      if (u) { enterApp(u); return; }
    }
    showAuth();
  }

  init();
})();
