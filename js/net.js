/* Rooms over WebRTC. PeerJS's public server introduces the browsers; the game data then goes between them. */
const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/+esm';
const PREFIX = 'splodgeball-';
const PING = 2000,
  SILENT = 15000;

async function openPeer(id) {
  const { Peer } = await import(LIB);
  return new Promise((ok, fail) => {
    const peer = id ? new Peer(id) : new Peer();
    peer.once('open', () => ok(peer));
    peer.once('error', (e) => {
      peer.destroy();
      fail(e);
    });
  });
}

/* closing a tab does not always close the channel, so both ends also listen for silence */
function wire(conn, { onMsg, onLeave }) {
  let heard = performance.now(),
    gone = false;
  /* positions go on a second channel that skips lost messages, so one never holds up the next */
  const fast = conn.peerConnection.createDataChannel('fast', {
    negotiated: true,
    id: 100,
    ordered: false,
    maxRetransmits: 0,
  });
  const link = {
    send: (m) => conn.open && conn.send(m),
    sendFast: (m) => (fast.readyState === 'open' ? fast.send(JSON.stringify(m)) : link.send(m)),
    close: () => conn.close(),
  };
  const leave = () => {
    if (gone) return;
    gone = true;
    clearInterval(timer);
    conn.close();
    onLeave(link);
  };
  const timer = setInterval(() => {
    if (performance.now() - heard > SILENT) leave();
    else link.send({ t: 'ping' });
  }, PING);
  const take = (m) => {
    heard = performance.now();
    if (!gone && m && typeof m === 'object' && m.t !== 'ping') onMsg(link, m);
  };
  conn.on('data', take);
  fast.onmessage = (e) => {
    let m;
    try {
      m = JSON.parse(e.data);
    } catch (x) {
      return;
    }
    take(m);
  };
  conn.on('close', leave);
  conn.on('error', leave);
  return link;
}

export async function createRoom(on) {
  const code = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => (b % 36).toString(36)).join('');
  const peer = await openPeer(PREFIX + code);
  peer.on('connection', (conn) => conn.once('open', () => wire(conn, on)));
  /* losing the introduction server only stops new people joining */
  peer.on('disconnected', () => setTimeout(() => !peer.destroyed && peer.reconnect(), 3000));
  peer.on('error', (e) => console.warn('Room:', e.type));
  return { code, close: () => peer.destroy() };
}

export async function joinRoom(code, on) {
  const peer = await openPeer();
  return new Promise((ok, fail) => {
    const no = (e) => {
      clearTimeout(timer);
      peer.destroy();
      fail(e);
    };
    const timer = setTimeout(() => no(new Error('timeout')), 15000);
    peer.once('error', no);
    const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
    conn.once('open', () => {
      clearTimeout(timer);
      peer.off('error', no);
      peer.on('error', (e) => console.warn('Room:', e.type));
      const link = wire(conn, on);
      ok({ send: link.send, sendFast: link.sendFast, close: () => peer.destroy() });
    });
  });
}
