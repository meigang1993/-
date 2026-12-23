// 642 二轮：研究所三份 content 的 cardEntry / expand / 四处登记共用实现。
window.TenriContentRegistry = (() => {
  const cardEntry = (G, item) => ({ ...(G.cardFields ? G.cardFields(item) : {}), ...item });
  const expand = (G, item) => {
    const { suits, ...fields } = cardEntry(G, item);
    return Object.entries(suits || {}).flatMap(([suit, n]) =>
      Array.from({ length: n }, () => ({ ...fields, suit })));
  };
  function register(G, content, eliteId, source) {
    if (!G || !content) return;
    const cards = content.cards.flatMap(item => expand(G, item));
    G.eliteCards.push(...cards);
    G.cardCodex.push(...content.cards.map(card => ({
      ...cardEntry(G, card),
      suitsText: Object.entries(card.suits).map(([s, n]) => `${s}×${n}`).join(" "),
      source,
    })));
    G.eliteUnlocks ||= {};
    const list = G.eliteUnlocks[eliteId] ||= [];
    cards.forEach(card => { if (!list.includes(card.name)) list.push(card.name); });
  }
  return { cardEntry, expand, register };
})();
