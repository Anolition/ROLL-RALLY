// Roll & Rally online play.
// Lobby + handshakes go through the room API (Sites Worker + D1). Race traffic is peer-to-peer over WebRTC
// data channels in a star: the host connects to each guest and relays guest messages to the others.
// If a direct connection can't be made (strict networks), that player falls back to an HTTP relay at a lower rate.
const ICE = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun.cloudflare.com:3478" }];
const CONNECT_TIMEOUT = 9000;

export class RallyNet {
  constructor(base) {
    this.base = base.replace(/\/$/, "");
    this.handlers = {};
    this.peers = new Map();
    this.players = [];
    this.room = null;
    this.after = 0;
    this.offset = 0; // serverTime ≈ Date.now() + offset
    this.relayInbox = [];
  }
  on(type, fn) { (this.handlers[type] ||= []).push(fn); return this; }
  emit(type, data, from) { for (const fn of this.handlers[type] || []) fn(data, from); }
  get isHost() { return !!this.room && this.room.host === this.pid; }
  get relayMode() { return [...this.peers.values()].some((p) => p.state === "relay"); }
  serverNow() { return Date.now() + this.offset; }

  async api(path, body) {
    const t0 = Date.now();
    const auth = this.token ? { "X-Rally-Token": this.token } : {};
    const res = await fetch(this.base + path, body ? { method: "POST", headers: { "Content-Type": "application/json", ...auth }, body: JSON.stringify(body) } : { headers: auth });
    const data = await res.json().catch(() => ({ error: "The room service sent a bad reply." }));
    if (!res.ok) throw new Error(data.error || `Room service error (${res.status})`);
    if (data.now) { const mid = (t0 + Date.now()) / 2, off = data.now - mid; this.offset = this.synced ? this.offset * 0.7 + off * 0.3 : off; this.synced = true; }
    return data;
  }
  async host(me) { return this.enter(await this.api("/rooms", me)); }
  async join(code, me) { return this.enter(await this.api(`/rooms/${encodeURIComponent(code.toUpperCase())}/join`, me)); }
  enter(r) {
    this.code = r.code; this.pid = r.pid; this.token = r.token; this.room = r.room; this.after = 0;
    this.closed = false;
    this.poll();
    return r;
  }
  async update(fields) { if (this.code) this.room = (await this.api(`/rooms/${this.code}/update`, { pid: this.pid, ...fields })).room; }
  async leave() {
    this.closed = true;
    clearTimeout(this.pollTimer); clearInterval(this.relayTimer);
    for (const p of this.peers.values()) p.pc.close();
    this.peers.clear();
    if (this.code) { const code = this.code, pid = this.pid; this.code = null; try { await this.api(`/rooms/${code}/leave`, { pid }); } catch { /* already gone */ } }
    this.room = null; this.players = [];
    this.emit("lobby", null);
  }

  // ---- lobby poll: room state, players, and signals addressed to me ----
  async poll() {
    if (this.closed || !this.code) return;
    try {
      const data = await this.api(`/rooms/${this.code}?pid=${this.pid}&after=${this.after}`);
      const hostChanged = this.room && data.room.host !== this.room.host;
      this.room = data.room;
      this.players = data.players;
      for (const s of data.signals) { this.after = Math.max(this.after, s.id); await this.onSignal(s.from, s.data); }
      if (hostChanged) for (const [pid, p] of this.peers) { p.pc.close(); this.peers.delete(pid); }
      const ids = new Set(this.players.map((p) => p.pid));
      for (const [pid, p] of this.peers) if (!ids.has(pid)) { p.pc.close(); this.peers.delete(pid); }
      if (this.isHost) for (const p of this.players) if (p.pid !== this.pid && !this.peers.has(p.pid)) this.connect(p.pid, true);
      this.emit("lobby", { room: this.room, players: this.players });
      this.error = null;
    } catch (e) {
      this.error = e.message;
      this.emit("error", e.message);
      if (/not in this room|No room/.test(e.message)) { this.closed = true; this.emit("kicked", e.message); return; }
    }
    const busy = [...this.peers.values()].some((p) => p.state === "connecting") || this.relayMode;
    this.pollTimer = setTimeout(() => this.poll(), busy ? 400 : 1000);
  }

  // ---- WebRTC ----
  connect(pid, initiator) {
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const peer = { pid, pc, state: "connecting", since: Date.now(), channels: {} };
    this.peers.set(pid, peer);
    const bind = (ch) => {
      peer.channels[ch.label] = ch;
      ch.onopen = () => { if (peer.channels.fast?.readyState === "open" && peer.channels.sure?.readyState === "open") { peer.state = "p2p"; this.emit("peers"); } };
      ch.onclose = () => { if (peer.state === "p2p") { peer.state = "relay"; this.startRelay(); this.emit("peers"); } };
      ch.onmessage = (e) => this.receive(e.data, pid);
    };
    if (initiator) { bind(pc.createDataChannel("fast", { ordered: false, maxRetransmits: 0 })); bind(pc.createDataChannel("sure", { ordered: true })); }
    else pc.ondatachannel = (e) => bind(e.channel);
    pc.onconnectionstatechange = () => { if (pc.connectionState === "failed") { peer.state = "relay"; this.startRelay(); this.emit("peers"); } };
    setTimeout(() => { if (peer.state === "connecting" && this.peers.get(pid) === peer) { peer.state = "relay"; this.startRelay(); this.emit("peers"); } }, CONNECT_TIMEOUT);
    if (initiator) this.offer(peer);
    return peer;
  }
  async gathered(pc) {
    if (pc.iceGatheringState === "complete") return;
    await new Promise((resolve) => { const done = () => pc.iceGatheringState === "complete" && resolve(); pc.addEventListener("icegatheringstatechange", done); setTimeout(resolve, 2500); });
  }
  async offer(peer) {
    await peer.pc.setLocalDescription(await peer.pc.createOffer());
    await this.gathered(peer.pc);
    await this.signal(peer.pid, { kind: "offer", sdp: peer.pc.localDescription.sdp });
  }
  async onSignal(from, data) {
    if (!data) return;
    if (data.kind === "relay") return this.receive(data.msg, from);
    if (data.kind === "offer") {
      this.peers.get(from)?.pc.close();
      const peer = this.connect(from, false);
      await peer.pc.setRemoteDescription({ type: "offer", sdp: data.sdp });
      await peer.pc.setLocalDescription(await peer.pc.createAnswer());
      await this.gathered(peer.pc);
      await this.signal(from, { kind: "answer", sdp: peer.pc.localDescription.sdp });
    } else if (data.kind === "answer") {
      const peer = this.peers.get(from);
      if (peer && peer.pc.signalingState === "have-local-offer") await peer.pc.setRemoteDescription({ type: "answer", sdp: data.sdp });
    }
  }
  signal(to, data) { return this.api(`/rooms/${this.code}/signal`, { pid: this.pid, to, data }).catch(() => {}); }

  // ---- messaging: {t: type, f: origin pid, d: data} ----
  send(type, data, reliable = false) {
    if (!this.code) return;
    const msg = JSON.stringify({ t: type, f: this.pid, d: data });
    this.deliver(msg, reliable, null, data?.id);
  }
  deliver(msg, reliable, except, key = "x") {
    const targets = this.isHost ? [...this.peers.values()].filter((p) => p.pid !== except) : [this.peers.get(this.room?.host)].filter(Boolean);
    for (const p of targets) {
      const ch = p.channels[reliable ? "sure" : "fast"];
      if (p.state === "p2p" && ch?.readyState === "open") { try { ch.send(msg); } catch { /* channel closing */ } }
      else if (p.state === "relay" && reliable) this.signal(p.pid, { kind: "relay", msg });
    }
    if (!reliable && this.relayMode) (this.relayBox ||= new Map()).set(key, msg); // latest state per rider goes through the HTTP relay
  }
  receive(raw, via) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || msg.f === this.pid) return;
    if (this.isHost) this.deliver(raw, msg.t !== "s", via, msg.d?.id); // host relays guest traffic to everyone else
    this.emit(msg.t, msg.d, msg.f);
  }
  // HTTP relay: post my latest state ~5x/s and read everyone else's.
  startRelay() {
    if (this.relayTimer) return;
    this.relayTimer = setInterval(async () => {
      if (!this.code) return;
      try {
        if (this.relayBox?.size) { const batch = [...this.relayBox.values()]; this.relayBox.clear(); await this.api(`/rooms/${this.code}/state`, { pid: this.pid, data: batch }); }
        const { states } = await this.api(`/rooms/${this.code}/states?pid=${this.pid}`);
        for (const s of states) for (const m of Array.isArray(s.data) ? s.data : [s.data]) if (typeof m === "string") this.receive(m, s.pid);
      } catch { /* try again next tick */ }
    }, 200);
  }
}

export const shareLink = (code) => `${location.origin}${location.pathname}?room=${code}`;
