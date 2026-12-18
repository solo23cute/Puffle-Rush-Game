import test from "node:test";
import assert from "node:assert/strict";
import { validateAndroidReleaseConfig } from "../scripts/check-android-release-config.mjs";

const valid = {
  capacitorConfig: { appId: "com.example.puffle", appName: "Puffle Rush" },
  gradleBuild: `
    android {
      namespace = "com.example.puffle"
      defaultConfig {
        applicationId "com.example.puffle"
        versionCode 42
      }
    }
    def appVersionName = "1.40"
  `,
  manifest: `
    <manifest>
      <application android:label="@string/app_name">
        <activity android:exported="true" />
      </application>
    </manifest>
  `,
};

test("accepts matching Capacitor and Android release identifiers", () => {
  assert.deepEqual(validateAndroidReleaseConfig(valid), []);
});

test("reports package identifier drift between Capacitor and Android", () => {
  const errors = validateAndroidReleaseConfig({
    ...valid,
    capacitorConfig: { ...valid.capacitorConfig, appId: "com.example.other" },
  });
  assert.ok(errors.some((error) => error.includes("does not match Android namespace")));
  assert.ok(errors.some((error) => error.includes("does not match Android applicationId")));
});

test("rejects missing or invalid Android version metadata", () => {
  const errors = validateAndroidReleaseConfig({
    ...valid,
    gradleBuild: valid.gradleBuild.replace("versionCode 42", "versionCode 0").replace('def appVersionName = "1.40"', ""),
  });
  assert.ok(errors.includes("Android versionCode must be a positive integer."));
  assert.ok(errors.includes("Android appVersionName is missing."));
});

test("checks manifest launcher requirements", () => {
  const errors = validateAndroidReleaseConfig({
    ...valid,
    manifest: '<manifest><application android:label="Puffle"><activity android:exported="false" /></application></manifest>',
  });
  assert.ok(errors.includes("Android application label must use the localized app_name resource."));
  assert.ok(errors.includes("The launcher activity must declare android:exported=true."));
});
