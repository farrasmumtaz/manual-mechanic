# Multi-Agent Harness Optimization Across Node, Edge, and Graph

Authors: Xinyu Lin; Yufan Liu; Chen Xu; Denghong Luan; Yongqi Li; Fuli Feng; Wenjie Wang
Source: https://manualmechanic.invalid/local-source/ade15f1fc76b76e7a471ac9356220aaa90c4bac1be3bda4a700677a71f335cbf
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (ade15f1fc76b76e7:p1:1:464f13334612)
Preprint December 3, 2026 Multi-Agent Harness Optimization Across Node, Edge, and Graph

## 2 PDF p. 1: Abstract (ade15f1fc76b76e7:p1:2:dc499443baae)
Xinyu Lin1,∗,Yufan Liu2,∗,Chen Xu 3,†,Denghong Luan 2,Yongqi Li4,Fuli Feng 2,Wenjie Wang 2,†

## 3 PDF p. 1: Abstract (ade15f1fc76b76e7:p1:3:748be0bd1107)
1National University of Singapore 2University of Science and Technology of China 3Carnegie Mellon University 4The Hong Kong Polytechnic University ∗Equal contribution †Corresponding authors Multi-agent systems (MAS) show strong potential for complex task solving, but realizing this potential requires effective agent harnesses, which impose infrastructural constraints on execution and collabo- ration. Existing approaches rely on either manual design, which is labor-intensive and task-dependent, or automatic generation, which can overlook inter-agent and group-level failures, while emphasizing the individual agent harness. Effective MAS harnesses must therefore cover individual execution (i.e.,node), inter-agent collaboration (i.e.,edge), and group coordination (i.e.,graph). However, directly extending the automatic optimization loop of failure diagnosis and constraint generation across these levels introduces two challenges: failure diagnosis duplication, where one underlying failure is repeatedly diagnosed through its propagated symptoms, and constraint candidate explosion, where numerous proposed repairs incur excessive execution costs. We propose MASH, a framework for efficient MAS harness optimization across all three levels. MASH performs structured failure diagnosis by tracing observed symptoms to shared gaps between the information a decision requires and receives, reducing redundant diagnoses and repeated repairs. It then generates coordinated

## 4 PDF p. 1: Abstract (ade15f1fc76b76e7:p1:4:79a53879815c)
cross-level constraints grounded in each diagnosed failure and applies progressively more expensive quality checks to filter weak candidates before they enter the next optimization round. Experiments across four benchmarks and four MAS topologies demonstrate that MASH consistently outperforms the evaluated baselines, supporting the effectiveness of harness optimization tailored to multi-agent execution. The code is available here. Correspondence:Chen Xu, Wenjie Wang Code:https://github.com/GeniusNew/MASH_code_public 1 Introduction Multi-agent systems (MAS) achieve strong task-solving capability by dividing work across specialized agents and executing in parallel, showcasing remarkable performance on tasks such as programming (Hong et al., 2024; Qian et al., 2024), mathematical reasoning (Du et al., 2024; Chen et al., 2024), and deep research (Hadfield et al., 2025; Câmara et al., 2026). However, their performance depends not only on the capabilities of individual models, but also on theagent harness,i.e.,theinfrastructural constraintsgoverning tool use, information exchange, and execution control (Wu et al., 2023). Inadequate constraints can prevent otherwise capable agents from working effectively together, leading to failures in execution, collaboration, and verification (Cemri et al., 2025; Ning et al., 2026). Therefore, it is essential to build an effective MAS harness, unleashing the full potential of MAS and facilitating real-world applications.

## 5 PDF p. 1: Abstract (ade15f1fc76b76e7:p1:5:8a9ce9f16735)
Recent research typically achieves harness (i.e.,infrastructural constraints) construction through an iterative optimization loop (Lee et al., 2026b; Lin et al., 2026; Chen et al., 2026b; Zhang et al., 2026b) as shown in

## 6 PDF p. 1: Abstract (ade15f1fc76b76e7:p1:6:bce9d0e23b8a)
Figure 1(a). Specifically, given an agent task (e.g.,deep research), the optimization loop typically contains

## 7 PDF p. 1: Abstract (ade15f1fc76b76e7:p1:7:65b57bc3f284)
three steps: 1)task execution, which runs agents under each proposed infrastructural constraint and collects trajectories1. Based on execution results, useful constraints are incorporated into the harness. 2)failure diagnosis, which examines the collected trajectories to diagnose infrastructural failures (e.g.,evidence lost 1In the initial optimization round, agents execute under the original harness. arXiv:2611.38998v2 [cs.CL] 2 Dec 2026

## 8 PDF p. 2: Abstract (ade15f1fc76b76e7:p2:8:2fa355207d49)
(b) Three Levels of MAS Execution (c) Changes in Failure Factors(a) Harness Optimization Loop Agent 1 Agent 2 Agent 3 Graph Team Coordination Node Edge Inter-Agent Collaboration 0 20 40 60 80 56 42 45 36 32 3632 20 21 Failures involving each factor (count) MAS-Centralized + Meta Harness + MASH (Ours) Node −11.1% Edge −23.8% Graph −20.0% Step 2 Failure Diagnosis Step 3 Constraint Generation Step 1 MAS Execution −41.7% −35.7% −37.5% Issue 1 Single-Agent Execution Issue 2 Unaffordable Costs on Repeated Executions Issue 1: Repeated Failure on Edge&Graph Issue 2: Enlarged Generation Space for Edge&Graph

## 9 PDF p. 2: Abstract (ade15f1fc76b76e7:p2:9:5dfaa95afea9)
Figure 1Motivation for MAS harness optimization. (a) Extending optimization to MAS introduces redundant diagnosis

## 10 PDF p. 2: Abstract (ade15f1fc76b76e7:p2:10:9d0b7324bf1c)
and more constraint candidates, increasing execution costs. (b) MAS execution spans node, edge, and graph levels with inter-agent information exchange. (c) On Finance-Agent, existing harness optimization is less effective at addressing edge- and graph-level failures than node-level failures. during agent handoffs) and determine whether the proposed constraints address them; 3)constraint generation, which proposes new constraints based on the diagnosed failures. With the generated constraints, it then goes back to the first step (i.e.,task execution) for next-round optimization. Despite their effectiveness, existing automatic harness-construction methods fail to generalize well to MAS, yielding only partial harnesses. Specifically, existing methods primarily diagnose failures and generate constraints around an individual agent’s interaction with its environment. Yet, MAS execution involves three levels, including single-agent execution (i.e.,node), inter-agent collaboration (i.e.,edge), and agent group coordination (i.e.,graph). Directly applying existing methods can over-emphasize the constraints

## 11 PDF p. 2: Abstract (ade15f1fc76b76e7:p2:11:58667b5fb6c2)
on single-agent execution, thus leaving failures in edge and graph levels unfixed (see Figure 1 for empirical

## 12 PDF p. 2: Abstract (ade15f1fc76b76e7:p2:12:8d4c44f6b5cf)
evidence). Therefore, it is essential to build infrastructural constraints for MAS explicitly across the node, edge, and graph levels. A natural solution is to explicitly diagnose failures across the three levels and then propose level-specific constraints. However, in MAS, interactions among agents allow a node-level failure to propagate to the edge and graph levels. Diagnosing these failures can produce repeated diagnoses and similar constraint candidates that target the same underlying issue. The key is therefore to retain a small set of high-quality candidates while eliminating redundant or ineffective ones. To achieve this, we posit two principles for failure diagnosis and constraint generation steps, respectively: 1)Failure deduplication, which aims to reduce repeated diagnoses that may generate similar constraints. Repeated diagnoses arising from failure propagation can yield similar constraint candidates, each requiring a separate MAS execution to collect trajectories for the next round. This wastes computation on the same underlying issue. It is therefore important to merge diagnoses that share a root cause, retaining one diagnosis per distinct cause. 2)Constraint candidate filtering, which aims to avoid expensive MAS executions on low-quality candidates. Generating constraints across three levels can produce a large number of constraint candidates, each requiring a separate MAS execution for next-round diagnosis.

## 13 PDF p. 2: Abstract (ade15f1fc76b76e7:p2:13:3b844398088d)
Passing all candidates into subsequent rounds therefore causes overwhelming computational burdens. To address this issue, the key is to quickly filter out low-quality candidates before candidates enter the next round, reserving execution budget for promising constraints. Following these principles, we proposeMASH(Multi-AgentSystemHarness optimization), an efficient MAS harness optimization framework across node, edge, and graph. At thefailure diagnosis step, we introduce a structured failure diagnosis strategy, which aims to trace the root cause of failures and reduce repeated diagnosis. It organizes each diagnosis as a structured tuple indicating what required information is missing and where the information gap first arises during execution (detailed descriptions are in Section 4.2). By grouping structured diagnoses that concern the same required information, MASH reduces repeated diagnoses and avoids generating similar constraints. Forthe constraint generation step, MASH first generates constraints explicitly for node, edge, and graph levels to cover the constraint space of MAS. To prevent low-quality candidates from entering the next-round execution, we introduce a cascaded filtering strategy consisting of checks on syntax

## 14 PDF p. 3: Abstract (ade15f1fc76b76e7:p3:14:330ad49f5b41)
and semantics (i.e.,whether the generated constraint is executable and consistent with its proposed changes), effectiveness (i.e.,whether the constraint is useful in the specific case), and robustness (i.e.,whether the constraint generalizes across diverse tasks), respectively. The remaining candidates that pass the checks will then be executed and diagnosed for the next round. We evaluate MASH on four datasets (i.e.,BrowseComp- Plus, WorkBench, Plancraft, Finance) across multiple workflows and LLM backbones, demonstrating its effectiveness across individual-agent execution, inter-agent interactions, and team coordination, with an average reduction in node, edge, and graph-level failures of 7.7%, 25.5%, and 29.1%, respectively. Extensive analyses of constraint quality, optimization efficiency, and generalization further validate the effectiveness, efficiency, and generalizability of our proposed method. The main contributions of this work are summarized as follows: • We motivate harness optimization across node, edge, and graph levels in MAS and formulate two guiding principles, failure deduplication and constraint candidate filtering, to reduce redundant proposals and unnecessary MAS executions. • We propose MASH, an efficient MAS harness optimization framework that combines structured failure diagnosis with cross-level constraint generation and fast filtering to retain high-quality constraints while reducing optimization costs.

## 15 PDF p. 3: Abstract (ade15f1fc76b76e7:p3:15:c6d2f22f179c)
• We conduct extensive experiments on Finance-Agent, BrowseComp-Plus, WorkBench, and Plancraft across multiple workflows and backbone LLMs, demonstrating the effectiveness, efficiency, and robustness of MASH. 2 Related Work

## 16 PDF p. 3: 2.1 LLM-based Multi-Agent Systems (ade15f1fc76b76e7:p3:16:976bcf6bddb0)
2.1 LLM-based Multi-Agent Systems LLM-based MAS improve task solving through specialized roles, task decomposition, and inter-agent com- munication. Frameworks such as MetaGPT and ChatDev organize agents through structured collaboration protocols (Hong et al., 2024; Qian et al., 2024), while subsequent work explores communication topologies and coordination strategies (Zhou et al., 2025; Li et al., 2026). Their benefits depend on task structure, model capability, and coordination overhead (Kim et al., 2026). However, distributing execution also introduces opportunities for information loss, inter-agent misalignment, and incomplete verification (Hadfield et al., 2025; Cemri et al., 2025). Empirical failure analyses identify system design and coordination deficiencies as important sources of unsuccessful execution, beyond limitations of individual models (Zhang et al., 2025e, 2026a; Kong et al., 2026), while TraceElephant emphasizes the importance of complete execution context for diagnosis (Chen et al., 2026a). These observations motivate examining the infrastructure governing agent behavior and interaction alongside the underlying models. Our work constructs a harness for MAS: infrastructural constraints that regulate individual execution, inter-agent information exchange, and group coordination to address failures across these interaction levels.

## 17 PDF p. 3: 2.2 Agent Harness Optimization (ade15f1fc76b76e7:p3:17:f69569ced23d)
2.2 Agent Harness Optimization Agent harnesses govern tool access, context management, and execution control (Ning et al., 2026; Lee et al., 2026b; Ursekar et al., 2026a). Beyond manual design, recent methods use execution feedback to optimize prompts and context (Agrawal et al., 2026; Zhang et al., 2025d; Kang et al., 2026), memory and tools (Zhang et al., 2025b, 2026c), and broader executable harness components (Lee et al., 2026b; Lin et al., 2026; Xu et al., 2026c). Further work improves candidate generation and verification (Chen et al., 2026b; Zhang et al., 2026b; Xu et al., 2026b; Wu et al., 2026), or adapts harnesses across successive tasks and interactions (He et al., 2026; Karten et al., 2026; Wei et al., 2026). We provide a detailed discussion in Appendix H. In MAS, harness optimization needs to additionally address failures in inter-agent collaboration and group coordination. Failure propagation across these levels can produce repeated diagnoses and similar constraint candidates, increasing evaluation costs.

## 18 PDF p. 4: 2.3 Multi-Agent Workflow Optimization and Evolution (ade15f1fc76b76e7:p4:18:68fb07c0624c)
2.3 Multi-Agent Workflow Optimization and Evolution Prior work improves multi-agent systems through workflow search and architecture selection (Zhang et al., 2025c,a; Wang et al., 2025), coordinated prompt optimization (Hong et al., 2026; Wang et al., 2026b), and the evolution of collaboration mechanisms and team organization (Lee et al., 2026a; Hao et al., 2026). Data Canvas further uses provenance to trace errors and selectively replay affected workflow components (Yi et al., 2026). Building on these advances, MASH focuses on efficient harness optimization under fixed agents, communication topology, and execution budgets. It links failures across levels to shared root causes and combines coordinated constraint generation with fast filtering, reducing repeated diagnosis and unnecessary candidate evaluation. 3 Problem Formulation MAS harness.An MAS M executes tasks under a harnessH, a set of infrastructural constraints governing its execution. MAS involve not only interactions between individual agents and their environments, but also information exchange among agents and coordination across the group. We therefore define an MAS harness across three levels:

## 19 PDF p. 4: 2.3 Multi-Agent Workflow Optimization and Evolution (ade15f1fc76b76e7:p4:19:f45762fc0abc)
H= (C n, Ce, Cg),

## 20 PDF p. 4: 2.3 Multi-Agent Workflow Optimization and Evolution (ade15f1fc76b76e7:p4:20:bda36c4b0674)
where node constraints C n govern individual agents’ execution, edge constraints C e govern inter-agent information exchange, and graph constraintsCg govern group coordination. Harness optimization objective.Our objective is to find a harness that maximizes expected task performance:

## 21 PDF p. 4: 2.3 Multi-Agent Workflow Optimization and Evolution (ade15f1fc76b76e7:p4:21:541c1f32e281)
H ⋆ ∈arg max

## 22 PDF p. 4: 2.3 Multi-Agent Workflow Optimization and Evolution (ade15f1fc76b76e7:p4:22:bd031867d0c6)
H∈H

## 23 PDF p. 4: 2.3 Multi-Agent Workflow Optimization and Evolution (ade15f1fc76b76e7:p4:23:2b4229453010)
Ex∼D s Exec(M[H], x) , where D is the task distribution,Exec returns an execution trajectory,s scores task performance in[0, 1], and H is the space of valid harnesses. During optimization, we hold the backbone models, agents, base roles, communication topology, tool permissions, and per-task budgets fixed. Harness optimization loop.This objective is typically pursued through a 3-step optimization loop:

## 24 PDF p. 4: 1. Task execution.The MAS executes tasks sampled from D under the current harness Ht, producing (ade15f1fc76b76e7:p4:24:289b5aa6c3ad)
1. Task execution.The MAS executes tasks sampled from D under the current harness Ht, producing

## 25 PDF p. 4: 1. Task execution.The MAS executes tasks sampled from D under the current harness Ht, producing (ade15f1fc76b76e7:p4:25:0d9a341466b6)
trajectoriesT t = Exec(Ht;D).

## 26 PDF p. 4: 2. Failure diagnosis.The collected trajectories are examined to diagnose infrastructural failures, using harness (ade15f1fc76b76e7:p4:26:0c20ae35d4ea)
2. Failure diagnosis.The collected trajectories are examined to diagnose infrastructural failures, using harness

## 27 PDF p. 4: 2. Failure diagnosis.The collected trajectories are examined to diagnose infrastructural failures, using harness (ade15f1fc76b76e7:p4:27:9fef22103246)
and evaluation contextKt:F t = Diagnose(Tt;K t).

## 28 PDF p. 4: 2. Failure diagnosis.The collected trajectories are examined to diagnose infrastructural failures, using harness (ade15f1fc76b76e7:p4:28:6dc04b2ccc45)
3. Constraint generation.Thediagnosedfailuresguidecandidateconstraintchanges, Ct = Generate(Ht,F t; Kt).

## 29 PDF p. 4: 2. Failure diagnosis.The collected trajectories are examined to diagnose infrastructural failures, using harness (ade15f1fc76b76e7:p4:29:4f6c5723ed74)
Each candidate may revise constraints at one or more of the node, edge, and graph levels.

## 30 PDF p. 4: 2. Failure diagnosis.The collected trajectories are examined to diagnose infrastructural failures, using harness (ade15f1fc76b76e7:p4:30:29d121ca693a)
Each candidate c∈ Ct is applied separately toHt, yielding a candidate harnessHt ⊕c for task execution and

## 31 PDF p. 4: 2. Failure diagnosis.The collected trajectories are examined to diagnose infrastructural failures, using harness (ade15f1fc76b76e7:p4:31:22f382e4f6b3)
failure diagnosis in the next round, where⊕ denotes applying the proposed constraint changes. Based on execution results, ineffective changes are discarded and useful ones are incorporated into the harness, which supports further constraint generation. 4 Our Method (MASH)

## 32 PDF p. 4: 4.1 Overview (ade15f1fc76b76e7:p4:32:1eba5fe7f200)
4.1 Overview MASH starts from the original harnessH0 and repeats the optimization loop for T rounds. To reduce failure diagnosis duplication, structured failure diagnosis relates symptoms across levels to shared information gaps and checks them against prior changes (§4.2). To addressconstraint candidate explosionand avoid computationally expensive task execution on low-quality constraints, constraint generation and filtering jointly determine which changes enter the next round (§4.3): each candidate addresses one shared problem through constraints at the required levels, and progressively more expensive checks discard weak candidates. At most one candidate replaces the current harness per round. The final harnessHT is frozen before test evaluation.

## 33 PDF p. 5: 4.1 Overview (ade15f1fc76b76e7:p5:33:cca76cfdc73b)
Failure1 Step 3Effective Constraint GenerationFailures Step 1Task Execution MAS Constraints Con. Execute with Each Candidate Add to Constraints Step 2Structured Failure Diagnosis ExampleFailuresFailuresFailure1 LLM DiagnoseStructured TupleMerged Tuple Execution Trajectories High-quality Constraint Candidate LLM GeneratorNodeEdgeGraphCross-level Constraints GraphEdge Failure1Fast Constraint FilteringNode [Missing Info.][Required Info.][Decision] [Evidence] ExtractrevenueRevenue &years Year omitted Pass evidenceValues & years Year missing CompareAlignedvalues No year check TupleTupleTuple Merged Tuple:Failure Rules Small Task Set Diverse Task Set Stage2 Effectiveness Stage3 Robustness Stage1 Syntax & Semantic PropagatePropagate Year omittedYear still missingNo year check YearsYearsYears[Missing Info.][Required Info.][Decision] [Evidence][Missing Info.][Required Info.][Decision] [Evidence] Failure2 Deduplicate

## 34 PDF p. 5: 4.1 Overview (ade15f1fc76b76e7:p5:34:57fa27483365)
Figure 2Overview of MASH. (1) Task execution applies each candidate constraint separately to the current harness

## 35 PDF p. 5: 4.1 Overview (ade15f1fc76b76e7:p5:35:d095ef54c4cb)
and incorporates useful constraints based on execution results. (2) Structured failure diagnosis organizes failures into tuples and merges diagnoses supported by a shared root cause. (3) Effective constraint generation first generates node-, edge-, and graph-level constraints, then filters candidates through syntax and semantics, effectiveness, and robustness checks before the next round.

## 36 PDF p. 5: 4.2 Structured Failure Diagnosis (ade15f1fc76b76e7:p5:36:1f8bba1dd0db)
4.2 Structured Failure Diagnosis Failure diagnosis in MAS must cover node, edge, and graph levels, yet failures at different levels may originate from the same node-level error propagated through agent interactions. Diagnosing them independently can yield similar constraints and redundant MAS executions. The goal is therefore to trace failures to their root causes and consolidate diagnoses of the same underlying issue. MASH implements Diagnose(Tt; Kt)through an LLM that summarizes failures in the execution trajectories as structured tuples, traces their causes, and consolidates related diagnoses within the same process. Each tuple records what information a failed decision requires, what it receives, and where the required information first becomes missing. The contextKt contains the selected parent, source-harness identities, paired outcomes and parent trajectories, and adoption history. The resulting diagnosis set is

## 37 PDF p. 5: 4.2 Structured Failure Diagnosis (ade15f1fc76b76e7:p5:37:e8b853ca216c)
Ft = Diagnose(Tt;K t) ={(D i, Ri, Ii, Mi, Ei)}i,

## 38 PDF p. 5: 4.2 Structured Failure Diagnosis (ade15f1fc76b76e7:p5:38:b9d996a41573)
where i indexes the consolidated diagnoses,Di is the faileddecision, Ri therequired information, Ii theinput informationactually received, Mi themissing information, and Ei the supporting trajectoryevidence. These fields guide the LLM to trace missing information backward through agent outputs and inter-agent exchanges, summarizing failures with a shared root cause into one diagnosis. For example, an agent may omit the reporting year of a revenue figure, which is then passed to other agents and used in a comparison across different years. Tracing these failures to the original omission yields a shared diagnosis, avoiding similar constraint proposals for the same cause. To avoid combining distinct failures, the LLM consolidates diagnoses only when trajectory evidence supports a common root cause, not merely the same missing information. For other non-information-missing issues such as reasoning or calculation errors, we directly record the error type (see Appendix A.6 and D.3 for details).

## 39 PDF p. 5: 4.3 Constraint Generation and Filtering (ade15f1fc76b76e7:p5:39:f69c71a7ee43)
4.3 Constraint Generation and Filtering Generating constraints across three levels expands the generation space of infrastructural constraints. MASH limits redundant proposals by organizing each candidate around one diagnosed problem, then filters candidates

## 40 PDF p. 6: 4.3 Constraint Generation and Filtering (ade15f1fc76b76e7:p6:40:21b2e6b96690)
before spending further MAS executions on them.

## 41 PDF p. 6: 4.3.1 Cross-Level Constraint Generation (ade15f1fc76b76e7:p6:41:446a25973fae)
4.3.1 Cross-Level Constraint Generation Given the diagnosed failuresFt and current constraintsHt, MASH implements constraint generation using an LLM:

## 42 PDF p. 6: 4.3.1 Cross-Level Constraint Generation (ade15f1fc76b76e7:p6:42:f2d39573fe28)
Ct = Generate(Ht,F t;K t).

## 43 PDF p. 6: 4.3.1 Cross-Level Constraint Generation (ade15f1fc76b76e7:p6:43:31a5c596539d)
Each generated constraint is explicitly mapped to the node, edge, or graph level according to its target: individual-agent execution, inter-agent information exchange, or group coordination, respectively. This mapping organizes the proposed changes across the three levels, allowing constraints addressing a shared failure cause to span multiple levels. Implementation details are provided in Appendix A.5.

## 44 PDF p. 6: 4.3.2 Fast Constraint Filtering (ade15f1fc76b76e7:p6:44:b218105d3ac4)
4.3.2 Fast Constraint Filtering Generating constraints across node, edge, and graph expands the candidate space. Passing all candidates into subsequent optimization rounds would require many MAS executions, slowing optimization. We therefore assess candidate quality before further iteration. A useful constraint should satisfy three requirements: syntactic and semantic validity,effectivenessin addressing diagnosed failures, androbustnessacross tasks. MASH introduces a three-stage filtering process ordered by the cost of verifying these requirements. Candidates proceed to the next stage only after passing the preceding check. Stage 1: syntax and semantics check.MASHfirstappliesrule-basedcheckstoeachcandidate’simplementation and proposed changes. Syntax checks detect invalid implementations, while semantic checks examine compliance with execution rules and consistency with the intended changes. Candidates containing forbidden operations, missing changes, or changes outside the proposal are discarded. This stage retains valid and consistent candidates without requiring any MAS task execution. Stage 2: effectiveness check.Surviving candidates are tested on a small subset of diagnosis tasks, denoted

## 45 PDF p. 6: 4.3.2 Fast Constraint Filtering (ade15f1fc76b76e7:p6:45:601165504be2)
by Dsmall. Each candidate c∈ Ct is applied separately to the current harness, yieldingH ′ = Ht ⊕c. The

## 46 PDF p. 6: 4.3.2 Fast Constraint Filtering (ade15f1fc76b76e7:p6:46:410bc3e95fdc)
candidate harness H ′ and the current harnessHt execute the same tasks. For a task setX, their average performance difference is

## 47 PDF p. 6: 4.3.2 Fast Constraint Filtering (ade15f1fc76b76e7:p6:47:f88b02a8916d)
∆X (H ′, Ht) = 1

## 48 PDF p. 6: 4.3.2 Fast Constraint Filtering (ade15f1fc76b76e7:p6:48:2912473d228e)
|X | X

## 49 PDF p. 6: 4.3.2 Fast Constraint Filtering (ade15f1fc76b76e7:p6:49:2850dd1f9afe)
x∈X

## 50 PDF p. 6: 4.3.2 Fast Constraint Filtering (ade15f1fc76b76e7:p6:50:81fe8ffcb5a9)
sx(H ′)−s x(Ht) ,

## 51 PDF p. 6: 4.3.2 Fast Constraint Filtering (ade15f1fc76b76e7:p6:51:bfe41fe13af9)
where sx(H)is the task score under harnessH. Candidates are retained if∆Dsmall (H ′, Ht) ≥θ eff, where θeff

## 52 PDF p. 6: 4.3.2 Fast Constraint Filtering (ade15f1fc76b76e7:p6:52:6f1a59f5be9b)
is a predefined effectiveness threshold. This small-sample check removes candidates with insufficient gains before more expensive testing. Stage 3: robustness check.Candidates passing the effectiveness check are evaluated on a larger, diverse validation set Dval, separate from the diagnosis tasks. This stage tests whether their benefits extend beyond

## 53 PDF p. 6: 4.3.2 Fast Constraint Filtering (ade15f1fc76b76e7:p6:53:11cb33c5e293)
the failures that motivated them. Candidates are retained if∆Dval(H ′, Ht) ≥θ gen, where θgen is a predefined

## 54 PDF p. 6: 4.3.2 Fast Constraint Filtering (ade15f1fc76b76e7:p6:54:6ba0be9ec367)
robustness threshold. Candidates whose improvements fail to transfer sufficiently to these tasks are discarded. Only candidates passing all three stages enter the next optimization round for task execution and failure diagnosis. By rejecting invalid candidates without MAS execution and ineffective candidates using only a small task subset, MASH reserves broader evaluation and further iteration for high-quality constraints.

## 55 PDF p. 6: 4.4 Optimization Loop of MASH (ade15f1fc76b76e7:p6:55:8b4b999f4b12)
4.4 Optimization Loop of MASH Each round takes the current harnessHt and candidate constraints retained from the preceding round as input. During 1)task execution, each candidatec is applied separately toHt, and MAS execution underHt ⊕c produces trajectories Tt. Based on execution results, MASH incorporates the effective candidate into the harness to obtainHt+1, retaining Ht if no candidate is effective. The initial round executes under the original

## 56 PDF p. 6: 4.4 Optimization Loop of MASH (ade15f1fc76b76e7:p6:56:ddfae67a2ae8)
harness H0. In non-final rounds, 2)failure diagnosisproduces Ft = Diagnose(Tt; Kt)by organizing failures

## 57 PDF p. 6: 4.4 Optimization Loop of MASH (ade15f1fc76b76e7:p6:57:00b4014d3a8d)
into structured tuples and consolidating diagnoses supported by shared root causes. During 3)constraint

## 58 PDF p. 7: 4.4 Optimization Loop of MASH (ade15f1fc76b76e7:p7:58:72c7b949ecc1)
generation, Ct = Generate(Ht+1,F t; Kt)proposes candidate constraints across node, edge, and graph. The

## 59 PDF p. 7: 4.4 Optimization Loop of MASH (ade15f1fc76b76e7:p7:59:4917e903193e)
three-stage filtering process then removes low-quality candidates. Each such round outputs the updated harness Ht+1 and surviving candidates fromCt for the next round’s task execution. AfterT rounds, the final harness is frozen for test evaluation. Algorithm 1 in the appendix summarizes the procedure. 5 Experiments

## 60 PDF p. 7: 5.1 Experimental Settings (ade15f1fc76b76e7:p7:60:106cf72f34e3)
5.1 Experimental Settings Benchmarks and baselines.We evaluate MASH on Finance-Agent (Bigeard et al., 2025), BrowseComp- Plus (Chen et al., 2026c), Plancraft (Dagan et al., 2025), and WorkBench (Styles et al., 2024). To evaluate our method, we compare MASH with three groups of baselines. Thestatic referenceis the initial MAS without additional harness optimization.Automatic harness and context optimizationmethods include GEPA (Agrawal et al., 2026), RHI (Lee et al., 2026a), ACE (Zhang et al., 2025d), AHE (Lin et al., 2026), Life-Harness (Xu et al., 2026c), Meta-Harness (Lee et al., 2026b), and HarnessX (Chen et al., 2026b).MAS and workflow optimizationmethods include Meta-Team (Hao et al., 2026), AFlow (Zhang et al., 2025c), MASPO (Wang et al., 2026b) and MASPOB (Hong et al., 2026). Baseline adaptation details are provided in Appendix B.3. Implementation details.The main comparison uses a centralized workflow (Kim et al., 2026), and all methods

## 61 PDF p. 7: 5.1 Experimental Settings (ade15f1fc76b76e7:p7:61:b3924140e591)
share the same agent roles, topology, tools, and LLM backbone (Gemini 2.5 Flash-Lite with temperature =

## 62 PDF p. 7: 5.1 Experimental Settings (ade15f1fc76b76e7:p7:62:5748d96735e8)
0). MASH uses GPT-5.4 for offlinestructured failure diagnosisandcross-level constraint generation, with separate prompts for the two functions. All methods share a development task-attempt cap within each benchmark (4,000 per fold on Finance-Agent), while retaining method-specific schedules and stopping rules. Optimizer requests and tokens are accounted for separately; see Appendix B.3 for details. MASH runs for at

## 63 PDF p. 7: 5.1 Experimental Settings (ade15f1fc76b76e7:p7:63:c6fe5a2b2fe0)
most T = 20optimization rounds, with at most three initially generated constraints per round. We run the

## 64 PDF p. 7: 5.1 Experimental Settings (ade15f1fc76b76e7:p7:64:0a50026b4889)
experiments three times with different random seeds on the same data splits. Details are in Appendix B.1. Per-run results are reported in Appendix C; benchmark metrics and grader prompts are detailed in Ap- pendix B.2. Code and experimental artifacts are indexed in Appendix B.5.

## 65 PDF p. 7: 5.2 Main Results (ade15f1fc76b76e7:p7:65:99fee3d53686)
5.2 Main Results

## 66 PDF p. 7: 5.2 Main Results (ade15f1fc76b76e7:p7:66:9d0e77e86406)
Table 1 shows that MASH achieves the highest mean test score on all four benchmarks across the static,

## 67 PDF p. 7: 5.2 Main Results (ade15f1fc76b76e7:p7:67:862b6f7f3897)
automatic harness/context, and MAS/workflow comparison groups. The strongest baseline varies across benchmarks: HarnessX provides the highest baseline score on Finance-Agent and BrowseComp-Plus, whereas Meta-Harness provides the highest baseline score on Plancraft and WorkBench. The gains over the initial MAS and the evaluated optimization baselines support optimizing infrastructural constraints while keeping the underlying MAS configuration and per-task execution limits fixed.

## 68 PDF p. 7: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p7:68:f73e8f3f6c2f)
5.3 In-depth Analysis of MASH Benefits of MASH across node, edge, and graph.To examine the value of constraints beyond individual agents,

## 69 PDF p. 7: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p7:69:68cb8f9e4e40)
we compare failure patterns and vary the levels available for optimization. Table 2 shows that MASH reduces

## 70 PDF p. 7: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p7:70:8797fd426b55)
edge- and graph-level failures more substantially than node-level failures relative to Meta-Harness. Moreover, allowing all three levels to remain editable consistently outperforms node-only optimization, whereas freezing node constraints and optimizing only the edge and graph levels is not uniformly beneficial (Appendix D.1). Ablation study.To assess the two components, we replace structured failure diagnosis with free-form diagnosis

## 71 PDF p. 7: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p7:71:52b4626f5cba)
and restrict cross-level constraint generation to single-level candidates. Table 3 shows that both components

## 72 PDF p. 7: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p7:72:ea3af6374939)
improve performance, with structured diagnosis contributing larger gains. This may be because propagated failures can lead to ineffective constraints, which can in turn negatively affect subsequent optimization. A more detailed analysis of the effects of the hyperparameters is presented in Appendix E.2.2.

## 73 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:73:c469d99eef3b)
Table 1Test scores ( ×100; higher is better) under the centralized workflow. Optimized methods report mean±

## 74 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:74:354df24f0cb4)
standard deviation across three independent optimization runs; each run averages three frozen-harness test repetitions. The static reference reports the mean test score without harness optimization. Best means are bold, and best baseline means are underlined. Improvement is MASH minus the best baseline mean in score points, computed before rounding. Method Finance-Agent BrowseComp-Plus Plancraft WorkBench Static reference

## 75 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:75:bc47ef632121)
MAS-Centralized 39.97 20.00 53.00 35.00

## 76 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:76:83edde5cacfa)
Automatic harness/context optimization

## 77 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:77:75ab975ca8e5)
GEPA39.54±1.39 20.11±0.84 51.78±0.51 34.33±0.88

## 78 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:78:d250d9ebb869)
RHI43.24±0.90 23.67±0.67 54.89±0.51 38.56±1.58

## 79 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:79:c5b05089a0bb)
ACE37.61±0.70 19.67±0.67 50.33±0.67 34.33±0.88

## 80 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:80:7a3e61d63f23)
AHE46.47±0.89 24.33±1.20 55.56±1.02 40.56±1.26

## 81 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:81:53dd64e72ccc)
Life-Harness43.39±1.39 21.56±0.84 53.89±1.17 42.00±1.33

## 82 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:82:ca2055e6bbc5)
Meta-Harness48.45±1.10 25.33±1.20 57.00±0.88 43.56±1.17

## 83 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:83:a3d15f71ad55)
HarnessX48.69±1.19 26.56±1.17 55.33±0.88 43.44±1.84

## 84 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:84:43c7a53d595a)
MAS/workflow optimization

## 85 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:85:8f14746b75e3)
Meta-Team42.59±0.93 21.22±0.51 54.33±0.67 40.44±1.02

## 86 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:86:999f32457554)
AFlow42.24±0.57 22.67±1.20 56.33±0.67 39.78±0.84

## 87 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:87:7558ea53bf78)
MASPO45.12±1.19 23.56±1.02 56.56±1.17 41.78±1.39

## 88 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:88:3d7f951a43f8)
MASPOB43.16±1.15 22.78±1.17 55.11±0.84 39.78±1.50

## 89 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:89:db031768f877)
Ours

## 90 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:90:24a7e1802d39)
MASH52.04±0.89 29.33±0.88 60.89±1.64 48.22±0.69

## 91 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:91:3b8137943bfb)
Improvement +3.35 +2.78 +3.89 +4.67

## 92 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:92:3f88f43af4a2)
Table 2Failure counts: Meta-Harness → MASH. Superscripts show

## 93 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:93:136d6b55cad7)
reductions; the last row averages them. Benchmark Node Edge Graph

## 94 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:94:6f3102c5004c)
Finance-Agent36→32 11.1% 32→20 37.5% 36→21 41.7%

## 95 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:95:89f2fd2e0503)
BrowseComp-Plus113→108 4.4% 78→56 28.2% 74→55 25.7%

## 96 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:96:e97da3dd92d8)
Plancraft85→77 9.4% 35→32 8.6% 65→50 23.1%

## 97 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:97:35d8d1d56ecf)
WorkBench87→82 5.7% 54→39 27.8% 89→66 25.8%

## 98 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:98:2f3cfe2b5a8a)
Failure reduction 7.7% 25.5% 29.1%

## 99 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:99:35e9f2398ee6)
Table 3Component ablation on Finance-Agent

## 100 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:100:1f9e89b4ab51)
(3 independent runs). Structured diagnosis Cross-level generation T est score (×100) Variants

## 101 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:101:4f689d1c7d5d)
× ×48.27±0.96

## 102 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:102:df2e457ceb09)
×✓50.34±1.20

## 103 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:103:b165ba20cf44)
✓×51.21±1.06

## 104 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:104:65bca0d98fb0)
MASH✓ ✓52.04±0.89

## 105 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:105:4ae9ba9e1645)
Reduced redundancy in failure diagnosis.Figure 3(c) shows that structured failure diagnosis reduces diagnosis

## 106 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:106:5ed488f674f8)
redundancy from 38.62% to 22.73% compared with free-form diagnosis (Appendix D.2). Figure 3(d) illustrates

## 107 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:107:f4ffc15b4bcd)
how multiple failure symptoms are traced to a shared coordination gap to guide constraint generation. The full procedure is provided in Appendix A.4. Constraint quality analysis.To examine the quality of generated constraints, we compare their improvement

## 108 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:108:302db459d9cf)
rates among candidates completing paired evaluation. Figure 3(a) shows that both structured diagnosis and

## 109 PDF p. 8: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p8:109:20ec0e587105)
cross-level generation lead to higher-quality constraints, thereby improving MAS task performance (i.e.,results are consistent with ablation study). Moreover, most accepted constraints involve inter-agent collaboration or group coordination, highlighting their practical use beyond node-level execution (Appendix D.4.2). Optimization efficiency.We analyze optimization efficiency through: 1)Total LLM calls during optimization. Syntax-and-semantics and effectiveness filtering reduce unnecessary execution: removing them increases LLM calls by 9.7% and 12.3%, respectively. Robustness filtering improves final performance at a modest cost, with its removal saving only 1.7% of calls (see Appendix E.1 for detailed results). 2)Rate of harness improvement. Compared with diagnosing failures and generating constraints separately at the node, edge, and graph levels, MASH requires fewer optimizer tokens per round and improves performance more rapidly, finding effective

## 110 PDF p. 9: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p9:110:2f16515bead3)
(a) Constraint qualityImproved I/MPassed filtering Q/N

## 111 PDF p. 9: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p9:111:49d5c4e48008)
MASH 64.458.5Structured +single 60.754.3Free-form +cross 55.150.9Free-form +single48.646.4Level-wise 58.353.4

## 112 PDF p. 9: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p9:112:392c663da121)
Rate (%) (b) Filtering quality 40 45 50 14.51515.51616.517MASH Structured +single Free-form + cross Free-form +single Number of effective execution Wasted computation (c) Redundancy 01020 304038.62 Free-form 22.73 MASH

## 113 PDF p. 9: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p9:113:f0b1591252ca)
Rate (%)(d) Case studyQ3 FY2024 GAAP guidanceLLM:Found 3 linked failures (structured tuples)[Node]D: Adopt approximately 81% ...R: Source-backed ... guidance.I: Search snippets ...M: Evidence linking ... to the required period and basis.E: Worker 3 labels ... as Q3 FY2024 GAAP guidance.[Edge]D: Deliver ... comparison to the lead.R: Each operand linked to...I: Guidance approximately ...M: Source support for the guidance label in the handoff.E: Worker 3 passes the same 81% claim ... to the lead.[Graph]D: Finalize ... comparison.R: Independently ...I: The 81% comparison, plus ...M: A supported guidance operand; ...E: The lead retains ... "missed by 5,410 basis points."They are all rooted in: unsupported value adoptionHarness: require evidence matching the period, GAAP basis and guidance role. (a cross-level constraint)

## 114 PDF p. 9: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p9:114:b901facbd283)
Figure 3Analysis of MASH. (a) MASH achieves higher filtering pass and improvement rates. (b) Development MAS

## 115 PDF p. 9: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p9:115:f2a57886abcc)
task starts (k) versus the share of scheduled starts avoided by filtering (%; Appendix E.3). (c) Structured failure diagnosis reduces redundant diagnoses. (d) A case study showing how three linked failures across node, edge, and graph levels are consolidated into a shared root cause to guide constraint generation. Finance Browse PlanCraft WorkBench Centralized Decentralized Hybrid Independent 0 2 4 6 8 Dataset Workflow Score gain (points) GPT-4o mini Claude Haiku 4.5 Backbone LLM 0 20 40 60Test score 42.1 46.346.1 51.653.4 54.1 Base MAS Zero-Shot Transfer Re-optimized ↑ ↑↑ ↑ (a) Across workflows (b) Across backbones

## 116 PDF p. 9: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p9:116:c0c88b216574)
Figure 4Generalization of MASH across workflows and LLM backbones. (a) Test-score gains over the best reported

## 117 PDF p. 9: 5.3 In-depth Analysis of MASH (ade15f1fc76b76e7:p9:117:4d2c79da0831)
baseline across four benchmarks and four fixed workflows (Optimization Run 1; Appendix F.1). (b) Frozen transfer of MASH constraints across LLM backbones, followed by target-side re-optimization. Base MAS denotes the initial MAS (H0) on the target backbone; Zero-Shot Transfer denotes frozen transfer, which applies the source-optimized harness without target-side optimization. harnesses sooner and achieving better final performance (see Appendix E.2 for detailed results).

## 118 PDF p. 9: 5.4 Generalization Analysis (ade15f1fc76b76e7:p9:118:bce55f4e1489)
5.4 Generalization Analysis Generalization across workflows.Weoptimizeharnessesindependentlyunderfourfixedworkflows: centralized,

## 119 PDF p. 9: 5.4 Generalization Analysis (ade15f1fc76b76e7:p9:119:146a3dc4e4e9)
decentralized, hybrid, and independent (Appendix F.1). Figure 4(a) shows gains over the best reported

## 120 PDF p. 9: 5.4 Generalization Analysis (ade15f1fc76b76e7:p9:120:77b6264d9fa5)
baseline in all 16 benchmark–workflow settings, demonstrating that MASH is effective across communication topologies, including workflows without intermediate communication. Generalization across backbones.We transfer harnesses optimized on Gemini 2.5 Flash-Lite to GPT-4o

## 121 PDF p. 9: 5.4 Generalization Analysis (ade15f1fc76b76e7:p9:121:f36898a254d9)
mini and Claude Haiku 4.5 (Appendix F.2). Figure 4(b) shows that frozen transfer improves performance

## 122 PDF p. 9: 5.4 Generalization Analysis (ade15f1fc76b76e7:p9:122:e0f535a4d4e3)
on both backbones, while target-side optimization yields further gains, supporting both the transferability and adaptability of the learned constraints. Furthermore, initializing target-side optimization from the source-optimized harness yields slightly higher scores than optimizing from the initial harness for the same number of target-side rounds (Appendix F.2). 6 Conclusion We presented MASH, a harness optimization framework for MAS across node, edge, and graph levels. MASH traces failures to shared information gaps through structured failure diagnosis, generates cross-level constraints

## 123 PDF p. 10: 5.4 Generalization Analysis (ade15f1fc76b76e7:p10:123:9abba9d3dcf7)
according to their execution targets, and filters candidates through progressively more expensive checks to reduce unnecessary MAS executions. Experiments across four benchmarks, multiple workflows, and LLM backbones demonstrate its effectiveness. Future work includes jointly optimizing harnesses and communication topology, reducing the evaluation cost of surviving candidates, automatically assigning constraint levels for arbitrary MAS, and consolidating accumulated constraints when later revisions supersede earlier ones.
