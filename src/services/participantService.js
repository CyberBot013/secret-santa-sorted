
const { generateAssignments } = require("../algorithms/secretSanta");

async function processDeparture(
    eventId,
    departingUserId,
    actorUserId,
    repository,
    action
) {
    if (!eventId || !departingUserId || !actorUserId) {
        throw new Error("Event ID and user IDs are required.");
    }

    const event = await repository.getEventById(eventId);

    if (!event) {
        throw new Error("Event not found.");
    }

    const actor = await repository.getParticipant(eventId, actorUserId);

    if (!actor) {
        throw new Error("You are not a member of this event.");
    }

    const departing = await repository.getParticipant(
        eventId,
        departingUserId
    );

    if (!departing) {
        throw new Error("Participant not found.");
    }

    if (action === "REMOVE") {
        if (actor.role !== "ORGANIZER") {
            throw new Error("Only the event organizer can remove participants.");
        }

        if (departingUserId === event.organizerId) {
            throw new Error("The organizer cannot remove themselves this way.");
        }
    } else if (action === "LEAVE") {
        if (actorUserId !== departingUserId) {
            throw new Error("You can only leave an event as yourself.");
        }

        if (
            actor.role === "ORGANIZER" &&
            (await repository.listParticipants(eventId)).length > 1
        ) {
            throw new Error(
                "The organizer cannot leave while other participants remain."
            );
        }
    } else {
        throw new Error("Invalid departure action.");
    }

    const wasDrawn = event.status === "DRAWN";

    const removed = await repository.removeParticipant(
        eventId,
        departingUserId
    );

    if (!removed) {
        throw new Error("Could not remove the participant.");
    }

    const remaining = await repository.listParticipants(eventId);

    let drawStatus = "NOT_DRAWN";

    if (wasDrawn) {
        if (remaining.length >= 2) {
            const assignments = generateAssignments(
                remaining.map(p => ({ userId: p.userId }))
            );

            const saved = await repository.replaceDraw(
                eventId,
                assignments
            );

            if (!saved) {
                await repository.suspendDraw(eventId);
                drawStatus = "SUSPENDED";
            } else {
                drawStatus = "RESHUFFLED";
            }
        } else {
            await repository.suspendDraw(eventId);
            drawStatus = "SUSPENDED";
        }
    }

    let message = action === "LEAVE"
        ? `${removed.displayName} has left the event.`
        : `${removed.displayName} was removed from the event by the organizer.`;

    if (drawStatus === "RESHUFFLED") {
        message += " The Secret Santa draw has been reshuffled. Please check your new assignment.";
    } else if (drawStatus === "SUSPENDED") {
        message += " The draw has been suspended until at least two participants remain.";
    } else {
        message += " The participant list has been updated.";
    }

    if (remaining.length > 0) {
        await repository.addNotification(eventId, {
            type: action === "LEAVE"
                ? "PARTICIPANT_LEFT"
                : "PARTICIPANT_REMOVED",
            message
        });
    }

    return {
        eventId,
        departedParticipant: removed.displayName,
        remainingParticipants: remaining.length,
        drawStatus
    };
}

async function leaveEvent(eventId, userId, repository) {
    return processDeparture(
        eventId,
        userId,
        userId,
        repository,
        "LEAVE"
    );
}

async function removeParticipant(
    eventId,
    targetUserId,
    organizerId,
    repository
) {
    return processDeparture(
        eventId,
        targetUserId,
        organizerId,
        repository,
        "REMOVE"
    );
}

async function getEventNotifications(
    eventId,
    userId,
    after,
    repository
) {
    if (!eventId || !userId) {
        throw new Error("Event ID and user ID are required.");
    }

    const isMember = await repository.isParticipant(eventId, userId);

    if (!isMember) {
        throw new Error("You are not a member of this event.");
    }

    const notifications = await repository.getNotifications(eventId, after);

    if (notifications === null) {
        throw new Error("Event not found.");
    }

    return notifications;
}

module.exports = {
    leaveEvent,
    removeParticipant,
    getEventNotifications
};
