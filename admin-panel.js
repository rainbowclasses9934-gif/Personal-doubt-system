/* Admin Panel — isolated Firebase Auth app; existing anonymous chat identity is preserved. */
(function () {
  'use strict';
  const ADMIN_UID = 'rpx1zXZQQGXQ3Dv5MLTBZC2dUTp2';
  const ADMIN_EMAIL = 'chandramani20102007@gmail.com';
  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyAcB0chLg6bmwht-tbCReCONVbh-5aMlN4',
    authDomain: 'my-personal-chat-project.firebaseapp.com',
    databaseURL: 'https://my-personal-chat-project-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'my-personal-chat-project',
    storageBucket: 'my-personal-chat-project.firebasestorage.app',
    messagingSenderId: '1045207978636',
    appId: '1:1045207978636:web:ff2a574a0640d596cea1a9',
    measurementId: 'G-R7W79040WN'
  };
  const $ = id => document.getElementById(id);
  const overlay = $('admin-panel-overlay');
  let adminApp = null, adminAuth = null, adminDb = null, currentAdmin = null;
  let roomCache = {}, codeCache = {};
  const MAX_CAPACITY = 20;

  function setStatus(id, message, success) {
    const el = $(id); if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('success', !!success);
  }
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function getAdminServices() {
    if (!adminApp) adminApp = firebase.apps.find(app => app.name === 'admin-panel-auth') || firebase.initializeApp(FIREBASE_CONFIG, 'admin-panel-auth');
    if (!adminAuth) adminAuth = adminApp.auth();
    if (!adminDb) adminDb = adminApp.database();
  }
  function openLogin() {
    overlay.classList.add('is-open'); overlay.setAttribute('aria-hidden', 'false');
    $('admin-login-view').hidden = false; $('admin-dashboard-view').hidden = true;
    $('admin-email').value = ADMIN_EMAIL; $('admin-password').value = '';
    setStatus('admin-login-status', ''); setStatus('admin-dashboard-status', '');
    setTimeout(() => $('admin-password').focus(), 80);
  }
  function closePanel() {
    overlay.classList.remove('is-open'); overlay.setAttribute('aria-hidden', 'true');
    $('admin-password').value = '';
  }
  window.openAdminLoginPage = openLogin;

  function randomSecretCode() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const bytes = new Uint8Array(10); crypto.getRandomValues(bytes);
    return Array.from(bytes, b => alphabet[b % alphabet.length]).join('');
  }
  function randomRoomId() {
    const bytes = new Uint8Array(5); crypto.getRandomValues(bytes);
    return 'room_' + Date.now().toString(36) + Array.from(bytes, b => b.toString(36).padStart(2,'0')).join('');
  }
  async function sha256Hex(value) {
    const data = new TextEncoder().encode(String(value).trim().toLowerCase());
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
  }
  async function login(event) {
    event.preventDefault();
    const email = $('admin-email').value.trim().toLowerCase();
    const password = $('admin-password').value;
    if (email !== ADMIN_EMAIL) { setStatus('admin-login-status', 'यह Admin Email अधिकृत नहीं है।'); return; }
    const button = $('admin-login-submit'); button.disabled = true; button.textContent = 'Signing in…';
    setStatus('admin-login-status', '');
    try {
      getAdminServices();
      const credential = await adminAuth.signInWithEmailAndPassword(email, password);
      if (!credential.user || credential.user.uid !== ADMIN_UID || (credential.user.email || '').toLowerCase() !== ADMIN_EMAIL) {
        await adminAuth.signOut(); throw new Error('इस खाते का Firebase UID Admin UID से मेल नहीं खाता।');
      }
      currentAdmin = credential.user;
      $('admin-login-view').hidden = true; $('admin-dashboard-view').hidden = false;
      $('admin-signed-in-as').textContent = 'Signed in: ' + ADMIN_EMAIL;
      $('admin-password').value = '';
      await refreshDashboard();
    } catch (error) {
      setStatus('admin-login-status', friendlyError(error));
    } finally { button.disabled = false; button.textContent = 'Secure Login'; }
  }
  function friendlyError(error) {
    const code = error && error.code;
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'Email या Password गलत है।';
    if (code === 'auth/too-many-requests') return 'कई बार गलत प्रयास हुए हैं। कुछ देर बाद फिर कोशिश करें।';
    if (code === 'auth/operation-not-allowed') return 'Firebase Console में Email/Password Sign-in provider चालू करें।';
    if (code === 'PERMISSION_DENIED' || (error && /permission_denied/i.test(error.message || ''))) return 'Firebase Rules ने अनुमति नहीं दी। अपडेटेड FIREBASE_RULES.json को Publish करें।';
    return (error && error.message) || 'Login/operation पूरा नहीं हो पाया।';
  }
  async function refreshDashboard() {
    if (!currentAdmin) return;
    setStatus('admin-dashboard-status', '');
    $('admin-rooms-list').innerHTML = '<div class="admin-loading">Loading rooms…</div>';
    try {
      const results = await Promise.all([adminDb.ref('rooms').once('value'), adminDb.ref('codeLookup').once('value')]);
      roomCache = results[0].val() || {}; codeCache = results[1].val() || {};
      const rooms = Object.entries(roomCache);
      let members = 0, slots = 0;
      rooms.forEach(([, room]) => {
        slots += Math.max(0, Number(room.capacity) || 0);
        members += Object.values(room.slots || {}).filter(slot => slot && slot.uid).length;
      });
      $('admin-total-rooms').textContent = String(rooms.length);
      $('admin-total-members').textContent = String(members);
      $('admin-total-slots').textContent = String(slots);
      renderRooms();
    } catch (error) {
      $('admin-rooms-list').innerHTML = '<div class="admin-empty">Rooms load नहीं हो सके।</div>';
      setStatus('admin-dashboard-status', friendlyError(error));
    }
  }
  function findHashesForRoom(roomId, room) {
    const hashes = Object.entries(codeCache).filter(([, item]) => item && item.roomId === roomId).map(([hash]) => hash);
    if (room && room.secretCodeHash && !hashes.includes(room.secretCodeHash)) hashes.push(room.secretCodeHash);
    return hashes;
  }
  function renderRooms() {
    const list = $('admin-rooms-list'); const entries = Object.entries(roomCache).sort((a,b) => a[0].localeCompare(b[0]));
    if (!entries.length) { list.innerHTML = '<div class="admin-empty">अभी कोई Room नहीं है।</div>'; return; }
    list.innerHTML = entries.map(([id, room]) => {
      const cap = Math.max(1, Math.min(MAX_CAPACITY, Number(room.capacity) || 1));
      const occupied = Object.entries(room.slots || {}).filter(([,slot]) => slot && slot.uid);
      const hashes = findHashesForRoom(id, room);
      const active = hashes.some(hash => codeCache[hash] && codeCache[hash].active === true);
      const membersHtml = occupied.length ? occupied.map(([slot, data]) => '<div>Slot ' + escapeHtml(slot) + ' · UID: ' + escapeHtml(data.uid) + '</div>').join('') : '<div>No members joined yet.</div>';
      const options = Array.from({length:MAX_CAPACITY},(_,i)=>i+1).map(n=>'<option value="'+n+'"'+(n===cap?' selected':'')+'>'+n+' members</option>').join('');
      return '<article class="admin-room-card" data-room-id="'+escapeHtml(id)+'"><div class="admin-room-top"><strong>'+escapeHtml(room.roomName || id)+'</strong><span>'+occupied.length+' / '+cap+' members</span></div><div class="admin-room-meta">Room ID: '+escapeHtml(id)+'</div><div class="admin-room-meta">Secret code: '+(hashes.length?'configured':'not found')+' · '+(active?'Enabled':'Disabled')+'</div><div class="admin-room-status '+(active?'':'inactive')+'">'+(active?'Secret code is active':'Secret code is disabled')+'</div><div class="admin-room-members">'+membersHtml+'</div><div class="admin-room-actions"><select class="capacity-select" data-action="capacity" aria-label="Room capacity">'+options+'</select><button data-action="save-capacity">Save Capacity</button><button data-action="toggle-code">'+(active?'Disable Code':'Enable Code')+'</button><button data-action="clear-room">Clear Room</button><button class="danger" data-action="delete-room">Delete Room</button></div></article>';
    }).join('');
  }
  async function createRoom(event) {
    event.preventDefault();
    const roomName = $('admin-new-room-name').value.trim();
    const secretCode = $('admin-new-secret-code').value.trim();
    const capacity = Number($('admin-new-capacity').value);
    if (!roomName || roomName.length > 60) { setStatus('admin-dashboard-status', 'कृपया 1 से 60 अक्षरों के बीच Room Name दर्ज करें।'); return; }
    if (!secretCode || secretCode.length > 80) { setStatus('admin-dashboard-status', 'कृपया 1 से 80 अक्षरों के बीच Secret Code दर्ज करें।'); return; }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > MAX_CAPACITY) { setStatus('admin-dashboard-status', 'Capacity 1 से 20 के बीच चुनें।'); return; }
    const button = $('admin-create-room-form').querySelector('button'); button.disabled = true; button.textContent = 'Creating…';
    try {
      let roomId, hash;
      hash = await sha256Hex(secretCode);
      if (codeCache[hash]) throw new Error('यह Secret Code पहले से किसी Room में उपयोग हो रहा है। कृपया दूसरा Code चुनें।');
      do { roomId = randomRoomId(); } while (roomCache[roomId]);
      const allowedSlots = {}; for (let i=1;i<=capacity;i++) allowedSlots[String(i)] = true;
      const room = {roomName, capacity, allowedSlots, slots:{}, secretCodeHash:hash, createdAt:firebase.database.ServerValue.TIMESTAMP};
      const updates = {}; updates['rooms/'+roomId] = room; updates['codeLookup/'+hash] = {roomId, active:true, createdAt:firebase.database.ServerValue.TIMESTAMP};
      await adminDb.ref().update(updates);
      $('admin-created-code').hidden = false;
      $('admin-created-code').innerHTML = '<b>Room created:</b> '+escapeHtml(roomName)+'<br><b>Room ID:</b> '+escapeHtml(roomId)+'<br><b>Secret Code:</b><br><strong>'+escapeHtml(secretCode)+'</strong><br><small>इस Code को सुरक्षित रखें।</small>';
      $('admin-new-room-name').value = ''; $('admin-new-secret-code').value = '';
      await refreshDashboard(); setStatus('admin-dashboard-status', 'नया Room सफलतापूर्वक बनाया गया।', true);
    } catch (error) { setStatus('admin-dashboard-status', friendlyError(error)); }
    finally { button.disabled = false; button.textContent = '＋ Create Room'; }
  }
  async function handleRoomAction(event) {
    const button = event.target.closest('[data-action]'); if (!button) return;
    const card = button.closest('[data-room-id]'); if (!card) return;
    const roomId = card.getAttribute('data-room-id'); const room = roomCache[roomId]; if (!room) return;
    const action = button.getAttribute('data-action');
    try {
            if (action === 'save-capacity') {
              const capacity = Number(card.querySelector('[data-action="capacity"]').value);
              const occupied = Object.keys(room.slots || {}).filter(slot => room.slots[slot] && room.slots[slot].uid);
              if (occupied.some(slot => Number(slot) > capacity)) throw new Error('इस capacity से ऊपर occupied slot मौजूद है। पहले उन members को हटाएँ।');
              const allowedSlots = {}; for (let i=1;i<=capacity;i++) allowedSlots[String(i)] = true;
              const updates = {}; updates['rooms/'+roomId+'/capacity'] = capacity; updates['rooms/'+roomId+'/allowedSlots'] = allowedSlots;
              Object.keys(room.slots || {}).forEach(slot => { if (Number(slot)>capacity && !(room.slots[slot] && room.slots[slot].uid)) updates['rooms/'+roomId+'/slots/'+slot] = null; });
              await adminDb.ref().update(updates); setStatus('admin-dashboard-status', 'Room capacity अपडेट हो गई।', true);
      } else if (action === 'toggle-code') {
        const hashes = findHashesForRoom(roomId, room); if (!hashes.length) throw new Error('इस Room का Secret Code record नहीं मिला।');
        const currentlyActive = hashes.some(hash => codeCache[hash] && codeCache[hash].active === true);
        const updates = {}; hashes.forEach(hash => { updates['codeLookup/'+hash+'/active'] = !currentlyActive; });
        await adminDb.ref().update(updates); setStatus('admin-dashboard-status', currentlyActive?'Secret Code बंद कर दिया गया।':'Secret Code चालू कर दिया गया।', true);
      } else if (action === 'clear-room') {
        if (!confirm('इस Room के सभी messages और सभी member slots हटाएँ? Room और Secret Code सुरक्षित रहेंगे।')) return;
        const updates = {}; updates['chat_pairs/'+roomId+'/messages'] = null; updates['chat_pairs/'+roomId+'/typing_status'] = null; updates['rooms/'+roomId+'/slots'] = null;
        await adminDb.ref().update(updates); setStatus('admin-dashboard-status', 'Room messages और member slots साफ कर दिए गए।', true);
      } else if (action === 'delete-room') {
        if (!confirm('यह Room, उसका Secret Code और उसका पूरा chat data स्थायी रूप से delete होगा। जारी रखें?')) return;
        const updates = {}; updates['rooms/'+roomId] = null; updates['chat_pairs/'+roomId] = null;
        findHashesForRoom(roomId, room).forEach(hash => { updates['codeLookup/'+hash] = null; });
        await adminDb.ref().update(updates); setStatus('admin-dashboard-status', 'Room और Secret Code delete कर दिए गए।', true);
      } else return;
      await refreshDashboard();
    } catch (error) { setStatus('admin-dashboard-status', friendlyError(error)); }
  }
  async function logout() {
    try { if (adminAuth) await adminAuth.signOut(); } catch (_) {}
    currentAdmin = null; $('admin-dashboard-view').hidden = true; $('admin-login-view').hidden = false;
    $('admin-password').value = ''; setStatus('admin-login-status', 'आप Admin Panel से logout हो गए हैं।', true);
  }
  document.addEventListener('DOMContentLoaded', function () {
    $('admin-back-btn').addEventListener('click', closePanel);
    $('admin-login-form').addEventListener('submit', login);
    $('admin-create-room-form').addEventListener('submit', createRoom);
    $('admin-rooms-list').addEventListener('click', handleRoomAction);
    $('admin-refresh-btn').addEventListener('click', refreshDashboard);
    $('admin-logout-btn').addEventListener('click', logout);
    overlay.addEventListener('click', event => { if (event.target === overlay) closePanel(); });
  });
})();
