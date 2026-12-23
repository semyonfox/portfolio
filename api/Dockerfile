FROM rust:1.100-slim@sha256:bdf548b9314415469f081d13981d641e7720fb716ca288af2006993cdf8fd819 AS builder

WORKDIR /app
COPY Cargo.toml Cargo.lock* openapi.json ./
COPY src ./src
RUN cargo build --release

# trixie matches the builder's glibc, and reqwest 0.13 verifies tls against the system roots
FROM debian:trixie-slim@sha256:faa19aad47c2bab02ff384beff2e98af8a452d6a089015a639b502e123d48979
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/target/release/portfolio-chat-api /usr/local/bin/portfolio-chat-api

ENV PORT=3001
EXPOSE 3001

CMD ["portfolio-chat-api"]
