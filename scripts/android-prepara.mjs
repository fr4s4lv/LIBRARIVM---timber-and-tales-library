// Librarium per Android: dopo `npx cap add android`, mette nel progetto Android generato le parti
// proprie dell'app (android-extra/): i plugin nativi, i tipi di file che si possono aprire,
// i permessi, le librerie, la versione e la firma.
// Uso: node scripts/android-prepara.mjs
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const app = join(root, "android", "app");
if (!existsSync(app)) {
  console.error("Manca la cartella android/: eseguire prima `npx cap add android`.");
  process.exit(1);
}

// 1. il codice nativo (MainActivity e plugin)
const pkg = join("src", "main", "java", "com", "timberandtales", "librarium");
cpSync(join(root, "android-extra", "app", pkg), join(app, pkg), { recursive: true });

// 2. AndroidManifest: tipi di file da aprire e condividere, biometria
const manifestPath = join(app, "src", "main", "AndroidManifest.xml");
let manifest = readFileSync(manifestPath, "utf8");
const types = [
  "application/epub+zip",
  "application/pdf",
  "application/x-mobipocket-ebook",
  "application/vnd.amazon.ebook",
  "application/x-fictionbook+xml",
  "application/x-zip-compressed-fb2",
  "application/vnd.comicbook+zip",
  "application/x-cbz",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.oasis.opendocument.text",
  "application/rtf",
  "text/rtf",
  "text/html",
  "application/xhtml+xml",
  "text/plain",
  "text/markdown",
  "application/octet-stream",
];
const data = types.map((t) => `                <data android:mimeType="${t}" />`).join("\n");
const filters = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="content" />
                <data android:scheme="file" />
${data}
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <action android:name="android.intent.action.SEND_MULTIPLE" />
                <category android:name="android.intent.category.DEFAULT" />
${data}
            </intent-filter>`;
if (!manifest.includes("android.intent.action.SEND_MULTIPLE")) {
  // dopo il filtro LAUNCHER dell'attività principale
  manifest = manifest.replace(
    /(<category android:name="android.intent.category.LAUNCHER" \/>\s*<\/intent-filter>)/,
    `$1${filters}`,
  );
}
if (!manifest.includes("android.permission.USE_BIOMETRIC")) {
  manifest = manifest.replace(
    /(<uses-permission android:name="android.permission.INTERNET" \/>)/,
    `$1\n    <uses-permission android:name="android.permission.USE_BIOMETRIC" />`,
  );
}
// una sola istanza: un libro aperto da un'altra app arriva alla stessa finestra
manifest = manifest.replace(/android:launchMode="[^"]*"/, 'android:launchMode="singleTask"');
for (const must of ["android.intent.action.SEND_MULTIPLE", "android.permission.USE_BIOMETRIC"])
  if (!manifest.includes(must)) throw new Error(`AndroidManifest: manca ${must}`);
writeFileSync(manifestPath, manifest);

// 3. build.gradle dell'app: librerie, versione, firma
const gradlePath = join(app, "build.gradle");
let gradle = readFileSync(gradlePath, "utf8");
if (!gradle.includes("androidx.biometric:biometric")) {
  gradle = gradle.replace(
    /dependencies\s*\{/,
    `dependencies {
    implementation "androidx.biometric:biometric:1.1.0"
    implementation "androidx.documentfile:documentfile:1.0.1"`,
  );
}
const info = readFileSync(join(root, "src", "lib", "app-info.ts"), "utf8");
const version = /APP_VERSION = "([^"]+)"/.exec(info)?.[1] ?? "1.0";
const build = /APP_BUILD = "([^"]+)"/.exec(info)?.[1] ?? "1";
const code = process.env.ANDROID_VERSION_CODE || build;
gradle = gradle.replace(/versionCode \d+/, `versionCode ${code}`);
gradle = gradle.replace(/versionName "[^"]*"/, `versionName "${version}"`);
if (!gradle.includes("signingConfigs")) {
  const store = process.env.ANDROID_KEYSTORE || join(root, "android-extra", "librarium-prova.jks");
  const storePass = process.env.ANDROID_KEYSTORE_PASSWORD || "librarium-prova";
  const alias = process.env.ANDROID_KEY_ALIAS || "librarium";
  const keyPass = process.env.ANDROID_KEY_PASSWORD || storePass;
  gradle = gradle.replace(
    /buildTypes\s*\{/,
    `signingConfigs {
        librarium {
            storeFile file(${JSON.stringify(store)})
            storePassword ${JSON.stringify(storePass)}
            keyAlias ${JSON.stringify(alias)}
            keyPassword ${JSON.stringify(keyPass)}
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.librarium
        }`,
  );
  gradle = gradle.replace(
    /(release\s*\{)/,
    `$1
            signingConfig signingConfigs.librarium`,
  );
}
for (const must of [
  "androidx.biometric:biometric",
  "signingConfigs.librarium",
  "androidx.documentfile",
])
  if (!gradle.includes(must)) throw new Error(`build.gradle: manca ${must}`);
writeFileSync(gradlePath, gradle);
console.log(`Android pronto: versione ${version} (${code}).`);
