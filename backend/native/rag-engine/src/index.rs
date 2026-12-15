use crate::tfidf;
use crate::tokenizer;
use crate::types::{
    ChunkInput, IndexStats, IndexedChunk, QueryVector, TermCountEntry, TermWeightEntry,
};
use std::collections::HashMap;

#[derive(Debug, Default, Clone)]
pub struct IndexSnapshot {
    pub chunks: Vec<IndexedChunk>,
    pub chunk_pos_by_id: HashMap<String, usize>,
    pub df: HashMap<String, u32>,
    pub idf: HashMap<String, f64>,
    pub total_tokens: u32,
}

#[derive(Debug, Default)]
pub struct RagIndexCore {
    snapshot: IndexSnapshot,
}

impl RagIndexCore {
    pub fn new() -> Self {
        Self::default()
    }

    /// Rebuilds the entire index from `chunks` using a fresh snapshot,
    /// computing DF and IDF across the full corpus `N = chunks.len()`.
    pub fn rebuild(&mut self, chunks: &[ChunkInput]) -> IndexStats {
        let mut df: HashMap<String, u32> = HashMap::new();
        let mut staged = Vec::with_capacity(chunks.len());
        let mut chunk_pos_by_id = HashMap::with_capacity(chunks.len());
        let mut total_tokens: u32 = 0;

        for (idx, input) in chunks.iter().enumerate() {
            let toks = tokenizer::tokenize(&input.text);
            total_tokens = total_tokens.saturating_add(toks.len() as u32);
            let (tf, term_order) = tfidf::compute_term_frequencies(&toks);
            for term in &term_order {
                *df.entry(term.clone()).or_insert(0) += 1;
            }
            chunk_pos_by_id.insert(input.id.clone(), idx);
            staged.push((input.id.clone(), tf, term_order));
        }

        let idf = tfidf::compute_idf(chunks.len(), &df);
        let mut indexed_chunks = Vec::with_capacity(staged.len());
        for (id, tf, term_order) in staged {
            let norm = tfidf::compute_doc_norm(&tf, &term_order, &idf);
            indexed_chunks.push(IndexedChunk {
                id,
                tf,
                term_order,
                norm,
            });
        }

        self.snapshot = IndexSnapshot {
            chunks: indexed_chunks,
            chunk_pos_by_id,
            df,
            idf,
            total_tokens,
        };

        self.stats()
    }

    pub fn stats(&self) -> IndexStats {
        IndexStats {
            chunk_count: self.snapshot.chunks.len() as u32,
            vocabulary_size: self.snapshot.idf.len() as u32,
            total_tokens: self.snapshot.total_tokens,
        }
    }

    pub fn doc_frequency(&self, term: &str) -> u32 {
        self.snapshot.df.get(term).copied().unwrap_or(0)
    }

    pub fn idf_value(&self, term: &str) -> Option<f64> {
        self.snapshot.idf.get(term).copied()
    }

    pub fn doc_norm(&self, chunk_id: &str) -> Option<f64> {
        let &pos = self.snapshot.chunk_pos_by_id.get(chunk_id)?;
        Some(self.snapshot.chunks[pos].norm)
    }

    pub fn doc_tf(&self, chunk_id: &str) -> Option<Vec<TermCountEntry>> {
        let &pos = self.snapshot.chunk_pos_by_id.get(chunk_id)?;
        let chunk = &self.snapshot.chunks[pos];
        Some(
            chunk
                .term_order
                .iter()
                .filter_map(|term| {
                    chunk.tf.get(term).map(|&count| TermCountEntry {
                        term: term.clone(),
                        count,
                    })
                })
                .collect(),
        )
    }

    pub fn doc_tfidf_weights(&self, chunk_id: &str) -> Option<Vec<TermWeightEntry>> {
        let &pos = self.snapshot.chunk_pos_by_id.get(chunk_id)?;
        let chunk = &self.snapshot.chunks[pos];
        Some(
            chunk
                .term_order
                .iter()
                .filter_map(|term| {
                    chunk.tf.get(term).map(|&freq| {
                        let idf = self.snapshot.idf.get(term).copied().unwrap_or(0.0);
                        TermWeightEntry {
                            term: term.clone(),
                            weight: tfidf::tf_idf_weight(freq, idf),
                        }
                    })
                })
                .collect(),
        )
    }

    pub fn query_vector(&self, query: &str) -> QueryVector {
        tfidf::build_query_vector(query, &self.snapshot.idf)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_chunks() -> Vec<ChunkInput> {
        vec![
            ChunkInput {
                id: "c1".to_string(),
                text: "Tekanan pompa PS1 turun drastis".to_string(),
            },
            ChunkInput {
                id: "c2".to_string(),
                text: "Pendingin oli kotor suhu tinggi".to_string(),
            },
        ]
    }

    #[test]
    fn test_empty_corpus_and_empty_document() {
        let mut idx = RagIndexCore::new();
        let stats = idx.rebuild(&[]);
        assert_eq!(stats.chunk_count, 0);
        assert_eq!(stats.vocabulary_size, 0);
        assert_eq!(stats.total_tokens, 0);
        assert_eq!(idx.query_vector("pompa").norm, 1.0);

        let stats_empty_doc = idx.rebuild(&[ChunkInput {
            id: "empty".to_string(),
            text: "   ".to_string(),
        }]);
        assert_eq!(stats_empty_doc.chunk_count, 1);
        assert_eq!(stats_empty_doc.vocabulary_size, 0);
        assert_eq!(idx.doc_norm("empty"), Some(1.0));
    }

    #[test]
    fn test_rebuild_replaces_snapshot_and_isolates_instances() {
        let mut idx_a = RagIndexCore::new();
        let idx_b = RagIndexCore::new();

        idx_a.rebuild(&sample_chunks());
        assert_eq!(idx_a.stats().chunk_count, 2);
        assert_eq!(idx_a.doc_frequency("pompa"), 1);
        assert_eq!(idx_b.stats().chunk_count, 0);

        idx_a.rebuild(&[ChunkInput {
            id: "c3".to_string(),
            text: "Akumulator nitrogen".to_string(),
        }]);
        assert_eq!(idx_a.stats().chunk_count, 1);
        assert_eq!(idx_a.doc_frequency("pompa"), 0);
        assert_eq!(idx_a.doc_norm("c1"), None);
        assert_eq!(idx_a.doc_frequency("akumulator"), 1);
    }
}
