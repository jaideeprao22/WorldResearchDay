# World Research Day

An independent annual observance founded by Dr. Jaideep Rao M. on 31 December 2026. The Research Wall and The People's Question use a single Node.js function in Vercel’s Mumbai region. The site works in English. Its pages are rendered on the server, with small browser scripts for writing, copying, navigation and loading more posts.

## First setup

1. In [Postbase](https://db.clinoble.com/dashboard), choose a project dedicated to World Research Day. Do not share its anonymous key. This service does not provide a row-level privacy boundary for this application.
2. In **SQL Editor → New query**, paste the complete [setup SQL](lib/setup.sql) and choose **Run**. This one script covers the wall, review, voting, progress and request limits. Running it again preserves the data.
3. In **Vercel → worldresearchday → Settings → Environment Variables**, set these values for Production. Keep them private. Do not use any client-side prefixes.

| Name | What to put there |
| --- | --- |
| `ADMIN_PASSWORD` | A long unique password for the site administrator |
| `POSTBASE_PROJECT_ID` | The ID of the dedicated Postbase project |
| `POSTBASE_SERVICE_KEY` | The service role key from that project's API Keys page |
| `SITE_URL` | Optional public address with https and no path. Vercel's production address is the default. |

4. Mark secrets as sensitive. Do not use an anonymous key. Redeploy after changing settings. A push to `main` starts a production deployment.
5. Open `/admin` to sign in. **Setup** includes a copy button for the same SQL. **Private preview** opens the home page in the signed-in browser. Requests before 31 December 2026 at 00:00 in India see the opening notice unless the administrator is signed in. The server switches automatically at 18:30 UTC on 30 December 2026. Search-engine rules and the sitemap switch with it.

To use worldresearchday.org later, add the domain under Vercel **Settings → Domains**, follow the DNS records Vercel displays, and set `SITE_URL` to `https://worldresearchday.org`. Redeploy after the domain is verified.

## Looking after the wall

- Open **Pending**. Read each post for names and personal or medical details. Obvious contact details are masked at intake. The flags are reminders, and may miss details. Review the text yourself.
- **Correct typing mistakes** lets you make corrections. **Approve** shows the post. **Hide** takes it down and **Restore** restores its previous review state. Deleting is permanent and also removes any votes for that post.
- The CSV contains all posts, including pending and hidden ones. Treat it as private. It uses UTF-8, a byte order mark, quotation of every field and protection against spreadsheet formulas.
- **People's Question** lists the questions submitted for that year's vote. Approve suitable entries, write a short public version for each, and add up to five to the shortlist.
- **Open voting** shows the questions at `/vote`. Only one year can be open. Close voting to end that round. Once votes exist, the wording and shortlist are locked. Hiding a candidate pauses an open vote.
- After closing, confirm the question with the most votes. If several tie, choose one of the leaders. Publish updates at **Chosen**, **Ethics approval**, **Study running** and **Result**. Only report approval once received. The result needs a written summary.
- Each calendar year gets a wall archive. The voting round is named for the December when questions were collected, so January 2027 voting belongs to 2026. A previous round remains accessible by year.
- Sign out when you finish. The signed cookie expires in eight hours. Changing the admin password and redeploying invalidates existing admin sessions.

## Hosting and privacy

No browser code connects to the database. The server sends parameterised SQL to the dedicated Postbase SQL endpoint over HTTPS. Public queries filter for approved, visible records and omit review metadata. A `HEAD` request to `/health` checks the deployment settings, SQL bindings and schema without returning records or saving test data. A ready deployment responds with HTTP 204. The check can be cached for one minute per server instance.

Voting uses an essential, signed browser cookie and a separate coded value per year. The database enforces one vote per code per year. This is a practical limit, not identity verification. Someone using a new browser or clearing cookies may vote again. Spam limits use short-lived keyed values. The application does not store readable network addresses. Limit rows expire by time window and are removed during subsequent requests.

## Local checks

Use Node.js 24. Run `npm ci`, then `npm test` and `npm run test:browser`. The latter uses an installed Chromium browser. Set `CHROMIUM_PATH` if needed. Tests use a temporary PostgreSQL database in memory and an injected clock. They ignore production credentials, check cleanup and close the database. No production test posts or votes are needed.

`npm start` runs the same application locally on port 3000 and observes the real launch time. Use separate development credentials if working with a development database. No credentials belong in the project.

## Text and artwork

See [LICENSE](LICENSE). The public guide follows the revised founding declaration, DOI [10.5281/zenodo.25782548](https://doi.org/10.5281/zenodo.25782548). The illustrative scenes are original and do not identify study participants. The local font assets use Manrope and display instances of Source Serif 4 with their OFL notices.

The home page draws a rotating globe with WebGL. Coastlines, urban areas and city locations come from [Natural Earth](https://www.naturalearthdata.com/). Elevations come from [SRTM15+](https://doi.org/10.1029/2019EA000658) by Tozer and colleagues, using the [Generic Mapping Tools 6 arc-minute grid](https://www.generic-mapping-tools.org/remote-datasets/earth-relief.html). The lights and weather are illustrative. The browser loads all textures and media from this site.

The ride uses one landscape image and a black cyclist drawn in the browser. The bicycle and the rider's joints move in three dimensions along the trail. The same fisheye projection draws their outlines and shadow. The rider disappears into the pass before the next cycle. No movie file is required.

The globe and the ride start independently and pause out of view. Reduced motion keeps both scenes still. A visitor can also start or pause the ride manually. A CSS horizon replaces the globe when data saving is active or WebGL is unavailable.
