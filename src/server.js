const {
    leaveEvent,
    removeParticipant,
    getEventNotifications
} = require("./services/participantService");
require("dotenv").config();
const {
    drawEvent,
    getMyAssignment
} = require("./services/drawService");

const http = require("node:http");

const {
    addWishlistItem,
    getMyWishlist,
    updateWishlistItem,
    deleteWishlistItem,
    getAssignedRecipientWishlist
} = require("./services/wishlistService");

const { InMemoryEventRepository } = require("./repositories/inMemoryEventRepository");
const { createEvent } = require("./services/eventService");
const { joinEvent } = require("./services/joinEventService");

const {
    getEventDetails,
    listEventParticipants
} = require("./services/eventQueryService");

const { authenticateRequest } = require("./middleware/cognitoAuth");

const repository = new InMemoryEventRepository();

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-User-Id, Authorization"
};

function sendJSON(res, statusCode, payload) {
    res.writeHead(statusCode, {
        ...corsHeaders,
        "Content-Type": "application/json"
    });

    res.end(JSON.stringify(payload));
}

function sendSuccess(res, statusCode, data, message) {
    sendJSON(res, statusCode, {
        success: true,
        message,
        data
    });
}

function sendError(res, statusCode, message) {
    sendJSON(res, statusCode, {
        success: false,
        message
    });
}

async function readJSON(req) {
    let body = "";
    const maxSize = 1024 * 1024;

    for await (const chunk of req) {
        body += chunk;

        if (Buffer.byteLength(body) > maxSize) {
            const error = new Error("Request body is too large.");
            error.statusCode = 413;
            throw error;
        }
    }

    if (!body.trim()) {
        return {};
    }

    try {
        return JSON.parse(body);
    } catch {
        const error = new Error("Invalid JSON request body.");
        error.statusCode = 400;
        throw error;
    }
}

function getDemoUserId(req) {
    const userId = req.headers["x-user-id"];

    return typeof userId === "string" ? userId.trim() : "";
}

function getErrorStatus(error) {
    if (error.statusCode) return error.statusCode;

    const message = error.message.toLowerCase();

    if (
        message.includes("not a member") ||
        message.includes("only the event organizer")
    ) return 403;

    if (
    message.includes("already been completed") ||
    message.includes("draw has not been completed") ||
    message.includes("already a participant") ||
    message.includes("event is closed") ||
    message.includes("organizer cannot leave") ||
    message.includes("could not reshuffle")
) return 409;

    if (
        message.includes("not found") ||
        message.includes("invalid invite code") ||
        message.includes("assignment not found")
    ) return 404;

    if (
        message.includes("required") ||
        message.includes("must be") ||
        message.includes("budget") ||
        message.includes("currency") ||
        message.includes("between") ||
        message.includes("item name") ||
        message.includes("description") ||
        message.includes("valid http") ||
        message.includes("update data") ||
        message.includes("at least one field") ||
        message.includes("must be a string")
    ) return 400;

    return 500;
}

function createAppServer() {
    return http.createServer(async (req, res) => {
        try {
            const url = new URL(req.url, "http://localhost");
            const path = url.pathname;

            // Handle browser preflight requests.
            if (req.method === "OPTIONS") {
                res.writeHead(204, corsHeaders);
                return res.end();
            }

            // Health check does not require authentication.
            if (req.method === "GET" && path === "/api/v1/health") {
                return sendSuccess(
                    res,
                    200,
                    { status: "healthy" },
                    "Secret Santa backend is running!"
                );
            }

            // Authenticate using Cognito or temporary demo identity.
            let userId;

            if (process.env.AUTH_MODE === "cognito") {
                userId = await authenticateRequest(req);
            } else {
                userId = getDemoUserId(req);

                if (!userId) {
                    return sendError(
                        res,
                        401,
                        "Missing X-User-Id header."
                    );
                }
            }

            // CREATE EVENT
            if (req.method === "POST" && path === "/api/v1/events") {
                const body = await readJSON(req);

                const event = await createEvent(
                    {
                        ...body,
                        organizerId: userId,
                        displayName: body.displayName
                    },
                    repository
                );

                return sendSuccess(
                    res,
                    201,
                    event,
                    "Event created successfully."
                );
            }

            // JOIN EVENT
            if (
                req.method === "POST" &&
                path === "/api/v1/events/join"
            ) {
                const body = await readJSON(req);

                const result = await joinEvent(
                    {
                        userId,
                        inviteCode: body.inviteCode,
                        displayName: body.displayName
                    },
                    repository
                );

                return sendSuccess(
                    res,
                    200,
                    result,
                    "Joined event successfully."
                );
            }

            // START SECRET SANTA DRAW
            const drawMatch = path.match(
                /^\/api\/v1\/events\/([^/]+)\/draw$/
            );

            if (req.method === "POST" && drawMatch) {
                const eventId = decodeURIComponent(drawMatch[1]);

                const result = await drawEvent(
                    eventId,
                    userId,
                    repository
                );

                return sendSuccess(
                    res,
                    200,
                    result,
                    "Secret Santa draw completed successfully."
                );
            }

            // GET MY PRIVATE ASSIGNMENT
            const assignmentMatch = path.match(
                /^\/api\/v1\/events\/([^/]+)\/assignment\/me$/
            );

            if (req.method === "GET" && assignmentMatch) {
                const eventId = decodeURIComponent(assignmentMatch[1]);

                const result = await getMyAssignment(
                    eventId,
                    userId,
                    repository
                );

                return sendSuccess(
                    res,
                    200,
                    result,
                    "Your assignment was retrieved successfully."
                );
            }

            // LIST PARTICIPANTS
            const participantsMatch = path.match(
                /^\/api\/v1\/events\/([^/]+)\/participants$/
            );

            if (req.method === "GET" && participantsMatch) {
                const eventId = decodeURIComponent(participantsMatch[1]);

                const participants = await listEventParticipants(
                    eventId,
                    userId,
                    repository
                );

                return sendSuccess(
                    res,
                    200,
                    participants,
                    "Participants retrieved successfully."
                );
            }
            // LEAVE EVENT
const leaveMatch = path.match(
    /^\/api\/v1\/events\/([^/]+)\/leave$/
);

if (req.method === "POST" && leaveMatch) {
    const eventId = decodeURIComponent(leaveMatch[1]);

    const result = await leaveEvent(
        eventId,
        userId,
        repository
    );

    return sendSuccess(res, 200, result, "You left the event.");
}

// REMOVE PARTICIPANT (ORGANIZER ONLY)
const removeMatch = path.match(
    /^\/api\/v1\/events\/([^/]+)\/participants\/([^/]+)$/
);

if (req.method === "DELETE" && removeMatch) {
    const eventId = decodeURIComponent(removeMatch[1]);
    const targetUserId = decodeURIComponent(removeMatch[2]);

    const result = await removeParticipant(
        eventId,
        targetUserId,
        userId,
        repository
    );

    return sendSuccess(
        res,
        200,
        result,
        "Participant removed successfully."
    );
}

// GET EVENT NOTIFICATIONS
const notificationsMatch = path.match(
    /^\/api\/v1\/events\/([^/]+)\/notifications$/
);

if (req.method === "GET" && notificationsMatch) {
    const eventId = decodeURIComponent(notificationsMatch[1]);
    const after = url.searchParams.get("after") || "";

    const result = await getEventNotifications(
        eventId,
        userId,
        after,
        repository
    );

    return sendSuccess(res, 200, result);
}
            // GET EVENT DETAILS
            const eventMatch = path.match(
                /^\/api\/v1\/events\/([^/]+)$/
            );

            if (req.method === "GET" && eventMatch) {
                const eventId = decodeURIComponent(eventMatch[1]);

                const event = await getEventDetails(
                    eventId,
                    userId,
                    repository
                );

                return sendSuccess(
                    res,
                    200,
                    event,
                    "Event retrieved successfully."
                );
            }

            // GET MY WISHLIST
            const myWishlistMatch = path.match(
                /^\/api\/v1\/events\/([^/]+)\/wishlist$/
            );

            if (req.method === "GET" && myWishlistMatch) {
                const eventId = decodeURIComponent(myWishlistMatch[1]);

                const result = await getMyWishlist(
                    eventId,
                    userId,
                    repository
                );

                return sendSuccess(res, 200, result);
            }

            // ADD WISHLIST ITEM
            if (req.method === "POST" && myWishlistMatch) {
                const eventId = decodeURIComponent(myWishlistMatch[1]);
                const body = await readJSON(req);

                const result = await addWishlistItem(
                    eventId,
                    userId,
                    body,
                    repository
                );

                return sendSuccess(res, 201, result);
            }

            // GET ASSIGNED RECIPIENT'S WISHLIST
            const recipientWishlistMatch = path.match(
                /^\/api\/v1\/events\/([^/]+)\/wishlist\/recipient$/
            );

            if (req.method === "GET" && recipientWishlistMatch) {
                const eventId = decodeURIComponent(recipientWishlistMatch[1]);

                const result = await getAssignedRecipientWishlist(
                    eventId,
                    userId,
                    repository
                );

                return sendSuccess(res, 200, result);
            }

            // UPDATE OR DELETE WISHLIST ITEM
            const wishlistItemMatch = path.match(
                /^\/api\/v1\/events\/([^/]+)\/wishlist\/([^/]+)$/
            );

            if (req.method === "PATCH" && wishlistItemMatch) {
                const eventId = decodeURIComponent(wishlistItemMatch[1]);
                const itemId = decodeURIComponent(wishlistItemMatch[2]);
                const body = await readJSON(req);

                const result = await updateWishlistItem(
                    eventId,
                    userId,
                    itemId,
                    body,
                    repository
                );

                return sendSuccess(res, 200, result);
            }

            if (req.method === "DELETE" && wishlistItemMatch) {
                const eventId = decodeURIComponent(wishlistItemMatch[1]);
                const itemId = decodeURIComponent(wishlistItemMatch[2]);

                const result = await deleteWishlistItem(
                    eventId,
                    userId,
                    itemId,
                    repository
                );

                return sendSuccess(res, 200, result);
            }

            return sendError(res, 404, "Endpoint not found.");

        } catch (error) {
            console.error("API error:", error.message);

            return sendError(
                res,
                getErrorStatus(error),
                error.message
            );
        }
    });
}

// Start server when this file is run directly.
if (require.main === module) {
    const port = Number(process.env.PORT) || 3000;
    const server = createAppServer();

    server.listen(port, "0.0.0.0", () => {
        console.log("Secret Santa API is running!");
        console.log(`Local URL: http://localhost:${port}`);
        console.log(`Health check: http://localhost:${port}/api/v1/health`);
        console.log(
            `Authentication mode: ${process.env.AUTH_MODE || "demo"}`
        );
    });
}

module.exports = { createAppServer };

