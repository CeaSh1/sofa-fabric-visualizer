import { spawn } from "node:child_process";
import { access, cp, readFile, rm, symlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const temp = path.join(os.tmpdir(), "kumas-dukkani-mobile");
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const skip = new Set(["node_modules", ".next", "out", ".git", "android", "ios"]);

function exists(target) {
  return access(target).then(
    () => true,
    () => false,
  );
}

async function readMobileUrl() {
  const file = path.join(root, ".env.mobile");
  if (!(await exists(file))) return;
  const text = await readFile(file, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const split = trimmed.indexOf("=");
    if (split < 1) continue;
    const key = trimmed.slice(0, split).trim();
    if (key !== "NEXT_PUBLIC_API_URL") continue;
    let value = trimmed.slice(split + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env.NEXT_PUBLIC_API_URL) process.env.NEXT_PUBLIC_API_URL = value;
  }
}

function runNextBuild() {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [nextBin, "build", "--webpack"], {
      cwd: temp,
      stdio: "inherit",
      env: { ...process.env, CAPACITOR: "1" },
    });
    child.on("exit", (status) => resolve(status ?? 1));
    child.on("error", () => resolve(1));
  });
}

await readMobileUrl();
if (!process.env.NEXT_PUBLIC_API_URL) {
  console.warn(
    "Uyarı: NEXT_PUBLIC_API_URL boş. 3D stüdyo pakette açılır; fotoğraf giydirme ve 3D'ye taşıma sunucu adresi ister.",
  );
}

await rm(temp, { recursive: true, force: true });
await cp(root, temp, {
  recursive: true,
  filter(src) {
    const rel = path.relative(root, src);
    if (!rel) return true;
    const parts = rel.split(path.sep);
    if (skip.has(parts[0])) return false;
    if (parts[0] === "src" && parts[1] === "app" && parts[2] === "api") return false;
    return true;
  },
});
await symlink(path.join(root, "node_modules"), path.join(temp, "node_modules"), "junction");

try {
  const code = await runNextBuild();
  process.exitCode = code;
  if (code === 0) {
    await rm(path.join(root, "out"), { recursive: true, force: true });
    await cp(path.join(temp, "out"), path.join(root, "out"), { recursive: true });
  }
} finally {
  await rm(temp, { recursive: true, force: true });
}
