
const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
    InMemoryEventRepository
} = require("../src/repositories/inMemoryEventRepository");

const {
    joinEvent
} = require("../src/services/joinEventService");

function setup() {
    const repository = new InMemoryEventRepository();

    const event = {
        eventId: "event-1",
        name: "Christmas Exchange",
        budget: 500,
        currency: "INR",
        organizerId: "user-1",
        inviteCode: "ABC23456",
        status: "OPEN",
        createdAt: new Date().toISOString()
    };

    return repository.createEventIfCodeAvailable(event)
        .then(() => repository);
}

test("participant joins with a valid invite code", async () => {
    const repository = await setup();

    const result = await joinEvent({
        userId: "user-2",
        inviteCode: "ABC23456"
    }, repository);

    assert.equal(result.eventId, "event-1");
    assert.equal(result.eventName, "Christmas Exchange");
    assert.equal(result.participant.userId, "user-2");
    assert.equal(result.participant.role, "PARTICIPANT");
});

test("invite codes are case-insensitive", async () => {
    const repository = await setup();

    const result = await joinEvent({
        userId: "user-2",
        inviteCode: "abc23456"
    }, repository);

    assert.equal(result.eventId, "event-1");
});

test("rejects an invalid invite code", async () => {
    const repository = await setup();

    await assert.rejects(
        () => joinEvent({
            userId: "user-2",
            inviteCode: "INVALID1"
        }, repository),
        /Invalid invite code/
    );
});

test("prevents duplicate membership", async () => {
    const repository = await setup();

    await joinEvent({
        userId: "user-2",
        inviteCode: "ABC23456"
    }, repository);

    await assert.rejects(
        () => joinEvent({
            userId: "user-2",
            inviteCode: "ABC23456"
        }, repository),
        /already a participant/
    );
});

test("rejects missing user IDs", async () => {
    const repository = await setup();

    await assert.rejects(
        () => joinEvent({
            inviteCode: "ABC23456"
        }, repository),
        /User ID is required/
    );
});

test("rejects joining a closed event", async () => {
    const repository = await setup();

    repository.events.get("event-1").status = "CLOSED";

    await assert.rejects(
        () => joinEvent({
            userId: "user-2",
            inviteCode: "ABC23456"
        }, repository),
        /event is closed/
    );
});
