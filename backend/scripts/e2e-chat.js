/**
 * E2E chat verification — run against a LOCAL backend + local MongoDB:
 *   docker run -d --name winkget-mongo-e2e -p 27017:27017 mongo:7
 *   cd backend && MONGO_URI=mongodb://127.0.0.1:27017/winkget_e2e PORT=5000 node server.js
 *   node backend/scripts/e2e-chat.js   (expect: 18 passed, 0 failed)
 * Verifies signup, ride create+accept, realtime chat BOTH directions over
 * sockets, history, participant-only access (IDOR), and input validation.
 *
 * End-to-end chat verification against the LOCAL backend + local MongoDB.
 * Exercises: user & captain signup, ride create, captain accept, realtime
 * chat BOTH directions over sockets, history, IDOR rejection, input validation.
 */
const path = require('path');
const SIO = require(path.join(__dirname, '..', '..', 'frontend', 'WinkgetExpress', 'my-app', 'node_modules', 'socket.io-client'));
const BASE = 'http://127.0.0.1:5000';

let passed = 0, failed = 0;
function check(ok, label, extra) {
  if (ok) { passed++; console.log('PASS', label); }
  else { failed++; console.log('FAIL', label, extra !== undefined ? JSON.stringify(extra).slice(0, 300) : ''); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function waitFor(sock, ev, ms = 8000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout waiting ' + ev)), ms);
    sock.on(ev, () => { clearTimeout(t); resolve(); });
    sock.on('connect_error', (e) => { /* keep waiting; surface at end */ });
  });
}
async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
}

(async () => {
  const uniq = Date.now();

  // 1. User + stranger + captain accounts
  const ru = await api('/api/auth/register', { method: 'POST', body: {
    name: 'E2E User', email: `e2e_user_${uniq}@test.com`, password: 'Test@1234', phone: `9${String(uniq).slice(-9)}`,
  }});
  check(ru.status === 201 && !!ru.data?.token, 'user signup returns token', ru);
  const userToken = ru.data?.token;

  const rs = await api('/api/auth/register', { method: 'POST', body: {
    name: 'E2E Stranger', email: `e2e_str_${uniq}@test.com`, password: 'Test@1234',
  }});
  check(rs.status === 201 && !!rs.data?.token, 'stranger signup returns token', rs);
  const strangerToken = rs.data?.token;

  const rc = await api('/api/v1/captain/auth/signup', { method: 'POST', body: {
    fullName: 'E2E Captain', phone: `8${String(uniq).slice(-9)}`, password: 'Test@1234',
    vehicleType: 'bike', servicesOffered: ['Bike Ride'], city: 'Bengaluru',
    licenseNumber: `DL${uniq}`, vehicleNumber: `KA01${String(uniq).slice(-4)}`,
  }});
  check(rc.status === 201 && !!rc.data?.token, 'captain signup returns token', rc);
  const captainToken = rc.data?.token;
  const captainId = rc.data?.captain?.id;

  if (!userToken || !captainToken) { console.log('ABORT: no tokens'); process.exit(1); }

  // 2. User creates a ride
  const rt = await api('/api/transport/create', { method: 'POST', token: userToken, body: {
    pickup: { lat: 12.9716, lng: 77.5946, address: 'E2E Pickup' },
    destination: { lat: 12.9352, lng: 77.6245, address: 'E2E Drop' },
    vehicleType: 'bike',
  }});
  check(rt.status === 201 && !!rt.data?._id, 'ride created', rt);
  const rideId = rt.data?._id;

  // 3. Connect BOTH sockets like the real apps do
  const userSock = SIO.io(BASE, { auth: { token: userToken }, transports: ['websocket'] });
  const capSock = SIO.io(BASE + '/captain', { auth: { token: captainToken }, transports: ['websocket'] });
  try {
    await Promise.all([waitFor(userSock, 'connect'), waitFor(capSock, 'connect')]);
    passed++; console.log('PASS both sockets connected (user root ns + captain ns)');
  } catch (e) {
    failed++; console.log('FAIL socket connect:', e.message);
  }
  userSock.emit('user:subscribe-ride', { rideId });
  await sleep(600);

  const userGot = [], capGot = [];
  userSock.on('chat:message', (m) => userGot.push(m));
  capSock.on('chat:message', (m) => capGot.push(m));

  // 4. Captain accepts the ride (sets captainRef -> chat authorized)
  const ra = await api(`/api/v1/captain/trips/transport/${rideId}/accept`, { method: 'POST', token: captainToken });
  check(ra.status === 200, 'captain accepted ride', { status: ra.status, body: ra.data });
  await sleep(400);

  // 5. USER sends -> captain must receive realtime (+ user echo)
  const su = await api(`/api/chat/${rideId}`, { method: 'POST', token: userToken, body: { text: 'hello from user' } });
  check(su.status === 200 && !!su.data?.message?._id, 'user send OK + saved id returned', su);
  await sleep(900);
  check(capGot.some((m) => m.text === 'hello from user'), 'CAPTAIN received user message realtime', capGot);
  check(userGot.some((m) => m.text === 'hello from user'), 'user socket echo received', userGot);

  // 6. CAPTAIN sends -> user must receive realtime
  const sc = await api(`/api/v1/captain/trips/chat/${rideId}`, { method: 'POST', token: captainToken, body: { text: 'hi from captain' } });
  check(sc.status === 200, 'captain send OK', sc);
  await sleep(900);
  check(userGot.some((m) => m.text === 'hi from captain'), 'USER received captain message realtime', userGot);
  check(capGot.some((m) => m.text === 'hi from captain'), 'captain socket echo received', capGot);

  // 7. History (both participants)
  const gh = await api(`/api/chat/${rideId}`, { token: userToken });
  check(gh.status === 200 && (gh.data?.messages?.length || 0) >= 2, 'user history has both messages', gh.data?.messages?.length);
  const ghc = await api(`/api/v1/captain/trips/chat/${rideId}`, { token: captainToken });
  check(ghc.status === 200 && (ghc.data?.messages?.length || 0) >= 2, 'captain history has both messages');

  // 8. Security hardening checks
  const gi = await api(`/api/chat/${rideId}`, { token: strangerToken });
  check(gi.status === 403, 'stranger BLOCKED from history (IDOR closed)', gi.status);
  const gic = await api(`/api/v1/captain/trips/chat/${rideId}`, { token: strangerToken });
  check(gic.status === 403 || gic.status === 401, 'stranger blocked on captain route too', gic.status);
  const gb = await api(`/api/chat/not-a-valid-id`, { token: userToken });
  check(gb.status === 400, 'invalid ride id -> 400 (not 500)', gb.status);
  const ge = await api(`/api/chat/${rideId}`, { method: 'POST', token: userToken, body: { text: '   ' } });
  check(ge.status === 400, 'empty text rejected', ge.status);

  console.log(`\nE2E RESULT: ${passed} passed, ${failed} failed`);
  userSock.close(); capSock.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('E2E ERROR:', e.message); process.exit(1); });
