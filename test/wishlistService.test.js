
const { test } = require("node:test");
const assert = require("node:assert/strict");

const { InMemoryEventRepository } = require("../src/repositories/inMemoryEventRepository");

const {
    addWishlistItem,
    getMyWishlist,
    updateWishlistItem,
    deleteWishlistItem,
    getAssignedRecipientWishlist
} = require("../src/services/wishlistService");

async function setup() {
    const repository = new InMemoryEventRepository();

    await repository.createEventIfCodeAvailable({
        eventId: "event-1",
        inviteCode: "TEST1234",
        organizerId: "alice",
        name: "Christmas Exchange",
        budget: 500,
        currency: "INR",
        status: "OPEN",
        createdAt: new Date().toISOString()
    });

    await repository.addParticipantIfAbsent("event-1", "bob");

    return repository;
}

test("participant can add a wishlist item", async () => {
    const repository = await setup();

    const item = await addWishlistItem(
        "event-1",
        "alice",
        { name: "Wireless headphones" },
        repository
    );

    assert.equal(item.name, "Wireless headphones");
    assert.ok(item.itemId);
    assert.equal(item.description, "");
    assert.equal(item.url, "");
});

test("participant can retrieve their own wishlist", async () => {
    const repository = await setup();

    await addWishlistItem(
        "event-1",
        "alice",
        { name: "Book" },
        repository
    );

    const result = await getMyWishlist("event-1", "alice", repository);

    assert.equal(result.items.length, 1);
    assert.equal(result.items[0].name, "Book");
});

test("participants cannot retrieve another member's private wishlist", async () => {
    const repository = await setup();

    await addWishlistItem(
        "event-1",
        "alice",
        { name: "Book" },
        repository
    );

    const result = await getMyWishlist("event-1", "bob", repository);

    assert.equal(result.items.length, 0);
});

test("non-members cannot access a wishlist", async () => {
    const repository = await setup();

    await assert.rejects(
        getMyWishlist("event-1", "outsider", repository),
        /not a member/
    );
});

test("participant can update their wishlist item", async () => {
    const repository = await setup();

    const item = await addWishlistItem(
        "event-1",
        "alice",
        { name: "Old name" },
        repository
    );

    const updated = await updateWishlistItem(
        "event-1",
        "alice",
        item.itemId,
        { name: "New name" },
        repository
    );

    assert.equal(updated.name, "New name");
});

test("participant can delete their wishlist item", async () => {
    const repository = await setup();

    const item = await addWishlistItem(
        "event-1",
        "alice",
        { name: "Book" },
        repository
    );

    const result = await deleteWishlistItem(
        "event-1",
        "alice",
        item.itemId,
        repository
    );

    assert.equal(result.deleted, true);

    const wishlist = await getMyWishlist("event-1", "alice", repository);

    assert.equal(wishlist.items.length, 0);
});

test("rejects wishlist items with invalid names", async () => {
    const repository = await setup();

    await assert.rejects(
        addWishlistItem(
            "event-1",
            "alice",
            { name: "A" },
            repository
        ),
        /Item name/
    );
});

test("rejects invalid wishlist URLs", async () => {
    const repository = await setup();

    await assert.rejects(
        addWishlistItem(
            "event-1",
            "alice",
            { name: "Book", url: "javascript:alert(1)" },
            repository
        ),
        /valid HTTP or HTTPS URL/
    );
});

test("assigned Secret Santa can retrieve recipient wishlist after draw", async () => {
    const repository = await setup();

    await addWishlistItem(
        "event-1",
        "bob",
        { name: "Gaming mouse" },
        repository
    );

    await repository.saveDraw("event-1", [
        { giverId: "alice", recipientId: "bob" },
        { giverId: "bob", recipientId: "alice" }
    ]);

    const result = await getAssignedRecipientWishlist(
        "event-1",
        "alice",
        repository
    );

    assert.equal(result.userId, "bob");
    assert.equal(result.items[0].name, "Gaming mouse");
});

test("recipient wishlist cannot be retrieved before draw", async () => {
    const repository = await setup();

    await assert.rejects(
        getAssignedRecipientWishlist(
            "event-1",
            "alice",
            repository
        ),
        /draw has not been completed/
    );
});

test("participant cannot retrieve an unrelated member's wishlist", async () => {
    const repository = await setup();

    await addWishlistItem(
        "event-1",
        "bob",
        { name: "Book" },
        repository
    );

    await repository.saveDraw("event-1", [
        { giverId: "alice", recipientId: "bob" },
        { giverId: "bob", recipientId: "alice" }
    ]);

    const result = await getAssignedRecipientWishlist(
        "event-1",
        "alice",
        repository
    );

    assert.equal(result.userId, "bob");
    assert.notEqual(result.userId, "alice");
});
