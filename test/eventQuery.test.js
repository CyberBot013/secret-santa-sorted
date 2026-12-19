
const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
    InMemoryEventRepository
} = require("../src/repositories/inMemoryEventRepository");

const {
    getEventDetails,
    listEventParticipants
} = require("../src/services/eventQueryService");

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

    await repository.addParticipantIfAbsent("event-1", "user-2");

    return repository;
}

test("retrieves event details for a member", async () => {
    const repository = await setup();

    const event = await getEventDetails(
        "event-1", "user-2", repository
    );

    assert.equal(event.name, "Christmas Exchange");
    assert.equal(event.budget, 500);
    assert.equal(event.inviteCode, undefined);
});

test("prevents non-members from viewing event details", async () => {
    const repository = await setup();

    await assert.rejects(
        () => getEventDetails("event-1", "user-3", repository),
        /not a member/
    );
});

test("returns the event participant list to a member", async () => {
    const repository = await setup();

    const participants = await listEventParticipants(
        "event-1", "user-1", repository
    );

    assert.equal(participants.length, 2);
});

test("prevents non-members from viewing participants", async () => {
    const repository = await setup();

    await assert.rejects(
        () => listEventParticipants("event-1", "user-3", repository),
        /not a member/
    );
});

test("rejects unknown events", async () => {
    const repository = await setup();

    await assert.rejects(
        () => getEventDetails("unknown", "user-1", repository),
        /Event not found/
    );
});
