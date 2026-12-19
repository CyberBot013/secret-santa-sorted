
const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
    generateAssignments
} = require("../src/algorithms/secretSanta");
const participants = [
    { userId: "A" },
    { userId: "B" },
    { userId: "C" },
    { userId: "D" },
    { userId: "E" }
];

const restrictions = [
    { from: "A", to: "B", type: "BOTH" },
    { from: "C", to: "D", type: "ONE_WAY" }
];

test("generates valid assignments", () => {
    const result = generateAssignments(participants, restrictions);

    assert.equal(result.length, 5);
    assert.equal(new Set(result.map(a => a.giverId)).size, 5);
    assert.equal(new Set(result.map(a => a.recipientId)).size, 5);

    for (const assignment of result) {
        assert.notEqual(assignment.giverId, assignment.recipientId);
        assert.notDeepEqual(
            [assignment.giverId, assignment.recipientId],
            ["A", "B"]
        );
        assert.notDeepEqual(
            [assignment.giverId, assignment.recipientId],
            ["B", "A"]
        );
        assert.notDeepEqual(
            [assignment.giverId, assignment.recipientId],
            ["C", "D"]
        );
    }
});

test("rejects impossible assignments", () => {
    const people = [
        { userId: "A" },
        { userId: "B" },
        { userId: "C" }
    ];

    const blocked = [
        { from: "A", to: "B", type: "BOTH" },
        { from: "A", to: "C", type: "BOTH" },
        { from: "B", to: "C", type: "BOTH" }
    ];

    assert.throws(
        () => generateAssignments(people, blocked),
        /No valid assignment exists/
    );
});

test("rejects duplicate participant IDs", () => {
    assert.throws(
        () => generateAssignments(
            [{ userId: "A" }, { userId: "A" }]
        ),
        /Duplicate participant IDs/
    );
});

test("rejects unknown participants in restrictions", () => {
    assert.throws(
        () => generateAssignments(
            participants,
            [{ from: "A", to: "X", type: "ONE_WAY" }]
        ),
        /unknown participant/
    );
});

test("rejects invalid restriction types", () => {
    assert.throws(
        () => generateAssignments(
            participants,
            [{ from: "A", to: "B", type: "SOMETIMES" }]
        ),
        /ONE_WAY or BOTH/
    );
});

test("handles participant dropout", () => {
    const remaining = participants.filter(p => p.userId !== "E");

    // Remove restrictions involving the participant who left.
    const remainingRestrictions = restrictions.filter(
        r => r.from !== "E" && r.to !== "E"
    );

    const result = generateAssignments(
        remaining,
        remainingRestrictions
    );

    assert.equal(result.length, 4);
    assert.ok(result.every(
        a => a.giverId !== "E" && a.recipientId !== "E"
    ));
    assert.equal(new Set(result.map(a => a.recipientId)).size, 4);
});
