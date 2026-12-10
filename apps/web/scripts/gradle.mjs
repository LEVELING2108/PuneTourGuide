/**
 * Runs the Android Gradle wrapper on Windows, macOS and Linux:  node scripts/gradle.mjs assembleDebug
 *
 * Gradle 8.14 runs on Java 17 to 24. If JAVA_HOME is newer (Java 25+ fails with "Unsupported class
 * file major version"), this picks a supported JDK it can find: ANDROID_JAVA_HOME, Android Studio's
 * bundled one, or an installed JDK 21 / 17. JAVA_HOME itself is left alone for everything else.
 */
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../android');
const win = process.platform === 'win32';
const javaBin = (home) => path.join(home, 'bin', win ? 'java.exe' : 'java');

/** Major version of the JDK at `home`, from its `release` file (null if unknown). */
function major(home) {
  try {
    const m = fs.readFileSync(path.join(home, 'release'), 'utf8').match(/JAVA_VERSION="(\d+)(?:\.(\d+))?/);
    if (!m) return null;
    return m[1] === '1' ? Number(m[2]) : Number(m[1]);
  } catch {
    return null;
  }
}

const supported = (home) => {
  const v = home && fs.existsSync(javaBin(home)) ? major(home) : null;
  return v !== null && v >= 17 && v <= 24;
};

/** JDK folders inside `parent` whose name starts with one of `prefixes`, newest name first. */
function under(parent, prefixes) {
  try {
    return fs
      .readdirSync(parent)
      .filter((n) => prefixes.some((p) => n.toLowerCase().startsWith(p)))
      .sort()
      .reverse()
      .map((n) => path.join(parent, n));
  } catch {
    return [];
  }
}

function pickJava() {
  if (supported(process.env.JAVA_HOME)) return process.env.JAVA_HOME;
  const pf = process.env.ProgramFiles ?? 'C:\\Program Files';
  const local = process.env.LOCALAPPDATA ?? '';
  const candidates = [
    process.env.ANDROID_JAVA_HOME,
    path.join(pf, 'Android', 'Android Studio', 'jbr'),
    path.join(local, 'Programs', 'Android Studio', 'jbr'),
    '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
    '/opt/android-studio/jbr',
    ...under(path.join(pf, 'Java'), ['jdk-21', 'jdk-17']),
    ...under(path.join(pf, 'Eclipse Adoptium'), ['jdk-21', 'jdk-17']),
    ...under(path.join(pf, 'Microsoft'), ['jdk-21', 'jdk-17']),
    ...under('/usr/lib/jvm', ['java-21', 'java-17', 'temurin-21', 'temurin-17']),
    ...under('/Library/Java/JavaVirtualMachines', ['jdk-21', 'jdk-17', 'temurin-21', 'temurin-17']).map((p) => path.join(p, 'Contents', 'Home')),
  ];
  return candidates.find(supported) ?? null;
}

const java = pickJava();
const env = { ...process.env };
if (java) {
  if (java !== process.env.JAVA_HOME) console.log(`Using Java ${major(java)} for Gradle: ${java}`);
  env.JAVA_HOME = java;
} else {
  console.warn('No Java 17-24 found for Gradle. Install JDK 21 (or Android Studio) or set ANDROID_JAVA_HOME.');
}

// Windows runs .bat files through cmd; quote the path (the project folder has spaces)
// Elsewhere run gradlew through sh: a checkout made on Windows can lose its executable flag
const [cmd, args] = win ? [`"${path.join(dir, 'gradlew.bat')}"`, process.argv.slice(2)] : ['sh', ['./gradlew', ...process.argv.slice(2)]];
const r = spawnSync(cmd, args, { cwd: dir, stdio: 'inherit', shell: win, env });
process.exit(r.status ?? 1);
