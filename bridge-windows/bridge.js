#!/usr/bin/env node
// DMS Windows FreeShow Bridge. Uses outbound HTTPS polling; no inbound port is required.
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

function loadConfig() {
  let file = {};
  const configPath = process.env.DMS_BRIDGE_CONFIG || path.join(__dirname, "config.json");
  if (fs.existsSync(configPath)) file = JSON.parse(fs.readFileSync(configPath, "utf8"));
  return {
    dmsUrl: (process.env.DMS_URL || file.dmsUrl || "http://localhost:3000").replace(/\/$/, ""),
    token: process.env.DMS_BRIDGE_TOKEN || file.token || "",
    freeshowHost: process.env.FREESHOW_HOST || file.freeshowHost || "127.0.0.1",
    freeshowPort: Number(process.env.FREESHOW_PORT || file.freeshowPort || 5506),
    freeshowAuth: process.env.FREESHOW_AUTH || file.freeshowAuth || "",
    pollInterval: Number(process.env.POLL_INTERVAL || file.pollInterval || 5000),
  };
}

function responseId(response) {
  return response?.id || response?.data?.id || response?.show?.id || response?.project?.id || response?.data?.show?.id || response?.data?.project?.id || null;
}

function projectName(program) {
  return `DMS — ${program.title} — ${program.serviceDate}`;
}

async function freeShowAction(config, action, data = {}, expectId = false) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`http://${config.freeshowHost}:${config.freeshowPort}/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(config.freeshowAuth ? { Authorization: `Bearer ${config.freeshowAuth}` } : {}) },
      body: JSON.stringify({ action, ...data, ...(expectId ? { returnId: randomUUID() } : {}) }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`FreeShow ${action} returned HTTP ${response.status}`);
    if (response.status === 204) return null;
    const text = await response.text();
    if (!text) return null;
    try { return JSON.parse(text); } catch { throw new Error(`FreeShow ${action} returned an invalid response`); }
  } finally { clearTimeout(timeout); }
}

async function syncProgram(config, program) {
  const projectId = program.projectId || `dms-${program.programId}`;
  await freeShowAction(config, "create_project", { name: projectName(program), id: projectId }, true);
  for (const item of program.items || []) {
    let showId = item.freeshowShowId || null;
    if (!showId) {
      const content = [item.content, item.assignee ? `Assigned: ${item.assignee}` : "", item.notes ? `Notes: ${item.notes}` : ""].filter(Boolean).join("\n\n");
      const created = await freeShowAction(config, "create_show", { text: content || item.title, name: item.title, category: "DMS" }, true);
      showId = responseId(created);
    }
    if (!showId) throw new Error(`FreeShow did not return a show ID for “${item.title}”`);
    await freeShowAction(config, "add_to_project", { projectId, id: showId });
  }
}

async function handleCommand(config, command) {
  if (command.type === "SYNC_PROGRAM") await syncProgram(config, command.payload);
  else if (command.type === "ARCHIVE_PROGRAM") await freeShowAction(config, "delete_project", { id: command.payload.projectId || `dms-${command.payload.programId}` });
  else throw new Error(`Unsupported command: ${command.type}`);
}

async function requestDms(config, pathname, options = {}) {
  const response = await fetch(`${config.dmsUrl}${pathname}`, {
    ...options,
    headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json", ...(options.headers || {}) },
    signal: AbortSignal.timeout(20000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `DMS returned HTTP ${response.status}`);
  return body;
}

async function pollOnce(config) {
  const result = await requestDms(config, "/api/bridge/commands");
  for (const command of result.commands || []) {
    try {
      await handleCommand(config, command);
      await requestDms(config, "/api/bridge/ack", { method: "POST", body: JSON.stringify({ commandId: command.id, status: "COMPLETED" }) });
      console.log(`[DMS] Completed ${command.type} ${command.id}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[DMS] ${command.type} failed: ${message}`);
      try { await requestDms(config, "/api/bridge/ack", { method: "POST", body: JSON.stringify({ commandId: command.id, status: "FAILED", error: message.slice(0, 2000) }) }); }
      catch (ackError) { console.error(`[DMS] Could not report failure: ${ackError.message}`); }
    }
  }
  return result.commands?.length || 0;
}

async function main() {
  const config = loadConfig();
  if (!config.token) throw new Error("Set DMS_BRIDGE_TOKEN or token in bridge-windows/config.json");
  console.log(`[DMS] Bridge polling ${config.dmsUrl}; FreeShow at ${config.freeshowHost}:${config.freeshowPort}`);
  let timer;
  const stop = () => { clearTimeout(timer); console.log("[DMS] Bridge stopped"); process.exit(0); };
  process.on("SIGINT", stop); process.on("SIGTERM", stop);
  const loop = async () => {
    try { await pollOnce(config); }
    catch (error) { console.error(`[DMS] Poll failed: ${error.message}`); }
    timer = setTimeout(loop, config.pollInterval);
  };
  await loop();
}

if (require.main === module) main().catch((error) => { console.error(error.message); process.exitCode = 1; });
module.exports = { responseId, projectName, freeShowAction, syncProgram, handleCommand, pollOnce, loadConfig };
