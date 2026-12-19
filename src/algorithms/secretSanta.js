
function generateAssignments(participants, restrictions = []) {
    // 1. Validate participants
    if (!Array.isArray(participants) || participants.length < 2) {
        throw new Error("At least two participants are required.");
    }

    if (!Array.isArray(restrictions)) {
        throw new Error("Restrictions must be an array.");
    }

    const ids = participants.map(participant => participant.userId);

    if (ids.some(id => typeof id !== "string" || id.trim() === "")) {
        throw new Error("Every participant must have a valid userId.");
    }

    if (new Set(ids).size !== ids.length) {
        throw new Error("Duplicate participant IDs detected.");
    }

    // 2. Build the forbidden-pair set
    const forbidden = new Set();

    for (const restriction of restrictions) {
        const { from, to, type } = restriction;

        if (!ids.includes(from) || !ids.includes(to)) {
            throw new Error("A restriction references an unknown participant.");
        }

        if (from === to) {
            throw new Error("A participant cannot be restricted from themselves.");
        }

        if (type !== "ONE_WAY" && type !== "BOTH") {
            throw new Error("Restriction type must be ONE_WAY or BOTH.");
        }

        forbidden.add(`${from}=>${to}`);

        if (type === "BOTH") {
            forbidden.add(`${to}=>${from}`);
        }
    }

    // 3. Generate eligible recipients for each giver
    const eligible = new Map();

    for (const giver of ids) {
        eligible.set(
            giver,
            ids.filter(recipient =>
                giver !== recipient &&
                !forbidden.has(`${giver}=>${recipient}`)
            )
        );
    }

    const assignments = new Map();
    const usedRecipients = new Set();

    // Randomize an array using Fisher-Yates
    function shuffle(array) {
        const result = [...array];

        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }

        return result;
    }

    // 4. Backtracking search
    function backtrack() {
        if (assignments.size === ids.length) {
            return true;
        }

        let selectedGiver = null;
        let availableRecipients = null;

        // Choose the unassigned giver with the fewest available recipients
        for (const giver of ids) {
            if (assignments.has(giver)) {
                continue;
            }

            const available = eligible.get(giver).filter(
                recipient => !usedRecipients.has(recipient)
            );

            if (
                availableRecipients === null ||
                available.length < availableRecipients.length
            ) {
                selectedGiver = giver;
                availableRecipients = available;
            }

            if (available.length === 0) {
                return false;
            }
        }

        // Try recipients in random order
        for (const recipient of shuffle(availableRecipients)) {
            assignments.set(selectedGiver, recipient);
            usedRecipients.add(recipient);

            if (backtrack()) {
                return true;
            }

            // Undo the choice if it leads to a dead end
            assignments.delete(selectedGiver);
            usedRecipients.delete(recipient);
        }

        return false;
    }

    // 5. Run the search
    if (!backtrack()) {
        throw new Error("No valid assignment exists for these restrictions.");
    }

    // 6. Return the final assignments
    return Array.from(assignments, ([giverId, recipientId]) => ({
        giverId,
        recipientId
    }));
}

module.exports = { generateAssignments };
