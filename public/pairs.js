// "Goes well with this": one small suggestion inside My order. Edit the rules here. Use names exactly as in menu.js.
// Once enough lists have been taken to Zomato, real pairs from customers come first.
const pairRules = [
  // [something in the list, what to suggest]
  [(m) => /Family Pack|3 Pack|8 servings/.test(m.name), ["Fruit Salad with Regular Ice Cream", "Chocolate Milkshake"]],
  [(m) => m.c.name === "Falooda", ["Ice Cream Sandwich", "Cold Coffee"]],
  [(m) => /choco|brownie/i.test(m.name), ["Cold Coffee", "Vanilla"]],
  [(m) => m.c.name === "Drinks", ["Ice Cream Sandwich", "Brownie Sundae"]],
  [(m) => ["Sundaes", "Our Specials"].includes(m.c.name), ["Cold Coffee", "Mango Milkshake"]],
  [() => true, ["Mango Falooda", "Chocolate Milkshake"]],
];
function goesWith(ids) {
  const fits = (m) => m && !ids.includes(m.id) && m.status !== "sold_out" && sizesOf(m).length < 2 && priceOf(m, sizesOf(m)[0]);
  const real = pairIds.flatMap(([a, b]) => (ids.includes(a) ? [b] : ids.includes(b) ? [a] : [])).map((id) => menu.find((m) => m.id === id));
  const ruled = ids.flatMap((id) => {
    const m = menu.find((m) => m.id === id);
    return (pairRules.find(([is]) => is(m))?.[1] ?? []).map((name) => menu.find((x) => x.name === name));
  });
  return [...real, ...ruled].find(fits) ?? null;
}
function goesWell(lines) {
  const left = lines.filter((l) => !l.ticked);
  // Not while they are half way through copying names to Zomato, and not for a long list.
  if (!pricesChecked || left.length < lines.length || !lines.length || lines.length > 6) return "";
  const m = goesWith(lines.map((l) => l.id));
  return m ? `<div class="goesWell" data-via="pair"><small>Goes well with this</small><span><strong>${m.name}</strong> ${priceLabel(m, true)}</span>${qtyButtons(m, sizesOf(m)[0])}</div>` : "";
}
