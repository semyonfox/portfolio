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
| `portfolio/stack.env`       | chat API and contact settings                               |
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
