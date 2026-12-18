// ICT사업본부 실적관리 서버 — 외부 패키지 없이 Node.js(18+)만으로 동작
// 데이터: DATA_DIR(기본 ./data)에 이력(스냅샷)별 JSON 파일로 저장
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const PASSWORD = process.env.APP_PASSWORD || '';          // 비워 두면 로그인 없이 접속 (사내망 전용일 때만!)
const MAX_SNAP = 50;
fs.mkdirSync(DATA_DIR, { recursive: true });

const safeEq = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
function auth(req) {            // HTTP Basic: 이름 = 아무 이름(저장 이력에 표시), 비밀번호 = APP_PASSWORD
  if (!PASSWORD) return { ok: true, who: '' };
  const h = req.headers.authorization || '';
  if (!h.startsWith('Basic ')) return { ok: false };
  const [user, ...rest] = Buffer.from(h.slice(6), 'base64').toString('utf8').split(':');
  return safeEq(rest.join(':'), PASSWORD) ? { ok: true, who: user.slice(0, 30) } : { ok: false };
}
const fileOf = id => path.join(DATA_DIR, id + '.json');
const validId = id => /^s[a-z0-9]{6,30}$/.test(id);
function listAll() {
  return fs.readdirSync(DATA_DIR).filter(f => /^s[a-z0-9]+\.json$/.test(f)).map(f => {
    try { const { data, ...m } = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')); return m; } catch (e) { return null; }
  }).filter(Boolean).sort((a, b) => b.ts - a.ts);
}
const send = (res, code, obj) => { const b = JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(b); };
const readBody = req => new Promise((ok, no) => { let n = 0; const c = []; req.on('data', d => { n += d.length; if (n > 20e6) { no(new Error('too large')); req.destroy(); } else c.push(d); }); req.on('end', () => ok(Buffer.concat(c).toString('utf8'))); req.on('error', no); });
const INDEX = path.join(__dirname, 'public', 'index.html');
let writing = Promise.resolve();      // 저장 요청을 한 줄로 처리해 동시 저장 충돌 방지

http.createServer(async (req, res) => {
  try {
    const a = auth(req);
    if (!a.ok) { res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="ICT", charset="UTF-8"' }); return res.end('로그인이 필요합니다'); }
    const url = new URL(req.url, 'http://x'); const p = url.pathname;
    if (req.method === 'GET' && (p === '/' || p === '/index.html')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); return fs.createReadStream(INDEX).pipe(res); }
    if (p === '/api/ping') return send(res, 200, { ict: true, who: a.who });
    if (p === '/api/snapshots' && req.method === 'GET') return send(res, 200, { list: listAll().slice(0, MAX_SNAP) });
    if (p === '/api/snapshots' && req.method === 'POST') {
      const body = JSON.parse(await readBody(req));
      if (typeof body.data !== 'string' || !['gz', 'raw'].includes(body.enc)) return send(res, 400, { error: '잘못된 요청' });
      return writing = writing.then(() => {
        const all = listAll(), latest = all[0];
        if (!body.force && latest && body.base !== latest.id) return send(res, 409, { error: 'conflict', latest });
        const id = 's' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
        const m = Object.assign({}, body.meta || {}, { id, ts: Date.now(), enc: body.enc, who: a.who });
        fs.writeFileSync(fileOf(id), JSON.stringify(Object.assign({}, m, { data: body.data })));
        listAll().slice(MAX_SNAP).forEach(o => { try { fs.unlinkSync(fileOf(o.id)); } catch (e) {} });
        send(res, 200, { id });
      });
    }
    const m = p.match(/^\/api\/snapshots\/([^/]+)$/);
    if (m && validId(m[1])) {
      if (req.method === 'GET') { try { return send(res, 200, JSON.parse(fs.readFileSync(fileOf(m[1]), 'utf8'))); } catch (e) { return send(res, 404, { error: '저장본을 찾을 수 없습니다' }); } }
      if (req.method === 'DELETE') { try { fs.unlinkSync(fileOf(m[1])); } catch (e) {} return send(res, 200, { ok: true }); }
    }
    res.writeHead(404); res.end('not found');
  } catch (e) { console.error(e); send(res, 500, { error: '서버 오류' }); }
}).listen(PORT, () => console.log(`ICT 실적관리 서버: http://localhost:${PORT}  (데이터: ${DATA_DIR}, 로그인: ${PASSWORD ? '사용' : '없음'})`));
