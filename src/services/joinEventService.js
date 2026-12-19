
async function joinEvent(input, eventRepository) {
    if (!input || typeof input !== "object") {
        throw new Error("Join details are required.");
    }

    const userId = typeof input.userId === "string"
        ? input.userId.trim()
        : "";

    const inviteCode = typeof input.inviteCode === "string"
        ? input.inviteCode.trim().toUpperCase()
        : "";

    if (!userId) {
        throw new Error("User ID is required.");
    }

    if (!inviteCode) {
        throw new Error("Invite code is required.");
    }

    if (
        !eventRepository ||
        typeof eventRepository.findEventByInviteCode !== "function" ||
        typeof eventRepository.addParticipantIfAbsent !== "function"
    ) {
        throw new Error("Event repository is not configured.");
    }

    const event = await eventRepository.findEventByInviteCode(inviteCode);

    if (!event) {
        throw new Error("Invalid invite code.");
    }

    const result = await eventRepository.addParticipantIfAbsent(
        event.eventId,
        userId
    );

    if (!result.added) {
        const messages = {
            ALREADY_MEMBER: "You are already a participant in this event.",
            EVENT_CLOSED: "This event is closed.",
            EVENT_NOT_FOUND: "Event not found."
        };

        throw new Error(
            messages[result.reason] || "Could not join the event."
        );
    }

    return {
        eventId: event.eventId,
        eventName: event.name,
        participant: result.participant
    };
}

module.exports = { joinEvent };
