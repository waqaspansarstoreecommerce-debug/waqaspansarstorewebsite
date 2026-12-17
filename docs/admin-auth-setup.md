# Configure the authorized Admin account

The Admin claim is assigned through Firebase Authentication's Admin SDK. It is
not set by Firestore security rules. The application Admin APIs verify an ID
token and require `admin: true`; Firestore rules continue to deny direct client
writes to protected records.

The setup script is restricted to `khanhameez838@gmail.com`, preserves any existing
custom claims, requires the Firebase Auth email to be verified, and defaults to
a dry run. It never uses the account password.

## Configure server credentials locally

Set `FIREBASE_ADMIN_PROJECT_ID` and either:

- `FIREBASE_ADMIN_CLIENT_EMAIL` plus `FIREBASE_ADMIN_PRIVATE_KEY`, or
- `GOOGLE_APPLICATION_CREDENTIALS` pointing to a locally secured service
  account file.

Keep all Admin credentials server-only. Do not add them to `NEXT_PUBLIC_`
variables, source control, or chat. Do not overwrite an existing `.env.local`.

## Dry run, then apply

Create and verify the authorized account in Firebase Authentication first. The
setup script will stop if the account does not exist, is disabled, or its email
is unverified.

In PowerShell, set the exact target confirmation for this terminal session and
run the dry-run command:

```powershell
$env:CONFIRM_ADMIN_EMAIL = "khanhameez838@gmail.com"
npm run firebase:grant-admin
```

Only if it reports that the verified, enabled Firebase Auth account was found
and the dry run passed, explicitly apply the claim:

```powershell
npm run firebase:grant-admin -- --apply
```

The script verifies the claim after setting it. The Admin must sign out and
sign in again to receive a fresh ID token containing the claim.
