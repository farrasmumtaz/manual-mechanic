use std::collections::HashSet;
use std::sync::OnceLock;

static STOPWORDS: OnceLock<HashSet<&'static str>> = OnceLock::new();

fn stopwords() -> &'static HashSet<&'static str> {
    STOPWORDS.get_or_init(|| {
        [
            "yang", "dan", "di", "ke", "dari", "untuk", "pada", "atau", "dengan", "itu", "ini",
            "the", "of", "a",
        ]
        .into_iter()
        .collect()
    })
}

/// Tokenizes text identically to TypeScript `tokens()` in `backend/src/rag/rag.service.ts`:
/// 1. Full Unicode lowercase (`to_lowercase()`).
/// 2. Split on non-ASCII-alphanumeric chars (matching `/[a-z0-9]+/g`).
/// 3. Filter out the 14 Indonesian/English stopwords (preserving single chars not in `STOP` and duplicates).
/// 4. Emit all unigrams first, followed by adjacent bigrams joined with `_`.
pub fn tokenize(input: &str) -> Vec<String> {
    let lowered = input.to_lowercase();
    let stop = stopwords();

    let words: Vec<&str> = lowered
        .split(|c: char| !c.is_ascii_alphanumeric())
        .filter(|w| !w.is_empty() && !stop.contains(*w))
        .collect();

    let capacity = if words.len() > 1 {
        words.len() * 2 - 1
    } else {
        words.len()
    };
    let mut out = Vec::with_capacity(capacity);

    for &w in &words {
        out.push(w.to_string());
    }
    for pair in words.windows(2) {
        let mut bigram = String::with_capacity(pair[0].len() + 1 + pair[1].len());
        bigram.push_str(pair[0]);
        bigram.push('_');
        bigram.push_str(pair[1]);
        out.push(bigram);
    }

    out
}

#[cfg(test)]
mod tests {
    use super::tokenize;

    #[test]
    fn test_indonesian_and_stopwords_with_bigrams() {
        assert_eq!(
            tokenize("Tekanan dan suhu pada pompa"),
            vec!["tekanan", "suhu", "pompa", "tekanan_suhu", "suhu_pompa"]
        );
    }

    #[test]
    fn test_english_and_mixed_case() {
        assert_eq!(
            tokenize("The Hydraulic Pump of A System"),
            vec![
                "hydraulic",
                "pump",
                "system",
                "hydraulic_pump",
                "pump_system"
            ]
        );
    }

    #[test]
    fn test_empty_and_punctuation_only() {
        assert!(tokenize("").is_empty());
        assert!(tokenize("   \t\n  ").is_empty());
        assert!(tokenize("--- /// !!! @@@").is_empty());
    }

    #[test]
    fn test_stopword_only() {
        assert!(tokenize("yang dan di ke dari untuk pada atau dengan itu ini the of a").is_empty());
        assert_eq!(tokenize("the of and"), vec!["and"]);
    }

    #[test]
    fn test_numbers_and_single_chars() {
        assert_eq!(tokenize("a b 1 2"), vec!["b", "1", "2", "b_1", "1_2"]);
        assert_eq!(
            tokenize("PS1 > 145 bar"),
            vec!["ps1", "145", "bar", "ps1_145", "145_bar"]
        );
    }

    #[test]
    fn test_unicode_symbols_and_accents() {
        assert_eq!(
            tokenize("suhu oli ≥ 65°C ± 2°C 10µm"),
            vec![
                "suhu", "oli", "65", "c", "2", "c", "10", "m", "suhu_oli", "oli_65", "65_c", "c_2",
                "2_c", "c_10", "10_m"
            ]
        );
        assert_eq!(
            tokenize("précision contrôle K"),
            vec![
                "pr",
                "cision",
                "contr",
                "le",
                "k",
                "pr_cision",
                "cision_contr",
                "contr_le",
                "le_k"
            ]
        );
    }

    #[test]
    fn test_duplicate_terms_preserved() {
        assert_eq!(
            tokenize("pompa pompa"),
            vec!["pompa", "pompa", "pompa_pompa"]
        );
    }

    #[test]
    fn test_single_token_no_bigram() {
        assert_eq!(tokenize("LOTO"), vec!["loto"]);
    }
}
