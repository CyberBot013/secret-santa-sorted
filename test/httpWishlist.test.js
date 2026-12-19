
const { test } = require("node:test");
const assert = require("node:assert/strict");

const { createAppServer } = require("../src/server");

test("HTTP API supports private wishlist management and recipient access", async t => {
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

    async function request(path, userId, method = "GET", body) {
        const headers = { "X-User-Id": userId };

        if (body !== undefined) {
            headers["Content-Type"] = "application/json";
        }

        return fetch(`${baseURL}${path}`, {
            method,
            headers,
            ...(body !== undefined
                ? { body: JSON.stringify(body) }
                : {})
        });
    }

    // Create event
    const createdResponse = await request(
        "/api/v1/events",
        "organizer-1",
        "POST",
        {
            name: "Wishlist Test",
            budget: 500,
            currency: "INR"
        }
    );

    assert.equal(createdResponse.status, 201);

    const created = await createdResponse.json();
    const eventId = created.data.eventId;

    const wishlistURL = `/api/v1/events/${eventId}/wishlist`;

    // Join participant
    const joinedResponse = await request(
        "/api/v1/events/join",
        "participant-1",
        "POST",
        { inviteCode: created.data.inviteCode }
    );

    assert.equal(joinedResponse.status, 200);

    // Organizer adds two wishlist items
    const addedResponse = await request(
        wishlistURL,
        "organizer-1",
        "POST",
        {
            name: "Project Hail Mary",
            description: "A science fiction book",
            url: "https://example.com/book"
        }
    );

    assert.equal(addedResponse.status, 201);

    const added = await addedResponse.json();
    const itemId = added.data.itemId;

    assert.equal(added.data.name, "Project Hail Mary");
    assert.ok(itemId);

    const secondItemResponse = await request(
        wishlistURL,
        "organizer-1",
        "POST",
        { name: "Notebook" }
    );

    assert.equal(secondItemResponse.status, 201);

    const secondItem = await secondItemResponse.json();

    // Participant adds an item
    const participantItemResponse = await request(
        wishlistURL,
        "participant-1",
        "POST",
        { name: "Wireless mouse" }
    );

    assert.equal(participantItemResponse.status, 201);

    // Organizer retrieves their own wishlist
    const ownWishlistResponse = await request(
        wishlistURL,
        "organizer-1"
    );

    assert.equal(ownWishlistResponse.status, 200);

    const ownWishlist = await ownWishlistResponse.json();

    assert.equal(ownWishlist.data.items.length, 2);

    // Participant cannot see organizer's wishlist
    const privateWishlistResponse = await request(
        wishlistURL,
        "participant-1"
    );

    assert.equal(privateWishlistResponse.status, 200);

    const privateWishlist = await privateWishlistResponse.json();

    assert.equal(privateWishlist.data.items.length, 1);
    assert.equal(
        privateWishlist.data.items[0].name,
        "Wireless mouse"
    );

    // Outsider cannot access wishlist
    const outsiderResponse = await request(
        wishlistURL,
        "stranger-1"
    );

    assert.equal(outsiderResponse.status, 403);

    // Update an item
    const updateResponse = await request(
        `${wishlistURL}/${itemId}`,
        "organizer-1",
        "PATCH",
        { name: "Updated book title" }
    );

    assert.equal(updateResponse.status, 200);

    const updated = await updateResponse.json();

    assert.equal(updated.data.name, "Updated book title");

    // Delete the second item
    const deleteResponse = await request(
        `${wishlistURL}/${secondItem.data.itemId}`,
        "organizer-1",
        "DELETE"
    );

    assert.equal(deleteResponse.status, 200);

    // Start the draw
    const drawResponse = await request(
        `/api/v1/events/${eventId}/draw`,
        "organizer-1",
        "POST"
    );

    assert.equal(drawResponse.status, 200);

    // Organizer sees their assigned recipient's wishlist
    const recipientWishlistResponse = await request(
        `${wishlistURL}/recipient`,
        "organizer-1"
    );

    assert.equal(recipientWishlistResponse.status, 200);

    const recipientWishlist = await recipientWishlistResponse.json();

    assert.equal(recipientWishlist.data.userId, "participant-1");
    assert.equal(recipientWishlist.data.items.length, 1);
    assert.equal(
        recipientWishlist.data.items[0].name,
        "Wireless mouse"
    );

    // Participant sees organizer's wishlist
    const reverseWishlistResponse = await request(
        `${wishlistURL}/recipient`,
        "participant-1"
    );

    assert.equal(reverseWishlistResponse.status, 200);

    const reverseWishlist = await reverseWishlistResponse.json();

    assert.equal(reverseWishlist.data.userId, "organizer-1");
    assert.equal(reverseWishlist.data.items[0].name, "Updated book title");
});
