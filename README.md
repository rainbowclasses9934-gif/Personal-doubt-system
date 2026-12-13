# Rainbow Classes Chat — Security Update (Revision 2)

## Files
Keep all five files together in the ROOT of your GitHub repository:

- index.html
- style.css
- chat-core.js
- appearance-settings.js
- README.md

## Changes in this revision
- PIN setup dialogs now display above the Security Settings panel.
- When biometric authentication is enabled, Private Chat entry is biometric-only; the native prompt no longer offers Personal PIN as a fallback.
- After a pair room has been opened successfully, an empty Notes composer plus button can reopen that last room only when a Personal PIN is configured. The usual PIN/biometric verification still runs before entry.
- Non-empty Notes composer content continues to save as a local note; the existing Secret Code remains unchanged.
- Android Back closes the topmost PIN dialog first, then the Security/Appearance sub-panel, then the parent settings panel.

## Build notes
For biometric authentication, enable the Fingerprint/Biometric option in FreeWebToApk before building the APK. Native biometric behavior must be verified on the actual built APK and a device with biometric authentication enrolled.

## Scope and testing
Only `appearance-settings.js`, `chat-core.js`, `style.css`, and this README were changed in this revision. `index.html` is byte-for-byte unchanged from the previous package. JavaScript syntax, HTML parsing, CSS brace balance, ZIP integrity, and unchanged-file hashes were checked. Real-device biometric testing was not performed here.


## Final lifecycle fix
- Added FreeWebToApk's native Capacitor App `pause` listener, plus `appStateChange` (`isActive === false`) as a backup. This handles Android Home/app-switch lifecycle directly instead of relying only on WebView `visibilitychange` and `pagehide`.
- Existing browser lifecycle listeners remain as fallbacks. The native event calls the same idempotent room-exit routine; other chat and security behavior is unchanged.
- Device-level Home/Recents testing is still required after rebuilding the APK.


## Custom Notes Gesture (Revision 3)
- Added a Notes Gesture option under Appearance > Security, below Fingerprint / Face.
- Gesture setup records the chosen shape twice and checks that the two samples are reasonably similar before saving.
- Supports up to four ordered strokes (so multi-stroke marks such as X can be configured), with size/position normalization and approximate shape matching. Stroke order and direction remain relevant; it is not an exact pixel match.
- The gesture listener is limited to the Notes list surface, not the chat room or the note composer controls.
- A matching gesture opens the most recently used private room only after the existing authorization policy: biometric if enabled; otherwise Personal PIN if enabled; otherwise direct entry, as configured by the user.
- Existing Secret Code, notes, chat, appearance, PIN and biometric flows are retained. The saved gesture can be changed or deleted from Security settings.
- Gesture matching is a shortcut/trigger, not a security credential. PIN/Biometric remain the actual authentication controls when enabled.
- Automated checks include JavaScript syntax, HTML parsing, CSS brace balance and ZIP integrity. Actual touch behavior and native biometric prompts require testing in the built APK on a device.

## Notes Gesture touch-capture fix (Revision 4)
- Fixed Android WebView touch handling: the Notes list now prevents the browser from treating an in-progress finger drawing as a vertical scroll and cancelling its pointer events.
- If a swipe does not match the saved gesture, its vertical movement is applied back to the Notes list as scrolling, so the list remains navigable.
- Gesture drawing remains limited to the Notes list; the composer and buttons are excluded.
- JavaScript syntax, HTML parsing, CSS brace balance and ZIP integrity were checked. Final touch behavior still needs confirmation in the target Android APK/WebView.


## Revision 4 — Badge Search panel and repeatable gesture unlock
- Replaced the Notes landing screen with a fixed white Badge Search panel.
- Moved the existing entry field and action button to the top; the button now shows a search icon and the field says “Search Badge”.
- Removed the old Notes header and bottom composer; the central white canvas displays “No Badge Available”.
- Preserved secret-code room entry and the existing long-press / triple-tap protected quick-entry gestures.
- Disabled scrolling on the gesture canvas (`touch-action: none`) so Android WebView does not cancel finger strokes as scroll gestures.
- Removed the delayed gesture-open lock after biometric authorization; each cancelled biometric attempt can be retried immediately.
- Non-secret search terms now leave the empty-state message visible instead of creating Notes.


## Revision 5 – Badge Search to Private Chat visibility fix
- Fixed the Badge Search layer CSS so its display rule no longer permanently overrides screen navigation.
- Hardened `setScreen()` to explicitly show the Search layer or hide it with important inline display priority.
- Existing room activation, Firebase chat, PIN/biometric, gesture, and screen-protection logic retained.

## Resume Fingerprint Lock (FreeWebToApk)

Security settings now provide two mutually exclusive background-return modes:

- **Return to Badge Search on Home** is ON by default. When enabled, the private chat is replaced by the Badge Search screen on app pause/background. It disables Resume Fingerprint Lock.
- **Resume पर Fingerprint Lock** is OFF by default. To enable it, turn Home Return OFF and enable Fingerprint / Face first. When enabled, backgrounding the app while a private chat is open places an opaque white lock screen over the chat. On foreground/resume, the app automatically invokes the existing FreeWebToApk `WebToApk.authenticateBiometricEx` bridge. The chat is revealed only after a successful biometric callback. Cancel/failure leaves the white lock screen in place with a Retry button.

The mode uses the FreeWebToApk native biometric bridge and Capacitor App lifecycle events (`pause`, `resume`, and `appStateChange`), with WebView visibility/page lifecycle events as fallbacks. The ZIP contains the web app integration; the final behavior still depends on the APK builder enabling biometric support and exposing these native bridge APIs.
