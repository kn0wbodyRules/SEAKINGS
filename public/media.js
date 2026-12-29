// Our Media: photos and videos, in the order written here. To add one, put the file in public/assets/ and add a line.
//   { photo: "assets/name.webp", alt: "what it shows", text: "a short line under it" }
//   { video: "assets/name.mp4", cover: "assets/name.webp", alt: "what it shows", text: "..." }
// Only things that are really ours. No made-up reviews or press.
const mediaList = [
  { photo: "assets/dawn.webp", wide: true, alt: "Two scoops of ice cream in a waffle bowl floating on the sea at dawn", text: "Dawn at Seakings" },
  { photo: "assets/products/0-0.webp", alt: "Strawberry falooda in a tall glass", text: "Strawberry Falooda", item: "0-0" },
  { photo: "assets/products/story.webp", alt: "A freshly drawn scoop of mango ice cream", text: "A mango scoop" },
  { photo: "assets/products/2-1.webp", alt: "Brownie Monster sundae", text: "Brownie Monster", item: "2-1" },
  { photo: "assets/products/party.webp", alt: "A birthday cake with ice cream scoops", text: "For your celebrations" },
  { photo: "assets/products/6-8.webp", alt: "Mango milkshake", text: "Mango Milkshake", item: "6-8" },
  { photo: "assets/products/3-33.webp", alt: "Cassata family pack", text: "Cassata · Family Pack", item: "3-33" },
  { photo: "assets/products/1-0.webp", alt: "Chocolate Factory", text: "Chocolate Factory", item: "1-0" },
];
const mediaPage = () => `<section class="page media"><div class="k">Our Media</div><h1>A look at Seakings.</h1><p class="small">The food images are AI-generated illustrations. Actual portions, toppings and packaging may differ.</p><div class="mediaGrid">${mediaList
  .map(({ photo, video, cover, alt, text, item, wide }, i) => {
    const image = `<img src="${photo || cover}" alt="${alt}" loading="${i < 2 ? "eager" : "lazy"}" decoding="async" width="600" height="${wide ? 338 : 600}">`;
    return `<figure>${video ? `<button type="button" data-play="${i}" aria-label="Play: ${alt}">${image}<b>Play</b></button>` : image}<figcaption>${item ? link("item/" + item, text, "") : text}</figcaption></figure>`;
  })
  .join("")}</div></section>`;
// A video is fetched only after a tap, so the page stays light.
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-play]");
  if (!b) return;
  const { video, alt } = mediaList[b.dataset.play], player = document.createElement("video");
  Object.assign(player, { src: video, controls: true, autoplay: true, playsInline: true });
  player.setAttribute("aria-label", alt);
  b.replaceWith(player);
});
