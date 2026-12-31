const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { syncProgram, handleCommand } = require("./bridge");

async function withFreeShowMock(run) {
  const calls = [];
  let showCounter = 0;
  const server = http.createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => { body += chunk; });
    request.on("end", () => {
      const data = JSON.parse(body);
      calls.push(data);
      if (data.action === "create_project") response.end(JSON.stringify({ id: data.id }));
      else if (data.action === "create_show") response.end(JSON.stringify({ id: `show-${++showCounter}` }));
      else response.statusCode = 204, response.end();
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await run({ freeshowHost: "127.0.0.1", freeshowPort: server.address().port, freeshowAuth: "" }, calls);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("syncProgram creates a project, text shows, and ordered project items", async () => {
  await withFreeShowMock(async (config, calls) => {
    await syncProgram(config, {
      programId: "program-1", projectId: "dms-program-1", title: "Sunday Service", serviceDate: "2027-01-03",
      items: [
        { title: "Welcome", content: "Welcome", type: "ANNOUNCEMENT" },
        { title: "Worship", content: "Song", type: "SONG" },
      ],
    });
    assert.deepEqual(calls.map((call) => call.action), ["create_project", "create_show", "add_to_project", "create_show", "add_to_project"]);
    assert.equal(calls[0].id, "dms-program-1");
    assert.equal(calls[2].projectId, "dms-program-1");
    assert.equal(calls[2].id, "show-1");
    assert.equal(calls[4].id, "show-2");
  });
});

test("archive command deletes the deterministic DMS project", async () => {
  await withFreeShowMock(async (config, calls) => {
    await handleCommand(config, { type: "ARCHIVE_PROGRAM", payload: { programId: "program-1", projectId: "dms-program-1" } });
    assert.deepEqual(calls, [{ action: "delete_project", id: "dms-program-1" }]);
  });
});
