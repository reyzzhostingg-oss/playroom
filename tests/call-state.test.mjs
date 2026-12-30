import test from "node:test";
import assert from "node:assert/strict";
import { getCallJoinTransition } from "../lib/call-state.ts";

test("the caller opening their own room keeps the invitation ringing", () => {
  assert.equal(getCallJoinTransition("ringing", "caller-id", "caller-id"), "keep-ringing");
});

test("a different member accepting a ringing call activates it", () => {
  assert.equal(getCallJoinTransition("ringing", "caller-id", "receiver-id"), "activate");
});

test("a participant entering an active call does not change its state", () => {
  assert.equal(getCallJoinTransition("active", "caller-id", "receiver-id"), "already-active");
});

test("ended calls cannot be joined", () => {
  for (const status of ["ended", "missed", "rejected"]) {
    assert.equal(getCallJoinTransition(status, "caller-id", "receiver-id"), "already-ended");
  }
});
