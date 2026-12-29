import express from 'express';
import { randomBytes } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { AccessToken, RoomServiceClient, TrackSource as S } from 'livekit-server-sdk';

const { LIVEKIT_URL: URL_, LIVEKIT_API_KEY: KEY, LIVEKIT_API_SECRET: SECRET, PORT = 3000 } = process.env;
if (!URL_ || !KEY || !SECRET) throw new Error('Isi LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET di .env');
initializeApp({ projectId: 'in-chat-9d734' });
const rs = new RoomServiceClient(URL_.replace(/^ws/, 'http'), KEY, SECRET);
const app = express();
app.use(express.json(), express.static('public'));

const sources = ok => ok ? [S.CAMERA, S.MICROPHONE, S.SCREEN_SHARE, S.SCREEN_SHARE_AUDIO] : [S.CAMERA, S.MICROPHONE];
const perm = ok => ({ canPublish: true, canSubscribe: true, canPublishData: true, canPublishSources: sources(ok) });
const fail = (code, msg) => { throw Object.assign(new Error(msg), { code }); };
async function room(name) {
  const [r] = await rs.listRooms([String(name)]);
  if (!r) fail(404, 'Room tidak ditemukan atau sudah berakhir');
  return { name: r.name, meta: JSON.parse(r.metadata) };
}
const api = (path, fn) => app.post('/api/' + path, async (req, res) => {
  try {
    const user = await getAuth().verifyIdToken((req.headers.authorization || '').slice(7))
      .catch(() => fail(401, 'Sesi tidak valid, silakan masuk lagi'));
    res.json(await fn(req.body, user) ?? {});
  } catch (e) {
    console.error(e.message);
    res.status(typeof e.code === 'number' ? e.code : 500).json({ error: e.message });
  }
});

api('create', async (_, u) => {
  const code = randomBytes(6).toString('hex');
  await rs.createRoom({ name: code, emptyTimeout: 600, departureTimeout: 600, maxParticipants: 100,
    metadata: JSON.stringify({ host: u.uid, share: true, banned: [] }) });
  return { code };
});
api('join', async ({ code, name }, u) => {
  const r = await room(code);
  if (r.meta.banned.includes(u.uid)) fail(403, 'Anda telah dikeluarkan dari room ini');
  const host = r.meta.host === u.uid;
  const at = new AccessToken(KEY, SECRET, { identity: u.uid, ttl: '10m',
    name: String(name || u.email || 'Peserta').slice(0, 40) });
  at.addGrant({ roomJoin: true, room: r.name, ...perm(host || r.meta.share) });
  return { url: URL_, token: await at.toJwt() };
});
api('host', async ({ code, action, identity, sid, allow }, u) => {
  const r = await room(code);
  if (r.meta.host !== u.uid) fail(403, 'Hanya host');
  const save = () => rs.updateRoomMetadata(r.name, JSON.stringify(r.meta));
  if (action === 'mute') await rs.mutePublishedTrack(r.name, identity, sid, true);
  else if (action === 'kick' && identity !== u.uid) {
    r.meta.banned.push(identity); await save();
    await rs.removeParticipant(r.name, identity);
  } else if (action === 'share') {
    r.meta.share = !!allow; await save();
    for (const p of await rs.listParticipants(r.name))
      if (p.identity !== u.uid) await rs.updateParticipant(r.name, p.identity, { permission: perm(r.meta.share) });
  }
});
app.listen(PORT, () => console.log('Chat-IN Meet: http://localhost:' + PORT));
