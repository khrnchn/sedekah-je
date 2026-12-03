<div align="center">

# sedekah.je

<img src="https://sedekah.je/sedekahje-og.png" alt="sedekah.je banner" />

</div>

## about

[![Ask DeepWiki](https://deepwiki.com/badge.svg)](https://deepwiki.com/khrnchn/sedekah-je)

sedekah.je is a directory of qr codes of mosques, suraus, or other islamic institutions (eg: tahfiz) in malaysia.
the primary goal is to make it easier for people to donate to these institutions.

## contributing qr

use the [contribution form](https://sedekah.je/contribute). click on "log masuk" to login and you will be redirected to the contribution page. you can also monitor your submissions at [my contributions](https://sedekah.je/my-contributions) page and there is also a [leaderboard](https://sedekah.je/leaderboard).

## contributing code

everyone is welcomed to contribute! fork the repo and start cooking. you may also propose an idea by creating an issue.

### Local setup

Use Bun and Node.js 20.9 or newer. Fork and clone the repo, then run:

```sh
bun install --frozen-lockfile
cp .env.example .env.local
```

Point `DATABASE_URL` at an empty local PostgreSQL database and leave
`DIRECT_URL` unset. Set a local `BETTER_AUTH_SECRET`. The R2 placeholders in
`.env.example` are enough for checks that never upload images. To exercise
sign-in or uploads, configure your own Google OAuth client and a development R2
bucket.

Apply the schema to the empty local database and start the app:

```sh
bun run drizzle-kit push
bun run dev
```

Open http://localhost:3000. The directory starts empty.

### Checks before opening a pull request

The [PR checks workflow](.github/workflows/pr-checks.yml) runs Biome, type
checking, the full test suite, and a Chromium homepage check on GitHub with a
disposable PostgreSQL database. To run the standard checks locally:

```sh
bun run check
bun run type-check
bun test
```

To run the database-backed tests, use a separate disposable PostgreSQL database
on localhost with the schema applied. The tests delete and replace rows.
In the test environment, leave `TELEGRAM_BOT_TOKEN` unset and set
`TELEGRAM_AI_PROVIDER=gemini`. Give `R2_PUBLIC_URL` an HTTPS placeholder so
the review tests can intercept image requests. The command below enables AI
for those tests with a fake key and mocked responses.

```sh
TELEGRAM_AI_ENABLED=true GEMINI_API_KEY=local-review-test \
MAILERSEND_WEBHOOK_SECRET=disposable-local-webhook-secret \
QUEST_LOCAL_TESTS=true TELEGRAM_REVIEW_LOCAL_TESTS=true \
APPROVAL_EMAIL_LOCAL_TESTS=true bun test
```

### Check homepage search in Chromium

With the app running locally, run:

```sh
bun run playwright install chromium
bun run test:browser
```

The browser check uses `http://127.0.0.1:3000` by default. Set
`BROWSER_TEST_ORIGIN` if the local app uses a different port.

## sponsor

1. thank you [altaf](https://x.com/danielminho_?s=21&t=uaExBAqkDxtuY8KYLJBCLQ) for sponsoring 3 domains: `sedekah.je`, `sedekahje.com`, and `sedekah-je.com`.
2. thank you [farhan helmy](https://www.farhanhelmy.com/) for sponsoring [analytics](https://analytics.farhanhelmy.com/teams/bf87f5c8-4fa1-4348-a453-6047a0c00636/websites/c2f79734-cbe5-4b9d-afd0-75e063e0aadb).
3. thank you [rempah](https://rz.my/) for sponsoring railway bill for ramadhan 2026.

## contributors

<a href="https://github.com/khrnchn/sedekah-je/graphs/contributors">
    <img src="https://contrib.rocks/image?repo=khrnchn/sedekah-je" />
</a>

## stats for fun

![Alt](https://repobeats.axiom.co/api/embed/292c8dd710c08ca32acea85fd0247a1c68a252f8.svg "Repobeats analytics image")
