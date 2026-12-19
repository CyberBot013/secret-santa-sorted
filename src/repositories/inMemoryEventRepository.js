class InMemoryEventRepository {
    constructor() {
        this.events = new Map();
        this.inviteCodes = new Map();
        this.members = new Map();
        this.draws = new Map();
    }

    async createEventIfCodeAvailable(event) {
        const code = event.inviteCode.toUpperCase();

        if (this.inviteCodes.has(code)) return false;

        this.events.set(event.eventId, {
            ...event,
            inviteCode: code
        });

        this.inviteCodes.set(code, event.eventId);

        this.members.set(event.eventId, new Map([
            [event.organizerId, {
                userId: event.organizerId,
                role: "ORGANIZER",
                joinedAt: event.createdAt
            }]
        ]));

        return true;
    }

    async findEventByInviteCode(code) {
        const eventId = this.inviteCodes.get(code.toUpperCase());

        return eventId ? this.getEventById(eventId) : null;
    }

    async getEventById(eventId) {
        const event = this.events.get(eventId);
        return event ? { ...event } : null;
    }

    async isParticipant(eventId, userId) {
        return this.members.get(eventId)?.has(userId) ?? false;
    }

    async addParticipantIfAbsent(eventId, userId) {
        const event = this.events.get(eventId);

        if (!event) {
            return { added: false, reason: "EVENT_NOT_FOUND" };
        }

        if (event.status !== "OPEN") {
            return { added: false, reason: "EVENT_CLOSED" };
        }

        const eventMembers = this.members.get(eventId);

        if (eventMembers.has(userId)) {
            return { added: false, reason: "ALREADY_MEMBER" };
        }

        const participant = {
            userId,
            role: "PARTICIPANT",
            joinedAt: new Date().toISOString()
        };

        eventMembers.set(userId, participant);

        return {
            added: true,
            participant: { ...participant }
        };
    }

    async listParticipants(eventId) {
        const eventMembers = this.members.get(eventId);

        if (!eventMembers) return null;

        return Array.from(
            eventMembers.values(),
            participant => ({ ...participant })
        );
    }

    // Store the draw without exposing the full assignment map.
    async saveDraw(eventId, assignments) {
        const event = this.events.get(eventId);
        const eventMembers = this.members.get(eventId);

        if (!event || !eventMembers) return false;
        if (event.status !== "OPEN" || this.draws.has(eventId)) {
            return false;
        }

        if (
            !Array.isArray(assignments) ||
            assignments.length !== eventMembers.size
        ) {
            return false;
        }

        const assignmentMap = new Map();
        const usedRecipients = new Set();

        for (const assignment of assignments) {
            const { giverId, recipientId } = assignment;

            if (
                !eventMembers.has(giverId) ||
                !eventMembers.has(recipientId) ||
                giverId === recipientId ||
                assignmentMap.has(giverId) ||
                usedRecipients.has(recipientId)
            ) {
                return false;
            }

            assignmentMap.set(giverId, recipientId);
            usedRecipients.add(recipientId);
        }

        if (
            assignmentMap.size !== eventMembers.size ||
            usedRecipients.size !== eventMembers.size
        ) {
            return false;
        }

        this.draws.set(eventId, assignmentMap);
        event.status = "DRAWN";

        return true;
    }

    async getAssignmentForGiver(eventId, giverId) {
        const assignmentMap = this.draws.get(eventId);

        if (!assignmentMap || !assignmentMap.has(giverId)) {
            return null;
        }

        return {
            giverId,
            recipientId: assignmentMap.get(giverId)
        };
    }
}

module.exports = { InMemoryEventRepository };