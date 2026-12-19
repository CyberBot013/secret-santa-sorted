
const { test } = require("node:test");
const assert = require("node:assert/strict");

const { createEvent } = require("../src/services/eventService");

function createFakeRepository() {
    const events = new Map();
    const inviteCodes = new Set();

    return {
        events,

        async createEventIfCodeAvailable(event) {
            if (inviteCodes.has(event.inviteCode)) {
                return false;
            }

            inviteCodes.add(event.inviteCode);
            events.set(event.eventId, event);

            return true;
        }
    };
}

test("creates a valid event", async () => {
    const repository = createFakeRepository();

    const event = await createEvent({
        name: "Christmas Exchange",
        budget: 500,
        organizerId: "user-123"
    }, repository);

    assert.equal(event.name, "Christmas Exchange");
    assert.equal(event.budget, 500);
    assert.equal(event.currency, "INR");
    assert.equal(event.status, "OPEN");
    assert.equal(event.organizerId, "user-123");
    assert.equal(event.inviteCode.length, 8);

    assert.ok(repository.events.has(event.eventId));
});

test("trims whitespace from event names", async () => {
    const repository = createFakeRepository();

    const event = await createEvent({
        name: "  Christmas Party  ",
        budget: 1000,
        organizerId: "user-123"
    }, repository);

    assert.equal(event.name, "Christmas Party");
});

test("rejects invalid event names", async () => {
    await assert.rejects(
        () => createEvent({
            name: "AB",
            budget: 500,
            organizerId: "user-123"
        }, createFakeRepository()),
        /Event name must be/
    );
});

test("rejects invalid budgets", async () => {
    await assert.rejects(
        () => createEvent({
            name: "Christmas Party",
            budget: 0,
            organizerId: "user-123"
        }, createFakeRepository()),
        /Budget must be/
    );
});

test("requires an organizer ID", async () => {
    await assert.rejects(
        () => createEvent({
            name: "Christmas Party",
            budget: 500
        }, createFakeRepository()),
        /Organizer ID is required/
    );
});

test("rejects invalid currency codes", async () => {
    await assert.rejects(
        () => createEvent({
            name: "Christmas Party",
            budget: 500,
            organizerId: "user-123",
            currency: "RUPEES"
        }, createFakeRepository()),
        /Currency must be/
    );
});
