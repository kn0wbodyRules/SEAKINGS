// Drawn, not typed: a typed arrow comes from the device's own fonts, and iPhones and iPads show ↗ as a blue emoji.
const iconLines = {
  out: "M5 19 19 5M8 5h11v11",
  left: "M20 12H4m7-7-7 7 7 7",
  right: "M4 12h16m-7-7 7 7-7 7",
  down: "M12 4v16m-7-7 7 7 7-7",
  close: "M5 5l14 14M19 5 5 19",
  tick: "M5 13l5 5L19 6",
  help: "M8.4 9.2a3.7 3.7 0 1 1 5.5 3.2c-1.2.7-1.9 1.4-1.9 2.7M12 19v.01",
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${iconLines[name]}"/></svg>`;
const flavours =
  "Butterscotch|Caramel Crunch|Blackcurrant|Strawberry|Blueberry|Vanilla|Chocolate|Lychee|Mango|Pista|Raspberry|Oreo|Very Berry|Irish Coffee|Nut".split(
    "|",
  );
const categories = [
  [
    "Falooda",
    "falooda",
    "#f7dcd7",
    "Strawberry Falooda",
    "Pink layers of strawberry, ice cream and falooda.",
    [
      "Falooda Fiesta",
      ..."Butterscotch|Caramel|Strawberry|Blackcurrant|Kesar|Vanilla|Chocolate|Lychee|Mango|Pista|Raspberry"
        .split("|")
        .map((x) => x + " Falooda"),
    ],
  ],
  [
    "Our Specials",
    "special",
    "#f4ddbd",
    "Chocolate Factory",
    "Chocolate scoops with brownie pieces and chocolate chips.",
    "Chocolate Factory|Butterscotch Nutties|Blackcurrant Nutties|Nut Corner|Big Ben|Cloud 9|Colour Plus|Double Decker|Raisin Glory|Peach Cardinal|Peach Melba|Lychee Wonder|Blueberry Bliss|Coffee Carnival|Brownie Sundae".split(
      "|",
    ),
  ],
  [
    "Sundaes",
    "sundae",
    "#fff2db",
    "Chocolate Sundae",
    "A sundae for chocolate lovers.",
    "Brownie Monster|Golden Galaxy|Berry Blast|Fruit Ninja|Chococino|Gem Nut Sundae|Double Sundae|Chocolate Sundae".split(
      "|",
    ),
  ],
  [
    "Ice Creams",
    "scoop",
    "#f9dadc",
    "Strawberry",
    "A scoop of strawberry from the premium flavours menu.",
    [
      ..."Choco Crispies|Strawberry Crispies|Tutty Fruity|Central Winner|Strawberry Ripple|Crunchy Munchy|Jelly Marvel|Nut Corner · No sugar added|Two in One · No sugar added|Chocolate · No sugar added|Vanilla · No sugar added|Rocky Road|Raisin Nut|Butterscotch|Candy Crush|Caramel Crunch|Chocolate Chips|Cookies n Cream|Strawberry|Blueberry|Blackcurrant|Kesar Badam|Pista Kishmish|Mexican Marvel|Vanilla|Chocolate|Coffee|Lychee|Mango|Pista|Orange|Raspberry|Pineapple Ice Cream".split(
        "|",
      ),
      ..."Cassata|Chocolate Chips|Cookies n Cream|Rocky Road|Raisin Nut|Butterscotch|Candy Crush|Caramel Crunch|Strawberry|Blueberry|Blackcurrant|Kesar Badam|Badam Kulfi|Vanilla"
        .split("|")
        .map((x) => x + " · Family Pack"),
      "Ice Cream Cake Roll · 3 Pack",
      "Pista Kishmish · 8 servings",
      "Mexican Marvel · 8 servings",
    ],
  ],
  [
    "Desserts",
    "fruit",
    "#ffe0bd",
    "Fruit Salad with Premium Ice Cream",
    "Fruit salad served with a scoop of ice cream.",
    ["Premium", "Regular"].flatMap((type) =>
      ["Fruit Salad", "Jelly", "Fruit and Jelly"].map(
        (x) => x + " with " + type + " Ice Cream",
      ),
    ),
  ],
  [
    "Novelties",
    "sandwich",
    "#d9ebe0",
    "Ice Cream Sandwich",
    "A cool layer of ice cream between two biscuits.",
    ["Ice Cream Cake Roll", "Ice Cream Sandwich"],
  ],
  [
    "Drinks",
    "shake",
    "#d2e7df",
    "Chocolate Milkshake",
    "A cold, creamy chocolate shake.",
    [...flavours.map((x) => x + " Milkshake"), "Cold Coffee"],
  ],
].map(([name, image, color, feature, description, items], id) => ({
  name,
  image,
  color,
  feature,
  description,
  items,
  id,
}));
const menu = categories.flatMap((c) =>
  [c.feature, ...c.items.filter((n) => n !== c.feature)].map((name, i) => ({
    name,
    id: c.id + "-" + i,
    c,
  })),
);
