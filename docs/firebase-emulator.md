# Firebase Emulator Development

The local Auth and Firestore emulators use the non-production project ID
`demo-waqas-pansar-store`. Emulator mode rejects non-demo project IDs, remote
emulator hosts, and mismatched client/server emulator settings. It does not
change production rules or deploy any Firebase resources.

## One-time local setup

1. Copy `.env.example` to `.env.local` only if you do not already have a
   `.env.local` file. Do not overwrite an existing file.
2. Fill in the six public Firebase web configuration values from the Firebase
   console. These are client configuration values, not Admin credentials.
3. Keep `FIREBASE_EMULATOR_MODE=false` and
   `NEXT_PUBLIC_FIREBASE_EMULATOR_MODE=false` for production Firebase use.
   Never add service-account credentials to the public variables.

## Start the emulators

In a PowerShell terminal, run:

```powershell
npm run firebase:emulators
```

The Firebase CLI binds Auth to `127.0.0.1:9099` and Firestore to
`127.0.0.1:8080`. The Emulator UI is disabled. Stop the emulators with
`Ctrl+C`.

## Run the app against the emulators

Keep the emulator terminal running. In a second PowerShell terminal, set the
following variables for that terminal session, then start the app:

```powershell
$env:FIREBASE_EMULATOR_MODE = "true"
$env:NEXT_PUBLIC_FIREBASE_EMULATOR_MODE = "true"
$env:FIREBASE_ADMIN_PROJECT_ID = "demo-waqas-pansar-store"
$env:NEXT_PUBLIC_FIREBASE_PROJECT_ID = "demo-waqas-pansar-store"
$env:FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099"
$env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"
$env:NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1"
$env:NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_PORT = "9099"
$env:NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST = "127.0.0.1"
$env:NEXT_PUBLIC_FIRESTORE_EMULATOR_PORT = "8080"
npm run dev
```

The app's Admin SDK and browser Firebase SDK both connect to local emulators.
Only Auth and Firestore are emulated; other integrations are not redirected.
Do not run emulator-mode commands against a production project ID.

## Reset emulator data

Emulator data is held in memory by default and is not exported or imported.
Stop the emulator process with `Ctrl+C`, then start it again with
`npm run firebase:emulators`; this creates a fresh Auth and Firestore state.
The application data in `.env.local` and any production Firebase data are not
changed by this reset.
