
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

    const organizerId = typeof input.organizerId === "string"
        ? input.organizerId.trim()
        : "";

    const budget = Number(input.budget);

    const currency = (
        input.currency || "INR"
    ).trim().toUpperCase();

    // Validate event name
    if (name.length < 3 || name.length > 80) {
        throw new Error("Event name must be between 3 and 80 characters.");
    }

    // Validate budget
    if (!Number.isFinite(budget) || budget <= 0) {
        throw new Error("Budget must be a positive number.");
    }

    // Validate organizer
    if (!organizerId) {
        throw new Error("Organizer ID is required.");
    }

    // Validate currency
    if (!/^[A-Z]{3}$/.test(currency)) {
        throw new Error("Currency must be a valid three-letter code.");
    }

    // Check repository
    if (
        !eventRepository ||
        typeof eventRepository.createEventIfCodeAvailable !== "function"
    ) {
        throw new Error("Event repository is not configured.");
    }

    // Try generating a unique invite code
    for (let attempt = 0; attempt < 5; attempt++) {
        const event = {
            eventId: createEventId(),
            name,
            budget,
            currency,
            organizerId,
            inviteCode: createInviteCode(),
            status: "OPEN",
            createdAt: new Date().toISOString()
        };

        // The repository must save the event and claim its invite
        // code atomically, including the organizer's membership.
        const saved = await eventRepository
            .createEventIfCodeAvailable(event);

        if (saved) {
            return event;
        }
    }

    throw new Error("Could not generate a unique invite code. Please try again.");
}

module.exports = { createEvent };
