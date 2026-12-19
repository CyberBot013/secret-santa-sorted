
const { randomUUID } = require("crypto");

function validateItem(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new Error("Wishlist item must be an object.");
    }

    const name = typeof input.name === "string"
        ? input.name.trim()
        : "";

    if (name.length < 2 || name.length > 100) {
        throw new Error("Item name must be between 2 and 100 characters.");
    }

    const description = input.description ?? "";

    if (
        typeof description !== "string" ||
        description.length > 300
    ) {
        throw new Error("Description must not exceed 300 characters.");
    }

    const url = input.url ?? "";

    if (typeof url !== "string") {
        throw new Error("URL must be a string.");
    }

    if (url.trim()) {
        try {
            const parsedUrl = new URL(url);

            if (!["http:", "https:"].includes(parsedUrl.protocol)) {
                throw new Error();
            }
        } catch {
            throw new Error("Please provide a valid HTTP or HTTPS URL.");
        }
    }

    return {
        itemId: randomUUID(),
        name,
        description: description.trim(),
        url: url.trim(),
        createdAt: new Date().toISOString()
    };
}

async function addWishlistItem(eventId, userId, input, repository) {
    if (!eventId || !userId) {
        throw new Error("Event ID and user ID are required.");
    }

    const item = validateItem(input);

    const added = await repository.addWishlistItem(
        eventId,
        userId,
        item
    );

    if (!added) {
        throw new Error("You are not a member of this event.");
    }

    return item;
}

async function getMyWishlist(eventId, userId, repository) {
    if (!eventId || !userId) {
        throw new Error("Event ID and user ID are required.");
    }

    const items = await repository.getWishlist(eventId, userId);

    if (items === null) {
        throw new Error("You are not a member of this event.");
    }

    return { eventId, items };
}

async function updateWishlistItem(
    eventId,
    userId,
    itemId,
    input,
    repository
) {
    if (!eventId || !userId || !itemId) {
        throw new Error("Event ID, user ID and item ID are required.");
    }

    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new Error("Update data must be an object.");
    }

    const updates = {};

    if (input.name !== undefined) {
        const name = typeof input.name === "string"
            ? input.name.trim()
            : "";

        if (name.length < 2 || name.length > 100) {
            throw new Error("Item name must be between 2 and 100 characters.");
        }

        updates.name = name;
    }

    if (input.description !== undefined) {
        if (
            typeof input.description !== "string" ||
            input.description.length > 300
        ) {
            throw new Error("Description must not exceed 300 characters.");
        }

        updates.description = input.description.trim();
    }

    if (input.url !== undefined) {
        if (typeof input.url !== "string") {
            throw new Error("URL must be a string.");
        }

        const url = input.url.trim();

        if (url) {
            try {
                const parsedUrl = new URL(url);

                if (!["http:", "https:"].includes(parsedUrl.protocol)) {
                    throw new Error();
                }
            } catch {
                throw new Error("Please provide a valid HTTP or HTTPS URL.");
            }
        }

        updates.url = url;
    }

    if (Object.keys(updates).length === 0) {
        throw new Error("At least one field must be provided for update.");
    }

    const updated = await repository.updateWishlistItem(
        eventId,
        userId,
        itemId,
        updates
    );

    if (updated === null) {
        throw new Error("Wishlist item not found or you are not a member.");
    }

    return updated;
}

async function deleteWishlistItem(
    eventId,
    userId,
    itemId,
    repository
) {
    if (!eventId || !userId || !itemId) {
        throw new Error("Event ID, user ID and item ID are required.");
    }

    const deleted = await repository.deleteWishlistItem(
        eventId,
        userId,
        itemId
    );

    if (!deleted) {
        throw new Error("Wishlist item not found or you are not a member.");
    }

    return { eventId, itemId, deleted: true };
}

async function getAssignedRecipientWishlist(
    eventId,
    userId,
    repository
) {
    if (!eventId || !userId) {
        throw new Error("Event ID and user ID are required.");
    }

    const wishlist = await repository.getWishlistForAssignedRecipient(
        eventId,
        userId
    );

    if (wishlist === null) {
        throw new Error(
            "Assignment not found or draw has not been completed."
        );
    }

    return { eventId, ...wishlist };
}

module.exports = {
    addWishlistItem,
    getMyWishlist,
    updateWishlistItem,
    deleteWishlistItem,
    getAssignedRecipientWishlist
};
