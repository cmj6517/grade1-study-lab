/**
 * POST /api/send-result
 * 아이의 학습 결과를 부모님(또는 보호자) 이메일로 보냅니다.
 *
 * 환경변수
 *  - RESEND_API_KEY      : Resend 로 발송 (권장)
 *  - RESULT_FROM_EMAIL   : 보내는 사람 주소 (Resend 도메인 인증 주소. 기본 onboarding@resend.dev)
 *  - SMTP_HOST / SMTP_PORT : Gmail 이면 smtp.gmail.com / 465
 *  - SMTP_USER / SMTP_PASS : Gmail 주소 + 앱 비밀번호(2단계 인증 필요)
 *  - RESULT_TO_OVERRIDE  : (선택) 테스트용 - 모든 메일을 이 주소로만 보냄
 *
 * 키가 하나도 없으면 에러로 죽지 않고 { ok:false, reason:"mail_not_configured", previewHtml } 를 돌려줍니다.
 * (화면은 이때 미리보기 모달로 안전하게 안내합니다.)
 */

const MAX_BODY_BYTES = 240 * 1024;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 6;
const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > RATE_MAX;
}

function isEmail(v) {
  return typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function mm(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  return m + ':' + String(s % 60).padStart(2, '0');
}

/** 클라이언트가 만든 리포트 HTML 은 우리 리포트지만, 외부 입력이 섞일 수 있어 위험한 부분을 제거합니다. */
function sanitizeHtml(html) {
  if (typeof html !== 'string') return '';
  let out = html.slice(0, MAX_BODY_BYTES);
  out = out.replace(/<\s*(script|iframe|object|embed|link|meta|style)[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  out = out.replace(/<\s*(script|iframe|object|embed|link|meta|style)[^>]*>/gi, '');
  out = out.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  out = out.replace(/(href|src)\s*=\s*("|')?\s*javascript:[^"'\s>]*/gi, '$1="#"');
  out = out.replace(/expression\s*\(/gi, '');
  return out;
}

function buildHtml(p) {
  const subjects = Array.isArray(p.subjects) ? p.subjects.slice(0, 5) : [];
  const rows = subjects.map((s) => {
    const acc = Math.round((Number(s.accuracy) || 0) * 100);
    return `<tr>
      <td style="padding:8px 10px;border-bottom:1px solid #f2e6d6;">${esc(s.name)}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #f2e6d6;text-align:center;">${Number(s.correct) || 0}/${Number(s.total) || 0}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #f2e6d6;text-align:center;font-weight:700;">${acc}%</td>
      <td style="padding:8px 10px;border-bottom:1px solid #f2e6d6;text-align:center;color:#8a7f70;">${Number(s.avgSec) || 0}초</td>
    </tr>`;
  }).join('');

  const weak = (Array.isArray(p.weakAreas) ? p.weakAreas.slice(0, 3) : []).map((w) => `
    <div style="margin:10px 0 0;padding:14px 16px;background:#fffaf0;border-left:4px solid #ff7a5c;border-radius:8px;">
      <div style="font-weight:800;color:#322b3d;font-size:15px;">${esc(w.headline || w.name)}</div>
      ${w.how ? `<div style="margin-top:6px;color:#5d544c;font-size:14px;line-height:1.7;"><b>집에서 이렇게 해 보세요</b><br>${esc(w.how)}</div>` : ''}
    </div>`).join('');

  const prev = p.previousScore;
  const delta = prev == null ? '이번이 첫 응시예요.' : `지난 회차 ${Number(prev) || 0}점 → 이번 ${Number(p.score) || 0}점 (${(Number(p.score) || 0) - (Number(prev) || 0) > 0 ? '+' : ''}${(Number(p.score) || 0) - (Number(prev) || 0)}점)`;

  return `<div style="font-family:-apple-system,'Malgun Gothic',sans-serif;max-width:620px;margin:0 auto;background:#fff;color:#322b3d;">
  <div style="padding:26px 24px 20px;background:linear-gradient(135deg,#ff8a5c,#ffc94a);color:#fff;">
    <div style="font-size:12px;letter-spacing:2px;opacity:.9;">1학년 학습 놀이터 · 부모님 리포트</div>
    <div style="font-size:23px;font-weight:800;margin-top:8px;">${p.studentName ? esc(p.studentName) + '의 ' : ''}학습 리포트</div>
    <div style="font-size:13px;opacity:.95;margin-top:6px;">${esc(p.modeLabel || '국·영·수 종합 테스트')} · 응시 ${esc(p.visitedAt || '')}</div>
  </div>
  <div style="padding:22px 24px;">
    <table style="width:100%;border-collapse:collapse;"><tr>
      <td style="text-align:center;padding:10px;"><div style="font-size:28px;font-weight:800;color:#ff7a5c;">${Number(p.score) || 0}</div><div style="font-size:12px;color:#8a7f70;">이번 점수</div></td>
      <td style="text-align:center;padding:10px;"><div style="font-size:26px;font-weight:800;">${Number(p.correct) || 0}/${Number(p.total) || 0}</div><div style="font-size:12px;color:#8a7f70;">정답</div></td>
      <td style="text-align:center;padding:10px;"><div style="font-size:26px;font-weight:800;">${mm(p.durationSec)}</div><div style="font-size:12px;color:#8a7f70;">총 소요</div></td>
      <td style="text-align:center;padding:10px;"><div style="font-size:26px;font-weight:800;">Lv.${Number(p.level) || 1}</div><div style="font-size:12px;color:#8a7f70;">레벨</div></td>
    </tr></table>
    <div style="margin-top:14px;padding:14px 16px;background:#f4fbff;border-radius:10px;font-size:13.5px;line-height:1.8;color:#3f5a70;">
      <b>접속 일시</b> ${esc(p.visitedAt || '-')}<br>
      <b>지난 회차 대비</b> ${esc(delta)}
    </div>
    ${rows ? `<h3 style="font-size:16px;margin:24px 0 8px;">과목별 성과</h3>
    <table style="width:100%;border-collapse:collapse;font-size:13.5px;">
      <tr style="background:#fdf6ec;color:#8a7f70;"><th style="padding:8px 10px;text-align:left;">과목</th><th style="padding:8px;">정답</th><th style="padding:8px;">정답률</th><th style="padding:8px;">평균 시간</th></tr>
      ${rows}</table>` : ''}
    <h3 style="font-size:16px;margin:24px 0 6px;">아직 헷갈리는 단원 &amp; 집에서 할 학습 팁</h3>
    ${weak || '<p style="font-size:14px;color:#5d544c;">이번에는 약한 단원이 없었어요.</p>'}
    <p style="font-size:12px;color:#a99e92;line-height:1.8;margin-top:22px;">
      이 리포트는 아이의 학습 기록을 바탕으로 자동 만들었어요. 점수보다 “어디가 헷갈리는지”를 함께 봐 주세요.
    </p>
  </div>
</div>`;
}

async function sendWithResend({ to, subject, html }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESULT_FROM_EMAIL || '1학년 학습 놀이터 <onboarding@resend.dev>';
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('resend: ' + (data.message || r.status));
  return { provider: 'resend', id: data.id };
}

async function sendWithSmtp({ to, subject, html }) {
  const nodemailer = require('nodemailer');
  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  const info = await transporter.sendMail({
    from: `"1학년 학습 놀이터" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html,
  });
  return { provider: 'smtp', id: info.messageId };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (req.method !== 'POST') { res.status(405).json({ ok: false, reason: 'method_not_allowed' }); return; }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = null; }
  }
  if (!body || typeof body !== 'object') { res.status(400).json({ ok: false, reason: 'bad_request' }); return; }
  if (JSON.stringify(body).length > MAX_BODY_BYTES) { res.status(413).json({ ok: false, reason: 'too_large' }); return; }

  const email = String(body.email || '').trim();
  if (!isEmail(email)) { res.status(400).json({ ok: false, reason: 'invalid_email' }); return; }

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (rateLimited(ip)) { res.status(429).json({ ok: false, reason: 'rate_limited' }); return; }

  const html = sanitizeHtml(body.reportHtml) || buildHtml(body);
  const subject = `[1학년 학습 놀이터] ${body.studentName ? String(body.studentName).slice(0, 12) + ' ' : ''}학습 리포트 · ${Number(body.score) || 0}점`;
  const to = process.env.RESULT_TO_OVERRIDE || email;

  const hasResend = !!process.env.RESEND_API_KEY;
  const hasSmtp = !!(process.env.SMTP_USER && process.env.SMTP_PASS);

  if (!hasResend && !hasSmtp) {
    res.status(200).json({
      ok: false,
      reason: 'mail_not_configured',
      message: '메일 발송 키가 아직 연결되지 않았습니다. 미리보기로 리포트를 확인할 수 있습니다.',
      previewHtml: html,
    });
    return;
  }

  try {
    const result = hasResend
      ? await sendWithResend({ to, subject, html })
      : await sendWithSmtp({ to, subject, html });
    res.status(200).json({ ok: true, provider: result.provider, id: result.id || null, to });
  } catch (err) {
    console.error('[send-result]', err && err.message);
    res.status(502).json({
      ok: false,
      reason: 'send_failed',
      message: '메일 발송에 실패했습니다.',
      previewHtml: html,
    });
  }
};
