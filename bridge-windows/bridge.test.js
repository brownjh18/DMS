const test = require("node:test");
const assert = require("node:assert/strict");
const { responseId, projectName } = require("./bridge");

test("extracts FreeShow IDs from supported response shapes", () => {
  assert.equal(responseId({ id: "show-1" }), "show-1");
  assert.equal(responseId({ data: { id: "show-2" } }), "show-2");
  assert.equal(responseId({ project: { id: "project-1" } }), "project-1");
  assert.equal(responseId({ status: 200 }), null);
});

test("uses a deterministic, readable project name", () => {
  assert.equal(projectName({ title: "Sunday Service", serviceDate: "2027-01-03" }), "DMS — Sunday Service — 2027-01-03");
});
