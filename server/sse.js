// SSE 实时通道：按频道广播（课堂节奏、看板刷新、生成队列、审核通知）
const clients = new Set();
let seq = 0;

export function sseHandler(req, res, channelsOverride) {
  // 频道可由路由层按登录身份过滤后传入（Express 5 的 req.query 是只读 getter，不能原地改写）
  const rawChannels = channelsOverride !== undefined ? channelsOverride : req.query.channels;
  const channels = String(rawChannels || '').split(',').map((s) => s.trim()).filter(Boolean);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 1500\n\n');
  const client = { id: ++seq, res, channels: new Set(channels) };
  clients.add(client);
  res.write(`event: hello\ndata: ${JSON.stringify({ channels, t: Date.now() })}\n\n`);
  const hb = setInterval(() => {
    try { res.write(`: ping ${Date.now()}\n\n`); } catch { /* ignore */ }
  }, 15000);
  req.on('close', () => { clearInterval(hb); clients.delete(client); });
}

export function broadcast(channels, event, data) {
  const list = typeof channels === 'string' ? [channels] : channels;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients) {
    let hit = false;
    for (const ch of list) if (c.channels.has(ch)) { hit = true; break; }
    if (hit) {
      try { c.res.write(payload); } catch { /* ignore */ }
    }
  }
}

export function clientCount() { return clients.size; }
