#![deny(clippy::all)]

pub mod index;
pub mod search;
pub mod tfidf;
pub mod tokenizer;
pub mod types;

use crate::index::RagIndexCore;
use crate::types::{
    ChunkInput, IndexStats, QueryVectorInfo, SearchHit, TermCountEntry, TermWeightEntry,
    TimedSearchResult,
};
use napi_derive::napi;
use std::time::Instant;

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

#[napi]
pub struct NativeRagIndex {
    inner: RagIndexCore,
}

impl Default for NativeRagIndex {
    fn default() -> Self {
        Self::new()
    }
}

#[napi]
impl NativeRagIndex {
    #[napi(constructor)]
    pub fn new() -> Self {
        Self {
            inner: RagIndexCore::new(),
        }
    }

    #[napi]
    pub fn build_index(&mut self, chunks: Vec<ChunkInput>) -> napi::Result<IndexStats> {
        self.inner
            .rebuild(&chunks)
            .map_err(napi::Error::from_reason)
    }

    #[napi]
    pub fn search(
        &self,
        query: String,
        eligible_chunk_ids: Vec<String>,
        top_k: u32,
    ) -> napi::Result<Vec<SearchHit>> {
        self.inner
            .search(&query, &eligible_chunk_ids, top_k)
            .map_err(napi::Error::from_reason)
    }

    #[napi]
    pub fn search_timed(
        &self,
        query: String,
        eligible_chunk_ids: Vec<String>,
        top_k: u32,
    ) -> napi::Result<TimedSearchResult> {
        let start = Instant::now();
        let hits = self
            .inner
            .search(&query, &eligible_chunk_ids, top_k)
            .map_err(napi::Error::from_reason)?;
        let internal_us = start.elapsed().as_secs_f64() * 1_000_000.0;
        Ok(TimedSearchResult { hits, internal_us })
    }

    #[napi]
    pub fn stats(&self) -> IndexStats {
        self.inner.stats()
    }

    #[napi]
    pub fn doc_frequency(&self, term: String) -> u32 {
        self.inner.doc_frequency(&term)
    }

    #[napi]
    pub fn idf_value(&self, term: String) -> Option<f64> {
        self.inner.idf_value(&term)
    }

    #[napi]
    pub fn doc_norm(&self, chunk_id: String) -> Option<f64> {
        self.inner.doc_norm(&chunk_id)
    }

    #[napi]
    pub fn doc_tf(&self, chunk_id: String) -> Option<Vec<TermCountEntry>> {
        self.inner.doc_tf(&chunk_id)
    }

    #[napi]
    pub fn doc_tfidf_weights(&self, chunk_id: String) -> Option<Vec<TermWeightEntry>> {
        self.inner.doc_tfidf_weights(&chunk_id)
    }

    #[napi]
    pub fn query_vector(&self, query: String) -> QueryVectorInfo {
        let qv = self.inner.query_vector(&query);
        QueryVectorInfo {
            weights: qv
                .weights
                .into_iter()
                .map(|(term, weight)| TermWeightEntry { term, weight })
                .collect(),
            norm: qv.norm,
        }
    }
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
