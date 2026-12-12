# KeepTrack design notes

Written for: developers changing the UI.

The UI comes from the `new-layout` prototype. The page is one screen with tabs, and the same screen is used by the website and the Android app.

## Structure

- `app/` has only the routes: `/` (the app), `/login`, `/oauth/authorize` (claude.ai consent), `manifest.ts`, `robots.ts`, `sitemap.ts`.
- `components/KeepTrackApp.tsx` owns the session check, the tab state, the shared `rev` counter that refreshes lists after a change, and the modals.
- Each tab is its own component: `TodoDoneView`, `NotesView`, `SharedView`, `FriendsView`, `SettingsView`. `Modals.tsx` holds the task, note and share dialogs and the phone sheets.
- `lib/` holds the API client (`keeptrackApi.ts`, `api.ts`), the types, and the native helpers (`native.ts`, `session.ts`, `appUpdate.ts`).

## Look

- Colours: background `#F7F8FC` (light) and `#0B0C10` (dark); accent `#6E54F7` (light) and `#8B74FF` (dark). Dark mode is the `dark` class on `<html>`. The choice is stored in `localStorage` as `kt_theme_v1`, and `app/layout.tsx` sets the class before the first paint.
- Fonts: DM Sans (text), Plus Jakarta Sans (headings), JetBrains Mono (numbers and codes).
- Tailwind v4 with the theme in `app/globals.css`.
- Phone layout: a bottom bar (To do, Notes, Diary, Done, Options) and a top header with safe-area padding. Inputs are 16px so iOS and Android do not zoom on focus.
- Desktop layout: a tab row in the header and a board rail on the To do tab.

## Diary

- `DiaryView` (day and calendar views), `DiaryCalendar` (month grid with keyboard support), `DiaryModals`
  (native `<dialog>`). Layout from the `layout-v3` prototype, without its Google Calendar parts.
- `diaryStyles.ts` darkens or lightens a few of the app's colours so the Diary meets WCAG AA contrast.
- `.ics` downloads are hidden in the Android app, whose WebView cannot save them.
- A daily note is free, or recorded at a time (filled in with the time now), with an optional end.
- Event email reminders are not built yet, so no screen offers them.

## Behaviour

- Lists reload when the app regains focus and when the server pushes a change (Pusher, `lib/realtime.ts`).
- Modals reset only when they open, so a background reload does not wipe typed text.
- The app returns to sign-in on any 401.
