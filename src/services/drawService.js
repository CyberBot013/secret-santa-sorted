const {
    generateAssignments
} = require("../algorithms/secretSanta");

async function drawEvent(eventId, userId, repository) {
    if (!eventId || !userId) {
        throw new Error("Event ID and user ID are required.");
    }

    const event = await repository.getEventById(eventId);

    if (!event) {
        throw new Error("Event not found.");
    }

    console.log("DRAW AUTH DEBUG");
    console.log("Organizer ID:", event.organizerId);
    console.log("Request User ID:", userId);
    console.log("IDs match:", event.organizerId === userId);

    if (event.organizerId !== userId) {
        throw new Error("Only the event organizer can start the draw.");
    }

    if (event.status !== "OPEN") {
        throw new Error("The draw has already been completed.");
    }

    const participants = await repository.listParticipants(eventId);

    if (!participants || participants.length < 2) {
        throw new Error("At least two participants are required.");
    }

    const assignments = generateAssignments(
        participants.map(p => ({ userId: p.userId }))
    );

    const saved = await repository.saveDraw(eventId, assignments);

    if (!saved) {
        throw new Error("Could not save the draw.");
    }

    return {
        eventId,
        status: "DRAWN",
        participantCount: participants.length
    };
}

async function getMyAssignment(eventId, userId, repository) {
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

    if (event.status !== "DRAWN") {
        throw new Error("The draw has not been completed yet.");
    }

    const assignment = await repository.getAssignmentForGiver(
        eventId,
        userId
    );

    if (!assignment) {
        throw new Error("Assignment not found.");
    }

    const recipient = await repository.getParticipant(
        eventId,
        assignment.recipientId
    );

    if (!recipient) {
        throw new Error("Recipient not found.");
    }

    return {
        eventId,
        recipientName: recipient.displayName
    };
}

module.exports = {
    drawEvent,
    getMyAssignment
};