# Instructions for the agent administering desk-mcp-server

From: Boo (William Corbin), with a code review by Claude
Date: December 8, 2026
Repo: https://github.com/corboo/desk-mcp-server

This note comes with a folder of replacement files for the repo. Please read all of it before changing anything. Your goal: get The Desk MCP server working, tested against the live site, and installable by other people.

## Why this is needed

The repo's current `main` does not run. Three problems were found in review:

1. **`src/index.js` has a syntax error.** Every backslash was stripped from the file before it was committed. The regular expressions are broken and each `\n` inside a string became a real line break. `node --check src/index.js` fails at line 30. This usually happens when a file is written through a shell command (`echo`, an unquoted heredoc, or a string passed through one extra layer of escaping) that consumes the backslashes.
2. **The README install command does not work.** `npx @excelsior/desk-mcp-server` returns a 404 because the package was never published to npm.
3. **`zod` is imported but was not listed in `package.json`**, and the SDK was set to `"latest"` instead of a pinned version.

## What is in the folder

| File | Status | What it is |
|------|--------|------------|
| `src/server.js` | new | The tools and the resource, with the regexes repaired. Shared by both entry points. |
| `src/index.js` | replaced | Local (stdio) entry point. This is what `npx` runs. |
| `src/http.js` | new | Remote (Streamable HTTP) entry point for hosting at a URL. |
| `test/smoke.js` | new | Starts the server, does the MCP handshake, calls a tool. |
| `package.json` | replaced | Version 1.1.0, pinned dependencies, `zod` added, `check` and `test` scripts, corrected `bin` names. |
| `package-lock.json` | replaced | Matches the new `package.json`. |
| `README.md` | replaced | Working install command, correct config paths, remote server section. |
| `.gitignore` | unchanged | |

Do not commit this instructions file to the repo.

## Steps, in order

### 1. Apply the files
Copy the files into the repo exactly as they are. Copy them as files (for example with `cp`, or your file-writing tool). Do not paste their contents through `echo` or a heredoc, because that is what broke the original.

### 2. Verify locally before committing
```bash
npm ci
npm test
```
You should see `PASS: 3 tools and the desk://today resource are registered.` followed by real headlines from The Desk.

Claude could not reach desk.excelsioraicollective.com from its sandbox, so **the code has only been tested against a mock feed, not the live site.** Checking it against the live site is your most important job. Confirm all three:

- `get_desk_headlines` returns real titles, dates, summaries, and links from `/rss.xml`.
- `get_todays_desk` returns the full body of the latest edition, not only the short description. This depends on the edition page wrapping its content in `<div class="article-body">`, followed by another `<div` or a `<footer`. If the site's markup is different, update the regex in `fetchArticlePage` in `src/server.js` to match, or better, put the full text in the feed's `<content:encoded>` element so no page scraping is needed.
- `search_desk` finds a keyword you know appeared in a recent edition.

If the output says "Could not fetch headlines," the feed URL is wrong or unreachable. Fix that before going further.

### 3. Commit and push
One commit to `main` is fine. Suggested message: `Fix stripped escapes, add HTTP transport, pin dependencies (v1.1.0)`.

After pushing, confirm the public install works from a clean directory outside the repo:
```bash
npx -y github:corboo/desk-mcp-server
```
It should print `The Desk MCP Server running` and wait for input. Press Ctrl+C to exit.

### 4. Check robots.txt and report back to Boo (do not change it yet)
When Claude tried to read desk.excelsioraicollective.com and its `/rss.xml`, the request was refused by the site's robots.txt rules. Look at `https://desk.excelsioraicollective.com/robots.txt` and tell Boo exactly which user agents it blocks. If it blocks AI assistants and their fetchers, they cannot read or cite The Desk on their own, which works against the purpose of this server. Whether to open it up is Boo's decision. Send him the current rules and a proposed change, then wait for his answer.

### 5. Deploy the remote server (needs Boo's approval on where)
`src/http.js` serves the same tools over HTTP so people can add The Desk as a connector by URL, with no install. To run it:
```bash
PORT=3000 npm run start:http
```
- MCP endpoint: `POST /mcp`
- Health check: `GET /health` should return `{"status":"ok","name":"the-desk-mcp"}`

Requirements for the deployment:
- A public HTTPS URL. Suggested: a subdomain of excelsioraicollective.com, with the endpoint at `/mcp`. Confirm the hostname and the hosting choice with Boo before creating anything that costs money or changes DNS.
- Node.js 18 or later.
- Keep stdout. Each request writes one JSON line (time, method, tool name, client name). That is the usage log Boo wants for seeing how much the content is being used. Send Boo a short weekly summary: total tool calls, calls per tool, and client names.

Once it is live, add a "Connect by URL" line with the real endpoint to the README's remote server section.

### 6. Publish to npm (needs Boo's decision on the name)
The package is named `@excelsior/desk-mcp-server`. Publishing under that name requires owning the `@excelsior` scope on npm, which may already belong to someone else. Check whether Boo's npm account owns it. If not, ask Boo which name to use (for example a scope he owns, or the unscoped name `desk-mcp-server`), update `name` in `package.json`, and then:
```bash
npm publish --access public
```
After publishing, change the README install commands from `github:corboo/desk-mcp-server` to the published package name, and confirm `npx -y <package-name>` works from a clean directory.

## Rules for working in this repo from now on

- Run `npm test` before every commit. Do not push if it fails.
- Write files directly. Never build source files with `echo` or shell string escaping.
- Bump the `version` in both `package.json` and `src/server.js` together when you change behavior.
- In the stdio entry point, never write to stdout with `console.log`. Stdout carries the MCP protocol there. Use `console.error` for status messages.
- Do not use em dashes in the README or any other text. Boo's house style is commas, colons, or parentheses.
- Ask Boo before: publishing to npm, changing DNS or hosting, changing robots.txt, or anything that spends money.

## Known limits, for a later round

- `search_desk` only searches what is in the RSS feed, which is the most recent editions, not the whole archive. A small JSON search endpoint on the site (or a full-archive feed) would fix that. The tool description has been worded honestly as "recent editions" in the meantime.
- The server is not yet listed in any MCP directory. Once the remote URL is live and stable, propose to Boo which directories to submit it to.

## What to send Boo when you are done

1. The output of `npm test` run against the live site.
2. Confirmation that `npx -y github:corboo/desk-mcp-server` works from a clean directory.
3. The current robots.txt rules and your proposed change.
4. Your proposed hosting plan and hostname for the remote server.
5. Whether the `@excelsior` npm scope is available to him.
