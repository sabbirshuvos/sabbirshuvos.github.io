# Sabbir Shuvo · Developer portfolio

**[Open portfolio](https://sabbirshuvos.github.io/)** · [Recruiter view](https://sabbirshuvos.github.io/?view=recruiter) · [Project index](https://sabbirshuvos.github.io/#projects) · [Activity](https://sabbirshuvos.github.io/#activity)

[![Portfolio checks and deployment](https://github.com/sabbirshuvos/sabbirshuvos.github.io/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/sabbirshuvos/sabbirshuvos.github.io/actions/workflows/deploy.yml)

My Java, database and security projects in one place. Choose a technology to filter the work or press `/` for the keyboard terminal. The guide answers questions using the public portfolio data and keeps the text in the browser.

## Architecture

```mermaid
flowchart LR
    CMS[Sveltia CMS] --> JSON[Project and profile data]
    JSON --> Build[Astro build]
    Build --> Tests[Content checks]
    Tests --> Pages[GitHub Pages]
    Public[Public GitHub activity] --> Pages
```

The project catalogue drives search, skill links, individual case studies and the recruiter view. Each entry has one stable ID. Examples include [AutoCare](https://sabbirshuvos.github.io/#autocare) and [PhishSpot](https://sabbirshuvos.github.io/#phishspot). The live demos remain separate applications.

## Maintaining the site

- In **Profile and introduction**, set internship availability and optionally add a YouTube video URL. The player stays hidden until a valid URL is saved.
- In **Projects**, use a unique slug, set a demo or repository link if public and select featured projects. The screenshot list is optional. Built-in illustrations cover projects without images.
- The contact form opens a draft in a local email client. A copy action works without an email client.
- Run `npm run build` for the static build and validation. Run `npm test` to recheck an existing build. The Pages workflow also refreshes public activity and checks demo URLs daily. Local builds show catalogue statistics.
- Brand icons use [Simple Icons](https://simpleicons.org/). Product names and marks belong to their respective owners.

## 1. Run it on your computer
1. Install Node.js 22 LTS from nodejs.org.
2. In this folder run: `npm ci` then `npm run dev`.
3. Open http://localhost:4321 . Stop with Ctrl+C.
4. `npm run build` builds the final site into `dist/` (this is what GitHub does for you).

## 2. Publish changes
The existing main branch deploys through GitHub Actions. Review the build and deploy checks on the commit. Sveltia CMS is served at `/admin/`.

## 3. Secure CMS sign-in (token method)
Create the token only after the site is live. Never paste it anywhere except the CMS sign-in box.
1. GitHub > Settings > Developer settings > Personal access tokens > **Fine-grained tokens** > Generate new token.
2. Name: `portfolio-cms`. Expiration: **60 to 90 days**.
3. Repository access: **Only select repositories** > `sabbirshuvos.github.io`.
4. Permissions > Repository permissions: **Contents: Read and write**. (Metadata: Read-only is added automatically.)
   Leave everything else, including Pull requests and Workflows, at "No access".
5. Generate, copy the token, open `https://sabbirshuvos.github.io/admin/`, choose sign in with token, paste it.
6. Turn on two-factor authentication on your GitHub account. Revoke the token if a device is lost.
7. When it expires, create a new one the same way. Put a reminder in your phone calendar.

Never commit tokens, passwords or keys. `.gitignore` already blocks `.env` files.

## 4. Updating content
Open `/admin`, choose a section, edit, press Save. The site rebuilds in 1-3 minutes.
- Achievements, Certifications and Gallery show a friendly empty state until you add the first entry.
- The email shows "to be added" until you type it in "Profile and introduction" AND switch on "Show email".
- Replace photo / CV: "Profile and introduction" > Profile photo / CV file.
- Gallery photos can contain hidden GPS data. The CMS re-saves uploads as WebP (resized to 1600px),
  which normally removes it, but check sensitive photos first.
- Do not switch `publish_mode` to `editorial_workflow` in `public/admin/config.yml`; it needs extra
  token permissions.

## 5. Pinned versions
`astro 7.4.13`, `@sveltia/cms 0.270.1`, fonts 5.3.0 (exact versions, no `^`). Update deliberately:
read the release notes, change the version, run `npm ci && npm run build`, then publish.
GitHub Actions use major-version tags (`@v4`, `@v3`).

## 6. Backups
Your GitHub repository keeps full history. Also keep a copy of this folder on a pendrive or Drive.
Original photo: `originals/profile-original.png`.
