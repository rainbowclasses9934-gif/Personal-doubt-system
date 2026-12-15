# Firebase Setup — Personal Doubt System (Admin Panel Edition)

## Firebase Web App configuration
The existing Firebase Web App configuration in `chat-core.js` is retained exactly as supplied for this Firebase project. `admin-panel.js` uses the same project configuration for a second, named Firebase app instance. This keeps the chat's existing Anonymous Authentication session separate from the Admin Email/Password session, so Admin login does not replace the chat member UID.

## Required Firebase Authentication setting
1. Open Firebase Console → Authentication → Sign-in method.
2. Enable **Email/Password**.
3. Confirm that the Admin account exists with the configured Admin email.
4. Confirm its UID is exactly the Admin UID configured in `admin-panel.js` and in `FIREBASE_RULES.json`.
5. Keep **Anonymous** sign-in enabled because the chat still uses it.

The app does not contain or store the Admin password. It is entered at the Admin Login page and handled by Firebase Authentication.

## Publish the updated Realtime Database Rules
1. Open Firebase Console → Realtime Database → Rules.
2. Replace the complete Rules editor content with the complete contents of `FIREBASE_RULES.json`.
3. Publish the rules.

These rules keep the root denied by default. Normal users retain their room/slot and chat access. The Admin UID **and** Admin email are checked in the database rules before Admin-only reads/writes are allowed. Admin access covers room creation, capacity changes, secret-code enable/disable, room clearing and room deletion.

## Existing database data
- Do **not** re-import `FIREBASE_ROOMS_DATA.json` or `FIREBASE_CODELOOKUP_DATA.json` if the 10 original rooms are already present.
- Do **not** overwrite the database root with a seed JSON file.
- The Admin Panel does not require a separate `/admins` database node; the supplied Admin UID and email are bound directly into the database rules.
- Existing room IDs, secret-code hashes, chat message paths, and original room records are preserved.

## Admin Panel usage
1. Open any active pair-room chat.
2. Type `@admincm` in the message box and tap Send. This text is intercepted locally and is not sent as a chat message.
3. Sign in using the authorized Firebase Email/Password account.
4. Use the dashboard to create rooms (capacity 1–20), inspect member UIDs/slots, update capacity, enable/disable a secret code, clear a room's messages and member slots while keeping the room/code, or permanently delete the room and its code.
5. Use **Back to Chat** to return to the existing chat. Type `@admincm` again whenever the Admin Login page is needed.

New secret codes are generated randomly and only displayed once after creation. Copy and save the code at that time. Only the SHA-256 hash is stored in Realtime Database.

## Important testing notes
- JavaScript syntax, JSON parsing, and ZIP integrity can be checked locally, but this package cannot prove live Firebase Authentication/Realtime Database behavior without access to the Firebase project and a real browser/device session.
- After publishing rules, test Admin login, room creation, joining a newly created room from two separate user installations, code disable/enable, clear room, and delete room.
- Do not share the Admin password, one-time verification codes, service-account JSON, or private keys.
