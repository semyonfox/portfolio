# Secrets runbook

This repository holds no live credentials. Example files list variable names
with inert values, and ignored environment files hold real ones.

## Where the values live

| Copy                       | Location                           | Purpose                        |
| -------------------------- | ---------------------------------- | ------------------------------ |
| Live deployment            | `/home/semyon/server-stacks`       | files the deployed stack reads |
| Bitwarden Password Manager | `server-stacks / ...` secure notes | encrypted recovery copy        |

`~/server-stacks` is a Git repository, but its env files are ignored there too.

| Relative path               | Contents                                                    |
| --------------------------- | ----------------------------------------------------------- |
| `portfolio/stack.env`       | chat API, contact and giveaway settings                     |
| `jenkins/env/portfolio.env` | older Jenkins values, the current pipeline does not read it |

## Local development

Create ignored files from the examples:

```bash
cp .env.example .env
cp api/.env.example api/.env
```

Fill in only what the process you are running needs. The chat API needs
`OPENROUTER_API_KEY`. The rest have defaults or switch a feature off when unset.

The contact form sends through the Cloudflare Email Service REST API. It needs
`CLOUDFLARE_ACCOUNT_ID`, a `CLOUDFLARE_EMAIL_API_TOKEN` scoped to Email
Sending, and `CONTACT_TO_EMAIL` set to the exact verified destination address
in the Cloudflare account. `CONTACT_FROM_EMAIL` defaults to `contact@semyon.ie`
and its domain must be onboarded for Email Sending. A verified destination keeps
these notifications free on Workers Free.

## Claude credit giveaway

`/free-claude-credits` is an unlisted page. The built site does not contain the
spare key. The API reads it at startup from the environment and returns it
only after a Cloudflare Turnstile check.

| Variable                 | Purpose                                                |
| ------------------------ | ------------------------------------------------------ |
| `ANTHROPIC_GIVEAWAY_KEY` | Spare key. Returned only after the check passes.       |
| `TURNSTILE_SITE_KEY`     | Turnstile site key. It is public and used by the page. |
| `TURNSTILE_SECRET_KEY`   | Turnstile secret. It stays on the API.                 |

Leave any of them unset, or set a blank value, and the page stays up but says
the giveaway is not available. Set all three in `portfolio/stack.env` and in
the matching Bitwarden note. The compose file in this repo passes the whole
env file into the API container. Production `stack.yaml` is not in this repo.
If it uses an env file the same way, the new lines are enough. If it lists
variables one by one, add these three there as well. Recreate the API
container afterwards. It only reads the values at startup.

Create the Turnstile widget in Cloudflare for the hostname `semyon.ie`. Add
`www.semyon.ie` as well if that name reaches the site. With a real secret,
the API accepts a pass only when Turnstile reports one of those hostnames.

For a local check, Cloudflare publishes test keys that always pass. Site key
`1x00000000000000000000AA`. Secret
`1x0000000000000000000000000000000AA`. Use them only on your own machine,
with a fake spare key. Do not put that test secret on the server. With it,
the check passes for any caller and the hostname is not enforced.

Put those values in `api/.env` and start the API with `cargo run` from `api/`.
The process still requires `OPENROUTER_API_KEY` to start. In another terminal,
run `vp run dev` and open `http://localhost:4321/free-claude-credits`. While
`astro dev` is running, `/api` is proxied to `127.0.0.1:3001`. That proxy is
not part of the production build.

The API allows 6 reveal attempts per IP address every 30 minutes, and 100
attempts per hour across everyone. The counters are in memory and reset when
the process restarts. The same client IP rules as the chat API apply, so a
request through the tunnel is counted by Cloudflare's connecting IP.

## Check a setting

```bash
grep -c '^VARIABLE_NAME=' /home/semyon/server-stacks/portfolio/stack.env
```

This prints whether the variable is set, not its value. If you need the value,
read it without pasting it into chat, logs, issues or commits. If it is missing,
recover it from the provider or the vault, never from Git history.

## Bitwarden CLI

The vault items are Password Manager secure notes read with `bw`, not Secrets
Manager entries read with `bws`. Check which server the CLI points at before
logging in. The usual one is `https://vault.bitwarden.com` and EU accounts use
`https://vault.bitwarden.eu`.

```bash
bw config server
bw login
export BW_SESSION="$(bw unlock --raw)"
bw sync
```

## Restore the stack files

The vault items are `server-stacks / portfolio env` and
`server-stacks / portfolio jenkins env`. This writes straight over the live
files, so the script keeps a timestamped copy of any file it replaces. It installs
with mode `0600`, because a `umask` does not tighten a file that already
exists.

```bash
(
  set -eu
  STACKS=/home/semyon/server-stacks
  tmp="$(mktemp)"
  trap 'rm -f "$tmp"' EXIT

  restore() {
    bw get notes "$1" > "$tmp"
    if [ -e "$2" ]; then cp -p "$2" "$2.bak-$(date +%Y%m%d-%H%M%S)"; fi
    install -m 600 "$tmp" "$2"
  }

  restore 'server-stacks / portfolio env' "$STACKS/portfolio/stack.env"
  restore 'server-stacks / portfolio jenkins env' "$STACKS/jenkins/env/portfolio.env"
)
stat -c '%a %n' /home/semyon/server-stacks/portfolio/stack.env \
  /home/semyon/server-stacks/jenkins/env/portfolio.env
```

When you change a value, update the vault note with `bw edit item` in the same
sitting.

## Rules

- Never commit a populated `.env` file.
- Keep example values inert and obviously fake.
- Keep recovered secret files at mode `0600`.
- Treat any credential found in Git history as leaked and rotate it.
- Run `unset BW_SESSION` when you are done.
