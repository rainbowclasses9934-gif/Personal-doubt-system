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
