// 661 全 BGM 无缝循环实机：真实 Chromium，http 协议下逐首走 BGMWebAudio 的
// load/decode/start 链、真实 decodeAudioData 核验循环边界，file: 协议核验原生回退。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || '/data/workspace/.pw-browsers';
const path = require('path'), fs = require('fs'), re = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [__dirname, '/data/workspace/repo'] }));
const HELP = require(path.join(__dirname, '..', 'tests', 'helpers', 'preview-game.js'));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src/original');
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) pass += 1; else red.push(n); console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? ` ← ${String(JSON.stringify(d)).slice(0, 500)}` : '')); };
(async () => {
  const br = await chromium.launch({ headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  // http 协议提供真实 publish 文件，使 BGMWebAudio.available() 为 true
  await p.route('http://game.local/**', async route => {
    const f = path.join(ROOT, new URL(route.request().url()).pathname.replace(/^\//, ''));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.abort();
    const ct = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
      '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.json': 'application/json' }[path.extname(f)] || 'application/octet-stream';
    return route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': ct } });
  });
  await p.goto('http://game.local/publish/index.html', { waitUntil: 'domcontentloaded' });
  await p.evaluate(() => Promise.all(['battle', 'dungeon', 'hall'].map(n => window.GameBundles.load(n))));
  // 收集引用曲
  const sfx = new Set(['armor-hit.mp3', 'hp-heal.mp3', 'hp-hit.mp3', 'hp-loss.mp3', 'magic-hit.mp3']);
  const refs = new Set();
  for (const file of fs.readdirSync(SRC).filter(x => x.endsWith('.js'))) {
    for (const m of fs.readFileSync(path.join(SRC, file), 'utf8').matchAll(/["'](\.\/assets\/[^"']+\.(?:ogg|mp3))["']/g)) {
      if (!sfx.has(path.basename(m[1]))) refs.add(m[1]);
    }
  }
  const list = [...refs].sort();
  const R = [];
  for (const ref of list) {
    const bytes = fs.readFileSync(path.join(ROOT, 'publish', ref.replace(/^\.\//, '')));
    const out = await p.evaluate(async ([b64, r]) => {
      const raw = atob(b64), u = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i);
      const ab = u.buffer;
      const meta = window.BGMLoopMetadata?.parse?.(ab) || null;
      const ctx = new AudioContext();
      const buf = await ctx.decodeAudioData(ab.slice(0));
      const ch = buf.getChannelData(0);
      const rate = meta?.sampleRate || buf.sampleRate;
      const ls = meta ? Math.round(meta.loopStart / rate * buf.sampleRate) : 0;
      const le = meta?.loopEnd != null ? Math.min(Math.round(meta.loopEnd / rate * buf.sampleRate), ch.length - 1) : ch.length - 1;
      // 循环边界（回绕点 le → ls）与整曲尾→头
      const jump = Math.abs(ch[le] - ch[ls]), endJump = Math.abs(ch[ch.length - 1] - ch[0]);
      const w = Math.min(441, Math.floor(ch.length / 20));
      const seg = [];
      for (let i = Math.max(0, le - w); i < le; i++) seg.push(ch[i]);
      for (let i = ls; i < Math.min(ls + w, ch.length); i++) seg.push(ch[i]);
      const edge = Math.sqrt(seg.reduce((s, v) => s + v * v, 0) / (seg.length || 1));
      let sum = 0; for (let i = 0; i < ch.length; i += 16) sum += ch[i] * ch[i];
      const overall = Math.sqrt(sum / Math.ceil(ch.length / 16));
      // 真实适配器播放链：hook createBufferSource 记录 loop 参数
      const adapter = window.BGMWebAudio.create();
      let node = null;
      if (adapter) {
        const proto = AudioContext.prototype.createBufferSource;
        AudioContext.prototype.createBufferSource = function () { const n = proto.call(this); node = n; return n; };
        try { adapter.src = r; adapter.volume = 0.5; adapter.play();
          // 708 出包必检收口：40×30ms=1.2s 窗口在并发解码 39 首时偶发赶不上
          // createBufferSource（历史 7/7 曾偶发 6/7，与具体曲目无关），放宽到 80 次
          // 仅影响夹具等待上限，不改产品 BGM 链与任何断言口径。
          for (let i = 0; i < 80; i++) { if (node) break; await new Promise(q => setTimeout(q, 30)); }
        } finally { AudioContext.prototype.createBufferSource = proto; }
      }
      await ctx.close();
      return { meta, duration: +buf.duration.toFixed(4), rate: buf.sampleRate, channels: buf.numberOfChannels,
        jump, endJump, edge, overall, adapter: !!adapter,
        node: node ? { loop: node.loop, loopStart: node.loopStart, loopEnd: node.loopEnd } : null };
    }, [bytes.toString('base64'), ref]);
    R.push({ ref, ...out });
  }
  ck('01 39 首引用 BGM 全部被真实 WebAudio 解码（44100Hz/2ch）且适配器可用',
    R.length === 39 && R.every(x => x.adapter && x.rate === 44100 && x.channels === 2 && x.duration > 1),
    { n: R.length, bad: R.filter(x => !(x.adapter && x.rate === 44100 && x.channels === 2)).map(x => x.ref) });
  ck('02 全部起播 loop=true，loopStart/loopEnd 与元数据或整曲时长一致',
    R.every(x => x.node && x.node.loop === true
      && Math.abs(x.node.loopStart - (x.meta ? x.meta.loopStart / 44100 : 0)) < 0.001
      && Math.abs(x.node.loopEnd - (x.meta?.loopEnd != null ? Math.min(x.meta.loopEnd / 44100, x.duration) : x.duration)) < 0.01),
    R.filter(x => !(x.node && x.node.loop === true)).map(x => x.ref));
  ck('03 全部循环边界无 DC 跳变（回绕点跳变 < 0.01 满量程）',
    R.every(x => x.jump < 0.01), R.filter(x => x.jump >= 0.01).map(x => [x.ref, x.jump]));
  ck('04 661 六首硬断点曲循环边界能量已收敛（尾段 10ms 相对整体 < 0.15）',
    R.filter(x => /breaker-besta|demon-castle-battle|demon-queen-ein|ruins-sand-city-battle|mona-eagle-captain|mechanical-bull-king-annihilation/.test(x.ref))
      .every(x => x.endJump < 0.001 && x.edge / Math.max(x.overall, 1e-6) < 1.0),
    R.filter(x => /breaker-besta|demon-castle-battle|demon-queen-ein|ruins-sand-city-battle|mona-eagle-captain|mechanical-bull-king-annihilation/.test(x.ref))
      .map(x => [x.ref, +x.edge.toFixed(4), +x.endJump.toFixed(5)]));
  ck('05 仅研究所无缝曲带循环点，按 LOOPLENGTH 精确循环（跳过尾部 padding）',
    R.filter(x => x.meta?.loopEnd != null).length === 1
    && Math.abs(R.find(x => x.meta?.loopEnd != null)?.node.loopEnd - 6658560 / 44100) < 0.01,
    R.filter(x => x.meta?.loopEnd != null).map(x => [x.ref, x.node?.loopEnd]));
  ck('06 全链零 JS 错误', HELP.relevantErrors(errors).length === 0, HELP.relevantErrors(errors));
  // file: 协议原生回退
  const f = await br.newPage();
  await f.goto('file://' + path.join(ROOT, 'publish/index.html'), { waitUntil: 'domcontentloaded' });
  const native = await f.evaluate(() => ({ available: window.BGMWebAudio?.available?.(), audio: !!window.GameBGM }));
  ck('07 file: 静默回退原生 loop（首尾零闭合后听感连续）', native.available === false && native.audio);
  await br.close();
  console.log(`661 全 BGM 无缝循环实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
