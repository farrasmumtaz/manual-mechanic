#![deny(clippy::all)]

pub mod tokenizer;

use napi_derive::napi;

#[napi]
pub fn add(a: i32, b: i32) -> i32 {
    a + b
}

#[napi]
pub fn engine_version() -> String {
    format!(
        "manualmechanic-rag-engine-poc/{}",
        env!("CARGO_PKG_VERSION")
    )
}

#[napi]
pub fn normalize_label(input: String) -> String {
    input.trim().to_lowercase()
}

#[napi]
pub fn split_keywords(input: String) -> Vec<String> {
    input
        .split_whitespace()
        .map(|token| token.to_string())
        .collect()
}

#[napi]
pub fn validate_non_empty(input: String) -> napi::Result<String> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return Err(napi::Error::from_reason("Input cannot be empty"));
    }
    Ok(trimmed.to_string())
}

#[napi]
pub fn tokenize(input: String) -> Vec<String> {
    tokenizer::tokenize(&input)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_add() {
        assert_eq!(add(2, 3), 5);
        assert_eq!(add(-4, 10), 6);
    }

    #[test]
    fn test_engine_version() {
        assert_eq!(engine_version(), "manualmechanic-rag-engine-poc/0.1.0");
    }

    #[test]
    fn test_normalize_label() {
        assert_eq!(normalize_label("  Pump-01  ".to_string()), "pump-01");
    }

    #[test]
    fn test_split_keywords() {
        assert_eq!(
            split_keywords("pump  cooler\nvalve".to_string()),
            vec!["pump", "cooler", "valve"]
        );
    }

    #[test]
    fn test_validate_non_empty() {
        assert_eq!(validate_non_empty("  ok  ".to_string()).unwrap(), "ok");
        let err = validate_non_empty("   ".to_string()).unwrap_err();
        assert!(err.reason.contains("Input cannot be empty"));
    }

    #[test]
    fn test_tokenize_export() {
        assert_eq!(
            tokenize("Tekanan dan suhu pada pompa".to_string()),
            vec!["tekanan", "suhu", "pompa", "tekanan_suhu", "suhu_pompa"]
        );
    }
}
