import "aws-amplify/auth/enable-oauth-listener";

import { Amplify } from "aws-amplify";
import { Hub } from "aws-amplify/utils";

import {
    signInWithRedirect,
    getCurrentUser,
    fetchAuthSession,
    signOut
} from "aws-amplify/auth";

// ================================================
// COGNITO CONFIGURATION
// ================================================

Amplify.configure({
    Auth: {
        Cognito: {
            userPoolId: "ap-south-1_koM1RlyYY",
            userPoolClientId: "5h08icegl4ugaqvl6hl8agc0ek",
            loginWith: {
                oauth: {
                    domain: "ap-south-1kom1rlyyy.auth.ap-south-1.amazoncognito.com",
                    scopes: ["openid", "email"],
                    redirectSignIn: ["http://localhost:5173/"],
                    redirectSignOut: ["http://localhost:5173/"],
                    responseType: "code"
                }
            }
        }
    }
});

// ================================================
// APPLICATION STATE
// ================================================

let currentUserId = null;
let currentEventId = null;
let currentEvent = null;
let currentInviteCode = null;
let restoringDashboard = false;

// ================================================
// AUTHENTICATED API HELPER
// ================================================

async function authenticatedFetch(endpoint, options = {}) {
    const session = await fetchAuthSession();
    const accessToken = session.tokens?.accessToken?.toString();

    if (!accessToken) {
        throw new Error("Please log in before performing this action.");
    }

    const headers = {
        ...options.headers,
        Authorization: `Bearer ${accessToken}`
    };

    return fetch(`http://localhost:3000${endpoint}`, {
        ...options,
        headers
    });
}

async function apiRequest(endpoint, options = {}) {
    const response = await authenticatedFetch(endpoint, options);

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error("The server returned an invalid response.");
    }

    if (!response.ok) {
        throw new Error(result.message || "Something went wrong.");
    }

    return result.data;
}

// ================================================
// CUSTOM FESTIVE FORM MODAL
// ================================================

function installCustomFormModalStyles() {
    if (document.getElementById("ss-custom-form-styles")) return;

    const style = document.createElement("style");
    style.id = "ss-custom-form-styles";

    style.textContent = `
        .ss-name-overlay {
            position: fixed;
            inset: 0;
            z-index: 10000;
            display: grid;
            place-items: center;
            padding: 20px;
            background: rgba(2, 12, 9, .76);
            backdrop-filter: blur(9px);
            -webkit-backdrop-filter: blur(9px);
            opacity: 0;
            transition: opacity .2s ease;
        }

        .ss-name-overlay.ss-visible {
            opacity: 1;
        }

        .ss-name-dialog {
            width: min(100%, 460px);
            max-height: min(90vh, 760px);
            overflow-y: auto;
            box-sizing: border-box;
            padding: 32px;
            color: #f5f4ec;
            text-align: left;
            background: linear-gradient(145deg, #123c2d, #09251d 72%);
            border: 1px solid rgba(222, 190, 117, .42);
            border-radius: 22px;
            box-shadow: 0 24px 80px rgba(0, 0, 0, .48);
            transform: translateY(12px) scale(.98);
            transition: transform .2s ease;
            font-family: inherit;
        }

        .ss-name-overlay.ss-visible .ss-name-dialog {
            transform: translateY(0) scale(1);
        }

        .ss-name-kicker {
            margin: 0 0 10px;
            color: #dfc17e;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: .2em;
            text-transform: uppercase;
        }

        .ss-name-title {
            margin: 0 0 9px;
            color: #fffaf0;
            font-family: inherit;
            font-size: clamp(24px, 5vw, 30px);
            line-height: 1.15;
            font-weight: 800;
        }

        .ss-name-description {
            margin: 0 0 23px;
            color: rgba(245,244,236,.76);
            font-size: 14px;
            line-height: 1.6;
        }

        .ss-name-field {
            margin: 0 0 14px;
        }

        .ss-name-label {
            display: block;
            margin: 0 0 8px;
            color: #eee6d3;
            font-size: 13px;
            font-weight: 700;
        }

        .ss-name-input {
            display: block;
            width: 100%;
            box-sizing: border-box;
            padding: 13px 15px;
            color: #fffaf0;
            background: rgba(3, 17, 13, .62);
            border: 1px solid rgba(226, 199, 142, .45);
            border-radius: 11px;
            outline: none;
            font: inherit;
            font-size: 16px;
            transition: border-color .18s ease, box-shadow .18s ease;
        }

        .ss-name-input:focus {
            border-color: #e3c47e;
            box-shadow: 0 0 0 3px rgba(227,196,126,.16);
        }

        .ss-name-error {
            min-height: 18px;
            margin: 7px 0 0;
            color: #ffb6a9;
            font-size: 12px;
        }

        .ss-name-actions {
            display: flex;
            justify-content: flex-end;
            gap: 10px;
            margin-top: 20px;
        }

        .ss-name-button {
            min-width: 104px;
            padding: 11px 17px;
            border: 1px solid transparent;
            border-radius: 999px;
            cursor: pointer;
            font: inherit;
            font-size: 14px;
            font-weight: 750;
            transition: transform .15s ease, filter .15s ease;
        }

        .ss-name-button:hover {
            transform: translateY(-1px);
            filter: brightness(1.07);
        }

        .ss-name-cancel {
            color: #e8e3d7;
            background: rgba(255,255,255,.08);
            border-color: rgba(255,255,255,.15);
        }

        .ss-name-continue {
            color: #17251b;
            background: linear-gradient(135deg, #f0d99c, #d7b76d);
            box-shadow: 0 5px 18px rgba(0,0,0,.18);
        }

        @media (max-width: 480px) {
            .ss-name-dialog {
                padding: 25px 21px;
            }

            .ss-name-actions {
                flex-direction: column-reverse;
            }

            .ss-name-button {
                width: 100%;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            .ss-name-overlay,
            .ss-name-dialog,
            .ss-name-input,
            .ss-name-button {
                transition: none;
            }
        }
    `;

    document.head.appendChild(style);
}

function showCustomFormModal({ title, description, fields }) {
    installCustomFormModalStyles();

    return new Promise(resolve => {
        const overlay = document.createElement("div");
        overlay.className = "ss-name-overlay";

        const dialog = document.createElement("section");
        dialog.className = "ss-name-dialog";
        dialog.setAttribute("role", "dialog");
        dialog.setAttribute("aria-modal", "true");

        const kicker = document.createElement("p");
        kicker.className = "ss-name-kicker";
        kicker.textContent = "🎄 Secret Santa, Sorted";

        const heading = document.createElement("h2");
        heading.className = "ss-name-title";
        heading.textContent = title;

        const detail = document.createElement("p");
        detail.className = "ss-name-description";
        detail.textContent = description;

        const form = document.createElement("form");
        form.className = "ss-name-form";

        const inputs = {};

        fields.forEach(field => {
            const wrapper = document.createElement("div");
            wrapper.className = "ss-name-field";

            const label = document.createElement("label");
            label.className = "ss-name-label";
            label.textContent = field.label;
            label.htmlFor = `ss-field-${field.name}`;

            const input = document.createElement("input");
            input.className = "ss-name-input";
            input.id = `ss-field-${field.name}`;
            input.name = field.name;
            input.type = field.type || "text";
            input.placeholder = field.placeholder || "";
            input.required = field.required !== false;

            if (field.value !== undefined && field.value !== null) {
                input.value = String(field.value);
            }

            if (field.maxLength) {
                input.maxLength = field.maxLength;
            }

            if (field.min !== undefined) {
                input.min = String(field.min);
            }

            if (field.step !== undefined) {
                input.step = String(field.step);
            }

            if (field.autocomplete) {
                input.autocomplete = field.autocomplete;
            }

            if (field.inputMode) {
                input.inputMode = field.inputMode;
            }

            wrapper.append(label, input);
            form.appendChild(wrapper);
            inputs[field.name] = input;
        });

        const error = document.createElement("p");
        error.className = "ss-name-error";
        error.setAttribute("aria-live", "polite");

        const actions = document.createElement("div");
        actions.className = "ss-name-actions";

        const cancelButton = document.createElement("button");
        cancelButton.className = "ss-name-button ss-name-cancel";
        cancelButton.type = "button";
        cancelButton.textContent = "Cancel";

        const continueButton = document.createElement("button");
        continueButton.className = "ss-name-button ss-name-continue";
        continueButton.type = "submit";
        continueButton.textContent = "Continue";

        actions.append(cancelButton, continueButton);
        form.append(error, actions);
        dialog.append(kicker, heading, detail, form);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);

        let settled = false;

        const finish = value => {
            if (settled) return;
            settled = true;
            overlay.remove();
            resolve(value);
        };

        cancelButton.addEventListener("click", () => finish(null));

        overlay.addEventListener("click", event => {
            if (event.target === overlay) finish(null);
        });

        form.addEventListener("submit", event => {
            event.preventDefault();

            const values = {};

            for (const field of fields) {
                const value = inputs[field.name].value.trim();

                if (field.required !== false && !value) {
                    error.textContent = field.validationMessage ||
                        `Please enter ${field.label.toLowerCase()}.`;
                    inputs[field.name].focus();
                    return;
                }

                if (field.type === "number" && value) {
                    const number = Number(value);

                    if (!Number.isFinite(number) ||
                        (field.min !== undefined && number < field.min)) {
                        error.textContent = field.validationMessage ||
                            `Please enter a valid ${field.label.toLowerCase()}.`;
                        inputs[field.name].focus();
                        return;
                    }
                }

                values[field.name] = value;
            }

            finish(values);
        });

        document.addEventListener("keydown", function escapeHandler(event) {
            if (event.key === "Escape" && !settled) {
                document.removeEventListener("keydown", escapeHandler);
                finish(null);
            }
        });

        requestAnimationFrame(() => {
            overlay.classList.add("ss-visible");
            const firstInput = Object.values(inputs)[0];
            firstInput?.focus();
        });
    });
}

// ================================================
// DASHBOARD HELPERS
// ================================================

function showDashboard() {
    const dashboard = document.getElementById("dashboard");
    if (!dashboard) return;

    dashboard.hidden = false;

    document.getElementById("home")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    setTimeout(() => {
        dashboard.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }, 100);
}

function setDashboardMessage(elementId, message) {
    const element = document.getElementById(elementId);
    if (element) element.textContent = message;
}

function updateDashboardDetails(data, inviteCode) {
    currentEvent = data;

    document.getElementById("dashboard-event-name").textContent =
        data.name || "Your Secret Santa Event";

    document.getElementById("dashboard-event-meta").textContent =
        `Budget: ${data.budget ? `₹${data.budget}` : "Not specified"}`;

    document.getElementById("dashboard-status").textContent =
        data.status || "OPEN";

    const code = inviteCode || data.inviteCode || currentInviteCode;

    document.getElementById("dashboard-invite-code").textContent =
        code || "--------";

    if (code) currentInviteCode = code;

    // Show the Leave Event button only to non-organizers.
    const leaveButton = document.getElementById("leave-event-btn");

    if (leaveButton) {
        leaveButton.hidden = data.organizerId === currentUserId;
    }
}

async function loadEventDetails() {
    if (!currentEventId) return;

    const data = await apiRequest(
        `/api/v1/events/${encodeURIComponent(currentEventId)}`
    );

    updateDashboardDetails(data, currentInviteCode);
}

async function loadParticipants() {
    if (!currentEventId) return;

    const list = document.getElementById("participant-list");

    if (list) {
        list.replaceChildren();
    }

    setDashboardMessage(
        "participant-count",
        "Loading participants..."
    );

    try {
        const participants = await apiRequest(
            `/api/v1/events/${encodeURIComponent(currentEventId)}/participants`
        );

        const safeParticipants = Array.isArray(participants)
            ? participants
            : [];

        setDashboardMessage(
            "participant-count",
            `${safeParticipants.length} participant(s) joined`
        );

        if (!list) return;

        list.replaceChildren();

        const isOrganizer =
            currentEvent?.organizerId === currentUserId;

        safeParticipants.forEach((participant, index) => {
            const item = document.createElement("li");

            const name = participant.displayName ||
                `Participant ${index + 1}`;

            const role = participant.role === "ORGANIZER"
                ? " (Organizer)"
                : "";

            const nameSpan = document.createElement("span");
            nameSpan.textContent = `${name}${role}`;
            item.appendChild(nameSpan);

            // Only the organizer can remove other participants.
            // The organizer cannot remove themselves.
            if (
                isOrganizer &&
                participant.userId &&
                participant.userId !== currentUserId
            ) {
                const removeButton = document.createElement("button");

                removeButton.textContent = "Remove";
                removeButton.className = "secondary-btn";

                removeButton.addEventListener("click", async () => {
                    const confirmed = confirm(
                        `Are you sure you want to remove ${name} from this event?`
                    );

                    if (!confirmed) return;

                    removeButton.disabled = true;

                    try {
                        await apiRequest(
                            `/api/v1/events/${encodeURIComponent(currentEventId)}/participants/${encodeURIComponent(participant.userId)}`,
                            { method: "DELETE" }
                        );

                        alert(`${name} has been removed from the event.`);

                        await loadEventDetails();

                    } catch (error) {
                        alert(`Could not remove participant: ${error.message}`);
                        removeButton.disabled = false;
                    }
                });

                item.appendChild(removeButton);
            }

            list.appendChild(item);
        });

    } catch (error) {
        setDashboardMessage(
            "participant-count",
            error.message
        );
    }
}

async function openEventDashboard(eventId, inviteCode) {
    currentEventId = eventId;
    currentInviteCode = inviteCode || currentInviteCode;

    sessionStorage.setItem("currentEventId", eventId);

    if (currentUserId) {
        sessionStorage.setItem("currentEventUserId", currentUserId);
    }

    if (currentInviteCode) {
        sessionStorage.setItem("currentInviteCode", currentInviteCode);
    }

    showDashboard();

    try {
        await loadEventDetails();
        await loadParticipants();
        await loadMyWishlist();
    } catch (error) {
        console.error("Dashboard loading error:", error);
    }
}

async function restorePreviousEvent() {
    if (restoringDashboard || !currentUserId) return;

    const savedEventId = sessionStorage.getItem("currentEventId");
    const savedUserId = sessionStorage.getItem("currentEventUserId");

    if (!savedEventId || savedUserId !== currentUserId) return;

    restoringDashboard = true;
    currentEventId = savedEventId;
    currentInviteCode = sessionStorage.getItem("currentInviteCode");

    try {
        await openEventDashboard(currentEventId, currentInviteCode);
    } catch (error) {
        console.error("Could not restore previous event:", error);
    } finally {
        restoringDashboard = false;
    }
}

// ================================================
// GET CURRENT USER
// ================================================

async function ensureSignedIn() {
    try {
        const user = await getCurrentUser();
        const session = await fetchAuthSession();
        const claims = session.tokens?.idToken?.payload;

        currentUserId = claims?.sub || user.userId;
        return user;
    } catch {
        await signInWithRedirect();
        return null;
    }
}

// ================================================
// CREATE EVENT
// ================================================

document.getElementById("create-event-btn")?.addEventListener(
    "click",
    async () => {
        try {
            const user = await ensureSignedIn();
            if (!user) return;

            const formValues = await showCustomFormModal({
                title: "Create your Secret Santa event",
                description: "Set up your gift exchange and invite your friends.",
                fields: [
                    {
                        name: "displayName",
                        label: "Your display name",
                        placeholder: "Enter your name",
                        maxLength: 40,
                        autocomplete: "name"
                    },
                    {
                        name: "eventName",
                        label: "Event name",
                        placeholder: "e.g. Christmas 2026",
                        maxLength: 80
                    },
                    {
                        name: "budget",
                        label: "Gift budget (INR)",
                        type: "number",
                        placeholder: "e.g. 1000",
                        min: 1,
                        step: "any",
                        inputMode: "decimal",
                        validationMessage: "Please enter a budget greater than ₹0."
                    }
                ]
            });

            if (!formValues) return;

            const {
                displayName,
                eventName: name,
                budget
            } = formValues;

            const data = await apiRequest("/api/v1/events", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name,
                    budget,
                    currency: "INR",
                    displayName
                })
            });

            currentEventId = data.eventId;
            currentInviteCode = data.inviteCode;
            currentEvent = data;

            alert(
                "Event created successfully!\n\nInvite code: " +
                data.inviteCode
            );

            await openEventDashboard(
                data.eventId,
                data.inviteCode
            );

        } catch (error) {
            alert(error.message);
            console.error("Create event error:", error);
        }
    }
);

// ================================================
// JOIN EVENT
// ================================================

document.getElementById("join-event-btn")?.addEventListener(
    "click",
    async () => {
        try {
            const user = await ensureSignedIn();
            if (!user) return;

            const formValues = await showCustomFormModal({
                title: "Join a Secret Santa event",
                description: "Enter the invite code and the name your friends will see.",
                fields: [
                    {
                        name: "inviteCode",
                        label: "Event invite code",
                        placeholder: "Enter invite code",
                        maxLength: 30,
                        autocomplete: "off"
                    },
                    {
                        name: "displayName",
                        label: "Your display name",
                        placeholder: "Enter your name",
                        maxLength: 40,
                        autocomplete: "name"
                    }
                ]
            });

            if (!formValues) return;

            const {
                inviteCode,
                displayName
            } = formValues;

            const cleanedCode = inviteCode.trim().toUpperCase();

            const data = await apiRequest("/api/v1/events/join", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    inviteCode: cleanedCode,
                    displayName
                })
            });

            alert("You joined the event successfully!");

            await openEventDashboard(data.eventId);

        } catch (error) {
            alert(error.message);
            console.error("Join event error:", error);
        }
    }
);

// ================================================
// REFRESH PARTICIPANTS
// ================================================

document.getElementById("refresh-participants-btn")
    ?.addEventListener("click", async () => {
        await loadParticipants();
    });

// ================================================
// START SECRET SANTA DRAW
// ================================================

document.getElementById("start-draw-btn")
    ?.addEventListener("click", async () => {
        if (!currentEventId) return;

        const confirmed = confirm(
            "Are you sure you want to start the Secret Santa draw? " +
            "This cannot currently be undone."
        );

        if (!confirmed) return;

        const button = document.getElementById("start-draw-btn");

        try {
            button.disabled = true;
            button.textContent = "Drawing...";

            const data = await apiRequest(
                `/api/v1/events/${encodeURIComponent(currentEventId)}/draw`,
                {
                    method: "POST"
                }
            );

            alert(
                `The draw is complete!\n` +
                `${data.participantCount} participants included.`
            );

            await loadEventDetails();

            setDashboardMessage(
                "draw-message",
                "🎄 The Secret Santa draw is complete!"
            );

        } catch (error) {
            alert(error.message);
            console.error("Draw error:", error);

        } finally {
            button.disabled = false;
            button.textContent = "Start the Draw 🎁";
        }
    });

// ================================================
// GIFT WISHLISTS
// ================================================

function wishlistEndpoint(suffix = "") {
    return `/api/v1/events/${encodeURIComponent(currentEventId)}/wishlist${suffix}`;
}

function createWishlistItemElement(item, editable) {
    const li = document.createElement("li");
    li.className = "wishlist-item";

    const details = document.createElement("div");
    details.className = "wishlist-item-details";

    const name = document.createElement("h4");
    name.textContent = item.name || "Unnamed gift";

    details.appendChild(name);

    if (item.description) {
        const description = document.createElement("p");
        description.textContent = item.description;
        details.appendChild(description);
    }

    if (item.url) {
        const link = document.createElement("a");
        link.href = item.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "View gift link ↗";
        details.appendChild(link);
    }

    li.appendChild(details);

    if (editable) {
        const actions = document.createElement("div");
        actions.className = "wishlist-item-actions";

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "wishlist-small-btn";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", () => editWishlistItem(item));

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "wishlist-small-btn wishlist-delete-btn";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", () => removeWishlistItem(item));

        actions.append(editButton, deleteButton);
        li.appendChild(actions);
    }

    return li;
}

function renderWishlistItems(container, items, editable) {
    container.replaceChildren();

    if (!Array.isArray(items) || items.length === 0) {
        const empty = document.createElement("li");
        empty.className = "wishlist-empty";
        empty.textContent = "No wishlist items added yet.";
        container.appendChild(empty);
        return;
    }

    items.forEach(item => {
        container.appendChild(createWishlistItemElement(item, editable));
    });
}

async function loadMyWishlist() {
    if (!currentEventId) return;

    const list = document.getElementById("my-wishlist-list");
    if (!list) return;

    list.innerHTML = '<li class="wishlist-empty">Loading your wishlist...</li>';

    try {
        const data = await apiRequest(wishlistEndpoint());
        renderWishlistItems(list, data.items, true);
    } catch (error) {
        list.innerHTML = "";
        const item = document.createElement("li");
        item.className = "wishlist-empty";
        item.textContent = error.message;
        list.appendChild(item);
    }
}

async function addWishlistItem() {
    if (!currentEventId) return;

    const formValues = await showCustomFormModal({
        title: "Add a wishlist item",
        description: "Give your Secret Santa a little inspiration.",
        fields: [
            {
                name: "name",
                label: "Gift name",
                placeholder: "e.g. A sketchbook",
                maxLength: 100
            },
            {
                name: "description",
                label: "Description (optional)",
                placeholder: "Colour, size, or other details",
                maxLength: 300,
                required: false
            },
            {
                name: "url",
                label: "Gift link (optional)",
                placeholder: "https://example.com",
                maxLength: 500,
                required: false
            }
        ]
    });

    if (!formValues) return;

    try {
        await apiRequest(wishlistEndpoint(), {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(formValues)
        });

        await loadMyWishlist();
        setDashboardMessage("my-wishlist-message", "Gift added to your wishlist!");

    } catch (error) {
        setDashboardMessage("my-wishlist-message", error.message);
    }
}

async function editWishlistItem(item) {
    const formValues = await showCustomFormModal({
        title: "Edit wishlist item",
        description: "Update the details of this gift.",
        fields: [
            {
                name: "name",
                label: "Gift name",
                placeholder: "Gift name",
                value: item.name,
                maxLength: 100
            },
            {
                name: "description",
                label: "Description (optional)",
                placeholder: "Add details",
                value: item.description || "",
                maxLength: 300,
                required: false
            },
            {
                name: "url",
                label: "Gift link (optional)",
                placeholder: "https://example.com",
                value: item.url || "",
                maxLength: 500,
                required: false
            }
        ]
    });

    if (!formValues) return;

    try {
        await apiRequest(
            wishlistEndpoint(`/${encodeURIComponent(item.itemId)}`),
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(formValues)
            }
        );

        await loadMyWishlist();
        setDashboardMessage("my-wishlist-message", "Wishlist item updated.");

    } catch (error) {
        setDashboardMessage("my-wishlist-message", error.message);
    }
}

async function removeWishlistItem(item) {
    if (!currentEventId || !confirm(`Remove “${item.name}” from your wishlist?`)) return;

    try {
        await apiRequest(
            wishlistEndpoint(`/${encodeURIComponent(item.itemId)}`),
            {
                method: "DELETE"
            }
        );

        await loadMyWishlist();
        setDashboardMessage("my-wishlist-message", "Item removed from your wishlist.");

    } catch (error) {
        setDashboardMessage("my-wishlist-message", error.message);
    }
}

async function loadRecipientWishlist() {
    if (!currentEventId) return;

    const content = document.getElementById("recipient-wishlist-content");
    const button = document.getElementById("view-recipient-wishlist-btn");

    setDashboardMessage(
        "recipient-wishlist-message",
        "Loading recipient wishlist..."
    );

    button.disabled = true;
    button.textContent = "Loading...";

    try {
        const data = await apiRequest(wishlistEndpoint("/recipient"));

        const heading = document.createElement("h4");
        heading.className = "recipient-name";
        heading.textContent =
            `${data.recipientName || data.displayName || "Your recipient"}'s wishlist`;

        const list = document.createElement("ul");
        list.className = "wishlist-list";

        renderWishlistItems(list, data.items, false);
        content.replaceChildren(heading, list);

        setDashboardMessage(
            "recipient-wishlist-message",
            "Keep it secret. Make their day. 🎄"
        );

    } catch (error) {
        setDashboardMessage("recipient-wishlist-message", error.message);

    } finally {
        button.disabled = false;
        button.textContent = "View Recipient's Wishlist";
    }
}

document.getElementById("add-wishlist-item-btn")
    ?.addEventListener("click", addWishlistItem);

document.getElementById("refresh-wishlist-btn")
    ?.addEventListener("click", loadMyWishlist);

document.getElementById("view-recipient-wishlist-btn")
    ?.addEventListener("click", loadRecipientWishlist);

// ================================================
// REVEAL PRIVATE ASSIGNMENT
// ================================================

document.getElementById("reveal-assignment-btn")
    ?.addEventListener("click", async () => {
        if (!currentEventId) return;

        const button = document.getElementById(
            "reveal-assignment-btn"
        );

        try {
            button.disabled = true;
            button.textContent = "Revealing...";

            const data = await apiRequest(
                `/api/v1/events/${encodeURIComponent(currentEventId)}/assignment/me`
            );

            setDashboardMessage(
                "assignment-result",
                `🎁 Your Secret Santa recipient is: ${data.recipientName}`
            );

        } catch (error) {
            setDashboardMessage(
                "assignment-result",
                error.message
            );

        } finally {
            button.disabled = false;
            button.textContent = "Reveal My Recipient";
        }
    });

// ================================================
// CLOSE DASHBOARD
// ================================================

document.getElementById("close-dashboard-btn")
    ?.addEventListener("click", () => {
        const dashboard = document.getElementById("dashboard");

        if (dashboard) {
            dashboard.hidden = true;
        }

        currentEventId = null;
        currentEvent = null;
        currentInviteCode = null;

        sessionStorage.removeItem("currentEventId");
        sessionStorage.removeItem("currentEventUserId");
        sessionStorage.removeItem("currentInviteCode");

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    });

// ================================================
// AUTHENTICATION UI
// ================================================

async function updateAuthUI() {
    const navButtons = document.querySelector(".nav-buttons");
    const loginButton = document.querySelector(".login-btn");
    const signupButton = document.querySelector(".signup-btn");

    if (!navButtons || !loginButton || !signupButton) return;

    try {
        const user = await getCurrentUser();

        const session = await fetchAuthSession();
        const claims = session.tokens?.idToken?.payload;

        currentUserId = claims?.sub || user.userId;

        const displayName = claims?.email
            ? claims.email.split("@")[0]
            : "Santa";

        loginButton.style.display = "none";
        signupButton.style.display = "none";

        let welcome = document.getElementById("welcome-user");

        if (!welcome) {
            welcome = document.createElement("span");
            welcome.id = "welcome-user";
            navButtons.appendChild(welcome);
        }

        welcome.textContent = `Welcome, ${displayName}!`;

        let logout = document.getElementById("logout-btn");

        if (!logout) {
            logout = document.createElement("button");
            logout.id = "logout-btn";
            logout.textContent = "Logout";
            logout.className = "login-btn";

            logout.addEventListener("click", async () => {
                try {
                    await signOut();

                    currentUserId = null;
                    currentEventId = null;
                    currentEvent = null;
                    currentInviteCode = null;

                    await updateAuthUI();

                } catch (error) {
                    console.error("Logout failed:", error);
                    alert("Unable to logout. Please try again.");
                }
            });

            navButtons.appendChild(logout);
        }

        await restorePreviousEvent();

    } catch (error) {
        console.log("No authenticated session:", error);

        currentUserId = null;

        loginButton.style.display = "";
        signupButton.style.display = "";

        document.getElementById("welcome-user")?.remove();
        document.getElementById("logout-btn")?.remove();
    }
}

// ================================================
// AUTHENTICATION EVENTS
// ================================================

Hub.listen("auth", ({ payload }) => {
    if (
        payload.event === "signedIn" ||
        payload.event === "signedOut" ||
        payload.event === "signInWithRedirect"
    ) {
        updateAuthUI();
    }

    if (payload.event === "signInWithRedirect_failure") {
        console.error("Cognito redirect failed:", payload.data);
        alert("Authentication failed. Please try again.");
    }
});

updateAuthUI();

window.addEventListener("pageshow", updateAuthUI);

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        updateAuthUI();
    }
});

// ================================================
// LOADER
// ================================================

window.addEventListener("load", () => {
    const loader = document.getElementById("loader");

    if (loader) {
        setTimeout(() => {
            loader.classList.add("hide");
        }, 5200);
    }
});

// ================================================
// SNOWFALL
// ================================================

const canvas = document.getElementById("website-snow");

if (canvas) {
    const ctx = canvas.getContext("2d");
    let flakes = [];

    function resizeSnow() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }

    function createSnow() {
        flakes = [];

        for (let i = 0; i < 100; i++) {
            flakes.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                radius: Math.random() * 2 + 0.5,
                speed: Math.random() * 1.2 + 0.4,
                drift: Math.random() * 0.6 - 0.3,
                opacity: Math.random() * 0.6 + 0.3
            });
        }
    }

    function animateSnow() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        flakes.forEach(flake => {
            ctx.beginPath();
            ctx.arc(
                flake.x,
                flake.y,
                flake.radius,
                0,
                Math.PI * 2
            );

            ctx.fillStyle = `rgba(255,255,255,${flake.opacity})`;
            ctx.fill();

            flake.y += flake.speed;
            flake.x += flake.drift;

            if (flake.y > canvas.height) {
                flake.y = -5;
                flake.x = Math.random() * canvas.width;
            }

            if (flake.x > canvas.width) flake.x = 0;
            if (flake.x < 0) flake.x = canvas.width;
        });

        requestAnimationFrame(animateSnow);
    }

    resizeSnow();
    createSnow();

    window.addEventListener("resize", () => {
        resizeSnow();
        createSnow();
    });

    animateSnow();
}

// ================================================
// LOGIN
// ================================================

document.querySelector(".login-btn")?.addEventListener(
    "click",
    async () => {
        try {
            await getCurrentUser();
            await updateAuthUI();
        } catch {
            try {
                await signInWithRedirect();
            } catch (error) {
                console.error("Login failed:", error);
                alert("Unable to start login. Please try again.");
            }
        }
    }
);

// ================================================
// SIGNUP
// ================================================

document.querySelector(".signup-btn")?.addEventListener(
    "click",
    async () => {
        try {
            await getCurrentUser();
            await updateAuthUI();
        } catch {
            try {
                await signInWithRedirect();
            } catch (error) {
                console.error("Signup failed:", error);
                alert("Unable to start signup. Please try again.");
            }
        }
    }
);
const leaveEventButton = document.getElementById("leave-event-btn");

if (leaveEventButton) {
    leaveEventButton.addEventListener("click", async () => {
        if (!currentEventId || !currentEvent) return;

        const isOrganizer =
            currentEvent.organizerId === currentUserId;

        if (isOrganizer) {
            alert("The organizer cannot leave while managing this event.");
            return;
        }

        const confirmed = confirm(
            "Are you sure you want to leave this Secret Santa event?"
        );

        if (!confirmed) return;

        leaveEventButton.disabled = true;

        try {
            await apiRequest(
                `/api/v1/events/${encodeURIComponent(currentEventId)}/leave`,
                { method: "POST" }
            );

            alert("You have left the event.");

            // Clear the saved event session.
            sessionStorage.removeItem("currentEventId");
            sessionStorage.removeItem("currentUserId");
            sessionStorage.removeItem("currentInviteCode");

            // Close the dashboard and return to the main screen.
            const dashboard = document.getElementById("event-dashboard");

            if (dashboard) {
                dashboard.hidden = true;
            }

            currentEventId = null;
            currentEvent = null;

        } catch (error) {
            alert(`Could not leave event: ${error.message}`);
            leaveEventButton.disabled = false;
        }
    });
}