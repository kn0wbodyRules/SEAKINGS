// Runs before the page is drawn. The opening photo is written into index.html,
// so links that open another page, like #menu, must hide it before it shows.
if (/^#(menu|finder|story|party|visit|help|item)(\/|$)/.test(location.hash))
  document.documentElement.classList.add("inner");
