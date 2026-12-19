
async function getEventDetails(eventId, userId, repository) {
    if (!eventId || !userId) {
        throw new Error("Event ID and user ID are required.");
    }

    const event = await repository.getEventById(eventId);

    if (!event) {
        throw new Error("Event not found.");
    }

    const isMember = await repository.isParticipant(eventId, userId);

    if (!isMember) {
        throw new Error("You are not a member of this event.");
    }

    // Do not expose the invite code through this endpoint.
    const { inviteCode, ...safeEvent } = event;

    return safeEvent;
}

async function listEventParticipants(eventId, userId, repository) {
    if (!eventId || !userId) {
        throw new Error("Event ID and user ID are required.");
    }

    const isMember = await repository.isParticipant(eventId, userId);

    if (!isMember) {
        throw new Error("You are not a member of this event.");
    }

    const participants = await repository.listParticipants(eventId);

    if (participants === null) {
        throw new Error("Event not found.");
    }

    return participants;
}

module.exports = {
    getEventDetails,
    listEventParticipants
};
