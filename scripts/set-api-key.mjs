// One-time setup for asset uploads through Open Cloud (audio, models, big
// images, video). Stores the key in ~/.claude-studio-bridge/config.json with
// owner-only permissions — never in the repo, never pasted into a chat.
//
//   node scripts/set-api-key.mjs                      (default key, prompts, input hidden)
//   node scripts/set-api-key.mjs --for group 12345    (extra key used only for that group, default untouched)
//   node scripts/set-api-key.mjs --list               (which owners have a key, keys not shown)
//   node scripts/set-api-key.mjs --clear [--for group 12345]
//
// Create the key at https://create.roblox.com/dashboard/credentials :
//   API System: "Assets" -> Read + Write. Add your IP or 0.0.0.0/0 to the allowlist.
//   For a group game, create the key under the GROUP (or give it group access)
//   so uploads can be owned by the group.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";

const dir = process.env.STUDIO_BRIDGE_HOME || path.join(os.homedir(), ".claude-studio-bridge");
const file = path.join(dir, "config.json");
let cfg = {};
try {
  cfg = JSON.parse(fs.readFileSync(file, "utf8"));
} catch {}

function save() {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2), { mode: 0o600 });
  fs.chmodSync(file, 0o600);
}

// --for group 123 / --for user 456 / --for group:123
const forAt = process.argv.indexOf("--for");
let owner = null;
if (forAt !== -1) {
  const raw = process.argv.slice(forAt + 1, forAt + 3).join(" ");
  const m = /^(user|group)[\s:]+(\d+)/i.exec(raw);
  if (!m) {
    console.log("Use --for group <id> or --for user <id>");
    process.exit(1);
  }
  owner = `${m[1].toLowerCase()}:${m[2]}`;
}

if (process.argv.includes("--list")) {
  console.log(`default key: ${cfg.apiKey ? "set" : "none"}`);
  for (const k of Object.keys(cfg.keys || {})) console.log(`${k}: set`);
  process.exit(0);
}

if (process.argv.includes("--clear")) {
  if (owner) {
    if (cfg.keys) delete cfg.keys[owner];
    save();
    console.log(`Removed the key for ${owner} from ${file}`);
  } else {
    delete cfg.apiKey;
    save();
    console.log(`Removed the default API key from ${file}`);
  }
  process.exit(0);
}

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => {
        if (s.includes(question)) rl.output.write(s);
        else rl.output.write("*");
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer.trim());
    });
  });
}

const key = await ask("Open Cloud API key (input hidden): ", true);
if (!key) {
  console.log("No key entered; nothing changed.");
  process.exit(1);
}

// Quick sanity check against Open Cloud (a 404 for a bogus operation means the key was accepted).
const probe = await fetch("https://apis.roblox.com/assets/v1/operations/00000000-0000-0000-0000-000000000000", {
  headers: { "x-api-key": key },
}).catch(() => undefined);
if (probe && (probe.status === 401 || probe.status === 403)) {
  console.log(`Warning: Roblox rejected this key (HTTP ${probe.status}). Check it has the Assets API and your IP is allowed.`);
}

if (owner) {
  cfg.keys = cfg.keys || {};
  cfg.keys[owner] = key;
  save();
  console.log(`Saved a key for ${owner} to ${file} (readable only by you). The default key wasn't touched.`);
  process.exit(0);
}

cfg.apiKey = key;

const who = await ask(
  "Default owner when no place is linked — 'user <id>' or 'group <id>' (Enter to skip; uploads normally go to the linked place's owner): ",
);
const m = /^(user|group)\s+(\d+)$/i.exec(who);
if (m) cfg.creator = { type: m[1].toLowerCase(), id: Number(m[2]) };

save();
console.log(`Saved to ${file} (readable only by you). Chats pick it up on the next upload — no restart needed.`);
