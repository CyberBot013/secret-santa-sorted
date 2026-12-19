const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
    InMemoryEventRepository
} = require("../src/repositories/inMemoryEventRepository");

const {
    drawEvent,
    getMyAssignment
} = require("../src/services/drawService");

async function setup() {
    const repository = new InMemoryEventRepository();

    await repository.createEventIfCodeAvailable({
        eventId: "event-1",
        name: "Christmas Exchange",
        budget: 500,
        currency: "INR",
        organizerId: "user-1",
        inviteCode: "ABC23456",
        status: "OPEN",
        createdAt: new Date().toISOString()
    });

    await repository.addParticipantIfAbsent(
        "event-1",
        "user-2"
    );

    return repository;
}

test("organizer can successfully start the draw", async () => {
    const repository = await setup();

    const result = await drawEvent(
        "event-1",
        "user-1",
        repository
    );

    assert.equal(result.status, "DRAWN");
    assert.equal(result.participantCount, 2);
    assert.equal(result.assignments, undefined);
});

test("non-organizer cannot start the draw", async () => {
    const repository = await setup();

    await assert.rejects(
        () => drawEvent("event-1", "user-2", repository),
        /Only the event organizer/
    );
});

test("draw cannot be repeated", async () => {
    const repository = await setup();

    await drawEvent("event-1", "user-1", repository);

    await assert.rejects(
        () => drawEvent("event-1", "user-1", repository),
        /already been completed/
    );
});

test("participants can retrieve their own assignment", async () => {
    const repository = await setup();

    await drawEvent("event-1", "user-1", repository);

    const result = await getMyAssignment(
        "event-1",
        "user-1",
        repository
    );

    assert.equal(result.eventId, "event-1");
    assert.equal(result.recipientId, "user-2");
    assert.equal(result.giverId, undefined);
});

test("assignment cannot be retrieved before the draw", async () => {
    const repository = await setup();

    await assert.rejects(
        () => getMyAssignment("event-1", "user-1", repository),
        /draw has not been completed/
    );
});

test("non-members cannot retrieve assignments", async () => {
    const repository = await setup();

    await drawEvent("event-1", "user-1", repository);

    await assert.rejects(
        () => getMyAssignment("event-1", "user-3", repository),
        /not a member/
    );
});