
const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
    InMemoryEventRepository
} = require("../src/repositories/inMemoryEventRepository");

function sampleEvent(eventId, inviteCode) {
    return {
        eventId,
        name: "Christmas Exchange",
        budget: 500,
        currency: "INR",
        organizerId: "user-1",
        inviteCode,
        status: "OPEN",
        createdAt: new Date().toISOString()
    };
}

test("saves an event and registers its organizer", async () => {
    const repository = new InMemoryEventRepository();
    const event = sampleEvent("event-1", "ABC23456");

    const saved = await repository.createEventIfCodeAvailable(event);

    assert.equal(saved, true);
    assert.equal(
        await repository.isParticipant("event-1", "user-1"),
        true
    );
});

test("prevents duplicate invite codes", async () => {
    const repository = new InMemoryEventRepository();

    await repository.createEventIfCodeAvailable(
        sampleEvent("event-1", "ABC23456")
    );

    const result = await repository.createEventIfCodeAvailable(
        sampleEvent("event-2", "ABC23456")
    );

    assert.equal(result, false);
});

test("adds participants and prevents duplicate membership", async () => {
    const repository = new InMemoryEventRepository();

    await repository.createEventIfCodeAvailable(
        sampleEvent("event-1", "ABC23456")
    );

    const first = await repository.addParticipantIfAbsent(
        "event-1",
        "user-2"
    );

    const second = await repository.addParticipantIfAbsent(
        "event-1",
        "user-2"
    );

    assert.equal(first.added, true);
    assert.equal(second.added, false);
    assert.equal(second.reason, "ALREADY_MEMBER");
});

test("retrieves events using invite codes", async () => {
    const repository = new InMemoryEventRepository();
    const event = sampleEvent("event-1", "ABC23456");

    await repository.createEventIfCodeAvailable(event);

    const result = await repository.findEventByInviteCode("ABC23456");

    assert.equal(result.eventId, "event-1");
    assert.equal(result.name, "Christmas Exchange");
});

test("lists event participants", async () => {
    const repository = new InMemoryEventRepository();

    await repository.createEventIfCodeAvailable(
        sampleEvent("event-1", "ABC23456")
    );

    await repository.addParticipantIfAbsent("event-1", "user-2");

    const participants = await repository.listParticipants("event-1");

    assert.equal(participants.length, 2);
    assert.equal(participants[0].role, "ORGANIZER");
});
