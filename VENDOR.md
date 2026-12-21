# Vendored motion libraries (public/vendor)

Copied unchanged from npm (only the source-map comment removed), so the page can load them under its `default-src 'self'` Content Security Policy.

| File | Package | Version | Licence |
| --- | --- | --- | --- |
| gsap.min.js, ScrollTrigger.min.js, SplitText.min.js | gsap | 3.15.1 | GSAP Standard "no charge" licence, commercial use allowed: https://gsap.com/standard-license |
| lenis.min.js | lenis | 1.3.32 | MIT, Copyright (c) 2024 darkroom.engineering |

To update: `npm pack gsap lenis`, copy the same files from each package's `dist` folder, and bump the `?v=` query on their script tags in index.html.
