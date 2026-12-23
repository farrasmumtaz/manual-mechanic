# Bearing Fault Diagnosis with Tool-Augmented LLM Agents: A Rule-Verified Multi-Agent System for Collaborative Manufacturing

Authors: Md Mohsin Uddin Fahim; Md Abubakar Siddique; Sonia M. Pol; Amit J. Lopes
Source: https://doi.org/10.3390/info17121197
License: CC-BY-version-unspecified
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (aea4850e493500e8:p1:1:98a269272532)
Abstract Large language model (LLM) agents are increasingly proposed as partners of maintenance technicians, but their added value over classical methods and the truth of their explanations are rarely tested. This study evaluates a tool-augmented multi-agent LLM system for rolling- bearing fault diagnosis in which fixed rules overwrite every decision that a rule can make: a frequency rule calibrated on training data verifies fault claims, and an escalation rule hands inconsistent cases to a technician. On 360 test cases from 33 Paderborn and XJTU-SY bearings, the system reached a location accuracy of 0.673, matching the peak matcher, a rules-only pipeline (both 0.664), and, post hoc, a single agent under the same rules (0.655), so its diagnostic power comes from the rules, not from multiple agents. It exceeded LLMs without the rules by more than 30 percentage points, yet 79% of its reports contained a statement contradicted by the tool outputs, although 95–100% of quoted values were correct. Escalation caught inconsistent evidence, but not errors on which the evidence sources agreed, and self-reported confidence did not flag errors (AUROC 0.53). LLM agents can therefore write traceable reports around verified rules, but checking their statements only removes contradictions; it does not verify a report. Keywords: fault diagnosis; large language models; multi-agent systems; human–AI collaboration; predictive maintenance; explainable AI; rolling bearings; Industry 5.0

## 2 PDF p. 1: 1. Introduction (aea4850e493500e8:p1:2:80019e066b1f)
1. Introduction Rolling bearings are a leading cause of machine failure, and their condition is rou- tinely monitored through vibration in condition-based maintenance [1]. Envelope analysis matches spectral lines with the characteristic fault frequencies of a bearing [2], whereas con- volutional neural networks (CNNs) classify faults directly from the signal [3,4]. Both deliver a label without an explanation that a technician can check, and CNNs often degrade under changed operating conditions [5,6]. Industry 5.0, in contrast, calls for human-centric deci- sion support in which intelligent systems inform technicians rather than replace them [7,8]. Large language models (LLMs) equipped with tools can select analyses, interpret their out- puts, and explain results in plain language [9,10]. They are therefore increasingly proposed for fault diagnosis and maintenance decision support in manufacturing [11–14]. However, LLMs generate content that their inputs do not support [15], and their stated reasoning may differ from the basis of their answers [16]. It therefore remains open whether their Information 2026, 17, 1197 https://doi.org/10.3390/info17121197

## 3 PDF p. 2: 1. Introduction (aea4850e493500e8:p2:3:b0a83f50959a)
explanations are true of the signal and whether they outperform the classical rules that they could apply. To address this question, this study develops a tool-augmented multi-agent LLM framework for bearing fault diagnosis built on one principle: every decision that a rule can make is made by a rule. LLM agents read vibration data only through deterministic tools, and a frequency rule accepts a fault claim only when the characteristic fault frequencies support it. An escalation rule hands unresolved cases to a technician, and a coordinator writes a report in which every claim cites a logged tool output. The framework is evaluated on a frozen benchmark of 360 test cases that separates the contribution of the rules from that of the language models. Four research questions guide the evaluation: (RQ1) How accurate is the framework compared with classical, learned, LLM, and rules-only baselines? (RQ2) Are the statements in its reports true of the signal? (RQ3) Which agents and rules drive its behavior? (RQ4) Does escalation select the cases that would otherwise be wrong, and when does the framework reduce maintenance cost? Unlike previous LLM-based diagnosis systems, in which the LLM makes the final decision, the proposed framework leaves every decision to a rule and checks the agents’ explanations at the level of statements, not only of quoted values. The novelty is therefore not a new diagnostic method, because the diagnostic power comes from a classical peak-matching

## 4 PDF p. 2: 1. Introduction (aea4850e493500e8:p2:4:4263f1ccef6b)
rule, but from the enforced overwriting of agent decisions by fixed rules and the verification of agent explanations at the level of statements. The main contributions of this work are summarized as follows:

## 5 PDF p. 2: 1. An evaluation design that separates rules from language models: fixed rules overwrite (aea4850e493500e8:p2:5:886de21a81fa)
1. An evaluation design that separates rules from language models: fixed rules overwrite the location, action, and escalation of the agents, and a rules-only pipeline and a single agent under the same rules, added post hoc, isolate what the agents and their number add.

## 6 PDF p. 2: 2. A frozen benchmark of 360 cases from the Paderborn and XJTU-SY datasets, split by (aea4850e493500e8:p2:6:7425e6a4c83f)
2. A frozen benchmark of 360 cases from the Paderborn and XJTU-SY datasets, split by bearing, grouped by distribution shift, and paired with a maintenance cost table.

## 7 PDF p. 2: 3. A statement-level check of LLM explanations against the logged tool outputs, compared (aea4850e493500e8:p2:7:d9f5c44180ed)
3. A statement-level check of LLM explanations against the logged tool outputs, compared with the ratings of two independent industry experts under the same predefined crite- ria, showing that value-level traceability is insufficient for a trustworthy explanation.

## 8 PDF p. 2: 4. A critical evaluation against five baselines, a rules-only pipeline, five ablations, and (aea4850e493500e8:p2:8:a82eaeda24c6)
4. A critical evaluation against five baselines, a rules-only pipeline, five ablations, and three LLM backbones, which reports the failure modes of the agents as openly as their strengths. The remainder of this article is organized as follows: Section 2 reviews related work, Section 3 presents the framework, and Section 4 describes the experiments, while Sections 5–7 present the results, the discussion, and the conclusions.

## 9 PDF p. 2: 2. Related Work (aea4850e493500e8:p2:9:591482c4cbb8)
2. Related Work This section reviews four streams of related work and closes with the research gaps that this study addresses.

## 10 PDF p. 2: 2.1. Signal-Based and Data-Driven Bearing Fault Diagnosis (aea4850e493500e8:p2:10:b11b20e22b85)
2.1. Signal-Based and Data-Driven Bearing Fault Diagnosis Classical bearing diagnosis demodulates the vibration signal around a resonance band and searches the envelope spectrum for the characteristic fault frequencies [2]. Antoni [17] proposed the fast kurtogram, which selects the demodulation band with the highest spectral kurtosis and thereby emphasizes impulsive fault signatures. Smith and Randall [18] applied these methods to a widely used benchmark and found that most, but not all, recordings showed their labeled fault. Chen et al. [19] classified four envelope-spectrum peaks with a naive Bayes classifier and reached over 99% accuracy on two benchmark datasets.

## 11 PDF p. 3: 2.1. Signal-Based and Data-Driven Bearing Fault Diagnosis (aea4850e493500e8:p3:11:79b982be88a7)
Data-driven methods instead learn the mapping from signal to fault class. Zhang et al. [4] designed a CNN with wide first-layer kernels that remained accurate under noise and chang- ing loads, and Wen et al. [3] classified vibration signals converted into images. However, Lei et al. [5] showed that such models degrade when machines or operating conditions differ from the training data. Zhao et al. [6] found that splits placing windows of one bearing in both training and test sets inflate the reported accuracy. Henao Villa et al. [20] confirmed this weakness at scale, since only about one in ten of the predictive maintenance studies that they reviewed used temporal or cross-domain splits. The Paderborn [21] and XJTU-SY [22] datasets support stricter validation, because they include real damage, several operating conditions, and run-to-failure tests. Neither classical nor data-driven methods, however, explain their output in checkable terms or decide when a case should be referred to a person.

## 12 PDF p. 3: 2.2. LLM-Based Fault Diagnosis (aea4850e493500e8:p3:12:c42ed9e79d6d)
2.2. LLM-Based Fault Diagnosis LLMs have been applied to fault diagnosis mainly as classifiers or as reasoning engines. Tao et al. [12] expressed vibration features as text and fine-tuned an LLM that transferred across bearing datasets. Bao et al. [23] combined a CNN with a fine-tuned LLM that ex- plains the spectral evidence of a diagnosis to non-expert staff. Wang et al. [24] proposed DiagLLM, which applies multimodal reasoning to produce explainable bearing fault di- agnoses. Shawon and Kumar [25] benchmarked eight locally runnable LLMs on bearing features and found that an untrained physics rule outperformed all of them. As reasoning engines, LLMs have been combined with structured knowledge and domain models. Ma et al. [14] enhanced an LLM with a knowledge graph for diagnostic reasoning and maintenance decisions towards Industry 5.0. Nie et al. [26] integrated a fault knowledge graph with retrieval-augmented generation for machine tools and offered diag- nostic dialogues to technicians. Chen et al. [13] let an LLM interpret operating conditions described by users and select a suitable domain-specific diagnosis model. These studies mainly report accuracy, and apart from Shawon and Kumar [25], they rarely compare the LLM with the classical rule that it could apply. None of them checks whether the evidence cited by the LLM is true of the signal.

## 13 PDF p. 3: 2.3. Tool-Augmented and Multi-Agent LLM Systems in Manufacturing (aea4850e493500e8:p3:13:361e7c58b3ee)
2.3. Tool-Augmented and Multi-Agent LLM Systems in Manufacturing Tool use lets LLMs act on information beyond their training data. Yao et al. [10] proposed ReAct, which interleaves reasoning steps with tool calls, and Schick et al. [9] trained a model to decide when to call tools. Wu et al. [27] proposed AutoGen, in which several agents with distinct roles converse to solve a task. Du et al. [28] showed that debate among LLM instances improves factual accuracy, which motivates the debate round of the present framework. In manufacturing, Xia et al. [29] used LLM agents to control a modular produc- tion system, and Lim et al. [30] let agents allocate machining tasks in natural language. Cho et al. [31] found an LLM-enhanced digital twin reliable for reporting but not for com- plex diagnosis in semiconductor analytics. Jiang and Hu [32] proposed an agent-enabled predictive maintenance architecture with retrieval-augmented and LLM-based diagnosis, but did not show that it outperforms simpler methods. Di Maggio [33] reviewed LLM agents for predictive maintenance and concluded that decision-support agents are realistic, whereas autonomy requires benchmarks and safety evidence. Ouerghemmi and Ertz [11] reviewed 53 studies of LLMs in digital manufacturing and noted that these models also change the roles of human workers. Most of these studies are feasibility demonstrations, and few report a frozen test set, an ablation of the agents, or the failure modes of the LLM.

## 14 PDF p. 4: 2.4. Reliability of LLM Reasoning and Human–AI Collaboration (aea4850e493500e8:p4:14:eb2402c949e5)
2.4. Reliability of LLM Reasoning and Human–AI Collaboration LLMs hallucinate, that is, they generate content not supported by their inputs [15], and their stated reasoning may not reflect the actual basis of an answer [16]. Huang et al. [34] showed that LLMs cannot reliably correct their own reasoning without external feedback. Zheng et al. [35] found that LLMs acting as judges show position, verbosity, and self- enhancement biases. Darwish et al. [36] therefore paired an LLM agent with a rule-based evaluator, which reduced the hallucination rate of LLaMA-3-8B from 32.6% to 4.7%. To decide which cases a system should not handle alone, selective classification lets a network abstain on uncertain inputs [37]. Temperature scaling calibrates network probabil- ities [38], and conformal prediction provides distribution-free coverage guarantees [39]. Nemani et al. [40] reviewed uncertainty quantification as a prerequisite for trusting data- driven diagnoses and prognoses in engineering. On the human side, Amershi et al. [41] recommended that AI systems show what they can do, how well, and when people should intervene. Kovari [42] found across sectors that opaque decision support erodes trust unless it is combined with human oversight and continuous validation. Dawson et al. [43] further argued that human–agent collaboration in Industry 5.0 cannot be assumed to be trustworthy by default. The present framework is neuro-symbolic in the sense of Garcez and Lamb [44], since

## 15 PDF p. 4: 2.4. Reliability of LLM Reasoning and Human–AI Collaboration (aea4850e493500e8:p4:15:b3eb3800f9b1)
an LLM proposes a fault, and a physics-based rule accepts or rejects it.

## 16 PDF p. 4: 2.5. Research Gaps (aea4850e493500e8:p4:16:4abc5998b124)
2.5. Research Gaps

## 17 PDF p. 4: 2.5. Research Gaps (aea4850e493500e8:p4:17:203883dcb3d1)
Table 1 summarizes the related studies that are closest to this work. As shown in

## 18 PDF p. 4: 2.5. Research Gaps (aea4850e493500e8:p4:18:19dd04eafa89)
Table 1, three research gaps can be identified.

## 19 PDF p. 4: 2.5. Research Gaps (aea4850e493500e8:p4:19:1e417a951568)
Table 1. Summary of related studies on LLM-based diagnosis and decision support.

## 20 PDF p. 4: 2.5. Research Gaps (aea4850e493500e8:p4:20:73380fb33edb)
Study Input Role of the LLM Tools or External Models Multiple Agents Rule-Based Claim Verification Human Handoff Shawon and Kumar [25] Vibration features as text Fault classifier (eight local LLMs) No No No Abstains when models disagree Tao et al. [12] Vibration features as text Fault classifier No No No No Nie et al. [26] Multimodal data and fault text Causal reasoning and maintenance recommenda- tion Knowledge graph No No Dialogue with technicians Chen et al. [13] Described operating conditions Selects diagnosis models Domain- specific models No No Human interaction Cho et al. [31] Digital twin database Analytics orchestrator Query and report tools No No Expert review advised Lim et al. [30] Manufactur- ing tasks Agent commu- nication and task allocation Machine agents Yes No Human instructions

## 21 PDF p. 5: 2.5. Research Gaps (aea4850e493500e8:p5:21:d136de637d30)
Table 1. Cont.

## 22 PDF p. 5: 2.5. Research Gaps (aea4850e493500e8:p5:22:14c763ec156a)
Study Input Role of the LLM Tools or External Models Multiple Agents Rule-Based Claim Verification Human Handoff Bao et al. [23] Spectral features and CNN output Explains the diagnosis CNN classifier No No No Darwish et al. [36] Call-center transcripts Summarizing agent Rule-based evaluator Yes Yes (similarity scoring) No This study Vibration signals through tools Investigation and explanation Seven deterministic tools Yes Yes Rule-based escalation Note: entries summarize what each study reports; “No” means that the feature is not described, not that it is impossible within the approach.

## 23 PDF p. 5: 2.5. Research Gaps (aea4850e493500e8:p5:23:a5ad504eb639)
Table 1 points to three gaps. Studies rarely check whether LLM claims about the signal

## 24 PDF p. 5: 2.5. Research Gaps (aea4850e493500e8:p5:24:972fa93ff72b)
are true or compare LLMs with the classical rules they could apply. No study has designed or tested a division of work in which rules decide, LLMs explain, and technicians settle unresolved cases. Few evaluations use a frozen, bearing-level benchmark with graded distribution shift, so it is unknown whether LLM systems recognize their own errors. Sections 3 and 4 address these gaps.

## 25 PDF p. 5: 3. Proposed Framework (aea4850e493500e8:p5:25:b61652236776)
3. Proposed Framework

## 26 PDF p. 5: 3. Proposed Framework (aea4850e493500e8:p5:26:50b69c25edf4)
Figure 1 shows the framework, which processes each case in nine stages. A case enters

## 27 PDF p. 5: 3. Proposed Framework (aea4850e493500e8:p5:27:a7e49453d91a)
with the information that a maintenance engineer would know (1), and deterministic tools analyze the signal and log every call (2). Agents defined by frozen role prompts share one open-weight LLM (3), and two of them investigate the case independently (4). The verification rule accepts or rejects their claims after an optional debate (5), and the escalation rule decides whether a technician must review the case (6). The framework

## 28 PDF p. 5: 3. Proposed Framework (aea4850e493500e8:p5:28:9a940ea4e33c)
then outputs the action, the handoff, and the report (7–9), illustrated in Figure 1 with test

## 29 PDF p. 5: 3. Proposed Framework (aea4850e493500e8:p5:29:79b64f612f2b)
case seen-0008.

## 30 PDF p. 5: 3.1. Design Principles (aea4850e493500e8:p5:30:9b86876e345c)
3.1. Design Principles Four principles govern the design. First, no raw signal enters a prompt, and the orchestrator injects the case identifier into each tool call, so agents cannot see labels. Second, every evidence item in a report names the tool and the value on which it rests. Third, rules decide, and LLMs explain, since verification, escalation, and the maintenance action are fixed rules whose outputs overwrite any agent text. Fourth, a technician receives every case that the rules cannot settle, together with its evidence trail.

## 31 PDF p. 5: 3.2. Tool Library (aea4850e493500e8:p5:31:b418b9f20f7c)
3.2. Tool Library Seven deterministic tools (Table S2) return small JavaScript Object Notation (JSON) objects and log every call. They compute time statistics, the kurtogram and the envelope spectrum, calculate and match fault frequencies, classify the fault with a CNN and map diagnoses to actions.

## 32 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:32:250470a56229)
Figure 1. Overall framework of the proposed tool-augmented multi-agent LLM system, illustrated

## 33 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:33:2a6b346de60f)
with test case seen-0008. The fault-frequency calculator computes the characteristic fault frequencies from the bearing geometry and the shaft rotation frequency fr of each case [2]. Given Nb rolling

## 34 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:34:4f7cddd73f43)
elements of diameter d, a pitch diameter D and a contact angle φ, the characteristic fault

## 35 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:35:7d4e23c49c40)
frequencies are computed as

## 36 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:36:ac9c63215e48)
fBPFO = Nb

## 37 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:37:142b1282715b)
2 fr(1 − d

## 38 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:38:3309840ae326)
D cos φ), fBPFI = Nb

## 39 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:39:a43bbcaed3ff)
2 fr(1 + d

## 40 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:40:e3b02d585374)
D cos φ) (1)

## 41 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:41:b2456d0f9e2e)
fBSF = D

## 42 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:42:e120940889ee)
2d fr ⎛⎜ ⎝ 1 − ( d

## 43 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:43:6dc8c9bb7145)
D cos φ)

## 44 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:44:3df181dcd875)
2 ⎞⎟ ⎠

## 45 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:45:c764a5ff9ff4)
, fFTF = fr

## 46 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:46:209e0d4b3ef6)
2 (1 − d

## 47 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:47:7a835764b8c0)
D cos φ) (2)

## 48 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:48:04c7c8c951e6)
The peak matcher searches each fault frequency fk and its second and third harmonics

## 49 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:49:b4230523bda5)
in the squared-envelope spectra of two bands, b ∈ B = {0.5–2 kHz, 2–8 kHz}. For each

## 50 PDF p. 6: 3.2. Tool Library (aea4850e493500e8:p6:50:b4e93c25299f)
harmonic, Ab (h fk ) is the largest line within ±2% of h fk , and Mb (h fk ) is the spectrum

## 51 PDF p. 7: 3.2. Tool Library (aea4850e493500e8:p7:51:ed6e3ae5c4c3)
median within ±25 Hz. The evidence score of fault k sums the log-ratios over the harmonics

## 52 PDF p. 7: 3.2. Tool Library (aea4850e493500e8:p7:52:5a2f50e356c0)
and takes the better band:

## 53 PDF p. 7: 3.2. Tool Library (aea4850e493500e8:p7:53:3da65949b814)
Sk = max

## 54 PDF p. 7: 3.2. Tool Library (aea4850e493500e8:p7:54:f5fd797ddc75)
b∈B

## 55 PDF p. 7: 3.2. Tool Library (aea4850e493500e8:p7:55:4e07408562be)
3

## 56 PDF p. 7: 3.2. Tool Library (aea4850e493500e8:p7:56:be27c7179a61)
∑

## 57 PDF p. 7: 3.2. Tool Library (aea4850e493500e8:p7:57:d0edb26d40e1)
h=1

## 58 PDF p. 7: 3.2. Tool Library (aea4850e493500e8:p7:58:93067b7f6fd4)
max(0, log2 Ab(hfk) Mb(hfk)) (3)

## 59 PDF p. 7: 3.2. Tool Library (aea4850e493500e8:p7:59:73e06fb35655)
Fs = { k ∶ Sk ≥ τ }, τ = 3.9 (4)

## 60 PDF p. 7: 3.2. Tool Library (aea4850e493500e8:p7:60:4b2edf64bd89)
Harmonics that coincide with a shaft-speed harmonic within 1 Hz are skipped as

## 61 PDF p. 7: 3.2. Tool Library (aea4850e493500e8:p7:61:3f38cbf7e521)
ambiguous, and the set of supported faults is denoted as the Fs . The threshold τ is calibrated

## 62 PDF p. 7: 3.2. Tool Library (aea4850e493500e8:p7:62:82d01ce6baf7)
on Paderborn training data as the 95th percentile of the best fault score over 719 one-second windows of the three healthy bearings in the training set. The CNN classifier reads both squared-envelope spectra on an order grid from 0.5 to 12 times the shaft speed, so one model serves every speed and rig. It separates outer- from inner-race damage with probabilities calibrated by temperature scaling [38], and a three-class version serves as baseline B1. The maintenance rules monitor healthy bearings, inspect low-severity faults, and replace medium- or high-severity faults. Because no tool measures the extent of damage, every confirmed fault receives the severity “unknown” and thus the action “inspect”.

## 63 PDF p. 7: 3.3. Agents and Interaction Protocol (aea4850e493500e8:p7:63:817557bdc9ff)
3.3. Agents and Interaction Protocol

## 64 PDF p. 7: 3.3.1. Agent Roles (aea4850e493500e8:p7:64:432b60d6bef2)
3.3.1. Agent Roles Five agents share one LLM, and each agent has its own role prompt and its own subset

## 65 PDF p. 7: 3.3.1. Agent Roles (aea4850e493500e8:p7:65:a164b1db0da6)
of tools, as summarized in Table 2.

## 66 PDF p. 7: 3.3.1. Agent Roles (aea4850e493500e8:p7:66:eb4b8d4c16d7)
Table 2. Agents, their tools, and their outputs.

## 67 PDF p. 7: 3.3.1. Agent Roles (aea4850e493500e8:p7:67:ae3bd501090c)
Agent Tools Output Signal analyst Time statistics, kurtogram, envelope spectrum, fault-frequency calculator Claimed location with evidence ML diagnostician CNN classifier Location predicted by the CNN and its reliability Verifier Fault-frequency calculator, peak matcher Verdict on each claim Maintenance planner Maintenance rules Action and cost Coordinator None Final report Each agent reply is one JSON object, either a tool call or a final answer, so results across backbones are not confounded by vendor-specific tool-calling templates.

## 68 PDF p. 7: 3.3.2. Interaction Protocol (aea4850e493500e8:p7:68:558acd2072fa)
3.3.2. Interaction Protocol

## 69 PDF p. 7: 3.3.2. Interaction Protocol (aea4850e493500e8:p7:69:bf568de6395e)
As shown in Figure 2, the signal analyst and the ML diagnostician first investigate

## 70 PDF p. 7: 3.3.2. Interaction Protocol (aea4850e493500e8:p7:70:e8ae3d3aab09)
the case independently, and each claims a fault location. The verification rule accepts a claim c if and only if the peak matcher supports it in its standard bands, and the confirmed location l* is

## 71 PDF p. 7: 3.3.2. Interaction Protocol (aea4850e493500e8:p7:71:103050bcb2f6)
l ∗ =

## 72 PDF p. 7: 3.3.2. Interaction Protocol (aea4850e493500e8:p7:72:b1975ae2c58c)
⎧{{{

## 73 PDF p. 7: 3.3.2. Interaction Protocol (aea4850e493500e8:p7:73:459519d78870)
⎨{{{⎩

## 74 PDF p. 7: 3.3.2. Interaction Protocol (aea4850e493500e8:p7:74:2c8767a9683f)
combined, {outer, inner} ⊆ Fs

## 75 PDF p. 7: 3.3.2. Interaction Protocol (aea4850e493500e8:p7:75:7255bfa6e43b)
argmax

## 76 PDF p. 7: 3.3.2. Interaction Protocol (aea4850e493500e8:p7:76:1b4a78a3109a)
k∈Fs

## 77 PDF p. 7: 3.3.2. Interaction Protocol (aea4850e493500e8:p7:77:da4f68e33412)
Sk, Fs ≠ ∅

## 78 PDF p. 7: 3.3.2. Interaction Protocol (aea4850e493500e8:p7:78:f2b448d777e9)
healthy, Fs = ∅

## 79 PDF p. 7: 3.3.2. Interaction Protocol (aea4850e493500e8:p7:79:8b31f618c356)
(5) An agent whose claim is rejected receives the evidence scores and may revise its claim for up to two debate rounds. The escalation rule then decides on technician review, and the planner maps the confirmed location of a non-escalated case to an action. Finally, the

## 80 PDF p. 8: 3.3.2. Interaction Protocol (aea4850e493500e8:p8:80:fc7f90120bef)
coordinator writes the report, and any field that differs from the rule values is overwritten and logged. The verification rule replaced an LLM verifier after the development pilot, in which Qwen3-8B confirmed “healthy” in about 20 of 60 cases despite peak-matcher support. The LLM verifier still runs, without influencing any output, to measure how often an LLM reproduces the rule.

## 81 PDF p. 8: 3.4. Escalation Rule (aea4850e493500e8:p8:81:100d7bc9bcb1)
3.4. Escalation Rule The escalation rule is computed from tool results, was fixed before testing, and has four conditions (Table S3). R0 holds when an investigating agent gives no valid answer after two repair messages, and R1 when the confirmed location is one race, but the CNN

## 82 PDF p. 8: 3.4. Escalation Rule (aea4850e493500e8:p8:82:ef1f980a6778)
predicts the other. R2 holds when no fault is supported, but the kurtosis exceeds κ = 18.7,

## 83 PDF p. 8: 3.4. Escalation Rule (aea4850e493500e8:p8:83:69a4b682113a)
and R3 when the debate ends with the analyst’s claim rejected. A case is escalated when at least one condition holds:

## 84 PDF p. 8: 3.4. Escalation Rule (aea4850e493500e8:p8:84:e9ec45286ecf)
E = R0 ∨ R1 ∨ R2 ∨ R3 (6)

## 85 PDF p. 8: 3.4. Escalation Rule (aea4850e493500e8:p8:85:f191b2b43fb1)
The threshold κ is the 95th percentile of kurtosis on healthy training windows, far above

## 86 PDF p. 8: 3.4. Escalation Rule (aea4850e493500e8:p8:86:659bcdddef5f)
the textbook value of 3, because healthy Paderborn windows are impulsive (median 15.6).

## 87 PDF p. 8: 3.4. Escalation Rule (aea4850e493500e8:p8:87:166162c122d5)
Both τ and κ were fixed on training data before testing.

## 88 PDF p. 8: 3.4. Escalation Rule (aea4850e493500e8:p8:88:2dff2e5da6f6)
Figure 2. Interaction protocol of the agents and rules. The LLM verifier, which runs but does not

## 89 PDF p. 8: 3.4. Escalation Rule (aea4850e493500e8:p8:89:0761e1e5730b)
decide, is not shown.

## 90 PDF p. 9: 3.5. Report Structure and Traceability (aea4850e493500e8:p9:90:12c5d0119c43)
3.5. Report Structure and Traceability Each report contains the location, severity, action, confidence, and escalation flag, and an evidence list in which every claim names its tool and cited value. All replies and tool calls are logged with tokens and latency, and replaying the logged replies reproduces a report exactly.

## 91 PDF p. 9: 4. Materials and Methods (aea4850e493500e8:p9:91:c857b9a83145)
4. Materials and Methods

## 92 PDF p. 9: 4.1. Datasets and Case Construction (aea4850e493500e8:p9:92:89702deae375)
4.1. Datasets and Case Construction

## 93 PDF p. 9: 4.1. Datasets and Case Construction (aea4850e493500e8:p9:93:194c43eb374a)
The Paderborn dataset [21] contains 32 bearings of type 6203, namely 6 healthy bear-

## 94 PDF p. 9: 4.1. Datasets and Case Construction (aea4850e493500e8:p9:94:b1a78b1af682)
ings, 12 with artificial damage, and 14 with real damage from accelerated life tests. Vibration

## 95 PDF p. 9: 4.1. Datasets and Case Construction (aea4850e493500e8:p9:95:684e01727b10)
was sampled at 64 kHz at 1500 rpm, 0.7 N·m, and 1000 N, and at three settings that change

## 96 PDF p. 9: 4.1. Datasets and Case Construction (aea4850e493500e8:p9:96:5a6e9738f401)
one value to 900 rpm, 0.1 N·m, or 400 N. The XJTU-SY dataset [22] contains run-to-failure tests of 15 LDK UER204 bearings

## 97 PDF p. 9: 4.1. Datasets and Case Construction (aea4850e493500e8:p9:97:ac75db56b854)
sampled at 25.6 kHz at 2100, 2250, and 2400 rpm with 12, 11, and 10 kN. Snapshots of the

## 98 PDF p. 9: 4.1. Datasets and Case Construction (aea4850e493500e8:p9:98:aa4bc22fd347)
horizontal channel, recorded every minute, were labeled healthy, degrading, or late from a first-predicting time. This time is the first of three consecutive snapshots whose RMS exceeds both the baseline mean plus three standard deviations and 1.3 times the baseline. The fault location of each bearing is the failed element documented after its run-to-failure test [22]: outer race for eight bearings, inner race for three, cage for two, and several elements (labeled combined) for two. Snapshots before the first-predicting time are labeled healthy, and all later snapshots carry the documented location, assuming that the damage found at the end of the test is the damage that developed after this time. The stage therefore sets the severity and action label but not the location. A case is one 1 s window together with the bearing geometry, speed, load, and sampling rate. Action labels follow a fixed rule table rather than expert judgment, in which Paderborn

## 99 PDF p. 9: 4.1. Datasets and Case Construction (aea4850e493500e8:p9:99:bd0b1652f8c3)
damage levels 0, 1 and ≥2 and the three XJTU-SY stages map to “monitor”, “inspect”,

## 100 PDF p. 9: 4.1. Datasets and Case Construction (aea4850e493500e8:p9:100:925fa4db26b3)
and “replace”.

## 101 PDF p. 9: 4.2. Data Split and Test Groups (aea4850e493500e8:p9:101:107c3c5426eb)
4.2. Data Split and Test Groups The data were split by whole bearing and frozen with a hash before any test case was

## 102 PDF p. 9: 4.2. Data Split and Test Groups (aea4850e493500e8:p9:102:baff19c17b5d)
drawn. Table 3 lists four test groups of increasing shift, namely seen conditions, an unseen

## 103 PDF p. 9: 4.2. Data Split and Test Groups (aea4850e493500e8:p9:103:091045cd92d4)
speed, real damage, and another rig with a different bearing and sensor. Because windows of one bearing are correlated, the effective sample size is closer to the number of bearings (18 in E1, 33 overall) than to the number of cases.

## 104 PDF p. 9: 4.2. Data Split and Test Groups (aea4850e493500e8:p9:104:e926912fd474)
Table 3. Bearing-level split and test groups.

## 105 PDF p. 9: 4.2. Data Split and Test Groups (aea4850e493500e8:p9:105:d3006dde9bfc)
Group Source Cases Role Training 9 Paderborn bearings (3 healthy, 6 artificial damage) - CNN training and peak-matcher threshold Development 5 Paderborn bearings (1 healthy, 2 artificial, 2 real damage) 60 Prompt and system design only Seen 6 test bearings (2 healthy, 4 artificial damage), three 1500 rpm settings 120 E1, E3 Unseen speed The same 6 bearings at 900 rpm 60 E3 Real damage 12 bearings with real damage, three 1500 rpm settings 100 E1, E3 Other rig All 15 XJTU-SY bearings, balanced over stage and bearing 80 E3

## 106 PDF p. 10: 4.2. Data Split and Test Groups (aea4850e493500e8:p10:106:6f9e2f33697b)
Six experiments were run. E1 compares all systems on the 220 seen and real-damage cases, E2 measures grounding, and E3 measures transfer across the test groups. E4 evaluates the ablations, E5 compares LLM backbones, and E6 analyzes the trade-off between escalation and automatic decisions.

## 107 PDF p. 10: 4.3. Compared Systems and Ablation Variants (aea4850e493500e8:p10:107:ed71a02b2111)
4.3. Compared Systems and Ablation Variants

## 108 PDF p. 10: 4.3. Compared Systems and Ablation Variants (aea4850e493500e8:p10:108:ac7b9ce5bdc5)
Table 4 lists the compared systems. B0 (peak matcher) and B1 (three-class CNN)

## 109 PDF p. 10: 4.3. Compared Systems and Ablation Variants (aea4850e493500e8:p10:109:9f15456f69ca)
contain no LLM and inspect every detected fault; B2 is an LLM without tools, and B3 is a single agent with the same tools as the MAS. A rules-only pipeline reports the B0 location, escalates by R1 and R2, and fills a template report, so any difference from the MAS is attributable to the LLM agents. B3-rules, added post hoc after review, is the B3 agent under the verification, debate, escalation, and enforcement rules of the MAS, so its difference from B3 isolates the effect of the rules, and its difference from the MAS isolates the effect of dividing the work among several agents with a coordinator.

## 110 PDF p. 10: 4.3. Compared Systems and Ablation Variants (aea4850e493500e8:p10:110:0c46dfec713e)
Table 4. Compared systems and ablation variants description.

## 111 PDF p. 10: 4.3. Compared Systems and Ablation Variants (aea4850e493500e8:p10:111:152a0d68e8ed)
System Description B0 Peak matcher The best supported fault is the diagnosis (“healthy” if none); the action follows the rule table. No learning and no LLM. B1 Three-class CNN CNN on the same order-domain input, predicting healthy, outer race, or inner race. No LLM. B2 LLM without tools One LLM call with the machine information, precomputed time statistics, and the strongest envelope-spectrum lines in two fixed bands. B3 Single ReAct agent One agent with all seven tools and the same report format as the MAS [10]. B3-rules (post hoc) Single agent with rules The B3 agent under the rules of the MAS: verification by the peak matcher, up to two debate rounds, escalation by R0–R3, the rule-table action, and enforced fields (added after review). MAS (proposed) Five agents with rule-based verification, debate, escalation, and enforced fields. MAS-no_verifier No verifier agent and no verification rule; the claim of the signal analyst is the diagnosis. No debate, and escalation only by R0 and R1. MAS-no_debate A rejection by the verification rule is final; no debate rounds. MAS-no_ml No ML diagnostician, so no CNN view and no R1. MAS-no_coordinator No coordinator: the orchestrator assembles the report from the enforced fields and the evidence of the agents. MAS-no_analyst No signal analyst: only the claim of the ML diagnostician is verified, so no R3. Rules-only (no LLM) B0 location, CNN, escalation conditions R1 and R2, and a template report. The MAS with the entire

## 112 PDF p. 10: 4.3. Compared Systems and Ablation Variants (aea4850e493500e8:p10:112:11a277064f40)
language-model layer removed; R0 and R3 do not apply.

## 113 PDF p. 10: 4.4. Implementation Details (aea4850e493500e8:p10:113:1269f99cbd01)
4.4. Implementation Details Three open-weight LLMs were used, namely Qwen3-8B as the main model, Qwen3- 14B [45] (Alibaba Cloud, Hangzhou, China), and Granite 3.3 8B Instruct [46] (IBM, Armonk, NY, USA). All ran with 4-bit NormalFloat (NF4) quantization [47], greedy decoding, and

## 114 PDF p. 11: 4.4. Implementation Details (aea4850e493500e8:p11:114:b29ea1aacea7)
disabled thinking on one NVIDIA A100 (40 GB) GPU (NVIDIA Corporation, Santa Clara, CA, USA) in Google Colab (Google LLC, Mountain View, CA, USA), with 16 cases in parallel. Replies were limited to 1024 tokens and eight tool calls, with up to two repair messages and two debate rounds (Table S4). The code was written in Python 3 (Python

## 115 PDF p. 11: 4.4. Implementation Details (aea4850e493500e8:p11:115:aa257700038e)
Software Foundation, Wilmington, DE, USA) with PyTorch ≥ 2.2 (PyTorch Foundation,

## 116 PDF p. 11: 4.4. Implementation Details (aea4850e493500e8:p11:116:03981edb174c)
San Francisco, CA, USA), Transformers ≥ 4.51, Accelerate ≥ 0.30 and bitsandbytes ≥ 0.43

## 117 PDF p. 11: 4.4. Implementation Details (aea4850e493500e8:p11:117:d76d4491345b)
(Hugging Face, New York, NY, USA), scikit-learn ≥ 1.4, statsmodels ≥ 0.14, pandas ≥ 2.1,

## 118 PDF p. 11: 4.4. Implementation Details (aea4850e493500e8:p11:118:ee4012af66c5)
NumPy ≥ 1.26, SciPy ≥ 1.11 and Matplotlib ≥ 3.8; the exact environment is listed in the

## 119 PDF p. 11: 4.4. Implementation Details (aea4850e493500e8:p11:119:c43b0f231590)
archive (Data Availability Statement). Prompts were fixed in two pilots on separate development branches, after which code, prompts, and configuration were hashed and frozen. Because greedy decoding is deterministic, each configuration was run once. Qwen3-8B ran all 360 cases with every system, whereas the ablations and the other backbones ran on a fixed subset of 120 cases covering all groups. The main test runs used system version 1.1 (git commit 48e00d7b384780a36ab3ec2aa6a51cb5e7e5a485), the Granite rerun used version 1.2 (com- mit 3388991127b393ecfa7159921c2974b59aa18519), and the single agent under the same rules used version 1.3 (commit b6dcc6a35307601bd8583a959769eda03413445b). All three versions share the same configuration file (config.yaml, SHA-256 9e96a398429585969290aae- bcee0379ea9a70a682f4cc61b5067138eea5ace85). Two deviations from the frozen protocol occurred. First, under version 1.1, the Granite agents sent valid answers in a wrapper that the parser rejected, so every Granite MAS case failed. After these results were known, the parser was changed to accept such answers (version 1.2, commit 3388991), and only the Granite MAS was rerun; no prompt, tool, or rule changed. Second, the single agent under the same rules was added after review (version 1.3, commit b6dcc6a). Both versions leave the files of all other systems unchanged, which the frozen hashes verify, but their results were not pre-specified and are reported as exploratory.

## 120 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:120:e822956e116a)
4.5. Evaluation Metrics and Statistical Tests Diagnosis is measured by location accuracy, macro-F1, detection accuracy, and action accuracy by agreement with the rule-table label. The decision cost compares the chosen action a with the required action a*, with costs of 0 (monitor), 1 (inspect), 5 (replace), and

## 121 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:121:26b9705aae80)
cmiss = 50 (missed failure):

## 122 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:122:75c8ef75039c)
C(a, a∗) = c(a) + cmiss 1[a = M, a∗ ≠ M] + c(R) 1[a = I, a∗ = R] (7)

## 123 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:123:b697432a463d)
Escalation precision and recall compare the set E of escalated cases with the set W of cases that the system would otherwise diagnose incorrectly:

## 124 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:124:42ed71458850)
Pesc = ∣E ∩ W∣

## 125 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:125:f52a7b70ec37)
|E| , Resc = ∣E ∩ W∣

## 126 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:126:26d258f391f1)
∣W∣ (8) Grounding is measured at three levels. A value is grounded if every number in it appears in the cited tool output within 1% (0.5 for values above 20). The disagreement with the reference rule (DRR) is the share of fault reports that the standard-band peak matcher does not support:

## 127 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:127:e2d0d1e93bb0)
U = 1

## 128 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:128:2d25d265420b)
n n

## 129 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:129:be27c7179a61)
∑

## 130 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:130:3762bf925b6f)
i=1

## 131 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:131:c4d1d157fa79)
1[ ̂li ∉ {healthy} ∧ ̂li ∉ Fs(xi)] (9)

## 132 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:132:49540e9927f9)
where ̂li is the reported location of case i. Because a correct value can still support a wrong statement, an automatic checker tests the statements of 100 random MAS reports against the tool outputs. It covers line-frequency

## 133 PDF p. 11: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p11:133:6baf944782fa)
matches within 2% of three harmonics, high kurtosis (above κ), high CNN probability

## 134 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:134:59fa6022c620)
(≥0.5), and peak-matcher support (≥τ). The checker accepts any listed line, so its contra-

## 135 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:135:e4d79f849d64)
diction rates are lower bounds, and its sensitivity to the matching tolerance (1–10%), the number of harmonics (three or five), and the kurtosis reference (3, 15.6, or 18.7) is reported in Table S14. The checker was compared with the ratings of two independent industry experts, who judged a stratified random sample of 80 of the 271 statements (34 frequency matches, 23 kurtosis, 14 CNN, and 9 peak-matcher statements) independently, blind to its verdicts and to the true faults, from the cited and other tool outputs of each report and a written guide; their agreement is measured with Cohen’s kappa [48] (Table S18). The sample keeps the rating workload feasible while preserving the shares of the four statement types. Because the guide gives the raters the reference values of the checker (2% tolerance,

## 136 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:136:06af35dd18e8)
κ, 0.5, and τ), this comparison tests whether the checker applies these conventions as an

## 137 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:137:0857b107b394)
expert would, not whether the conventions themselves are right. Escalation is compared with random escalation at the same rate, using 20,000 random draws to obtain a one-sided p-value. The ability of self-reported confidence to flag errors is measured by the area under the ROC curve (AUROC) [49]. Decision cost is also evaluated

## 138 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:138:26cb972273f1)
at fault prevalences π below that of the test suite, with a technician review cost r per

## 139 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:139:5f1498fb2591)
escalated case:

## 140 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:140:45e0ae90969b)
̄C(π) = π ̄Cfaulty + (1 − π) ̄Chealthy, ̄Cg = 1

## 141 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:141:8ec2467a7530)
∣g∣∑

## 142 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:142:14f646037ffd)
i∈g

## 143 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:143:d67d1aa935ba)
(C(ai, a∗

## 144 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:144:2a3cd4221ab5)
i ) + r 1[i ∈ E]) (10)

## 145 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:145:6b37722c0d96)
where both means are taken over seen and real-damage cases, π ranges from 1% to 82%,

## 146 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:146:21b4e5c0bcc7)
and r ∈ {0, 0.5, 1} in inspection-cost units. Because the cost table was not elicited from

## 147 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:147:0803a894c8e1)
a plant, this is a scenario analysis: 95% intervals come from a bearing-level bootstrap

## 148 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:148:c9015bf494a6)
(5000 resamples of the 2 healthy and 16 faulty E1 bearings), and a grid of 580 scenarios

## 149 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:149:f22642822850)
varies the inspection cost (0.5, 1, 2), the replacement cost (2, 5, 10), the miss cost (10, 20, 50,

## 150 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:150:bbd605f84ea8)
100), and r (0, 0.5, 1, 2) at π from 1% to 20%. With only two healthy bearings, the healthy

## 151 PDF p. 12: 4.5. Evaluation Metrics and Statistical Tests (aea4850e493500e8:p12:151:4ab05a6b19b2)
side of each interval rests on two resampling units, so the intervals are approximate. All tests account for the clustering of windows within bearings. Accuracy differences are tested with a bearing-level cluster bootstrap with 5000 resamples [50] and a logistic generalized estimating equation (GEE) with exchangeable correlation [51]. Case-level Mc- Nemar [52] and Wilcoxon tests [53] with Holm adjustment [54] are reported for comparison, and per-bearing results are given in Table S10.

## 152 PDF p. 12: 5. Results (aea4850e493500e8:p12:152:d9ff449547a4)
5. Results

## 153 PDF p. 12: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p12:153:9c9cea7768f3)
5.1. Diagnostic Performance and Decision Cost

## 154 PDF p. 12: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p12:154:cc08561d5e78)
Table 5 reports the results on the 220 seen and real-damage cases. The MAS reached a

## 155 PDF p. 12: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p12:155:f6a95c94020e)
location accuracy of 0.673 (95% CI 0.609–0.736) and a macro-F1 of 0.660, close to B0 (0.664,

## 156 PDF p. 12: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p12:156:ffc94a320215)
0.645) and above B1 (0.636, 0.506). B2 and B3 reached only 0.355 and 0.359 and failed to

## 157 PDF p. 12: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p12:157:4146a1020a75)
produce a valid report in 5.0% and 8.6% of cases, respectively. Case-level McNemar tests placed the MAS above B2 and B3 (Holm-adjusted p < 0.001)

## 158 PDF p. 12: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p12:158:95dce491a8a9)
and level with B0 and B1 (p = 0.96). At the bearing level, the MAS remained above B3

## 159 PDF p. 12: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p12:159:2b10ef4012e3)
(+0.314, 95% CI 0.055–0.546, p = 0.02), whereas the difference from B2 (+0.318, −0.023–0.636,

## 160 PDF p. 12: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p12:160:123c4311eb99)
p = 0.064) was no longer significant. Differences from B0 (+0.009, p = 0.23) and B1 (+0.036,

## 161 PDF p. 12: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p12:161:bb2dcab27223)
p = 0.79) were negligible, and the GEE model gave the same pattern (odds ratio 0.27 for

## 162 PDF p. 12: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p12:162:aa2414ea2f86)
both B2, p = 0.079, and B3, p = 0.022).

## 163 PDF p. 12: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p12:163:db3ab6156be8)
The rules-only pipeline reached a location accuracy of 0.664 with an escalation rate of

## 164 PDF p. 12: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p12:164:8ea911e00582)
19.1%, only 0.009 below the MAS (bearing-level 95% CI 0.000–0.023, p = 0.23). The accuracy

## 165 PDF p. 12: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p12:165:d9994aa03815)
of the MAS is therefore inherited from the frequency rule, and the agents changed the reported location in only 14 of 360 cases, mostly by withholding it on escalation. B3-rules, the single agent under the same rules added post hoc, reached 0.655 with 29.5% of cases

## 166 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:166:76c43b852d2f)
escalated, 0.018 below the MAS (bearing-level 95% CI −0.041 to 0.000, p = 0.08) and 0.295

## 167 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:167:e3b94bf8cef0)
above B3 (CI 0.037 to 0.523, p = 0.03). The rules therefore account for the gain over B3, and

## 168 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:168:f993a9126c17)
dividing the work among several agents added no significant accuracy. The single agent gave no valid report in 8.6% of these cases, which were escalated by R0 and answered by an orchestrator report, whereas R0 never fired in the MAS; it used about a quarter fewer tokens and less than half the time per case (Table S19).

## 169 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:169:df9748dd98fb)
Table 5. Diagnostic performance on the seen and real-damage cases (n = 220), Qwen3-8B. Brackets

## 170 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:170:a983eb59c6d1)
give bootstrap 95% confidence intervals. System Location Accuracy Macro-F1 Detection Accuracy Action Accuracy Disagreement with Reference Rule (DRR) Escalated Valid Reports B0 Peak

## 171 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:171:dd421f27c1fb)
matcher 0.664 [0.609, 0.723] 0.645 0.782 0.332 0 (reference) 0% 100%

## 172 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:172:7d27fb1836ac)
B1 Three-class CNN

## 173 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:173:668f9cc49531)
0.636 [0.573, 0.700] 0.506 0.909 0.450 0.385 0% 100%

## 174 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:174:4a2b93e6650d)
B2 LLM

## 175 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:175:18b549a9b238)
without tools 0.355 [0.291, 0.423] 0.145 0.782 0.459 0.673 0% 95.0%

## 176 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:176:779b2419e8aa)
B3 Single

## 177 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:177:1cfa684887f4)
ReAct agent 0.359 [0.295, 0.427] 0.212 0.736 0.418 0.594 1.8% 91.4%

## 178 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:178:c499be53f8db)
B3-rules (post hoc) Single agent with rules

## 179 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:179:ca8a2b484194)
0.655 [0.591, 0.718] 0.642 0.773 0.332 0.000 29.5% 91.4%

## 180 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:180:6ad4182884b6)
MAS

## 181 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:181:2bbee8addc77)
(proposed) 0.673 [0.609, 0.736] 0.660 0.795 0.359 0.018 21.8% 100%

## 182 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:182:f5cb9a790c8d)
Rules-only

## 183 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:183:3ddf47594798)
(no LLM) 0.664 [0.609, 0.723] 0.645 0.782 0.332 0 (by

## 184 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:184:29ba99cd971f)
construction) 19.1% 100%

## 185 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:185:4bde561b4301)
Figure 3 shows that B0 and the MAS have almost identical confusion matrices, with

## 186 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:186:f94967fdb386)
errors mainly inner-race faults reported as healthy or combined. B2 predicted an inner-race fault in 208 of 220 cases, and B3 never reported a healthy bearing.

## 187 PDF p. 13: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p13:187:cff3997fb56e)
Figure 3. Confusion matrices of the five systems on the seen and real-damage cases (Qwen3-8B).

## 188 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:188:3dd8193f2c75)
The LLM baselines thus raised false alarms on 97.5% (B2) and 100% (B3) of the 40 healthy cases, against 50.0% for B1 and 35.0% for B0 and the MAS. B0 and the MAS missed 34 and 28 of the 180 faulty cases, respectively (Table S5). Two properties of the rule explain most remaining errors. Equation (5) reports a

## 189 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:189:0ae14a6a7c47)
combined fault whenever both race scores exceed τ, which affected 16 inner-race cases.

## 190 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:190:23d76d050281)
Equation (3) takes the better of two bands, which gives noise two chances to exceed τ, and

## 191 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:191:61698e1d5b73)
both systems flagged 14 healthy cases from only two bearings. This cost analysis is a scenario analysis rather than a plant estimate. At the test-suite prevalence of 82%, no system was cheaper than inspecting every bearing (3.30 per case;

## 192 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:192:911fa667a05b)
oracle 2.66), although the MAS was cheaper than B0 (9.37 against 10.70, p = 0.043). Table 6

## 193 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:193:e367fe388c62)
therefore reports expected costs at realistic prevalences with r = 0.5, and Tables S11–S13

## 194 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:194:b1c148e4961f)
vary r and the miss cost.

## 195 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:195:92c0a5340d6c)
Table 6. Expected decision cost per case by fault prevalence π (Equation (10), technician review cost

## 196 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:196:7860f7a5f69d)
r = 0.5, miss cost 50). Bold: cheapest non-oracle policy. MAS values carry bearing-level bootstrap

## 197 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:197:f56ab04500cb)
95% intervals; E1 contains only two healthy bearings (Table S15).

## 198 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:198:0b536d22f1df)
π B0 B1 B2 B3 MAS Always Inspect Always Monitor Oracle

## 199 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:199:fc02ce42bbc5)
1% 0.48 0.53 4.45 3.07 0.52 [0.37, 0.68] 1.03 0.50 0.03

## 200 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:200:b87bbd74931c)
5% 0.98 0.67 4.56 3.29 0.97 [0.65, 1.32] 1.14 2.50 0.16

## 201 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:201:6ee778455b3d)
10% 1.62 0.83 4.70 3.56 1.52 [0.94, 2.18] 1.28 5.00 0.32

## 202 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:202:50554acceab0)
20% 2.88 1.16 4.97 4.11 2.63 [1.49, 3.94] 1.56 10.00 0.65

## 203 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:203:2677b321f7c8)
50% 6.68 2.15 5.80 5.74 5.95 [3.14, 9.20] 2.40 25.00 1.62

## 204 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:204:8013ee542925)
82% 10.73 3.21 6.67 7.49 9.50 [4.88, 14.86] 3.30 41.00 2.66

## 205 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:205:e38caa093cc3)
At π ≤ 10%, false alarms made B2 and B3 two to nine times more expensive than the

## 206 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:206:2f8817b2191f)
frequency-based systems. With bearing-level intervals, the MAS was cheaper than full

## 207 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:207:ba203bdf2b12)
inspection at π ≤ 2% (at π = 1%, by 0.51, 95% CI 0.35–0.66), but not reliably at π = 5% (by

## 208 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:208:1aa41de96921)
0.17, CI −0.22 to 0.52). Across the 580 cost scenarios (Table S16), it beat full inspection in

## 209 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:209:626a58973934)
95% of the scenarios at π = 1% and in 16% at π = 20%, and beat B3 in every scenario at

## 210 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:210:96faaf5a1972)
π ≤ 10%. B1 was often cheapest, but its false-alarm cost was 1.0 per case on one of the two

## 211 PDF p. 14: 5.1. Diagnostic Performance and Decision Cost (aea4850e493500e8:p14:211:4b3ca7396309)
healthy bearings and 0 on the other, so this ranking is not reliable.

## 212 PDF p. 14: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p14:212:c7d2130bbe2a)
5.2. Grounding of Values, Decisions and Statements Without the verification rule, the MAS disagreed with the reference rule as often as B3

## 213 PDF p. 14: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p14:213:3cb8de8ed545)
(DRR 0.717 against 0.616. Invented values, by contrast, were rare, since only 2.0–7.4% of

## 214 PDF p. 14: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p14:214:64222ef37388)
checkable values were absent from the cited tool output (Table S6). The LLM verifier, which runs without deciding, matched the rule in 72.5% of the 360 cases with Qwen3-8B and in 78.3% of the 120 subset cases with Qwen3-14B. An LLM asked to apply an explicit rule thus disagreed with it in about one case in four, consistent with earlier findings on LLM judges [34,35].

## 215 PDF p. 14: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p14:215:812ec6e3e066)
Figure 4 shows that the LLM baselines disagreed with the rule in 26–100% of reports in

## 216 PDF p. 14: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p14:216:7d2fe42b5a23)
every group, whereas the MAS stayed at or below 3.6% except at the unseen speed (27.3%). About 95–100% of cited values were grounded for every system, so the systems differ in their conclusions rather than in their values.

## 217 PDF p. 14: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p14:217:0fd33c96779e)
Table 7 checks 271 statements from 100 random MAS reports. Statements restating

## 218 PDF p. 14: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p14:218:8ec613564bf7)
one tool output were almost always correct (96–97%), whereas statements interpreting across tools were mostly wrong. In 68% of claimed line-frequency matches, no listed line matched, and 90% of high-kurtosis claims cited values below the healthy 95th percentile. Overall, 79 of the 100 reports contained at least one contradicted statement. This result is robust to the settings of the checker (Table S14). Widening the tolerance to 5% lowered

## 219 PDF p. 14: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p14:219:949b69332be1)
the contradicted share of frequency matches from 68% to 32%, but 76 of 100 reports still

## 220 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:220:1fe2902669ff)
contained a contradicted statement. Judging kurtosis against the textbook value of 3 lowered this count to 57, and even the most lenient checker (10% tolerance, five harmonics, kurtosis above 3) flagged 29 reports.

## 221 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:221:2a8cbe7789a7)
Figure 4. Grounding by system: (a) disagreement with the reference rule (DRR), by test group;

## 222 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:222:e7351ab898b7)
(b) checkable and grounded evidence values per report.

## 223 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:223:0e8763a5db5c)
Table 7. Automated check of the statements in 100 randomly drawn MAS reports (Qwen3-8B). The

## 224 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:224:b3e4ef33d72e)
checker accepts any listed line, so the contradicted shares are lower bounds. Statement Type Checked Supported Contradicted Contradicted Share

## 225 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:225:0135c344ded6)
CNN probability for a race 47 45 2 4.3%

## 226 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:226:3998995655aa)
Peak matcher supports a fault 31 30 1 3.2%

## 227 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:227:7d0159fab9f0)
Envelope lines match a fault frequency 115 37 78 67.8%

## 228 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:228:836d3bacb982)
Kurtosis is high 78 8 70 89.7%

## 229 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:229:de5fd6740119)
All checked statements 271 120 151 55.7%

## 230 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:230:539d0341a1e0)
These results answer RQ2: every value was traceable, yet most interpretations were false, and the diagnosis stayed correct only because the rule, not the narrative, set the location. Applied post hoc as a filter to the stored reports, the checker removed 151 of the 565 statements (26.7%), so no report retained a contradicted statement (Table S17). However, 71% of the remaining statements were of types that the checker cannot test, and 18 reports kept no confirmed statement. A contradiction did not signal a wrong diagnosis (accuracy

## 231 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:231:198295d6fb34)
0.58 with and 0.38 without a contradiction, Fisher p = 0.14), because the rules fix the

## 232 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:232:7b4f797716bd)
decision. Filtering therefore removes known errors but cannot certify a report, so value- level traceability is insufficient as a guarantee of explanation quality. The two experts agreed

## 233 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:233:95864581c9c1)
on 92% of the 76 statements that both could judge (Cohen’s kappa 0.84; 0.62 for frequency

## 234 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:234:462e24950057)
matches, where judgement is needed most). On the 70 statements with a consensus, every statement that the checker contradicted was also judged contradicted by the experts

## 235 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:235:7f107a010581)
(precision 1.00), and the checker found 35 of the 40 contradicted statements (recall 0.88;

## 236 PDF p. 15: 5.2. Grounding of Values, Decisions and Statements (aea4850e493500e8:p15:236:f3bc558373dd)
Table S18), so its contradiction rates are lower bounds, as intended.

## 237 PDF p. 15: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p15:237:317fbbe43a40)
5.3. Robustness Under Distribution Shift This subsection examines how the accuracy and escalation of each system change as the test cases move away from the training conditions, from seen settings to an unseen speed, real damage, and another test rig.

## 238 PDF p. 15: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p15:238:db9a443bf951)
Figure 5 shows that accuracy fell for every system as cases moved away from the

## 239 PDF p. 15: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p15:239:0657269352a5)
training conditions, with the MAS within 0.04 of B0 in every group. At the unseen speed,

## 240 PDF p. 16: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p16:240:e0dfefe31d2b)
the MAS escalated 55% of cases with a precision of 0.76 and a recall of 0.78, so accuracy on the automatically handled cases was 0.741, against 0.433 over the whole group.

## 241 PDF p. 16: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p16:241:8d445fb2c23b)
Figure 5. Location accuracy of each system across the four test groups (Qwen3-8B). B0 is dashed

## 242 PDF p. 16: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p16:242:3fc0d13d1087)
because the MAS overlaps it. Under real damage and on the other rig, escalation precision was only 0.18 and 0.26,

## 243 PDF p. 16: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p16:243:29695e42b559)
and 39 and 43 errors passed without escalation (Figure 6). At the unseen speed, condition

## 244 PDF p. 16: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p16:244:270c520c371d)
R2 flagged impulsive windows without a supported fault frequency, whereas real damage and a new rig yield clear but misattributed evidence on which agents and CNN agree.

## 245 PDF p. 16: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p16:245:ce6e0ee8aa32)
Figure 6. Escalation outcomes of the MAS by test group. Green: errors handed to a technician;

## 246 PDF p. 16: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p16:246:250298b288cc)
amber: correct cases handed over unnecessarily; red: errors decided automatically; grey: correct automatic decisions. Against random escalation at the same rate, the MAS was more selective only at

## 247 PDF p. 16: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p16:247:4a8334c8d981)
the unseen speed (0.76 against 0.53, p < 0.001), not in the seen group (0.30 against 0.25,

## 248 PDF p. 16: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p16:248:cd9e1c253091)
p = 0.38). It was less selective on real damage and the other rig (0.18 against 0.44, and

## 249 PDF p. 16: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p16:249:669d05ce43cd)
0.26 against 0.60) and equal to random overall (0.41 against 0.43, p = 0.70). By condition

## 250 PDF p. 16: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p16:250:332503327fff)
(R2 produced the most selective escalations (30 cases, precision 0.77, p < 0.001), and R3 was

## 251 PDF p. 16: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p16:251:a2cde0d71460)
precise but rare (15 cases, precision 0.80, recall 0.08). R1 was worse than random (59 cases,

## 252 PDF p. 16: 5.3. Robustness Under Distribution Shift (aea4850e493500e8:p16:252:e312c775f052)
precision 0.15 against 0.43), and R0 never fired. Regarding RQ4, escalation therefore detects inconsistent evidence but not errors on which the evidence sources agree.

## 253 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:253:66429d4fce06)
5.4. Ablation Study, LLM Backbones and Computational Effort

## 254 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:254:07bd086cb423)
Table 8 shows that the verification rule determined the diagnosis, since removing it

## 255 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:255:6807d3f698d8)
lowered accuracy on the 120-case subset from 0.592 to 0.333 (p = 0.007).

## 256 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:256:d9e1c4b806ec)
Table 8. Ablation results on the subset (n = 120), Qwen3-8B. p: McNemar test against the full system,

## 257 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:257:d759ac1082b0)
Holm-adjusted. Variant Location Accuracy Escalated Disagreement with Reference Rule (DRR) Decision Cost p

## 258 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:258:bb77f71b4959)
MAS (full) 0.592 22.5% 0.012 8.88 -

## 259 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:259:a9ed9a81be45)
MAS-no_verifier 0.333 52.5% 0.717 3.29 0.007

## 260 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:260:696ef765bb2c)
MAS-no_coordinator 0.483 23.3% 0.297 8.88 0.036

## 261 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:261:e470a2def3a8)
MAS-no_debate 0.542 72.5% 0.013 3.29 0.094

## 262 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:262:575c4146d2d3)
MAS-no_ml 0.600 9.2% 0.048 8.47 1.000

## 263 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:263:fa2ce14647b6)
MAS-no_analyst 0.600 21.7% 0 9.28 1.000

## 264 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:264:071c5378ff98)
B3 Single ReAct agent 0.408 0.8% 0.616 6.78 0.075

## 265 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:265:7b860b934daf)
Removing the coordinator lowered accuracy to 0.483 (p = 0.036), because escalated

## 266 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:266:c2c8a7403fa3)
reports were then assembled from agent claims. Without the debate, 72.5% of cases were escalated, which lowered the cost but would triple the workload of technicians. Removing either investigating agent left the diagnosis unchanged, since these agents act only through conditions R1 and R3. These results answer RQ3: the rule carries the diagnostic quality, and the rules-only pipeline matches the MAS within one percentage point. The agents contribute the narrative and condition R3, which was precise but fired in only 15 of 360 cases. With Qwen3-8B and Qwen3-14B, the MAS reached 0.592 and 0.600 (Table S7), whereas B2 ranged from 0.058 with Granite to 0.375 with Qwen3-14B. Granite was rerun in the MAS after the parser change described in Section 4.4, a deviation from the frozen protocol, so these results are exploratory. Its agents never called a tool and invented most of their evidence, so only 32% of checkable values were grounded. The rule still fixed the confirmed location, which equaled that of B0 in all 120 cases, but 33% of cases were escalated because debates did not converge. Escalated reports carried agent claims, which lowered the reported accuracy to 0.467, so the rule protects the decision but not the explanation.

## 267 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:267:cfa5b11f802d)
Figure 7 shows that the MAS used 20,176 tokens and 7.7 tool calls per case, against

## 268 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:268:9bf4e5868eb9)
12,696 tokens for B3 and 1849 for B2. With 16 cases in parallel, a MAS case took 681 s (one

## 269 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:269:1bff21c44bb0)
case every 43 s), against 226 s for B3 and about 1 s for B0.

## 270 PDF p. 17: 5.4. Ablation Study, LLM Backbones and Computational Effort (aea4850e493500e8:p17:270:44dd096d7449)
Figure 7. Computational effort of the LLM-based systems.

## 271 PDF p. 17: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p17:271:0d50b40d40cc)
5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity The share of escalated cases trades off against the accuracy of automatic decisions

## 272 PDF p. 17: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p17:272:5d0359886291)
(Figure 8), which is followed by a case study and by the sensitivity of the rule to its

## 273 PDF p. 17: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p17:273:6c27f617f259)
fixed thresholds.

## 274 PDF p. 18: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p18:274:ae726f0997da)
Figure 8. (a) Escalation curve of the MAS over all 360 test cases; each point is one escalation setting.

## 275 PDF p. 18: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p18:275:f4201186a0fa)
Settings 2 to 5 add escalation conditions one at a time up to the frozen rule; settings 6 to 8 lower

## 276 PDF p. 18: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p18:276:f3cc39c541d6)
the kurtosis threshold κ of R2; and setting 9 escalates every case that went to debate. (b) Escalation

## 277 PDF p. 18: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p18:277:ba6afbf1b5e4)
precision of each condition of the frozen rule against random escalation at the same rate (one-sided p-values); conditions can overlap, and R0 never fired.

## 278 PDF p. 18: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p18:278:03011a3029bf)
Figure 8a shows that stricter escalation lowered the cost but barely raised automatic

## 279 PDF p. 18: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p18:279:9e893377621d)
accuracy, from 0.572 without escalation to 0.594 at 73% escalation. All settings stayed within two percentage points of random escalation, and the frozen rule escalated 27.8% of cases with a precision of 0.41 against a base error rate of 0.43.

## 280 PDF p. 18: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p18:280:a9c9e0d0c188)
Confidence-based escalation would not help either (Figure 9). Mean confidence barely

## 281 PDF p. 18: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p18:281:129fffbff31c)
differed between correct and wrong diagnoses (B3: 0.890 vs. 0.869; MAS: 0.952 vs. 0.941),

## 282 PDF p. 18: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p18:282:88e7c403b3ac)
and B2 always reported 0.95. On E1, 1 − confidence predicted errors with an AUROC of

## 283 PDF p. 18: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p18:283:3c24d1875cc5)
0.53 (0.45–0.61) for the MAS, 0.58 for B3, and 0.66 for the CNN of B1, so a calibrated score

## 284 PDF p. 18: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p18:284:44c78ad4c994)
such as a conformal prediction set [39] would be required.

## 285 PDF p. 18: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p18:285:496051a5988b)
Figure 9. Reported confidence of correct and incorrect diagnoses: (a) B3; (b) MAS.

## 286 PDF p. 18: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p18:286:081d34a2f9ab)
In test case seen-0008 (outer-race damage; trace in Table S8), the signal analyst claimed an inner-race fault and the ML diagnostician an outer-race fault. The rule accepted the

## 287 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:287:aa3e0d8d2cee)
outer race (score 9.75 against τ = 3.9) and rejected the inner race (2.53), and the analyst

## 288 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:288:02361cfe6b8c)
conceded in the first debate round. The location was correct, and every quoted value was grounded, yet the analyst claimed

## 289 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:289:1e1f3443c691)
that the fault frequencies of 76.36 and 123.6 Hz “match” lines at 105, 158, and 210 Hz. It also

## 290 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:290:3e05088a21a7)
called a kurtosis of 7.88 high, although healthy windows on this rig have a median of 15.6.

## 291 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:291:95e9e54704c3)
Figure 10 shows this case as a technician would see it, with the fields set by the rules,

## 292 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:292:9b54d5a8e08b)
the evidence scores, and each claim marked as supported or contradicted.

## 293 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:293:add4bc82e4b2)
Figure 10. Report view of test case seen-0008 as presented to a technician. The check column was

## 294 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:294:786dff157c96)
added for this figure from the tool outputs; the same checks are applied automatically to 100 reports

## 295 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:295:f29f4b6788c1)
in Table 7.

## 296 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:296:d26bd9b605f4)
Three further reports show distinct failure modes. In seen-0009, no score reached τ,

## 297 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:297:f7d4b7ebc628)
so the MAS recommended “monitor” for a damaged bearing with a confidence of 0.98, while its report again claimed high kurtosis and matching peaks. In seen-0031, a healthy bearing, the rule and the CNN agreed on an outer-race fault, so no condition was met, and the error could not be escalated. In seen-0087, the rule found the correct inner race, but the CNN disagreed, so the case was escalated with a contradictory explanation that cost technician time. Because the rule fixes the location of B0 and the MAS, Table S9 uses the rules-only

## 298 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:298:0711780ca35e)
pipeline to examine the sensitivity to τ, the matching tolerance, the number of harmonics,

## 299 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:299:66295553377b)
and κ.

## 300 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:300:2da9c77e2a06)
For the frozen tolerance of 2% and three harmonics, τ = 3.9 gave the highest E1 accuracy

## 301 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:301:112c7227a22d)
(0.664), but accuracy fell to 0.62–0.63 at τ = 3.5 or 4.5, so τ lies on a peak rather than a

## 302 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:302:d210d10b512b)
plateau. The tolerance hardly mattered, whereas τ and the number of harmonics interacted,

## 303 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:303:4775131428ec)
and the best setting (four harmonics, τ = 5.0) reached 0.677. Raising τ to 4.5 cut false alarms

## 304 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:304:47e19e1f38d1)
from 35% to 10% but raised missed faults from 19% to 29%, and no κ from 8 to 25 lifted

## 305 PDF p. 19: 5.5. Escalation Trade-Off, Case Study and Threshold Sensitivity (aea4850e493500e8:p19:305:853a471ec7d6)
escalation precision above random.

## 306 PDF p. 20: 6. Discussion (aea4850e493500e8:p20:306:9fe01b34a7a2)
6. Discussion The results answer the four research questions consistently. The framework matched the peak matcher because the rule fixes the location (RQ1), which is the intended effect of letting rules decide. When LLMs decided alone, accuracy fell by more than 30 percentage points, and removing the rule from the framework lowered its accuracy by 26 percentage points (RQ3). In a post hoc experiment, a single agent under the same rules came within 0.02 of the MAS, so the rules rather than the number of agents explain the gain over the LLM baselines; the division into roles mainly avoided invalid reports, at a higher computational cost. This agrees with Shawon and Kumar [25], who found that a physics rule outperformed small local LLMs on bearing diagnosis. To the best of our knowledge, this is the first study to show that the explanations of LLM diagnostic agents can be contradicted by the tool outputs even when every quoted value is correct. The language layer adds traceable reports, but correct values coexisted with false inter- pretations (RQ2), and removing the statements that the checker contradicted left most of the remaining statements untestable, so value-level traceability is insufficient for a trustwor- thy explanation, and even value-level grounding depended on the backbone. Rule-based checking of LLM output, which reduced hallucinations in the study of Darwish et al. [36], is

## 307 PDF p. 20: 6. Discussion (aea4850e493500e8:p20:307:caf96289cdab)
therefore needed at the level of statements as well. Escalation detected inconsistent evidence but not errors on which the evidence sources agreed (RQ4), and these findings may not hold for other LLMs, datasets, or escalation signals.

## 308 PDF p. 20: 6. Discussion (aea4850e493500e8:p20:308:b20e5a0e3d2b)
The peak matcher is a calibrated rule, not a universal one. Its threshold τ = 3.9 is

## 309 PDF p. 20: 6. Discussion (aea4850e493500e8:p20:309:7c0656a304df)
the 95th percentile of the best fault score on healthy Paderborn training windows, and its

## 310 PDF p. 20: 6. Discussion (aea4850e493500e8:p20:310:c157b036d991)
accuracy is sensitive to that choice: with three harmonics, τ = 3.9 lies on a narrow peak

## 311 PDF p. 20: 6. Discussion (aea4850e493500e8:p20:311:f4d6c1726f83)
(0.62–0.63 at τ = 3.5 or 4.5), and four harmonics with τ = 5.0 reached 0.677. Because the

## 312 PDF p. 20: 6. Discussion (aea4850e493500e8:p20:312:e8fdfc4469d0)
MAS inherits its location from this rule, its accuracy is a property of this calibration, and a new machine needs its own calibration on healthy data. The XJTU-SY results should likewise be read cautiously, because the 80 cases come from 15 bearings, the healthy label depends on an RMS threshold, the location label assumes that the end-of-life damage was present from the first-predicting time, and two bearings failed in several elements.

## 313 PDF p. 20: 6.1. Implications for Human–AI Collaboration in Maintenance (aea4850e493500e8:p20:313:4e279e347650)
6.1. Implications for Human–AI Collaboration in Maintenance For human–AI collaboration in maintenance, four recommendations follow. First, decisions that can be expressed as rules on measured quantities should stay with rules. Second, thresholds should be calibrated on healthy data from the target machine, as the Paderborn kurtosis shows. Third, report statements should be checked automatically before a technician sees them. Fourth, non-escalated cases on new machines should not be treated as checked until escalation has been validated there. Together, these measures give a division of work that responds to the trust concerns raised by Kovari [42] and Dawson et al. [43]. The framework runs on open-weight models on one GPU without paid services, and its traces can be replayed without the model. Its latency of about 11 min per case suits periodic monitoring, whereas online protection can rely on the rule-based core alone.

## 314 PDF p. 20: 6.2. Limitations and Future Research (aea4850e493500e8:p20:314:7062fdfb108c)
6.2. Limitations and Future Research This study has limitations. The test suite is small and clustered, since the 220 E1 cases come from 18 bearings, only two of them healthy. Each configuration ran once with one prompt version, and the Granite rerun and the single agent under the same rules deviate from the frozen protocol. Most labels rest on artificial damage; the XJTU-SY stage labels derive from an RMS threshold, and their location labels assume that the component found damaged at the end of each test was the fault from the first-predicting time onward, so the cross-rig results depend partly on this assumption; and the cost table was not elicited

## 315 PDF p. 21: 6.2. Limitations and Future Research (aea4850e493500e8:p21:315:3eacdace0d14)
from a plant. The statement checker covers four statement types, and it was compared with two industry experts on a sample of 80 statements under its own reference values, which does not test whether these values are the best ones, although its main finding held under lenient settings. Finally, the evaluation was offline, so whether technicians trust and use the reports was not measured. Future work will develop escalation signals that remain informative under real damage, such as trends across measurements and conformal prediction sets. The statement checker will also be extended beyond four statement types; a severity tool and a plant cost table will be added, and the framework will be tested with technicians.

## 316 PDF p. 21: 7. Conclusions (aea4850e493500e8:p21:316:b4a208328ba8)
7. Conclusions This study built and critically evaluated a rule-verified, tool-augmented multi-agent LLM framework for rolling-bearing fault diagnosis, in which LLM agents select analyses and explain results while fixed rules make every decision that a rule can make. On 360 frozen test cases from 33 Paderborn and XJTU-SY bearings, the framework reached a location accuracy of 0.673. This matched the classical peak matcher and exceeded LLMs with or without tools by more than 30 percentage points, a difference that was significant at the

## 317 PDF p. 21: 7. Conclusions (aea4850e493500e8:p21:317:39d4fad03bee)
bearing level for the single tool-using agent (p = 0.02). A rules-only pipeline without any

## 318 PDF p. 21: 7. Conclusions (aea4850e493500e8:p21:318:ab0a31b01442)
agent reached 0.664, which shows that the diagnostic accuracy comes from the frequency rule rather than from the language models. In a post hoc experiment, a single agent under the same rules reached 0.655, not significantly below the framework, so the gain comes from the rules rather than from the number of agents. The language layer added traceable reports, but not trustworthy ones by default. Although 95–100% of the quoted values were correct, 79% of the reports contained at least one statement contradicted by the tool outputs, and with Granite 3.3, in an exploratory rerun after a parser change, the agents skipped the tools entirely and invented most of their evidence. Escalation detected inconsistent evidence, such as impulsive signals without a matching fault frequency, but not errors on which the frequency rule and the CNN agreed; it beat random selection only under an unseen speed and should not be read as a check on non-escalated decisions. The condition based on disagreement with the CNN was worse than random, and the agents’ self-reported confidence did not flag their errors. In a scenario analysis with bearing- level intervals, the framework was reliably cheaper than inspecting every bearing only when about 2% or fewer of the bearings were faulty. LLM agents are therefore best used as writers of traceable reports around verified rules, with technicians settling the cases that the rules cannot resolve and with every statement checked automatically before it

## 319 PDF p. 21: 7. Conclusions (aea4850e493500e8:p21:319:47aed1ca44b2)
reaches them. Such checking removes contradicted statements but cannot certify the rest, so filtered reports should not be presented as verified. Future work will develop escalation signals that remain informative under real damage, extend the statement checker to more statement types, add damage-severity estimation and plant-specific costs, and validate the framework with maintenance personnel, including the trust and acceptance that human–AI collaboration requires. Supplementary Materials: The following supporting information can be downloaded at: https: //www.mdpi.com/article/10.3390/info17121197/s1. Author Contributions: M.M.U.F.: conceptualization, methodology, software, investigation, formal analysis. M.A.S.: data curation, visualization, writing—original draft. S.M.P .: analysis, draft writing, editing. A.J.L.: conceptualization, supervision, writing—review and editing. All authors have read and agreed to the published version of the manuscript. Funding: This research received no external funding.

## 320 PDF p. 22: 7. Conclusions (aea4850e493500e8:p22:320:c9e78fa39b3f)
Institutional Review Board Statement: Ethical review and approval were not required for this study. The study involved no patients, no clinical procedures, and no personal data. Two industry experts acted as professional raters, judging whether statements generated by the software agents were supported by the tool outputs; no information about the experts themselves was collected, used, or analyzed. The study therefore does not involve human subjects as defined in the U.S. Federal Policy for the Protection of Human Subjects (45 CFR 46.102(e)(1)), and review by an Institutional Review Board is not required under this policy. The study was conducted in accordance with the Declaration of Helsinki. Informed Consent Statement: Verbal informed consent was obtained from both experts before they took part. They were informed of the purpose of the rating task, that participation was voluntary, and that their ratings would be reported only in anonymized form, and both agreed to the anonymized use of their ratings in this publication. Both experts subsequently confirmed their consent in writing. No personal data of the experts were collected. Data Availability Statement: The Paderborn and XJTU-SY datasets are publicly available from their providers. The code, frozen prompts, case manifest, data split, run logs, and analysis results are openly available on Zenodo at https://doi.org/10.5281/zenodo.23546894. Version 1.3 of the archive,

## 321 PDF p. 22: 7. Conclusions (aea4850e493500e8:p22:321:1c67bd036e10)
used for this revision, is available at https://doi.org/10.5281/zenodo.24069799. Acknowledgments: The authors thank the Smart Manufacturing Innovation Lab, The University of Texas at El Paso, for its support, and two industry experts for rating the report statements. During preparation, the authors used Claude Opus 5 (Anthropic) to improve the clarity and fluency of the manuscript’s language. The authors conceived, developed, and validated all research content, includ- ing methodology, results, data interpretation, and scientific conclusions. All AI-assisted suggestions were carefully reviewed and verified to ensure accuracy, originality, and scientific integrity. Conflicts of Interest: The authors declare no conflicts of interest. Abbreviations The following abbreviations are used in this manuscript: AUROC Area under the receiver operating characteristic curve BPFI Ball pass frequency of the inner race BPFO Ball pass frequency of the outer race BSF Ball spin frequency CI Confidence interval CNN Convolutional neural network DRR Disagreement with the reference rule FTF Fundamental train frequency GEE Generalized estimating equation GPU Graphics processing unit JSON JavaScript Object Notation LLM Large language model MAS Multi-agent system ML Machine learning NF4 4-bit NormalFloat quantization RMS Root mean square ReAct Reasoning and acting
