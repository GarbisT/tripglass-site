# tripglass.app

The Tripglass website: home and support, Privacy Policy and Terms of Use. Plain HTML, served by GitHub Pages from `main` at <https://tripglass.app>. DNS is on Cloudflare.

Change the "Last updated" date on a page whenever its text changes, and keep the privacy policy in step with what the app does (see `Itinerary/docs/SPEC.md`).

If GitHub never issues the HTTPS certificate (Settings › Pages shows no certificate even though DNS is right), remove the custom domain and add it back: `gh api -X PUT repos/GarbisT/tripglass-site/pages -F cname=null`, wait for the build, then `-f cname=tripglass.app`. GitHub commits "Delete CNAME" / "Create CNAME" for it; pull afterwards.
