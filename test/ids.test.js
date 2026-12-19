
const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
    createEventId,
    createInviteCode
} = require("../src/utils/ids");

test("generates unique event IDs", () => {
    const first = createEventId();
    const second = createEventId();

    assert.notEqual(first, second);
});

test("generates valid invite codes", () => {
    const code = createInviteCode();

    assert.equal(code.length, 8);
    assert.match(code, /^[A-HJ-NP-Z2-9]+$/);
});

test("rejects invalid invite code lengths", () => {
    assert.throws(() => createInviteCode(3));
});
