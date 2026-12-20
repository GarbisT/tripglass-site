# tripglass.app

The Tripglass website: home and support, Privacy Policy and Terms of Use. Plain HTML, served by GitHub Pages from `main` at <https://tripglass.app>. DNS is on Cloudflare.

- `/` (`index.html`, `home.css`, `home.js`): the homepage, "Golden hour", with Help and support at `#support`. The app's Help and support link opens it.
- `/glass/` ("Liquid Glass") and `/ticket/` ("Boarding pass"): two other designs of the same page, kept for campaigns. They are `noindex` so search shows the homepage.
- `media/`: artwork (`art/`, `art-dark/`), app screenshots and the hero paintings used by all three. `assets/`: icons and the sharing image.
- `privacy.html`, `terms.html` (styled by `styles.css`) and `s/`, the web-link page.

No web fonts, CDNs or trackers. Every image has width and height set, and motion stops for reduced motion.

Change the "Last updated" date on a page whenever its text changes, and keep the privacy policy in step with what the app does (see `Itinerary/docs/SPEC.md`).

If GitHub never issues the HTTPS certificate (Settings › Pages shows no certificate even though DNS is right), remove the custom domain and add it back: `gh api -X PUT repos/GarbisT/tripglass-site/pages -F cname=null`, wait for the build, then `-f cname=tripglass.app`. GitHub commits "Delete CNAME" / "Create CNAME" for it; pull afterwards.
