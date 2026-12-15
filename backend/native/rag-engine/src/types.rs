use napi_derive::napi;
use std::collections::HashMap;

#[napi(object)]
#[derive(Debug, Clone)]
pub struct ChunkInput {
    pub id: String,
    pub text: String,
}

#[napi(object)]
#[derive(Debug, Clone)]
pub struct TermCountEntry {
    pub term: String,
    pub count: u32,
}

#[napi(object)]
#[derive(Debug, Clone)]
pub struct TermWeightEntry {
    pub term: String,
    pub weight: f64,
}

#[napi(object)]
#[derive(Debug, Clone)]
pub struct QueryVectorInfo {
    pub weights: Vec<TermWeightEntry>,
    pub norm: f64,
}

#[napi(object)]
#[derive(Debug, Clone, Copy)]
pub struct IndexStats {
    pub chunk_count: u32,
    pub vocabulary_size: u32,
    pub total_tokens: u32,
}

#[napi(object)]
#[derive(Debug, Clone)]
pub struct SearchHit {
    pub id: String,
    pub score: f64,
}

#[napi(object)]
#[derive(Debug, Clone)]
pub struct TimedSearchResult {
    pub hits: Vec<SearchHit>,
    pub internal_us: f64,
}

#[derive(Debug, Clone)]
pub struct IndexedChunk {
    pub id: String,
    pub tf: HashMap<String, u32>,
    pub term_order: Vec<String>,
    pub norm: f64,
}

#[derive(Debug, Clone)]
pub struct QueryVector {
    pub weights: Vec<(String, f64)>,
    pub norm: f64,
}
