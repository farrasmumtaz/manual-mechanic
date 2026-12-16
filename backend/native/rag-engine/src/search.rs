use crate::index::IndexSnapshot;
use crate::tfidf;
use crate::types::{IndexedChunk, QueryVector, SearchHit};
use std::collections::HashMap;

pub const SCORE_THRESHOLD: f64 = 0.01;

/// Computes cosine similarity identically to TypeScript `RagService.search`:
/// iterates `query.weights` in insertion order, computes `dot += q_w * (1 + ln(tf)) * idf`,
/// and divides by `query.norm * chunk.norm`.
pub fn cosine_similarity(
    query: &QueryVector,
    chunk: &IndexedChunk,
    idf: &HashMap<String, f64>,
) -> f64 {
    let mut dot = 0.0_f64;
    for (term, q_weight) in &query.weights {
        if let Some(&freq) = chunk.tf.get(term) {
            let term_idf = idf.get(term).copied().unwrap_or(0.0);
            dot += q_weight * tfidf::tf_idf_weight(freq, term_idf);
        }
    }
    dot / (query.norm * chunk.norm)
}

/// Searches `snapshot` for `query` restricted to validated `eligible_chunk_ids`,
/// preserving full-corpus IDF, threshold `> 0.01`, stable descending score order
/// with original corpus index tie-breaking, and Top-K truncation.
pub fn search_snapshot(
    snapshot: &IndexSnapshot,
    query: &str,
    eligible_chunk_ids: &[String],
    top_k: u32,
) -> Result<Vec<SearchHit>, String> {
    let mut eligible_mask = vec![false; snapshot.chunks.len()];
    for id in eligible_chunk_ids {
        let Some(&pos) = snapshot.chunk_pos_by_id.get(id) else {
            return Err(format!("Invalid eligible chunk ID: {id}"));
        };
        if eligible_mask[pos] {
            return Err(format!("Duplicate eligible chunk ID: {id}"));
        }
        eligible_mask[pos] = true;
    }

    if top_k == 0 || eligible_chunk_ids.is_empty() || snapshot.chunks.is_empty() {
        return Ok(Vec::new());
    }

    let qv = tfidf::build_query_vector(query, &snapshot.idf);
    if qv.weights.is_empty() {
        return Ok(Vec::new());
    }

    let mut scored: Vec<(usize, f64)> = Vec::new();
    for (pos, chunk) in snapshot.chunks.iter().enumerate() {
        if !eligible_mask[pos] {
            continue;
        }
        let s = cosine_similarity(&qv, chunk, &snapshot.idf);
        if s > SCORE_THRESHOLD {
            scored.push((pos, s));
        }
    }

    // Descending by raw score; original corpus index breaks ties deterministically (matches V8 stable sort).
    scored.sort_by(|a, b| b.1.total_cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
    scored.truncate(top_k as usize);

    Ok(scored
        .into_iter()
        .map(|(pos, score)| SearchHit {
            id: snapshot.chunks[pos].id.clone(),
            score,
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use crate::index::RagIndexCore;
    use crate::types::ChunkInput;

    #[test]
    fn test_cosine_tie_breaking_and_eligibility_order() {
        let mut core = RagIndexCore::new();
        core.rebuild(&[
            ChunkInput {
                id: "first".to_string(),
                text: "pompa tekanan oli".to_string(),
            },
            ChunkInput {
                id: "second".to_string(),
                text: "pompa tekanan oli".to_string(),
            },
            ChunkInput {
                id: "ineligible_exact".to_string(),
                text: "pompa".to_string(),
            },
        ])
        .unwrap();

        // Pass eligible IDs in reverse order; original corpus order ("first" before "second") must win ties.
        let hits = core
            .search("pompa", &["second".to_string(), "first".to_string()], 2)
            .unwrap();
        assert_eq!(hits.len(), 2);
        assert_eq!(hits[0].id, "first");
        assert_eq!(hits[1].id, "second");
        assert!((hits[0].score - hits[1].score).abs() < 1e-15);
    }

    #[test]
    fn test_threshold_boundary_and_nearly_identical_scores() {
        let mut core = RagIndexCore::new();
        // Construct a document with many distinct filler tokens so cosine with "pompa" is near 0.01.
        let mut filler = Vec::new();
        for i in 0..10000 {
            filler.push(format!("tok{i}"));
        }
        let very_diluted = format!("pompa {}", filler.join(" "));
        core.rebuild(&[
            ChunkInput {
                id: "strong".to_string(),
                text: "pompa hidrolik tekanan".to_string(),
            },
            ChunkInput {
                id: "slightly_weaker".to_string(),
                text: "pompa hidrolik tekanan ekstra".to_string(),
            },
            ChunkInput {
                id: "below_thresh".to_string(),
                text: very_diluted,
            },
        ])
        .unwrap();

        let all_ids = vec![
            "strong".to_string(),
            "slightly_weaker".to_string(),
            "below_thresh".to_string(),
        ];
        let hits = core.search("pompa hidrolik tekanan", &all_ids, 5).unwrap();
        assert_eq!(hits.len(), 2);
        assert_eq!(hits[0].id, "strong");
        assert_eq!(hits[1].id, "slightly_weaker");
        assert!(hits[0].score > hits[1].score);
    }

    #[test]
    fn test_validation_and_empty_cases() {
        let mut core = RagIndexCore::new();
        core.rebuild(&[ChunkInput {
            id: "c1".to_string(),
            text: "pompa hidrolik".to_string(),
        }])
        .unwrap();

        assert!(core.search("", &["c1".to_string()], 3).unwrap().is_empty());
        assert!(core
            .search("unknowntermxyz", &["c1".to_string()], 3)
            .unwrap()
            .is_empty());
        assert!(core.search("pompa", &[], 3).unwrap().is_empty());
        assert!(core
            .search("pompa", &["c1".to_string()], 0)
            .unwrap()
            .is_empty());

        let err_invalid = core
            .search("pompa", &["missing".to_string()], 3)
            .unwrap_err();
        assert!(err_invalid.contains("Invalid eligible chunk ID"));

        let err_dup = core
            .search("pompa", &["c1".to_string(), "c1".to_string()], 3)
            .unwrap_err();
        assert!(err_dup.contains("Duplicate eligible chunk ID"));
    }
}
