/* Version 20 local-only profile and appearance settings */
(function initPersonalAppearance(){
 const $ = id => document.getElementById(id);
 const legacyKeys = {name:'rc_chat_local_name_v1',photo:'rc_chat_local_dp_v1',bg:'rc_chat_local_bg_v1',bubble:'rc_chat_local_bubble_v1'};
 const defaults = {name:'Your chat',photo:'',bg:'0',bubble:'0'};
 let keys = {...legacyKeys};
 const state = {};
 function loadPairState(pairId, migrateLegacy=false){
   const safeId=String(pairId||'default').replace(/[^a-zA-Z0-9_-]/g,'_');
   keys={name:`rc_chat_pair_${safeId}_name_v1`,photo:`rc_chat_pair_${safeId}_dp_v1`,bg:`rc_chat_pair_${safeId}_bg_v1`,bubble:`rc_chat_pair_${safeId}_bubble_v1`};
   Object.keys(keys).forEach(k=>{
     try {
       let value=localStorage.getItem(keys[k]);
       if(value===null && migrateLegacy){value=localStorage.getItem(legacyKeys[k]);if(value!==null)localStorage.setItem(keys[k],value);}
       state[k]=value ?? defaults[k];
     } catch(_){state[k]=defaults[k];}
   });
 }
 loadPairState('default', false);
 const backgrounds = [
  {name:'Original dots',css:'radial-gradient(circle at 1px 1px,rgba(112,126,166,.10) 1px,transparent 0) 0 0/22px 22px,linear-gradient(180deg,#f5f7fc,#f0f3fa)'},
  {name:'Soft lavender',css:'radial-gradient(ellipse at 15% 10%,#e5ddff 0,transparent 48%),linear-gradient(145deg,#f7f5ff,#eeeaff)'},
  {name:'Ocean mist',css:'radial-gradient(circle at 85% 15%,#c9f0f0 0,transparent 42%),linear-gradient(145deg,#f0fbfc,#e5f2f7)'},
  {name:'Warm sand',css:'radial-gradient(circle at 10% 15%,#f7e4c8 0,transparent 45%),linear-gradient(145deg,#fffaf1,#f7efe2)'},
  {name:'Mint paper',css:'radial-gradient(circle at 1px 1px,#b8dfd0 1px,transparent 1.5px) 0 0/24px 24px,linear-gradient(145deg,#f1fbf6,#e6f4ed)'},
  {name:'Midnight blue',css:'radial-gradient(circle at 1px 1px,#34496b 1px,transparent 1.5px) 0 0/24px 24px,linear-gradient(145deg,#18263e,#243653)'},
  {name:'Rose gradient',css:'radial-gradient(ellipse at 90% 5%,#ffd8e5 0,transparent 48%),linear-gradient(145deg,#fff5f8,#f8eaf0)'},
  {name:'Graphite',css:'radial-gradient(circle at 1px 1px,#c5cbd5 1px,transparent 1.5px) 0 0/24px 24px,linear-gradient(145deg,#f2f4f7,#e4e8ee)'},
  {name:'Aurora',css:'radial-gradient(ellipse at 10% 0%,#d8e8ff 0,transparent 42%),radial-gradient(ellipse at 90% 100%,#d8f4e8 0,transparent 45%),linear-gradient(145deg,#f4f8ff,#edf8f4)'},
  {name:'Peach glow',css:'radial-gradient(ellipse at 85% 10%,#ffe0c8 0,transparent 46%),linear-gradient(145deg,#fff8f1,#fceee5)'}
 ];
 const bubbles = [
  {name:'Royal blue',bg:'linear-gradient(135deg,#527cf4,#315bd7)',fg:'#fff'},
  {name:'Teal',bg:'linear-gradient(135deg,#21b6a8,#078477)',fg:'#fff'},
  {name:'Emerald',bg:'linear-gradient(135deg,#36b879,#168653)',fg:'#fff'},
  {name:'Violet',bg:'linear-gradient(135deg,#9870ed,#7046ca)',fg:'#fff'},
  {name:'Rose',bg:'linear-gradient(135deg,#f17c9c,#d94e78)',fg:'#fff'},
  {name:'Amber',bg:'linear-gradient(135deg,#f2b84b,#d88a22)',fg:'#30220b'},
  {name:'Sky',bg:'linear-gradient(135deg,#64b9f5,#348bd5)',fg:'#fff'},
  {name:'Slate',bg:'linear-gradient(135deg,#64748b,#475569)',fg:'#fff'},
  {name:'Indigo',bg:'linear-gradient(135deg,#6573d9,#414eae)',fg:'#fff'},
  {name:'Aqua',bg:'linear-gradient(135deg,#45c4cf,#1596a8)',fg:'#07333a'}
 ];
 const app=$('chat-app'), avatar=$('profile-avatar'), nameEl=$('profile-name');
 function persist(k,v){state[k]=v;try{localStorage.setItem(keys[k],v)}catch(_){}}
 function renderProfile(){const displayName=(state.name||'Your chat').trim()||'Your chat';const initial=displayName.charAt(0).toUpperCase()||'Y';nameEl.textContent=displayName;avatar.textContent=state.photo?'':initial;avatar.style.backgroundImage=state.photo?`url("${state.photo}")`:'';avatar.setAttribute('aria-label',displayName+' की प्रोफाइल फोटो');}
 function applyBg(){const item=backgrounds[Math.max(0,Math.min(9,Number(state.bg)||0))];$('messages-container').style.background=item.css;$('messages-container').style.backgroundColor='transparent';}
 function applyBubble(){const item=bubbles[Math.max(0,Math.min(9,Number(state.bubble)||0))];app.style.setProperty('--my-bubble',item.bg);app.style.setProperty('--my-bubble-text',item.fg);}
 renderProfile();applyBg();applyBubble();
 const file=document.createElement('input');file.type='file';file.accept='image/*';file.hidden=true;document.body.appendChild(file);
 // Short tap on the avatar opens the photo picker; a 3-second hold opens settings.
 let avatarHoldTimer=null, avatarHoldFired=false, suppressAvatarClick=false;
 const cancelAvatarHold=()=>{if(avatarHoldTimer){clearTimeout(avatarHoldTimer);avatarHoldTimer=null;}};
 avatar.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;avatarHoldFired=false;cancelAvatarHold();avatarHoldTimer=setTimeout(()=>{avatarHoldFired=true;suppressAvatarClick=true;openProfileSettings();},3000);});
 ['pointerup','pointercancel','pointerleave'].forEach(ev=>avatar.addEventListener(ev,cancelAvatarHold));
 avatar.addEventListener('click',e=>{if(avatarHoldFired||suppressAvatarClick){e.preventDefault();e.stopPropagation();avatarHoldFired=false;suppressAvatarClick=false;return;}file.click();});
 file.addEventListener('change',()=>{const f=file.files&&file.files[0];if(!f)return;if(!f.type.startsWith('image/')){file.value='';return;}if(f.size>5*1024*1024){alert('कृपया 5 MB से छोटी फोटो चुनें।');file.value='';return;}const reader=new FileReader();reader.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');const side=256;c.width=side;c.height=side;const ctx=c.getContext('2d');const scale=Math.max(side/im.width,side/im.height);const w=im.width*scale,h=im.height*scale;ctx.drawImage(im,(side-w)/2,(side-h)/2,w,h);const data=c.toDataURL('image/jpeg',.82);persist('photo',data);renderProfile();if(typeof renderEditAvatar==='function')renderEditAvatar();};im.onerror=()=>alert('इस फोटो को खोला नहीं जा सका।');im.src=reader.result;};reader.onerror=()=>alert('फोटो पढ़ने में समस्या हुई।');reader.readAsDataURL(f);file.value='';});
 const overlay=document.createElement('div');overlay.className='profile-settings-overlay';overlay.id='profile-settings-overlay';overlay.innerHTML=`<div class="profile-settings-card" role="dialog" aria-modal="true" aria-label="Profile and appearance settings"><div class="profile-settings-top"><h3>Edit profile</h3><button class="profile-settings-close" type="button" aria-label="Close">×</button></div><div class="profile-edit-row"><button class="profile-edit-avatar" id="profile-edit-avatar" type="button" aria-label="Choose profile photo">Y</button><div class="profile-edit-details"><label for="profile-name-input">Your chat name</label><input id="profile-name-input" type="text" maxlength="32" autocomplete="off" placeholder="अपना नाम लिखें"><div class="profile-edit-photo">फोटो बदलने के लिए गोल लोगो पर टैप करें</div></div></div><div class="profile-setting-grid"><button class="profile-setting-tile" type="button" data-panel="background"><span class="tile-icon">🎨</span><span>Background</span></button><button class="profile-setting-tile" type="button" data-panel="bubble"><span class="tile-icon">💬</span><span>Message bubble</span></button><button class="profile-setting-tile" type="button" id="dark-mode-toggle" aria-pressed="false"><span class="tile-icon">🌙</span><span>Dark mode</span></button><button class="profile-setting-tile" type="button" data-panel="sound"><span class="tile-icon">🔊</span><span>Sound Setup</span></button><button class="profile-setting-tile" type="button" data-panel="security"><span class="tile-icon">🔐</span><span>Security</span></button><button class="profile-setting-tile placeholder" type="button" disabled aria-hidden="true"><span class="tile-icon"></span><span></span></button><button class="profile-setting-tile placeholder" type="button" disabled aria-hidden="true"><span class="tile-icon"></span><span></span></button><button class="profile-setting-tile placeholder" type="button" disabled aria-hidden="true"><span class="tile-icon"></span><span></span></button><button class="profile-setting-tile placeholder" type="button" disabled aria-hidden="true"><span class="tile-icon"></span><span></span></button><button class="profile-setting-tile placeholder" type="button" disabled aria-hidden="true"><span class="tile-icon"></span><span></span></button><button class="profile-setting-tile placeholder" type="button" disabled aria-hidden="true"><span class="tile-icon"></span><span></span></button></div><section class="appearance-section" id="background-options"><h4>Choose chat background</h4><div class="appearance-options" id="background-list"></div></section><section class="appearance-section" id="bubble-options"><h4>Choose message bubble colour</h4><div class="appearance-options" id="bubble-list"></div></section><section class="appearance-section sound-settings-section" id="sound-options"><h4>Sound Setup</h4><p class="sound-settings-hint">हर साउंड को अपनी पसंद से ON या OFF करें। ये सेटिंग इसी डिवाइस और ब्राउज़र में सेव रहेगी।</p><div id="sound-settings-list"></div></section><section class="appearance-section security-settings-section" id="security-options"><h4>Security & Privacy</h4><p class="security-settings-note">Secret Code के बाद चैट खोलने के लिए अतिरिक्त लॉक चुनें। Personal PIN इस ऐप का अपना PIN होगा, फोन के PIN से अलग।</p><div class="security-setting-row"><div><strong>Personal PIN</strong><small id="security-pin-status">Not enabled</small></div><button type="button" id="security-pin-action" class="sound-toggle">Set PIN</button></div><div class="security-setting-row"><div><strong>Fingerprint / Face</strong><small id="security-bio-status">Checking device support…</small></div><button type="button" id="security-bio-action" class="sound-toggle">OFF</button></div><div class="security-setting-row"><div><strong>Screenshot, Screen Recording & Recent Apps Preview</strong><small id="security-capture-status">ON — तीनों सुरक्षित</small></div><button type="button" id="security-capture-action" class="sound-toggle">ON</button></div><div class="security-setting-row"><div><strong>Return to Badge Search on Home</strong><small id="security-home-status">ON — Home पर Search स्क्रीन खुलेगी</small></div><button type="button" id="security-home-action" class="sound-toggle">ON</button></div><div class="security-setting-row"><div><strong>Resume पर Fingerprint Lock</strong><small id="security-resume-bio-status">OFF — Resume Fingerprint Lock बंद</small></div><button type="button" id="security-resume-bio-action" class="sound-toggle">OFF</button></div><div class="security-setting-row"><div><strong>Notes Gesture</strong><small id="security-gesture-status">Not configured</small></div><button type="button" id="security-gesture-action" class="sound-toggle">Set Gesture</button></div><p class="security-settings-note">Resume Fingerprint Lock चालू करने के लिए पहले Home Return बंद और Fingerprint / Face चालू करें। दोनों Return विकल्प एक साथ ON नहीं हो सकते।</p><p class="security-settings-note">Notes Gesture Notes स्क्रीन के नोट्स क्षेत्र में अपना Gesture बनाएँ। सही Gesture मिलने पर मौजूदा Security सेटिंग लागू होगी: Biometric ON हो तो Biometric, अन्यथा Personal PIN ON हो तो PIN। दोनों OFF हों तो चैट सीधे खुलेगी। Gesture स्वयं सुरक्षा लॉक नहीं है।</p></section></div>`;
 document.body.appendChild(overlay);
 const soundItems=[
  {key:'rc_chat_sound_sent_v1',name:'Message Sent Sound',desc:'मैसेज सफलतापूर्वक भेजने पर'},
  {key:'rc_chat_sound_room_v1',name:'Room Entry Sound',desc:'चैट रूम में प्रवेश करने पर'},
  {key:'rc_chat_sound_received_v1',name:'New Message Sound',desc:'दूसरी तरफ से नया मैसेज आने पर'}
 ];
 const soundList=overlay.querySelector('#sound-settings-list');
 soundItems.forEach(item=>{
  const row=document.createElement('div');row.className='sound-setting-row';
  const details=document.createElement('div');details.className='sound-setting-details';
  const title=document.createElement('strong');title.textContent=item.name;
  const desc=document.createElement('span');desc.textContent=item.desc;
  details.append(title,desc);
  const toggle=document.createElement('button');toggle.type='button';toggle.className='sound-toggle';
  const readEnabled=()=>{try{return localStorage.getItem(item.key)!=='0'}catch(_){return true}};
  const paint=()=>{const on=readEnabled();toggle.textContent=on?'ON':'OFF';toggle.classList.toggle('is-on',on);toggle.setAttribute('aria-pressed',on?'true':'false');};
  toggle.addEventListener('click',()=>{try{localStorage.setItem(item.key,readEnabled()?'0':'1')}catch(_){}paint();});
  row.append(details,toggle);soundList.appendChild(row);paint();
 });


 // ------------------------------------------------------------------
 // Local security preferences: personal PIN + FreeWebToApk native biometrics.
 // The pair/secret code remains unchanged; this is an additional local gate.
 // ------------------------------------------------------------------
 const SEC = { pinOn:'rc_chat_security_pin_on_v1', pinSalt:'rc_chat_security_pin_salt_v1', pinHash:'rc_chat_security_pin_hash_v1', bioOn:'rc_chat_security_bio_on_v1', fails:'rc_chat_security_pin_fails_v1', lockUntil:'rc_chat_security_pin_lock_until_v1' };
 const pinStatus=$('security-pin-status'), pinAction=$('security-pin-action');
 const bioStatus=$('security-bio-status'), bioAction=$('security-bio-action');
 const CAPTURE_KEY='rc_chat_capture_protection_v1';
 const HOME_RETURN_KEY='rc_chat_home_return_v1';
 const RESUME_BIO_KEY='rc_chat_resume_bio_lock_v1';
 const preferenceEnabled=key=>{try{return localStorage.getItem(key)!=='0'}catch(_){return true}};
 const setPreference=(key,on)=>{try{localStorage.setItem(key,on?'1':'0')}catch(_){}};
 const captureStatus=$('security-capture-status'), captureAction=$('security-capture-action');
 const homeStatus=$('security-home-status'), homeAction=$('security-home-action');
 const resumeBioStatus=$('security-resume-bio-status'), resumeBioAction=$('security-resume-bio-action');
 function paintPreference(key,status,action,onText,offText){
   if(!status||!action)return;
   const on=preferenceEnabled(key);
   status.textContent=on?onText:offText;
   action.textContent=on?'ON':'OFF';
   action.classList.toggle('is-on',on);
   action.setAttribute('aria-pressed',on?'true':'false');
 }
 function paintPrivacyPreferences(){
   paintPreference(CAPTURE_KEY,captureStatus,captureAction,'ON — तीनों सुरक्षित','OFF — तीनों सुरक्षा बंद');
   const homeOn=preferenceEnabled(HOME_RETURN_KEY);
   const resumeOn=(localStorage.getItem(RESUME_BIO_KEY)==='1') && !homeOn;
   if(homeStatus&&homeAction){homeStatus.textContent=homeOn?'ON — Home पर Search स्क्रीन खुलेगी':'OFF — चैट वहीं रहेगी';homeAction.textContent=homeOn?'ON':'OFF';homeAction.classList.toggle('is-on',homeOn);homeAction.setAttribute('aria-pressed',homeOn?'true':'false');}
   if(resumeBioStatus&&resumeBioAction){resumeBioStatus.textContent=resumeOn?'ON — लौटने पर Fingerprint अनिवार्य':'OFF — Resume Fingerprint Lock बंद';resumeBioAction.textContent=resumeOn?'ON':'OFF';resumeBioAction.classList.toggle('is-on',resumeOn);resumeBioAction.setAttribute('aria-pressed',resumeOn?'true':'false');resumeBioAction.disabled=homeOn;}
 }
 if(captureAction)captureAction.addEventListener('click',()=>{setPreference(CAPTURE_KEY,!preferenceEnabled(CAPTURE_KEY));paintPrivacyPreferences();});
 if(homeAction)homeAction.addEventListener('click',()=>{const next=!preferenceEnabled(HOME_RETURN_KEY);setPreference(HOME_RETURN_KEY,next);if(next)setPreference(RESUME_BIO_KEY,false);paintPrivacyPreferences();});
 if(resumeBioAction)resumeBioAction.addEventListener('click',()=>{if(preferenceEnabled(HOME_RETURN_KEY))return;if(!bioEnabled()){alert('पहले Fingerprint / Face विकल्प ON करें।');return;}const next=!(localStorage.getItem(RESUME_BIO_KEY)==='1');setPreference(RESUME_BIO_KEY,next);paintPrivacyPreferences();});
 paintPrivacyPreferences();

 const secRead=k=>{try{return localStorage.getItem(k)}catch(_){return null}};
 const secWrite=(k,v)=>{try{localStorage.setItem(k,v);return true}catch(_){return false}};
 const secRemove=k=>{try{localStorage.removeItem(k)}catch(_){}};
 const pinEnabled=()=>secRead(SEC.pinOn)==='1' && !!secRead(SEC.pinHash) && !!secRead(SEC.pinSalt);
 window.isPersonalPinEnabled=pinEnabled;
 const bioEnabled=()=>secRead(SEC.bioOn)==='1';
 const toHex=buf=>Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
 async function hashPersonalPin(pin,saltHex){
   if(!window.crypto || !crypto.subtle) throw new Error('secure_crypto_unavailable');
   const salt=saltHex?new Uint8Array(saltHex.match(/.{1,2}/g).map(x=>parseInt(x,16))):crypto.getRandomValues(new Uint8Array(16));
   const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
   const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:160000,hash:'SHA-256'},material,256);
   return {salt:toHex(salt),hash:toHex(bits)};
 }
 async function askPin(title,message){
   if(typeof window.showGlassDialog!=='function') return null;
   let value=null;
   const ok=await window.showGlassDialog({title,message,inputMode:true,inputType:'password',inputPlaceholder:'4 से 8 अंकों का PIN',confirmText:'Continue',cancelText:'Cancel',showCancel:true,onConfirm:v=>{value=String(v||'').trim();}});
   return ok ? value : null;
 }
 async function verifyPersonalPin(pin){
   const until=Number(secRead(SEC.lockUntil)||0);
   if(Date.now()<until) return {ok:false,locked:true,wait:Math.ceil((until-Date.now())/1000)};
   try{
     const result=await hashPersonalPin(pin,secRead(SEC.pinSalt));
     if(result.hash===secRead(SEC.pinHash)){
       secWrite(SEC.fails,'0');secWrite(SEC.lockUntil,'0');return {ok:true};
     }
   }catch(_){return {ok:false,unavailable:true};}
   const fails=Number(secRead(SEC.fails)||0)+1;secWrite(SEC.fails,String(fails));
   if(fails>=5){secWrite(SEC.fails,'0');secWrite(SEC.lockUntil,String(Date.now()+30000));}
   return {ok:false};
 }
 async function setupOrChangePin(){
   if(pinEnabled()){
     const old=await askPin('Verify current PIN','PIN बदलने से पहले अपना वर्तमान PIN डालें।');
     if(old===null)return;
     const checked=await verifyPersonalPin(old);
     if(!checked.ok){alert(checked.locked?'बहुत प्रयास हुए। '+checked.wait+' सेकंड बाद कोशिश करें।':'वर्तमान PIN सही नहीं है।');return;}
   }
   const first=await askPin('Set Personal PIN','अपना नया 4 से 8 अंकों का PIN बनाएँ।');
   if(first===null)return;
   if(!/^\d{4,8}$/.test(first)){alert('PIN में 4 से 8 अंक होने चाहिए।');return;}
   const second=await askPin('Confirm Personal PIN','वही PIN दोबारा डालें।');
   if(second===null)return;
   if(first!==second){alert('दोनों PIN मेल नहीं खाते। फिर से कोशिश करें।');return;}
   try{
     const result=await hashPersonalPin(first);
     if(!secWrite(SEC.pinSalt,result.salt)||!secWrite(SEC.pinHash,result.hash)||!secWrite(SEC.pinOn,'1')) throw new Error('storage');
     secWrite(SEC.fails,'0');secWrite(SEC.lockUntil,'0');paintSecurity();alert('Personal PIN सफलतापूर्वक सेट हो गया।');
   }catch(_){alert('इस WebView में सुरक्षित PIN सेटअप उपलब्ध नहीं है। HTTPS पर ऐप दोबारा खोलकर कोशिश करें।');}
 }
 async function disablePin(){
   const entered=await askPin('Verify Personal PIN','PIN बंद करने के लिए वर्तमान PIN डालें।');
   if(entered===null)return;
   const result=await verifyPersonalPin(entered);
   if(!result.ok){alert(result.locked?'बहुत प्रयास हुए। '+result.wait+' सेकंड बाद कोशिश करें।':'PIN सही नहीं है।');return;}
   secRemove(SEC.pinOn);secRemove(SEC.pinHash);secRemove(SEC.pinSalt);secRemove(SEC.fails);secRemove(SEC.lockUntil);paintSecurity();alert('Personal PIN बंद कर दिया गया।');
 }
 function nativeBiometricAvailable(){
   try{return !!(window.WebToApk && typeof window.WebToApk.isBiometricAvailable==='function' && window.WebToApk.isBiometricAvailable()==='available');}catch(_){return false;}
 }
 function nativeBiometricAuth(){
   return new Promise(resolve=>{
     const bridge=window.WebToApk;
     if(!bridge || typeof bridge.authenticateBiometricEx!=='function'){resolve({ok:false,error:'not_in_app'});return;}
     const id='rc_unlock_'+Date.now()+'_'+Math.random().toString(36).slice(2);
     window.__webToApkAuth=window.__webToApkAuth||{};
     let settled=false;
     const finish=result=>{
       if(settled)return;
       settled=true;
       clearTimeout(timeout);
       delete window.__webToApkAuth[id];
       resolve(result);
     };
     const timeout=setTimeout(()=>finish({ok:false,error:'timeout'}),45000);
     window.__webToApkAuth[id]=json=>{
       try{finish(JSON.parse(json));}
       catch(_){finish({ok:false,error:'bad_response'});}
     };
     try{
       bridge.authenticateBiometricEx(id,JSON.stringify({title:'Unlock Private Chat',subtitle:'Fingerprint या Face से पहचान सत्यापित करें',negativeButtonText:'Cancel',strong:false}));
     }catch(_){finish({ok:false,error:'bridge_error'});}
   });
 }
 async function requestPinUnlock(){
   if(!pinEnabled())return false;
   const entered=await askPin('Enter Personal PIN','Private Chat खोलने के लिए अपना Personal PIN डालें।');
   if(entered===null)return false;
   const result=await verifyPersonalPin(entered);
   if(result.ok)return true;
   if(result.locked)alert('बहुत गलत प्रयास हुए। '+result.wait+' सेकंड बाद फिर कोशिश करें।');
   else if(result.unavailable)alert('PIN verification इस डिवाइस पर उपलब्ध नहीं है।');
   else alert('गलत Personal PIN।');
   return false;
 }
 window.authorizeResumeBiometric=async function(){
   if(!bioEnabled()){alert('Resume Fingerprint Lock के लिए Fingerprint / Face विकल्प ON होना जरूरी है।');return false;}
   const result=await nativeBiometricAuth();
   if(result&&result.ok)return true;
   if(result&&result.error==='timeout')alert('Fingerprint सत्यापन का समय पूरा हो गया। ऐप अभी लॉक रहेगा; दोबारा खोलकर कोशिश करें।');
   else if(result&&['cancelled','user_canceled'].includes(result.error)){}
   else if(result&&result.error==='not_in_app')alert('Fingerprint केवल FreeWebToApk APK में उपलब्ध होगा।');
   else alert('Fingerprint सत्यापन पूरा नहीं हुआ। चैट अभी लॉक रहेगी।');
   return false;
 };
 window.authorizePairEntry=async function(){
   const pin=pinEnabled(),bio=bioEnabled();
   if(!pin&&!bio)return true;
   if(bio){
     const result=await nativeBiometricAuth();
     if(result && result.ok)return true;
     // When biometric is enabled, entry is biometric-only. Personal PIN is not a fallback.
     if(result && result.error==='not_in_app')alert('Fingerprint केवल FreeWebToApk से बने APK में और Fingerprint विकल्प ON होने पर चलेगा।');
     else if(result && result.error==='none_enrolled')alert('फोन की Settings में Fingerprint या Face Unlock पहले सेट करें।');
     else if(result && result.error==='permission_missing')alert('APK बनाते समय FreeWebToApk में Fingerprint विकल्प ON करें।');
     else if(result && result.error==='timeout')alert('Fingerprint सत्यापन का समय पूरा हो गया। दोबारा कोशिश करें।');
     else if(!result || !['cancelled','user_canceled','not_in_app','none_enrolled','permission_missing'].includes(result.error))alert('Fingerprint सत्यापन पूरा नहीं हुआ। फिर कोशिश करें।');
     return false;
   }
   return await requestPinUnlock();
 };
 // ------------------------------------------------------------------
 // Custom notes gesture: approximate, size-independent multi-stroke matching.
 // Gesture is a shortcut only; the existing PIN/Biometric authorization remains the actual gate.
 const GESTURE_KEY='rc_chat_notes_gesture_v1';
 const gestureStatus=$('security-gesture-status'), gestureAction=$('security-gesture-action');
 const readGesture=()=>{try{return JSON.parse(localStorage.getItem(GESTURE_KEY)||'null')}catch(_){return null}};
 const writeGesture=value=>{try{localStorage.setItem(GESTURE_KEY,JSON.stringify(value));return true}catch(_){return false}};
 const removeGesture=()=>{try{localStorage.removeItem(GESTURE_KEY)}catch(_){}};
 function normalizeGesture(strokes,samplesPerStroke=24){
   if(!Array.isArray(strokes)||!strokes.length)return null;
   const clean=strokes.map(stroke=>(stroke||[]).map(p=>({x:Number(p.x),y:Number(p.y)})).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))).filter(stroke=>stroke.length>=2);
   if(!clean.length||clean.length>4)return null;
   const all=clean.flat();const minX=Math.min(...all.map(p=>p.x)),maxX=Math.max(...all.map(p=>p.x));
   const minY=Math.min(...all.map(p=>p.y)),maxY=Math.max(...all.map(p=>p.y));
   const size=Math.max(maxX-minX,maxY-minY);if(size<28)return null;
   const cx=(minX+maxX)/2,cy=(minY+maxY)/2;const result=[];
   for(const stroke of clean){
     let total=0;const cumulative=[0];
     for(let i=1;i<stroke.length;i++){total+=Math.hypot(stroke[i].x-stroke[i-1].x,stroke[i].y-stroke[i-1].y);cumulative.push(total)}
     if(total<8)return null;
     const sampled=[];let seg=1;
     for(let n=0;n<samplesPerStroke;n++){
       const target=total*n/(samplesPerStroke-1);
       while(seg<cumulative.length-1&&cumulative[seg]<target)seg++;
       const before=cumulative[seg-1],after=cumulative[seg],t=after>before?(target-before)/(after-before):0;
       const x=stroke[seg-1].x+(stroke[seg].x-stroke[seg-1].x)*t;
       const y=stroke[seg-1].y+(stroke[seg].y-stroke[seg-1].y)*t;
       sampled.push({x:(x-cx)/size,y:(y-cy)/size});
     }
     result.push(sampled);
   }
   return result;
 }
 function gestureDistance(a,b){
   if(!a||!b||a.length!==b.length)return Infinity;
   let sum=0,count=0;for(let s=0;s<a.length;s++){if(a[s].length!==b[s].length)return Infinity;for(let i=0;i<a[s].length;i++){sum+=Math.hypot(a[s][i].x-b[s][i].x,a[s][i].y-b[s][i].y);count++;}}
   return count?sum/count:Infinity;
 }
 function gestureMatches(strokes){
   const saved=readGesture();if(!saved||!Array.isArray(saved.templates))return false;
   const candidate=normalizeGesture(strokes);if(!candidate)return false;
   return saved.templates.some(template=>gestureDistance(candidate,template)<=0.195);
 }
 window.matchNotesGesture=gestureMatches;
 window.hasNotesGesture=()=>!!readGesture();
 let gestureDialog=null,gestureCanvas=null,gestureCtx=null,gestureStrokes=[],gestureCurrentStroke=null,gestureSamples=[];
 function closeGestureDialog(){if(gestureDialog){gestureDialog.remove();gestureDialog=null;}gestureCanvas=null;gestureCtx=null;gestureStrokes=[];gestureCurrentStroke=null;gestureSamples=[];}
 function drawGesturePreview(){
   if(!gestureCtx||!gestureCanvas)return;const w=gestureCanvas.width,h=gestureCanvas.height;gestureCtx.clearRect(0,0,w,h);gestureCtx.fillStyle='#f7f9ff';gestureCtx.fillRect(0,0,w,h);gestureCtx.strokeStyle='#dce3f1';gestureCtx.lineWidth=1;gestureCtx.setLineDash([5,5]);gestureCtx.strokeRect(12,12,w-24,h-24);gestureCtx.setLineDash([]);
   [...gestureStrokes,...(gestureCurrentStroke?[gestureCurrentStroke]:[])].forEach(stroke=>{if(!stroke.length)return;gestureCtx.beginPath();gestureCtx.moveTo(stroke[0].x,stroke[0].y);stroke.slice(1).forEach(p=>gestureCtx.lineTo(p.x,p.y));gestureCtx.strokeStyle='#4e5bd5';gestureCtx.lineWidth=7;gestureCtx.lineCap='round';gestureCtx.lineJoin='round';gestureCtx.stroke();});
 }
 function openGestureSetup(){
   closeGestureDialog();const saved=readGesture();let stage=0;
   gestureDialog=document.createElement('div');gestureDialog.className='gesture-setup-overlay';gestureDialog.innerHTML=`<div class="gesture-setup-card" role="dialog" aria-modal="true" aria-labelledby="gesture-setup-title"><div class="gesture-setup-head"><h3 id="gesture-setup-title">Set Notes Gesture</h3><button type="button" class="gesture-setup-close" aria-label="Close">×</button></div><p class="gesture-setup-instruction" id="gesture-setup-instruction">अपना चुना हुआ अक्षर या निशान बनाएँ। जरूरत हो तो एक से अधिक स्ट्रोक में उंगली उठा सकते हैं।</p><canvas class="gesture-draw-canvas" width="720" height="360" aria-label="Draw your gesture"></canvas><div class="gesture-setup-status" id="gesture-setup-status">पहली ड्रॉइंग</div><div class="gesture-setup-actions"><button type="button" class="gesture-clear-btn">Clear</button><button type="button" class="gesture-next-btn">Use this drawing</button></div><div class="gesture-delete-wrap"><button type="button" class="gesture-delete-btn" ${saved?'':'hidden'}>Delete saved gesture</button></div></div>`;
   document.body.appendChild(gestureDialog);gestureCanvas=gestureDialog.querySelector('canvas');gestureCtx=gestureCanvas.getContext('2d');drawGesturePreview();
   const status=gestureDialog.querySelector('#gesture-setup-status'),instruction=gestureDialog.querySelector('#gesture-setup-instruction'),next=gestureDialog.querySelector('.gesture-next-btn');
   const clear=()=>{gestureStrokes=[];gestureCurrentStroke=null;drawGesturePreview();};
   const pos=e=>{const r=gestureCanvas.getBoundingClientRect();return {x:(e.clientX-r.left)*gestureCanvas.width/r.width,y:(e.clientY-r.top)*gestureCanvas.height/r.height};};
   gestureCanvas.addEventListener('pointerdown',e=>{e.preventDefault();gestureCurrentStroke=[pos(e)];gestureCanvas.setPointerCapture(e.pointerId);drawGesturePreview();});
   gestureCanvas.addEventListener('pointermove',e=>{if(!gestureCurrentStroke)return;e.preventDefault();gestureCurrentStroke.push(pos(e));drawGesturePreview();});
   const finish=e=>{if(!gestureCurrentStroke)return;e.preventDefault();if(gestureCurrentStroke.length>1)gestureStrokes.push(gestureCurrentStroke);gestureCurrentStroke=null;drawGesturePreview();};
   gestureCanvas.addEventListener('pointerup',finish);gestureCanvas.addEventListener('pointercancel',finish);
   gestureDialog.querySelector('.gesture-clear-btn').addEventListener('click',clear);
   next.addEventListener('click',()=>{
     if(gestureCurrentStroke&&gestureCurrentStroke.length>1){gestureStrokes.push(gestureCurrentStroke);gestureCurrentStroke=null;}
     const normalized=normalizeGesture(gestureStrokes);
     if(!normalized){status.textContent='कृपया साफ और पर्याप्त बड़ा Gesture बनाएँ (अधिकतम 4 स्ट्रोक)।';return;}
     if(stage===0){gestureSamples=[normalized];stage=1;clear();status.textContent='दूसरी ड्रॉइंग';instruction.textContent='अब वही Gesture दोबारा बनाएँ। दोनों ड्रॉइंग लगभग मिलनी चाहिए।';next.textContent='Confirm gesture';return;}
     const distance=gestureDistance(gestureSamples[0],normalized);
     if(distance>0.34){status.textContent='दोनों आकृतियाँ काफी अलग हैं। Clear करके दूसरी ड्रॉइंग फिर बनाएँ।';return;}
     if(!writeGesture({version:2,templates:[gestureSamples[0],normalized],createdAt:Date.now()})){status.textContent='Gesture सेव नहीं हो पाया। Storage उपलब्ध नहीं है।';return;}
     closeGestureDialog();paintGesture();alert('Notes Gesture सफलतापूर्वक सेट हो गया। अब Notes स्क्रीन के नोट्स क्षेत्र में इसे बनाएँ।');
   });
   gestureDialog.querySelector('.gesture-setup-close').addEventListener('click',closeGestureDialog);gestureDialog.addEventListener('click',e=>{if(e.target===gestureDialog)closeGestureDialog()});
   gestureDialog.querySelector('.gesture-delete-btn').addEventListener('click',()=>{if(confirm('क्या आप सेव किया हुआ Notes Gesture हटाना चाहते हैं?')){removeGesture();closeGestureDialog();paintGesture();alert('Notes Gesture हटा दिया गया।');}});
 }
 function paintGesture(){const on=!!readGesture();gestureStatus.textContent=on?'Enabled — Notes screen only':'Not configured';gestureAction.textContent=on?'Change / Delete':'Set Gesture';gestureAction.classList.toggle('is-on',on);}
 gestureAction.addEventListener('click',()=>{if(readGesture()){const choice=confirm('OK दबाएँ नया Gesture बनाने के लिए। Cancel दबाएँ Gesture हटाने के लिए।');if(choice)openGestureSetup();else if(confirm('सेव किया हुआ Gesture स्थायी रूप से हटाएँ?')){removeGesture();paintGesture();}}else openGestureSetup();});
 function paintSecurity(){
   const p=pinEnabled();pinStatus.textContent=p?'Enabled':'Not enabled';pinAction.textContent=p?'Change / Turn OFF':'Set PIN';pinAction.classList.toggle('is-on',p);
   const available=nativeBiometricAvailable(),on=bioEnabled();
   bioStatus.textContent=available?(on?'Enabled':'Available on this phone'):'APK में Fingerprint option ON करें और फोन में biometric सेट करें';
   bioAction.textContent=on?'ON':'OFF';bioAction.classList.toggle('is-on',on);bioAction.disabled=!available&&!on;
 }
 pinAction.addEventListener('click',async()=>{if(pinEnabled()){const choice=await window.showGlassDialog({title:'Personal PIN',message:'PIN बदलने के लिए Set/Change चुनें या इसे बंद करें।',confirmText:'Change PIN',cancelText:'Turn OFF PIN',showCancel:true});if(choice){await setupOrChangePin();}else{await disablePin();}}else await setupOrChangePin();});
 bioAction.addEventListener('click',async()=>{
   if(bioEnabled()){secRemove(SEC.bioOn);setPreference(RESUME_BIO_KEY,false);paintPrivacyPreferences();paintSecurity();return;}
   if(!nativeBiometricAvailable()){alert('इस फोन पर biometric उपलब्ध नहीं है या APK में Fingerprint permission चालू नहीं है।');paintSecurity();return;}
   const result=await nativeBiometricAuth();
   if(result && result.ok){secWrite(SEC.bioOn,'1');paintSecurity();alert('Fingerprint / Face Lock चालू हो गया।');}
   else{alert('Biometric सेटअप पूरा नहीं हुआ। जरूरत हो तो फोन की Settings में Fingerprint/Face Unlock सेट करें।');paintSecurity();}
 });
 paintSecurity();paintGesture();
 function pushUiBack(kind){try{history.pushState({cmUi:kind,cmScreen:currentScreen},'',location.href);}catch(_){} }
 function closeProfileSettings(){overlay.classList.remove('open');overlay.querySelectorAll('.appearance-section').forEach(x=>x.classList.remove('open'));}
 const darkToggle=overlay.querySelector('#dark-mode-toggle');
 function applyDarkMode(on){const root=document.documentElement;root.classList.add('rc-theme-transition');root.classList.toggle('rc-dark-mode',!!on);try{localStorage.setItem('rc_chat_dark_mode_v1',on?'1':'0')}catch(_){}if(darkToggle){darkToggle.setAttribute('aria-pressed',on?'true':'false');darkToggle.querySelector('span:last-child').textContent=on?'Light mode':'Dark mode';darkToggle.querySelector('.tile-icon').textContent=on?'☀️':'🌙';}window.clearTimeout(window.__rcThemeTransitionTimer);window.__rcThemeTransitionTimer=window.setTimeout(()=>root.classList.remove('rc-theme-transition'),2500);}
 let savedDark=false;try{savedDark=localStorage.getItem('rc_chat_dark_mode_v1')==='1'}catch(_){}applyDarkMode(savedDark);
 darkToggle.addEventListener('click',()=>applyDarkMode(!document.documentElement.classList.contains('rc-dark-mode')));
 const nameInput=overlay.querySelector('#profile-name-input');nameInput.value=state.name;
 nameInput.addEventListener('input',()=>{persist('name',nameInput.value.trim().slice(0,32)||'Your chat');renderProfile();renderEditAvatar();});
 const editAvatar=overlay.querySelector('#profile-edit-avatar');
 function renderEditAvatar(){editAvatar.textContent=state.photo?'':((state.name||'Your chat').trim().charAt(0).toUpperCase()||'Y');editAvatar.style.backgroundImage=state.photo?`url(\"${state.photo}\")`:'';}
 renderEditAvatar();editAvatar.addEventListener('click',()=>file.click());
 overlay.querySelector('.profile-settings-close').addEventListener('click',()=>{closeProfileSettings();});
 overlay.addEventListener('click',e=>{if(e.target===overlay)closeProfileSettings();});
 function fillOptions(id,items,kind){const host=$(id);host.innerHTML='';items.forEach((item,i)=>{const b=document.createElement('button');b.type='button';b.className='appearance-option';b.style.background=kind==='bg'?item.css:item.bg;b.innerHTML=`<span>${item.name}</span>`;b.classList.toggle('selected',Number(state[kind])===i);b.addEventListener('click',()=>{persist(kind,String(i));if(kind==='bg')applyBg();else applyBubble();fillOptions(id,items,kind);});host.appendChild(b);});}
 fillOptions('background-list',backgrounds,'bg');fillOptions('bubble-list',bubbles,'bubble');
 window.applyPairAppearance=function(pairId){
   const firstRoomLoad=!window.__rcPairProfileLoaded;
   loadPairState(pairId, firstRoomLoad);window.__rcPairProfileLoaded=true;
   renderProfile();applyBg();applyBubble();
   nameInput.value=state.name;
   renderEditAvatar();
   fillOptions('background-list',backgrounds,'bg');fillOptions('bubble-list',bubbles,'bubble');
 };
 overlay.querySelectorAll('[data-panel]').forEach(btn=>btn.addEventListener('click',()=>{overlay.querySelectorAll('.appearance-section').forEach(x=>x.classList.remove('open'));const kind=btn.dataset.panel;$(`${kind}-options`).classList.add('open');pushUiBack('appearance-'+kind);}));
 const heading=$('profile-name');
 // A normal tap/click on the chat title opens the profile and appearance settings.
 heading.setAttribute('role','button');
 heading.setAttribute('tabindex','0');
 heading.setAttribute('aria-label','Open chat settings');
 function openProfileSettings(){overlay.classList.add('open');nameInput.value=state.name;renderEditAvatar();pushUiBack('profile');}
 heading.addEventListener('click',openProfileSettings);
 heading.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openProfileSettings();}});
 const more=$('header-more-btn'),menu=$('header-menu');more.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const opening=!menu.classList.contains('open');menu.classList.toggle('open',opening);if(opening){menu.setAttribute('aria-hidden','false');pushUiBack('menu');}else menu.setAttribute('aria-hidden','true');});document.addEventListener('click',e=>{if(!e.target.closest('.header-menu-wrap')&&!overlay.contains(e.target)){menu.classList.remove('open');menu.setAttribute('aria-hidden','true');}});
 $('header-profile-action').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openProfileSettings();});
 $('header-delete-action').addEventListener('click',()=>{menu.classList.remove('open');openMessageDeleteChoice(selectedMessageKeys.size?Array.from(selectedMessageKeys):null)});
})();

