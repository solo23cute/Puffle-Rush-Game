import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

export function validateAndroidReleaseConfig({ capacitorConfig, gradleBuild, manifest }) {
  const errors = [];
  const appId = capacitorConfig?.appId;
  const appName = capacitorConfig?.appName;
  const namespace = gradleBuild.match(/\bnamespace\s*=\s*["']([^"']+)["']/)?.[1];
  const applicationId = gradleBuild.match(/\bapplicationId\s+["']([^"']+)["']/)?.[1];
  const versionCode = Number(gradleBuild.match(/\bversionCode\s+(\d+)/)?.[1]);
  const versionName = gradleBuild.match(/\bdef\s+appVersionName\s*=\s*["']([^"']+)["']/)?.[1];
  const manifestApp = manifest.match(/<application\b[\s\S]*?>/i)?.[0] ?? "";

  if (typeof appId !== "string" || !appId.trim()) errors.push("Capacitor appId is missing.");
  if (typeof appName !== "string" || !appName.trim()) errors.push("Capacitor appName is missing.");
  if (!namespace) errors.push("Android Gradle namespace is missing.");
  if (!applicationId) errors.push("Android applicationId is missing.");
  if (appId && namespace && appId !== namespace) errors.push(`Capacitor appId (${appId}) does not match Android namespace (${namespace}).`);
  if (appId && applicationId && appId !== applicationId) errors.push(`Capacitor appId (${appId}) does not match Android applicationId (${applicationId}).`);
  if (!Number.isInteger(versionCode) || versionCode < 1) errors.push("Android versionCode must be a positive integer.");
  if (!versionName?.trim()) errors.push("Android appVersionName is missing.");
  if (!/android:label="@string\/app_name"/.test(manifestApp)) errors.push("Android application label must use the localized app_name resource.");
  if (!/android:exported="true"/.test(manifest.match(/<activity\b[\s\S]*?>/i)?.[0] ?? "")) errors.push("The launcher activity must declare android:exported=true.");

  return errors;
}

async function main() {
  const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const [capacitorText, gradleBuild, manifest] = await Promise.all([
    readFile(resolve(projectRoot, "capacitor.config.json"), "utf8"),
    readFile(resolve(projectRoot, "android/app/build.gradle"), "utf8"),
    readFile(resolve(projectRoot, "android/app/src/main/AndroidManifest.xml"), "utf8"),
  ]);
  const errors = validateAndroidReleaseConfig({
    capacitorConfig: JSON.parse(capacitorText),
    gradleBuild,
    manifest,
  });
  if (errors.length) {
    console.error("Android release configuration validation failed:");
    for (const error of errors) console.error(`- ${error}`);
    process.exitCode = 1;
    return;
  }
  console.log("Android release configuration is internally consistent.");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((error) => {
    console.error("Unable to validate Android release configuration:", error.message);
    process.exitCode = 1;
  });
}
