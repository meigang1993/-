// 642 二轮：bounty-ledger / receipt-ledger 的 hash 与 legacy key 共用实现。
window.LedgerHash = (() => {
  const empty = () => ({ version: 1, through: 0, legacy: [] });
  function hash(text, seed) {
    let value = seed >>> 0;
    for (let i = 0; i < text.length; i += 1) {
      value ^= text.charCodeAt(i);
      value = Math.imul(value, 16777619);
    }
    return (value >>> 0).toString(36);
  }
  function legacyKey(id) {
    const text = String(id || "");
    return `${hash(text, 2166136261)}.${hash(text, 3339675911)}`;
  }
  const isLegacyKey = key => typeof key === "string" && /^[0-9a-z]{1,7}\.[0-9a-z]{1,7}$/.test(key);
  return { empty, hash, legacyKey, isLegacyKey };
})();
