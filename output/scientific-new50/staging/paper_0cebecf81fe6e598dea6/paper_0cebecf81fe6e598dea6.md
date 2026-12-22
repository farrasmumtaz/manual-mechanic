# Training-Free Speedup for Retrieval-Augmented Generation with Staged Parallel Speculation

Authors: Songwei Dong; Zihan Chen; Peng Wang; Cong Shen
Source: https://manualmechanic.invalid/local-source/ac4474bada53fe97098d05a99b7ca267898190c0e5ccf0e73295e0fbe1990494
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (ac4474bada53fe97:p1:1:984c3efe1e09)
Abstract Retrieval-augmented generation (RAG) leverages external knowledge bases to enhance the quality of answers produced by large language models (LLMs). However, retrieving relevant documents from large-scale databases can be time-consuming, and existing RAG methods primarily focus on improving accuracy while often overlooking latency. In this paper, we introduceStaged Parallel Speculation (SPS), a training-free RAG framework that achieves substantiallatencyreductionwithoutsacrificinganswerquality. Unlikemanypriorapproaches that rely on task-specific training or model modifications, SPS is a plug-and-play method that requires no changes to the underlying models. Our framework enables the inference and retrieval systems to run in parallel during staged retrieval, thereby eliminating frequent pauses in the inference process and significantly accelerating generation. Furthermore, at each retrieval-generation stage, SPS first uses a model to generate multiple candidate answer chunks in parallel and then selects the most reliable output based on self-consistency among the candidates, thereby further improving answer quality. Extensive experiments across multiple benchmark datasets show that SPS improves performance by 54% over Standard RAG while maintaining comparable latency and consistently surpasses training-free RAG baselines by achieving higher accuracy with at most 57% lower mean latency, while still

## 2 PDF p. 1: Abstract (ac4474bada53fe97:p1:2:e1ccf4071f3a)
reaching 96% of the performance of finetuning-based methods, making it a practical choice for deployment in latency-sensitive applications such as agentic systems, enterprise knowledge management, or healthcare support. 1 Introduction Large language models (LLMs) have achieved remarkable success in natural language processing, excelling in tasks like text generation, translation, and question answering (Brown et al., 2020; Izacard & Grave, 2021). However, they face key challenges in knowledge-intensive problems. They are prone to factual errors or hallucinations, in which generated information appears plausible but is incorrect (Karpukhin et al., 2020). Furthermore, their reliance on static training data leads to knowledge obsolescence, especially in rapidly evolving domains (Gao et al., 2024). arXiv:2612.30830v1 [cs.AI] 18 Dec 2026

## 3 PDF p. 2: Abstract (ac4474bada53fe97:p2:3:18001ace268e)
Retrieval-Augmented Generation (RAG) has emerged as an effective paradigm to mitigate the limitations of traditional large language models in knowledge-intensive tasks by integrating external knowledge retrieval with language generation (Lewis et al., 2020). By retrieving relevant documents and incorporating them with the question as input, RAG significantly reduces factual inaccuracies and helps address knowledge obsolescence (Cheng et al., 2025). Most existing RAG research has primarily focused on improving answer accuracy (Xie et al., 2024; Feng et al., 2024; Su et al., 2024). These approaches often rely heavily on additional fine-tuning—either to enhance retrieval quality or to strengthen how LLMs leverage retrieved information. However, such tuning-based methods are costly, time-intensive, and risk reinforcing biases inherent in training data (Bommasani et al., 2022; Ravaut et al., 2025). Beyond accuracy, RAG adds latency at several distinct points.Retrievalencodes the query, searches the corpus by embedding similarity, and fetches the top-ranked documents. Generation then comprisesprefill, which processes the question, the retrieved documents, and any answer generated so far in parallel across input tokens, and autoregressivedecoding, which produces new tokens one at a time. Long retrieved contexts mainly increase prefill cost and also raise the per-token attention cost during decoding (Ma et al., 2024; Ding et al., 2023), whereas the sequential dependency of decoding

## 4 PDF p. 2: Abstract (ac4474bada53fe97:p2:4:ce890f0e2280)
remains regardless of context length. When retrieval and generation execute sequentially, the generator waits until retrieval completes, so retrieval time adds directly to end-to-end latency. Methods that choose among candidate answers incur a further cost when selection relies on generative verification, which requires another model to prefill and decode over the candidates. Efficient RAG therefore needs to reduce retrieval waiting time, context-dependent generation cost, and selection overhead. The issue becomes especially pressing in agentic AI systems (Peng et al., 2025; Ruan et al., 2025), where autonomous decision-making and tool use are executed at scale: in such settings, reducing inference delay directly improves throughput and yields tangible economic benefits, making efficiency just as crucial as accuracy (Kim et al., 2025; Belcak et al., 2025). In this work, we propose Staged Parallel Speculation (SPS), an efficient RAG framework thatrequires no additional training and significantly reduces end-to-end latency without sacrificing answer accuracy. SPS produces the answer in stages of one fixed-size chunk each; we usegeneration-stage latencyfor the complete method-specific branch that produces a chunk, including document processing, prefill and decoding of candidates, and candidate selection. SPS addresses each latency source with a separate mechanism. First, and

## 5 PDF p. 2: Abstract (ac4474bada53fe97:p2:5:9df812fddf01)
most importantly,staged retrievalupdates evidence as the answer evolves, and retrieval for the next stage runs concurrently with the current generation stage. This hides part of the retrieval time behind generation at the cost of a one-chunk evidence delay; the initial retrieval remains blocking, and the two branches synchronize at each stage boundary. Second, we cluster the retrieved documents by content similarity and sample one document per cluster to form shorter, diverse subsets (5 of the 10 retrieved documents in our experiments). Each candidate therefore prefills a shorter input and attends to a shorter context during decoding, although decoding within a candidate remains autoregressive and generating several candidates increases aggregate computation. Third, an embedding model selects the candidate most semantically consistent with the others, replacing the generative verification by a larger model used in the evaluated Speculative RAG configurations. Our main contributions are summarized as follows: • We propose Staged Parallel Speculation, atraining-freeRAG framework that substantially reduces end-to-end latency without sacrificing accuracy. • SPS combines retrieval–generation overlap, document-subset sampling, and embedding-based self- consistency selection to reduce retrieval waiting time, prefill and context-dependent decoding cost, and candidate-selection overhead, respectively, without additional training.

## 6 PDF p. 2: Abstract (ac4474bada53fe97:p2:6:ae687e300dae)
• Extensive experiments on multiple QA benchmarks show that SPS reduces dataset-level average latency by up to 57% while consistently outperformingalltraining-free baselines. Despite requiring no additional training, SPS achieves accuracy comparable to fine-tuning–based Self-RAG (up to 96% of its average performance across benchmarks), and in some settings even exceeds fine-tuning–based methods such as CRAG and Self-CRAG. 2 Staged Parallel Speculation Problem Setup.In Staged Parallel Speculation, each entry can be represented as(Q,D,R,C,A ). Given a question Q that requires additional external knowledge, our goal is to produce the correct answerA, whereD

## 7 PDF p. 3: Abstract (ac4474bada53fe97:p3:7:4663dcfc7cc5)
C!C"C#C$idleQInference:RET"RET#RET$idleRET%idleRetrieval: C!C"..C# C!C"..C# C!C"..C# 132546 C!C"..C$! C!C"..C$" C!C"..C$% Sample parallel with retrieval Docs(Docsof the same color are from the same topic cluster) SPS

## 8 PDF p. 3: Abstract (ac4474bada53fe97:p3:8:05dbabb94de0)
Q: QuestionRETi=Retrieve( [Q;C1C2..Ci ])

## 9 PDF p. 3: Abstract (ac4474bada53fe97:p3:9:4f6883885685)
U= u!"#×#

## 10 PDF p. 3: Abstract (ac4474bada53fe97:p3:10:946d085ed9b3)
Semantic Similarity matrix

## 11 PDF p. 3: Abstract (ac4474bada53fe97:p3:11:13bef7eaf655)
i∗=argmax'-U',)"

## 12 PDF p. 3: Abstract (ac4474bada53fe97:p3:12:84aef5f27c82)
)*$

## 13 PDF p. 3: Abstract (ac4474bada53fe97:p3:13:29708bd04d9a)
C+=C+'∗

## 14 PDF p. 3: Abstract (ac4474bada53fe97:p3:14:7524527941a3)
...idleC#idleC$idleQInference: ...RET#idleRET$idleRET%idleRetrieval:Self-RAG LM 12Document subset ...... C$ RET$Retrieved documentsAnswer chunk Q Q Q

## 15 PDF p. 3: Abstract (ac4474bada53fe97:p3:15:38f42e5a75e9)
Figure 1: Comparison of Self-RAG and our proposed SPS. Unlike Self-RAG (Asai et al., 2024), which performs

## 16 PDF p. 3: Abstract (ac4474bada53fe97:p3:16:61c0c96efc6c)
retrieval sequentially and incurs frequent idle time, SPS parallelizes retrieval with inference and employs multi-perspective sampling with self-consistency selection, thereby reducing latency while maintaining answer quality.

## 17 PDF p. 3: Abstract (ac4474bada53fe97:p3:17:d795dcdf0261)
is the document collection. LetCt = (c1,c 2,...,c t)denote the generated answer chunks. An initial blocking

## 18 PDF p. 3: Abstract (ac4474bada53fe97:p3:18:6fea2c122bac)
retrieval producesR0 =R(Q,∅ ), which is used to generatec1. At each subsequent stepi≥ 2, the language

## 19 PDF p. 3: Abstract (ac4474bada53fe97:p3:19:40cac99f84a1)
modelM generates ci using Ri−2 and Ci−1, while the retrieval modelR concurrently retrievesRi−1 using Q and Ci−1. The two operations synchronize at the end of the step so thatRi−1 is available for the next generation step. AfterTrounds, the final answer isC T. The primary design objective is to ensure thatCT is factually consistent with the ground-truth answerA, while significantly improving the efficiency of the generation process.

## 20 PDF p. 3: 2.1 Overview (ac4474bada53fe97:p3:20:390393985b57)
2.1 Overview We propose Staged Parallel Speculation, a RAG framework that focuses on improving efficiency under a

## 21 PDF p. 3: 2.1 Overview (ac4474bada53fe97:p3:21:29a8bcefeb3e)
training-free setting. As illustrated in Figure 1, the inference and retrieval systems operate concurrently

## 22 PDF p. 3: 2.1 Overview (ac4474bada53fe97:p3:22:9f57a4a6580c)
within each retrieval-generation stage and synchronize before the next stage begins. At each stage, after generating multiple draft chunks, we append each new chunk to the current answer sequence to form a set of complete draft answers. We then apply self-consistency by selecting the draft answer most semantically similar to the others and use it as the updated answer sequence for the next generation step. This process is repeated iteratively until the final answer is fully generated.1 1We also provide a simple example in Appendix F to illustrate how staged retrieval works and a case study in Appendix G to help to better understand the operating mechanism of SPS.

## 23 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:23:3555e7709546)
Algorithm 1Staged Parallel Speculation

## 24 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:24:294ac1476c64)
1: Data description:Question Q, answer sequenceCt = (c1,...,c t), retrieved documentsR = (r1,...,r n),

## 25 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:25:d4472323957f)
number of subsetsm, number of documents per subsetk, retrieval modelR, and generation modelM

## 26 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:26:10160b782e5f)
2: Internal state:hret, the handle of an outstanding asynchronous retrieval request;hret = ∅ means that

## 27 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:27:78f72a4cda91)
no request is active 3:Result:Completed answer sequenceC 4:Initialize:C←∅,h ret←∅ 5:R←R(Q,∅)▷Blocking initial retrieval 6:repeat

## 28 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:28:7ba5559957f7)
7:ifC̸=∅then

## 29 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:29:5c9249702878)
8:h ret←R.async_retrieve(Q,C)▷Retrieve documents for the next stage 9:end if 10:Cluster the documents in the currentRintokgroups:

## 30 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:30:418e04fe707e)
11:{g 1,...,g k}←Cluster(r 1,...,r n)

## 31 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:31:757cb4bae8cd)
12:forj= 1tomdo

## 32 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:32:79d221fee3c6)
13:s j←∅

## 33 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:33:5b2a9fedfec4)
14:fori= 1tokdo

## 34 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:34:f9e3acab0afb)
15:s j←s j∪{random.sample(g i)}

## 35 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:35:2907d358c2a5)
16:end for 17:end for

## 36 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:36:3b4b7fa7b721)
18:fors j∈{s 1,...,s m}(in parallel) do

## 37 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:37:a0851d713897)
19:c j t+1←M.generate(C,s j)▷Generation overlaps with asynchronous retrieval 20:end for

## 38 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:38:202c8a7f23d0)
21:Form the candidate answers{[C,c j

## 39 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:39:8370d243e0ef)
t+1]|1≤j≤m}

## 40 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:40:57dba1281d58)
22:U i,j←sim cos (︁ emb[C;c i t+1],emb[C;c j t+1] )︁

## 41 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:41:73f586ff3435)
,U∈R m×m

## 42 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:42:cbf2dd028af1)
23:fori= 1tomdo

## 43 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:43:7d4d0d34013f)
24:μ i← 1

## 44 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:44:62c66a7a5dd7)
m

## 45 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:45:0cc22d9e54d5)
∑︁m

## 46 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:46:3e1360cea79b)
j=1Ui,j ▷Average similarity of thei-th candidate

## 47 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:47:c9c71206389f)
25:end for

## 48 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:48:1fe3ff98a42f)
26:j ∗←arg max jμj

## 49 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:49:b6c45626b278)
27:C←[C,c j∗ t+1]▷Select the most consistent candidate

## 50 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:50:e1c57137f667)
28:ifh ret̸=∅then

## 51 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:51:0d3c84048254)
29:wait(h ret)▷Synchronize before the next stage 30:R←R.result(h ret) 31:h ret←∅ 32:end if 33:untilEOS token inC Specifically, as summarized in Algorithm 1, SPS maintains an asynchronous retrieval handlehret, where

## 52 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:52:0743b3492f11)
hret = ∅ indicates that no retrieval request is active(Line 2). The answer sequenceC andhret are initialized

## 53 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:53:c9000b5d11d5)
as empty(Line 4). Because no previously retrieved documents are available, SPS first performs a blocking retrieval usingQ to obtain the initial document setR (Line 5), after which the main loop begins(Line 6). From the second stage onward, SPS launches a non-blocking retrieval conditioned onQ and the currentC to obtain documents for the next stage(Lines 7–9). The documents in the currentR are clustered intok groups, andm document subsetssj are constructed by sampling one document from each cluster(Lines 10–17). Each subset, together with the current answer sequence C, is fed to the LLM to generate a candidate next chunkcj t+1, with allm candidates generated in parallel while retrieval proceeds asynchronously(Lines 18–20). The resulting chunks are combined withC to formm candidate answers(Line 21). We compute their pairwise similarity matrix using an embedding model(Line 22)and obtain each candidate’s score by averaging the corresponding matrix row(Lines

## 54 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:54:b7f8cce8e242)
23–25). The highest-scoring candidate is selected and appended toC (Lines 26–27). If an asynchronous

## 55 PDF p. 4: 2.1 Overview (ac4474bada53fe97:p4:55:6bc54aa610da)
retrieval request is active, SPS waits for it to finish, updatesR with the completed result, and clears the handle before the next stage begins(Lines 28–32). This process repeats until anEOS token appears in

## 56 PDF p. 5: 2.1 Overview (ac4474bada53fe97:p5:56:933b7f31f86b)
C (Line 33). We next present SPS by its key components: multi-perspective sampling, stagewise parallel retrieval–inference, and self-consistency selection.

## 57 PDF p. 5: 2.2 Multi-Perspective Sampling (ac4474bada53fe97:p5:57:ba2f91fa676d)
2.2 Multi-Perspective Sampling For constructing diverse subsets from the retrieved documents, we follow the approach proposed by Wang et al. (2024). Specifically, we first use an open-source embedding model to compute embedding vectors for the textual content of all retrieved documents.

## 58 PDF p. 5: 2.2 Multi-Perspective Sampling (ac4474bada53fe97:p5:58:2e1f57723445)
emb(r1),...,emb(r n) =E(r 1,...,r n)(1)

## 59 PDF p. 5: 2.2 Multi-Perspective Sampling (ac4474bada53fe97:p5:59:7a601010b3af)
whereE is an open-source embedding model that embeds the document content into a vector representation; emb(ri)is the embedding for the retrieved documentri. After obtaining the embeddings, we apply K-means clustering to divide the documents intok groups. We then sample one document from each group into a document subsets so each subset containsk documents of diverse contents. In total, we constructm subsets for parallel inference.

## 60 PDF p. 5: 2.2 Multi-Perspective Sampling (ac4474bada53fe97:p5:60:c5b2db5b705a)
{g1,...,g k}=K-Means(emb(r 1),...,emb(r n))(2)

## 61 PDF p. 5: 2.2 Multi-Perspective Sampling (ac4474bada53fe97:p5:61:d34d6184e530)
s=

## 62 PDF p. 5: 2.2 Multi-Perspective Sampling (ac4474bada53fe97:p5:62:7b9e420ab20a)
{︁

## 63 PDF p. 5: 2.2 Multi-Perspective Sampling (ac4474bada53fe97:p5:63:bb95ab225f9c)
random.sample(g)

## 64 PDF p. 5: 2.2 Multi-Perspective Sampling (ac4474bada53fe97:p5:64:40728d85db95)
⃓⃓g∈{g i}k

## 65 PDF p. 5: 2.2 Multi-Perspective Sampling (ac4474bada53fe97:p5:65:6b86b273ff34)
1

## 66 PDF p. 5: 2.2 Multi-Perspective Sampling (ac4474bada53fe97:p5:66:f2cd5eafc9a6)
}︁

## 67 PDF p. 5: 2.2 Multi-Perspective Sampling (ac4474bada53fe97:p5:67:5c2257075fd1)
(3) The retrieved documents may contain diverse content due to the ambiguity inherent in the query. Constructing subsets in this manner helps reduce redundancy and promote diversity among the documents used for answer draft generation.

## 68 PDF p. 5: 2.3 Parallelism (ac4474bada53fe97:p5:68:3478cbc7da33)
2.3 Parallelism PipeRAG (Jiang et al., 2024) parallelizes the retrieval and generation modules to reduce latency. To adapt this idea to LLM-based RAG, SPS introduces a stagewise dense retrieval design that conditions retrieval on the full question and accumulated answer history. This enables history-aware, semantically richer retrieval in a fully plug-and-play manner, without any additional training or architectural changes.

## 69 PDF p. 5: 2.3 Parallelism (ac4474bada53fe97:p5:69:b84e589be96b)
As illustrated in Figure 1, before the answer sequence is generated, the retrieval system first uses the question

## 70 PDF p. 5: 2.3 Parallelism (ac4474bada53fe97:p5:70:66155824b52f)
as the initial retrieval query, and the retrieved documents are denoted asRET0. RET0 is then used to generate the first two answer chunks,C1 and C2. While the inference system is generating chunkC1, the retrieval system remains idle. During the generation of chunkC2, the retrieval system runs in parallel to retrieve documents based on the current context[Q;C1], resulting inRET1. RET1 is subsequently used for generating chunkC3, while the retrieval system concurrently performs retrieval forRET2 during the generation of chunkC3. This process continues iteratively until the entire answer sequence is generated. With synchronous retrieval, generatingC3 can immediately useRET 2, retrieved from the context up toC2. SPS instead usesRET1 for C3, introducing a one-chunk evidence delay that enables retrieval–generation overlap. Forstageswithconcurrentretrieval, let T ret i beretrievallatencyand T gen i thelatencyofthecompletegeneration branch, including document processing, parallel candidate generation, and semantic-consistency selection. Serial execution takes approximatelyT ret i +T gen i , whereas an overlapped SPS stage takes approximately max(T ret i ,T gen i ). The initial blocking retrieval and first-chunk generation execute sequentially, and all synchronization waiting remains part of measured end-to-end latency.

## 71 PDF p. 5: 2.4 Self-consistency Selection (ac4474bada53fe97:p5:71:e85f0285596b)
2.4 Self-consistency Selection We leverage self-consistency to evaluate draft answers. Specifically, after generatingm draft chunks, we

## 72 PDF p. 5: 2.4 Self-consistency Selection (ac4474bada53fe97:p5:72:57e19b93a014)
append each of them to the current answer sequence to formm draft answers{[C,c j

## 73 PDF p. 5: 2.4 Self-consistency Selection (ac4474bada53fe97:p5:73:01e466cf4bc4)
t+1]| 1≤j≤m} . We

## 74 PDF p. 5: 2.4 Self-consistency Selection (ac4474bada53fe97:p5:74:627eb32e8f17)
then encode these draft answers using an embedding model and compute a cosine similarity matrix:

## 75 PDF p. 5: 2.4 Self-consistency Selection (ac4474bada53fe97:p5:75:a453caf30ae5)
Ui,j = sim cos(emb[C;c i

## 76 PDF p. 5: 2.4 Self-consistency Selection (ac4474bada53fe97:p5:76:18691dfdbc71)
t+1],emb[C;c j

## 77 PDF p. 5: 2.4 Self-consistency Selection (ac4474bada53fe97:p5:77:0149c2a49f04)
t+1]), U∈R m×m (4)

## 78 PDF p. 6: 2.4 Self-consistency Selection (ac4474bada53fe97:p6:78:b1acf66da136)
The similarity score for each draft answer is obtained by averaging its corresponding row (or column) in the

## 79 PDF p. 6: 2.4 Self-consistency Selection (ac4474bada53fe97:p6:79:60e6433e1b5f)
matrix: μi← 1

## 80 PDF p. 6: 2.4 Self-consistency Selection (ac4474bada53fe97:p6:80:62c66a7a5dd7)
m

## 81 PDF p. 6: 2.4 Self-consistency Selection (ac4474bada53fe97:p6:81:0cc22d9e54d5)
∑︁m

## 82 PDF p. 6: 2.4 Self-consistency Selection (ac4474bada53fe97:p6:82:3c04a5ba14c0)
j=1Ui,j, then the draft answer with the highest similarity score is selected to update the

## 83 PDF p. 6: 2.4 Self-consistency Selection (ac4474bada53fe97:p6:83:ff44bfbdf6c6)
answer sequence for the next generation step:

## 84 PDF p. 6: 2.4 Self-consistency Selection (ac4474bada53fe97:p6:84:994b6aaaac18)
j∗ = arg max

## 85 PDF p. 6: 2.4 Self-consistency Selection (ac4474bada53fe97:p6:85:189f40034be7)
j

## 86 PDF p. 6: 2.4 Self-consistency Selection (ac4474bada53fe97:p6:86:99e7ff931da5)
μj, C←[C,c j∗

## 87 PDF p. 6: 2.4 Self-consistency Selection (ac4474bada53fe97:p6:87:ecad73bf9c11)
t+1](5) In our case, the additional overhead comes from using an embedding model to encode the answer sequences and compute cosine similarity scores between them. Compared to Speculative RAG, which generates additional rationales and relies on a large verifier model, our approach is substantially more efficient, as the embedding model is significantly smaller, leading to lower memory usage and reduced runtime. Relation to prior work.Document-subset drafting and consistency-based answer selection have each been explored in prior work: SPS constructs subsets following Speculative RAG (Wang et al., 2024), and its selection rule builds on self-consistency (Wang et al., 2023; Chen et al., 2023b). SPS pairs the two at every chunk-level stage, and the pairing matters. Drafts generated from different document subsets act as partially independent views of the evidence, so agreement among them is a stronger reliability signal than agreement among samples drawn from the same context. Conversely, diverse subsets on their own produce some drafts grounded in less relevant documents, and consistency-based selection filters these out without a trained verifier. Section 3.6 quantifies the contribution of each component and of their combination. 3 Experiments

## 88 PDF p. 6: 3.1 Tasks and Datasets (ac4474bada53fe97:p6:88:07c668fbd406)
3.1 Tasks and Datasets We evaluate our proposed SPS framework on five standard retrieval-augmented generation benchmarks: PubHealth (Zhang et al., 2023), ARC-Challenge (Clark et al., 2018), TriviaQA-unfiltered (Joshi et al., 2017), PopQA (Mallen et al., 2023), and ALCE-ASQA (Gao et al., 2023). These datasets span a diverse range of knowledge-intensive tasks, including short-form, long-form, and closed-set question answering. All experiments are conducted in a zero-shot setting, where models receive task instructions without access to any in-context examples (Wei et al., 2022). Detailed evaluation setups, including the test-time prompts and metrics, are provided in Appendix E.

## 89 PDF p. 6: 3.2 Baselines (ac4474bada53fe97:p6:89:980d58d72950)
3.2 Baselines Standard RAGWe construct standard RAG by concatenating retrieved documents into the prompt (Appendix E.4). We evaluate Mistral-7B, (Jiang et al., 2023a), and Alpaca-7B/13B (Dubois et al., 2024), using official system prompts when available, and include Toolformer (Schick et al., 2023) and SAIL (Luo et al., 2023) from Asai et al. (2024). We additionally evaluate Standard RAG + Self-Consistency with Mistral-7B as a training-free baseline. Dynamic RAGWe include DRAGIN (Su et al., 2024), FLARE-direct (Jiang et al., 2023b), RaLM- Spec (Zhang et al., 2024), and Pipe-style RAG as training-free baselines for retrieval during generation, all using Mistral-7B. DRAGIN adapts retrieval timing and query formulation to the model’s information needs, while FLARE-direct uses a predicted next sentence to trigger retrieval when low-confidence tokens occur and then regenerates that sentence. RaLMSpec accelerates iterative retrieval-augmented generation through speculative retrieval and batched verification; its configuration under our setup is described in Appendix E.2. PipeRAG (Jiang et al., 2024) parallelizes retrieval and generation on top of RETRO (Borgeaud et al., 2021), but relies on jointly trained encoder–decoder models and is not directly compatible with decoder-only LLMs. For fair comparison, we implement a decoder-only LLM variant using the same retriever as other baselines,

## 90 PDF p. 6: 3.2 Baselines (ac4474bada53fe97:p6:90:0069f9540490)
performing staged retrieval and chunk-wise generation. It shares SPS’s query-construction rule, using the question for the initial retrieval and the question concatenated with the answer generated so far for subsequent

## 91 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:91:5a4c58607015)
Table 1: Overall experiment results on five tasks. * marks results taken from prior work, with sources

## 92 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:92:d5e1045b4a85)
identified in Section 3.2. - indicates numbers that are not reported by the original papers or are not applicable. em, rg, mau, denote str-em, ROUGE (correctness); MAUVE (fluency). Short-form Closed-set Long-form generations RAG Method PopQA TQA Pub ARC ASQA (acc) (acc) (acc) (acc) (em) (rg) (mau) Fine-tuning based methods Standard RAG Toolformer*6B (Schick et al., 2023) - 48.8 - - - - - SAIL*7B (Luo et al., 2023) - - 69.2 48.4 - - - Self-Reflective RAG & Corrective RAG

## 93 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:93:a1f36d93fe0d)
Self-RAG*Mistral-7B(Asai et al., 2024) 52.68 64.84 72.44 74.91 - - -

## 94 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:94:11b378cb36e7)
CRAG*Mistral-7BYan et al. (2024) 49.46 59.03 59.04 74.84 - - -

## 95 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:95:f741bd6f1273)
Self-CRAG*Mistral-7BYan et al. (2024) 56.11 65.43 72.85 75.26 - - -

## 96 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:96:69712edad8d1)
Speculative RAG(Wang et al., 2024)

## 97 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:97:8d74d7f1d42a)
MVerifier-Mistral-7B+MDrafter-7B* 56.75 73.91 75.79 76.19 - - -

## 98 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:98:831eafb0f8fd)
MVerifier-Mixtral-8×7B+MDrafter-7B* 57.54 74.24 76.60 80.55 - - -

## 99 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:99:6a0fb6a188af)
Training free methods Standard RAG

## 100 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:100:be6f9515a23a)
Alpaca7B (Dubois et al., 2024) 40.96 43.56 38.94 44.39 24.97 23.11 25.24

## 101 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:101:ee0da2f43e24)
Alpaca13B (Dubois et al., 2024) 46.10 64.38 55.34 57.63 26.62 24.34 33.83

## 102 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:102:b07c001b4810)
Mistral7B (Jiang et al., 2023a) 32.59 53.50 35.26 43.51 25.42 23.87 44.76

## 103 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:103:1e2608337ca3)
Mistral-Instruct7B (Jiang et al., 2023a) 42.03 65.83 43.16 47.61 26.19 24.92 46.41

## 104 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:104:7f7eba0b0004)
Mistral7B + Self-Consistency 38.97 59.67 37.69 50.94 26.42 25.37 49.76

## 105 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:105:4fd4faa4e377)
Dynamic RAG

## 106 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:106:3d9992f3ac0c)
DRAGINMistral-7B(Su et al., 2024) 38.81 58.75 38.40 47.35 25.99 24.87 47.83

## 107 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:107:525ef571a4d0)
FLARE-directMistral-7B(Jiang et al., 2023b) 39.96 60.74 39.82 50.60 26.34 24.12 46.92

## 108 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:108:07a315ceb1f4)
RaLMSpecMistral-7B(Zhang et al., 2024) 36.03 56.85 37.49 45.39 25.26 24.04 45.68

## 109 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:109:2cf36d5229d0)
Pipe-Style RAGMistral-7B(Jiang et al., 2024) 32.47 54.16 34.19 41.28 25.23 24.71 42.37

## 110 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:110:69712edad8d1)
Speculative RAG(Wang et al., 2024)

## 111 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:111:ccc41c9fb229)
MVerifier-Mistral-7B+MMistral-7B 34.63 57.51 38.16 47.38 25.07 25.74 54.12

## 112 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:112:99a5734b8767)
MVerifier-Mixtral-8×7B+MMistral-7B 39.37 60.49 42.52 49.31 25.49 27.94 56.72

## 113 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:113:1d5fb2a05418)
SPS (Ours)

## 114 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:114:5bc84eb38410)
SPSAlpaca-7B 48.39 67.87 59.17 65.96 28.38 34.30 61.79

## 115 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:115:02dd4979629f)
SPSMistral-7B 50.11 68.12 64.35 71.76 26.84 31.52 63.81

## 116 PDF p. 7: 3.2 Baselines (ac4474bada53fe97:p7:116:59af30a6bab9)
retrievals, as well as SPS’s one-chunk evidence delay. Unlike SPS, it places all ten retrieved documents in a single generation stream, without candidate generation or selection. Self-Reflective and Corrective RAGSelf-RAG (Asai et al., 2024) and CRAG (Yan et al., 2024) enhance RAG via improved retrieval quality. CRAG employs an external evaluator to refine retrieved documents, while Self-RAG uses instruction tuning to generate self-reflection signals for adaptive retrieval and filtering. Self-CRAG combines these mechanisms. We report results of Self-RAG, CRAG, and Self-CRAG (Mistral-7B) from Wang et al. (2024). Speculative RAGSpeculative RAG (Wang et al., 2024) is a recent state-of-the-art RAG framework that incorporates the idea of speculative decoding to accelerate answer generation. It employs a small draft model to generate multiple candidate answers, which are then verified by a larger model to select the final output. We include Speculative RAG as a competitive baseline in our comparison. For fine-tuned Speculative RAG, we report results from Wang et al. (2024), as its official code and training data were unavailable to us when conducting these experiments. We separately evaluate a local training-free implementation under the shared setup in Section 3.3.

## 117 PDF p. 8: 3.3 Experimental settings (ac4474bada53fe97:p8:117:f5c2a87cb322)
3.3 Experimental settings We use open-source modelsAlpaca7B, Mistral7B (v0.1), andMistral-Instruct7B (v0.1) for answer generation, without applying any additional fine-tuning or modifications. All models are evaluated in a zero-shot setting. To encode both the retrieved documents and the draft answers, we adopt a lightweight embedding model,

## 118 PDF p. 8: 3.3 Experimental settings (ac4474bada53fe97:p8:118:9bb62a2d7e13)
bge-large-en-v1.5 (Xiao et al., 2023). Locally evaluated methods use greedy decoding (temperature = 0),

## 119 PDF p. 8: 3.3 Experimental settings (ac4474bada53fe97:p8:119:a80e02342fde)
except Standard RAG + Self-Consistency, which samples five answers at temperature 0.8 to avoid identical greedy candidates. We use a default chunk size of 50 tokens for chunk-based methods. For local comparisons, we useContriever-MS MARCO(Izacard et al., 2022), the 2018 English Wikipedia corpus, and top-10 retrieval on all five datasets. SPS and our local training-free Speculative RAG imple-

## 120 PDF p. 8: 3.3 Experimental settings (ac4474bada53fe97:p8:120:013adf33d538)
mentation both use five subsets of five documents (k =m = 5) and generate five candidates. These shared

## 121 PDF p. 8: 3.3 Experimental settings (ac4474bada53fe97:p8:121:280b9c4617a9)
settings align local comparisons but do not reproduce every original configuration; method-specific differences are summarized in Appendix E.2. Details of hyperparameter selection are provided in Appendix A.1.

## 122 PDF p. 8: 3.4 Performance Analysis (ac4474bada53fe97:p8:122:99694ea66a7b)
3.4 Performance Analysis Our main experiments focus on medium-scale models due to limited resources. We additionally evaluate larger models to assess scalability, with results reported in Appendix A.3.

## 123 PDF p. 8: 3.4 Performance Analysis (ac4474bada53fe97:p8:123:9a4c583d1fe7)
Comparison with training-free baselines.Table 1 shows that SPS consistently outperforms Standard

## 124 PDF p. 8: 3.4 Performance Analysis (ac4474bada53fe97:p8:124:519865dd04ea)
RAG across different backbones and tasks. Notably, SPS with Alpaca-7B surpasses Standard RAG with Alpaca-13B on every benchmark, including by 3.49 percentage points on TriviaQA and 8.33 percentage points on ARC-Challenge, despite using a smaller model. Compared with the Pipe-style RAG baseline, SPS consistently achieves higher accuracy, with a margin of up to 30.48 percentage points on ARC-Challenge. Againsttraining-freeSpeculative RAG,SPS Mistral-7B improves PopQA accuracy by 10.74 percentage points over the configuration with a Mixtral-8×7B verifier and a Mistral-7B drafter, and also improves ASQA correctness and fluency. We attribute these gains to SPS’s training-free self-consistency selection over parallel drafts: when no tuning is allowed, a learned drafter-verifier pair is less reliable, whereas SPS directly exploits semantic agreement among candidates without relying on trained rationale quality. With the same Mistral-7B backbone, SPS outperforms DRAGIN, FLARE-direct, and RaLMSpec on all seven reported metrics. Relative to DRAGIN, the accuracy gains range from 9.37 to 25.95 percentage points. On ASQA, SPS achieves a str-em score of 26.84, exceeding DRAGIN (25.99), FLARE-direct (26.34), and RaLMSpec (25.26), while also attaining higher ROUGE-L and MAUVE than all three baselines. SPS also outperforms Standard RAG + Self-Consistency on all seven reported metrics. Its accuracy gains

## 125 PDF p. 8: 3.4 Performance Analysis (ac4474bada53fe97:p8:125:31db8da86b86)
range from 8.45 to 26.66 percentage points across the four accuracy benchmarks, while its ASQA gains are 0.42 in str-em, 6.15 in ROUGE-L, and 14.05 in MAUVE. Gains on long-form generation.The gains of SPS are largest on the short-form and closed-set tasks and smaller in str-em on ASQA. ASQA is a challenging long-form task that requires a single response to cover multiple interpretations of an ambiguous question, and the 7B backbones used in our main experiments achieve

## 126 PDF p. 8: 3.4 Performance Analysis (ac4474bada53fe97:p8:126:01a0dca05f3f)
low str-em on it: all training-free methods in Table 1 score between 24.97 and 28.38, leaving limited room to

## 127 PDF p. 8: 3.4 Performance Analysis (ac4474bada53fe97:p8:127:ced2e3f6bac3)
separate methods on this metric. Differences are clearer on the other two ASQA metrics. With Mistral-7B, SPS improves over Standard RAG by 7.65 in ROUGE-L and 19.05 in MAUVE, and with Alpaca-7B by 11.19 and 36.55, respectively.

## 128 PDF p. 8: 3.4 Performance Analysis (ac4474bada53fe97:p8:128:e1131652f66f)
Comparison with fine-tuning-based baselines.As illustrated in Table 1, even when compared against

## 129 PDF p. 8: 3.4 Performance Analysis (ac4474bada53fe97:p8:129:44f3f6ab228f)
strong fine-tuned baselines, SPS achieves comparable or superior performance. Under the same Mistral-7B backbone, SPS outperforms CRAG by 9.09 percentage points, Self-RAG by 3.28 percentage points, and Self-CRAG by 2.69 percentage points on TriviaQA. It trails Speculative RAG with a fine-tuned 7B drafter and a Mistral-7B verifier by only 5.79 percentage points. SPS consistently outperforms CRAG on PopQA, TriviaQA, and PubHealth, and further surpasses Self-CRAG on TriviaQA. These results highlight that SPS not only closes the performance gap with fine-tuning-based approaches but, in several cases, surpasses them.

## 130 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:130:1ef0adbd465a)
PopQA TriviaQA PubHealth ARC-C ASQA Dataset 0 5 10 15 20 Latency (s)

## 131 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:131:0e32c94cec48)
5.36 5.15 5.62 5.09

## 132 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:132:71d0c413b628)
7.53

## 133 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:133:1c95c786c445)
5.45 5.31 5.67 5.64

## 134 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:134:d20dfe2da99d)
7.84

## 135 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:135:dfccb3f1dd5b)
8.46 8.78 8.81 8.28

## 136 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:136:741570085586)
12.25

## 137 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:137:09b004caa52e)
5.59 5.34 5.78 5.73

## 138 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:138:2bacdd23508e)
7.96 12.31 11.83 12.55 13.06 19.51

## 139 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:139:d80b63974d1d)
6.31 6.49 6.73 6.82

## 140 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:140:6e52fa05ad16)
8.84 12.53 10.86 10.37 11.30 19.69 11.82 10.42 11.80 11.41 20.94 10.57 9.98 11.85 10.90 15.60

## 141 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:141:f828a6a5fad2)
5.21 5.18 5.44 5.58

## 142 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:142:d9373f5b7da8)
7.61 Standard RAG Standard RAG + SC Self-RAG Pipe-Style RAG Spec. RAG (V: 8×7B) Spec. RAG (V: 7B) DRAGIN FLARE-direct RaLMSpec SPS Models: Mistral-7B; 8×7B verifier: Mixtral-8×7B. V: verifier; both Spec. RAG drafters: 7B. SC: self-consistency (5 samples). Mean end-to-end latency · Lower is better

## 143 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:143:4415a9f52204)
Figure 2: Latency analysis of Standard RAG, Standard RAG + Self-Consistency (SC, five samples), Self-RAG,

## 144 PDF p. 9: 3.4 Performance Analysis (ac4474bada53fe97:p9:144:73406271d5e8)
Pipe-Style RAG, Speculative RAG with eitherMixtral8×7B or Mistral7B as verifier (both usingMistral7B as drafter), DRAGIN, FLARE-direct, RaLMSpec, and SPS on PopQA, TriviaQA, PubHealth, ARC-Challenge and ALCE-ASQA. This demonstrates that SPS provides a practical and deployment-friendly alternative that avoids the cost and complexity of additional training while maintaining strong answer quality.

## 145 PDF p. 9: 3.5 Latency Analysis (ac4474bada53fe97:p9:145:35a33fc99def)
3.5 Latency Analysis We conduct latency experiments on a server with an AMD Ryzen Threadripper PRO 5975WX CPU and 4 NVIDIA RTX 6000 Ada GPUs, comparing Standard RAG, Standard RAG + Self-Consistency, Self-RAG, Pipe-style RAG, Speculative RAG, DRAGIN, FLARE-direct, RaLMSpec, and SPS across PopQA, TriviaQA, PubHealth, ARC-Challenge, and ALCE-ASQA. For each method and dataset, we measure the end-to-end latency for each question, including both retrieval and generation, and report the average across all questions in the dataset. Standard RAG, Standard RAG + Self-Consistency, Self-RAG, Pipe-style RAG, DRAGIN, FLARE-direct, RaLMSpec, and SPS use Mistral-7B. Speculative RAG uses a Mistral-7B drafter with two verifier configu- rations, reported separately: Mixtral-8×7B, its best configuration, and Mistral-7B. The methods shown in

## 146 PDF p. 9: 3.5 Latency Analysis (ac4474bada53fe97:p9:146:b8239b6be19c)
Figure 2 retrieve top-10 documents. Standard RAG, Standard RAG + Self-Consistency, Pipe-style RAG and

## 147 PDF p. 9: 3.5 Latency Analysis (ac4474bada53fe97:p9:147:f50eb44dcd57)
Self-RAG include all retrieved documents in the prompt; Speculative RAG and SPS usek = 5, m = 5. For

## 148 PDF p. 9: 3.5 Latency Analysis (ac4474bada53fe97:p9:148:867072d5c9de)
Speculative RAG and SPS, we use batch inference (batch size = 5) for parallel drafting. SPS incurs only

## 149 PDF p. 9: 3.5 Latency Analysis (ac4474bada53fe97:p9:149:bdbc33c7b169)
slightly higher GPU memory than Standard RAG, as memory is dominated by the inference model2. For each question, the initial retrieval is performed immediately before generation, and all subsequent stagewise retrieval and synchronization time is included in the end-to-end measurement, reflecting real-world

## 150 PDF p. 9: 3.5 Latency Analysis (ac4474bada53fe97:p9:150:24c085bdc482)
system behavior. As shown in Figure 2, SPS substantially outperforms Self-RAG and Speculative RAG in

## 151 PDF p. 9: 3.5 Latency Analysis (ac4474bada53fe97:p9:151:b4862957374c)
latency across all five datasets, while remaining comparable to Standard RAG and Pipe-style RAG. SPS achieves up to a 61% reduction in latency compared to Speculative RAG with the Mixtral-8×7B verifier (on ASQA dataset). This efficiency can be attributed to the parallel design of the retrieval and inference systems, as well as the fact that SPS does not require a larger model for verification.

## 152 PDF p. 9: 3.5 Latency Analysis (ac4474bada53fe97:p9:152:6618484a3ab9)
Figure 2 also reports the per-dataset latency of DRAGIN, FLARE-direct, and RaLMSpec. Across PopQA,

## 153 PDF p. 9: 3.5 Latency Analysis (ac4474bada53fe97:p9:153:47c04912cbc2)
TriviaQA, PubHealth, and ARC-Challenge, SPS has a mean latency of 5.35s, compared with 11.27s for DRAGIN, 11.36s for FLARE-direct, and 10.83s for RaLMSpec. These correspond to mean latency reductions of 52.5%, 52.9%, and 50.6%, respectively, computed before rounding the means. Standard RAG remains slightly faster on this mean (5.31s). On ASQA, SPS takes 7.61s, compared with 19.69s for DRAGIN, 20.94s for FLARE-direct, and 15.60s for RaLMSpec. Their output lengths and throughput are reported in Appendix C, where SPS achieves higher throughput than all three baselines on every dataset. 2Detailed analysis ofmemory overheadandcomputational overheadare provided in Appendix B and Appendix D.

## 154 PDF p. 10: 3.6 Ablation Studies (ac4474bada53fe97:p10:154:22c0d7cb91b8)
3.6 Ablation Studies We conduct two complementary ablation studies to isolate the sources of SPS’s performance gains and latency reduction. First, we evaluate the contribution of staged retrieval, self-consistency selection, and multi-perspective sampling to answer quality. We then decompose per-step latency to quantify the effects of retrieval-generation parallelism, shorter effective context, and self-consistency-based selection.

## 155 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:155:e41806429a2f)
3.6.1 Performance Ablation Study We conduct performance ablations using the Mistral-7B model on all five datasets to evaluate the contribution of each SPS component. Specifically, we examine (1) staged retrieval, (2) self-consistency selection, and (3)

## 156 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:156:7a41cd5687c0)
multi-perspective sampling. As shown in Table 2, ablating any of these components consistently degrades

## 157 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:157:f24f8ee77fe7)
performance across all benchmarks and metrics, with the most pronounced impact observed when replacing the self-consistency selection mechanism. These results demonstrate that each design choice contributes to the effectiveness of SPS.

## 158 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:158:8490261ff74f)
Table 2: Ablation study of SPS with Mistral-7B. Numbers in parentheses denote the drop relative to the full

## 159 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:159:644b7fb90d9d)
SPS. PopQA TQA Pub ARC ASQA acc acc acc acc em rg mau

## 160 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:160:02dd4979629f)
SPSMistral-7B 50.11 68.12 64.35 71.76 26.84 31.52 63.81

## 161 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:161:fa273cbabf22)
Staged Retrieval

## 162 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:162:fe1a1b37dda4)
Always use questionQto retrieve documents 47.11 (-3.00) 65.46 (-2.66) 58.56 (-5.79) 66.21 (-5.55) 26.38 (-0.46) 31.04 (-0.48) 60.09 (-3.72)

## 163 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:163:bf1faa6f9db3)
Self-Consistency Selection

## 164 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:164:4a32b18fa9b6)
Randomly select draft chunk 42.89 (-7.22) 62.23 (-5.89) 49.44 (-14.91) 58.02 (-13.74) 25.56 (-1.28) 24.29 (-7.23) 55.87 (-7.94)

## 165 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:165:36b9618f0cad)
Multi-perspective sampling

## 166 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:166:80dea0ce9972)
Random sampling to form subsets 44.60 (-5.51) 63.38 (-4.74) 54.31 (-10.04) 61.86 (-9.90) 26.06 (-0.78) 30.16 (-1.36) 60.73 (-3.08)

## 167 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:167:fa3d616cdd6d)
Effect of Staged Retrieval.To assess the effectiveness of staged retrieval, we replace it with a static retrieval strategy that always uses the original questionQ to retrieve documents, regardless of the current

## 168 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:168:e94dac351322)
generation context. As shown in Table 2, this modification leads to a consistent drop across all benchmarks:

## 169 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:169:bad8e281c446)
accuracy decreases by 2.66 to 5.79 percentage points on the four short-form and closed-set tasks, and on ASQA, em decreases by 0.46, ROUGE by 0.48, and mauve by 3.72. These results suggest that dynamically updating the retrieval context during generation helps the model access more relevant evidence, which in turn improves both factual correctness and fluency. Effect of Self-Consistency Selection.We further evaluate the impact of the self-consistency-based selection strategy by replacing it with a random choice among the generated draft chunks. This change results in the largest performance degradation among all ablations: accuracy drops by 5.89 to 14.91 percentage points, with the largest declines on PubHealth (-14.91) and ARC-Challenge (-13.74). On ASQA, ROUGE and mauve decrease by 7.23 and 7.94, respectively, together with a 1.28-point drop in em. The large decrease in answer quality confirms the importance of self-consistency filtering in identifying the most semantically reliable draft. Effect of Multi-Perspective Sampling.To examine the role of multi-perspective sampling, we

## 170 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:170:ec0e431e2557)
replace it with a random subset sampling strategy. As shown in Table 2, this ablation leads to a clear

## 171 PDF p. 10: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p10:171:b43aaf2c9ae8)
decline in performance, with accuracy reduced by 4.74 to 10.04 percentage points across the four accuracy benchmarks, and em, ROUGE, and mauve on ASQA reduced by 0.78, 1.36, and 3.08, respectively. These results indicate that constructing subsets from diverse perspectives, rather than random sampling, provides more complementary evidence and enhances the robustness of answer generation. Complementarity of sampling and selection.The two ablations above show that multi-perspective sampling and self-consistency selection are complementary rather than individually sufficient. Keeping multi-perspective subsets but selecting drafts at random lowers accuracy by up to 14.91 percentage points,

## 172 PDF p. 11: 3.6.1 Performance Ablation Study (ac4474bada53fe97:p11:172:1a1d212cf69e)
indicating that diverse drafts need a selection step to discard those grounded in less relevant evidence. Keeping self-consistency selection but forming subsets at random lowers accuracy by up to 10.04 percentage points, indicating that agreement is a more reliable signal when it emerges across distinct evidence subsets. Moreover, the staged-retrieval ablation removes staging while retaining both components and still reduces accuracy by 2.66 to 5.79 percentage points, so the gains of SPS cannot be attributed to subset sampling and selection alone.

## 173 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:173:a52a0b70ea3e)
3.6.2 Latency Source Breakdown The acceleration of SPS primarily stems from three factors: (1) the parallelism between retrieval and generation, (2) the shorter effective context enabled by document subset construction, and (3) the efficiency of the self-consistency selection mechanism. To clarify where the time savings arise, we provide a per-step latency analysis on PopQA. Retrieval latency includes query encoding, corpus search by embedding similarity, and fetching the top-10 documents. These operations are largely shared across local methods, although queries may use the question alone or also include the accumulated answer. Generation-stage latency covers the complete method-specific generation branch, beyond token decoding. For Standard RAG, this includes prompt prefill and autoregressive decoding. SPS additionally includes document encoding, clustering and subset sampling, parallel candidate generation, and answer encoding and semantic-consistency selection. Speculative RAG includes draft and rationale generation and verification. Prefill processes the question, retrieved documents, and accumulated answer; decoding produces new tokens autoregressively. For normalization, we use the average number of 50-token chunks per answer as the number of steps. We record all retrieval and complete generation-stage intervals during each answer, then divide their accumulated durations by the number of steps. Parallel candidates are timed by elapsed wall-clock duration rather than

## 174 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:174:3deb3701767a)
summing their individual runtimes. Per-step values are normalized summaries; end-to-end latency is measured directly, including the initial blocking retrieval and synchronization. Per-step total time is this end-to-end latency divided by the number of steps, rather than the sum or maximum of the per-step components. The stage model in Section 2.3 is not applied directly to averaged component times. We fix the generator to

## 175 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:175:e7e864f79e0a)
Mistral-7B; Speculative RAG usesMixtral-8×7Bas its verifier. Results are shown in Table 3.

## 176 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:176:adbd84a42eed)
Table 3: Per-step latency breakdown across RAG methods on PopQA. Steps is the average number of

## 177 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:177:fda1bdbc2abc)
50-token chunks per answer. Per-step Generation and Retrieval Times are the accumulated durations of each component divided by Steps, and Per-step Total Time is End-to-end Time divided by Steps. For Pipe-style RAG and SPS, which overlap retrieval with generation, Per-step Total Time is therefore below the sum of the two components. All times are reported in seconds (s). Method Steps Per-step Per-step Per-step End-to-end Generation Retrieval T otal Time Time Time Time

## 178 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:178:e93fd356a437)
Standard RAG 1.72 1.39 1.73 3.12 5.36

## 179 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:179:7899e09da628)
Self-RAG 1.85 2.31 2.26 4.57 8.46

## 180 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:180:d990df6a4d57)
Pipe-style RAG 2.01 1.45 2.78 2.78 5.59

## 181 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:181:9b1b2cd58b93)
Speculative RAG 2.26 2.99 2.46 5.45 12.31

## 182 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:182:3f965113c27c)
DRAGIN 2.07 2.10 3.95 6.05 12.53

## 183 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:183:8b0f9b84ca82)
FLARE-direct 2.08 2.41 3.30 5.68 11.82

## 184 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:184:a190dbd498d5)
RaLMSpec 2.00 1.54 3.72 5.29 10.57

## 185 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:185:c653464f30f7)
SPS 2.13 1.15 2.45 2.45 5.21

## 186 PDF p. 11: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p11:186:773eb8193739)
Effect of Parallelism between retrieval and generation.SPS and Pipe-style RAG overlap retrieval with generation, reducing retrieval waiting time. For stages with concurrent retrieval, latency follows the approximate maximum-of-branches relation in Section 2.3, whereas synchronous execution incurs their sum.

## 187 PDF p. 12: 3.6.2 Latency Source Breakdown (ac4474bada53fe97:p12:187:3039529b5b2f)
This is a main source of the observed latency reduction. A matched comparison with synchronous SPS that removes the one-chunk evidence delay is reported in Appendix A.4. Effect of Shorter context.SPS gives each candidate five of the ten retrieved documents, reducing its input length relative to Standard RAG and Pipe-style RAG. Shorter contexts reduce prefill and context-dependent attention costs during decoding, while token generation within each candidate remains autoregressive. Consistent with this mechanism, SPS has a lower generation-stage latency (1.15s) than Standard RAG (1.39s) and Pipe-style RAG (1.45s). Generating multiple candidates still increases aggregate computation, as analyzed in Appendix D. Effect of Self-consistency selection.In the evaluated training-free Speculative RAG configuration, a Mistral-7B drafter generates answers and rationales, and a Mixtral-8×7B verifier scores the candidates. SPS instead uses an embedding model and similarity computation for semantic-consistency selection. Its lower generation-stage latency (1.15s versus 2.99s) is consistent with this lighter selection mechanism and the avoidance of additional rationale generation. The reported difference reflects both selection overhead and the method-specific generation workflows.

## 188 PDF p. 12: 3.7 Comprehensive Comparison (ac4474bada53fe97:p12:188:534ad540db69)
3.7 Comprehensive Comparison We present a comprehensive comparison of different RAG methods across four key dimensions: training requirement, GPU memory usage, inference latency, and answer accuracy. We adopt the same model configurations as used in the latency analysis. For latency and accuracy, we report the average values across

## 189 PDF p. 12: 3.7 Comprehensive Comparison (ac4474bada53fe97:p12:189:762bb011c38c)
four datasets shared by all methods: TriviaQA, PopQA, PubHealth, and ARC-Challenge. As shown in Table 4,

## 190 PDF p. 12: 3.7 Comprehensive Comparison (ac4474bada53fe97:p12:190:29b30796d277)
our SPS method achieves a strong balance among all evaluated dimensions.Without any additional training, SPS improves accuracy by54%over Standard RAG and57%over Pipe-style RAG while maintaining nearly the same latency. Compared with the training-free Speculative RAG, SPS achieves a57%reduction in latency together with a33%accuracy gain when Speculative RAG uses a Mixtral-8×7B verifier, and a19%latency reduction together with a43%accuracy gain when it uses a Mistral-7B verifier. Compared with DRAGIN, FLARE-direct, and RaLMSpec, SPS improves mean accuracy by 17.76, 15.81, and 19.65 percentage points, respectively, while reducing mean latency by approximately 50–53%. Moreover, our training-free approach reaches96%of the performance of the fine-tuning-based Self-RAG, which incurs substantially higher latency.

## 191 PDF p. 12: 3.7 Comprehensive Comparison (ac4474bada53fe97:p12:191:a939db5e5754)
Table 4: Comprehensive comparison of different RAG methods. Latency and accuracy are averaged over

## 192 PDF p. 12: 3.7 Comprehensive Comparison (ac4474bada53fe97:p12:192:38f1c3cb6efc)
PopQA, TriviaQA, PubHealth, and ARC-Challenge. RAG Method Training Latency (s) acc (%) Self-RAGMistral-7B Yes 8.58 66.22 Spec.RAGMixtral-8×7B,Mistral-7B No 12.44 47.92 Spec.RAGMistral-7B,Mistral-7B No 6.59 44.42 Standard RAGMistral-7B No 5.31 41.22 Pipe-Style RAGMistral-7B No 5.61 40.53 DRAGINMistral-7B No 11.27 45.83 FLARE-directMistral-7B No 11.36 47.78 RaLMSpecMistral-7B No 10.83 43.94 SPSMistral-7B No 5.35 63.59 4 Related Works

## 193 PDF p. 12: 4.1 Retrieval Augmented Generation (ac4474bada53fe97:p12:193:cd1bbc04cbce)
4.1 Retrieval Augmented Generation Retrieval-Augmented Generation (RAG) enhances generation quality by retrieving external documents as context, mitigating factual errors and knowledge staleness (Yu et al., 2025; Fan et al., 2024; Li et al., 2025; Gupta et al., 2024). It has demonstrated strong effectiveness in grounding language models with timely and

## 194 PDF p. 13: 4.1 Retrieval Augmented Generation (ac4474bada53fe97:p13:194:658c2cf0657c)
domain-specific information across diverse domains, including legal reasoning (Barron et al., 2025), medical decision support (Zhao et al., 2025), and enterprise knowledge management (Packowski et al., 2024). To further improve RAG, a growing line of work explores training or tuning LLMs to better integrate retrieval into generation. Self-RAG (Asai et al., 2024) introduces reflection tokens and trains the model to decide when to retrieve additional information. SAIL (Luo et al., 2023) fine-tunes LLMs on large-scale web data to improve filtering of irrelevant content and prioritization of useful evidence. Corrective RAG (CRAG) (Yan et al., 2024) employs a lightweight retrieval evaluator to refine retrieved documents. Toolformer trains LLMs to invoke external APIs, such as search engines, at appropriate times (Schick et al., 2023). Another line of work performs dynamic retrieval during generation without additional training. FLARE (Jiang et al., 2023b) predicts the upcoming sentence and, when it contains low-confidence tokens, uses it as a query to retrieve documents and regenerate the sentence. DRAGIN (Su et al., 2024) decides when to retrieve based on the model’s real-time information needs and formulates queries from the tokens the model attends to. While these methods achieve strong gains in accuracy, they primarily focus on correctness, leaving efficiency aspects such as latency and computational overhead underexplored.

## 195 PDF p. 13: 4.1 Retrieval Augmented Generation (ac4474bada53fe97:p13:195:3e939f570349)
Accelerating RAG has emerged as an active research direction. Jiang et al. (2024) propose PipeRAG, which parallelizes retrieval and generation via stale-query prefetching and flexible retrieval intervals. However, it is built on the RETRO encoder–decoder framework (Borgeaud et al., 2021), requiring a jointly trained architecture and thus not directly applicable to LLM-based RAG. It also requires additional training and cannot leverage the zero-shot and in-context capabilities of modern decoder-only LLMs. Wang et al. (2024) introduce Speculative RAG, which accelerates generation by drafting candidates with a small model and verifying them with a larger model. Zhang et al. (2024) propose RaLMSpec, which accelerates iterative RAG by speculatively retrieving documents from a local cache and verifying them with batched retrieval, preserving the outputs of the original iterative RAG; it therefore reduces retrieval overhead but does not improve answer quality. Nevertheless, most existing approaches either are not LLM-based or rely on task-specific training, incurring substantial computational cost and potential data bias (Wei et al., 2025). In contrast, SPS is training-free and plug-and-play, keeping the underlying model frozen. By parallelizing retrieval and inference during staged retrieval, it avoids frequent inference stalls and significantly reduces latency.

## 196 PDF p. 13: 4.2 Speculative Decoding (ac4474bada53fe97:p13:196:6cd6edfefa3b)
4.2 Speculative Decoding The goal of Speculative Decoding (Stern et al., 2018; Leviathan et al., 2023; Chen et al., 2023a; Xia et al., 2024) is to accelerate LLM inference through a draft-and-verify process. It first uses a smaller draft model to generate multiple future tokens, followed by a larger verification model that evaluates these draft tokens in parallel. The draft model can either be a smaller version from the same series as the verification model (Leviathan et al., 2023; Chen et al., 2023a) or identical to the verification model (Cai et al., 2024). Our method extends the draft-and-verify paradigm from token-level drafting to text chunk-level drafting. Additionally, we design a verification strategy tailored to our system, which leverages the idea of self-consistency to verify candidate answers based solely on their semantic properties, without relying on a larger verification model. 5 Limitation One-chunk evidence delay.SPS introduces a one-chunk evidence delay to enable retrieval–generation over- lap, incorporating newly retrieved documents in the following chunk. This design trades immediate evidence updates for parallel execution. The corresponding synchronous comparison is reported in Appendix A.4. Computational trade-off.SPS uses higher concurrency and additional computation to achieve the observed improvements in latency and answer quality. This resource trade-off is reflected in the memory and computational overhead analyses in Appendices B and D.

## 197 PDF p. 13: 4.2 Speculative Decoding (ac4474bada53fe97:p13:197:ade1006d164b)
Evidence coverage.Each candidate sees only a subset of the retrieved documents, so a document containing decisive evidence may be absent from some candidate contexts. Multi-perspective sampling encourages evidence diversity across candidates but does not guarantee evidence coverage or factual correctness.

## 198 PDF p. 14: 4.2 Speculative Decoding (ac4474bada53fe97:p14:198:de3c7c4dc3af)
Model and retrieval dependencies.SPS depends on the underlying generator’s capabilities and the accuracy of the initially retrieved information. These dependencies are shared with other RAG methods and remain important factors in overall answer quality. 6 Conclusion This work introduces Staged Parallel Speculation (SPS), a training-free retrieval-augmented generation (RAG) framework designed to balance answer accuracy and inference latency. By integrating staged retrieval, parallel draft generation, and a self-consistency–based selection mechanism, SPS mitigates the sequential bottlenecks inherent in conventional RAG pipelines while preserving strong answer quality. Extensive experiments across multiple benchmarks demonstrate that SPS achieves a compelling trade-off between efficiency and performance, consistently outperforming training-free baselines while remaining competitive with fine-tuning–based methods. SPS is designed for longer, multi-aspect questions, such as comparing several entities or synthesizing evidence from multiple sources, where retrieval needs evolve during generation. For simple factual lookups, Standard RAG with an appropriate, up-to-date source can be sufficient; routing such queries to Standard RAG and adaptively stopping additional stages once an adequate answer is available are natural extensions. Overall, SPS establishes a practical and scalable paradigm for RAG system design,

## 199 PDF p. 14: 4.2 Speculative Decoding (ac4474bada53fe97:p14:199:01b3362ea396)
offering an attractive solution for real-world deployments under stringent latency constraints. Broader Impact Statement This paper presents work whose primary goal is to advance the field of machine learning by improving the efficiency and practicality of retrieval-augmented generation systems. Our proposed method focuses on reducing inference latency without requiring additional training or model modification, which may benefit real- world deployments of large language models under resource and latency constraints. While such improvements can broadly support applications in information access and decision support, we do not identify any specific negative societal impacts uniquely arising from this work beyond those commonly associated with large language models. Acknowledgments We thank the anonymous reviewers and the Action Editor for their constructive feedback, which helped improve this paper. This work was supported in part by the U.S. National Science Foundation (NSF) through grants 2313110 and 2132700.
