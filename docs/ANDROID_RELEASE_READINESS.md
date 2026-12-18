# Puffle Rush Android release readiness

This checklist separates a successful CI build from a store-ready signed release. The repository's Android CI builds a debug APK for device installation. The Android release workflow assembles both the minified release APK and Android App Bundle (AAB) as unsigned CI artifacts.

## Current project configuration

- Application name: **Puffle Rush**
- Application ID: `com.spritehollows.pufflerush`
- Orientation: portrait (the Android activity is locked to portrait).
- Minimum Android SDK: 26.
- Compile / target Android SDK: 37.
- Android version code: 42 (must increase for the next Play Store upload).
- Web app manifest provides 192 px, 512 px, and maskable 512 px icons.
- Release builds enable code minification.
- Release signing is configured only when a local `keystore.properties` file is present. Never commit that file, a keystore, or signing passwords.

## Release checklist

### Automated build gates

- [ ] Android release metadata validation passes (Capacitor package ID, Gradle namespace/application ID, version code/name, and launcher manifest declarations agree).
- [ ] Web unit tests pass (`npm test`).
- [ ] Production web bundle builds (`npm run build`).
- [ ] Capacitor sync completes against the built web bundle.
- [ ] Android debug APK assembly passes.
- [ ] Minified Android release APK assembly passes.
- [ ] Android release App Bundle (`bundleRelease`) assembly passes.
- [ ] Install and inspect the debug APK artifact on a physical Android device (the CI release APK is unsigned).

The release workflow runs a dedicated configuration validator before compiling. This catches package-identity drift and missing/invalid version metadata before Gradle packages an artifact. The current Android module does not expose a `testReleaseUnitTest` Gradle task, so the release workflow does not claim to run native release unit tests. Game logic unit tests run in the web test step.

### Device validation

- [ ] First launch, saved-game migration, and language selection work.
- [ ] Touch steering, jump hold, slide, board, ability, pause, and resume work.
- [ ] Backgrounding or locking the device pauses the run and music safely.
- [ ] Return from background requires an intentional resume.
- [ ] Audio focus, mute settings, and sound/music volume controls behave correctly.
- [ ] Small portrait screens, cutouts, and gesture-navigation safe areas do not cover controls.
- [ ] Test both normal and fast graphics settings on a lower-memory device.
- [ ] Verify the launcher icon, splash screen, app label, and portrait orientation.

### Store/signing gates

- [ ] Confirm the final package name and store listing metadata.
- [ ] Increment `versionCode` and set the intended release version name.
- [ ] Configure the production signing key in a secure CI secret or protected local environment; do not store credentials in Git.
- [ ] Build and verify a signed release APK or Android App Bundle using the production key.
- [ ] Verify the signing certificate and archive the exact artifact submitted to the store.
- [ ] Complete Play Console policy, privacy, content-rating, and data-safety declarations.
- [ ] Upload to an internal testing track and validate the installed build before production rollout.

## Important distinction

The automated release workflow intentionally builds an **unsigned** release artifact when no signing configuration is available. A successful workflow proves that the minified Android release variant compiles; it does not prove that the artifact is signed, store-approved, or ready for public distribution. Keep production signing credentials outside the repository.
