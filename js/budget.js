/* Shared by the commission form and its server endpoint. */
(function () {
  const single = /^(?:usd\s*)?\$?\s*\d+(?:[.,]\d{1,2})?\s*k?\s*(?:usd|us\$|robux|r\$)?$/i;
  const endpoint = /^(us\$|r\$|usd|robux|\$)?\s*(\d+)(?:[.,](\d{1,2}))?\s*(k)?\s*(usd|us\$|robux|r\$|\$)?$/i;
  const unit = (marker) => {
    if (!marker) return null;
    return /^(?:robux|r\$)$/i.test(marker) ? "Robux" : "USD";
  };

  function readEndpoint(text) {
    const match = endpoint.exec(text);
    if (!match) return null;
    const [, prefix, whole, fraction = "", thousands, suffix] = match;
    const firstUnit = unit(prefix);
    const lastUnit = unit(suffix);
    if (firstUnit && lastUnit && firstUnit !== lastUnit) return null;
    const amount = BigInt(whole + fraction.padEnd(2, "0")) * (thousands ? 1000n : 1n);
    return { amount, currency: firstUnit || lastUnit };
  }

  function isValidBudget(value) {
    if (typeof value !== "string" || value.length > 120) return false;
    const text = value.trim();
    if (single.test(text)) return true;
    const parts = text.split(/\s*(?:[-–—]|\bto\b)\s*/i);
    if (parts.length !== 2) return false;
    const low = readEndpoint(parts[0]);
    const high = readEndpoint(parts[1]);
    return !!(low && high &&
      (low.currency || high.currency) &&
      (!low.currency || !high.currency || low.currency === high.currency) &&
      low.amount > 0n && low.amount <= high.amount);
  }

  if (typeof module === "object" && module.exports) {
    module.exports = isValidBudget;
  } else {
    window.isValidBudget = isValidBudget;
  }
})();
