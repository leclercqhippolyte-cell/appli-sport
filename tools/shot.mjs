// Capture d'une page avec Chrome headless : node shot.mjs <fichier.html> <sortie.png> [largeur] [hauteur] [dark]
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
const [, , file, out, w = "1200", h = "900", theme] = process.argv;
const port = 9900 + Math.floor(Math.random() * 400);
const chrome = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", `--remote-debugging-port=${port}`, "--user-data-dir=/tmp/shot-profile-" + port, "about:blank"], { stdio: "ignore" });
let ws, id = 0; const pending = new Map(), logs = [];
async function connect() { for (let i = 0; i < 50; i++) { try { const r = await fetch(`http://127.0.0.1:${port}/json/list`); const p = (await r.json()).find(t => t.type === "page"); if (p) return p.webSocketDebuggerUrl; } catch (e) {} await sleep(200); } throw new Error("Chrome ne répond pas"); }
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
ws = new WebSocket(await connect()); await new Promise(r => ws.addEventListener("open", r));
ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } if (m.method === "Runtime.exceptionThrown") logs.push("EXCEPTION " + JSON.stringify(m.params.exceptionDetails).slice(0, 500)); if (m.method === "Runtime.consoleAPICalled") logs.push("console " + m.params.args.map(a => a.value ?? a.description).join(" ")); });
await send("Runtime.enable"); await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: +w, height: +h, deviceScaleFactor: 1, mobile: false });
if (theme === "dark") await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
await send("Page.navigate", { url: `file://${file}` }); await sleep(1200);
const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
writeFileSync(out, Buffer.from(r.data, "base64"));
console.log(logs.join("\n") || "aucune erreur JS");
ws.close(); chrome.kill();
