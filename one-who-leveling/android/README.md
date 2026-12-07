# Android app (APK)

A full-screen landscape WebView shell that bundles the web build (`../dist`) as app assets,
served from `https://appassets.androidplatform.net/assets/www/` so it runs offline.

```bash
npx vite build                      # in the repo root
cd android
echo "sdk.dir=/path/to/android-sdk" > local.properties
gradle assembleRelease              # → app/build/outputs/apk/release/app-release.apk
```

Release signing reads `android/keystore.properties` (`storeFile`, `storePassword`, `keyAlias`,
`keyPassword`). It is git-ignored; without it the release build is signed with the debug key.
Keep the same keystore for every release, or Android refuses the update and the app must be
reinstalled (which clears the save data).

Back button: closes windows / opens the pause menu; Back on the pause menu leaves the app.
