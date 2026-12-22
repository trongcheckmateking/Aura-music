import "./sources.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { isAllowedWrite } from "../server/request-policy.ts";

const host = "https://aura.example.test";
const request = (headers) =>
  new Request(host + "/api/profile", { method: "PATCH", headers });

test("allows a first-party browser and compatible client without optional headers", () => {
  assert.equal(isAllowedWrite(request({ "x-aura": "1" })), true);
  assert.equal(isAllowedWrite(request({
    "x-aura": "1",
    "sec-fetch-site": "same-origin",
    origin: host,
  })), true);
});

test("rejects writes missing the application marker or not from the site", () => {
  assert.equal(isAllowedWrite(request({ origin: host })), false);
  for (const headers of [
    { origin: "https://other.example.test" },
    { origin: "null" },
    { origin: host, "sec-fetch-site": "cross-site" },
    { "sec-fetch-site": "same-site" },
  ]) {
    assert.equal(isAllowedWrite(request({ "x-aura": "1", ...headers })), false);
  }
});
