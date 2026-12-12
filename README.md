# AIPECT Institutional Command Center

Migration foundation for the existing AIPECT Institutional Command Center.

## Stack
- Vite + TypeScript
- Three.js interactive institutional network scene
- Firebase Authentication + Cloud Firestore
- Firebase Hosting (Spark-compatible; no Cloud Functions dependency)

## Preserve the legacy application
The original `command-center.html` and public course landing page `index.html` are retained. The new application is served at `/command-center` after deployment.

## Local development
1. Install Node.js 20.19+ or 22.12+.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and add Firebase Web App values from Firebase Console.
4. Run `npm run dev` and open `/command-center-app.html`.
5. Run `npm run typecheck` and `npm run build`.

## Firebase security prerequisites
- Enable Firebase Authentication Email/Password sign-in.
- Create the Firebase Web App and populate Vite environment values.
- Configure Firebase App Check with reCAPTCHA v3; add the site key and enforce App Check in Firebase Console.
- Deploy `firestore.rules` before connecting application data.
- Issue custom claims only from a trusted administrative environment. Required claims: `orgId`, `role`, `accountStatus: active`, and for scoped campus users, `campusIds`.
- Never place Admin SDK credentials, service-account keys, private keys or privileged tokens in the browser or repository.

## Firestore posture
Rules are default-deny. Initial collection writes are intentionally disabled while the legacy data model is audited and field-level schemas are finalized. Reads require an authenticated, active organization claim and an allowed role. This prevents the UI foundation from silently creating an insecure data path.

## Security notes
The UI does not render untrusted HTML. Firebase Web API configuration is public by design; authorization is enforced by Authentication, App Check and Firestore Security Rules. CSP and security headers are configured in `firebase.json`. Review CSP against any explicitly enabled third-party service before production.

## Deployment
```bash
npm run build
firebase deploy --only hosting,firestore:rules
```

Firebase project alias is configured as `aipect-command-centre`. Confirm the selected project in Firebase CLI before deployment.
