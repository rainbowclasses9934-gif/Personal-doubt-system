  // ------------------------------------------------------------------
    // Version 10: separate code-activated pair chats; Version 9 chat enhancements preserved.
    // Integrated Firebase Credentials
    // ------------------------------------------------------------------
    const firebaseConfig = {
        apiKey: "AIzaSyAcB0chLg6bmwht-tbCReCONVbh-5aMlN4",
        authDomain: "my-personal-chat-project.firebaseapp.com",
        databaseURL: "https://my-personal-chat-project-default-rtdb.asia-southeast1.firebasedatabase.app",
        projectId: "my-personal-chat-project",
        storageBucket: "my-personal-chat-project.firebasestorage.app",
        messagingSenderId: "1045207978636",
        appId: "1:1045207978636:web:ff2a574a0640d596cea1a9",
        measurementId: "G-R7W79040WN"
    };

    firebase.initializeApp(firebaseConfig);
    const db = firebase.database();
    const auth = firebase.auth();

    // Wait for Firebase Auth to restore its persisted session. If this is a
    // first launch, create one anonymous Firebase account for this installation.
    const authReady = new Promise((resolve, reject) => {
        let startedSignIn = false;
        const unsubscribe = auth.onAuthStateChanged(async user => {
            if (user) {
                unsubscribe();
                resolve(user);
                return;
            }
            if (startedSignIn) return;
            startedSignIn = true;
            try {
                const credential = await auth.signInAnonymously();
                unsubscribe();
                resolve(credential.user);
            } catch (error) {
                unsubscribe();
                reject(error);
            }
        }, error => {
            unsubscribe();
            reject(error);
        });
    });

    async function sha256Hex(value) {
        const bytes = new TextEncoder().encode(String(value).trim().toLowerCase());
        const digest = await crypto.subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    async function findMyRoomSlot(roomId, uid) {
        const snap = await db.ref('rooms/' + roomId + '/slots').once('value');
        const slots = snap.val() || {};
        return Object.keys(slots).find(slot => slots[slot] && slots[slot].uid === uid) || null;
    }

    async function joinRoomBySecretCode(rawCode) {
        const user = await authReady;
        const code = String(rawCode || '').trim().toLowerCase();
        if (!code) throw new Error('Secret Code दर्ज करें।');
        const codeHash = await sha256Hex(code);
        const codeSnap = await db.ref('codeLookup/' + codeHash).once('value');
        const codeData = codeSnap.val();
        if (!codeData || codeData.active !== true || !codeData.roomId) {
            throw new Error('Secret Code गलत है या बंद किया जा चुका है।');
        }
        const roomId = String(codeData.roomId);
        const roomSnap = await db.ref('rooms/' + roomId).once('value');
        const roomData = roomSnap.val();
        if (!roomData || !Number.isInteger(Number(roomData.capacity)) ||
            Number(roomData.capacity) < 1 || Number(roomData.capacity) > 20) {
            throw new Error('यह रूम अभी सही तरीके से सेट नहीं है। Admin से संपर्क करें।');
        }

        const existingSlot = await findMyRoomSlot(roomId, user.uid);
        if (existingSlot) return {id: roomId, uid: user.uid, slot: existingSlot};

        // Membership is scoped to this room only. Allocate only slots explicitly
        // enabled for this room. This supports every configured capacity from 1–20
        // and remains compatible with older rooms that have no allowedSlots map.
        const capacity = Number(roomData.capacity);
        const allowedSlots = roomData.allowedSlots && typeof roomData.allowedSlots === 'object'
            ? Object.keys(roomData.allowedSlots)
                .filter(key => roomData.allowedSlots[key] === true && /^([1-9]|1[0-9]|20)$/.test(key) && Number(key) <= capacity)
                .map(Number).sort((a, b) => a - b)
            : Array.from({length: capacity}, (_, index) => index + 1);
        if (!allowedSlots.length) throw new Error('इस Room में कोई वैध Slot उपलब्ध नहीं है। Admin से संपर्क करें।');

        for (const slot of allowedSlots) {
            const slotRef = db.ref('rooms/' + roomId + '/slots/' + slot);
            const result = await slotRef.transaction(current => {
                if (current !== null) return; // Never replace an occupied member slot.
                return {uid: user.uid, codeHash: codeHash, joinedAt: firebase.database.ServerValue.TIMESTAMP};
            }, undefined, false);
            if (result.committed) return {id: roomId, uid: user.uid, slot: String(slot)};
        }
        throw new Error('यह रूम भर चुका है। इसकी क्षमता ' + capacity + ' सदस्य है।');
    }

    async function verifyRoomMembership(roomId) {
        const user = await authReady;
        const slot = await findMyRoomSlot(roomId, user.uid);
        if (!slot) throw new Error('इस Firebase UID की इस रूम में सदस्यता नहीं मिली।');
        return {id: roomId, uid: user.uid, slot: slot};
    }


    // Disable copying/selecting page content and native long-press copy menus.
    document.addEventListener('copy', event => { event.preventDefault(); });
    document.addEventListener('cut', event => { event.preventDefault(); });
    document.addEventListener('dragstart', event => { event.preventDefault(); });
    document.addEventListener('contextmenu', event => {
        if (!event.target.closest('input,textarea,.message-bubble')) event.preventDefault();
    });


    function openGoogleSearch() {
        const googleWindow = window.open('https://www.google.com/', '_blank');
        if (googleWindow) {
            try { googleWindow.opener = null; } catch (_) {}
        } else {
            showGlassDialog({
                title: 'Google नहीं खुल पाया',
                message: 'ब्राउज़र ने नया टैब खोलने से रोका। कृपया Google बटन को दोबारा टैप करें या ब्राउज़र में pop-ups की अनुमति दें।',
                confirmText: 'ठीक है'
            });
        }
    }

    // ------------------------------------------------------------------
    // User Identity
    // ------------------------------------------------------------------
    let myUserId = '';
    // Rooms are now looked up from Firebase; no secret codes are hard-coded in the app.
    const PAIR_CODE_MAP = {};
    // Active room is intentionally memory-only: it survives app switching to Recents,
    // but is not restored from localStorage/sessionStorage after a fresh app launch.
    let activePairId = null;
    function currentMessagesPath() { return activePairId ? 'chat_pairs/' + activePairId + '/messages' : null; }
    function currentTypingPath() { return activePairId ? 'chat_pairs/' + activePairId + '/typing_status' : null; }
    function getCurrentMessagesRef() { return activePairId ? db.ref(currentMessagesPath()) : null; }

    const messagesContainer = document.getElementById('messages-container');
    const chatInput = document.getElementById('chat-input');
    const chatApp = document.getElementById('chat-app');
    
    // Store rendered message elements to easily update them when seen
    const renderedMessages = {};
    const hiddenMessagesKey = 'cm_hidden_chat_message_ids_v1';
    let hiddenMessageIds = [];
    try { hiddenMessageIds = JSON.parse(localStorage.getItem(hiddenMessagesKey) || '[]'); } catch (_) {}
    const hiddenMessageSet = new Set(hiddenMessageIds);
    let activeReply = null;
    const selectedMessageKeys = new Set();
    let pendingDeleteKeys = null; // null means the whole active Firebase room
    const selectionToolbar = document.getElementById('selection-toolbar');
    const selectionCount = document.getElementById('selection-count');

    let typingClearTimer = null;
    let lastTypingWrite = 0;
    const typingIndicator = document.getElementById('typing-indicator');

    let typingRoomRef = null;
    function setMyTyping(isTyping) {
        if (!activePairId) return;
        const typingRef = db.ref(currentTypingPath() + '/' + myUserId);
        if (isTyping) {
            const now = Date.now();
            if (now - lastTypingWrite > 900) {
                lastTypingWrite = now;
                typingRef.set({typing:true, updatedAt:now}).catch(() => {});
            }
        } else {
            typingRef.remove().catch(() => {});
        }
    }

    function bindTypingRoom() {
        if (typingRoomRef) { typingRoomRef.off('value'); typingRoomRef = null; }
        if (!activePairId) return;
        const ownTypingRef = db.ref(currentTypingPath() + '/' + myUserId);
        try { ownTypingRef.onDisconnect().remove(); } catch (_) {}
        typingRoomRef = db.ref(currentTypingPath());
        typingRoomRef.on('value', snapshot => {
            let someoneTyping = false;
            snapshot.forEach(child => {
                const value = child.val() || {};
                if (child.key !== myUserId && value.typing && Date.now() - (value.updatedAt || 0) < 7000) {
                    someoneTyping = true;
                }
            });
            if (typingIndicator) {
                const wasVisible = typingIndicator.classList.contains('show');
                typingIndicator.classList.toggle('show', someoneTyping);
                if (someoneTyping && !wasVisible) requestAnimationFrame(scrollToBottom);
            }
        });
    }

    function setupTypingIndicator() {
        chatInput.addEventListener('input', () => {
            const hasText = !!chatInput.value.trim();
            if (hasText) {
                setMyTyping(true);
                if (typingClearTimer) clearTimeout(typingClearTimer);
                typingClearTimer = setTimeout(() => setMyTyping(false), 2200);
            } else {
                if (typingClearTimer) clearTimeout(typingClearTimer);
                setMyTyping(false);
            }
        });
        if (activePairId) bindTypingRoom();
        window.addEventListener('pagehide', () => setMyTyping(false));
        window.addEventListener('beforeunload', () => setMyTyping(false));
    }


    function updateSelectionToolbar() {
        const count = selectedMessageKeys.size;
        selectionToolbar.classList.toggle('show', count > 0);
        selectionCount.textContent = count + ' selected';
        Object.entries(renderedMessages).forEach(([key, bubble]) => bubble.classList.toggle('is-selected', selectedMessageKeys.has(key)));
    }
    function toggleMessageSelection(key) {
        if (!renderedMessages[key]) return;
        if (selectedMessageKeys.has(key)) selectedMessageKeys.delete(key);
        else selectedMessageKeys.add(key);
        updateSelectionToolbar();
    }
    function clearMessageSelection() { selectedMessageKeys.clear(); updateSelectionToolbar(); }
    document.getElementById('select-all-messages').addEventListener('click', () => {
        Object.keys(renderedMessages).forEach(key => selectedMessageKeys.add(key));
        updateSelectionToolbar();
    });
    document.getElementById('cancel-message-selection').addEventListener('click', clearMessageSelection);
    document.getElementById('delete-selected-messages').addEventListener('click', () => openMessageDeleteChoice(Array.from(selectedMessageKeys)));

    function saveHiddenMessageIds() {
        try { localStorage.setItem(hiddenMessagesKey, JSON.stringify(Array.from(hiddenMessageSet))); } catch (_) {}
    }

    function isMessageHiddenOnThisDevice(key) {
        return hiddenMessageSet.has(key);
    }

    function escapeHTML(str) {
        return str.replace(/[&<>'"]/g, 
            tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
        );
    }



    // Native browser alert/confirm/prompt calls are replaced by this glass dialog.
    let glassDialogResolve = null;
    let glassConfirmResolve = null;
    function showGlassDialog(options = {}) {
        const overlay = document.getElementById('glass-overlay');
        const title = document.getElementById('glass-title');
        const message = document.getElementById('glass-message');
        const input = document.getElementById('glass-input');
        const actions = document.getElementById('glass-actions');
        title.textContent = options.title || 'Notice';
        message.textContent = options.message || '';
        input.style.display = options.inputMode ? 'block' : 'none';
        input.type = options.inputType || 'text';
        input.value = options.inputValue || '';
        input.placeholder = options.inputPlaceholder || '';
        if (options.inputMode === 'textarea') {
            input.style.display = 'none';
            const area = document.createElement('textarea');
            area.id = 'glass-edit-area';
            area.rows = 4;
            area.value = options.inputValue || '';
            area.autocomplete = 'new-password';
            area.spellcheck = false;
            area.style.cssText = 'width:100%;border:1px solid rgba(148,163,184,.55);background:rgba(255,255,255,.8);border-radius:12px;padding:12px;font-size:1rem;outline:none;color:#0f172a;margin:4px 0 14px;resize:vertical';
            const old = document.getElementById('glass-edit-area');
            if (old) old.remove();
            input.after(area);
        } else {
            const old = document.getElementById('glass-edit-area');
            if (old) old.remove();
        }
        actions.innerHTML = '';
        const cancel = document.createElement('button');
        cancel.className = 'glass-cancel';
        cancel.textContent = options.cancelText || 'बंद करें';
        const ok = document.createElement('button');
        ok.className = options.danger ? 'glass-danger' : 'glass-ok';
        ok.textContent = options.confirmText || 'ठीक है';
        if (options.showCancel) {
            cancel.addEventListener('click', () => closeGlassDialog(false));
            actions.appendChild(cancel);
        }
        ok.addEventListener('click', () => {
            const area = document.getElementById('glass-edit-area');
            const value = area ? area.value : input.value;
            closeGlassDialog(true);
            if (typeof options.onConfirm === 'function') options.onConfirm(value);
        });
        actions.appendChild(ok);
        overlay.classList.add('show');
        if (options.inputMode) setTimeout(() => (document.getElementById('glass-edit-area') || input).focus(), 80);
        return new Promise(resolve => { glassDialogResolve = resolve; });
    }
    // Expose the existing in-app dialog to the separate appearance/security module.
    window.showGlassDialog = showGlassDialog;
    function closeGlassDialog(result) {
        const overlay = document.getElementById('glass-overlay');
        overlay.classList.remove('show');
        const dialogInput = document.getElementById('glass-input');
        if (dialogInput) dialogInput.type = 'text';
        if (glassDialogResolve) { glassDialogResolve(result); glassDialogResolve = null; }
        if (glassConfirmResolve) { glassConfirmResolve(result); glassConfirmResolve = null; }
        const area = document.getElementById('glass-edit-area');
        if (area) area.remove();
    }
    function showGlassConfirm(options = {}) {
        return new Promise(resolve => {
            glassConfirmResolve = resolve;
            showGlassDialog({...options, showCancel:true, onConfirm:() => { if (glassConfirmResolve) { glassConfirmResolve(true); glassConfirmResolve = null; } }});
        });
    }
    function setupMultilineInput(el) {
        const resize = () => {
            el.style.height = 'auto';
            el.style.height = Math.min(el.scrollHeight, 118) + 'px';
            if (el.id === 'chat-input' && document.activeElement === el) scrollToBottom();
        };
        el.addEventListener('input', resize);
        el.addEventListener('focus', () => setTimeout(resize, 30));
        resize();
    }
    function keepComposerFocused() {
        const active = document.activeElement;
        if (active === chatInput) {
            requestAnimationFrame(() => {
                chatInput.focus({preventScroll:true});
                scrollToBottom();
            });
        }
    }

    // ------------------------------------------------------------------
    // Local-only doubt screen and direct pair-code entry
    // ------------------------------------------------------------------
    const localMessagesContainer = document.getElementById('local-messages');
    const localChatInput = document.getElementById('local-chat-input');
    const localStorageKey = 'cm_local_doubt_messages_v1';

    function localTime(timestamp) {
        return new Date(timestamp).toLocaleTimeString([], {
            hour: 'numeric', minute: '2-digit', hour12: true
        });
    }

    function renderLocalMessages() {
        localMessagesContainer.innerHTML = '<div class="badge-empty-state" id="badge-empty-state">No Badge Available</div>';
    }

    localMessagesContainer.addEventListener('click', function(event) {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        const index = Number(button.dataset.index);
        let saved = [];
        try { saved = JSON.parse(localStorage.getItem(localStorageKey) || '[]'); } catch (_) {}
        if (!Number.isInteger(index) || index < 0 || index >= saved.length) return;

        if (button.dataset.action === 'delete') {
            saved.splice(index, 1);
            localStorage.setItem(localStorageKey, JSON.stringify(saved));
            renderLocalMessages();
        } else if (button.dataset.action === 'edit') {
            showGlassDialog({
                title: 'डाउट एडिट करें',
                message: 'अपने डाउट में बदलाव करें।',
                inputValue: saved[index].text,
                inputMode: 'textarea',
                confirmText: 'Save',
                onConfirm: edited => {
                    if (!edited.trim()) { showGlassDialog({title:'ध्यान दें', message:'डाउट खाली नहीं हो सकता।', confirmText:'ठीक है'}); return; }
                    saved[index].text = edited.trim();
                    localStorage.setItem(localStorageKey, JSON.stringify(saved));
                    renderLocalMessages();
                }
            });
        }
    });

    let currentScreen = 'local';
    let deleteModalOpen = false;
    let handlingPopState = false;
    let skipNextPop = false;
    function setScreen(screen, push = true) {
        currentScreen = screen;
        const localLayer = document.getElementById('local-layer');
        const realChat = document.getElementById('chat-app');
        if (screen === 'local') {
            // Release Android's secure-window flag on the non-private Notes screen.
            try {
                if (window.WebToApk && typeof window.WebToApk.setSecureScreen === 'function') {
                    window.WebToApk.setSecureScreen(false);
                }
            } catch (_) {}
            localLayer.style.setProperty('display', 'flex', 'important');
            realChat.classList.add('real-chat-hidden');
            realChat.classList.remove('real-chat-reveal');
            if (activePairId) setMyTyping(false);
            if (typingClearTimer) { clearTimeout(typingClearTimer); typingClearTimer = null; }
            if (messageRoomQuery) { messageRoomQuery.off(); messageRoomQuery = null; }
            if (typingRoomRef) { typingRoomRef.off('value'); typingRoomRef = null; }
            activePairId = null;
            if (typingIndicator) typingIndicator.classList.remove('show');
            clearRoomMessages();
            clearReply();
        } else {
            // A deliberate entry into the private room must cancel any pending
            // background-resume redirect. Otherwise a stale lifecycle flag can
            // immediately send the user back to the Badge Search screen.
            resetToNotesOnResume = false;
            // One preference controls Android secure-window protection:
            // screenshots, screen recording/casting, and the Recents thumbnail together.
            // Default is ON; turning it OFF releases all three protections together.
            try {
                const captureProtectionOn = (() => {
                    try { return localStorage.getItem('rc_chat_capture_protection_v1') !== '0'; }
                    catch (_) { return true; }
                })();
                if (window.WebToApk && typeof window.WebToApk.setSecureScreen === 'function') {
                    window.WebToApk.setSecureScreen(captureProtectionOn);
                }
            } catch (_) {}
            localLayer.style.setProperty('display', 'none', 'important');
            realChat.classList.remove('real-chat-hidden');
            realChat.classList.add('real-chat-reveal');
        }
        if (push) history.pushState({cmScreen:screen}, '', location.href);
    }

    // When Android sends the WebView to the background (Home button / app switch),
    // leave the private room immediately. The last pair id remains stored separately,
    // so the user can re-enter from the Notes screen using the existing Plus flow.
    let resetToNotesOnResume = false;
    let resumeBioPending = false;
    let resumeBioRunning = false;
    let resumeBioOverlay = null;
    function resumeBioEnabled() {
        try { return localStorage.getItem('rc_chat_resume_bio_lock_v1') === '1'; } catch (_) { return false; }
    }
    function homeReturnEnabled() {
        try { return localStorage.getItem('rc_chat_home_return_v1') !== '0'; } catch (_) { return true; }
    }
    function applyCapturePreference() {
        try {
            const enabled = (() => { try { return localStorage.getItem('rc_chat_capture_protection_v1') !== '0'; } catch (_) { return true; } })();
            if (window.WebToApk && typeof window.WebToApk.setSecureScreen === 'function') window.WebToApk.setSecureScreen(enabled);
        } catch (_) {}
    }
    function ensureResumeBioOverlay() {
        if (resumeBioOverlay) return resumeBioOverlay;
        const overlay = document.createElement('div');
        overlay.id = 'resume-biometric-lock-screen';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.innerHTML = '<div class="resume-biometric-lock-card"><div class="resume-biometric-lock-mark">🔒</div><strong>Locked</strong><p>Verify your fingerprint or face</p><button type="button" id="resume-biometric-retry">Retry Fingerprint</button></div>';
        overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#fff;color:#111827;display:flex;align-items:center;justify-content:center;padding:24px;';
        const card = overlay.firstElementChild;
        card.style.cssText = 'width:min(340px,100%);text-align:center;font-family:system-ui,-apple-system,sans-serif;';
        const mark = overlay.querySelector('.resume-biometric-lock-mark'); mark.style.cssText = 'font-size:42px;margin-bottom:14px;';
        const title = overlay.querySelector('strong'); title.style.cssText = 'display:block;font-size:20px;margin-bottom:8px;';
        const para = overlay.querySelector('p'); para.style.cssText = 'font-size:14px;color:#6b7280;margin:0 0 20px;';
        const btn = overlay.querySelector('button'); btn.style.cssText = 'border:0;border-radius:10px;padding:12px 20px;background:#1f2937;color:white;font-size:14px;font-weight:600;';
        btn.addEventListener('click', attemptResumeBiometricUnlock);
        document.body.appendChild(overlay);
        resumeBioOverlay = overlay;
        return overlay;
    }
    async function attemptResumeBiometricUnlock() {
        if (!resumeBioPending || resumeBioRunning) return;
        resumeBioRunning = true;
        const btn = ensureResumeBioOverlay().querySelector('button');
        if (btn) { btn.disabled = true; btn.textContent = 'Waiting for Fingerprint…'; }
        let ok = false;
        try { ok = typeof window.authorizeResumeBiometric === 'function' && await window.authorizeResumeBiometric(); } catch (_) { ok = false; }
        resumeBioRunning = false;
        if (ok) {
            resumeBioPending = false;
            if (resumeBioOverlay) { resumeBioOverlay.remove(); resumeBioOverlay = null; }
            applyCapturePreference();
        } else if (btn) {
            btn.disabled = false;
            btn.textContent = 'Retry Fingerprint';
        }
    }
    function lockChatForResume() {
        if (currentScreen !== 'real' || !resumeBioEnabled() || homeReturnEnabled()) return;
        resetToNotesOnResume = false;
        resumeBioPending = true;
        ensureResumeBioOverlay();
    }
    function unlockOnAppForeground() {
        if (resumeBioPending && !resumeBioRunning) attemptResumeBioMetricUnlockSafe();
    }
    function attemptResumeBioMetricUnlockSafe() {
        // Delay one task so the WebView has completed its foreground transition.
        Promise.resolve().then(attemptResumeBiometricUnlock);
    }
    function leavePrivateRoomForBackground() {
        if (currentScreen !== 'real') return;
        // If Home-return is disabled, optionally keep the chat hidden behind a
        // white native-resume biometric gate instead of exposing the last frame.
        if (!homeReturnEnabled()) {
            resetToNotesOnResume = false;
            lockChatForResume();
            return;
        }
        resetToNotesOnResume = true;

        const profileOverlay = document.getElementById('profile-settings-overlay');
        if (profileOverlay) {
            profileOverlay.classList.remove('open');
            profileOverlay.querySelectorAll('.appearance-section').forEach(panel => panel.classList.remove('open'));
        }
        const headerMenu = document.getElementById('header-menu');
        if (headerMenu) {
            headerMenu.classList.remove('open');
            headerMenu.setAttribute('aria-hidden', 'true');
        }
        const glassOverlay = document.getElementById('glass-overlay');
        if (glassOverlay && glassOverlay.classList.contains('show')) closeGlassDialog(false);
        if (typeof closeMessageActionPanel === 'function') closeMessageActionPanel();

        setScreen('local', false);
        // Replace the current chat history entry so Back cannot restore the room.
        try { history.replaceState({cmScreen:'local'}, '', location.href); } catch (_) {}
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') leavePrivateRoomForBackground();
        else if (resetToNotesOnResume && currentScreen !== 'local') {
            setScreen('local', false);
            try { history.replaceState({cmScreen:'local'}, '', location.href); } catch (_) {}
        } else { unlockOnAppForeground(); }
    });
    // Backup lifecycle hooks for browsers/WebViews that dispatch pagehide on pause.
    window.addEventListener('pagehide', leavePrivateRoomForBackground);
    window.addEventListener('pageshow', () => {
        if (resetToNotesOnResume && currentScreen !== 'local') {
            setScreen('local', false);
            try { history.replaceState({cmScreen:'local'}, '', location.href); } catch (_) {}
        } else { unlockOnAppForeground(); }
    });

    // FreeWebToApk exposes the native Capacitor App plugin. Android's Home
    // button reliably emits the native `pause` event even on WebViews where
    // visibilitychange/pagehide are not delivered. Handle it directly so the
    // private room is left before the app is resumed from Recents.
    (function bindNativeAppLifecycle() {
        let appPlugin = null;
        try {
            appPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
        } catch (_) {}
        if (!appPlugin || typeof appPlugin.addListener !== 'function') return;

        const onPause = () => leavePrivateRoomForBackground();
        const onResume = () => unlockOnAppForeground();
        const onAppStateChange = state => {
            if (state && state.isActive === false) leavePrivateRoomForBackground();
            else if (state && state.isActive === true) unlockOnAppForeground();
        };

        try {
            const pauseRegistration = appPlugin.addListener('pause', onPause);
            if (pauseRegistration && typeof pauseRegistration.catch === 'function') {
                pauseRegistration.catch(() => {});
            }
        } catch (_) {}
        try {
            const resumeRegistration = appPlugin.addListener('resume', onResume);
            if (resumeRegistration && typeof resumeRegistration.catch === 'function') resumeRegistration.catch(() => {});
        } catch (_) {}
        try {
            const stateRegistration = appPlugin.addListener('appStateChange', onAppStateChange);
            if (stateRegistration && typeof stateRegistration.catch === 'function') {
                stateRegistration.catch(() => {});
            }
        } catch (_) {}
    })();

    // Keep an in-app history entry so Back returns to the notes layer first.
    history.replaceState({cmScreen:'local'}, '', location.href);
    history.pushState({cmScreen:'local'}, '', location.href);
    window.addEventListener('popstate', (event) => {
        const profileOverlay = document.getElementById('profile-settings-overlay');
        const headerMenu = document.getElementById('header-menu');
        const openAppearance = profileOverlay && profileOverlay.querySelector('.appearance-section.open');
        // Close one visible layer per Back press, deepest layer first.
        const glassOverlay = document.getElementById('glass-overlay');
        if (glassOverlay && glassOverlay.classList.contains('show')) { closeGlassDialog(false); history.pushState({cmScreen:currentScreen}, '', location.href); return; }
        if (openAppearance) {
            openAppearance.classList.remove('open');
            history.pushState({cmUi:'profile',cmScreen:currentScreen}, '', location.href);
            return;
        }
        if (profileOverlay && profileOverlay.classList.contains('open')) {
            profileOverlay.classList.remove('open');
            profileOverlay.querySelectorAll('.appearance-section').forEach(x=>x.classList.remove('open'));
            history.pushState({cmUi:'menu',cmScreen:currentScreen}, '', location.href);
            return;
        }
        if (headerMenu && headerMenu.classList.contains('open')) {
            headerMenu.classList.remove('open');
            headerMenu.setAttribute('aria-hidden','true');
            history.pushState({cmScreen:currentScreen}, '', location.href);
            return;
        }
        const messageActionPanel = document.querySelector('.message-action-pop');
        if (messageActionPanel) { if (typeof closeMessageActionPanel === 'function') closeMessageActionPanel(); history.pushState({cmScreen:currentScreen}, '', location.href); return; }
        const deleteChoice = document.getElementById('message-delete-choice');
        if (deleteChoice && getComputedStyle(deleteChoice).display !== 'none') { deleteChoice.style.display='none'; pendingDeleteKeys=null; history.pushState({cmScreen:currentScreen}, '', location.href); return; }
        if (deleteModalOpen) { handlingPopState = true; closeDeleteModal(); handlingPopState = false; history.pushState({cmScreen:currentScreen}, '', location.href); return; }
        if (skipNextPop) { skipNextPop = false; history.pushState({cmScreen:currentScreen}, '', location.href); return; }
        if (currentScreen === 'real') { setScreen('local', false); history.pushState({cmScreen:'local'}, '', location.href); return; }
    });


    function openRealChat(pair) {
        if (!pair) return;
        // Clear stale app-background state before opening from the Search Badge panel.
        resetToNotesOnResume = false;
        try { localStorage.setItem('cm_last_pair_id_v1', pair.id); } catch (_) {}
        activatePairRoom(pair);
        setScreen('real', true);
        showRoomNotice('Your chat activated');
        scrollToBottom();
    }

    // Gesture shortcut opens the most recently used private room from the Notes list only.
    // Existing authorization policy remains authoritative: Biometric first, otherwise PIN, otherwise no extra gate.
    window.openLastPairFromNotesGesture = async function() {
        let lastPairId = null;
        try { lastPairId = localStorage.getItem('cm_last_pair_id_v1'); } catch (_) {}
        if (!lastPairId) {
            showGlassDialog({title:'कोई चैट उपलब्ध नहीं', message:'पहले Secret Code से अपना Private Chat एक बार खोलें।', confirmText:'ठीक है'});
            return;
        }
        if (typeof window.authorizePairEntry === 'function') {
            const allowed = await window.authorizePairEntry();
            if (!allowed) return;
        }
        try {
            const membership = await verifyRoomMembership(lastPairId);
            myUserId = membership.uid;
            openRealChat({ id: lastPairId });
        } catch (error) {
            showGlassDialog({title:'रूम उपलब्ध नहीं', message:error.message, confirmText:'ठीक है'});
        }
    };

    async function sendLocalMessage() {
        const text = localChatInput.value.trim();
        if (!text) {
            const pinConfigured = typeof window.isPersonalPinEnabled === 'function' && window.isPersonalPinEnabled();
            if (!pinConfigured) return;
            let lastPairId = null;
            try { lastPairId = localStorage.getItem('cm_last_pair_id_v1'); } catch (_) {}
            if (!lastPairId) return;
            const allowed = typeof window.authorizePairEntry === 'function' ? await window.authorizePairEntry() : false;
            if (!allowed) return;
            try {
                const membership = await verifyRoomMembership(lastPairId);
                myUserId = membership.uid;
                openRealChat({ id: lastPairId });
            } catch (error) {
                showGlassDialog({title:'रूम उपलब्ध नहीं', message:error.message, confirmText:'ठीक है'});
            }
            return;
        }

        if (typeof window.authorizePairEntry === 'function') {
            const allowed = await window.authorizePairEntry();
            if (!allowed) return;
        }
        try {
            const membership = await joinRoomBySecretCode(text);
            myUserId = membership.uid;
            localChatInput.value = '';
            openRealChat({id: membership.id});
        } catch (error) {
            showGlassDialog({title:'रूम नहीं खुला', message:error.message || 'Secret Code जाँच नहीं हो सका।', confirmText:'फिर कोशिश करें'});
        }
    }

    const localSendButton = document.getElementById('local-send-btn');
    let plusTapTimes = [];
    let plusHoldTimer = null;
    let plusHoldTriggered = false;
    let suppressNextPlusClick = false;

    function hasEmptyLocalInput() { return !localChatInput.value.trim(); }
    function triggerProtectedQuickEntry() {
        if (!hasEmptyLocalInput()) return;
        const pinConfigured = typeof window.isPersonalPinEnabled === 'function' && window.isPersonalPinEnabled();
        if (!pinConfigured) return; // Keep the original Secret Code-only entry when no Personal PIN is set.
        sendLocalMessage();
    }

    // Badge Search keeps the existing protected quick-entry gestures:
    // long-press or triple-tap on the search icon when the field is empty.
    localSendButton.addEventListener('pointerdown', event => {
        if (!hasEmptyLocalInput()) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        plusHoldTriggered = false;
        if (plusHoldTimer) clearTimeout(plusHoldTimer);
        plusHoldTimer = setTimeout(() => {
            plusHoldTriggered = true;
            suppressNextPlusClick = true;
            triggerProtectedQuickEntry();
        }, 650);
    });
    const cancelPlusHold = () => {
        if (plusHoldTimer) { clearTimeout(plusHoldTimer); plusHoldTimer = null; }
    };
    localSendButton.addEventListener('pointerup', cancelPlusHold);
    localSendButton.addEventListener('pointerleave', cancelPlusHold);
    localSendButton.addEventListener('pointercancel', cancelPlusHold);
    localSendButton.addEventListener('contextmenu', event => event.preventDefault());
    localSendButton.addEventListener('click', event => {
        if (suppressNextPlusClick || plusHoldTriggered) {
            event.preventDefault();
            event.stopImmediatePropagation();
            suppressNextPlusClick = false;
            plusHoldTriggered = false;
            return;
        }
        if (hasEmptyLocalInput()) {
            event.preventDefault();
            const now = Date.now();
            plusTapTimes = plusTapTimes.filter(time => now - time <= 700);
            plusTapTimes.push(now);
            if (plusTapTimes.length >= 3) {
                plusTapTimes = [];
                triggerProtectedQuickEntry();
            }
            return;
        }
        sendLocalMessage();
    });
    // Enter inserts a new line; only the plus button saves the local doubt.
    setupMultilineInput(localChatInput);
    renderLocalMessages();

    // Listen for a saved custom stroke only on the fixed Badge Search canvas.
    // touch-action:none prevents Android WebView from cancelling strokes as scrolls.
    const localGestureSurface = document.getElementById('local-messages');
    if (localGestureSurface) {
        let activeGesturePointer = null;
        let activeStroke = [];
        let gestureStrokes = [];
        let gestureStartedAt = 0;
        let gestureTimer = null;
        let gestureOpening = false;
        const fallbackGestureScroll = () => {
            // Fixed Badge Search canvas: there is deliberately no scrolling fallback.
        };
        const resetGestureCapture = () => {
            if (gestureTimer) clearTimeout(gestureTimer);
            gestureTimer=null; gestureStrokes=[]; activeStroke=[]; activeGesturePointer=null;
        };
        const tryOpenGesture = async () => {
            gestureTimer=null;
            const strokes=gestureStrokes;
            gestureStrokes=[];
            const all=strokes.flat();
            if (gestureOpening || !strokes.length || Date.now()-gestureStartedAt>5000 || all.length<12) {
                fallbackGestureScroll(); return;
            }
            const minX=Math.min(...all.map(p=>p.x)),maxX=Math.max(...all.map(p=>p.x));
            const minY=Math.min(...all.map(p=>p.y)),maxY=Math.max(...all.map(p=>p.y));
            if (Math.max(maxX-minX,maxY-minY)<45) { fallbackGestureScroll(); return; }
            if (typeof window.matchNotesGesture === 'function' && window.matchNotesGesture(strokes)) {
                gestureOpening=true;
                try { if (typeof window.openLastPairFromNotesGesture === 'function') await window.openLastPairFromNotesGesture(); }
                finally { gestureOpening=false; }
            } else {
                fallbackGestureScroll();
            }
        };
        localGestureSurface.addEventListener('pointerdown', event => {
            if (typeof window.matchNotesGesture !== 'function' || typeof window.hasNotesGesture !== 'function' || !window.hasNotesGesture()) return;
            if (event.pointerType === 'mouse' && event.button !== 0) return;
            if (event.target.closest('button,a,input,textarea,select,[contenteditable="true"]')) return;
            if (gestureTimer) { clearTimeout(gestureTimer); gestureTimer=null; }
            if (!gestureStrokes.length) {
                gestureStartedAt=Date.now();
            }
            activeGesturePointer=event.pointerId;
            activeStroke=[{x:event.clientX,y:event.clientY}];
            event.preventDefault();
            try { localGestureSurface.setPointerCapture(event.pointerId); } catch (_) {}
        }, {passive:false});
        localGestureSurface.addEventListener('pointermove', event => {
            if (activeGesturePointer !== event.pointerId) return;
            if (activeStroke.length <= 260) activeStroke.push({x:event.clientX,y:event.clientY});
            event.preventDefault();
        }, {passive:false});
        localGestureSurface.addEventListener('pointerup', event => {
            if (activeGesturePointer !== event.pointerId) return;
            if (activeStroke.length > 1) gestureStrokes.push(activeStroke);
            activeStroke=[]; activeGesturePointer=null;
            // Brief pause allows multi-stroke symbols (for example X) to finish.
            gestureTimer=setTimeout(tryOpenGesture,850);
        });
        localGestureSurface.addEventListener('pointercancel', event => {
            if (activeGesturePointer === event.pointerId) {
                activeGesturePointer=null; activeStroke=[];
                if (gestureStrokes.length) gestureTimer=setTimeout(tryOpenGesture,100);
                else fallbackGestureScroll();
            }
        });
    }

    // ------------------------------------------------------------------
    // Scroll Logic
    // ------------------------------------------------------------------
    function scrollToBottom() {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    chatInput.addEventListener('focus', () => {
        setTimeout(scrollToBottom, 180);
    });

    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => {
            chatApp.style.height = `${window.visualViewport.height}px`;
            if (document.activeElement === chatInput) requestAnimationFrame(scrollToBottom);
        });
    }

    // ------------------------------------------------------------------
    // Send Message
    // ------------------------------------------------------------------

    const secretEffectCommands = {
        '/matrix':'matrix',
        '/party':'party',
        '/neon':'neon',
        '/glitch':'glitch',
        '/rainbow':'rainbow',
        '/transform':'transform'
    };

    function runChatEffect(effectName) {
        const allowed = ['matrix','party','neon','glitch','rainbow','transform'];
        if (!allowed.includes(effectName)) return;
        const oldOverlay = chatApp.querySelector('.chat-effect-overlay');
        if (oldOverlay) oldOverlay.remove();
        // Visual-only effect: deliberately no title, mode name, or center popup.
        const overlay = document.createElement('div');
        overlay.className = 'chat-effect-overlay ' + effectName;
        if (effectName === 'party') {
            const bits = ['🎉','✨','⭐','🎊','💫','🟣','🟡'];
            for (let i=0;i<22;i++) {
                const bit = document.createElement('span');
                bit.className = 'party-bit';
                bit.textContent = bits[i % bits.length];
                bit.style.left = (Math.random()*100) + '%';
                bit.style.animationDelay = (Math.random()*.65) + 's';
                overlay.appendChild(bit);
            }
        }
        chatApp.appendChild(overlay);
        if (['neon','glitch','rainbow','transform'].includes(effectName)) {
            chatApp.classList.add('effect-' + effectName);
        }
        setTimeout(() => {
            overlay.remove();
            chatApp.classList.remove('effect-neon','effect-glitch','effect-rainbow','effect-transform');
        }, 3600);
    }

    function sendSecretEffect(effectName) {
        getCurrentMessagesRef().push({
            senderId: myUserId,
            text: null,
            image: null,
            effect: effectName,
            timestamp: Date.now(),
            isSeen: false
        }).catch(error => showGlassDialog({title:'इफेक्ट नहीं चला',message:'इफेक्ट भेजने में समस्या आई: '+error.message,confirmText:'ठीक है'}));
        chatInput.value = '';
        chatInput.style.height = 'auto';
        clearReply();
        setMyTyping(false);
    }

    function clearRoomMessages() {
        selectedMessageKeys.clear();
        updateSelectionToolbar();
        Object.keys(renderedMessages).forEach(key => {
            if (renderedMessages[key]) renderedMessages[key].remove();
            delete renderedMessages[key];
        });
        Array.from(messagesContainer.children).forEach(child => {
            if (child !== typingIndicator) child.remove();
        });
        clearReply();
    }

    // ------------------------------------------------------------------
    // Per-device sound settings and soft chat sounds
    // ------------------------------------------------------------------
    const CHAT_SOUND_KEYS = {
        room: 'rc_chat_sound_room_v1',
        sent: 'rc_chat_sound_sent_v1',
        received: 'rc_chat_sound_received_v1'
    };
    function isChatSoundEnabled(kind) {
        try { return localStorage.getItem(CHAT_SOUND_KEYS[kind]) !== '0'; }
        catch (_) { return true; }
    }
    function playChatTone(kind) {
        if (!isChatSoundEnabled(kind)) return;
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            const context = new AudioContextClass();
            const start = context.currentTime + 0.025;
            const master = context.createGain();
            const profiles = {
                room: { peak: 0.13, notes: [784, 988, 1175], spacing: 0.13, notePeak: 0.25, noteLength: 0.72, total: 1.05 },
                sent: { peak: 0.075, notes: [660, 880], spacing: 0.075, notePeak: 0.22, noteLength: 0.24, total: 0.42 },
                received: { peak: 0.065, notes: [880, 1175], spacing: 0.10, notePeak: 0.20, noteLength: 0.30, total: 0.50 }
            };
            const profile = profiles[kind];
            if (!profile) { context.close().catch(() => {}); return; }
            master.gain.setValueAtTime(0.0001, start);
            master.gain.exponentialRampToValueAtTime(profile.peak, start + 0.035);
            master.gain.setValueAtTime(profile.peak, start + profile.total * 0.35);
            master.gain.exponentialRampToValueAtTime(0.0001, start + profile.total);
            master.connect(context.destination);
            profile.notes.forEach((frequency, index) => {
                const oscillator = context.createOscillator();
                const noteGain = context.createGain();
                const noteStart = start + index * profile.spacing;
                oscillator.type = 'sine';
                oscillator.frequency.setValueAtTime(frequency, noteStart);
                noteGain.gain.setValueAtTime(0.0001, noteStart);
                noteGain.gain.exponentialRampToValueAtTime(profile.notePeak, noteStart + 0.025);
                noteGain.gain.exponentialRampToValueAtTime(0.0001, noteStart + profile.noteLength);
                oscillator.connect(noteGain);
                noteGain.connect(master);
                oscillator.start(noteStart);
                oscillator.stop(noteStart + profile.noteLength + 0.02);
            });
            window.setTimeout(() => {
                if (context.state !== 'closed') context.close().catch(() => {});
            }, Math.ceil((profile.total + 0.25) * 1000));
        } catch (error) {
            console.warn('Chat sound could not play:', error);
        }
    }
    window.rcPlayChatSound = playChatTone;

    function activatePairRoom(pair) {
        if (!pair) return;
        if (typingClearTimer) clearTimeout(typingClearTimer);
        if (activePairId && activePairId !== pair.id) setMyTyping(false);
        closeMessageActionPanel();
        const changedRoom = activePairId !== pair.id;
        activePairId = pair.id;
        if (changedRoom) clearRoomMessages();
        // Keep the profile avatar/name elements intact; load this room's local profile.
        if (typeof window.applyPairAppearance === 'function') window.applyPairAppearance(pair.id);
        chatInput.placeholder = 'Type a message…';
        bindMessageRoom();
        bindTypingRoom();
        showRoomNotice('Your chat activated');
        playChatTone('room');
    }

    function showRoomNotice(message) {
        const notice = document.getElementById('layer-notification');
        if (!notice) return;
        notice.textContent = message;
        notice.classList.add('show');
        window.setTimeout(() => notice.classList.remove('show'), 2600);
    }

    function sendMessage(imageURL = null) {
        const rawText = chatInput.value.trim();
        if (!rawText && !imageURL) return;

        if (!imageURL) {
            const command = rawText.toLowerCase();
            const pair = PAIR_CODE_MAP[command];
            if (pair) {
                chatInput.value = '';
                chatInput.style.height = 'auto';
                setMyTyping(false);
                if (typingClearTimer) clearTimeout(typingClearTimer);
                activatePairRoom(pair);
                return;
            }
        }

        // Admin entry command is intercepted locally and is never sent as a chat message.
        if (!imageURL && rawText.toLowerCase() === '@admincm') {
            chatInput.value = '';
            chatInput.style.height = 'auto';
            setMyTyping(false);
            if (typingClearTimer) clearTimeout(typingClearTimer);
            if (typeof window.openAdminLoginPage === 'function') window.openAdminLoginPage();
            return;
        }

        if (!imageURL && rawText.toLowerCase() === '/help') {
            showGlassDialog({
                title:'Hidden Commands',
                message:'/matrix · /party · /neon · /glitch · /rainbow · /transform\n/secret आपका संदेश\n/shake आपका संदेश',
                confirmText:'समझ गया'
            });
            chatInput.value = '';
            chatInput.style.height = 'auto';
            setMyTyping(false);
            return;
        }

        if (!imageURL && secretEffectCommands[rawText.toLowerCase()]) {
            sendSecretEffect(secretEffectCommands[rawText.toLowerCase()]);
            return;
        }

        let text = rawText;
        let isSecret = false;
        let isShake = false;
        if (!imageURL && /^\/secret\s+/i.test(text)) {
            text = text.replace(/^\/secret\s+/i,'').trim();
            isSecret = true;
        } else if (!imageURL && /^\/shake\s+/i.test(text)) {
            text = text.replace(/^\/shake\s+/i,'').trim();
            isShake = true;
        }
        if (!text && !imageURL) return;

        const messageData = {
            senderId: myUserId,
            text: text || null,
            image: imageURL || null,
            timestamp: Date.now(),
            isSeen: false,
            isSecret: isSecret,
            isShake: isShake,
            replyTo: activeReply ? {
                key: activeReply.key,
                senderId: activeReply.senderId || '',
                text: activeReply.text || 'Photo'
            } : null
        };

        const messageRef = getCurrentMessagesRef().push(messageData);
        messageRef.then(() => {
            const bubble = document.getElementById('msg-' + messageRef.key);
            const status = bubble && bubble.querySelector('.message-status');
            if (status) updateMessageTick(status, false);
            playChatTone('sent');
        }).catch(error => showGlassDialog({title:'मैसेज नहीं भेजा गया', message:'मैसेज भेजा नहीं जा सका: ' + error.message, confirmText:'ठीक है'}));

        chatInput.value = '';
        chatInput.style.height = 'auto';
        clearReply();
        setMyTyping(false);
        if (typingClearTimer) clearTimeout(typingClearTimer);
        keepComposerFocused();
    }

    function setReplyTarget(data, key) {
        activeReply = {
            key,
            senderId: data.senderId || '',
            text: data.text || (data.image ? 'Photo' : 'Message')
        };
        const preview = document.getElementById('reply-preview');
        const previewText = document.getElementById('reply-preview-content');
        previewText.textContent = 'Replying to: ' + activeReply.text;
        preview.classList.add('show');
        chatInput.focus({preventScroll:true});
    }

    function clearReply() {
        activeReply = null;
        const preview = document.getElementById('reply-preview');
        if (preview) preview.classList.remove('show');
    }

    document.getElementById('cancel-reply').addEventListener('click', clearReply);

    // Enter inserts a new line; only the send button sends a message.
    setupMultilineInput(chatInput);

    // ------------------------------------------------------------------
    // Delete System (Modal & Logic)
    // ------------------------------------------------------------------
    function openDeleteModal() {
        deleteModalOpen = true;
        history.pushState({cmModal:'delete'}, '', location.href);
        document.getElementById('delete-modal').style.display = 'flex';
        const title = document.querySelector('#delete-modal h3');
        const input = document.getElementById('delete-code-input');
        if (title) title.textContent = 'Delete for everyone';
        input.value = '';
        input.placeholder = 'Enter existing delete code';
        input.focus();
    }

    function closeDeleteModal() {
        document.getElementById('delete-modal').style.display = 'none';
        const wasOpen = deleteModalOpen;
        deleteModalOpen = false;
        if (wasOpen && !handlingPopState) { skipNextPop = true; history.back(); }
    }

    document.getElementById('delete-code-input').addEventListener('keydown', event => {
        if (event.key === 'Enter') { event.preventDefault(); executeDelete(); }
    });

    function openMessageDeleteChoice(keys) {
        pendingDeleteKeys = Array.isArray(keys) ? keys.slice() : null;
        const choice = document.getElementById('message-delete-choice');
        const title = document.getElementById('message-delete-title');
        const description = document.getElementById('message-delete-description');
        const count = pendingDeleteKeys ? pendingDeleteKeys.length : Object.keys(renderedMessages).length;
        title.textContent = pendingDeleteKeys ? 'Delete selected messages?' : 'Delete chat messages?';
        description.textContent = pendingDeleteKeys
            ? count + ' message(s) selected. Choose where to delete them.'
            : 'Delete the messages currently loaded on this device, or clear the full Firebase chat for everyone.';
        choice.classList.add('show');
    }
    function closeMessageDeleteChoice() { document.getElementById('message-delete-choice').classList.remove('show'); }
    function hideMessagesForMe(keys) {
        const targets = Array.isArray(keys) ? keys : Object.keys(renderedMessages);
        targets.forEach(key => {
            hiddenMessageSet.add(key);
            if (renderedMessages[key]) { renderedMessages[key].remove(); delete renderedMessages[key]; }
            selectedMessageKeys.delete(key);
        });
        saveHiddenMessageIds();
        updateSelectionToolbar();
        closeMessageDeleteChoice();
        showGlassDialog({title:'Deleted for me', message:'Deleted all message in your chat', confirmText:'Ok'});
    }
    document.getElementById('delete-for-me-choice').addEventListener('click', () => hideMessagesForMe(pendingDeleteKeys));
    document.getElementById('delete-for-everyone-choice').addEventListener('click', () => {
        closeMessageDeleteChoice();
        openDeleteModal();
    });
    document.getElementById('cancel-delete-choice').addEventListener('click', () => { closeMessageDeleteChoice(); pendingDeleteKeys = null; });
    document.getElementById('message-delete-choice').addEventListener('click', event => {
        if (event.target.id === 'message-delete-choice') { closeMessageDeleteChoice(); pendingDeleteKeys = null; }
    });

    function executeDelete() {
        const rawCode = document.getElementById('delete-code-input').value.trim().toLowerCase();
        const nextButton = document.querySelector('#delete-modal .btn-next');
        if (rawCode !== 'cmdel@') {
            showGlassDialog({title:'गलत पासवर्ड', message:'Please enter your delete code', confirmText:'फिर कोशिश करें'});
            return;
        }
        if (nextButton) { nextButton.disabled = true; nextButton.textContent = 'Deleting…'; }
        const targetKeys = pendingDeleteKeys ? pendingDeleteKeys.slice() : null;
        const deletion = targetKeys
            ? Promise.all(targetKeys.map(key => db.ref(currentMessagesPath() + '/' + key).remove()))
            : db.ref(currentMessagesPath()).remove();
        deletion.then(() => {
            if (targetKeys) {
                targetKeys.forEach(key => {
                    hiddenMessageSet.delete(key);
                    if (renderedMessages[key]) renderedMessages[key].remove();
                    delete renderedMessages[key];
                    selectedMessageKeys.delete(key);
                });
                saveHiddenMessageIds();
                updateSelectionToolbar();
            } else {
                hiddenMessageSet.clear(); saveHiddenMessageIds(); clearRoomMessages(); clearMessageSelection();
            }
            pendingDeleteKeys = null;
            closeDeleteModal();
            showGlassDialog({title:'Deleted for everyone', message:'चुने गए मैसेज Firebase से हटा दिए गए हैं।', confirmText:'ठीक है'});
        }).catch(error => {
            closeDeleteModal();
            showGlassDialog({title:'डिलीट नहीं हुआ', message:'Firebase से मैसेज डिलीट नहीं हो पाए: ' + error.message, confirmText:'ठीक है'});
        }).finally(() => {
            if (nextButton) { nextButton.disabled = false; nextButton.textContent = 'Next'; }
        });
    }

    // ------------------------------------------------------------------
    // Listen for Messages & Read Receipts
    // ------------------------------------------------------------------
    let messageRoomQuery = null;
    function bindMessageRoom() {
        if (messageRoomQuery) { messageRoomQuery.off(); messageRoomQuery = null; }
        if (!activePairId) return;
        const roomPath = currentMessagesPath();
        messageRoomQuery = db.ref(roomPath).limitToLast(100);
        const roomListenStartedAt = Date.now();
        messageRoomQuery.on('child_added', snapshot => {
            const data = snapshot.val();
            const key = snapshot.key;
            if (!isMessageHiddenOnThisDevice(key)) renderSingleMessage(data, key);
            // Only play for genuinely new incoming messages, not the room's old history.
            if (data && data.senderId !== myUserId && Number(data.timestamp || 0) >= roomListenStartedAt) {
                playChatTone('received');
            }
            if (data && data.senderId !== myUserId && !data.isSeen) {
                db.ref(roomPath + '/' + key).update({isSeen:true});
            }
        });
        messageRoomQuery.on('child_changed', snapshot => {
            const data = snapshot.val();
            const key = snapshot.key;
            const bubble = renderedMessages[key];
            if (!bubble) return;
            const status = bubble.querySelector('.message-status');
            if (status && data.senderId === myUserId) updateMessageTick(status, !!data.isSeen);
            const summary = bubble.querySelector('.message-reaction-summary');
            if (summary) updateReactionSummary(summary, data.reactions);
        });
        messageRoomQuery.on('child_removed', snapshot => {
            const key = snapshot.key;
            if (renderedMessages[key]) renderedMessages[key].remove();
            delete renderedMessages[key];
            selectedMessageKeys.delete(key);
            updateSelectionToolbar();
        });
    }

    function listenForMessages() {
        if (activePairId) bindMessageRoom();
    }



    function updateReactionSummary(element, reactions) {
        const counts = {};
        Object.values(reactions || {}).forEach(emoji => {
            if (typeof emoji === 'string') counts[emoji] = (counts[emoji] || 0) + 1;
        });
        element.textContent = Object.entries(counts).map(([emoji,count]) => emoji + (count > 1 ? ' ' + count : '')).join('  ');
    }

    function updateMessageTick(statusElement, isSeen) {
        statusElement.classList.toggle('double', isSeen);
        statusElement.innerHTML = isSeen ? '&#10003;&#10003;' : '&#10003;';
        statusElement.classList.remove('tick-animate');
        void statusElement.offsetWidth;
        statusElement.classList.add('tick-animate');
        statusElement.setAttribute('aria-label', isSeen ? 'Seen' : 'Sent');
    }

    listenForMessages();
    setupTypingIndicator();

    // ------------------------------------------------------------------
    // Render Message Bubbles
    // ------------------------------------------------------------------
    let activeMessageAction = null;
    function closeMessageActionPanel() {
        if (!activeMessageAction) return;
        const a=activeMessageAction;
        if (a.bubble) a.bubble.classList.remove('message-focus');
        if (a.backdrop) a.backdrop.remove();
        if (a.panel) a.panel.remove();
        activeMessageAction=null;
    }
    function openMessageActionPanel(bubble, data, key, isMe) {
        closeMessageActionPanel();
        const backdrop=document.createElement('div'); backdrop.id='message-action-backdrop';
        const panel=document.createElement('div'); panel.className='message-action-pop';
        chatApp.appendChild(backdrop);
        document.body.appendChild(panel);
        bubble.classList.add('message-focus');
        activeMessageAction={bubble,backdrop,panel};
        backdrop.addEventListener('click',closeMessageActionPanel);
        const addAction=(label,cls,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;if(cls)b.className=cls;b.addEventListener('click',e=>{e.stopPropagation();fn();});panel.appendChild(b);};
        const place=()=>{
            const r=bubble.getBoundingClientRect(), w=panel.offsetWidth||142, h=panel.offsetHeight||150;
            let left=isMe ? r.left-w-9 : r.right+9;
            if(left<8) left=Math.max(8,Math.min(window.innerWidth-w-8,r.right+9));
            if(left+w>window.innerWidth-8) left=Math.max(8,r.left-w-9);
            let top=Math.max(10,Math.min(window.innerHeight-h-10,r.top+(r.height-h)/2));
            panel.style.left=left+'px';panel.style.top=top+'px';
        };
        addAction('↩  Reply','',()=>{closeMessageActionPanel();setReplyTarget(data,key);});
        addAction('☺  Reaction','',()=>{
            panel.innerHTML='';panel.classList.add('reaction-picker');
            const popular=document.createElement('div');popular.className='reaction-picker-title';popular.textContent='TRENDING';panel.appendChild(popular);
            const popularGrid=document.createElement('div');popularGrid.className='reaction-emoji-grid';panel.appendChild(popularGrid);
            const allTitle=document.createElement('div');allTitle.className='reaction-picker-title';allTitle.textContent='ALL EMOJI';panel.appendChild(allTitle);
            const allGrid=document.createElement('div');allGrid.className='reaction-emoji-grid';panel.appendChild(allGrid);
            const top=['❤️','😂','🔥','👍','😍','🥰','🙏','😭','🤣','✨','👏','😎','💯','🥳'];
            const all=['😀','😃','😄','😁','😆','😅','😂','🤣','🥲','😊','😇','🙂','🙃','😉','😍','🥰','😘','😋','😎','🤩','🥳','😭','😢','😡','🤔','🤯','😴','🤗','🤝','🙏','👏','👍','👎','❤️','🧡','💛','💚','💙','💜','🖤','🤍','💔','🔥','✨','🎉','💯','💪','🌹','⭐','🙌','👌','🤌','😮','🥺','😱','🤫','🤭','🫡','🫶','💀','👀','🍀','☀️','🌈'];
            const choose=emoji=>{db.ref(currentMessagesPath()+'/'+key+'/reactions/'+myUserId).set(emoji).catch(error=>showGlassDialog({title:'रिएक्शन नहीं भेजा गया',message:'रिएक्शन सेव नहीं हो पाया: '+error.message,confirmText:'ठीक है'}));closeMessageActionPanel();};
            top.forEach(e=>{const b=document.createElement('button');b.type='button';b.textContent=e;b.addEventListener('click',()=>choose(e));popularGrid.appendChild(b);});
            all.forEach(e=>{const b=document.createElement('button');b.type='button';b.textContent=e;b.addEventListener('click',()=>choose(e));allGrid.appendChild(b);});
            place();
        });
        addAction('☑  Select','',()=>{ closeMessageActionPanel(); toggleMessageSelection(key); });
        addAction('🗑  Delete','action-delete',()=>{ closeMessageActionPanel(); openMessageDeleteChoice([key]); });
        place();
        window.addEventListener('resize',closeMessageActionPanel,{once:true});
    }

    function renderSingleMessage(data, key) {
        if (isMessageHiddenOnThisDevice(key)) return;
        if (data && data.effect) {
            runChatEffect(data.effect);
            return;
        }

        const isMe = data.senderId === myUserId;
        const bubble = document.createElement('div');
        bubble.className = `message-bubble ${isMe ? 'sent' : 'received'}`;
        if (data.isShake) bubble.classList.add('shake-message');
        bubble.id = `msg-${key}`;
        bubble.dataset.messageKey = key;

        let contentHtml = '';

        if (data.replyTo) {
            contentHtml += `<div class="reply-quote"><strong>Reply</strong><br>${escapeHTML(data.replyTo.text || 'Message')}</div>`;
        }

        if (data.image) {
            contentHtml += `<img class="message-image" alt="Image">`;
        }

        if (data.text) {
            if (data.isSecret) {
                contentHtml += `<div class="secret-content">${escapeHTML(data.text)}</div><button type="button" class="secret-reveal-btn">👁 टैप करके संदेश खोलें</button>`;
            } else {
                contentHtml += `<div>${escapeHTML(data.text)}</div>`;
            }
        }

        const timeStr = new Date(data.timestamp).toLocaleTimeString([], {
            hour: 'numeric', minute: '2-digit', hour12: true
        });
        const tickHtml = isMe
            ? `<span class="message-status" aria-label="${data.isSeen ? 'Seen' : 'Sent'}">${data.isSeen ? '&#10003;&#10003;' : '&#10003;'}</span>`
            : '';
        contentHtml += `<div class="message-time">${timeStr}${tickHtml}</div>`;

        bubble.innerHTML = contentHtml;
        const messageImage = bubble.querySelector('.message-image');
        if (messageImage && data.image) {
            messageImage.src = data.image;
            messageImage.alt = (data.image.startsWith('data:image/gif') || data.image.startsWith('data:image/webp')) ? 'Animated GIF or sticker' : 'Shared image';
            messageImage.addEventListener('click', () => {
                const preview = window.open('', '_blank');
                if (preview) {
                    preview.document.write('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#111;display:grid;place-items:center;min-height:100vh"><img style="max-width:100%;max-height:100vh;object-fit:contain" src="' + data.image + '"></body></html>');
                    preview.document.close();
                } else {
                    showGlassDialog({title:'प्रीव्यू नहीं खुला', message:'ब्राउज़र ने नया टैब खोलने से रोका।', confirmText:'ठीक है'});
                }
            });
        }

        const revealButton = bubble.querySelector('.secret-reveal-btn');
        if (revealButton) {
            revealButton.addEventListener('click', () => {
                const secretText = bubble.querySelector('.secret-content');
                if (secretText) secretText.classList.add('revealed');
                revealButton.remove();
            });
        }

        const reactionBar = document.createElement('div');
        reactionBar.className = 'message-reactions';
        const reactionSummary = document.createElement('span');
        reactionSummary.className = 'message-reaction-summary';
        reactionBar.appendChild(reactionSummary);
        bubble.appendChild(reactionBar);
        updateReactionSummary(reactionSummary, data.reactions);

        messagesContainer.appendChild(bubble);
        renderedMessages[key] = bubble;

        let pointerStartX = 0, pointerStartY = 0, longPressTimer = null, didLongPress = false;
        const clearLongPress = () => { if (longPressTimer) clearTimeout(longPressTimer); longPressTimer = null; };
        const showMessageActions = () => openMessageActionPanel(bubble, data, key, isMe);
        bubble.addEventListener('pointerdown', event => {
            if (selectedMessageKeys.size) return;
            if (event.target.closest('button')) return;
            pointerStartX = event.clientX; pointerStartY = event.clientY; didLongPress = false;
            clearLongPress();
            longPressTimer = setTimeout(() => { didLongPress = true; showMessageActions(); }, 520);
        });
        bubble.addEventListener('pointermove', event => {
            if (Math.abs(event.clientX-pointerStartX)>12 || Math.abs(event.clientY-pointerStartY)>12) clearLongPress();
        });
        bubble.addEventListener('pointerup', event => {
            clearLongPress();
            if (selectedMessageKeys.size) { toggleMessageSelection(key); return; }
            const dx=event.clientX-pointerStartX, dy=Math.abs(event.clientY-pointerStartY);
            if (!didLongPress && !isMe && dx>42 && dy<70) {
                bubble.classList.add('reply-hint'); setReplyTarget(data,key);
                setTimeout(()=>bubble.classList.remove('reply-hint'),350);
            }
        });
        bubble.addEventListener('pointercancel', clearLongPress);
        bubble.addEventListener('contextmenu', event => { event.preventDefault(); if (selectedMessageKeys.size) toggleMessageSelection(key); else showMessageActions(); });

        const ownStatus = bubble.querySelector('.message-status');
        if (ownStatus) updateMessageTick(ownStatus, !!data.isSeen);
        scrollToBottom();
    }


    // ------------------------------------------------------------------
    // Still-photo upload (GIF/Sticker support removed in V6)
    // ------------------------------------------------------------------
    const MAX_CHAT_IMAGE_BYTES = 5 * 1024 * 1024; // Keep RTDB message payload comfortably below its write limit.

    function handleImageUpload(event) {
        const file = event.target.files && event.target.files[0];
        if (!file) return;
        processChatMediaFile(file);
        event.target.value = '';
    }

    function processChatMediaFile(file) {
        if (file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif') || file.type === 'image/webp') {
            showGlassDialog({title:'GIF सपोर्ट बंद है', message:'V6 में GIF/Sticker भेजने का विकल्प हटाया गया है। केवल सामान्य फोटो भेजें।', confirmText:'ठीक है'});
            return;
        }
        if (!file.type || !file.type.startsWith('image/')) {
            showGlassDialog({title:'फाइल सपोर्ट नहीं है', message:'कृपया सामान्य फोटो चुनें।', confirmText:'ठीक है'});
            return;
        }
        if (file.size > MAX_CHAT_IMAGE_BYTES) {
            showGlassDialog({
                title:'फाइल बहुत बड़ी है',
                message:'इस चैट में अभी 5 MB तक की फोटो भेजी जा सकती है। कृपया छोटी फोटो चुनें।',
                confirmText:'ठीक है'
            });
            return;
        }

        if (file.type === 'image/png') {
            // Preserve PNG transparency for ordinary still images.
            readFileAsDataURL(file).then(dataUrl => sendMessage(dataUrl)).catch(() => {
                showGlassDialog({title:'फाइल पढ़ी नहीं जा सकी', message:'इस फोटो को पढ़ने में समस्या आई। कृपया फिर कोशिश करें।', confirmText:'ठीक है'});
            });
            return;
        }

        compressImage(file).then(dataUrl => sendMessage(dataUrl)).catch(() => {
            // If compression fails, preserve the original file when it still fits the size limit.
            readFileAsDataURL(file).then(dataUrl => sendMessage(dataUrl)).catch(() => {
                showGlassDialog({title:'फोटो नहीं भेजी गई', message:'फोटो प्रोसेस नहीं हो पाई। कृपया दूसरी फोटो चुनें।', confirmText:'ठीक है'});
            });
        });
    }

    function readFileAsDataURL(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error || new Error('File read failed'));
            reader.readAsDataURL(file);
        });
    }

    function compressImage(file) {
        return readFileAsDataURL(file).then(source => new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = function () {
                try {
                    let width = img.naturalWidth || img.width;
                    let height = img.naturalHeight || img.height;
                    const maxResolution = 1200;
                    const scale = Math.min(1, maxResolution / Math.max(width, height));
                    width = Math.max(1, Math.round(width * scale));
                    height = Math.max(1, Math.round(height * scale));
                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) return reject(new Error('Canvas unavailable'));
                    ctx.drawImage(img, 0, 0, width, height);
                    let quality = 0.82;
                    let dataUrl = canvas.toDataURL('image/jpeg', quality);
                    while (dataUrl.length > 950000 && quality > 0.25) {
                        quality -= 0.08;
                        dataUrl = canvas.toDataURL('image/jpeg', quality);
                    }
                    resolve(dataUrl);
                } catch (error) { reject(error); }
            };
            img.onerror = () => reject(new Error('Image decode failed'));
            img.src = source;
        }));
    }

    // V6 intentionally removes keyboard GIF/sticker paste handling.

