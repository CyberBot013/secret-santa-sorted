
class InMemoryEventRepository {
    constructor() {
        this.events = new Map();
        this.inviteCodes = new Map();
        this.members = new Map();
        this.draws = new Map();
        this.wishlists = new Map();
        this.notifications = new Map();
    }

    
async createEventIfCodeAvailable(event) {
    const code = event.inviteCode.trim().toUpperCase();

    if (this.inviteCodes.has(code)) return false;

    this.events.set(event.eventId, {
        ...event,
        inviteCode: code
    });

    this.inviteCodes.set(code, event.eventId);

    this.members.set(event.eventId, new Map([
        [event.organizerId, {
            userId: event.organizerId,
            displayName: event.displayName,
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

    async getParticipant(eventId, userId) {
        const participant = this.members.get(eventId)?.get(userId);
        return participant ? { ...participant } : null;
    }

    async addParticipantIfAbsent(eventId, userId, displayName) {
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
            displayName,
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

    validateAssignments(eventMembers, assignments) {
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

        return (
            assignmentMap.size === eventMembers.size &&
            usedRecipients.size === eventMembers.size
        ) ? assignmentMap : false;
    }

    async saveDraw(eventId, assignments) {
        const event = this.events.get(eventId);
        const eventMembers = this.members.get(eventId);

        if (!event || !eventMembers) return false;

        if (event.status !== "OPEN" || this.draws.has(eventId)) {
            return false;
        }

        const assignmentMap = this.validateAssignments(
            eventMembers,
            assignments
        );

        if (!assignmentMap) return false;

        this.draws.set(eventId, assignmentMap);
        event.status = "DRAWN";

        return true;
    }

    async replaceDraw(eventId, assignments) {
        const event = this.events.get(eventId);
        const eventMembers = this.members.get(eventId);

        if (!event || !eventMembers || event.status !== "DRAWN") {
            return false;
        }

        if (eventMembers.size < 2) return false;

        const assignmentMap = this.validateAssignments(
            eventMembers,
            assignments
        );

        if (!assignmentMap) return false;

        this.draws.set(eventId, assignmentMap);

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

    async removeParticipant(eventId, userId) {
        const event = this.events.get(eventId);
        const eventMembers = this.members.get(eventId);

        if (!event || !eventMembers || !eventMembers.has(userId)) {
            return null;
        }

        const participant = eventMembers.get(userId);

        eventMembers.delete(userId);

        // Remove the departed member's wishlist.
        this.wishlists.get(eventId)?.delete(userId);

        // Remove any previous draw assignments.
        this.draws.delete(eventId);

        // If the organizer was the only member, close the event.
        if (eventMembers.size === 0) {
            event.status = "CLOSED";
        } else if (event.status === "DRAWN") {
            event.status = "OPEN";
        }

        return { ...participant };
    }

    async suspendDraw(eventId) {
        const event = this.events.get(eventId);

        if (!event) return false;

        this.draws.delete(eventId);
        event.status = "OPEN";

        return true;
    }

    async addNotification(eventId, notification) {
        if (!this.notifications.has(eventId)) {
            this.notifications.set(eventId, []);
        }

        const entry = {
            notificationId: require("node:crypto").randomUUID(),
            createdAt: new Date().toISOString(),
            ...notification
        };

        this.notifications.get(eventId).push(entry);

        return { ...entry };
    }

    async getNotifications(eventId, after) {
        if (!await this.getEventById(eventId)) return null;

        const timestamp = after ? Date.parse(after) : 0;

        if (!Number.isFinite(timestamp)) {
            throw new Error("Invalid notification timestamp.");
        }

        return (this.notifications.get(eventId) || [])
            .filter(item => Date.parse(item.createdAt) > timestamp)
            .map(({ notificationId, message, type, createdAt }) => ({
                notificationId,
                message,
                type,
                createdAt
            }));
    }

    async getWishlist(eventId, userId) {
        if (!await this.isParticipant(eventId, userId)) {
            return null;
        }

        const items = this.wishlists.get(eventId)?.get(userId) ?? [];

        return items.map(item => ({ ...item }));
    }

    async addWishlistItem(eventId, userId, item) {
        if (!await this.isParticipant(eventId, userId)) {
            return false;
        }

        if (!this.wishlists.has(eventId)) {
            this.wishlists.set(eventId, new Map());
        }

        const eventWishlists = this.wishlists.get(eventId);

        if (!eventWishlists.has(userId)) {
            eventWishlists.set(userId, []);
        }

        eventWishlists.get(userId).push({ ...item });

        return true;
    }

    async updateWishlistItem(eventId, userId, itemId, updates) {
        if (!await this.isParticipant(eventId, userId)) {
            return null;
        }

        const items = this.wishlists.get(eventId)?.get(userId);

        if (!items) return null;

        const item = items.find(existing => existing.itemId === itemId);

        if (!item) return null;

        Object.assign(item, updates);

        return { ...item };
    }

    async deleteWishlistItem(eventId, userId, itemId) {
        if (!await this.isParticipant(eventId, userId)) {
            return false;
        }

        const items = this.wishlists.get(eventId)?.get(userId);

        if (!items) return false;

        const index = items.findIndex(item => item.itemId === itemId);

        if (index === -1) return false;

        items.splice(index, 1);

        return true;
    }

    async getWishlistForAssignedRecipient(eventId, giverId) {
        const event = this.events.get(eventId);

        if (!event || event.status !== "DRAWN") {
            return null;
        }

        const assignmentMap = this.draws.get(eventId);

        if (!assignmentMap || !assignmentMap.has(giverId)) {
            return null;
        }

        const recipientId = assignmentMap.get(giverId);
        const items = this.wishlists.get(eventId)?.get(recipientId) ?? [];

        return {
            userId: recipientId,
            items: items.map(item => ({ ...item }))
        };
    }
}

module.exports = { InMemoryEventRepository };
