const {
    createEventId,
    createInviteCode
} = require("../utils/ids");

async function createEvent(input, eventRepository) {
    if (!input || typeof input !== "object") {
        throw new Error("Event details are required.");
    }

    const name = typeof input.name === "string"
        ? input.name.trim()
        : "";

    const displayName = typeof input.displayName === "string"
        ? input.displayName.trim()
        : "";

    const organizerId = typeof input.organizerId === "string"
        ? input.organizerId.trim()
        : "";

    const budget = Number(input.budget);

    const currency = (
        input.currency || "INR"
    ).trim().toUpperCase();

    if (name.length < 3 || name.length > 80) {
        throw new Error("Event name must be between 3 and 80 characters.");
    }

    if (displayName.length < 1 || displayName.length > 40) {
        throw new Error("Display name must be between 1 and 40 characters.");
    }

    if (!Number.isFinite(budget) || budget <= 0) {
        throw new Error("Budget must be a positive number.");
    }

    if (!organizerId) {
        throw new Error("Organizer ID is required.");
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
        throw new Error("Currency must be a valid three-letter code.");
    }

    if (
        !eventRepository ||
        typeof eventRepository.createEventIfCodeAvailable !== "function"
    ) {
        throw new Error("Event repository is not configured.");
    }

    for (let attempt = 0; attempt < 5; attempt++) {
        const event = {
            eventId: createEventId(),
            name,
            displayName,
            budget,
            currency,
            organizerId,
            inviteCode: createInviteCode(),
            status: "OPEN",
            createdAt: new Date().toISOString()
        };

        const saved = await eventRepository
            .createEventIfCodeAvailable(event);

        if (saved) {
            return event;
        }
    }

    throw new Error("Could not generate a unique invite code. Please try again.");
}

module.exports = { createEvent };