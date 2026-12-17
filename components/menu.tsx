import React from "react";
import { createRoot } from "react-dom/client";
import Card from "./ui/reading-morph-card";
const specials = [
  "Deep chocolate, brownie bites and a shower of chips.",
  "Butterscotch sweetness with a nutty crunch.",
  "Tangy blackcurrant meets toasted nut flavours.",
  "A creamy pick for nut lovers.",
  "A tall, layered parlour special.",
  "A colourful mix of scoops and toppings.",
  "A rainbow of flavours in one bowl.",
  "Two layers for the undecided.",
  "Sweet raisin notes in every scoop.",
  "Peach and a bright swirl of sauce.",
  "A peachy take on a classic sundae.",
  "Delicate lychee with a creamy finish.",
  "A bright burst of blueberry.",
  "A cool coffee break by the spoonful.",
  "Warm brownie flavours meet cool ice cream.",
];
const sundaes = [
  "Rich chocolate from first spoonful to last.",
  "A brownie lover’s sundae.",
  "Golden swirls over creamy scoops.",
  "A bright mix of sweet and tangy berries.",
  "A colourful fruit and ice cream pairing.",
  "Coffee notes with a chocolate finish.",
  "Candy crunch and nutty bites.",
  "Twice the scoops in one bowl.",
];
function brief(m) {
  const [c, i] = m.id.split("-").map(Number);
  const flavour = m.name
    .split(" · ")[0]
    .replace(/ (Milkshake|Falooda|Ice Cream)$/, "");
  if (c === 1) return specials[i];
  if (c === 2) return sundaes[i];
  if (m.name.includes("Family Pack"))
    return flavour + " in a tub made for sharing.";
  if (m.name.includes("8 servings"))
    return "Eight servings of " + flavour + " for the table.";
  if (c === 0)
    return i === 1
      ? "A colourful, layered falooda to sip and spoon."
      : flavour + " in a cool, layered falooda.";
  if (c === 6)
    return i === 15
      ? "A chilled coffee pick-me-up."
      : flavour + " blended into a thick, chilled shake.";
  if (c === 4)
    return m.name.split(" with ")[0] + " topped with a scoop of ice cream.";
  if (c === 5 || i === 47)
    return i === 0
      ? "Cool ice cream between two biscuits."
      : "Soft cake rolled around a frozen centre.";
  return flavour + " in a cool, creamy scoop.";
}
let roots = [];
let observer;
export function clear() {
  observer?.disconnect();
  roots.forEach((r) => r.unmount());
  roots = [];
}
export function mount(items) {
  const lookup = new Map(items.map((m) => [m.id, m]));
  observer = new IntersectionObserver(
    (entries) =>
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        observer.unobserve(target);
        const m = lookup.get(target.dataset.product);
        const [name, size] = m.name.split(" · ");
        const root = createRoot(target);
        roots.push(root);
        root.render(
          <Card
            title={name}
            author={size || m.c.name}
            synopsis={brief(m)}
            stats={[]}
            scenes={[{ src: "assets/products/" + m.id + ".webp", alt: m.name }]}
            fontHref={null}
            width="100%"
            height="100%"
            resumeLabel="View"
            onResume={() => (location.hash = "item/" + m.id)}
          />,
        );
      }),
    { rootMargin: "600px" },
  );
  document
    .querySelectorAll("[data-product]")
    .forEach((el) => observer.observe(el));
}
