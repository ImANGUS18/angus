const test = require("node:test");
const assert = require("node:assert/strict");
const isValidBudget = require("../js/budget.js");

test("keeps the existing single-amount examples", () => {
  for (const amount of ["$50 USD", "20k Robux", "50"]) {
    assert.equal(isValidBudget(amount), true, amount);
  }
});

test("accepts increasing ranges in one currency", () => {
  for (const range of [
    "50–90 USD", "$50-$90", "$50 to $90", "USD 50 - 90",
    "20k–30k Robux", "20k Robux - 30000 Robux", "50,25 — 90.25 USD"
  ]) {
    assert.equal(isValidBudget(range), true, range);
  }
});

test("rejects ambiguous, mixed-currency, and descending ranges", () => {
  for (const range of [
    "50-90", "$50-90 Robux", "20k Robux-30k USD", "90–50 USD",
    "30k–20000 Robux", "50– USD", "50-60-90 USD", "0–90 USD",
    "50 USD\n90 USD", "1".repeat(121)
  ]) {
    assert.equal(isValidBudget(range), false, range);
  }
});
