# AGENTS.md

attribution: on

- Run `vp run check`, `vp run test` and `vp run build` before pushing, and `cargo test --manifest-path api/Cargo.toml` when `api/` changes. CI runs the same gates.
- Merging to `main` deploys to semyon.ie through Jenkins. Production config lives in `~/server-stacks/portfolio` and `~/server-stacks/jenkins/portfolio/Jenkinsfile`, so change those first and keep the copies here in sync.
