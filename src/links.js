"use strict";

// `akki links`            list your links and pick one (or a = all)
// `akki links github`     open one directly (prefix works too: `akki links git`)
// `akki links all`        open every link

const os = require("os");
const { spawn } = require("child_process");
const { bold, dim, displayWidth, gradientText, padEnd, paint } = require("./term");

const isUrl = (u) => /^(https?:\/\/|mailto:)/i.test(String(u));
const isPlaceholder = (u) => /your-(username|portfolio)/i.test(u);
const isWsl = () => process.platform === "linux" && /microsoft/i.test(os.release());

function launch(cmd, args) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(cmd, args, { detached: true, stdio: "ignore", windowsHide: true });
    } catch {
      return resolve(false);
    }
    child.once("error", () => resolve(false));
    child.once("spawn", () => {
      child.unref();
      resolve(true);
    });
  });
}

async function openUrl(url) {
  if (!isUrl(url)) throw new Error(`not a web link: ${url}`);
  const candidates =
    process.platform === "darwin"
      ? [["open", [url]]]
      : process.platform === "win32"
        ? [["rundll32", ["url.dll,FileProtocolHandler", url]]] // safe with & and ? in URLs
        : [
            ...(isWsl() ? [["wslview", [url]], ["explorer.exe", [url]]] : []),
            ["xdg-open", [url]],
            ["gio", ["open", url]],
            ["sensible-browser", [url]],
          ];
  for (const [cmd, args] of candidates) if (await launch(cmd, args)) return;
  throw new Error("couldn't find a way to open the browser");
}

function readKey(stdin) {
  return new Promise((resolve) => {
    stdin.setRawMode(true);
    stdin.resume();
    stdin.once("data", (buf) => {
      stdin.setRawMode(false);
      stdin.pause();
      resolve(buf.toString());
    });
  });
}

async function runLinks(args, config, gradient, { stdin = process.stdin, stdout = process.stdout } = {}) {
  const entries = Object.entries(config.links || {}).filter(([, url]) => isUrl(url));
  if (!entries.length) {
    process.stderr.write("akki: no links yet. Add some under `links` in src/config.js\n");
    return 1;
  }

  const open = async (list) => {
    for (const [name, url] of list) {
      if (isPlaceholder(url)) {
        stdout.write(`  ${paint([255, 190, 90], "!")} ${name} is still a placeholder. Edit \`links\` in src/config.js\n`);
        continue;
      }
      try {
        await openUrl(url);
        stdout.write(`  ${paint([80, 250, 160], "↗")} opening ${bold(name)} ${dim(url)}\n`);
      } catch (err) {
        process.stderr.write(`akki: ${err.message} (${url})\n`);
        return 1;
      }
    }
    return 0;
  };

  const query = (args[0] || "").toLowerCase();
  if (query === "all") return open(entries);
  if (query) {
    const match = entries.find(([n]) => n.toLowerCase() === query) || entries.find(([n]) => n.toLowerCase().startsWith(query));
    if (!match) {
      process.stderr.write(`akki: no link called '${query}' (have: ${entries.map(([n]) => n).join(", ")})\n`);
      return 2;
    }
    return open([match]);
  }

  // list + picker
  const nameW = Math.max(...entries.map(([n]) => displayWidth(n)));
  stdout.write("\n  " + bold(gradientText("links", gradient)) + "\n\n");
  entries.forEach(([name, url], i) => {
    const note = isPlaceholder(url) ? paint([255, 190, 90], "  (placeholder)") : "";
    stdout.write(`  ${paint(gradient[0], String(i + 1))}  ${padEnd(name, nameW)}  ${dim(url)}${note}\n`);
  });
  stdout.write("\n");

  if (!stdin.isTTY || !stdout.isTTY || entries.length > 9) {
    stdout.write(dim("  open one with: akki links <name>") + "\n\n");
    return 0;
  }
  stdout.write(dim(`  press 1-${entries.length} to open, a for all, any other key to cancel `));
  const key = await readKey(stdin);
  stdout.write("\n\n");
  if (key === "a" || key === "A") return open(entries);
  const i = Number(key) - 1;
  if (Number.isInteger(i) && i >= 0 && i < entries.length) return open([entries[i]]);
  return 0;
}

module.exports = { runLinks, openUrl, isUrl };
