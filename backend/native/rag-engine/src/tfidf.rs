use crate::tokenizer;
use crate::types::QueryVector;
use std::collections::HashMap;

/// Counts raw term frequencies while preserving first-seen insertion order
/// so floating-point norm accumulation matches JavaScript `Map` iteration order.
pub fn compute_term_frequencies(tokens: &[String]) -> (HashMap<String, u32>, Vec<String>) {
    let mut tf = HashMap::new();
    let mut order = Vec::new();
    for token in tokens {
        let entry = tf.entry(token.clone()).or_insert_with(|| {
            order.push(token.clone());
            0
        });
        *entry += 1;
    }
    (tf, order)
}

/// Computes `Math.log((1 + N) / (1 + df)) + 1` across the full corpus `N`.
pub fn compute_idf(doc_count: usize, df: &HashMap<String, u32>) -> HashMap<String, f64> {
    let mut idf = HashMap::with_capacity(df.len());
    let n = doc_count as f64;
    for (term, &d) in df {
        let value = ((1.0 + n) / (1.0 + f64::from(d))).ln() + 1.0;
        idf.insert(term.clone(), value);
    }
    idf
}

/// Sublinear TF-IDF weight: `(1 + Math.log(f)) * idf`.
#[inline]
pub fn tf_idf_weight(freq: u32, idf: f64) -> f64 {
    (1.0 + f64::from(freq).ln()) * idf
}

/// Computes L2 norm `Math.sqrt(sum(w^2)) || 1` in deterministic insertion order.
pub fn compute_doc_norm(
    tf: &HashMap<String, u32>,
    term_order: &[String],
    idf: &HashMap<String, f64>,
) -> f64 {
    let mut sum_sq = 0.0_f64;
    for term in term_order {
        if let Some(&freq) = tf.get(term) {
            let term_idf = idf.get(term).copied().unwrap_or(0.0);
            let w = tf_idf_weight(freq, term_idf);
            sum_sq += w * w;
        }
    }
    let root = sum_sq.sqrt();
    if root == 0.0 {
        1.0
    } else {
        root
    }
}

/// Tokenizes `query` directly in Rust and builds the query TF-IDF vector and L2 norm.
pub fn build_query_vector(query: &str, idf: &HashMap<String, f64>) -> QueryVector {
    let toks = tokenizer::tokenize(query);
    let (qt, order) = compute_term_frequencies(&toks);
    let mut qn_sq = 0.0_f64;
    let mut weights = Vec::new();

    for term in order {
        if let Some(&freq) = qt.get(&term) {
            let term_idf = idf.get(&term).copied().unwrap_or(0.0);
            let w = tf_idf_weight(freq, term_idf);
            if w != 0.0 {
                qn_sq += w * w;
                weights.push((term, w));
            }
        }
    }

    let root = qn_sq.sqrt();
    let norm = if root == 0.0 { 1.0 } else { root };
    QueryVector { weights, norm }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_tf_idf_and_norms_with_duplicates() {
        let toks = tokenizer::tokenize("pompa pompa tekanan");
        let (tf, order) = compute_term_frequencies(&toks);
        assert_eq!(tf.get("pompa"), Some(&2));
        assert_eq!(tf.get("tekanan"), Some(&1));
        assert_eq!(tf.get("pompa_pompa"), Some(&1));
        assert_eq!(
            order,
            vec!["pompa", "tekanan", "pompa_pompa", "pompa_tekanan"]
        );

        let mut df = HashMap::new();
        for t in &order {
            df.insert(t.clone(), 1);
        }
        let idf = compute_idf(2, &df);
        let expected_idf = (3.0_f64 / 2.0_f64).ln() + 1.0;
        assert!((idf["pompa"] - expected_idf).abs() < 1e-15);

        let norm = compute_doc_norm(&tf, &order, &idf);
        assert!(norm > 1.0);
    }

    #[test]
    fn test_zero_vector_normalization_for_empty_and_unknown_query() {
        let mut df = HashMap::new();
        df.insert("pompa".to_string(), 1);
        let idf = compute_idf(1, &df);

        let empty_q = build_query_vector("", &idf);
        assert!(empty_q.weights.is_empty());
        assert_eq!(empty_q.norm, 1.0);

        let unknown_q = build_query_vector("xyznonexistent", &idf);
        assert!(unknown_q.weights.is_empty());
        assert_eq!(unknown_q.norm, 1.0);

        let empty_doc_tf = HashMap::new();
        assert_eq!(compute_doc_norm(&empty_doc_tf, &[], &idf), 1.0);
    }
}
