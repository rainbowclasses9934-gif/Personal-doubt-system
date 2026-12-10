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
 const overlay=document.createElement('div');overlay.className='profile-settings-overlay';overlay.id='profile-settings-overlay';overlay.innerHTML=`<div class="profile-settings-card" role="dialog" aria-modal="true" aria-label="Profile and appearance settings"><div class="profile-settings-top"><h3>Edit profile</h3><button class="profile-settings-close" type="button" aria-label="Close">×</button></div><div class="profile-edit-row"><button class="profile-edit-avatar" id="profile-edit-avatar" type="button" aria-label="Choose profile photo">Y</button><div class="profile-edit-details"><label for="profile-name-input">Your chat name</label><input id="profile-name-input" type="text" maxlength="32" autocomplete="off" placeholder="अपना नाम लिखें"><div class="profile-edit-photo">फोटो बदलने के लिए गोल लोगो पर टैप करें</div></div></div><div class="profile-setting-grid"><button class="profile-setting-tile" type="button" data-panel="background"><span class="tile-icon">🎨</span><span>Background</span></button><button class="profile-setting-tile" type="button" data-panel="bubble"><span class="tile-icon">💬</span><span>Message bubble</span></button><button class="profile-setting-tile" type="button" id="dark-mode-toggle" aria-pressed="false"><span class="tile-icon">🌙</span><span>Dark mode</span></button><button class="profile-setting-tile" type="button" data-panel="sound"><span class="tile-icon">🔊</span><span>Sound Setup</span></button><button class="profile-setting-tile placeholder" type="button" disabled aria-hidden="true"><span class="tile-icon"></span><span></span></button><button class="profile-setting-tile placeholder" type="button" disabled aria-hidden="true"><span class="tile-icon"></span><span></span></button><button class="profile-setting-tile placeholder" type="button" disabled aria-hidden="true"><span class="tile-icon"></span><span></span></button><button class="profile-setting-tile placeholder" type="button" disabled aria-hidden="true"><span class="tile-icon"></span><span></span></button><button class="profile-setting-tile placeholder" type="button" disabled aria-hidden="true"><span class="tile-icon"></span><span></span></button><button class="profile-setting-tile placeholder" type="button" disabled aria-hidden="true"><span class="tile-icon"></span><span></span></button></div><section class="appearance-section" id="background-options"><h4>Choose chat background</h4><div class="appearance-options" id="background-list"></div></section><section class="appearance-section" id="bubble-options"><h4>Choose message bubble colour</h4><div class="appearance-options" id="bubble-list"></div></section><section class="appearance-section sound-settings-section" id="sound-options"><h4>Sound Setup</h4><p class="sound-settings-hint">हर साउंड को अपनी पसंद से ON या OFF करें। ये सेटिंग इसी डिवाइस और ब्राउज़र में सेव रहेगी।</p><div id="sound-settings-list"></div></section></div>`;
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

