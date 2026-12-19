
const { test } = require("node:test");
const assert = require("node:assert/strict");

const { createAppServer } = require("../src/server");

test("HTTP API supports the complete event joining flow", async t => {
    const server = createAppServer();

    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
    });

    t.after(() => {
        return new Promise(resolve => {
            server.close(resolve);
            server.closeAllConnections();
        });
    });

    const address = server.address();
    const baseURL = `http://127.0.0.1:${address.port}`;

    // 1. Health check
    const health = await fetch(`${baseURL}/api/v1/health`);

    assert.equal(health.status, 200);

    // 2. Create event
    const createResponse = await fetch(`${baseURL}/api/v1/events`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-User-Id": "organizer-1"
        },
        body: JSON.stringify({
            name: "Christmas Exchange",
            budget: 500,
            currency: "INR"
        })
    });

    assert.equal(createResponse.status, 201);

    const created = await createResponse.json();
    assert.equal(created.success, true);

    const eventId = created.data.eventId;
    const inviteCode = created.data.inviteCode;

    assert.ok(eventId);
    assert.ok(inviteCode);

    // 3. Join event
    const joinResponse = await fetch(
        `${baseURL}/api/v1/events/join`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-User-Id": "participant-1"
            },
            body: JSON.stringify({ inviteCode })
        }
    );

    assert.equal(joinResponse.status, 200);

    const joined = await joinResponse.json();
    assert.equal(joined.data.eventId, eventId);

    // 4. Retrieve event details
    const detailsResponse = await fetch(
        `${baseURL}/api/v1/events/${eventId}`,
        {
            headers: { "X-User-Id": "participant-1" }
        }
    );

    assert.equal(detailsResponse.status, 200);

    const details = await detailsResponse.json();

    assert.equal(details.data.name, "Christmas Exchange");
    assert.equal(details.data.inviteCode, undefined);

    // 5. Retrieve participants
    const participantsResponse = await fetch(
        `${baseURL}/api/v1/events/${eventId}/participants`,
        {
            headers: { "X-User-Id": "organizer-1" }
        }
    );

    assert.equal(participantsResponse.status, 200);

    const participants = await participantsResponse.json();

    assert.equal(participants.data.length, 2);

    // 6. Reject an unrelated user
    const unauthorizedResponse = await fetch(
        `${baseURL}/api/v1/events/${eventId}`,
        {
            headers: { "X-User-Id": "stranger-1" }
        }
    );

    assert.equal(unauthorizedResponse.status, 403);
});
