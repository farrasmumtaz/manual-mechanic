# HierarchicalRCA: A Multi-Agent Framework for Joint Root-Cause Diagnosis and Fault Propagation Reconstruction

Authors: Jingwei Ye; Zhiping Li; Ge Chu; Chenbin Su; Chunbo Liu; Zhi Wang; Zhaojun Gu
Source: https://manualmechanic.invalid/local-source/3895c71fdd8187c2c7ed674fc6a33193e957dd8b700a58bfdfc1d2bb919c2542
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (3895c71fdd8187c2:p1:1:baedb1bbed8a)
HierarchicalRCA: A Multi-Agent Framework for Joint Root-Cause Diagnosis and Fault Propagation Reconstruction JINGWEI YE,Nankai University, China ZHI WANG*,Nankai University, China ZHIPING LI,Civil Aviation University of China, China GE CHU,Runjian Co., Ltd., China CHENBIN SU,Nankai University, China CHUNBO LIU,Civil Aviation University of China, China ZHAOJUN GU,Civil Aviation University of China, China A fault in one microservice can delay requests and disrupt jobs across several other services. Identifying the faulty service alone leaves operators to determine which symptoms it explains and how the fault spread. Conversely, an agent can recover much of the propagation graph yet misidentify the underlying fault. We presentHierarchicalRCA, a hierarchical multi-agent framework for joint diagnosis. Given metrics, traces, and logs, it identifies each faulty service and its fault type while reconstructing a directed propagation subgraph. A Seed Agent proposes candidate origins. L1 Agents investigate them in parallel, keeping unexplored branches available for follow-up. Independent L2 Agents examine the evidence for the origin, fault type, and direction of each proposed hop. A Meta Agent compares the paths against the observed symptoms and directs further investigation. A Synthesis Agent combines recorded paths while preserving intermediate hops. The system replays the cited queries to check that the observations are retrievable.

## 2 PDF p. 1: Abstract (3895c71fdd8187c2:p1:2:95303787ddd4)
We introduce Root-Gated Node F1 and Edge F1, which credit graph overlap only on incidents where the predicted root services and fault types match the reference diagnosis exactly. We evaluateHierarchicalRCA on 455 incidents across three microservice systems. Across all four language model backbones, it achieves higher exact match and root-gated graph scores than both general-purpose agents. On DeepSeek 4.1 Flash, it achieves 47.91% exact match and 51.76% root-cause F1. On the 437 incidents with annotated propagation edges, it achieves 37.73% Root-Gated Edge F1. CCS Concepts:•Software and its engineering → Software reliability;•Computing methodologies → Causal reasoning and diagnostics. Additional Key Words and Phrases: root cause analysis, fault propagation reconstruction, microservices, LLM-based multi-agent systems, root-gated evaluation 1 Introduction In modern microservice systems, a single request may traverse dozens of loosely coupled ser- vices [34]. A delay in one service can cause its callers to wait, retry, or time out. When several services raise alarms, on-call site reliability engineers (SREs) must identify the fault, determine which requests it affects, and decide how to mitigate it [33]. Automated root cause analysis (RCA) ∗Corresponding author Authors’ Contact Information: Jingwei Ye, jwye@mail.nankai.edu.cn, College of Cryptology and Cyber Science, Nankai

## 3 PDF p. 1: Abstract (3895c71fdd8187c2:p1:3:e657d1ec8cd1)
University, Tianjin, China; Zhi Wang, zwang@nankai.edu.cn, College of Cryptology and Cyber Science, Nankai University, Tianjin, China; Zhiping Li, lizp@cauc.edu.cn, Information Security Evaluation Center, Civil Aviation University of China, Tianjin, China; Ge Chu, gechu@runjian.com, Research Department, Runjian Co., Ltd., Nanning, China; Chenbin Su, champion.su@mail.nankai.edu.cn, College of Cryptology and Cyber Science, Nankai University, Tianjin, China; Chunbo Liu, luchamber@163.com, Information Security Evaluation Center, Civil Aviation University of China, Tianjin, China; Zhaojun Gu, zjgu@cauc.edu.cn, Information Security Evaluation Center, Civil Aviation University of China, Tianjin, China. arXiv:2612.30905v1 [cs.SE] 18 Dec 2026

## 4 PDF p. 2: Abstract (3895c71fdd8187c2:p2:4:3a9e545e863d)
helps narrow this search. Statistical, graph-based, and causal methods rank candidate compo-

## 5 PDF p. 2: Abstract (3895c71fdd8187c2:p2:5:9aefc292e203)
nents using anomalies and dependencies [ 12, 14, 23, 24, 31, 36, 37]. Agents based on large lan-

## 6 PDF p. 2: Abstract (3895c71fdd8187c2:p2:6:7b82d4892168)
guage models (LLMs) can query telemetry and refine diagnostic hypotheses as they gather evi-

## 7 PDF p. 2: Abstract (3895c71fdd8187c2:p2:7:7cee9e755e50)
dence [7, 11, 29, 41, 42, 45].

## 8 PDF p. 2: Abstract (3895c71fdd8187c2:p2:8:7c9529e9db4f)
Public benchmarks [6, 25, 33] reveal how difficult it is to identify a fault. On OpenRCA, the best-performing LLM agent in the study by Xu et al. [ 33] answered only 11.34% of diagnostic queries fully and correctly. Evaluating service localization under realistic fault propagation, Fang

## 9 PDF p. 2: Abstract (3895c71fdd8187c2:p2:9:85b23e5120a2)
et al. [9] report a mean Top@1 accuracy of 0.21 across 11 RCA methods. In a subsequent study on

## 10 PDF p. 2: Abstract (3895c71fdd8187c2:p2:10:3cf8527115ac)
OpenRCA 2.0, Fang et al. [8] find that 11 LLMs achieve a mean exact match of 20.7% when required

## 11 PDF p. 2: Abstract (3895c71fdd8187c2:p2:11:701538ddbf88)
to identify the complete set of faulty services and their fault types. Even a correct service name leaves an operator with questions about the extent of the failure.

## 12 PDF p. 2: Abstract (3895c71fdd8187c2:p2:12:0846a2959290)
In Figure 1(d) (starting from the ground-truth view), a delay atpayment( P) spreads through

## 13 PDF p. 2: Abstract (3895c71fdd8187c2:p2:13:0d746699338d)
checkout( C) tofrontend( F) and separately stalls jobs atworker( W ). Reporting onlypayment

## 14 PDF p. 2: Abstract (3895c71fdd8187c2:p2:14:748f04538d05)
(Figure 1(a)) leaves two questions: how did the delay causefrontendtimeouts, and do the stalled

## 15 PDF p. 2: Abstract (3895c71fdd8187c2:p2:15:5d89c3152a4c)
jobs belong to the same incident?

## 16 PDF p. 2: Abstract (3895c71fdd8187c2:p2:16:a7b80d245644)
Figure 1(b) illustrates two omissions. A shortcut P→F skipscheckouton P→C→F (top).

## 17 PDF p. 2: Abstract (3895c71fdd8187c2:p2:17:39c36681a272)
Missing the parallel branchP→Wleaves the stalled jobs unexplained (bottom).

## 18 PDF p. 2: Abstract (3895c71fdd8187c2:p2:18:52c813ffcc5d)
Even with the right services, an agent can reverse an edge. In Figure 1(c),checkoutcallspayment

## 19 PDF p. 2: Abstract (3895c71fdd8187c2:p2:19:b566266db61c)
(call(C,P) ). If a surge of requests fromcheckoutoverloadspayment, impact follows C→P , even ifpaymentappears more anomalous. Ifpaymentitself slows down,checkoutwaits for each reply (P→C ). Here, paired spans placecheckout’s extra wait insidepayment’s slow processing window,

## 20 PDF p. 2: Abstract (3895c71fdd8187c2:p2:20:24920cb6bb7b)
supportingP→C . Figure 1(d) links this hop (e1), the timeout atF (e2), and theworkerbranch ( e3)

## 21 PDF p. 2: Abstract (3895c71fdd8187c2:p2:21:8fcb7b9ecb4b)
to their supporting observations. Root-cause identification and propagation recovery can disagree in either direction. Fang et al. [8] describe anungrounded diagnosisas one in which an agent identifies at least one correct root service but reports no path from a correct root to an alarm. Conversely, an agent can recover both paths in

## 22 PDF p. 2: Abstract (3895c71fdd8187c2:p2:22:fe97bd23a29d)
Figure 1(d) yet misidentify the fault type atpayment. We therefore studyjoint root-cause diagnosis

## 23 PDF p. 2: Abstract (3895c71fdd8187c2:p2:23:203c8263c3ae)
(a) Identifying the root alone Reported diagnosis Observed symptoms Payment Frontend Worker ? Response delay Timeouts Stalled jobs Which services carry the delay to these symptoms? (b) A shortcut skips an intermediate service Payment Frontend Reported shortcut Checkout is skipped Omitted relations P C F W (c) Call direction and fault impact Checkout Payment call(C,P) Delay propagates fromPtoC Normal request Abnormal request C P C P Checkout waits longer for payment to respond (d) Propagation paths and supporting evidence Payment Checkout Frontend Worker e1 e2 e3 e1 Caller waiting e2 Timeout chain e3 Job delay Each selected edge retains its evidence reference Fig. 1. Illustrative payment-delay incident (P→C→F andP→W ): (a) root-only diagnosis leaves symptoms unexplained; (b) shortcut and missing-branch omissions; (c) call vs. impact direction from paired spans; (d) complete evidence-backed propagation graph.

## 24 PDF p. 3: Abstract (3895c71fdd8187c2:p3:24:5a0d68364dea)
HierarchicalRCA: Joint Diagnosis and Propagation Reconstruction and fault propagation reconstruction. For each incident, we seek the faulty services, their fault types, and a directed propagation subgraph with evidence for each hop. Recent work explores path

## 25 PDF p. 3: Abstract (3895c71fdd8187c2:p3:25:6860237e1a90)
validation and propagation reconstruction [5, 14, 43, 46], error and trace-based fault tracing [13, 15,

## 26 PDF p. 3: Abstract (3895c71fdd8187c2:p3:26:bfbf3b6c567c)
26, 30, 39], and LLM- or multi-agent investigation [10, 11, 19, 20, 22, 27, 29, 32, 38, 40–42]. Analyses

## 27 PDF p. 3: Abstract (3895c71fdd8187c2:p3:27:056e7081d10f)
of agent trajectories still reveal omitted evidence, misinterpreted observations, and unsupported conclusions [4, 17, 44]. Three challenges arise in producing and evaluating a joint diagnosis. Challenge 1. Covering parallel branches and intermediate hops.Most RCA agents stop after explaining one prominent alarm. Tracing P→C→F can therefore leaveP→W unexplored. Even if an agent finds both branches, summarizing its investigation can collapseP→C→F into P→F . Agents must pursue unexplained symptoms and preserve intermediate hops in the final graph. Challenge 2. Identifying the origin, fault type, and direction of impact.Queuing and retries can make affected services appear more anomalous than the origin [9]. Network delay and resource

## 28 PDF p. 3: Abstract (3895c71fdd8187c2:p3:28:8c364b5659e4)
saturation can cause similar timeouts but call for different remedies. As Figure 1(c) illustrates, call

## 29 PDF p. 3: Abstract (3895c71fdd8187c2:p3:29:cf1e9fc6e773)
direction alone cannot establish impact direction. Each claim needs separate evidence whenever a path changes. Challenge 3. Evaluating root causes and propagation jointly.Existing protocols score root-cause accuracy and propagation quality separately [8]. Path Reachability (PR) requires one path from a correct root service to an alarm. Its typed variant (PRHIT) also requires the correct fault type there. Both can pass with an entire branch missing. Node F1 and Edge F1 measure graph overlap but can be high for a wrong diagnosis. How often does an agent identify the complete set of root causes and recover their propagationin the same incident? We presentHierarchicalRCA, a hierarchical multi-agent framework that analyzes metrics, traces, and logs (Section 3). The Seed Agent identifies symptoms and candidate origins, and parallel L1 Agents trace association-guided paths while retaining unexplored branches (Section 3.3). To curb confirmation bias, each path is paired with an independent, read-only L2 Agent in a fresh context (Section 3.4). Inspired by Pearl’s distinction between association and intervention [21], it moves beyond co-occurrence on recorded telemetry to test the origin, fault type, and each hop’s direction separately, returning targeted feedback to the L1 Agent instead of silently altering the path and auditing every revision before submission. The Meta Agent directs follow-ups on unexplained

## 30 PDF p. 3: Abstract (3895c71fdd8187c2:p3:30:d314ee0918c6)
symptoms (Section 3.5), while the Synthesis Agent merges supported paths with intermediate hops intact and the system replays cited SQL queries (Section 3.6).

## 31 PDF p. 3: Abstract (3895c71fdd8187c2:p3:31:092050a3e641)
We evaluateHierarchicalRCAon 455 incidents across three OpenRCA 2.0 systems [ 1, 8],

## 32 PDF p. 3: Abstract (3895c71fdd8187c2:p3:32:99636677663f)
including 437 with annotated propagation edges. On MiniMax-M3,HierarchicalRCAleads the domain-specific RCA agents on every applicable metric. Across all four backbones, it outperforms Deep Research and adapted Claude Code in exact match (EM) and both root-gated graph scores. On DeepSeek 4.1 Flash,HierarchicalRCAachieves higher EM (47.91% vs. 29.23%) and RG-Edge

## 33 PDF p. 3: Abstract (3895c71fdd8187c2:p3:33:93384ba5d47e)
F1 (37.73% vs. 26.11%) than Claude Code despite lower un-gated Edge F1 (76.73% vs. 78.02%).

## 34 PDF p. 3: Abstract (3895c71fdd8187c2:p3:34:4c87b39294a7)
This paper makes three contributions. • A hierarchical framework for joint diagnosis.HierarchicalRCAidentifies faulty services and their fault types together with an evidence-backed propagation subgraph that

## 35 PDF p. 3: Abstract (3895c71fdd8187c2:p3:35:9d0b51d6c419)
explains symptoms across services (Figure 1(d)).

## 36 PDF p. 3: Abstract (3895c71fdd8187c2:p3:36:961bde31700b)
• Propagation coverage and directional accuracy.Unexplained symptoms guide par- allel exploration. Reconstruction preserves intermediate hops. Independent review tests

## 37 PDF p. 3: Abstract (3895c71fdd8187c2:p3:37:0e22df4a8039)
competing explanations for the origin, fault type, and direction of impact (Figure 1(b)–(c)).

## 38 PDF p. 4: Abstract (3895c71fdd8187c2:p4:38:1b27f47285eb)
• Root-gated evaluation and empirical findings.Our Root-Gated (RG) Node F1 and Edge F1 credit graph overlap only for exact service–fault-type sets (Section 4.2). Our decompo- sition exposes a key flaw in conventional Edge F1: across all four backbones, over half of its score comes from wrong root diagnoses.HierarchicalRCAleads all domain-specific RCA agents on MiniMax-M3 and beats both general-purpose agents in EM and root-gated scores on every backbone. On GLM-5.3-Flash, coverage maintenance and independent L2 Agent review cut branch omissions and direction errors, lifting RG-Edge F1 by 9.62 and 7.74 points, respectively. Prefix checks eliminate missing-prefix edges, andHierarchicalRCA produces far fewer shortcuts than deterministic call-graph controls. 2 Problem Formulation LetV denote the services andK the fault types, such as network delay and resource exhaustion.

## 39 PDF p. 4: Abstract (3895c71fdd8187c2:p4:39:ee09b3ef0594)
Each incident supplies telemetryO=(M n,Tn,Ln,Ma,Ta,La): metrics, traces, and logs from normal

## 40 PDF p. 4: Abstract (3895c71fdd8187c2:p4:40:b965f422f14a)
(n) and abnormal (a) windows. Agents obtain service names and time bounds fromO. Only the evaluator sees ground-truth labels.

## 41 PDF p. 4: Abstract (3895c71fdd8187c2:p4:41:08d4a48ff227)
GivenO, we predict a root-cause set ˆR⊆V×K and a directed propagation subgraph ˆG=( ˆV, ˆE).

## 42 PDF p. 4: Abstract (3895c71fdd8187c2:p4:42:1998b6b4f911)
Hats denote predictions. Each pair(r,k) identifies a root service and fault type. Each edge(u,w)∈ ˆE,

## 43 PDF p. 4: Abstract (3895c71fdd8187c2:p4:43:ec9327864459)
writtenu→w, hypothesizes that an anomaly at serviceucontributes to a symptom at servicew. The nodes comprise all reported root services and both endpoints of each edge.

## 44 PDF p. 4: Abstract (3895c71fdd8187c2:p4:44:144826c5fbc9)
ˆV={r∈V|∃k∈K,(r,k)∈ ˆR} ∪

## 45 PDF p. 4: Abstract (3895c71fdd8187c2:p4:45:13204770a7fe)
⋃︂

## 46 PDF p. 4: Abstract (3895c71fdd8187c2:p4:46:c1f1b0a94554)
(u,w)∈ ˆE

## 47 PDF p. 4: Abstract (3895c71fdd8187c2:p4:47:32d989010e09)
{u,w}.

## 48 PDF p. 4: Abstract (3895c71fdd8187c2:p4:48:88b529ac76a9)
Thus, a reported root remains in ˆV even if the agent predicts no edges. Paths may branch, converge, or start at different services. Their union may contain cycles or disconnected components. We write call(u,w) whenu callsw. A slow callee can delay its caller (w→u ), whereas excessive requests can overload the callee (u→w ).HierarchicalRCAlinks each reported root and edge to queries overOthat retrieve supporting observations. 3 The HierarchicalRCA Method

## 49 PDF p. 4: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p4:49:25b3eec537be)
3.1 Overview and Formal State Model

## 50 PDF p. 4: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p4:50:a23040253b32)
Figure 2 presents the overall architecture ofHierarchicalRCAon the payment incident (Figure 1).

## 51 PDF p. 4: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p4:51:8d35ebcbea29)
From shared telemetry, the Seed Agent proposes candidate roots, while parallel L1 Agents trace paths and keep pending branches open. Independent L2 Agents verify each path’s root, fault type, and hop directions separately. The Meta Agent checks incident-wide coverage and dispatches follow-ups, and the Synthesis Agent merges supported paths with intact prefixes into ˆRand ˆG.

## 52 PDF p. 4: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p4:52:08f53be2b486)
Agents share a model and tool call budgetB and an investigation state Σ=(E,S,{F r},H) . The

## 53 PDF p. 4: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p4:53:542155b47417)
evidence poolE stores queries and results,S lists symptoms to explain, and each candidate rootr has afrontier Fr of pending branches. Each role sees relevant records from the historyH, which

## 54 PDF p. 4: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p4:54:f24c2b6afd87)
retains path revisions, L2 Agent audits, L1 Agent submissions, and Meta Agent follow-ups. Table 1

## 55 PDF p. 4: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p4:55:90a5fc1fc9c8)
lists agent symbols (αby role) and actions.

## 56 PDF p. 4: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p4:56:ae301228e476)
Each L1 Agent keeps a separatepath chainfor each line of investigation, so paths tofrontendand workercan change independently. The pair (c,v) identifies chainc and its revisionv, numbered from zero. For a fixed chain rooted at r, hypothesis hv

## 57 PDF p. 4: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p4:57:efb58628e98d)
r records target symptom τ, pathPv, diagnosis

## 58 PDF p. 4: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p4:58:0c7e9917b76e)
dv =(r,k v), and cited evidenceAv⊆E . The path lists servicessi in propagation order, withs0 =r

## 59 PDF p. 4: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p4:59:0aa70b6c38ff)
and0≤i≤mformhops.

## 60 PDF p. 4: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p4:60:8e0d990998c6)
hv

## 61 PDF p. 4: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p4:61:cd5bc527f953)
r =(r,τ,P v,dv,Av),P v =(s 0,s 1,...,s m), E(P v)={(s i−1,si)|1≤i≤m}.(1)

## 62 PDF p. 5: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p5:62:593bbbb8d328)
HierarchicalRCA: Joint Diagnosis and Propagation Reconstruction

## 63 PDF p. 5: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p5:63:1c0d31078861)
During investigation,⊥ denotes a value that has yet to be assigned. Thus τ∈ S∪{⊥} and

## 64 PDF p. 5: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p5:64:e84f5cdec3da)
kv∈K∪{⊥}. The final diagnosis requires a fault type for every reported root.

## 65 PDF p. 5: 3.1 Overview and Formal State Model (3895c71fdd8187c2:p5:65:12918ab8e1b0)
ExtendingP→C toP→C→F requires a new audit while the branch toW remains pending. Jv denotes the latest L2 Agent audit of revisionv in this chain and is empty (∅) until its first audit. History retains all audits.

## 66 PDF p. 5: 3.2 Shared Telemetry and Candidate Root Identification (3895c71fdd8187c2:p5:66:c0d1607185da)
3.2 Shared Telemetry and Candidate Root Identification Seed, L1, and L2 Agents shareO and can revisit queries and results inE. Metrics reveal changes in request rates, latency, errors, and resource use. Traces locate delays and failures within requests. Logs identify exceptions and timeouts at specific service instances. Because an anomalous service may be either a fault origin or a propagated victim, the Seed

## 67 PDF p. 5: 3.2 Shared Telemetry and Candidate Root Identification (3895c71fdd8187c2:p5:67:5c31dcdc6629)
Agentαseed autonomously invokes telemetry tools across iterative queries to compare normal and

## 68 PDF p. 5: 3.2 Shared Telemetry and Candidate Root Identification (3895c71fdd8187c2:p5:68:47c211b9cd7b)
abnormal windows over services and call dependencies. Rather than relying on anomaly severity alone, it contrasts each service’s local behavior with its incoming and outgoing calls: ifcheckout’s extra latency reflects waiting onpayment,paymentbecomes a candidate even before its fault type

## 69 PDF p. 5: 3.2 Shared Telemetry and Candidate Root Identification (3895c71fdd8187c2:p5:69:15b8ef422776)
is known. Once evidence supports distinct origins,αseed stops without padding the candidate set

## 70 PDF p. 5: 3.2 Shared Telemetry and Candidate Root Identification (3895c71fdd8187c2:p5:70:84e2554eb3e0)
and submits symptomsS, candidates, and cited evidence via propose_seeds to launch L1 Agents.

## 71 PDF p. 5: 3.3 Branch Coverage through Candidate Families (3895c71fdd8187c2:p5:71:8ab2933edbe6)
3.3 Branch Coverage through Candidate Families Path chains rooted at the same candidater form afamily. Families run in parallel. Within each

## 72 PDF p. 5: 3.3 Branch Coverage through Candidate Families (3895c71fdd8187c2:p5:72:1047b1e06664)
family, one L1 AgentαL1(r) advances one branch at a time and keeps the others onFr . Each chain

## 73 PDF p. 5: 3.3 Branch Coverage through Candidate Families (3895c71fdd8187c2:p5:73:77b33904d675)
has its own revision history and paired L2 Agent. It starts atP0 =(r) with no edges (m= 0). If the

## 74 PDF p. 5: 3.3 Branch Coverage through Candidate Families (3895c71fdd8187c2:p5:74:c7327bd328b8)
Seed Agent has not set the target symptomτ, the L1 Agent uses its initial observations to select

## 75 PDF p. 5: 3.3 Branch Coverage through Candidate Families (3895c71fdd8187c2:p5:75:7b6c898d0e22)
one viachoose_symptombefore extending. Rather than traversing every dependency exhaustively, the L1 Agent runs a ReAct loop [ 35], using its path, evidence, and prior feedback to autonomously invoke telemetry tools on demand before choosing its next action. Following Level 1 (association) of Pearl’s Ladder of Causation [21],

## 76 PDF p. 5: 3.3 Branch Coverage through Candidate Families (3895c71fdd8187c2:p5:76:8c7ace8f00bb)
it inspects callers and callees whose latency, errors, or traffic shift withτ, grounding each hop in an

## 77 PDF p. 5: 3.3 Branch Coverage through Candidate Families (3895c71fdd8187c2:p5:77:e1a680bcd9a8)
observed call call(u,w) and proposingu→w orw→u for L2 Agent review (Section 3.4). Guided by what it uncovers, the L1 Agent canextend or backtrack to create a revision, fork a chain from a shared prefix (e.g., fromPfor stalled jobs atW), orreseedwhen evidence points elsewhere. Each task onFr tracks a pending branch, its source revision, and status; the L1 Agent logs new symptoms inS and revisits a branch only with new evidence. To preserve agent autonomy, the scheduler surfaces prioritized batches (favoring symptom clues or call-behavior shifts), letting the L1 Agent choose a branch or justify deferring it while unbatched tasks stay pending. When the L1 Agent requests review, an uncontested L2 Agent verdict (support or contradict) closes the task, whereas conflicting, inconclusive, or interrupted reviews leave it open. Because rejecting a hop can still leave a symptom unexplained, the Meta Agent tracks such gaps across families (Section 3.5).

## 78 PDF p. 5: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p5:78:078083d623fd)
3.4 Independent Review of the Origin, Fault Type, and Impact Direction While the L1 Agent explores by association, two services can slow down together without delaying each other. Pearl’s Level 2 (intervention),P(y|do(x)) [21], asks howy changes when we intervene on x. Offline data rules out live intervention, yet inspires the L2 Agent’s check. Assuming a proposed hopu→w is real, the L2 Agent deduces what telemetry acrossu andw must follow and autonomously queries tools on demand to verify it. Thus, if slowpaymentdelayscheckout, paired spans must showcheckout’s extra delay awaitingpayment’s reply, not queuing locally before the

## 79 PDF p. 5: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p5:79:79aec7b2505c)
call (Figure 1(c)).

## 80 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:80:c988ac4c36d8)
Table 1. Notation and agent actions. A star (★) marks roles that can issue new telemetry queries.

## 81 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:81:3bfbe12f76fe)
(a) Core notation Symbol Meaning Symbol Meaning VSet of servicesKSet of fault types OIncident telemetryBBudget for model and tool calls ˆRPredicted service–fault-type pairs ˆGPredicted propagation subgraph ˆV, ˆEPredicted nodes and edges⊥Unassigned symptom or type call(u,w)Serviceucalls servicew u→wFault impact fromutow

## 82 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:82:a27509e66c1d)
ΣShared investigation stateHInvestigation history

## 83 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:83:b7b5355f8ff4)
EShared evidence poolSObserved symptoms rCandidate root serviceF r Pending branches forr cPath chainvRevision number withinc hv

## 84 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:84:ddb74ef066fc)
r Path hypothesis at revisionv τTarget symptom of the chain

## 85 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:85:008bff9cdfea)
si Service at path positioni mNumber of hops Pv Ordered services on the pathE(P v)Proposed impact edges on the path d v Proposed diagnosis(r,k v)k v Proposed fault type Av Evidence cited for the hypothesisJ v Latest L2 audit of this revision (b) Agent roles and control actions Role Symbol Principal control actions

## 86 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:86:56a90859a839)
Seed★ αseed propose_seeds

## 87 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:87:0903b190283f)
L1★ αL1(r)choose_symptom, extend, fork, backtrack, review, submit, reseed, stop

## 88 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:88:7d81f08bcc74)
L2★ αL2(c)audit

## 89 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:89:f2f77aecc0ff)
Metaα meta followup, conclude

## 90 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:90:7298ce54281d)
Synthesisα syn request_original_objects, request_meta_review, submit_answer

## 91 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:91:8aa84c4d642b)
When an L1 Agent requests review ofhv

## 92 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:92:695dd4fd5e3f)
r (Equation 1), the paired L2 AgentαL2(c) receives only

## 93 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:93:6c599ed48b29)
the hypothesis, cited evidence, review question, and prior audit. Its isolated, read-only context excludes the L1 Agent’s reasoning history and prevents path edits. In its own ReAct loop, the L2 Agent autonomously queries telemetry tools on demand to cross-check claims or fill gaps. Itsaudit returns separate verdicts for the root service (jr ), fault type (jk), and each edge (je):

## 94 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:94:0a163fffeb86)
Jv = (︁jr,j k,(j e)e∈E(P v)

## 95 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:95:ad47d0efcb6b)
)︁, j r,j k,j e∈{support,contradict,unknown}.(2)

## 96 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:96:df33e1ec9cda)
Separating jr and jk lets the L2 Agent confirm a root service while leaving its fault type open. In

## 97 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:97:e87953f3f949)
Figure 2, a long wait atcheckoutalone cannot separate network delay from slow processing at

## 98 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:98:710476eceaad)
payment; longerpaymentserver spans paired with CPU saturation (under stable traffic and down- stream call times) support CPU stress, whereas long caller waits with minimal server processing prompt the L2 Agent to query the network path. When the L1 Agent has not yet proposed a type

## 99 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:99:48d375c21de4)
(kv =⊥ ), the L2 Agent recordsjk =unknown . To evaluate each proposed hopu→w , the L2 Agent

## 100 PDF p. 6: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p6:100:e29e87ef0db6)
directs its ReAct queries through three checks: (1) Mechanism and direction.The L2 Agent identifies the affected requests or operations and pairs caller and callee spans to locate added delay or trace errors; when server spans are missing, it seeks corroborating signals (such as failed calls and availability drops) rather than equating a missing span with service unavailability. (2) Timing.Comparing the same operations across normal and abnormal windows, the L2 Agent evaluates latency, error, and volume shifts against baseline variation and verifies that the anomaly atubegins no later than the symptom atw. (3) Competing explanations.The L2 Agent checks whether a shared workload surge, another dependency, or a local fault atwaccounts for the same requests and timing.

## 101 PDF p. 7: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p7:101:593bbbb8d328)
HierarchicalRCA: Joint Diagnosis and Propagation Reconstruction

## 102 PDF p. 7: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p7:102:8bad564b6802)
Fig. 2. Overview ofHierarchicalRCAon the payment incident (Figure 1). The Synthesis Agent merges

## 103 PDF p. 7: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p7:103:355b117443f1)
confirmed follow-up hops;Xis another callee ofC, and span lengths are illustrative. Recording the assessed direction, mechanism, and affected operations, the L2 Agent requires abnormal-window evidence to return support, returns contradict when evidence refutes the claim, or returns unknown alongside the missing evidence when competing explanations remain unre- solved. Moreover, the system verifies the assessed direction: a verdict onw→u never resolves or automatically reversesu→w; instead, the system logs a direction mismatch, marksu→was unknown, and queuesw→uonF r for separate investigation. Each audit applies strictly to the examined revision: selecting a target symptom, altering the path, or revising the diagnosis createshv+1

## 104 PDF p. 7: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p7:104:e4e0e845049f)
r and clears the current audit (Jv+1 =∅ ), whileH retains every

## 105 PDF p. 7: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p7:105:b61d8695c0a0)
earlier hypothesis, evidence set, and audit. For an unchanged prefix whose endpoints, directions, and evidence references still match with no challenging evidence, the L2 Agent can reuse a prior

## 106 PDF p. 7: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p7:106:b953ffd85211)
support verdict. In Figure 3, for example, the L2 Agent supportsP→C yet leavesC→F unresolved

## 107 PDF p. 7: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p7:107:c8db67d7bd80)
and recommends checking timed-out requests atF; once the L1 Agent gathers those spans, a fresh

## 108 PDF p. 7: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p7:108:aec2c6858a67)
audit on the same revision can confirme 2 (Figure 1(d)).

## 109 PDF p. 7: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p7:109:4d8bd8e8351b)
An L1 Agent can submit a revision to the Meta Agent only after L2 Agent review, though a reviewed path may still hold unresolved edges—exposing both supported hops and open questions

## 110 PDF p. 7: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p7:110:25d7a5fcd165)
(such asF in Figure 3) for incident-wide triage. If remaining budget precludes another audit, the

## 111 PDF p. 7: 3.4 Independent Review of the Origin, Fault Type, and Impact Direction (3895c71fdd8187c2:p7:111:4b86afa60712)
L1 Agent may submit the last reviewed revision after confirming that later observations do not contradict it, retaining that revision’s identifier and audit record.

## 112 PDF p. 8: 3.5 Incident-Wide Coverage and Targeted Follow-Up (3895c71fdd8187c2:p8:112:0b6b7a725f48)
3.5 Incident-Wide Coverage and Targeted Follow-Up Each L2 Agent audits only one path at a time, so even an exhaustive search from a wrong origin can

## 113 PDF p. 8: 3.5 Incident-Wide Coverage and Targeted Follow-Up (3895c71fdd8187c2:p8:113:88c5200ff1fe)
leave symptoms unexplained. The Meta Agentαmeta therefore checks coverage across all candidate

## 114 PDF p. 8: 3.5 Incident-Wide Coverage and Targeted Follow-Up (3895c71fdd8187c2:p8:114:ce6c1079b73d)
families. It reviews current and submitted paths, L2 Agent audits, saved evidence, and batched lists

## 115 PDF p. 8: 3.5 Incident-Wide Coverage and Targeted Follow-Up (3895c71fdd8187c2:p8:115:8804484744d0)
of symptoms (S) and pending branches ({Fr}). Operating in its own ReAct loop without editing

## 116 PDF p. 8: 3.5 Incident-Wide Coverage and Targeted Follow-Up (3895c71fdd8187c2:p8:116:80860a95ed13)
paths or issuing fresh telemetry queries, the Meta Agent replays saved queries whenever records need verification and delegates new telemetry checks to an L1 Agent or the Seed Agent. To mark a symptom inS as explained, the Meta Agent cites a revision whose L2 Agent audit supports the root service. For a local symptom at the root, that audit must cite evidence for the ob- servation. For a symptom on another service, the chain must target that same symptom and carry L2 Agent support on every hop from the root to that service. Matching requires the same service, shared evidence, and—when specified—the same operation, anomaly type, and scope, so one slow operation cannot close an unrelated alert on that service. In our running example (Figures 1(d) and 3), even after a path reachesF, coverage stays incomplete whileC→F is unknown, the stalled jobs atW remain unexplained, or the fault type atP is open. Weighing open questions that could change the diagnosis against remaining budget, the Meta Agent autonomously dispatches a targeted followup to an L1 Agent for a pending branch, unexplained symptom, or competing fault types, or to the Seed Agent for

## 117 PDF p. 8: 3.5 Incident-Wide Coverage and Targeted Follow-Up (3895c71fdd8187c2:p8:117:f2bd71bb3158)
a new origin (Figure 4). In Figure 2, thepaymentL1 Agent checks whether stalled jobs waited onpay-

## 118 PDF p. 8: 3.5 Incident-Wide Coverage and Targeted Follow-Up (3895c71fdd8187c2:p8:118:cdac68de5c56)
ment(e3 in Figure 1(d)), obtains an L2 Agent audit on a separateP→W chain, and submits it without

## 119 PDF p. 8: 3.5 Incident-Wide Coverage and Targeted Follow-Up (3895c71fdd8187c2:p8:119:0a7bc0f19239)
reopening the first chain. Each follow-up updatesH, and the Meta Agent reassesses coverage. Once the Meta Agent judges coverage sufficient—or needs to reserve remaining budget for synthesis—it invokes conclude to end the round. It hands its branch assessments, explained symp- toms, and open questions to the Synthesis Agent, which decides which roots and edges to report.

## 120 PDF p. 8: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p8:120:40f6c61cb851)
3.6 Preserving Branches and Intermediate Steps in Synthesis Whereas L2 Agents audit individual paths and the Meta Agent tracks unexplained symptoms,

## 121 PDF p. 8: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p8:121:74161cfcdc10)
the Synthesis Agentαsyn builds the final diagnosis from the full historyH. Because backtrack-

## 122 PDF p. 8: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p8:122:d0e8102ad49e)
ing can drop valid hops, it reviews submitted, superseded, and unfinished paths alike. Without querying new telemetry, it reads a compact history index and retrieves full records on demand via request_original_objects. When budget permits and an open question could change a root or edge, it invokes request_meta_review (stating the question, prior checks, and affected decision) so the Meta Agent decides whether to follow up (Section 3.5). The Synthesis Agent then selects typed roots and merges supported branches, including distinct roots in multi-fault incidents. Reviewed version (h v P ) Revised hypothesis (h v+1 P ) Fresh audit (h v+1 P ) P C J v Root P and typek v P→C supported P C F

## 123 PDF p. 8: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p8:123:fe43a21d85b1)
J v+1 =∅

## 124 PDF p. 8: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p8:124:5ac5ece98559)
Review cleared on extension New edge needs assessment P C F J v+1 Root, type, P→C supported ? C→F unknown extend L2 Agent review audit Both versions and their evidence remain retrievable Path historyH hv P, Jv, Av hv+1 P , Jv+1, Av+1 Synthesis Agent Select edges with sources and prefixes Fig. 3. Review of two successive path revisions. Extending P→C toP→C→F clears the audit; the fresh audit confirmsP→Cwhile leavingC→Fopen, with both versions retained inH.

## 125 PDF p. 9: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p9:125:103cd88ad3ae)
HierarchicalRCA: Joint Diagnosis and Propagation Reconstruction Fig. 4. Meta Agent follow-up decisions: (a)–(c) dispatching an L1 Agent for a pending branch, unexplained symptom, or competing fault types; (d) calling the Seed Agent while keeping prior chains inH. The Synthesis Agent can use evidence from any branch to identify a root cause, but every reported edge must come from a recorded revision(c,v) backed by investigation or review evidence. An unresolved edge from an earlier or unfinished revision stays eligible once later evidence supports it. To keep a disputed edge, it must answer each conflicting audit with new evidence or show the audits examined different requests or operations. For a direction mismatch, it also needs explicit L2 Agent support for that direction in at least one reviewed revision.

## 126 PDF p. 9: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p9:126:6da0249ad48c)
For each selected edgee, the Synthesis Agent records its source revision src(e)=(c e,ve) inH

## 127 PDF p. 9: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p9:127:3c9aef6b3e76)
and retrieves the stored pathPe. Let prefix(Pe,e) denote the hops precedinge onPe (empty for the first hop). It verifies membership inPe and enforcesprefix continuity:

## 128 PDF p. 9: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p9:128:fec7539fbfdd)
∀e∈ ˆE, e∈E(P e)andprefix(P e,e)⊆ ˆE.(3)

## 129 PDF p. 9: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p9:129:5015c4b4d17e)
If follow-ups support C→F andP→W , selecting C→F fromP→C→F also requires

## 130 PDF p. 9: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p9:130:801424530a02)
P→C —even when another chain starts atC—blocking the shortcutP→F in Figure 1(b). Adding

## 131 PDF p. 9: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p9:131:d7380c319a62)
P→Wyields Figure 1(d), keeping every intermediate hop intact.

## 132 PDF p. 9: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p9:132:a9d641043fec)
Through submit_answer, the Synthesis Agent backs each reported root and edge with abnormal- window evidence. Before export, the system replays cited SQL queries, requiring a nonempty result per root and edge plus a metric or trace citation per edge. Exporting ˆR and ˆG with verified queries and telemetry types grounds every claim in retrievable observations. Hierarchical separation of scope and authority.Rather than crowding exploration, verification, coverage, and graph assembly into one flat loop,HierarchicalRCAseparates what each tier sees and decides. The Seed Agent and L1 Agents explore candidate families over telemetry while holding pending branches inFr (Challenge 1). Paired L2 Agents inspect one path at a time in a fresh, read-only context, checking roots, fault types, and directions without editing L1 Agent paths (Challenge 2). Above them, the Meta Agent scans all families and symptomsS to dispatch follow-ups rather than choose the answer. At the top, the Synthesis Agent reads the full historyH to build ˆR and ˆG under prefix continuity and SQL replay, returning to the Meta Agent only for decisive gaps. Dividing these roles curbs confirmation bias, preserves multi-hop paths, and grounds

## 133 PDF p. 10: 3.6 Preserving Branches and Intermediate Steps in Synthesis (3895c71fdd8187c2:p10:133:dc49ad0a683b)
every claim. Because correct edges can still accompany a wrong fault type, Section 4.2 evaluates graph overlap both overall and under an exact-root gate (Challenge 3). 4 Evaluation We answer five research questions:(RQ1)How doesHierarchicalRCAcompare with domain- specific RCA agents (Section 4.3)?(RQ2)How does it compare with general-purpose agents across four LLM backbones (Section 4.4)?(RQ3)How much Edge F1 comes from misdiagnosed incidents, which root errors cause most of that wrong-root Edge F1, and how often do methods achieve exact roots with accurate graphs (Section 4.5)?(RQ4)How do coverage maintenance, independent L2 Agent review, prefix checks, and telemetry-grounded tracing cut propagation errors and lift joint accuracy (Section 4.6)?(RQ5)Through trajectory analysis, how do the five agent roles use feedback and saved histories to rule out false leads and build a final diagnosis (Section 4.7)?

## 134 PDF p. 10: 4.1 Experimental Setup (3895c71fdd8187c2:p10:134:5c51327dbdc6)
4.1 Experimental Setup Dataset and incident population.Evaluating root causes and propagation together requires

## 135 PDF p. 10: 4.1 Experimental Setup (3895c71fdd8187c2:p10:135:6124587b0714)
both outcome- and process-level ground truth. Among the benchmarks in Table 2(a), only Open-

## 136 PDF p. 10: 4.1 Experimental Setup (3895c71fdd8187c2:p10:136:021751d804e4)
RCA 2.0 [8] provides both typed root causes and directed service-level propagation edges. 1 Its

## 137 PDF p. 10: 4.1 Experimental Setup (3895c71fdd8187c2:p10:137:4faffa55dc74)
public release spansNo = 455incidents across three microservice systems (Table 2(b)), reflecting

## 138 PDF p. 10: 4.1 Experimental Setup (3895c71fdd8187c2:p10:138:71c8a7206b45)
diverse real-world failure patterns. Specifically,Np = 437are cascading failures with cross-service

## 139 PDF p. 10: 4.1 Experimental Setup (3895c71fdd8187c2:p10:139:0d4029062ad8)
propagation edges (Process), while 18 stay localized to the root service without cascading and enter only root-cause scoring. Fault multiplicity and topology also vary: 176 incidents carry multiple injected faults (Multi-injection), including 18 requiring multiple active roots (Multi-required).Train Tickethas long REST chains,OTel Demomixes synchronous gRPC with asynchronous Kafka, and Hotel Reservationfeatures converging dependencies [8].

## 140 PDF p. 10: 4.1 Experimental Setup (3895c71fdd8187c2:p10:140:531165964c84)
Baselines and adaptation.Table 2(a) distinguishes benchmark annotations from method

## 141 PDF p. 10: 4.1 Experimental Setup (3895c71fdd8187c2:p10:141:2906448d35be)
outputs. We group the six LLM agents by how they obtain their diagnoses and propagation edges. • A. General-purpose agents.Deep Researchadapts ThinkDepth.ai [ 28] to telemetry in- vestigation [8]. We adaptClaude Code[ 2] by supplying the incident description, telemetry access, and a structured output specification. • B. Path-based RCA.mABC[ 45] coordinates seven specialist agents and reports typed root causes and fault paths. We convert each pair of consecutive services on a reported path into a directed edge in path order. • C. Root-focused RCA.RCA-agent[ 33] andOpsAgent[ 19] report typed diagnoses.RCLA- gent V2[ 40] ranks services without assigning fault types. Our OpsAgent configuration retains its pretrained metric classifier and disables proximal policy optimization (PPO) and learning from prior incidents. For all three methods, a final readout by the model uses the recorded evidence to infer propagation edges without issuing new telemetry queries. This readout preserves the selected root services (the top-ranked service for RCLAgent V2). The readout and any output repairs count toward the model-call budget. Backbones and investigation limits.RQ1 comparesHierarchicalRCAwith groups B and C on MiniMax-M3. RQ2 comparesHierarchicalRCAwith group A on DeepSeek 4.1 Flash,2 MiniMax- M3.1-Flash, MiniMax-M3, and GLM-5.3-Flash. RQ3 analyzes both sets of comparisons, RQ4 conducts controlled mechanism analyses on GLM-5.3-Flash, and RQ5 examines diagnostic trajectories on

## 142 PDF p. 10: 4.1 Experimental Setup (3895c71fdd8187c2:p10:142:db9fdf8ea881)
MiniMax-M3. Across all experiments, every evaluated agent queries the same normal- and abnormal- window telemetry through its native tool interface under a unified per-incident budget of 200 1We used v2.1.0 [1], the latest public release at the time of our experiments. 2We used DeepSeek-V4.1-Flash-1017, the latest Flash release when our experiments began.

## 143 PDF p. 11: 4.1 Experimental Setup (3895c71fdd8187c2:p11:143:593bbbb8d328)
HierarchicalRCA: Joint Diagnosis and Propagation Reconstruction

## 144 PDF p. 11: 4.1 Experimental Setup (3895c71fdd8187c2:p11:144:4e41b8cc34f2)
Table 2. Benchmark annotations, method outputs, and incidents in the OpenRCA 2.0 public release.

## 145 PDF p. 11: 4.1 Experimental Setup (3895c71fdd8187c2:p11:145:fb5efe420dcb)
(a) Benchmarks and evaluated methods Group Benchmark or method Outcome-level Process-level Root service Fault type Directed edges Edge SQL Benchmarks OpenRCA 1.0 [33], RCAEval [25]✓ ✓×N/A AIOpsLab [6], RCABench [9], AIOps2025 [3]✓ ✓×N/A OpenRCA 2.0 [1, 8]✓ ✓ ✓N/A A.General-purpose Deep Research [28]✓ ✓ ✓ ✓ Claude Code (adapted) [2]◇ ◇ ◇— B.Path-based RCA mABC [45]✓ ✓ ✓— C.Root-focused RCA RCA-agent [33]✓ ✓◇— RCLAgent V2 [40]✓×◇— OpsAgent (no PPO) [19]✓ ✓◇— ProposedHierarchicalRCA✓ ✓ ✓ ✓ ✓Annotated or native×Unavailable◇Via adapter — SQL not required N/A Not applicable (b) Evaluated incidents across three microservice systems System All Process Multi-injection Multi-required

## 146 PDF p. 11: 4.1 Experimental Setup (3895c71fdd8187c2:p11:146:42b21a41724d)
Train Ticket 275 269 78 6

## 147 PDF p. 11: 4.1 Experimental Setup (3895c71fdd8187c2:p11:147:3996295bd040)
OTel Demo 32 29 16 0

## 148 PDF p. 11: 4.1 Experimental Setup (3895c71fdd8187c2:p11:148:2bd56ee5b6bb)
Hotel Reservation 148 139 82 12

## 149 PDF p. 11: 4.1 Experimental Setup (3895c71fdd8187c2:p11:149:fc3aa65cad1a)
Total 455 437 176 18

## 150 PDF p. 11: 4.1 Experimental Setup (3895c71fdd8187c2:p11:150:094f9fc228dc)
logical model calls and 400 tool calls. InHierarchicalRCA, budget B is shared across roles: the search admits up to four initial candidates and eight in total, ten chains per family, and eight hops per path; the Meta Agent reserves 24 model calls for synthesis when scheduling follow-ups, and the Synthesis Agent may request up to three returns to the Meta Agent.

## 151 PDF p. 11: 4.2 Evaluation Metrics (3895c71fdd8187c2:p11:151:4be15ceefbba)
4.2 Evaluation Metrics Root scores coverNo incidents. Process and joint scores cover theNp cascading incidents. Invalid or missing predictions score zero. N/A and dashes denote unsupported or unrequired entries. Outcome-level metrics: root-cause accuracy.We normalize service names and fault types and match predicted pairs one-to-one to required faults [1, 8].Exact Match (EM)equals one if every required fault matches with no extra predictions, and zero otherwise.Precision,Recall, andF1credit partial matches (zero F1 if none match). Ignoring types,AnySvcchecks for at least one required service.SvcEMandSvc F1apply the same EM and F1 rules to service sets.

## 152 PDF p. 11: 4.2 Evaluation Metrics (3895c71fdd8187c2:p11:152:159f49300954)
Process-level metrics: propagation and evidence.Comparing ˆG=( ˆV, ˆE) withG∗ =(V ∗,E∗),

## 153 PDF p. 11: 4.2 Evaluation Metrics (3895c71fdd8187c2:p11:153:0eb09eb6ddf8)
Node F1andEdge F1measure set overlap on services and directed edges. With no predicted edges, Edge F1 is zero but predicted roots can earn Node F1.Path Reachability (PR)[ 8] checks for a directed path from a correct root service to a reference alarm.PR HIT also requires the correct type at that root. For Deep Research andHierarchicalRCA,SQL Execaverages the per-incident fraction of cited SQL queries that execute and return at least one row (zero if absent).

## 154 PDF p. 11: 4.2 Evaluation Metrics (3895c71fdd8187c2:p11:154:60f517d42c91)
Joint evaluation: root-gated metrics.Equation 4 definesRoot-Gated Node F1andRoot-Gated

## 155 PDF p. 11: 4.2 Evaluation Metrics (3895c71fdd8187c2:p11:155:9eac32effa28)
Edge F1(RG-NF1 and RG-EF1), crediting graph overlapQi only for an exact root diagnosis (gi =EMi):

## 156 PDF p. 11: 4.2 Evaluation Metrics (3895c71fdd8187c2:p11:156:a32e39b0bd4a)
RG-Q= 1

## 157 PDF p. 11: 4.2 Evaluation Metrics (3895c71fdd8187c2:p11:157:f75ac4266d9a)
Np

## 158 PDF p. 11: 4.2 Evaluation Metrics (3895c71fdd8187c2:p11:158:c2be4e8d02d7)
Np∑︁

## 159 PDF p. 11: 4.2 Evaluation Metrics (3895c71fdd8187c2:p11:159:3762bf925b6f)
i=1

## 160 PDF p. 11: 4.2 Evaluation Metrics (3895c71fdd8187c2:p11:160:9a227c0aa15b)
giQi, Q∈{Node F1,Edge F1}.(4)

## 161 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:161:a32d0d293514)
For untyped topology rules in RQ4,RG-NF1 svc andRG-EF1 svc usegi =SvcEMi in Equation 4. Letp

## 162 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:162:6f5d776f1a17)
be the exact-root fraction amongNp incidents,E their overall mean Edge F1, andEg=1 the mean on

## 163 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:163:0d93c8f59b55)
exact-root incidents. Forp>0, Equation 5 factors RG-Edge F1 and isolates wrong-root Edge F1:

## 164 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:164:986c4fab6608)
RG-Edge F1=p Eg=1,ΔEdge F1= E−RG-Edge F1.(5)

## 165 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:165:68302d9d3c32)
Thus RG-Edge F1 multiplies the exact-root rate by the graph quality on solved cases, whileΔEdge F1

## 166 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:166:d8e4fe1d0bd3)
captures Edge F1 earned on misdiagnosed incidents, with shareρ wrong =ΔEdge F1/Efor E>0.

## 167 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:167:f1507cbec9b2)
Wrong-root score decomposition.We partition misdiagnosed incidents ( EMi = 0) into three

## 168 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:168:5c7c87f2440c)
disjoint sets: exact services with a wrong fault type ( Itype: SvcEMi = 1), extra or missing ser-

## 169 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:169:62f626c80e9f)
vices with at least one hit (Iset: AnySvci = 1,SvcEM i = 0), and no required service hit (Imiss:

## 170 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:170:e09e654e886b)
AnySvci = 0). Each set contributes Δc = 1

## 171 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:171:f75ac4266d9a)
Np

## 172 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:172:6eebfc3d2bf0)
∑︁

## 173 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:173:f18e2c41c34b)
i∈IcEi to mean Edge F1, whereEi is incidenti’s Edge

## 174 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:174:d2b39e8f514e)
F1 andc∈{type,set,miss}, yielding Equation 6:

## 175 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:175:6bf99cdc8712)
E=RG-Edge F1+ΔEdge F1,ΔEdge F1=Δ type+Δ set+Δ miss.(6)

## 176 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:176:176f7f536b61)
Threshold-free joint-success curve.At each Edge F1 cutoff τ∈( 0, 1], the empiricaljoint-

## 177 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:177:040f5bf4efed)
success rateS(τ)counts the fraction of incidents with both exact roots andE i≥τ(Equation 7):

## 178 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:178:3582858b3879)
S(τ)= 1

## 179 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:179:f75ac4266d9a)
Np

## 180 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:180:c2be4e8d02d7)
Np∑︁

## 181 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:181:3762bf925b6f)
i=1

## 182 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:182:c5dab7a6a31e)
I[EMi =1∧E i≥τ],RG-Edge F1=

## 183 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:183:cbeeed8ad8f7)
∫ 1

## 184 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:184:5feceb66ffc8)
0

## 185 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:185:f89b85918e59)
S(τ)dτ.(7)

## 186 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:186:b5a9391abd8e)
BecausegiEi∈[ 0, 1], integratingS(τ) over(0, 1] recovers RG-Edge F1 as its exact area without

## 187 PDF p. 12: 4.2 Evaluation Metrics (3895c71fdd8187c2:p12:187:0be9302ba234)
fixing a single cutoff.

## 188 PDF p. 12: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p12:188:89bb432ebcb0)
4.3 RQ1: Comparison with Domain-Specific RCA Agents

## 189 PDF p. 12: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p12:189:acc156a230b7)
Outcome-level root-cause accuracy.Table 3 comparesHierarchicalRCAwith four domain-

## 190 PDF p. 12: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p12:190:e8714e74c2ba)
specific RCA agents on MiniMax-M3. Across all 455 incidents,HierarchicalRCAreaches 38.46% EM, more than doubling the runner-up mABC (18.46%), and locates at least one correct service in 94.29% of cases (AnySvc). Finding a faulty service alone is much easier than matching exact service–fault-type pairs: RCA-agent hits 67.91% AnySvc but only 14.95% EM, while OpsAgent (no PPO) scores 4.84% EM. Process-level propagation recovery.mABC reports paths during investigation but returns no edges in 274 of 437 cascading incidents. Its mean Edge F1 is 23.45%. Of the three baselines that infer edges after diagnosis (Section 4.1), RCLAgent V2 leads with 45.92% Edge F1 and 67.92% Node F1. By tracing branches while verifying roots,HierarchicalRCAreaches 83.08% Node F1 and 69.66% Edge F1, 23.74 points above RCLAgent V2 on edges. Joint root-and-propagation accuracy.HierarchicalRCAreaches 26.76% RG-EF1 (over 2.5 ×

## 191 PDF p. 12: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p12:191:e89951fdff3c)
RCA-agent’s 10.57%) and 32.27% RG-NF1 (over 2.1× mABC’s 15.29%). RCLAgent V2 omits fault

## 192 PDF p. 12: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p12:192:14ce952f4519)
Table 3. Root-cause, propagation, and root-gated scores (%) on MiniMax-M3.

## 193 PDF p. 12: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p12:193:52a0f9b65b27)
Method

## 194 PDF p. 12: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p12:194:a60571a8c1dd)
Outcome(N o =455)Process(N p =437)Root-Gated

## 195 PDF p. 12: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p12:195:fb1fa1775b51)
EM F1 Prec. Rec. AnySvc PR PR HIT Node F1 Edge F1 RG-NF1 RG-EF1

## 196 PDF p. 12: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p12:196:a43af06208f6)
B. mABC 18.46 21.11 20.79 22.20 48.13 24.49 13.04 41.35 23.45 15.29 9.99

## 197 PDF p. 12: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p12:197:dd5dd4c53037)
C1. RCA-agent 14.95 19.65 18.66 21.87 67.91 42.79 17.16 67.55 37.63 12.70 10.57

## 198 PDF p. 12: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p12:198:b3499bdb657e)
C2. RCLAgent V2 N/A N/A N/A N/A 38.90 37.30 N/A 67.92 45.92 N/A N/A

## 199 PDF p. 12: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p12:199:3551c144226c)
C3. OpsAgent (no PPO) 4.84 5.13 5.05 5.27 46.37 27.00 3.89 53.16 23.81 4.17 3.15

## 200 PDF p. 12: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p12:200:2aec7fef0bcb)
H.HierarchicalRCA38.46 42.27 41.72 43.74 94.29 79.18 36.16 83.08 69.66 32.27 26.76

## 201 PDF p. 13: 4.3 RQ1: Comparison with Domain-Specific RCA Agents (3895c71fdd8187c2:p13:201:6af6c2681854)
HierarchicalRCA: Joint Diagnosis and Propagation Reconstruction types and is excluded. Requiring the right fault type lowers PR from 79.18% to 36.16% forHierar- chicalRCAand from 42.79% to 17.16% for RCA-agent. Even on PR HIT,HierarchicalRCAmore than doubles the best baseline.

## 202 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:202:450c94138ee0)
4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones

## 203 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:203:dcb32ac1e491)
Root-cause and joint accuracy across backbones.Table 4(a) compares Deep Research (DR),

## 204 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:204:7cc51b911674)
adapted Claude Code (CC), andHierarchicalRCA(H) across four LLM backbones. On every model, HierarchicalRCAleads both baselines on EM (by 6.59–18.68 percentage points over CC; 11.21–

## 205 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:205:91edb5c876e8)
21.32 over DR) and RG-Edge F1 (by 2.70–11.62 over CC; 5.22–16.59 over DR). Stronger backbones

## 206 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:206:5a65e6b57c09)
also unlock larger gains forHierarchicalRCAthan for general-purpose agents. Moving from the

## 207 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:207:6ef60f93995f)
other three models to DeepSeek 4.1 Flash liftsHierarchicalRCAfrom 36.26%–38.46% to 47.91%

## 208 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:208:9d329f1438ea)
EM and from 26.14%–28.13% to 37.73% RG-Edge F1. Under the same backbone, CC and DR remain below 30% EM (29.23% and 26.59%, respectively). Separating L1 Agent tracing, independent L2 Agent auditing, Meta Agent follow-ups, and Synthesis Agent arbitration turns stronger reasoning directly into more accurate diagnoses. Consistency across microservice systems.On DeepSeek 4.1 Flash,HierarchicalRCAleads

## 209 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:209:d9863611140f)
both baselines in EM, F1, RG-Node F1, and RG-Edge F1 on all three systems (Table 4(b)). Its EM

## 210 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:210:965e9e021986)
and RG-Edge F1 reach 51.27% and 38.32% on Train Ticket, 43.92% and 38.47% on Hotel Reservation,

## 211 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:211:980f15ea385d)
and 37.50% and 28.62% on OTel Demo, where it ties CC at 27.59% PRHIT. Evidence grounding via SQL executability.HierarchicalRCAreplays cited SQL before

## 212 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:212:8ecb73684af4)
export (Section 3.6). Its SQL Exec exceeds DR’s on every backbone (98.99%–99.84% vs. 93.17%–97.28%,

## 213 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:213:99daeb24d8ff)
Table 4(a)). CC requires no SQL citations.

## 214 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:214:d4090ffc86e0)
Why un-gated graph scores and joint scores diverge.Table 4(a) shows an apparent rever-

## 215 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:215:e4a4bc7d0252)
sal: a general-purpose agent leads un-gated PR, Node F1, and Edge F1 on every backbone, yet HierarchicalRCAwins RG-Node F1 and RG-Edge F1 on every backbone. On DeepSeek 4.1 Flash,

## 216 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:216:5a9f2528581a)
CC edges ahead on Edge F1 (78.02% vs. 76.73%) and DR leads on Node F1 (87.37% vs. 85.90%). Yet

## 217 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:217:d95d145c51de)
HierarchicalRCAleads both by 11.62–16.59 points on RG-Edge F1 (37.73% vs. 26.11% CC and

## 218 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:218:2976648206e5)
21.14% DR). This reversal reflects a clear design trade-off. General-purpose agents can emit broad propagation graphs without per-hop independent auditing, lifting un-gated overlap even while their low EM (20.66%–31.87%) leaves most graphs tied to wrong roots. In contrast,HierarchicalRCA enforces strict verification. L2 Agents independently audit each root, fault type, and impact direc-

## 219 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:219:a2efc82b4d76)
tion. Meanwhile, the Synthesis Agent enforces continuous verified prefixes (Equation 3), blocks

## 220 PDF p. 13: 4.4 RQ2: Comparison with General-Purpose Agents Across LLM Backbones (3895c71fdd8187c2:p13:220:8709d45d2d87)
unresolved direction conflicts, and replays cited SQL. Trimming weakly supported edges makes un-gated scores slightly more conservative, but yields far more accurate roots (36.26%–47.91% EM) and trustworthy root-gated graphs.

## 221 PDF p. 13: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p13:221:db4bc3b7af79)
4.5 RQ3: Joint Diagnostic Accuracy On 437 cascading incidents, we decompose mean Edge F1 and trace joint success across thresholds

## 222 PDF p. 13: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p13:222:ca8cc56096f4)
(Section 4.2, Equations 5–7). Figure 5 covers all seven methods on MiniMax-M3 and DR, CC, andHi-

## 223 PDF p. 13: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p13:223:23befe4c546c)
erarchicalRCAon DeepSeek 4.1 Flash. RCLAgent V2 lacks fault types, so only its un-gated Edge F1

## 224 PDF p. 13: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p13:224:814e5de8e287)
is shown. Table 5 extends the comparison of DR, CC, andHierarchicalRCAto all four backbones.

## 225 PDF p. 13: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p13:225:a7832fe4aa83)
How much conventional Edge F1 comes from wrong roots?Across every typed method

## 226 PDF p. 13: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p13:226:ef2307d1ab2c)
and backbone in Figure 5(a) and Table 5, more than half of conventional Edge F1 comes from

## 227 PDF p. 13: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p13:227:4cbca18edf83)
misdiagnosed incidents. General-purpose agents earn 66.53%–79.34% (ρwrong) of their un-gated

## 228 PDF p. 13: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p13:228:1f61bc6dc029)
score when the root diagnosis is wrong.HierarchicalRCAlowers ρwrong on every backbone to

## 229 PDF p. 13: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p13:229:23c4eafbeced)
50.83%–63.84%, while still winning RG-Edge F1 across all four models. It cutsρwrong by 2.99–15.70

## 230 PDF p. 13: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p13:230:ace5d0f99645)
points below CC and 8.18–21.08 points below DR. On MiniMax-M3 (Figure 5(a), Table 3), it outper-

## 231 PDF p. 13: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p13:231:a28d4a16f0d9)
forms domain-specific agents by 2.5×–8.5× in RG-Edge F1 (26.76%). Although mABC shows a lower

## 232 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:232:0ddb471fa55a)
Table 4. Diagnostic results (%). Bold marks the best score, including ties.

## 233 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:233:ab5aaa80815a)
(a) Diagnostic accuracy and SQL executability across four LLM backbones Group Metric DeepSeek 4.1 Flash MiniMax-M3.1-Flash MiniMax-M3 GLM-5.3-Flash DR CC H DR CC H DR CC H DR CC H Outcome

## 234 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:234:42669d54ee18)
(No =455)

## 235 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:235:4a1d24c08e90)
EM 26.59 29.2347.9125.05 24.6236.2620.66 31.8738.4625.49 25.7138.02

## 236 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:236:d1ec8ede509d)
F1 32.32 31.3951.7629.68 26.8140.8628.34 34.2942.2731.38 30.0742.42

## 237 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:237:6cab2414274f)
Precision 31.15 31.1051.1728.64 26.5640.2626.56 33.9641.7230.01 29.1641.72

## 238 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:238:f42f700f959f)
Recall 34.73 31.9853.0831.98 27.4742.5332.86 35.0543.7434.73 31.9844.07

## 239 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:239:cbaea388ec3e)
AnySvc 94.51 83.0894.73 94.9575.38 93.8598.0294.95 94.29 90.3394.2992.75

## 240 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:240:e083bd83e9d3)
Process

## 241 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:241:081359d252f2)
(Np =437)

## 242 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:242:8c595457621d)
PR90.1681.69 85.5891.7673.91 82.8494.9791.30 79.18 83.3092.4578.03

## 243 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:243:5c92d9e2ef01)
Node F187.3780.32 85.9089.1570.50 82.2288.1687.16 83.08 81.9487.9779.67

## 244 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:244:0963a1dfe8df)
Edge F1 75.2678.0276.7377.6565.03 72.29 71.5376.5169.66 64.5480.0168.00

## 245 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:245:f526af4319ee)
SQL Exec 97.28 —99.8493.51 —99.7493.17 —98.9996.33 —99.31

## 246 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:246:d467780da955)
Root-Gated

## 247 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:247:081359d252f2)
(Np =437)

## 248 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:248:15f1a79c975e)
RG-Node F1 23.64 26.4641.7822.98 22.2130.0418.41 27.0932.2723.51 24.1132.45

## 249 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:249:62d110ea2dd7)
RG-Edge F1 21.14 26.1137.7320.92 21.5726.1414.78 24.0626.7621.42 22.8828.13

## 250 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:250:65468e081107)
(b) Root-cause accuracy, typed path reachability, and root-gated scores by system on DeepSeek 4.1 Flash System EM F1 PR HIT RG-Node F1 RG-Edge F1 DR CC H DR CC H DR CC H DR CC H DR CC H

## 251 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:251:96b3c2ca2ae7)
Train Ticket 25.82 27.2751.2732.27 28.1854.9733.09 28.2552.0424.32 26.3444.4120.38 24.9538.32

## 252 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:252:4686f860129c)
OTel Demo 18.75 25.0037.5029.17 33.3345.3124.1427.59 27.5913.10 18.3931.6412.64 17.2428.62

## 253 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:253:26df06a5f979)
Hotel Reservation 29.73 33.7843.9233.11 36.9447.1828.06 35.9744.6024.52 28.3738.8124.39 30.2238.47

## 254 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:254:2981f33e8f50)
(a) Threshold-Free Edge F1 Attribution (%) (b) Joint-Success Curves S(τ) (AUC = RG-Edge F1)

## 255 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:255:3cdf3d42dffc)
RG-Edge F1 (EM = 1)

## 256 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:256:9c8812545f29)
Δtype (Wrong type)

## 257 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:257:3f6a94e244d3)
Δset (Extra/miss svc)

## 258 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:258:2177234ef2c1)
Δmiss (No root hit)

## 259 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:259:1eed8a07b4c3)
0 20 40 60 80

## 260 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:260:8485cbdca324)
Mean Edge F1 (%) MiniMax-M3 (all seven methods) DeepSeek 4.1 Flash A1. Deep Research 14.8 71.5% A2. Claude Code (adapted) 24.1 76.5% B. mABC 10.0 23.5% C1. RCA-agent 10.6 37.6% C2. RCLAgent V2 45.9% (EM N/A) C3. OpsAgent (no PPO) 23.8% H. HierarchicalRCA 26.8 69.7% A1. Deep Research 21.1 75.3% A2. Claude Code (adapted) 26.1 78.0% H. HierarchicalRCA 37.7 76.7%

## 261 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:261:a99f10ced5a8)
Joint Success S(τ) (%)

## 262 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:262:01460e909658)
0 10 20 30 40

## 263 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:263:0d4bec4be3c8)
0.0 0.2 0.4 0.6 0.8 1.0

## 264 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:264:8841e04b36c0)
MiniMax-M3 S(1.0) H (26.8%) H: 14.0% A2 (24.1%) A2: 12.8% A1 (14.8%) A1: 5.0% C1 (10.6%) C1: 8.2% B (10.0%) B: 7.1% C3 (3.1%) C3: 2.3%

## 265 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:265:a234be61deb7)
Joint Success S(τ) (%)Edge F1 threshold τ

## 266 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:266:cf19a6c1b0bd)
Shaded AUC = RG-Edge F10

## 267 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:267:710c7b56c1ac)
10 20 30 40 50

## 268 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:268:0d4bec4be3c8)
0.0 0.2 0.4 0.6 0.8 1.0

## 269 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:269:7039f498b4a3)
DeepSeek 4.1 Flash S(1.0) H (37.7%) H: 19.5% A2 (26.1%) A2: 18.8% A1 (21.1%) A1: 11.9%

## 270 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:270:0a4647251a96)
Fig. 5. Joint diagnostic evaluation (Np = 437): (a) Edge F1 decomposition by root outcome; (b) joint-success

## 271 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:271:b3434d3de767)
curvesS(τ)(area=RG-Edge F1).

## 272 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:272:df3fb653b534)
Table 5. Wrong-root Edge F1 decomposition across four backbones (%). Bold marks the lowestρ wrong.

## 273 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:273:485ec4847033)
Metric DeepSeek 4.1 Flash MiniMax-M3.1-Flash MiniMax-M3 GLM-5.3-Flash DR CC H DR CC H DR CC H DR CC H

## 274 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:274:6515639b0619)
ΔEF1 54.12 51.91 39.00 56.73 43.46 46.15 56.76 52.45 42.89 43.12 57.13 39.87

## 275 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:275:15296cf58b76)
ρwrong↓71.91 66.5350.8373.06 66.8363.8479.34 68.5661.5866.81 71.4158.63

## 276 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:276:85b65112a2ef)
Δtype 43.86 46.34 33.12 43.58 38.74 38.10 39.72 48.14 36.39 22.65 47.63 31.05

## 277 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:277:59a806bd3bdd)
Δset 7.04 2.26 3.11 10.58 2.84 5.36 16.42 1.96 4.10 16.51 6.38 6.27

## 278 PDF p. 14: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p14:278:8044c2cd1729)
Δmiss 3.21 3.31 2.77 2.57 1.88 2.69 0.62 2.36 2.40 3.95 3.12 2.55

## 279 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:279:593bbbb8d328)
HierarchicalRCA: Joint Diagnosis and Propagation Reconstruction

## 280 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:280:f8fa2e03eaae)
ρwrong (57.42%, fromE= 23.45%and 9.99% RG-Edge F1 in Table 3), that stems from very sparse

## 281 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:281:ff0f25c13cb6)
graphs and yields less than two-fifths ofHierarchicalRCA’s root-gated score. Crucially, this

## 282 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:282:bb238639c881)
gap does not merely reflect low EM. Even on misdiagnosed incidents (EM= 0), general-purpose

## 283 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:283:68f5e0ef2eaf)
agents still average 57.21%–76.82% Edge F1, andHierarchicalRCAaverages 64.29%–73.78%. Even

## 284 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:284:e5b67765b310)
when a method recovers the exact graph ( Edge F1= 1.0), its root diagnosis remains wrong in

## 285 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:285:aec7629b44bd)
47.37%–81.03% of cases. On DeepSeek 4.1 Flash, for instance, this error rate reaches 63.89% for DR,

## 286 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:286:cc6e3a782851)
59.00% for CC, and 49.10% forHierarchicalRCA. Conventional graph overlap must therefore be evaluated alongside root-gated scores. Which root errors drive wrong-root graph credit?Across backbones, finding the exact root

## 287 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:287:d779f621e2ab)
services but mislabeling the fault type (Δtype in Equation 6) accounts for 77.9%–91.8% of wrong-root

## 288 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:288:848359b4fcdc)
Edge F1 for both CC andHierarchicalRCA. Agents often follow anomalies to the right services yet misclassify the underlying fault type. Because L2 Agents independently verify each origin and

## 289 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:289:c4f7d363d9f4)
fault type before the Synthesis Agent merges paths,HierarchicalRCAlowers Δtype below CC

## 290 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:290:e7257bb06853)
on all four backbones (by 16.58 points on GLM-5.3-Flash and 13.22 on DeepSeek 4.1 Flash). Its Δset

## 291 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:291:1d33ca3fe820)
stays below DR’s (3.11–6.27 vs. 7.04–16.51 points), and missing every required service (Δmiss) adds

## 292 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:292:4dfcc959af17)
only 2.40–2.77 points. Joint success across all graph-quality thresholds.On MiniMax-M3,HierarchicalRCA

## 293 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:293:1d2c948bb44e)
matches or exceeds all five typed baselines at every threshold (Figure 5(b), Equation 7). At exact

## 294 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:294:dd1ac3b2b7ea)
graph recovery (τ= 1.0), joint success reaches 14.0%, versus 12.8% for CC, 5.0% for DR, and 2.3%–

## 295 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:295:c9cc4ec8179e)
8.2% for domain-specific agents. On DeepSeek 4.1 Flash,HierarchicalRCAleads by a wide margin

## 296 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:296:4a53e43faee4)
at low and intermediate thresholds and also leads atτ= 1.0(19.5% vs. 18.8% for CC and 11.9% for

## 297 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:297:746537105574)
DR). Its curve has the largest area (37.73% RG-Edge F1 vs. 26.11% for CC and 21.14% for DR). Joint

## 298 PDF p. 15: 4.5 RQ3: Joint Diagnostic Accuracy (3895c71fdd8187c2:p15:298:32f53f1d7f3a)
success declines asτrises, highlighting the difficulty of recovering both roots and edges exactly.

## 299 PDF p. 15: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p15:299:04fda68cb0d2)
4.6 RQ4: Architectural Mechanisms and Topology Controls

## 300 PDF p. 15: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p15:300:b9810f892ee0)
Table 6 examines the three propagation errors in Figure 1(b)–(c) on GLM-5.3-Flash. We disable cov-

## 301 PDF p. 15: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p15:301:09bdb20e5d60)
erage maintenance and independent L2 review separately under the same investigation budget and compareHierarchicalRCAwith two deterministic call-graph rules. Each panel reports the target error, graph recovery, and joint accuracy (Section 4.2). Panels (a)–(b) require exact root services and fault types for root-gated scores. Panel (c) gates on exact services because the rules omit types.

## 302 PDF p. 15: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p15:302:1be0b33397da)
Parallel-branch coverage (Table 6(a)).We disable persistent branch tracking (Fr ), Meta Agent

## 303 PDF p. 15: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p15:303:bfa44adcdc0d)
follow-ups, and Synthesis Agent requests to reopen investigations. L1 Agents can still fork paths ini- tially, and L2 Agent review stays active. A single path satisfies PR even if theworkerbranch is missing

## 304 PDF p. 15: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p15:304:da5d52a14d58)
(Figure 1). We therefore measurebranch omission(Miss), the fraction of services with multiple out-

## 305 PDF p. 15: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p15:305:e69778462686)
going reference edges for which at least one is missing. Coverage maintenance raises fully recovered

## 306 PDF p. 15: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p15:306:310c05bbf531)
branch points from 23 to 99 of 347 (4.3× under this strict all-or-nothing criterion), cutting Miss from

## 307 PDF p. 15: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p15:307:c4f44b89f95a)
93.37% to 71.47%. It lifts PR by 28.14 points, Edge F1 by 22.69, RG-NF1 by 4.72, and RG-EF1 by 9.62.

## 308 PDF p. 15: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p15:308:d7a062f3b248)
Independent L2 review (Table 6(b)).Without L2 Agent review, L1 Agents submit paths and

## 309 PDF p. 15: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p15:309:6cf49c622091)
claims directly to the Meta Agent. For reference-linked service pairs, thedirection error rate(DirErr) is the fraction of predicted edges reversing an annotated relation, scoring each direction separately. Removing the L2 Agent nearly doubles DirErr from 4.25% to 8.37%, with increases across all three systems. Of 530 pairs reported by both runs with a unique reference direction,HierarchicalRCA correctly orients 34 that the ablated variant reverses, versus only 8 in reverse. Without the L2 Agent,

## 310 PDF p. 15: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p15:310:78a18f384ea6)
PRHIT falls from 36.84% to 25.63%, Edge F1 drops by 17.86 points, RG-NF1 by 3.68, and RG-EF1 by

## 311 PDF p. 15: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p15:311:85933e9e73d6)
7.74. Propagation recovery with correct roots and prefix continuity.Do these gains persist when all three configurations identify the exact roots? On the 80 propagation incidents where all three recover the exact root services and fault types,HierarchicalRCAreaches 74.76% Edge F1, compared

## 312 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:312:6cde6fdac9e9)
Table 6. Ablations and topology controls on GLM-5.3-Flash (%, except mean predicted edges| ˆE|).

## 313 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:313:82ead3510d27)
(a) Coverage maintenance ablation (Challenge 1: parallel-branch coverage) Condition Miss↓PR↑Edge F1↑RG-NF1↑RG-EF1↑

## 314 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:314:f32f1575c908)
FullHierarchicalRCA71.47 78.03 68.00 32.45 28.13

## 315 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:315:f5661f872faf)
w/o Coverage Maintenance 93.37 49.89 45.31 27.73 18.51

## 316 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:316:9227a18a05ae)
(b) Independent L2 Agent review ablation (Challenge 2: propagation direction and typed reachability) Condition DirErr↓PR HIT↑Edge F1↑RG-NF1↑RG-EF1↑

## 317 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:317:acb26e552099)
FullHierarchicalRCA4.25 36.84 68.00 32.45 28.13

## 318 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:318:8f969ec78227)
w/o L2 Agent 8.37 25.63 50.14 28.77 20.39

## 319 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:319:ff0944a523ce)
(c) Deterministic call-graph expansion (Challenge 1: intermediate-hop recovery) Condition Skip↓ | ˆE|Edge F1↑RG-NF1 svc↑RG-EF1 svc↑

## 320 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:320:96595d68dd5a)
FullHierarchicalRCA0.552.9168.00 67.82 59.18

## 321 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:321:a5424ce0457c)
Seed One-hop 4.64 3.90 54.10 28.60 22.51

## 322 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:322:e4230040937a)
Seed Bounded Paths 4.24 3.77 61.66 30.82 26.29

## 323 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:323:c417e3bc4fd2)
with 45.88% without coverage maintenance and 57.35% without L2 review. We also replay synthesis

## 324 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:324:a96f1617bf5b)
on identical first-round investigation records to verify prefix continuity (Equation 3): enforcing the

## 325 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:325:4771dd49fc08)
rule eliminates all 11 missing-prefix edges across 10 incidents (from 2.03% of 542 eligible edges down

## 326 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:326:2aa92e734abf)
to 0.00% of 537), while keeping root-cause accuracy identical on all ten affected incidents (10/10).

## 327 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:327:42d602c82813)
Beyond call-graph reversal (Table 6(c)).Both controls reverse observed calls from the same

## 328 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:328:6683d04a2399)
first-round Seed candidates asHierarchicalRCA.Seed One-hoplinks candidates to direct callers. Seed Bounded Pathskeeps all shortest paths of up to eight hops from candidates to Seed-identified symptoms. Theshortcut rate(Skip) is the fraction of predicted edges that bypass intermediate

## 329 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:329:f39c54e791ca)
services without a direct reference edge, such aspayment→frontendin Figure 1.HierarchicalRCA

## 330 PDF p. 16: 4.6 RQ4: Architectural Mechanisms and Topology Controls (3895c71fdd8187c2:p16:330:076e4678e653)
cuts Skip to 0.55% (vs. 4.64% and 4.24%), predicts fewer edges, and achieves higher Edge F1. Iterative verification refines the initial root services, yielding gains of over 32 points on both RG-NF1svc and RG-EF1svc. Even on the 156 propagation incidents where all three identify the exact root services, HierarchicalRCAandSeed Bounded Pathspredict nearly the same number of edges (389 vs. 387) but produce only 1 and 16 shortcuts, respectively.

## 331 PDF p. 16: 4.7 RQ5: Diagnostic Trajectories (3895c71fdd8187c2:p16:331:f325fa7001f3)
4.7 RQ5: Diagnostic Trajectories

## 332 PDF p. 16: 4.7 RQ5: Diagnostic Trajectories (3895c71fdd8187c2:p16:332:6726e1d3f823)
Why rule outotel-collector?In Figure 6 (Steps 1–6), /hotels latency rose from 7.24 to 1,723.9 ms

## 333 PDF p. 16: 4.7 RQ5: Diagnostic Trajectories (3895c71fdd8187c2:p16:333:059d27b8f542)
with no errors. L1 Agents checked the Seed Agent’s three candidates (geo,search, andotel-collector) in parallel, tracing howfrontendwaited onsearchandsearchwaited ongeo. The L2 Agent found no spans, logs, or call edges forotel-collectorin either window—placing it off the request path—and saw its CPU peak three minutes after the slowdown began. The L2 Agent rejected CPU stress, so the L1 Agent dropped that branch and asked the Seed Agent to recheckgeo. That recheck showed the median gap fromsearch’s call togeo’s processing start rose from 0.18 to 1,638.7 ms. Where did the delay occur?The L1 Agents forgeoandsearcheach recorded one hop before

## 334 PDF p. 16: 4.7 RQ5: Diagnostic Trajectories (3895c71fdd8187c2:p16:334:f418ee0b0956)
hitting their call limits. The Meta Agent’s first review left the cause unresolved (Figure 6, Steps 7–

## 335 PDF p. 16: 4.7 RQ5: Diagnostic Trajectories (3895c71fdd8187c2:p16:335:aec2e0faaf65)
10), so the Synthesis Agent asked it to review the timing records. Across 65 client–server span pairs,searchwaited 1,659.8 ms on average whilegeo’s processing averaged just 0.155 ms, and the median time from the call to ageolog entry reached 1,642 ms. Because most of the wait preceded processing, the Meta Agent supported a network delay atgeo. The Synthesis Agent then finalized

## 336 PDF p. 16: 4.7 RQ5: Diagnostic Trajectories (3895c71fdd8187c2:p16:336:2b698ff3f851)
that diagnosis (EM = 1) and joined the recorded hops intogeo→search→frontend(Edge F1 = 1.00).

## 337 PDF p. 17: 4.7 RQ5: Diagnostic Trajectories (3895c71fdd8187c2:p17:337:593bbbb8d328)
HierarchicalRCA: Joint Diagnosis and Propagation Reconstruction

## 338 PDF p. 17: 4.7 RQ5: Diagnostic Trajectories (3895c71fdd8187c2:p17:338:213fb3e24415)
Which investigations informed the final diagnosis?Figure 7 tracks 1,736 path chains across

## 339 PDF p. 17: 4.7 RQ5: Diagnostic Trajectories (3895c71fdd8187c2:p17:339:772c62164eb5)
455 MiniMax-M3 incidents. Before the Meta Agent’s first assessment, L2 Agents reviewed 743 chains and 183 triggered reseeding. The Meta Agent then selected chains for follow-up, while the Synthesis Agent chose which records supported each root or edge, returning to the Meta Agent

## 340 PDF p. 17: 4.7 RQ5: Diagnostic Trajectories (3895c71fdd8187c2:p17:340:eba133546b63)
28 times across 27 incidents to settle open questions. Final diagnoses drew on 328 of 661 chains

## 341 PDF p. 17: 4.7 RQ5: Diagnostic Trajectories (3895c71fdd8187c2:p17:341:35452869820d)
with follow-up (49.6%) and 403 of 1,075 without it (37.5%). Follow-up raised the selection rate, yet

## 342 PDF p. 17: 4.7 RQ5: Diagnostic Trajectories (3895c71fdd8187c2:p17:342:c55ea9ebc2c9)
retained chains without follow-up still supplied over half of all 731 selected histories—confirming the value of both targeted follow-up and preserving the full archive. 5 Related Work Graph-based diagnosis and propagation reconstruction.Graphs support two related goals in RCA. For root localization, Chain-of-Event learns weighted event causal graphs [36], MetaRCA builds local diagnostic graphs from reusable causal knowledge [16], and TORAI fuses multiple telemetry sources when call graphs are incomplete [24]. For propagation analysis, the paths themselves explain the incident. ErrorPrism traces function-level error paths via static analysis and LLM-guided search [26], while ProAlert validates fault paths to group related alerts [5]. At the service level, LagRCA traces subgraphs from time-lagged correlations [43], and TCRCA pairs topology-guided causal inference with anomaly-aware path search [14]. Unlike these methods,HierarchicalRCAactively revises service-level propagation graphs during investigation, dropping a refuted hop while preserving earlier supported hops and parallel branches. LLM agents for operational diagnosis.Recent multi-agent frameworks organize investigation by service topology, telemetry modality, or reasoning state—such as GALA [ 29], AMER-RCL [41], OpsLens [11], and Graph of States [18]. Our evaluated domain-specific baselines similarly combine specialist roles or recursive search over telemetry (mABC [45], RCA-agent [33], RCLAgent V2 [40],

## 343 PDF p. 17: 4.7 RQ5: Diagnostic Trajectories (3895c71fdd8187c2:p17:343:98f969d968fb)
and OpsAgent [19]). Three recent designs are especially close to ours. RCAFlow translates trou- bleshooting workflows into behavior-tree task plans and uses Git-style branching to isolate execu- tion paths [10]. SpecRCA separates hypothesis drafting from parallel root-cause verification [42]. Agent Role 1. Initial Candidates 2. Independent Review 3. Reseeding & Recorded Paths Seed Agent 1 Propose origins geo search otel-collector 5 Recheck timing Median gap before geo starts: 0.18 ms → 1,638.7 ms Return: 0.14 → 0.29 ms L1 Agents geo · search · otel-collector Family: otel-collector (S03) Families: geo (S01), search (S02) 2 Trace calls 3 Audit & reseed 6 Two unfinished paths S01: search calls geo wait 0.48 → 1,659.8 ms S02: frontend calls search /hotels 7.24 → 1,723.9 ms S03: otel-collector CPU rise otel-collector Request L2 review (S03-C01) After review (4) Retract otel-collector Invoke reseed toward geo geo search S01-C01 · mean handler 0.155 ms search frontend S02-C01 · /hotels · 0% errors L2 Agent 4 Reject origin otel-collector 0 trace spans · 0 app logs 0 call edges in both windows Node CPU only 0.003 → 0.019 Origin & type contradicted

## 344 PDF p. 17: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p17:344:1bc7eefbff9d)
4. First Pass & Review Request 5. Review & Joint Diagnosis Meta Agent Synthesis Agent 7 First pass unresolved 8 Return to Meta 9 Review recorded evidence 10 Joint diagnosis Too little budget for further checks Root and fault type remain open 65 span pairs: mean wait 1,659.8 ms Median time to geo log: 1,642 ms Support geo (network_delay) Check the root, fault type, and direction request_meta_review geo search frontend Root: geo (network_delay) Merged S01-C01 + S02-C01 Investigation Review / follow-up Steps 1–10 MiniMax-M3 · Hotel Reservation Fig. 6. Diagnostic trajectory for a Hotel Reservation incident on MiniMax-M3.

## 345 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:345:4bd1acc5e260)
455 incidents · 1,736 investigated chain histories MiniMax-M3 Candidate families Branch exploration & independent review Incident-wide review Targeted follow-up & reseeding Historical synthesis Return arbitration & prefix checks Seed Agent L1 Agents L2 Agent Meta Agent Synthesis Agent 1,736 start 743 L2 183 reseed 661 targeted follow-up 1,075 retained 28 returns (27 cases) 731 selected 1,005 unselected Investigation Review / follow-up Retained / synthesis Synthesis → Meta: 28 returns (27 incidents) Stage order Repeated cycles folded Fig. 7. Investigation histories on MiniMax-M3. We count each chain once across all its revisions. DiagGuard adds grounding and verification checks around localization agents to catch evidence- handling errors [17]. In contrast,HierarchicalRCArequires no predefined workflow plans and attaches each independent L2 Agent review to a specific revision of a concrete propagation path. Each review audits the origin service, fault type, and every hop’s impact direction separately. When new evidence alters a path, the L1 Agent and L2 Agent reassess the revised explanation while

## 346 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:346:529cf3581d34)
keeping unaffected branches and earlier verified hops intact for the Synthesis Agent (Figure 6).

## 347 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:347:3d8ee1f7615b)
Process-aware RCA evaluation.Early benchmarks—including OpenRCA 1.0, RCAEval, AIOpsLab,

## 348 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:348:e38952790ed6)
RCABench, and AIOps2025 (Table 2(a))—focus on root localization without verified service-level

## 349 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:349:e8617714a395)
propagation graphs [3, 6, 9, 25, 33]. Recent studies show why outcome-only scoring falls short:

## 350 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:350:ac4662ac84f6)
simplified setups can overstate localization accuracy [9], and trajectory analyses expose omitted evidence, misinterpretations, and unsupported inferences [17]. To evaluate reasoning processes directly, Cai et al. pair AIOps2025 with RCA100, adding causal chains and step-wise evidence scoring [3]. OpenRCA 2.0 further supplies verified service-level propagation graphs and Path Reachability across multi-system incidents [1, 8]. Complementary to these benchmarks, our root- gated metrics (RG-Node F1 and RG-Edge F1) directly isolate how much conventional graph overlap comes from exact versus incorrect root diagnoses. 6 Threats to Validity Construct validity.Actionable remediation depends on both the faulty service and its fault type:

## 351 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:351:a1b3447b6c10)
network delay and slow processing atgeoshare one path yet demand different fixes (Figure 6).

## 352 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:352:a69f2972205a)
Under a relaxed service-only gate—adding Δtype back to RG-Edge F1 (Equation 6)—general-purpose

## 353 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:353:c7700594c757)
agents can slightly edge ahead on graph overlap via broader recall, whereas once the fault type

## 354 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:354:235e16493618)
must also be exact,HierarchicalRCAleads on all four backbones (Table 4(a)). Likewise, SQL Exec

## 355 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:355:6273e5f798e2)
checks that cited queries return telemetry rather than running live interventions, so separating

## 356 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:356:b9a303589017)
competing causes relies on cross-modal checks (Figure 6), standard for observational RCA.

## 357 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:357:8cbd616276bd)
Internal validity.Comparing heterogeneous agents under a shared 200-model and 400-tool call cap cannot equalize exact token cost or latency, and inferring edges for the three root-focused baselines without extra queries may limit their graph recall. We keep those adapters query-free to preserve each baseline’s native diagnosis within the shared budget, and pair them with native-graph baselines (mABC, DR, and CC) so our findings do not rest on adapters alone. In RQ4 (Section 4.6), disabling coverage maintenance or independent L2 Agent review changes what telemetry agents query next, so end-to-end scores reflect both the module and the resulting search path. To confirm graph gains do not just come from solving more roots, we compare the 80 cases reported there

## 358 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:358:341219180116)
where all three variants find exact roots;HierarchicalRCAstill leads in Edge F1. For Equation 3’s

## 359 PDF p. 18: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p18:359:bef4506a15d8)
prefix rule, replaying the Synthesis Agent on identical records directly isolates its effect.

## 360 PDF p. 19: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p19:360:1f119e3c1ec3)
HierarchicalRCA: Joint Diagnosis and Propagation Reconstruction External validity.OpenRCA 2.0 is the only public benchmark with verified service-level propaga- tion graphs across three microservice architectures. Its controlled fault injection and single-root majority (18 of 455 incidents require multiple active roots) reflect benchmark scope, while domain- specific baselines run on MiniMax-M3 alongside four backbones for general-purpose agents. Finally, LLM nondeterminism and provider updates can cause modest run-to-run variance. 7 Conclusion Locating a faulty service alone leaves parallel branches unexplained, whereas tracing affected services can still misidentify the underlying fault. We presentedHierarchicalRCA, a hierarchical multi-agent framework that solves root-cause diagnosis and propagation reconstruction together. A Seed Agent and parallel L1 Agents explore candidate branches, while independent L2 Agents audit each origin, fault type, and impact direction. The Meta Agent directs follow-ups across families, and the Synthesis Agent assembles complete paths backed by replayable SQL. To measure both tasks fairly, we introduced Root-Gated Node F1 and Edge F1, crediting graph overlap only when the full root diagnosis is exact. Across 455 incidents from three systems and four backbones, misdiagnosed incidents drive over half of conventional Edge F1 for every method.HierarchicalRCAleads

## 361 PDF p. 19: 4. First Pass & Review Request 5. Review & Joint Diagnosis (3895c71fdd8187c2:p19:361:8c4193ed48ab)
both general-purpose agents on every backbone, reaching 47.91% EM, 37.73% RG-Edge F1, and 99.84% SQL executability on DeepSeek 4.1 Flash. On MiniMax-M3, it also more than doubles the strongest domain-specific baselines in EM and RG-Edge F1. Ablations on GLM-5.3-Flash confirm that coverage maintenance, independent L2 Agent review, and telemetry-grounded tracing cut branch omissions, direction errors, and shortcut edges while lifting RG-Edge F1 by 7.74–9.62 points. Together, hierarchical role separation and root-gated evaluation provide a reliable foundation for accurate, telemetry-grounded incident diagnosis. Data Availability We use the public telemetry and labels from OpenRCA 2.0 [1, 8], exposing ground-truth labels only to the evaluator. Our replication package (workflows, baseline adapters, prompts, configurations, evaluation scripts, and recorded predictions) is available at https://anonymous.4open.science/r/ HierarchicalRCA-4243/.
