'use strict';

const VERSION = '2.2';
const TWO_CAPTCHA_KEY = 'f02e31f4a6f3e8e72a3b792718b46245';
const TWO_CAPTCHA_IN = 'https://2captcha.com/in.php';
const TWO_CAPTCHA_RES = 'https://2captcha.com/res.php';
const NET_RETRY_MAX = 5;

function gmXhr(opts) {
  return new Promise((resolve, reject) => {
    const runner = (typeof GM_xmlhttpRequest === 'function') ? GM_xmlhttpRequest
      : (typeof GM !== 'undefined' && GM && typeof GM.xmlHttpRequest === 'function') ? GM.xmlHttpRequest
      : null;
    if (runner) {
      runner({
        method: opts.method || 'GET',
        url: opts.url,
        headers: opts.headers || {},
        data: opts.data,
        timeout: opts.timeout || 25000,
        responseType: opts.responseType || 'text',
        onload: (r) => {
          if (r.status >= 200 && r.status < 400) {
            resolve({ status: r.status, responseText: r.responseText, finalUrl: r.finalUrl || opts.url });
          } else {
            reject(Object.assign(new Error('HTTP ' + r.status), { status: r.status, responseText: r.responseText }));
          }
        },
        onerror: () => reject(new Error('network error')),
        ontimeout: () => reject(new Error('timeout')),
      });
    } else {
      fetch(opts.url, { method: opts.method || 'GET', headers: opts.headers || {}, body: opts.data, credentials: 'include' })
        .then(async (res) => {
          const text = await res.text();
          if (res.ok) resolve({ status: res.status, responseText: text, finalUrl: res.url });
          else reject(Object.assign(new Error('HTTP ' + res.status), { status: res.status, responseText: text }));
        }).catch(reject);
    }
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function httpWithRetry(url, opts = {}) {
  let attempt = 0, lastErr;
  while (attempt < NET_RETRY_MAX) {
    try { return await gmXhr({ ...opts, url }); }
    catch (e) {
      lastErr = e; attempt++;
      if (attempt >= NET_RETRY_MAX) break;
      setStatus(`⚠ Mất mạng — chờ kết nối lại (${attempt}/${NET_RETRY_MAX})`, 'warn');
      await sleep(Math.min(1000 * 2 ** attempt, 16000));
    }
  }
  throw lastErr;
}

const UI = { root: null, panel: null, fab: null, statusText: null, spin: null, cdfill: null, cdline: null, notice: null, input: null, go: null, urlwrap: null, result: null, rurl: null, rCopy: null, rOpen: null, iform: null, countdownTimer: null, countdownEnd: 0 };

function setStatus(msg, kind = 'info', spinning = false) {
  if (!UI.statusText) return;
  UI.statusText.textContent = msg;
  UI.statusText.className = 'stx ' + kind;
  if (UI.spin) UI.spin.classList.toggle('on', spinning);
}

function stopCountdown() {
  if (UI.countdownTimer) { clearTimeout(UI.countdownTimer); UI.countdownTimer = null; }
  if (UI.cdfill) UI.cdfill.style.width = '0%';
  if (UI.cdline) UI.cdline.style.display = 'none';
}

function startCountdown(seconds, label = 'Chờ') {
  stopCountdown();
  UI.countdownEnd = Date.now() + seconds * 1000;
  if (UI.cdline) UI.cdline.style.display = 'block';
  const total = seconds;
  const tick = () => {
    const left = Math.max(0, Math.ceil((UI.countdownEnd - Date.now()) / 1000));
    const pct = 100 - (left / total) * 100;
    if (UI.cdfill) UI.cdfill.style.width = pct + '%';
    if (left <= 0) { stopCountdown(); return; }
    setStatus(`${label} (${left}s)`, 'info', true);
    UI.countdownTimer = setTimeout(tick, 250);
  };
  tick();
}

const CSS = `*{box-sizing:border-box;margin:0;padding:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
.panel{position:relative;width:min(372px,calc(100vw - 24px));border-radius:22px;overflow:hidden;color:#fff;line-height:1.5;background:linear-gradient(160deg,rgba(255,255,255,.17),rgba(255,255,255,.04) 55%,rgba(255,255,255,.1));-webkit-backdrop-filter:blur(22px) saturate(140%);backdrop-filter:blur(22px) saturate(140%);border:1px solid rgba(255,255,255,.34);box-shadow:0 22px 54px rgba(0,0,0,.75),0 0 0 1px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.55),inset 0 -18px 40px rgba(0,0,0,.25);animation:l4m-pop .38s cubic-bezier(.2,.9,.3,1.15)}
@keyframes l4m-pop{from{opacity:0;transform:translateY(18px) scale(.93)}to{opacity:1;transform:none}}
@keyframes l4m-rot{to{transform:rotate(360deg)}}
.head{display:flex;align-items:center;gap:10px;padding:13px 14px;border-bottom:1px solid rgba(255,255,255,.14)}
.logo{flex:none;width:20px;height:20px;animation:l4m-rot 7s linear infinite}
.title{flex:1;min-width:0;font-size:14.5px;font-weight:900;letter-spacing:.6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:1px 1px 0 #000}
.ver{flex:none;font-size:10px;font-weight:800;color:#000;background:#fff;padding:2px 8px;border-radius:999px}
.min{flex:none;width:30px;height:30px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18);border-radius:10px;color:#fff;font-size:17px;cursor:pointer;transition:transform .18s,background .18s,color .18s}
.min:hover{background:#fff;color:#000;transform:rotate(90deg) scale(1.08)}
.status{position:relative;display:flex;align-items:center;gap:10px;min-height:46px;padding:11px 14px;font-size:13.5px;color:#e8e8e8;border-bottom:1px solid rgba(255,255,255,.14)}
#statusText{flex:1;min-width:0;word-break:break-word;font-weight:600;transition:color .2s}
.stx.ok{color:#fff;text-shadow:0 0 10px rgba(255,255,255,.7)}
.stx.err{color:#bbb;text-decoration:underline wavy rgba(255,255,255,.6);text-underline-offset:4px}
.stx.warn{color:#ddd}
.stx.info{color:#fff}
.spin{display:none;width:16px;height:16px;flex:none}
.spin svg{display:block;width:100%;height:100%}
.spin.on{display:inline-block;animation:l4m-rot .8s linear infinite;filter:drop-shadow(0 0 5px rgba(255,255,255,.8))}
.cdline{position:absolute;left:0;right:0;bottom:-1px;height:3px;background:rgba(255,255,255,.08);pointer-events:none;display:none}
.cdline i{display:block;height:100%;width:0%;background:repeating-linear-gradient(135deg,#fff 0 6px,#777 6px 12px);box-shadow:0 0 10px rgba(255,255,255,.7);transition:width .25s linear}
.notice{display:none;margin:12px 14px 0;padding:10px 12px;align-items:center;gap:10px;border-radius:14px;background:rgba(255,255,255,.1);border:1px dashed rgba(255,255,255,.5)}
.notice.on{display:flex}
.nico{flex:none;width:28px;height:28px;display:flex;align-items:center;justify-content:center;border-radius:9px;background:#fff;color:#000}
.ntx{min-width:0;font-size:13px;font-weight:700;letter-spacing:.2px}
.inputrow{display:flex;flex-direction:column;gap:10px;padding:13px 14px}
.urlwrap{display:flex;align-items:center;gap:9px;padding:0 12px;border-radius:14px;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.22);transition:border-color .18s,box-shadow .18s}
.urlwrap:focus-within{border-color:#fff;box-shadow:0 0 0 3px rgba(255,255,255,.16),0 0 18px rgba(255,255,255,.2)}
.url{flex:1;min-width:0;background:transparent;border:none;outline:none;color:#fff;padding:12px 0;font-size:14px}
.url::placeholder{color:rgba(255,255,255,.4)}
.url:disabled{opacity:.45}
.go{position:relative;overflow:hidden;width:100%;min-height:46px;border:none;border-radius:14px;cursor:pointer;background:#fff;color:#000;font-size:14px;font-weight:900;letter-spacing:.8px;display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:4px 4px 0 rgba(255,255,255,.28),0 8px 24px rgba(255,255,255,.18);transition:transform .12s,background .18s,color .18s,opacity .15s}
.go:hover:not(:disabled){background:#000;color:#fff;box-shadow:0 0 0 2px #fff,0 0 22px rgba(255,255,255,.5)}
.go:active:not(:disabled){transform:translate(3px,3px)}
.go:disabled{opacity:.4;cursor:not-allowed;box-shadow:none}
.links{display:flex;gap:8px;width:100%}
.lbtn{flex:1;min-height:40px;display:flex;align-items:center;justify-content:center;gap:7px;border-radius:12px;cursor:pointer;color:#fff;font-size:12.5px;font-weight:800;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.24);text-decoration:none;transition:background .18s,color .18s,transform .15s}
.lbtn:hover{background:#fff;color:#000;transform:translateY(-2px)}
.result{display:none;margin:0 14px 13px;padding:12px;border-radius:14px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.4)}
.result.on{display:block}
.rtag{display:flex;align-items:center;gap:7px;font-size:12px;font-weight:900;letter-spacing:.6px;margin-bottom:8px}
.rurl{padding:9px 10px;border-radius:10px;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.16);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;word-break:break-all;max-height:84px;overflow-y:auto}
.rbtns{display:flex;gap:8px;margin-top:10px}
.rbtn{flex:1;min-height:40px;border-radius:12px;cursor:pointer;font-size:12.5px;font-weight:900;border:1px solid #fff;transition:transform .12s,background .18s,color .18s}
.rbtn.copy{background:#fff;color:#000}
.rbtn.open{background:transparent;color:#fff}
.rbtn.open:hover{background:#fff;color:#000}
.rbtn:hover{transform:translateY(-2px)}
.rbtn:active{transform:scale(.96)}
.foot{display:flex;align-items:center;justify-content:center;gap:8px;padding:9px 14px 11px;border-top:1px solid rgba(255,255,255,.12);font-size:11px;font-weight:800;letter-spacing:2px;color:rgba(255,255,255,.75)}
.fab{display:block;width:58px;height:58px;border-radius:50%;cursor:pointer;padding:0;color:#fff;background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.35),rgba(255,255,255,.07));-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.5);box-shadow:0 10px 30px rgba(0,0,0,.7),0 0 22px rgba(255,255,255,.2),inset 0 1px 0 rgba(255,255,255,.6);transition:transform .18s}
.fab:hover{transform:scale(1.1) rotate(-6deg)}
.fab:active{transform:scale(.93)}
.fab img{display:block;width:100%;height:100%;object-fit:cover;border-radius:50%}
@media (max-width:480px){.panel{width:calc(100vw - 14px)}.head{padding:11px 12px;gap:9px}.title{font-size:14px}.ver{display:none}.status{min-height:42px;padding:10px 12px;font-size:13px}.inputrow{gap:9px;padding:11px 12px 12px}.urlwrap{padding:0 11px}.url{font-size:16px;padding:11px 0}.go{min-height:46px;font-size:13.5px}.lbtn{min-height:44px;font-size:13px}.notice{margin:10px 12px 0}.result{margin:0 12px 11px}.rbtn{min-height:44px}}`;

function buildUI() {
  if (UI.root) return;
  const host = document.createElement('div');
  host.id = 'l4m-bypass-host';
  host.style.cssText = 'position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:2147483647;';
  const shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
<style>${CSS}</style>
<div class="panel" id="panel" style="display:none">
  <div class="head">
    <svg class="logo" viewBox="0 0 24 24" fill="#fff"><path d="M12 0c.8 7 5 11.2 12 12-7 .8-11.2 5-12 12-.8-7-5-11.2-12-12C7 11.2 11.2 7 12 0z"/></svg>
    <span class="title">Link4m (Bypass)</span>
    <span class="ver">v${VERSION}</span>
    <button class="min" id="btnMin" title="Thu nhỏ">−</button>
  </div>
  <div class="status" id="status">
    <span class="spin" id="spin"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><circle cx="12" cy="12" r="9" opacity=".2"/><path d="M12 3a9 9 0 0 1 9 9"/></svg></span>
    <span id="statusText" class="stx info">Đang khởi tạo…</span>
    <span class="cdline" id="cdline"><i id="cdfill"></i></span>
  </div>
  <div class="notice" id="notice"><span class="nico">🔒</span><span class="ntx">Hãy giải reCaptcha…</span></div>
  <form class="inputrow" id="iform" novalidate>
    <div class="urlwrap" id="urlwrap">
      <input class="url" id="url" type="url" placeholder="Nhập URL (vd: example.com)" disabled>
    </div>
    <button class="go" id="go" type="submit" disabled>✦ Bắt đầu</button>
    <div class="links"><a class="lbtn" href="http://xteelezdev.x10.mx/" target="_blank" rel="noopener noreferrer">👤 My Bio</a></div>
  </form>
  <div class="result" id="result">
    <div class="rtag">✓ URL của bạn</div>
    <div class="rurl" id="rurl"></div>
    <div class="rbtns">
      <button class="rbtn copy" id="rCopy">⧉ Copy URL</button>
      <button class="rbtn open" id="rOpen">↗ Mở URL</button>
    </div>
  </div>
  <div class="foot">BY xTeelezBytes</div>
</div>
<button class="fab" id="fab" title="Mở Link4m (Bypass)"><img src="https://i.postimg.cc/ZKvJnzF9/Gemini-Generated-Image-i79vm1i79vm1i79v.png" alt=""/></button>
`;

  document.body.appendChild(host);
  UI.root = host;
  UI.panel = shadow.getElementById('panel');
  UI.fab = shadow.getElementById('fab');
  UI.statusText = shadow.getElementById('statusText');
  UI.spin = shadow.getElementById('spin');
  UI.cdfill = shadow.getElementById('cdfill');
  UI.cdline = shadow.getElementById('cdline');
  UI.notice = shadow.getElementById('notice');
  UI.input = shadow.getElementById('url');
  UI.go = shadow.getElementById('go');
  UI.urlwrap = shadow.getElementById('urlwrap');
  UI.result = shadow.getElementById('result');
  UI.rurl = shadow.getElementById('rurl');
  UI.rCopy = shadow.getElementById('rCopy');
  UI.rOpen = shadow.getElementById('rOpen');
  UI.iform = shadow.getElementById('iform');

  UI.fab.addEventListener('click', () => {
    UI.panel.style.display = UI.panel.style.display === 'none' ? 'block' : 'none';
  });
  shadow.getElementById('btnMin').addEventListener('click', () => { UI.panel.style.display = 'none'; });
  UI.iform.addEventListener('submit', (e) => { e.preventDefault(); runBypass(UI.input.value.trim()); });
  UI.rCopy.addEventListener('click', () => {
    const url = UI.rurl.textContent;
    if (!url) return;
    if (typeof GM_setClipboard === 'function') GM_setClipboard(url);
    else navigator.clipboard.writeText(url).catch(() => {});
    UI.rCopy.textContent = '✓ Đã copy';
    setTimeout(() => (UI.rCopy.textContent = '⧉ Copy URL'), 1500);
  });
  UI.rOpen.addEventListener('click', () => {
    const url = UI.rurl.textContent;
    if (url) window.open(url, '_blank', 'noopener');
  });
}

function showResult(url) {
  if (!UI.result || !UI.rurl) return;
  UI.rurl.textContent = url;
  UI.result.classList.add('on');
}

function readTrafficParams() {
  const html = document.documentElement.innerHTML;
  const grab = (name) => {
    const re = new RegExp('(?:var\\s+)?' + name + '\\s*[=:]\\s*["\']([^"\']+)["\']', 'i');
    const m = html.match(re);
    return m ? m[1] : null;
  };
  const out = {
    session: grab('traffic_session'),
    key: grab('traffic_key'),
    code: grab('traffic_id'),
    domain: grab('traffic_domain'),
    uuidName: grab('uuid_name'),
  };
  if (!out.domain) {
    const m = html.match(/["']https?:\/\/([^"'\/]+)["']\s*\+\s*["']\/widget\//);
    if (m) out.domain = m[1];
  }
  return out;
}

async function getRecaptchaToken() {
  const el = document.querySelector('[name="g-recaptcha-response"], textarea#g-recaptcha-response');
  if (el && el.value && el.value.trim()) return el.value.trim();
  const gr = window.grecaptcha;
  if (gr && typeof gr.getResponse === 'function') {
    for (let i = 0; i < 4; i++) {
      try {
        const v = gr.getResponse(i);
        if (v && v.trim()) return v.trim();
      } catch (_) {}
    }
  }
  return '';
}

function getSiteKey() {
  const html = document.documentElement.innerHTML;
  const m = html.match(/data-sitekey=["']([^"']+)["']/i) || html.match(/sitekey["']?\s*[:=]\s*["']([^"']+)["']/i);
  if (m) return m[1];
  try {
    const cfg = window.___grecaptcha_cfg;
    if (cfg && cfg.clients) {
      for (const id in cfg.clients) {
        const c = cfg.clients[id];
        if (c && c.sitekey) return c.sitekey;
      }
    }
  } catch (_) {}
  return null;
}

async function solveRecaptcha2(siteKey, pageUrl) {
  if (!siteKey) return '';
  setStatus('Đang gửi captcha lên 2captcha…', 'info', true);
  const inBody = new URLSearchParams();
  inBody.append('key', TWO_CAPTCHA_KEY);
  inBody.append('method', 'userrecaptcha');
  inBody.append('googlekey', siteKey);
  inBody.append('pageurl', pageUrl);
  inBody.append('json', '1');

  let id;
  try {
    const inRes = await gmXhr({ url: TWO_CAPTCHA_IN, method: 'POST', data: inBody.toString(), timeout: 30000 });
    const inJson = JSON.parse(inRes.responseText);
    if (inJson.status !== 1) {
      setStatus('⚠ 2captcha: ' + (inJson.request || 'lỗi gửi'), 'warn', false);
      return '';
    }
    id = inJson.request;
  } catch (e) {
    setStatus('⚠ 2captcha lỗi gửi: ' + e.message, 'warn', false);
    return '';
  }

  setStatus('Đang chờ 2captcha giải…', 'info', true);
  const resUrl = TWO_CAPTCHA_RES + '?key=' + encodeURIComponent(TWO_CAPTCHA_KEY)
    + '&action=get&id=' + encodeURIComponent(id) + '&json=1';

  for (let i = 0; i < 40; i++) {
    await sleep(5000);
    try {
      const res = await gmXhr({ url: resUrl, method: 'GET', timeout: 20000 });
      const json = JSON.parse(res.responseText);
      if (json.status === 1) {
        setStatus('✓ 2captcha đã giải xong', 'ok', false);
        return json.request;
      }
      if (json.request !== 'CAPCHA_NOT_READY') {
        setStatus('⚠ 2captcha: ' + (json.request || 'lỗi'), 'warn', false);
        return '';
      }
      setStatus(`Đang chờ 2captcha giải… (${(i + 1) * 5}s)`, 'info', true);
    } catch (_) {}
  }
  setStatus('⚠ 2captcha timeout', 'warn', false);
  return '';
}

async function callWidgetClient(domain, traffic) {
  if (!traffic.uuidName) return null;
  const body = new URLSearchParams();
  body.append('traffic_session', traffic.session);
  body.append('key', traffic.key);
  body.append(traffic.uuidName, '1');
  try {
    const res = await httpWithRetry(domain + '/widget/client.js', {
      method: 'POST',
      data: body.toString(),
      timeout: 30000,
    });
    try { return JSON.parse(res.responseText); } catch (_) { return null; }
  } catch (_) { return null; }
}

async function runBypass(rawInput) {
  if (!rawInput) return;
  let url = rawInput.trim();
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

  UI.result.classList.remove('on');
  UI.rurl.textContent = '';
  setStatus('Đang phân tích trang…', 'info', true);
  UI.notice.classList.remove('on');

  try {
    const traffic = readTrafficParams();

    if (!traffic.domain) {
      const direct = document.querySelector('#advertise-html-wrapper a[href^="http"]');
      if (direct) {
        showResult(direct.getAttribute('href'));
        setStatus('✓ Đã lấy link trực tiếp', 'ok', false);
        return;
      }
      setStatus('⚠ Không tìm thấy traffic_domain', 'warn', false);
      return;
    }

    if (!traffic.session || !traffic.key) {
      setStatus('⚠ Thiếu traffic_session/traffic_key', 'warn', false);
      return;
    }

    const domain = 'https://' + traffic.domain;

    setStatus('Đang khởi tạo widget…', 'info', true);
    const widgetInfo = await callWidgetClient(domain, traffic);
    if (widgetInfo && widgetInfo.roles && widgetInfo.roles.session && !traffic.session) {
      traffic.session = widgetInfo.roles.session;
    }

    let token = await getRecaptchaToken();
    if (!token) {
      const siteKey = getSiteKey();
      if (siteKey) token = await solveRecaptcha2(siteKey, location.href);
    }
    if (!token) {
      UI.notice.classList.add('on');
      setStatus('Đang chờ reCaptcha…', 'warn', true);
      for (let i = 0; i < 60; i++) {
        await sleep(1000);
        token = await getRecaptchaToken();
        if (token) break;
      }
      UI.notice.classList.remove('on');
    }

    if (!token) {
      setStatus('⚠ Không giải được captcha', 'warn', false);
      return;
    }

    setStatus('Đang lấy thông tin link…', 'info', true);
    const infoBody = new URLSearchParams();
    infoBody.append('password', '');
    infoBody.append('alias', '');
    infoBody.append('campaign_id', '');
    infoBody.append('display_id', '');
    infoBody.append('prefix', '');
    infoBody.append('g-recaptcha-response', token);

    const infoRes = await httpWithRetry(domain + '/links/get-link-info', {
      method: 'POST',
      data: infoBody.toString(),
      timeout: 30000,
    });

    let info;
    try { info = JSON.parse(infoRes.responseText); }
    catch (_) {
      setStatus('⚠ Phản hồi không hợp lệ', 'warn', false);
      return;
    }

    const finalUrl = info.url || info.link || info.final_url;
    if (finalUrl) {
      showResult(finalUrl);
      setStatus('✓ Hoàn tất', 'ok', false);
      return;
    }

    if (info.error || info.message) {
      setStatus('⚠ ' + (info.error || info.message), 'warn', false);
      return;
    }

    if (info.campaign_id && info.display_id) {
      const clickUrl = domain + '/widget/click.html?campaign_id=' + encodeURIComponent(info.campaign_id)
        + '&display_id=' + encodeURIComponent(info.display_id)
        + '&code=' + encodeURIComponent(traffic.code || '');

      setStatus('Đang giải bước cuối…', 'info', true);
      const clickRes = await httpWithRetry(clickUrl, { method: 'GET', timeout: 30000 });
      let clickData;
      try { clickData = JSON.parse(clickRes.responseText); } catch (_) { clickData = null; }
      const out = clickData && (clickData.url || clickData.link);
      if (out) {
        showResult(out);
        setStatus('✓ Hoàn tất', 'ok', false);
      } else {
        setStatus('⚠ Không lấy được URL cuối', 'warn', false);
      }
      return;
    }

    setStatus('⚠ Không có URL trả về', 'warn', false);
  } catch (err) {
    setStatus('⚠ Lỗi: ' + (err && err.message ? err.message : String(err)), 'err', false);
  }
}

function init() {
  buildUI();
  UI.panel.style.display = 'block';
  UI.input.disabled = false;
  UI.go.disabled = false;
  UI.input.value = location.href;
  const traffic = readTrafficParams();
  if (traffic.domain && traffic.session && traffic.key) {
    setStatus('Sẵn sàng — nhập URL và bấm Bắt đầu', 'info', false);
  } else {
    setStatus('⚠ Không đọc được traffic params — vẫn có thể thử nhập URL thủ công', 'warn', false);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
