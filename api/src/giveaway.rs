use axum::{
    Json,
    extract::{ConnectInfo, State},
    http::{HeaderMap, HeaderName, HeaderValue, StatusCode, header},
    response::{IntoResponse, Response},
};
use serde::Deserialize;
use std::{net::SocketAddr, sync::Arc, time::Duration};

const TURNSTILE_VERIFY_URL: &str = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
/// Cloudflare publishes this secret. It always passes and is not a credential.
/// Hostname is skipped only for this exact value, so a local dummy check works.
/// Never put it on the server next to a real spare key.
const TURNSTILE_TEST_SECRET: &str = "1x0000000000000000000000000000000AA";
const IP_LIMIT: usize = 6;
const IP_WINDOW: Duration = Duration::from_secs(30 * 60);
const GLOBAL_LIMIT: usize = 100;
const GLOBAL_WINDOW: Duration = Duration::from_secs(60 * 60);
const MAX_GIVEAWAY_KEY_LEN: usize = 2000;
const MAX_TURNSTILE_KEY_LEN: usize = 200;
const MAX_TURNSTILE_TOKEN_LEN: usize = 4096;
const MAX_VERIFY_BODY_LEN: usize = 8192;

pub(crate) struct GiveawayConfig {
    key: String,
    site_key: String,
    secret_key: String,
    verify_url: String,
}

#[derive(Deserialize)]
pub(crate) struct GiveawayRequest {
    token: String,
}

#[derive(Deserialize)]
struct TurnstileOutcome {
    success: bool,
    #[serde(default)]
    hostname: Option<String>,
    #[serde(default, rename = "error-codes")]
    error_codes: Vec<String>,
}

pub(crate) fn ip_limiter() -> super::RateLimiter {
    super::RateLimiter::new(IP_LIMIT, IP_WINDOW)
}

pub(crate) fn global_limiter() -> super::RateLimiter {
    super::RateLimiter::new(GLOBAL_LIMIT, GLOBAL_WINDOW)
}

pub(crate) fn config_from_env() -> Option<GiveawayConfig> {
    config_from_parts(
        std::env::var("ANTHROPIC_GIVEAWAY_KEY").ok(),
        std::env::var("TURNSTILE_SITE_KEY").ok(),
        std::env::var("TURNSTILE_SECRET_KEY").ok(),
    )
}

fn config_from_parts(
    key: Option<String>,
    site_key: Option<String>,
    secret_key: Option<String>,
) -> Option<GiveawayConfig> {
    let key = filled(key);
    let site_key = filled(site_key);
    let secret_key = filled(secret_key);
    if key.is_none() && site_key.is_none() && secret_key.is_none() {
        return None;
    }
    match (key, site_key, secret_key) {
        (Some(key), Some(site_key), Some(secret_key))
            if usable(&key, MAX_GIVEAWAY_KEY_LEN)
                && usable(&site_key, MAX_TURNSTILE_KEY_LEN)
                && usable(&secret_key, MAX_TURNSTILE_KEY_LEN) =>
        {
            Some(GiveawayConfig {
                key,
                site_key,
                secret_key,
                verify_url: TURNSTILE_VERIFY_URL.to_string(),
            })
        }
        _ => {
            tracing::warn!(
                "giveaway disabled because ANTHROPIC_GIVEAWAY_KEY, TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY must all be set to usable values"
            );
            None
        }
    }
}

fn filled(value: Option<String>) -> Option<String> {
    value.and_then(|raw| {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            None
        } else {
            Some(trimmed.to_string())
        }
    })
}

fn usable(value: &str, max: usize) -> bool {
    (1..=max).contains(&value.len()) && value.chars().all(|c| !c.is_whitespace() && !c.is_control())
}

fn valid_turnstile_token(token: &str) -> bool {
    (20..=MAX_TURNSTILE_TOKEN_LEN).contains(&token.len())
        && token
            .chars()
            .all(|c| c.is_ascii_graphic() && !matches!(c, '<' | '>' | '"' | '\'' | '\\'))
}

fn hostname_allowed(hostname: &str) -> bool {
    matches!(
        hostname.to_ascii_lowercase().as_str(),
        "semyon.ie" | "www.semyon.ie"
    )
}

fn challenge_passed(outcome: &TurnstileOutcome, secret: &str) -> bool {
    if !outcome.success {
        return false;
    }
    secret == TURNSTILE_TEST_SECRET || outcome.hostname.as_deref().is_some_and(hostname_allowed)
}

fn config_value(giveaway: Option<&GiveawayConfig>) -> serde_json::Value {
    match giveaway {
        Some(config) => serde_json::json!({
            "available": true,
            "siteKey": config.site_key,
        }),
        None => serde_json::json!({ "available": false }),
    }
}

fn error_json(message: &'static str) -> serde_json::Value {
    serde_json::json!({ "error": message })
}

fn json_response(status: StatusCode, value: serde_json::Value) -> Response {
    let mut response = (status, Json(value)).into_response();
    let headers = response.headers_mut();
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    headers.insert(
        HeaderName::from_static("x-robots-tag"),
        HeaderValue::from_static("noindex, nofollow"),
    );
    response
}

pub(crate) async fn config_handler(State(state): State<Arc<super::AppState>>) -> Response {
    json_response(StatusCode::OK, config_value(state.giveaway.as_ref()))
}

pub(crate) async fn reveal_handler(
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    State(state): State<Arc<super::AppState>>,
    headers: HeaderMap,
    Json(payload): Json<GiveawayRequest>,
) -> Response {
    let (status, value) = reveal(addr, state, headers, payload).await;
    json_response(status, value)
}

async fn reveal(
    addr: SocketAddr,
    state: Arc<super::AppState>,
    headers: HeaderMap,
    payload: GiveawayRequest,
) -> (StatusCode, serde_json::Value) {
    if !super::contact_origin_allowed(&headers) {
        return (
            StatusCode::FORBIDDEN,
            error_json("Open this page on semyon.ie and try again."),
        );
    }

    let (verify_url, secret_key, giveaway_key) = {
        let Some(config) = state.giveaway.as_ref() else {
            return (
                StatusCode::SERVICE_UNAVAILABLE,
                error_json("This giveaway is not available right now."),
            );
        };
        (
            config.verify_url.clone(),
            config.secret_key.clone(),
            config.key.clone(),
        )
    };

    let token = payload.token.trim();
    if !valid_turnstile_token(token) {
        return (
            StatusCode::BAD_REQUEST,
            error_json("The human check is missing. Complete it and try again."),
        );
    }
    let token = token.to_string();
    let ip = super::client_ip(&headers, &addr);
    if !state.giveaway_ip_limiter.check(&ip) || !state.giveaway_global_limiter.check("all") {
        return (
            StatusCode::TOO_MANY_REQUESTS,
            error_json("Too many tries. Wait and try again later."),
        );
    }

    let outcome =
        match verify_turnstile(&state.http_client, &verify_url, &secret_key, &token, &ip).await {
            Ok(outcome) => outcome,
            Err(()) => {
                return (
                    StatusCode::BAD_GATEWAY,
                    error_json("The human check could not be confirmed. Try again in a moment."),
                );
            }
        };

    if !challenge_passed(&outcome, &secret_key) {
        if outcome.success {
            tracing::warn!(
                hostname = outcome.hostname.as_deref().unwrap_or(""),
                "turnstile hostname rejected"
            );
        } else {
            tracing::warn!(error_codes = ?outcome.error_codes, "turnstile challenge rejected");
        }
        return (
            StatusCode::FORBIDDEN,
            error_json("The human check failed. Refresh the page and try again."),
        );
    }

    (StatusCode::OK, serde_json::json!({ "key": giveaway_key }))
}

async fn verify_turnstile(
    client: &reqwest::Client,
    verify_url: &str,
    secret: &str,
    token: &str,
    ip: &str,
) -> Result<TurnstileOutcome, ()> {
    let body = url::form_urlencoded::Serializer::new(String::new())
        .append_pair("secret", secret)
        .append_pair("response", token)
        .append_pair("remoteip", ip)
        .finish();
    let response = client
        .post(verify_url)
        .header(header::CONTENT_TYPE, "application/x-www-form-urlencoded")
        .body(body)
        .send()
        .await
        .map_err(|_| {
            tracing::error!("turnstile verify request failed");
        })?;
    let status = response.status();
    if !status.is_success() {
        tracing::error!(
            status = status.as_u16(),
            "turnstile verify returned an error status"
        );
        return Err(());
    }
    let bytes = response.bytes().await.map_err(|_| {
        tracing::error!("turnstile verify response could not be read");
    })?;
    if bytes.len() > MAX_VERIFY_BODY_LEN {
        tracing::error!("turnstile verify response was too large");
        return Err(());
    }
    serde_json::from_slice(&bytes).map_err(|_| {
        tracing::error!("turnstile verify response was not valid json");
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{Router, body::Bytes, routing::post as post_route};
    use std::sync::Mutex;

    const KEY: &str = "anthropic-key-private";
    const SITE_KEY: &str = "site-key-public";
    const TOKEN: &str = "0.dummy-turnstile-token-ok";

    fn assert_no_key(value: &serde_json::Value) {
        assert!(value.get("key").is_none());
        assert!(!value.to_string().contains(KEY));
    }

    fn sample(verify_url: &str, secret: &str) -> GiveawayConfig {
        GiveawayConfig {
            key: KEY.to_string(),
            site_key: SITE_KEY.to_string(),
            secret_key: secret.to_string(),
            verify_url: verify_url.to_string(),
        }
    }

    fn test_state(
        giveaway: Option<GiveawayConfig>,
        ip_limit: usize,
        global_limit: usize,
    ) -> Arc<super::super::AppState> {
        Arc::new(super::super::AppState {
            api_key: "test".into(),
            api_url: "http://127.0.0.1".into(),
            model: "test".into(),
            http_client: reqwest::Client::builder()
                .connect_timeout(Duration::from_millis(200))
                .timeout(Duration::from_secs(2))
                .build()
                .unwrap(),
            rate_limiter: super::super::RateLimiter::new(20, Duration::from_secs(60)),
            contact_rate_limiter: super::super::RateLimiter::new(5, Duration::from_secs(60)),
            contact_email: None,
            giveaway,
            giveaway_ip_limiter: super::super::RateLimiter::new(
                ip_limit,
                Duration::from_secs(1800),
            ),
            giveaway_global_limiter: super::super::RateLimiter::new(
                global_limit,
                Duration::from_secs(3600),
            ),
        })
    }

    async fn post(
        state: Arc<super::super::AppState>,
        origin: &str,
        ip: &str,
        token: &str,
    ) -> (StatusCode, serde_json::Value) {
        let mut headers = HeaderMap::new();
        if !origin.is_empty() {
            headers.insert(header::ORIGIN, origin.parse().unwrap());
        }
        headers.insert(HeaderName::from_static("x-real-ip"), ip.parse().unwrap());
        reveal(
            SocketAddr::from(([203, 0, 113, 5], 443)),
            state,
            headers,
            GiveawayRequest {
                token: token.to_string(),
            },
        )
        .await
    }

    async fn spawn_verify(status: StatusCode, body: &'static str) -> (String, Arc<Mutex<String>>) {
        let seen = Arc::new(Mutex::new(String::new()));
        let record = Arc::clone(&seen);
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            let app = Router::new().route(
                "/siteverify",
                post_route({
                    let record = Arc::clone(&record);
                    move |payload: Bytes| {
                        let record = Arc::clone(&record);
                        async move {
                            *record.lock().unwrap() =
                                String::from_utf8_lossy(&payload).into_owned();
                            (status, [(header::CONTENT_TYPE, "application/json")], body)
                        }
                    }
                }),
            );
            let _ = axum::serve(listener, app).await;
        });
        (format!("http://{addr}/siteverify"), seen)
    }

    #[test]
    fn giveaway_is_off_until_every_setting_is_usable() {
        assert!(config_from_parts(None, None, None).is_none());
        assert!(config_from_parts(Some("  ".into()), None, None).is_none());
        assert!(config_from_parts(Some(KEY.into()), Some(SITE_KEY.into()), None).is_none());
        assert!(
            config_from_parts(
                Some(format!(" {KEY} ")),
                Some(SITE_KEY.into()),
                Some(" secret-key ".into()),
            )
            .is_some_and(|config| {
                config.key == KEY
                    && config.site_key == SITE_KEY
                    && config.secret_key == "secret-key"
                    && config.verify_url == TURNSTILE_VERIFY_URL
            })
        );
        assert!(
            config_from_parts(
                Some("has a space".into()),
                Some(SITE_KEY.into()),
                Some("secret-key".into()),
            )
            .is_none()
        );
    }

    #[test]
    fn config_response_never_includes_the_spare_key() {
        let hidden = config_value(None);
        assert_eq!(hidden, serde_json::json!({ "available": false }));
        assert_no_key(&hidden);

        let shown = config_value(Some(&sample("http://127.0.0.1/siteverify", "secret-key")));
        assert_eq!(shown["available"], true);
        assert_eq!(shown["siteKey"], SITE_KEY);
        assert_no_key(&shown);
        assert!(!shown.to_string().contains("secret-key"));
    }

    #[test]
    fn response_headers_do_not_carry_the_spare_key() {
        let response = json_response(StatusCode::OK, serde_json::json!({ "key": KEY }));
        assert_eq!(
            response.headers().get(header::CACHE_CONTROL).unwrap(),
            "no-store"
        );
        assert_eq!(
            response.headers().get("x-robots-tag").unwrap(),
            "noindex, nofollow"
        );
        let headers = format!("{:?}", response.headers());
        assert!(!headers.contains(KEY));
    }

    #[test]
    fn challenge_requires_the_site_hostname_unless_it_is_the_published_test_secret() {
        let passed = TurnstileOutcome {
            success: true,
            hostname: Some("semyon.ie".into()),
            error_codes: Vec::new(),
        };
        assert!(challenge_passed(&passed, "real-secret"));
        assert!(challenge_passed(
            &TurnstileOutcome {
                hostname: Some("WWW.SEMYON.IE".into()),
                ..passed_like()
            },
            "real-secret"
        ));
        assert!(!challenge_passed(
            &TurnstileOutcome {
                hostname: Some("localhost".into()),
                ..passed_like()
            },
            "real-secret"
        ));
        assert!(!challenge_passed(
            &TurnstileOutcome {
                hostname: None,
                ..passed_like()
            },
            "real-secret"
        ));
        assert!(!challenge_passed(
            &TurnstileOutcome {
                success: false,
                hostname: Some("semyon.ie".into()),
                error_codes: vec!["invalid-input-response".into()],
            },
            TURNSTILE_TEST_SECRET
        ));
        assert!(challenge_passed(
            &TurnstileOutcome {
                hostname: Some("localhost".into()),
                ..passed_like()
            },
            TURNSTILE_TEST_SECRET
        ));
    }

    fn passed_like() -> TurnstileOutcome {
        TurnstileOutcome {
            success: true,
            hostname: Some("semyon.ie".into()),
            error_codes: Vec::new(),
        }
    }

    #[tokio::test]
    async fn reveal_returns_the_key_only_after_a_passing_check_for_this_site() {
        let (url, seen) =
            spawn_verify(StatusCode::OK, r#"{"success":true,"hostname":"semyon.ie"}"#).await;
        let state = test_state(Some(sample(&url, "real-secret")), 6, 100);
        let (status, value) = post(state, "https://semyon.ie", "203.0.113.8", TOKEN).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(value["key"], KEY);
        let posted = seen.lock().unwrap().clone();
        assert!(posted.contains("secret=real-secret"));
        assert!(posted.contains(&format!("response={TOKEN}")));
        assert!(posted.contains("remoteip=203.0.113.8"));
        assert!(!posted.contains(KEY));
    }

    #[tokio::test]
    async fn localhost_can_reveal_against_the_published_test_secret() {
        let (url, _) =
            spawn_verify(StatusCode::OK, r#"{"success":true,"hostname":"localhost"}"#).await;
        let state = test_state(Some(sample(&url, TURNSTILE_TEST_SECRET)), 6, 100);
        let (status, value) = post(state, "http://localhost:4321", "127.0.0.1", TOKEN).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(value["key"], KEY);
    }

    #[tokio::test]
    async fn wrong_hostname_does_not_return_the_key() {
        let (url, _) = spawn_verify(
            StatusCode::OK,
            r#"{"success":true,"hostname":"evil.example"}"#,
        )
        .await;
        let state = test_state(Some(sample(&url, "real-secret")), 6, 100);
        let (status, value) = post(state, "https://semyon.ie", "203.0.113.9", TOKEN).await;
        assert_eq!(status, StatusCode::FORBIDDEN);
        assert_eq!(
            value["error"],
            "The human check failed. Refresh the page and try again."
        );
        assert_no_key(&value);
    }

    #[tokio::test]
    async fn failed_or_unreachable_checks_do_not_return_the_key() {
        let (url, _) = spawn_verify(
            StatusCode::OK,
            r#"{"success":false,"error-codes":["invalid-input-response"]}"#,
        )
        .await;
        let state = test_state(Some(sample(&url, "real-secret")), 6, 100);
        let (status, value) = post(state, "https://semyon.ie", "203.0.113.10", TOKEN).await;
        assert_eq!(status, StatusCode::FORBIDDEN);
        assert_no_key(&value);

        let down = test_state(Some(sample("http://127.0.0.1:1", "real-secret")), 6, 100);
        let (status, value) = post(down, "https://semyon.ie", "203.0.113.11", TOKEN).await;
        assert_eq!(status, StatusCode::BAD_GATEWAY);
        assert_no_key(&value);
    }

    #[tokio::test]
    async fn missing_config_bad_token_and_other_origins_stop_before_the_key() {
        let closed = "http://127.0.0.1:1";
        let unconfigured = test_state(None, 6, 100);
        let (status, value) = post(unconfigured, "https://semyon.ie", "203.0.113.12", TOKEN).await;
        assert_eq!(status, StatusCode::SERVICE_UNAVAILABLE);
        assert_no_key(&value);

        let state = test_state(Some(sample(closed, "real-secret")), 6, 100);
        let (status, value) = post(
            Arc::clone(&state),
            "https://semyon.ie",
            "203.0.113.13",
            "nope",
        )
        .await;
        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert_no_key(&value);

        let (status, value) = post(state, "https://example.com", "203.0.113.14", TOKEN).await;
        assert_eq!(status, StatusCode::FORBIDDEN);
        assert_eq!(value["error"], "Open this page on semyon.ie and try again.");
        assert_no_key(&value);
    }

    #[tokio::test]
    async fn rate_limit_is_per_ip_and_does_not_return_the_key() {
        let (url, _) =
            spawn_verify(StatusCode::OK, r#"{"success":true,"hostname":"semyon.ie"}"#).await;
        let state = test_state(Some(sample(&url, "real-secret")), 1, 10);
        let (status, value) = post(
            Arc::clone(&state),
            "https://semyon.ie",
            "203.0.113.20",
            TOKEN,
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(value["key"], KEY);

        let (status, value) = post(
            Arc::clone(&state),
            "https://semyon.ie",
            "203.0.113.20",
            TOKEN,
        )
        .await;
        assert_eq!(status, StatusCode::TOO_MANY_REQUESTS);
        assert_no_key(&value);

        let (status, value) = post(state, "https://semyon.ie", "203.0.113.21", TOKEN).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(value["key"], KEY);
    }

    #[tokio::test]
    async fn global_limit_stops_a_later_address() {
        let (url, _) =
            spawn_verify(StatusCode::OK, r#"{"success":true,"hostname":"semyon.ie"}"#).await;
        let state = test_state(Some(sample(&url, "real-secret")), 5, 1);
        let (status, _) = post(
            Arc::clone(&state),
            "https://semyon.ie",
            "203.0.113.30",
            TOKEN,
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        let (status, value) = post(state, "https://semyon.ie", "203.0.113.31", TOKEN).await;
        assert_eq!(status, StatusCode::TOO_MANY_REQUESTS);
        assert_no_key(&value);
    }
}
