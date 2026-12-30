// Runs before the page is drawn. The opening photo is written into index.html,
// so links that open another page, like #menu, must hide it before it shows.
if (/^#(menu|finder|story|party|visit|help|item|plan|media|group)(\/|$)/.test(location.hash))
  document.documentElement.classList.add("inner");
// Ask for that page's first photo now, instead of after every script has loaded.
{
  const [, page, id] = location.hash.match(/^#(menu|item|story|party)(?:\/([^/]+))?/) || [];
  const photo =
    page === "menu" ? (/^[0-6]$/.test(id) ? id : "0") + "-0"
    : page === "item" ? (/^\d+-\d+$/.test(id) ? id : null)
    : page;
  const href = page === "story" ? "assets/story/hero.png" : "assets/products/" + photo + ".webp";
  if (photo) {
    const link = document.createElement("link");
    Object.assign(link, { rel: "preload", as: "image", href, fetchPriority: "high" });
    document.head.append(link);
  }
}
