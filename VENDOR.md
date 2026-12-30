# Vendored motion libraries (public/vendor)

Copied unchanged from npm (only the source-map comment removed), so the page can load them under its `default-src 'self'` Content Security Policy.

| File | Package | Version | Licence |
| --- | --- | --- | --- |
| gsap-3.15.1.min.js, ScrollTrigger-3.15.1.min.js, SplitText-3.15.1.min.js | gsap | 3.15.1 | GSAP Standard "no charge" licence, commercial use allowed: https://gsap.com/standard-license |
| lenis-1.3.32.min.js | lenis | 1.3.32 | MIT, Copyright (c) 2024 darkroom.engineering |

To update: `npm pack gsap lenis`, copy the same files from each package's `dist` folder, put the new version in each file name, and update the script tags in index.html. Browsers keep these files for a year, so never change one without renaming it.

## Fonts
assets/playfair.woff2: Playfair Display, v40, Latin letters, from Google Fonts. SIL Open Font License 1.1. Used by Our Story only.
