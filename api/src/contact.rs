use axum::{
    Form,
    extract::{ConnectInfo, State},
    http::{HeaderMap, StatusCode, header},
    response::{IntoResponse, Redirect, Response},
};
use serde::{Deserialize, Serialize};
use std::{net::SocketAddr, sync::Arc};

use crate::{AppState, client_ip};

const MAX_CONTACT_NAME_LEN: usize = 100;
const MAX_CONTACT_EMAIL_LEN: usize = 254;
const MAX_CONTACT_MESSAGE_LEN: usize = 5000;
// a full length message of emoji is about 60 KB once form encoded
pub const MAX_CONTACT_BODY_BYTES: usize = 64 * 1024;
const CLOUDFLARE_EMAIL_API_URL: &str = "https://api.cloudflare.com/client/v4/accounts";

pub struct ContactEmailConfig {
    pub account_id: String,
    pub api_token: String,
    pub to: String,
    pub from: String,
}

#[derive(Deserialize)]
pub struct ContactRequest {
    name: String,
    email: String,
    message: String,
    #[serde(default)]
    website: String,
}

struct ValidContact {
    name: String,
    email: String,
    message: String,
}

#[derive(Serialize)]
struct EmailAddress {
    address: String,
    name: String,
}

#[derive(Serialize)]
struct ContactEmailPayload {
    to: String,
    from: EmailAddress,
    reply_to: EmailAddress,
    subject: String,
    text: String,
    html: String,
}

#[derive(Deserialize)]
struct CloudflareEmailResponse {
    success: bool,
}

fn valid_contact_email(email: &str) -> bool {
    if email.is_empty()
        || email.len() > MAX_CONTACT_EMAIL_LEN
        || email.chars().any(char::is_whitespace)
    {
        return false;
    }
    let mut parts = email.split('@');
    let (Some(local), Some(domain), None) = (parts.next(), parts.next(), parts.next()) else {
        return false;
    };
    !local.is_empty()
        && !domain.is_empty()
        && !local.starts_with('.')
        && !local.ends_with('.')
        && domain.contains('.')
        && !domain.starts_with(['.', '-'])
        && !domain.ends_with(['.', '-'])
}

fn validate_contact(payload: ContactRequest) -> Result<ValidContact, &'static str> {
    let name = payload.name.trim();
    let email = payload.email.trim();
    let message = payload.message.trim();

    if name.is_empty()
        || name.chars().count() > MAX_CONTACT_NAME_LEN
        || name.chars().any(char::is_control)
    {
        return Err("invalid name");
    }
    if !valid_contact_email(email) {
        return Err("invalid email");
    }
    if message.is_empty()
        || message.chars().count() > MAX_CONTACT_MESSAGE_LEN
        || message
            .chars()
            .any(|c| c.is_control() && c != '\n' && c != '\r' && c != '\t')
    {
        return Err("invalid message");
    }

    Ok(ValidContact {
        name: name.to_string(),
        email: email.to_string(),
        message: message.to_string(),
    })
}

fn escape_html(value: &str) -> String {
    value
        .chars()
        .map(|c| match c {
            '&' => "&amp;".to_string(),
            '<' => "&lt;".to_string(),
            '>' => "&gt;".to_string(),
            '"' => "&quot;".to_string(),
            '\'' => "&#39;".to_string(),
            _ => c.to_string(),
        })
        .collect()
}

fn contact_email_payload(
    contact: &ValidContact,
    config: &ContactEmailConfig,
) -> ContactEmailPayload {
    let name = escape_html(&contact.name);
    let email = escape_html(&contact.email);
    let message = escape_html(&contact.message).replace('\n', "<br>\n");
    ContactEmailPayload {
        to: config.to.clone(),
        from: EmailAddress {
            address: config.from.clone(),
            name: "semyon.ie contact form".to_string(),
        },
        reply_to: EmailAddress {
            address: contact.email.clone(),
            name: contact.name.clone(),
        },
        subject: "New message from semyon.ie".to_string(),
        text: format!(
            "New portfolio contact\n\nName: {}\nEmail: {}\n\n{}",
            contact.name, contact.email, contact.message
        ),
        html: format!(
            "<h1>New portfolio contact</h1><p><strong>Name:</strong> {name}<br><strong>Email:</strong> {email}</p><p>{message}</p>"
        ),
    }
}

fn contact_origin_allowed(headers: &HeaderMap) -> bool {
    let Some(origin) = headers.get(header::ORIGIN).and_then(|v| v.to_str().ok()) else {
        return true;
    };
    let Ok(origin) = url::Url::parse(origin) else {
        return false;
    };
    match origin.host_str() {
        Some("semyon.ie" | "www.semyon.ie") => origin.scheme() == "https",
        Some("localhost" | "127.0.0.1" | "::1") => origin.scheme() == "http",
        _ => false,
    }
}

fn contact_success() -> Response {
    Redirect::to("/?contact=sent#contact").into_response()
}

pub async fn contact_handler(
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Form(payload): Form<ContactRequest>,
) -> Response {
    if !contact_origin_allowed(&headers) {
        return (StatusCode::FORBIDDEN, "request origin is not allowed").into_response();
    }

    // report success when the hidden field is filled, so bots don't learn to skip it
    if !payload.website.trim().is_empty() {
        return contact_success();
    }

    let contact = match validate_contact(payload) {
        Ok(contact) => contact,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                "please check your name, email, and message. messages can be up to 5000 characters",
            )
                .into_response();
        }
    };

    // after validation, so fixing a rejected message doesn't use up the hourly limit
    let ip = client_ip(&headers, &addr);
    if !state.contact_rate_limiter.check(&ip) {
        return (
            StatusCode::TOO_MANY_REQUESTS,
            "too many messages, please try again later",
        )
            .into_response();
    }

    let Some(config) = &state.contact_email else {
        tracing::error!("contact email delivery is not configured");
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            "contact delivery is temporarily unavailable",
        )
            .into_response();
    };

    let endpoint = format!(
        "{CLOUDFLARE_EMAIL_API_URL}/{}/email/sending/send",
        config.account_id
    );
    let result = state
        .http_client
        .post(endpoint)
        .bearer_auth(&config.api_token)
        .json(&contact_email_payload(&contact, config))
        .send()
        .await;

    match result {
        Ok(response) if response.status().is_success() => {
            match response.json::<CloudflareEmailResponse>().await {
                Ok(body) if body.success => return contact_success(),
                Ok(_) => tracing::error!("Cloudflare rejected contact email delivery"),
                Err(_) => tracing::error!("invalid Cloudflare email response"),
            }
        }
        Ok(response) => {
            tracing::error!("Cloudflare email delivery returned {}", response.status());
        }
        Err(_) => tracing::error!("Cloudflare email request failed"),
    }
    (
        StatusCode::BAD_GATEWAY,
        "message delivery failed, please try again",
    )
        .into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn contact(name: &str, email: &str, message: &str) -> ContactRequest {
        ContactRequest {
            name: name.to_string(),
            email: email.to_string(),
            message: message.to_string(),
            website: String::new(),
        }
    }

    #[test]
    fn contact_validation_accepts_normal_message() {
        let valid = validate_contact(contact(
            "Saoirse O'Neill",
            "saoirse@example.ie",
            "Would you be interested in collaborating?",
        ))
        .unwrap();

        assert_eq!(valid.name, "Saoirse O'Neill");
        assert_eq!(valid.email, "saoirse@example.ie");
    }

    #[test]
    fn contact_validation_rejects_bad_or_oversized_fields() {
        assert!(validate_contact(contact("", "person@example.ie", "hello")).is_err());
        assert!(validate_contact(contact("Person", "not-an-email", "hello")).is_err());
        assert!(
            validate_contact(contact(
                "Person",
                "person@example.ie",
                &"x".repeat(MAX_CONTACT_MESSAGE_LEN + 1),
            ))
            .is_err()
        );
    }

    #[test]
    fn contact_email_html_escapes_visitor_input() {
        let config = ContactEmailConfig {
            account_id: "account".into(),
            api_token: "token".into(),
            to: "owner@example.ie".into(),
            from: "contact@semyon.ie".into(),
        };
        let valid = validate_contact(contact(
            "<Semyon>",
            "person@example.ie",
            "Hello <script>alert('x')</script>",
        ))
        .unwrap();
        let email = contact_email_payload(&valid, &config);

        assert!(!email.html.contains("<script>"));
        assert!(email.html.contains("&lt;script&gt;"));
        assert_eq!(email.reply_to.address, "person@example.ie");
    }

    #[test]
    fn contact_origin_rejects_other_websites() {
        let headers = |origin: &str| {
            let mut headers = HeaderMap::new();
            headers.insert(header::ORIGIN, origin.parse().unwrap());
            headers
        };

        assert!(contact_origin_allowed(&headers("https://semyon.ie")));
        assert!(contact_origin_allowed(&headers("http://localhost:4321")));
        assert!(!contact_origin_allowed(&headers("https://example.com")));
        assert!(!contact_origin_allowed(&headers("http://semyon.ie")));
    }
}
