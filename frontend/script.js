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
        continueButton.textContent = "Continue →";

        actions.append(cancelButton, continueButton);
        form.append(error, actions);
        dialog.append(kicker, heading, detail, form);
        overlay.appendChild(dialog);

        let finished = false;

        const close = value => {
            if (finished) return;

            finished = true;
            document.removeEventListener("keydown", onKeyDown);

            overlay.classList.remove("ss-visible");

            setTimeout(() => overlay.remove(), 200);

            resolve(value);
        };

        const onKeyDown = event => {
            if (event.key === "Escape") {
                close(null);
            }
        };

        form.addEventListener("submit", event => {
            event.preventDefault();

            const values = {};

            for (const field of fields) {
                const rawValue = inputs[field.name].value.trim();

                if (field.required !== false && !rawValue) {
                    error.textContent =
                        `Please enter ${field.label.toLowerCase()}.`;

                    inputs[field.name].focus();
                    return;
                }

                if (field.type === "number") {
                    const number = Number(rawValue);

                    if (
                        rawValue &&
                        (
                            !Number.isFinite(number) ||
                            (field.min !== undefined && number < field.min)
                        )
                    ) {
                        error.textContent = field.validationMessage ||
                            `Please enter a valid ${field.label.toLowerCase()}.`;

                        inputs[field.name].focus();
                        return;
                    }

                    values[field.name] = number;
                } else {
                    values[field.name] = rawValue;
                }
            }

            close(values);
        });

        cancelButton.addEventListener("click", () => close(null));

        overlay.addEventListener("click", event => {
            if (event.target === overlay) {
                close(null);
            }
        });

        document.addEventListener("keydown", onKeyDown);
        document.body.appendChild(overlay);

        requestAnimationFrame(() => {
            overlay.classList.add("ss-visible");
            inputs[fields[0].name]?.focus();
        });
    });
}

// ================================================
// DASHBOARD HELPERS
// ================================================

function showDashboard() {
    const dashboard = document.getElementById("dashboard");

    if (!dashboard) {
        alert("Dashboard section is missing from index.html.");
        return;
    }

    dashboard.hidden = false;
    dashboard.scrollIntoView({ behavior: "smooth" });
}

function setDashboardMessage(elementId, message) {
    const element = document.getElementById(elementId);

    if (element) {
        element.textContent = message;
    }
}

function updateDashboardDetails() {
    if (!currentEvent) return;

    setDashboardMessage(
        "dashboard-event-name",
        currentEvent.name || currentEvent.eventName || "Your Event"
    );

    const budget = currentEvent.budget;
    const currency = currentEvent.currency || "INR";

    setDashboardMessage(
        "dashboard-event-meta",
        budget
            ? `Gift budget: ${currency} ${budget}`
            : "Your Christmas exchange starts here."
    );

    setDashboardMessage(
        "dashboard-status",
        currentEvent.status || "OPEN"
    );

    const inviteElement = document.getElementById("dashboard-invite-code");

    if (inviteElement) {
        inviteElement.textContent = currentInviteCode || "JOINED";
    }

    const drawButton = document.getElementById("start-draw-btn");

    if (drawButton) {
        const isOrganizer = currentEvent.organizerId === currentUserId;
        drawButton.hidden = !isOrganizer;
    }
}

// ================================================
// LOAD EVENT DETAILS
// ================================================

async function loadEventDetails() {
    if (!currentEventId) return;

    currentEvent = await apiRequest(
        `/api/v1/events/${encodeURIComponent(currentEventId)}`
    );

    updateDashboardDetails();
    await loadParticipants();
}

// ================================================
// LOAD PARTICIPANTS
// ================================================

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

        safeParticipants.forEach((participant, index) => {
            const item = document.createElement("li");

            const role = participant.role === "ORGANIZER"
                ? " (Organizer)"
                : "";

            const name = participant.displayName ||
                `Participant ${index + 1}`;

            item.textContent = `${name}${role}`;
            list.appendChild(item);
        });

    } catch (error) {
        setDashboardMessage(
            "participant-count",
            error.message
        );
    }
}

// ================================================
// OPEN EVENT DASHBOARD
// ================================================

async function openEventDashboard(eventId, inviteCode = null) {
    if (!eventId) {
        throw new Error("The server did not return an event ID.");
    }

    const user = await getCurrentUser();
    const session = await fetchAuthSession();
    const claims = session.tokens?.idToken?.payload;

    currentUserId = claims?.sub || user.userId;

    if (!currentUserId) {
        throw new Error("Could not identify the signed-in account. Please sign in again.");
    }

    currentEventId = eventId;
    currentInviteCode = inviteCode;

    sessionStorage.setItem("currentEventId", String(eventId));
    sessionStorage.setItem("currentEventUserId", String(currentUserId));

    if (inviteCode) {
        sessionStorage.setItem("currentInviteCode", inviteCode);
    } else {
        sessionStorage.removeItem("currentInviteCode");
    }

    showDashboard();

    setDashboardMessage(
        "dashboard-event-name",
        "Loading event..."
    );

    try {
        await loadEventDetails();
    } catch (error) {
        console.error("Dashboard loading error:", error);
        alert(error.message);

        const dashboard = document.getElementById("dashboard");

        if (dashboard) {
            dashboard.hidden = true;
        }
    }
}

// ================================================
// RESTORE PREVIOUS EVENT AFTER RELOAD
// ================================================

async function restorePreviousEvent() {
    if (restoringDashboard || currentEventId) return;

    const savedEventId = sessionStorage.getItem("currentEventId");
    const savedUserId = sessionStorage.getItem("currentEventUserId");
    const savedInviteCode = sessionStorage.getItem("currentInviteCode");

    if (!savedEventId) return;

    if (savedUserId !== currentUserId) {
        sessionStorage.removeItem("currentEventId");
        sessionStorage.removeItem("currentEventUserId");
        sessionStorage.removeItem("currentInviteCode");
        return;
    }

    restoringDashboard = true;

    try {
        await openEventDashboard(savedEventId, savedInviteCode);
    } finally {
        restoringDashboard = false;
    }
}

// ================================================
// CREATE EVENT
// ================================================

document.getElementById("create-event-btn")?.addEventListener(
    "click",
    async () => {
        try {
            await getCurrentUser();

            const formValues = await showCustomFormModal({
                title: "Create your Secret Santa event",
                description: "Set up the exchange details and choose the name your friends will see.",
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
            await getCurrentUser();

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