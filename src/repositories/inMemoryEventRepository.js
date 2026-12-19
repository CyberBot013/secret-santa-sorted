
class InMemoryEventRepository {
    constructor() {
        this.events = new Map();
        this.inviteCodes = new Map();
        this.members = new Map();
    }

    // Create an event and register its organizer.
    async createEventIfCodeAvailable(event) {
        const code = event.inviteCode.toUpperCase();

        if (this.inviteCodes.has(code)) {
            return false;
        }

        this.events.set(event.eventId, {
            ...event,
            inviteCode: code
        });

        this.inviteCodes.set(code, event.eventId);

        this.members.set(event.eventId, new Map([
            [
                event.organizerId,
                {
                    userId: event.organizerId,
                    role: "ORGANIZER",
                    joinedAt: event.createdAt
                }
            ]
        ]));

        return true;
    }

    // Find an event using its invite code.
    async findEventByInviteCode(code) {
        const eventId = this.inviteCodes.get(
            code.toUpperCase()
        );

        if (!eventId) {
            return null;
        }

        return this.getEventById(eventId);
    }

    // Retrieve event details.
    async getEventById(eventId) {
        const event = this.events.get(eventId);

        return event ? { ...event } : null;
    }

    // Check event membership.
    async isParticipant(eventId, userId) {
        return this.members.get(eventId)?.has(userId) ?? false;
    }

    // Add a participant without allowing duplicates.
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

    // Return everyone registered in an event.
    async listParticipants(eventId) {
        const eventMembers = this.members.get(eventId);

        if (!eventMembers) {
            return null;
        }

        return Array.from(
            eventMembers.values(),
            participant => ({ ...participant })
        );
    }
}

module.exports = { InMemoryEventRepository };
