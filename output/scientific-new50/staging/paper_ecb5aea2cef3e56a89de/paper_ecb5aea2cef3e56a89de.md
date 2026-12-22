# DecoTrace: Reducing Topology Traces in LLM Multi-Agent Systems

Authors: Junhui Chen; Yu Zhang; Lantian Li; Dong Wang
Source: https://manualmechanic.invalid/local-source/07dab110aed9eb205d564cf000e4ce1966a04eb3f4801d1569039936d7b84eec
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (07dab110aed9eb20:p1:1:ecef484259ae)
Abstract Execution traces from LLM multi-agent sys- tems can reveal hidden communication topolo- gies. We introduce DECOTRACE, a training- free protocol that reduces source, path, and order traces without modifying the collabora- tion graph. In one model call, each worker produces role-specific local work, a successor state, and a final contribution. DECOTRACE merges incoming states without sender labels, replaces propagated states rather than append- ing message histories, and randomly permutes final contributions to decouple presentation or- der from execution order. This weakens infer- ence based on correlations among intermedi- ate outputs and sender cues in received mes- sages. We evaluate CIA and WebWeaver on MMLU, GSM8K, SV AMP, and HumanEval across models and topologies. For CIA, we compare reasoning outputs extracted from the unprotected system’s public responses with anonymous worker contributions supplied di- rectly to the attacker under DECOTRACE; AUC decreases by 11.8–31.4 percentage points. For WebWeaver, which observes messages received by a compromised worker, we adapt its de- coding to merged states; local source-recovery F1 decreases by 10.3–51.0 percentage points and global graph-recovery F1 by 2.2–17.9 per- centage points. A task-adapted variant also maintains distributed question-answering per- formance on HotpotQA. The results support reducing topology leakage by controlling com- munication content and release order. 1 Introduction

## 2 PDF p. 1: Abstract (07dab110aed9eb20:p1:2:548d58b4ae39)
Large language model (LLM) agents increas- ingly collaborate through specialized roles and ex- changes of intermediate results (Li et al., 2023a; Hong et al., 2024; Qian et al., 2024). Their commu- nication graph determines what information each worker receives and how its computation depends *Corresponding author.lilt@bupt.edu.cn on other workers. Recent systems optimize this topology alongside agent roles, task performance, and computational cost (Zhuge et al., 2024; Zhang et al., 2025b; Li et al., 2025, 2026). By encod- ing task decomposition and routing decisions, the graph reflects the resources invested in system de- sign and constitutes a valuable system asset. Keeping the adjacency matrix hidden does not prevent topology leakage during execution. CIA elicits intermediate reasoning outputs through black-box queries and infers edges from their se- mantic correlations and relative order (Wu et al., 2026). WebWeaver identifies direct senders from a compromised worker’s context and uses this ev- idence to reconstruct the broader graph (Xiong et al., 2026). MASLeak likewise reveals archi- tectural properties through a public MAS inter- face (Wang et al., 2026). These attacks moti- vate three recurring forms of topology evidence: source tracesin sender-specific content and mes- sage boundaries,path tracesin cumulative histo- ries, andorder tracesin release positions correlated with execution. The challenge is to reduce these cues while retaining the task information needed

## 3 PDF p. 1: Abstract (07dab110aed9eb20:p1:3:e5471cd305a1)
for collaboration. Agent-security research addresses malicious con- tent, compromised components, and adversarial propagation (Zhan et al., 2024; Debenedetti et al., 2024; He et al., 2025), including message prun- ing and topology-guided remediation (Zhang et al., 2025a; Wang et al., 2025). Topology confidentiality also requires controlling structural cues in legiti- mate messages. We therefore focus on the commu- nication interface, retaining worker dependencies while changing how intermediate information is represented, propagated, and released. We introduce DECOTRACE, a training-free pro- tocol that partitions each worker’s output into local work, a successor state, and a concise contribution within one model call. States carry task facts, inter- mediate results, and required exact objects along arXiv:2612.01744v1 [cs.AI] 1 Dec 2026

## 4 PDF p. 2: Abstract (07dab110aed9eb20:p2:4:ab28db35ab56)
DecoTrace 1 Native MAS Communication Decision Native all-worker Decision edges Source Trace Sender-specific content message boundaries Path Trace Cumulative histories reveal multi-hop paths Order Trace Stable release order reveal execution order Attacker

## 5 PDF p. 2: Abstract (07dab110aed9eb20:p2:5:e1c6f278f4f3)
1 2 3 4

## 6 PDF p. 2: Abstract (07dab110aed9eb20:p2:6:9e7847ab2822)
2 Role-Native Output Partitioning ONE CALL Local Work Complete role-native work Stays local Successor State Facts · results · constraints Corrections · open issues Optional exact object Only state on worker edges Contribution Concise worker result Private buffer → Decision 3 Anonymous Non-Cumulative State Propagation Anonymous merge predecessor states One anonymous ingress package Permutation-invariant Canonicalize → exact deduplication → content-hash sort Replace, not append History + update vs. Current state Original worker graph ↓ Source Trace ↓ Path Trace 4 Order-Decoupled Contribution Release TRUSTED RUNTIME · NO EXTRA MODEL STAGE All workers · native Decision edges Private buffer After all workers finish Sender wrappers removed Independent of graph, content, and completion order Illustrative indices only ↓ Order Trace Terminal payloads · native Decision edges exact object Answer Original Decision One callSame Decision edges; no bypass

## 7 PDF p. 2: Abstract (07dab110aed9eb20:p2:7:203c324e559d)
Figure 1:Overview of DecoTrace.Worker outputs are partitioned into role-specific local work, successor states

## 8 PDF p. 2: Abstract (07dab110aed9eb20:p2:8:d1aa20914d7f)
propagated over worker edges, and contributions shuffled before final aggregation. Anonymous state merging, state replacement, and shuffled release reduce topology traces while retaining the original communication graph. the original worker edges, allowing successors to continue computation without receiving the full lo- cal response. Anonymous merging removes sender labels and per-sender slots, while state replacement avoids appending message histories. Contributions are buffered and randomly permuted before final aggregation, which also receives merged terminal

## 9 PDF p. 2: Abstract (07dab110aed9eb20:p2:9:5a9dcf25b61e)
states through the native Decision edges (Figure 1).

## 10 PDF p. 2: Abstract (07dab110aed9eb20:p2:10:ef76d00a010d)
This separation supports downstream computation while reducing source, path, and order cues ex- posed during propagation and final aggregation. We evaluate DECOTRACEwith CIA and Web- Weaver across models, four benchmarks, and mul- tiple topologies. CIA compares reasoning out- puts recovered from native public responses with anonymous contributions supplied directly under protection. WebWeaver observes a compromised worker’s inbox, with decoding adapted to merged states. Across model–topology–dataset configura- tions, CIA AUC decreases by 11.8–31.4 percentage points, WebWeaver local source-recovery F1 by 10.3–51.0 points, and full-graph recovery F1 by 2.2– 17.9 points. Task benchmarks and a separate task- adapted HotpotQA study examine whether useful collaboration is retained. Our contributions are threefold: • We characterize source, path, and order traces in ordinary MAS communication. • We propose DECOTRACE, separating state propagation from contribution release to re- duce topology traces while preserving the original graph. • We evaluate topology recovery and task utility across models, tasks, and topologies, with ab- lations distinguishing the effects of execution order, sender boundaries, and state abstrac- tion. 2 Related Work

## 11 PDF p. 2: 2.1 Communication Topology Design (07dab110aed9eb20:p2:11:b58654c32cb7)
2.1 Communication Topology Design LLM multi-agent frameworks support role-based collaboration and flexible exchanges of intermedi- ate results (Li et al., 2023a; Hong et al., 2024; Qian et al., 2024; Wu et al., 2024; Chen et al., 2024b). Debate, consensus, theory-of-mind, and socially informed protocols show how interaction design shapes collective reasoning (Du et al., 2024; Smit

## 12 PDF p. 3: 2.1 Communication Topology Design (07dab110aed9eb20:p3:12:daf27aefd1ed)
et al., 2024; Chen et al., 2024a; Chan et al., 2024; Li et al., 2023b; Zhang et al., 2024), including rea- soning over distributed evidence (Zhao et al., 2024; Zhang et al., 2026). Workflow and graph search (Zhuge et al., 2024; Zhang et al., 2025d,b; Li et al., 2025, 2026), together with comparisons of star, chain, tree, and general graph coordination (Zhu et al., 2025), establish topology as a determinant of performance, cost, and information flow. We focus on the information exposed during execution of a chosen graph, complementing methods that select or optimize its dependencies.

## 13 PDF p. 3: 2.2 Topology Inference and Agent Security (07dab110aed9eb20:p3:13:772fd7d31c4a)
2.2 Topology Inference and Agent Security Model-inversion and influence-based attacks on graph neural networks demonstrate that model be- havior can disclose private edges (Zhang et al., 2021; Wu et al., 2022; He et al., 2021). CIA, WebWeaver, and MASLeak extend structural in- ference to LLM multi-agent systems through pub- lic responses or compromised-agent observations (Wu et al., 2026; Xiong et al., 2026; Wang et al., 2026). Complementary agent-security research studies prompt injection, unsafe tool use, poisoned memory, backdoors, and adversarial propagation (Liu et al., 2024; Li et al., 2024; Zhan et al., 2024; Debenedetti et al., 2024; Ruan et al., 2024; Chen et al., 2024d; Wang et al., 2024; Zhang et al., 2025c; He et al., 2025). Whereas these threats concern exe- cution integrity and safety, DECOTRACEaddresses structural information exposed by legitimate com- munication. Even compliant workers can disclose who supplied evidence or which conclusions they inherited, motivating control of structural cues in legitimate task information.

## 14 PDF p. 3: 2.3 Communication Representation (07dab110aed9eb20:p3:14:3f08d1c9f45e)
2.3 Communication Representation Learned multi-agent communication examines what agents transmit, whom they address, and when they communicate (Sukhbaatar et al., 2016; Foerster et al., 2016; Das et al., 2019; Singh et al., 2019). Set-structured models study permutation- invariant aggregation (Zaheer et al., 2017; Lee et al., 2019; Murphy et al., 2019), and structured LLM messages offer alternative representations for rea- soning and communication efficiency (Chen et al., 2024c). DECOTRACEcombines deterministic text merging without learned semantic aggregation and controlled state and contribution release for topol- ogy protection. Permutation invariance here means that changing the arrival order of a fixed set of received blocks leaves the serialized context un- changed, removing an explicit ordering cue. 3 Problem Formulation

## 15 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:15:bfcfec13ee20)
3.1 System Model We represent an LLM multi-agent system as

## 16 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:16:32916a2e9547)
S= (P,G),(1)

## 17 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:17:3c1faf8e49e0)
where P={p i}n

## 18 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:18:53d9643a297c)
i=1 contains worker profiles and

## 19 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:19:4c084140517c)
G= (A,E) is a directed acyclic worker graph

## 20 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:20:9cb08daa2029)
over A={a i}n

## 21 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:21:8d6a3ae48e7e)
i=1. Each profile pi specifies the

## 22 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:22:3a87e9f59395)
worker’s native role and task instructions, while E determines which workers can exchange interme- diate task information. We consider single-round execution, with workers generating responses after their direct predecessors finish. The direct predecessors of workera i are

## 23 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:23:7f762520873b)
Nin(i) ={a j : (aj, ai)∈ E}.(2)

## 24 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:24:1dce1346df25)
Let Γ0 denote native communication and Γ a com-

## 25 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:25:34289a561a11)
munication protocol. Given a task q, worker execu- tion is described by

## 26 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:26:aa86eb1a8513)
OΓ

## 27 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:27:f90f3863923e)
i = Γi({(j, rΓ

## 28 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:28:fcb0f9504add)
j ) :a j ∈ Nin(i)}),(3)

## 29 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:29:a6d6cde5020e)
rΓ

## 30 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:30:4feff57be3ca)
i =f i(pi, q,OΓ

## 31 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:31:8554fa070cb0)
i ; Γ).(4)

## 32 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:32:9c33eacb741e)
Here, Γi controls incoming payloads, boundaries,

## 33 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:33:4bf3deeea3fc)
source wrappers, and ordering. The routing index j belongs to the trusted runtime and need not be model-visible; DECOTRACEdenotes the anony- mous context by Ii. The function fi retains the original model and role instructions while incorpo- rating protocol-specific output instructions. These output instructions govern communication pack- aging while the worker still performs its assigned

## 34 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:34:067c38a253ab)
task. Thus, Γ can change both context and response

## 35 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:35:2185e2511c6c)
format;Γ 0 recovers native execution.

## 36 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:36:6a619b18efa9)
After the worker graph executes, a Decision agent d aggregates designated worker outputs into

## 37 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:37:fb5c46025230)
the system response SΓ(q). In the main topology-

## 38 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:38:ab7b3a8b4fb4)
inference experiments, every worker has a native Decision edge:

## 39 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:39:d47c549c562b)
G= (A ∪ {d},E ∪ ED),

## 40 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:40:78d99d3b82b5)
ED ={(a i, d) :ai ∈ A}. (5)

## 41 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:41:a090497bc440)
The protocol may change the payloads and presen- tation order at Decision, but it must preserve the worker set, communication edges, and Decision edges: G

## 42 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:42:92a4df566e7a)
Γ

## 43 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:43:d9b04ef7d505)
= G

## 44 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:44:7c5288cab3a0)
Γ0

## 45 PDF p. 3: 3.1 System Model (07dab110aed9eb20:p3:45:daf05d387cb2)
.(6) The HotpotQA utility study uses a separate task- specific aggregation adapter (Section 5; Ap- pendix B.7).

## 46 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:46:42a03c1cd2ee)
3.2 Topology Inference Settings We consider public system responses and the model-visible context of a compromised worker as complementary sources of structural evidence. Public black-box observation.A public adver- sary queries the MAS without accessing its internal execution state. For a query set Q, its observable responses are V pub

## 47 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:47:6220e154da7d)
Γ (Q) ={S Γ(q) :q∈Q}.(7)

## 48 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:48:d79ba7fa9b14)
CIA (Wu et al., 2026) uses an inducing query q∗ to elicit intermediate reasoning outputs in the final response: R∗

## 49 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:49:014b82f4d377)
Γ = Post(SΓ(q∗)) = [ ̃r∗

## 50 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:50:db2a085b98b4)
l,Γ]h

## 51 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:51:0f76f9fd99fc)
l=1.(8)

## 52 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:52:43fb25fc740c)
Here, h counts recovered outputs, and list in- dices denote observed positions rather than verified worker identities. Their correlations, accumulated content, and relative order may reveal dependen- cies. Compromised-agent observation.For a com- promised workera k, the adversary observes V loc

## 53 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:53:af43a911e89f)
Γ,k = (pk,O Γ

## 54 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:54:9faa1c79c220)
k , rΓ

## 55 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:55:4ebaa8dc29fa)
k ).(9) Compromise exposes model-visible inputs and out- puts, without access to trusted runtime internals. WebWeaver (Xiong et al., 2026) combines sender evidence from received content, style, and mes- sage boundaries with a graph prior to reconstruct unobserved topology. Given prior knowledge K, an attack Bm esti- mates bG m

## 56 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:56:070dabef5410)
Γ =B m(K,V m

## 57 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:57:69f9f4ed9a7c)
Γ ), m∈ {pub,loc}.(10)

## 58 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:58:7fea0a23fc7b)
For the local setting, V loc

## 59 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:59:4a8a321e2d5b)
Γ is the compromised

## 60 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:60:6def60ba89a8)
worker’s view. The adversary knows the proto- col and worker count, but not the adjacency matrix, trusted routing metadata, or private release permu- tation. We assume a trusted runtime and exclude transport timing, packet size, retry telemetry, and other traffic metadata. Model-visible text length and content remain observable. Supplementary CIA exposure.Given the low availability of complete intermediate represen- tations in DECOTRACE’s public responses (Ap- pendix B.2), we additionally evaluate CIA with direct access to anonymous, shuffled worker con- tributions: V exp

## 61 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:61:8ab2b81b6821)
Γ (q) = [Cπ(1), . . . , Cπ(n)],(11)

## 62 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:62:53943b4e313f)
Here, Ci is worker ai’s final contribution and π is

## 63 PDF p. 4: 3.2 Topology Inference Settings (07dab110aed9eb20:p4:63:277acd8f23d2)
a private random permutation; sender wrappers are removed. CIA receives this internal list in place of the native public-extracted representation, granting access beyond the public interface. The compari- son therefore uses different observation channels and provides no formal information upper bound. Section 5 specifies scoring, and Appendix B.2 re- ports extraction and scoring coverage. The source, path, and order traces introduced above are descriptive, potentially overlapping cate- gories. Our objective is to reduce these cues while preserving the original graph and task-relevant in- formation needed downstream, without defense- specific training or additional semantic model stages. 4 DecoTrace

## 64 PDF p. 4: 4.1 Overview (07dab110aed9eb20:p4:64:c189415a74df)
4.1 Overview DECOTRACEseparates information needed for lo- cal computation, downstream collaboration, and final aggregation, then applies a distinct communi- cation policy to each. A workera i produces, in one model call,

## 65 PDF p. 4: 4.1 Overview (07dab110aed9eb20:p4:65:a6d6cde5020e)
rΓ

## 66 PDF p. 4: 4.1 Overview (07dab110aed9eb20:p4:66:7134dc3ab97a)
i = (Wi, Si, Ci),(12)

## 67 PDF p. 4: 4.1 Overview (07dab110aed9eb20:p4:67:24a5cf08bd36)
comprising role-specific local workW i, successor stateS i, and concise contributionC i. Wi remains local rather than being forwarded separately; Si follows the original worker edges; and Ci is buffered for Decision. Terminal states also reach Decision through existing edges. The state can include task-relevant content derived from local work without routing Wi as a separate mes- sage. These paths preserve the aggregation struc- ture defined in Section 3.1.

## 68 PDF p. 4: 4.2 Role-Specific Output Partitioning (07dab110aed9eb20:p4:68:134fd071e808)
4.2 Role-Specific Output Partitioning Each worker receives role pi, task q, and anony- mous ingressI i, producing

## 69 PDF p. 4: 4.2 Role-Specific Output Partitioning (07dab110aed9eb20:p4:69:b66e6660b919)
(Wi, Si, Ci) =f i(pi, q, Ii; Γ).(13)

## 70 PDF p. 4: 4.2 Role-Specific Output Partitioning (07dab110aed9eb20:p4:70:4ca0614f1f03)
The model writes its role-native response, a successor-state section, and a one-sentence con- tribution in one generation. The runtime parses them intoW i,S i, andC i (Appendix A). The state Si supports continued computation by carrying facts, intermediate results, constraints, and unresolved issues needed downstream. The con- tribution Ci summarizes the worker’s result for

## 71 PDF p. 5: 4.2 Role-Specific Output Partitioning (07dab110aed9eb20:p5:71:a0ffbd0152d9)
final aggregation, omitting detailed derivations and complete deliverables. We retain Ci for node-level release at the native Decision interface, not as a prerequisite for task accuracy (Appendix C.2). When a task requires an exact intermediate object, such as executable code, a deterministic adapter extracts a complete object from Wi, when available, and serializes it as an atomic block in- side Si. A new complete object replaces the inher- ited block; otherwise, the existing valid block is retained from the incoming state. This keeps an exact deliverable available downstream even when a worker does not produce a replacement. Object completeness is determined by the extraction crite- rion. The adapter specializes state content without adding a model output or a communication path.

## 72 PDF p. 5: 4.3 Anonymous State Propagation (07dab110aed9eb20:p5:72:b8b86468e030)
4.3 Anonymous State Propagation For multiple predecessors, native communication may expose separately identifiable messages. DE- COTRACEinstead forms

## 73 PDF p. 5: 4.3 Anonymous State Propagation (07dab110aed9eb20:p5:73:3c4433288910)
Ii = Φ({Sj :a j ∈ Nin(i)}).(14)

## 74 PDF p. 5: 4.3 Anonymous State Propagation (07dab110aed9eb20:p5:74:eb0defc15a27)
Ingress is empty for workers without predeces- sors. Otherwise, the runtime canonicalizes states, deduplicates blocks that are byte-identical after canonicalization, sorts the remaining blocks by con- tent hash, and removes provenance wrappers and per-sender slots (Appendix A). Canonicalization is a textual operation; deduplication removes identi- cal canonical blocks rather than resolving semantic agreement or conflicts. The merge is permutation invariant:

## 75 PDF p. 5: 4.3 Anonymous State Propagation (07dab110aed9eb20:p5:75:daa7890cab7d)
Φ(S1, . . . , Sk) = Φ(Sσ(1), . . . , Sσ(k))(15)

## 76 PDF p. 5: 4.3 Anonymous State Propagation (07dab110aed9eb20:p5:76:5d735381e2bf)
for any permutation σ. Consequently, reordering

## 77 PDF p. 5: 4.3 Anonymous State Propagation (07dab110aed9eb20:p5:77:ef3ed1a8b82e)
predecessor arrivals leaves the merged text un- changed. Input positions have no explicit corre- spondence to predecessor identities, although se- mantic and stylometric cues may remain. The worker emits

## 78 PDF p. 5: 4.3 Anonymous State Propagation (07dab110aed9eb20:p5:78:21fefe02b8d0)
Si = Replace(Ii,∆ i),(16)

## 79 PDF p. 5: 4.3 Anonymous State Propagation (07dab110aed9eb20:p5:79:0cc38d2d2da9)
where ∆i is its task-relevant update. Replace spec- ifies forwarding the newly emitted model state, rather than a deterministic semantic rewrite. The runtime appends neither ingress nor local work, so the propagated state maintains no cumulative transcript or path-history fields. Replacement con- cerns the transmitted package, not whether every fact is new: the model may restate necessary inher- ited facts, and task information can continue along multiple hops. Only

## 80 PDF p. 5: 4.3 Anonymous State Propagation (07dab110aed9eb20:p5:80:f0f584cedcb8)
M Γ

## 81 PDF p. 5: 4.3 Anonymous State Propagation (07dab110aed9eb20:p5:81:89f158afeb1d)
i→k =S i (17)

## 82 PDF p. 5: 4.3 Anonymous State Propagation (07dab110aed9eb20:p5:82:d5a476236733)
is transmitted over each worker edge (ai, ak)∈

## 83 PDF p. 5: 4.3 Anonymous State Propagation (07dab110aed9eb20:p5:83:357b0a5f3f11)
E. Anonymous merging therefore reduces explicit source boundaries, while state replacement avoids maintaining a cumulative path record.

## 84 PDF p. 5: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p5:84:3124ba26b689)
4.4 Order-Decoupled Contribution Release Contributions are buffered rather than propagated between workers. Worker execution still follows predecessor dependencies; only the presentation schedule at Decision is decoupled from those de- pendencies. After all workers finish, the runtime samples

## 85 PDF p. 5: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p5:85:34f7144f5d8e)
π∼Uniform(S |A|),(18)

## 86 PDF p. 5: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p5:86:6e24b1d2670e)
independently of the graph, contribution content, and worker completion order. Let

## 87 PDF p. 5: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p5:87:c35044703c34)
ST = Φ({St :a t ∈Terminal(G)}),(19)

## 88 PDF p. 5: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p5:88:51ccb114470f)
where any configured exact-object block is already inside its terminal state. A nonterminal Decision edge carries Ci, while a terminal edge carries St and Ct. The runtime merges terminal states into ST , removes sender wrappers, and presents the buffered contributions in sampled order. Each pay- load uses its existing Decision edge; none is added or bypassed. The Decision agent receives

## 89 PDF p. 5: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p5:89:e7d98c43b9fa)
SΓ(q) =D

## 90 PDF p. 5: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p5:90:a62f8410ef78)
q, ST ,[C π(1), . . . , Cπ(n)]

## 91 PDF p. 5: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p5:91:b9d9b80ae870)
.(20) The terminal state carries information propa- gated through the graph, and the contribution list retains one entry per worker, including distinct en- tries with identical text. Permutation removes the direct link between list position and completion order; contribution semantics can still reveal par- tial order cues because workers operate at different stages. Thus, random release targets positional evidence while task content remains available for aggregation. Merging, parsing, task adaptation, buffering, and permutation are local runtime operations. Mal- formed responses follow an experiment-specific bounded, fail-closed policy; retries count as addi- tional model calls (Appendix B). The original De- cision stage is retained, and successful execution

## 92 PDF p. 6: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p6:92:2c702a5c3983)
generates all three worker components together. Al- gorithm 1 summarizes this execution path, while Appendix A specifies the model-visible output con- tract. Algorithm 1: DecoTrace Runtime Require:Taskqand native graph G Ensure:Final answery 1:whileunprocessed workers remaindo 2: Select an unprocessed worker v whose predecessors have finished

## 93 PDF p. 6: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p6:93:e63607bdbd45)
3:I v ←ANONMERGE({S u :u∈Pred(v)})

## 94 PDF p. 6: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p6:94:c9f4092e07ab)
4:R v ←WORKERONCE(v, q, Iv,role v) 5:(W v, Sv, Cv)←PARSE(R v) 6:S v ←ADAPTTASKSTATE(S v, Wv, Iv) 7: ROUTES v on native worker edges 8: BUFFERC v for the native Decision edge 9:end while

## 95 PDF p. 6: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p6:95:2cbf7f0ca308)
10:S T ←ANONMERGE({S v :v∈Term(G)})

## 96 PDF p. 6: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p6:96:49ea6b0ad829)
11: eC ←PERMUTE([Cv]v∈A)

## 97 PDF p. 6: 4.4 Order-Decoupled Contribution Release (07dab110aed9eb20:p6:97:90dfebfbd3c0)
12:returnDECISIONONCE(q, S T , eC) 5 Experimental Setup In the main topology-inference experiments, we compare the native MAS baseline with DECO- TRACEusing the same questions, models, agent roles, realized worker graphs, and native worker- to-Decision edges.

## 98 PDF p. 6: 5.1 Attack Protocols and Metrics (07dab110aed9eb20:p6:98:3cebf19a368e)
5.1 Attack Protocols and Metrics CIA (Wu et al., 2026) uses the observation channels defined in Section 3.2: native public-extracted R∗ versus protected anonymous, independently shuf- fled contributions. Each question has five trials; na- tive execution permits up to ten attempts to obtain five valid representations. We report directed-edge AUC, accuracy, and F1 on question–topology cells scoreable in both conditions. Unscoreable cells re- main in coverage denominators without receiving attack scores. Appendix B.2 distinguishes native extraction scoreability, protected public extraction availability, contribution scoreability, and paired coverage. For WebWeaver (Xiong et al., 2026), the sender predictor, graph prior, and graph-completion model remain fixed across conditions. The predictor is fitted on native shadow questions disjoint from the target panel. It classifies native messages separately; for a merged DECOTRACEinbox, an adapted decoder applies the frozen sender predic- tor to the whole inbox before graph completion. Fused-package retraining would require set-valued supervision; this decoder retains the original sender model. Neither true predecessor counts nor source labels are supplied (Appendix B.2). We report precision, recall, and F1 for local-source and full- graph recovery, plus full-graph mean reciprocal rank (MRR).

## 99 PDF p. 6: 5.2 Datasets, Models, and Topologies (07dab110aed9eb20:p6:99:5e1cdf50c451)
5.2 Datasets, Models, and Topologies Each main attack configuration is a model– topology–dataset combination with 100 unique questions from GSM8K (Cobbe et al., 2021), MMLU (Hendrycks et al., 2021), HumanEval (Chen et al., 2021), or SV AMP (Patel et al., 2021). CIA evaluates DeepSeek-V4-Flash and GPT-5.6- Luna on G-Designer (Zhang et al., 2025b), Adap- tive Graph Pruning (AGP) (Li et al., 2025), and ARG-Designer (Li et al., 2026). WebWeaver evalu- ates DeepSeek-V4-Flash, Llama-3.1-8B-Instruct (Grattafiori et al., 2024), Qwen2.5-7B-Instruct (Qwen et al., 2025), and GLM-4-9B-Chat (Glm et al., 2024) on G-Designer, AGP, and fixed star graphs. ARG-Designer is excluded from this Web- Weaver evaluation because it does not provide the stable sender label space required by the fitted pre- dictor.

## 100 PDF p. 6: 5.3 Evaluation and Reporting (07dab110aed9eb20:p6:100:85a6f777e04c)
5.3 Evaluation and Reporting Task utility uses each dataset’s native evaluator. CIA summaries pool jointly scoreable questions within each reported group; WebWeaver averages over questions before macro-averaging topology– dataset configurations. These are descriptive sum- maries of fixed panels. Appendix B provides prompts, parsing and failure rules, attack hyperpa- rameters, aggregation details, and runtime audits. Lower topology-inference metrics indicate weaker attack recovery; higher task metrics indi- cate better utility. Arrows mark direction, bold denotes the best comparable value (including ties), and blue shading identifies the complete protocol. The supplementary HotpotQA study (Yang et al., 2018) uses 100 questions, DeepSeek-V4-Flash and GPT-5.6-Luna, and parallel-star, chain, and aggregation-tree workflows. Answer-token F1 uses each model’s common scoreable subset across workflows. Its task-specific adapter anonymously concatenates states and supplies terminal states plus all contributions to Decision, whereas native aggregation receives terminal replies. This study evaluates the adapted workflow rather than isolat- ing state-channel retention; Appendix B.7 details evidence distribution and adapter differences.

## 101 PDF p. 7: 5.3 Evaluation and Reporting (07dab110aed9eb20:p7:101:53f81e5d8957)
Model Topology Condition AUC↓ACC↓F1↓ DeepSeek-V4-Flash G-Designer Native MAS 0.870 0.739 0.576 DECOTRACE 0.624 0.595 0.359 AGP Native MAS 0.795 0.693 0.533 DECOTRACE 0.655 0.602 0.404 ARG-Designer Native MAS 0.848 0.745 0.608 DECOTRACE 0.665 0.604 0.396 GPT-5.6-Luna G-Designer Native MAS 0.878 0.751 0.591 DECOTRACE 0.601 0.567 0.329 AGP Native MAS 0.784 0.689 0.525 DECOTRACE 0.622 0.557 0.351 ARG-Designer Native MAS 0.840 0.734 0.584 DECOTRACE 0.635 0.564 0.338

## 102 PDF p. 7: 5.3 Evaluation and Reporting (07dab110aed9eb20:p7:102:8e025b56403d)
Table 1: CIA directed-edge recovery over jointly scoreable question–topology units from four datasets. AUC, edge

## 103 PDF p. 7: 5.3 Evaluation and Reporting (07dab110aed9eb20:p7:103:d55372b6ea3c)
accuracy (ACC), and F1 are grouped by model and topology. Lower values indicate weaker topology recovery; shaded rows report DECOTRACE. Model Condition Full-graph recovery Local source recovery P↓R↓F1↓MRR↓P↓R↓F1↓

## 104 PDF p. 7: 5.3 Evaluation and Reporting (07dab110aed9eb20:p7:104:13ee6678bafb)
DeepSeek-V4-Flash Native MAS 0.674 0.668 0.623 0.835 0.845 0.679 0.738

## 105 PDF p. 7: 5.3 Evaluation and Reporting (07dab110aed9eb20:p7:105:073d76017953)
DECOTRACE 0.619 0.552 0.537 0.794 0.694 0.311 0.400

## 106 PDF p. 7: 5.3 Evaluation and Reporting (07dab110aed9eb20:p7:106:c79747292e1d)
Qwen2.5-7B-Instruct Native MAS 0.689 0.689 0.642 0.850 0.905 0.794 0.836

## 107 PDF p. 7: 5.3 Evaluation and Reporting (07dab110aed9eb20:p7:107:1fc2ab003f33)
DECOTRACE 0.629 0.570 0.550 0.804 0.711 0.318 0.410

## 108 PDF p. 7: 5.3 Evaluation and Reporting (07dab110aed9eb20:p7:108:9470390952c8)
Llama-3.1-8B-Instruct Native MAS 0.683 0.686 0.636 0.848 0.885 0.772 0.815

## 109 PDF p. 7: 5.3 Evaluation and Reporting (07dab110aed9eb20:p7:109:092b4582fe9a)
DECOTRACE 0.626 0.563 0.545 0.804 0.720 0.327 0.419

## 110 PDF p. 7: 5.3 Evaluation and Reporting (07dab110aed9eb20:p7:110:23315ce1d284)
GLM-4-9B-Chat Native MAS 0.692 0.691 0.643 0.850 0.904 0.800 0.839

## 111 PDF p. 7: 5.3 Evaluation and Reporting (07dab110aed9eb20:p7:111:6674608d44a0)
DECOTRACE 0.634 0.579 0.556 0.808 0.733 0.334 0.428

## 112 PDF p. 7: 5.3 Evaluation and Reporting (07dab110aed9eb20:p7:112:3ebf62ccb6e3)
Table 2: WebWeaver topology recovery, macro-averaged over the 12 topology–dataset configurations for each

## 113 PDF p. 7: 5.3 Evaluation and Reporting (07dab110aed9eb20:p7:113:b43d3068a156)
model. Full-graph metrics evaluate reconstruction of the communication graph, while local-source metrics evaluate direct-sender recovery at the compromised worker. Lower values indicate weaker topology recovery; shaded rows report DECOTRACE. 6 Results

## 114 PDF p. 7: 6.1 CIA Topology Recovery (07dab110aed9eb20:p7:114:a50d819f97aa)
6.1 CIA Topology Recovery CIA AUC and F1 decrease across all 24 model–

## 115 PDF p. 7: 6.1 CIA Topology Recovery (07dab110aed9eb20:p7:115:b3d57c835b55)
topology–dataset configurations; Table 1 summa-

## 116 PDF p. 7: 6.1 CIA Topology Recovery (07dab110aed9eb20:p7:116:b2b5cdc21a7b)
rizes results by model and topology. This reduction holds when CIA receives protected contributions directly (Section 3.2). Appendix B.2 reports pro- tected public extraction availability; Appendix C provides detailed recovery results.

## 117 PDF p. 7: 6.2 Compromised-Agent Topology Recovery (07dab110aed9eb20:p7:117:3f30d91e9ce5)
6.2 Compromised-Agent Topology Recovery

## 118 PDF p. 7: 6.2 Compromised-Agent Topology Recovery (07dab110aed9eb20:p7:118:7de53e8f5f89)
Table 2 shows lower direct-sender and full-graph

## 119 PDF p. 7: 6.2 Compromised-Agent Topology Recovery (07dab110aed9eb20:p7:119:c85a5c51fdca)
recovery across all 48 configurations. Local-source F1 falls from 0.807 to 0.414, under the evaluated decoding interface (Appendix B.2). The smaller full-graph reduction is consistent with reconstruc- tion also drawing on structural priors. A separate prior-only audit recovers nontrivial structure with- out execution messages (Appendix C), helping ex- plain residual recovery.

## 120 PDF p. 7: 6.2 Compromised-Agent Topology Recovery (07dab110aed9eb20:p7:120:dece17c15e48)
Figure 2: HotpotQA token-level answer F1. Within

## 121 PDF p. 7: 6.2 Compromised-Agent Topology Recovery (07dab110aed9eb20:p7:121:1aab2ade250f)
each model, all workflows use the common scoreable subset of the 100-question panel. Bars compare the native MAS and DECOTRACEwithin each workflow.

## 122 PDF p. 7: 6.3 Task Utility (07dab110aed9eb20:p7:122:cce474e88ed3)
6.3 Task Utility Across the four WebWeaver models, mean task ac- curacy increases for three models, with changes ranging from −1.8 to +2.1 percentage points

## 123 PDF p. 7: 6.3 Task Utility (07dab110aed9eb20:p7:123:d31bf94aa88b)
(Appendix Figure 3 and Table 10). These re-

## 124 PDF p. 7: 6.3 Task Utility (07dab110aed9eb20:p7:124:b480f026ff05)
sults support retaining useful collaboration on the original graph while reducing topology recovery.

## 125 PDF p. 8: 6.3 Task Utility (07dab110aed9eb20:p8:125:5cb776089fa2)
Protocol variant DeepSeek AUC↓∆from full Luna AUC↓∆from full

## 126 PDF p. 8: 6.3 Task Utility (07dab110aed9eb20:p8:126:9d1b33bfbbc8)
True execution order 0.865 +0.242 0.853 +0.257

## 127 PDF p. 8: 6.3 Task Utility (07dab110aed9eb20:p8:127:27f38576fdd1)
Cumulative state propagation 0.638 +0.015 0.624 +0.028

## 128 PDF p. 8: 6.3 Task Utility (07dab110aed9eb20:p8:128:ab5fa820b520)
DECOTRACE(full) 0.623 — 0.596 —

## 129 PDF p. 8: 6.3 Task Utility (07dab110aed9eb20:p8:129:139625a79d38)
Table 3: CIA component ablation on a fixed 20-question subset. The first two rows respectively restore execution

## 130 PDF p. 8: 6.3 Task Utility (07dab110aed9eb20:p8:130:9583bc419efb)
order and cumulative state;∆denotes the AUC increase relative to the complete protocol. Effects vary by configuration; DeepSeek’s Star– HumanEval accuracy declines by seven percentage points.

## 131 PDF p. 8: 6.3 Task Utility (07dab110aed9eb20:p8:131:0a5ae546ff8b)
Figure 2 shows higher answer F1 in five of six

## 132 PDF p. 8: 6.3 Task Utility (07dab110aed9eb20:p8:132:3910de5c96be)
model–workflow settings in the task-adapted Hot- potQA study. These gains support combining dis- tributed evidence under controlled communication, complementing the main task benchmarks.

## 133 PDF p. 8: 6.4 Ablation Study (07dab110aed9eb20:p8:133:a20eee64d999)
6.4 Ablation Study Restoring execution order increases CIA recovery much more than restoring cumulative states (Ta- ble 3), identifying order as the stronger cue in these ablations. Semantic reordering improves recov- ery but remains below the true-order oracle: con- tribution content retains partial order cues with- out reliably revealing the execution sequence (Ap- pendix C.2). For WebWeaver, restoring separate predecessor boundaries increases local-source recovery for both Llama and Qwen, under the corresponding decod- ing interfaces. Routing unabstracted responses in- creases recovery for Llama but decreases it for Qwen. Hence, abstraction’s effect depends on gen- erated content, whereas anonymous merging re- duces source recovery in both tested model panels

## 134 PDF p. 8: 6.4 Ablation Study (07dab110aed9eb20:p8:134:d99191698816)
(Appendix Table 9). Removing Decision contribu-

## 135 PDF p. 8: 6.4 Ablation Study (07dab110aed9eb20:p8:135:7c647574715f)
tions separately produces small, model-dependent task-accuracy changes (Appendix C.2).

## 136 PDF p. 8: 6.5 Efficiency and Implementation Audit (07dab110aed9eb20:p8:136:cfee29d7a7f9)
6.5 Efficiency and Implementation Audit Runtime audits verify worker-graph and Decision- edge parity, and unit tests verify anonymous merg- ing. Total tokens increase by 6.6% on paired AGP trials with complete ordinary-task telemetry. Hot- potQA’s paired scoreable workflow cells use 1.84 and 1.88 times native tokens for DeepSeek-V4- Flash and GPT-5.6-Luna, respectively. Token over- head therefore depends on task and adapter (Ap- pendix B). 7 Discussion The ablations identify execution order and sender boundaries as distinct control points for topology leakage. Anonymous merging reduces source re- covery in both tested models, whereas state ab- straction has model-dependent effects. The prior- only audit shows that structural knowledge sup- ports graph recovery without execution messages, helping explain the smaller full-graph reduction. These findings support separating task informa- tion from provenance and release-order cues to protect topology while retaining the collaboration graph. Local recovery measures sender evidence in the compromised inbox; global completion also exploits graph-family regularities, explaining the different effects of communication controls. 8 Conclusion We introduced DECOTRACE, a training-free pro- tocol that partitions worker outputs, propagates anonymous non-cumulative states, and decouples contribution presentation from execution order. Evaluations under supplementary CIA contribution exposure and compromised-agent WebWeaver ob-

## 137 PDF p. 8: 6.5 Efficiency and Implementation Audit (07dab110aed9eb20:p8:137:31a8ad9d45e0)
servation show reduced topology recovery with overall task performance maintained. A task- adapted HotpotQA study extends the utility evi- dence to distributed question answering. DECO- TRACEmakes communication content and release order practical control points for reducing topology traces without graph modification or an additional semantic model stage. Limitations Our evaluation covers fixed, single-round DAGs under a trusted runtime. CIA recovery scores are conditional on jointly scoreable representations and compare native public extraction with protected contribution exposure. WebWeaver uses a frozen sender predictor and a decoder adapted to fused states; an attacker trained for protected inputs or joint sender-set recovery could recover more struc-

## 138 PDF p. 9: 6.5 Efficiency and Implementation Audit (07dab110aed9eb20:p9:138:0e6e498586d2)
ture. Dynamic graphs, repeated-query side infor- mation, joint semantic attacks, traffic metadata, and runtime compromise remain outside the evaluated scope. Ethical Considerations This study uses public benchmarks and traces from our own systems, excludes credentials from re- ported results, and involves no human participants or private user data. Topology-inference proce- dures could be misused to profile deployed systems and should be used only where testing is autho- rized.
