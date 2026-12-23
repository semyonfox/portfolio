# Semyon Fox portfolio

Source for [semyon.ie](https://semyon.ie): my projects, writing, games and CV.

[Portfolio](https://semyon.ie) · [Projects](https://semyon.ie/projects) · [CV](https://semyon.ie/cv) · [Download CV (PDF)](https://semyon.ie/cv.pdf) · [LinkedIn](https://www.linkedin.com/in/semyon-fox-968685249/) · [Email](mailto:hello@semyon.ie)

The site is prerendered Astro with Preact and Tailwind CSS. The site assistant and contact form talk to a small Rust/Axum API in `api/`. nginx serves the built site and proxies `/api` to that service, and Jenkins deploys both to my home server.

## Repository map

| Path                 | Purpose                                                       |
| -------------------- | ------------------------------------------------------------- |
| `src/content/`       | projects, blog posts and games                                |
| `src/`               | Astro pages, browser scripts and the markdown endpoints       |
| `api/`               | chat and contact API, with its OpenAPI schema                 |
| `public/`            | static assets, game builds, the CV PDF and its LaTeX source   |
| `tests/`             | Node tests for the clients, content style and pinned versions |
| `tools/bench/`       | dev-only benchmark harness, never part of the build           |
| `Dockerfile`         | site image: Vite+ build, then nginx                           |
| `docker-compose.yml` | standalone stack with its own Cloudflare tunnel               |
| `Jenkinsfile`        | copy of the production pipeline                               |
| `docs/`              | maintainer docs, see [docs/README.md](./docs/README.md)       |

## Local development

The repo uses Vite+ (`vp`) on top of pnpm. `pnpm-lock.yaml` is the lockfile.

```bash
vp install
vp run dev
```

Before pushing, run:

```bash
vp run check   # tsc, vp check (format, lint, types) and astro check
vp run test
vp run build
cargo test --manifest-path api/Cargo.toml   # if you touched api/
```

GitHub CI runs the same frontend checks and the Rust tests, skipping whichever side a pull request does not touch.

For performance work, benchmark before and after the change and diff the two reports:

```bash
./tools/bench/run.sh --tag before --out tools/bench/results/before.json
./tools/bench/run.sh --tag after --out tools/bench/results/after.json
./tools/bench/compare.sh tools/bench/results/before.json tools/bench/results/after.json
```

It records build time and memory, dist sizes, route latency and headless Chromium web vitals. Size metrics are reliable on any machine. Timings are noisy on a busy host, so `compare.sh` falls back to the fastest run when either report was taken under load. It runs by hand, not in CI.

To upgrade Vite+, run `vp upgrade` and then `vp migrate` at the root, review `pnpm-workspace.yaml`, `vite.config.ts` and the lockfile, and rerun the checks above.

## Deployment

Pushing to `main` starts the `portfolio` Jenkins job. It waits for GitHub CI, builds both images, smoke-tests them on a throwaway network, then swaps them into the live stack and checks `https://semyon.ie/` and `/api/chat/health`. If any check fails it rolls back to the previous images.

Production runs from `~/server-stacks/portfolio/stack.yaml` behind the shared ingress tunnel, and Jenkins loads its pipeline from `~/server-stacks/jenkins/portfolio/Jenkinsfile`. The `Jenkinsfile` and `docker-compose.yml` here are copies for reference and standalone use, so change the server-stacks versions first.

Credentials never go in this repo. See [docs/operations/secrets.md](./docs/operations/secrets.md).
