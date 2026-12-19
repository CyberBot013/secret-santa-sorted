
const { test } = require("node:test");
const assert = require("node:assert/strict");

const { createAppServer } = require("../src/server");

test("HTTP API supports private Secret Santa assignments", async t => {
    const server = createAppServer();

    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
    });

    t.after(() => new Promise(resolve => {
        server.close(resolve);
        server.closeAllConnections();
    }));

    const baseURL = `http://127.0.0.1:${server.address().port}`;

    // Create event
    const createdResponse = await fetch(
        `${baseURL}/api/v1/events`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-User-Id": "organizer-1"
            },
            body: JSON.stringify({
                name: "Secret Santa Test",
                budget: 500,
                currency: "INR"
            })
        }
    );

    assert.equal(createdResponse.status, 201);

    const created = await createdResponse.json();
    const eventId = created.data.eventId;
    const inviteCode = created.data.inviteCode;

    // Join second participant
    const joinedResponse = await fetch(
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

    assert.equal(joinedResponse.status, 200);

    // Participant cannot start the draw
    const forbiddenDraw = await fetch(
        `${baseURL}/api/v1/events/${eventId}/draw`,
        {
            method: "POST",
            headers: { "X-User-Id": "participant-1" }
        }
    );

    assert.equal(forbiddenDraw.status, 403);

    // Organizer starts the draw
    const drawResponse = await fetch(
        `${baseURL}/api/v1/events/${eventId}/draw`,
        {
            method: "POST",
            headers: { "X-User-Id": "organizer-1" }
        }
    );

    assert.equal(drawResponse.status, 200);

    const draw = await drawResponse.json();

    assert.equal(draw.data.status, "DRAWN");
    assert.equal(draw.data.participantCount, 2);
    assert.equal(draw.data.assignments, undefined);

    // Organizer retrieves their own recipient
    const organizerResult = await fetch(
        `${baseURL}/api/v1/events/${eventId}/assignment/me`,
        {
            headers: { "X-User-Id": "organizer-1" }
        }
    );

    assert.equal(organizerResult.status, 200);

    const organizerAssignment = await organizerResult.json();

    assert.equal(
        organizerAssignment.data.recipientId,
        "participant-1"
    );

    // Participant retrieves their own recipient
    const participantResult = await fetch(
        `${baseURL}/api/v1/events/${eventId}/assignment/me`,
        {
            headers: { "X-User-Id": "participant-1" }
        }
    );

    assert.equal(participantResult.status, 200);

    const participantAssignment = await participantResult.json();

    assert.equal(
        participantAssignment.data.recipientId,
        "organizer-1"
    );

    // Outsider cannot retrieve an assignment
    const outsiderResult = await fetch(
        `${baseURL}/api/v1/events/${eventId}/assignment/me`,
        {
            headers: { "X-User-Id": "stranger-1" }
        }
    );

    assert.equal(outsiderResult.status, 403);

    // Draw cannot happen twice
    const repeatedDraw = await fetch(
        `${baseURL}/api/v1/events/${eventId}/draw`,
        {
            method: "POST",
            headers: { "X-User-Id": "organizer-1" }
        }
    );

    assert.equal(repeatedDraw.status, 409);
});
