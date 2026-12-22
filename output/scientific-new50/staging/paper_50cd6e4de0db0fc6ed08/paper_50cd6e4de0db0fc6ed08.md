# GateTree: Gated Context Sharing for Adaptive Multi-Agent Collaboration

Authors: Chen Han; Xijin Tang; Wenxiang Jiao; Yuan Lu; Guo Yi
Source: https://manualmechanic.invalid/local-source/a8e84df2f04fbaddda3199474369daae7da360aa3f3a268a718b29d136e2eb45
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (a8e84df2f04fbadd:p1:1:2191a9229bba)
GateTree: Gated Context Sharing for Adaptive Multi-Agent Collaboration Chen Han1,2,3∗, Xijin Tang1,2, Wenxiang Jiao3,ć, Yuan Lu3, Guo Yi3 1 State Key Laboratory of Mathematical Sciences, Academy of Mathematics and Systems Science, Chinese Academy of Sciences 2 School of Advanced Interdisciplinary Sciences, University of Chinese Academy of Sciences 3 Xiaohongshu Inc. ∗ Work done during internship at Xiaohongshu Inc. ć Corresponding author Parallel multi-agent systems share intermediate findings to coordinate different solution paths. As these paths evolve, however, shared information can become outdated or inapplicable, propagating unsupported as- sumptions and causing redundant work. Effective collaboration requires selecting information that remains relevant to each branch and adapting its plan accordingly. We introduce GateTree, a multi-agent frame- work that couples shared-context management with adaptive planning. GateTree maintains two concurrent branches with complementary conservative and exploratory strategies. A GateAgent checks the provenance and scope of shared records and selects context for each branch. An adaptive planner then uses this context and execution feedback to revise branch objectives and verification targets, preserving useful progress while addressing unresolved requirements. Across SWE-bench Pro, text-only HLE, and GAIA2, GateTree achieves the highest average Pass@2 under both backbone models while reducing cost by an average of 30.17% rela-

## 2 PDF p. 1: Abstract (a8e84df2f04fbadd:p1:2:3a4e4373093b)
tive to each setting’s strongest Pass@2 baseline. Replacing active context management with passive sharing reduces Pass@2 by 11.67 points across three ablation runs. Further analysis shows that selective delivery is most beneficial for long contexts with sparse relevant evidence, whereas full-context delivery can be more effective when relevant evidence is dense. Contact: hanshenmesen@163.com, wenxiangjiaonju@gmail.com Code: https://github.com/hanshenmesen/GateTree 1 Introduction Parallel multi-agent systems pursue different solution paths for the same task and share intermediate findings to build on one another’s progress (Mao & Mirhoseini, 2026; Hu et al., 2026). As agents revise their hypotheses and candidate solutions, however, the applicability of these findings changes. Evidence supporting one branch may be outdated or rest on assumptions rejected by another. Shared information therefore has value only in relation to the recipient’s current state and intended actions. Effective coordination requires deciding which evidence remains applicable and how it should shape each branch’s next decision. Existing frameworks organize collaboration through roles, communication, and delegation. CAMEL and AutoGen support role-based cooperation and agent conversations ( Li et al., 2023; Wu et al., 2024), while AOrchestra delegates subtasks to agents with tailored instructions, context, tools, and models ( Ruan et al. , 2026). Among concurrent sys-

## 3 PDF p. 1: Abstract (a8e84df2f04fbadd:p1:3:ba0828c555f8)
tems, DeLM coordinates workers through verified shared progress and a task queue ( Mao & Mirhoseini , 2026), and AgentFugue provides selective access to teammate reasoning episodes ( Hu et al. , 2026). These mechanisms make peer progress available for collaboration. A central challenge is maintaining the connection between that progress and evolving branch decisions: shared evidence should guide plan revision, while the revised plan should determine which evidence to deliver next. This feedback loop places evidence applicability and adaptive planning at the center of coordination. Software repair makes this dependency concrete. A passing test supports the tested patch; its relevance must be reassessed when the patch changes or another branch develops a different candidate. Even applicable evidence must be translated into action. AgentFugue reports a case in which agents converge on an answer despite disqualifying evidence in the shared hub ( Hu et al. , 2026). In fact-checking experiments, denser communication networks can arXiv:2612.30161v1 [cs.MA] 18 Dec 2026

## 4 PDF p. 2: Abstract (a8e84df2f04fbadd:p2:4:edc5c2ad4d18)
Information governance Execution rework Validation / termination Implementation errors 0 20 40 60 80Mode incidence (%) (a) GLM-5.2 32.3 24.0 16.7 41.746.2 51.0 67.3 76.0 18.1 20.5 12.0 27.7 65.0 36.8 41.0 59.8 9.7 17.5 9.7 29.1 20.6 21.6 33.0 68.0 Information governance Execution rework Validation / termination Implementation errors 0 20 40 60 80Mode incidence (%) (b) DeepSeek-V4-Pro-0813 28.4 25.0 9.1 21.6 43.8 49.1 48.2 78.6 13.7 16.8 25.3 43.2 61.0 34.3 69.5 54.3 7.1 8.9 6.2 25.0 18.2 14.8 26.1 67.0 DeLM AgentFugue GateTree (ours) Successful (left) Failed (right)

## 5 PDF p. 2: Abstract (a8e84df2f04fbadd:p2:5:eac668fb095f)
Figure 1: Failure-mode incidence on 200 SWE-bench Pro tasks with two backbone models. GateTree has the lowest

## 6 PDF p. 2: Abstract (a8e84df2f04fbadd:p2:6:20634cc069f5)
incidence in all three coordination categories, including information governance, execution rework, and validation or termination, across both models and outcome groups. The fourth category captures implementation errors during model execution. increase the risk of confident but incorrect consensus ( Han & Tang, 2027). Coordination must therefore preserve the scope of shared findings and carry their implications into execution and verification. Our trajectory analysis further exposes this challenge. Across two models and three frameworks on the same 200 SWE-bench Pro tasks, we identify information-governance problems, execution rework, validation or termination problems, and implementation errors

## 7 PDF p. 2: Abstract (a8e84df2f04fbadd:p2:7:2b0a7f0c3d4a)
in both successful and failed trajectories (Figure 1). The first three categories concern framework coordination; the

## 8 PDF p. 2: Abstract (a8e84df2f04fbadd:p2:8:db4accf98517)
last concerns implementation during model execution. These findings motivate a framework that manages shared evidence and branch plans as interdependent parts of the execution process. We introduce GateTree, a framework that integrates shared-context management with adaptive planning across two

## 9 PDF p. 2: Abstract (a8e84df2f04fbadd:p2:9:66e4f3e15aa0)
persistent branches (Figure 2). Its central mechanism is a feedback loop between evidence selection and plan revi-

## 10 PDF p. 2: Abstract (a8e84df2f04fbadd:p2:10:ad0d80f034bf)
sion. A task-local GateAgent checks record provenance and scope, maintains record states, and selects evidence for each recipient. The Planner combines this evidence with execution feedback to revise objectives, assumptions, and verification targets; the updated plan then guides subsequent evidence delivery. A conservative branch refines the best-supported candidate, while an exploratory branch investigates alternatives. This design turns shared progress and unresolved failures into concrete planning decisions, allowing branches to build on peer findings while preserv- ing distinct candidate solutions and separate submissions. Our contributions are threefold: • We introduce GateTree, a multi-agent framework that couples evidence selection and plan revision in a feedback loop: shared evidence guides each branch’s next objective and verification targets, while the revised plan determines which evidence to deliver next. Conservative and exploratory branches use this loop to reuse progress while preserving distinct solution paths. • GateAgent makes shared-evidence applicability explicit and recipient-dependent. It separates record admission and lifecycle management from delivery-time eligibility, checking provenance and scope against each branch’s

## 11 PDF p. 3: Abstract (a8e84df2f04fbadd:p3:11:981e45f01169)
current state. This separation allows a finding to remain available to branches for which it is valid while excluding it from those for which it no longer applies. • Experiments on three benchmarks with two backbone models demonstrate the highest benchmark-averaged Pass@2 under both backbones, with an average cost reduction of 30.17% relative to each setting’s strongest Pass@2 baseline. Factorial ablations show that managed context amplifies the benefit of adaptive planning, while controlled studies identify the conditions where selective delivery is most effective. 2 Related Work Multi-agent collaboration and orchestration. Multi-agent systems coordinate specialized agents through struc- tured communication and delegation. CAMEL and AutoGen support configurable, role-based interaction ( Li et al. , 2023; Wu et al., 2024). Agents adopt distinct roles in evidence-based debates over disputed claims (Han et al., 2026) and in software development with MetaGPT and ChatDev ( Hong et al., 2024; Qian et al., 2024). THREAD and AOrchestra support more flexible delegation through recursive reasoning threads and task-specific sub-agents ( Schroeder et al. , 2025; Ruan et al. , 2026). Most closely related to our work, DeLM coordinates concurrent agents through verified progress and dependency-aware task management ( Mao & Mirhoseini , 2026), and AgentFugue enables selective ac-

## 12 PDF p. 3: Abstract (a8e84df2f04fbadd:p3:12:e4e0a2f5796e)
cess to teammate reasoning episodes ( Hu et al., 2026). GateTree addresses the changing applicability of that progress: as concurrent branches develop different solutions, shared evidence must be checked against the recipient’s current state and incorporated into its subsequent plan. Memory and context management. Retrieval-augmented generation and LongMem extend model context through external passages and stored representations of past inputs ( Lewis et al. , 2020; Wang et al., 2023). MemGPT manages information across memory tiers ( Packer et al. , 2024); ReadAgent and Context-Folding reduce context demands through gist memories and summaries of completed work ( Lee et al. , 2024; Sun et al. , 2025). Mem0 and A-Mem further support memory consolidation and updates ( Chhikara et al. , 2025; Xu et al. , 2025). Yet retaining information does not guarantee its effective use, particularly in long contexts ( Liu et al. , 2024). In concurrent exe- cution, relevance is also recipient-dependent: evidence that supports one branch may be outdated or inapplicable to another. GateTree therefore combines record lifecycle management with branch-specific eligibility checks and selective delivery, allowing shared information to track evolving execution states. RCR-Router studies role-, stage-, and budget-aware routing over structured memory with iterative updates ( Liu et al. , 2025). GateAgent focuses on

## 13 PDF p. 3: Abstract (a8e84df2f04fbadd:p3:13:23de13782a69)
the additional distinction between a record’s lifecycle status and its applicability to a recipient’s evolving candidate, coupling this decision to plan revision. Planning with execution feedback. ReAct integrates reasoning with actions and observations ( Yao et al. , 2023), while Reflexion uses feedback-derived reflections to improve subsequent attempts ( Shinn et al. , 2023). SWE-agent and OpenHands support interactive execution through agent–computer interfaces and development environments (Yang et al. , 2024; Wang et al. , 2025). AFlow uses execution feedback to search over agent workflows ( Zhang et al. , 2025). In fact verification, planners can adapt retrieval and conflict resolution while keeping the claim fixed (Han et al., 2027). GateTree focuses on online planning across concurrent solution paths. Its planner combines local execution outcomes with applicable peer evidence to revise branch objectives and verification targets. Revised plans in turn guide context delivery, so evidence selection and planning respond to one another throughout execution. 3 Method

## 14 PDF p. 3: 3.1 Private branches and shared context (a8e84df2f04fbadd:p3:14:2672621d0ef5)
3.1 Private branches and shared context GateTree maintains two concurrent branches: a conservative branch refines the best-supported candidate, while an exploratory branch investigates alternatives. Each has its own worker, private history, plan, candidate, and sub- mission. As these candidates evolve, a finding useful to one branch may no longer apply to another. A task-local, LLM-based GateAgent manages which shared records should inform each branch’s next decision. Let Sb t and P b

## 15 PDF p. 3: 3.1 Private branches and shared context (a8e84df2f04fbadd:p3:15:4b46c06f3773)
t denote the state and plan of branch b ∈ {A, B} at coordination event t, and Mt the managed context.

## 16 PDF p. 4: 1. Adaptive Planner (a8e84df2f04fbadd:p4:16:15613757793d)
1. Adaptive Planner Progress Continue Missing evidence Probe Contradiction / stall Revise Verified / dominated Stop Task Input + criteria Plan A: retain progress, revise the next step Current plan Revised verification Plan B: expand, test and prune hypotheses Current plan New probe / pruned path Initial plan A Initial plan B Evidence + feedback

## 17 PDF p. 4: 2. Branch A (a8e84df2f04fbadd:p4:17:6c2459c98446)
2. Branch A

## 18 PDF p. 4: 3. GateAgent (a8e84df2f04fbadd:p4:18:04825ae1cd09)
3. GateAgent

## 19 PDF p. 4: 2. Branch B (a8e84df2f04fbadd:p4:19:0ab894ac5997)
2. Branch B Conservative Refine the supported solution Exploratory Test alternative hypotheses Inspect Scoped evidence Refine Preserve progress Validate Current candidate Failed check: revise Hypothesis Probe Expand Prune Retain supported paths Bounded read-only probe a Admit evidence Evidence Scope Revision Privacy Deduplicate records Retain conflicts b Managed shared context Active Disputed Superseded Evidence-linked records Provenance Version c Route plan + targeted context Eligibility Rank Budget + receipt Capsules Evidence Evidence Capsule A Capsule B Unmet criteria: replan

## 20 PDF p. 4: 5. Completion check (a8e84df2f04fbadd:p4:20:b82d9c43326d)
5. Completion check Coverage Current validation No unresolved failure Submission A Submission B Updated plan Adaptive loop Round 1 Round 1Round 2+

## 21 PDF p. 4: 5. Completion check (a8e84df2f04fbadd:p4:21:5de8cff28a66)
Figure 2: Overview of GateTree. An adaptive Planner coordinates two concurrent branches with complementary

## 22 PDF p. 4: 5. Completion check (a8e84df2f04fbadd:p4:22:3312b22b5077)
conservative and exploratory strategies. Initial plans are dispatched directly to the workers. In subsequent coordina- tion cycles, GateAgent checks the provenance and applicability of shared records, maintains their lifecycle states, and delivers recipient-specific context. Review capsules and local execution feedback guide plan revision, while updated plans inform context selection for continued worker execution. Each branch maintains its own candidate solution and submits separately after completion checks. A plan specifies an objective, assumptions, actions, expected evidence, and verification requirements. Workers return local outcomes and proposed shared records, whose admission and delivery GateAgent controls. Without initial shared evidence, the Planner dispatches directly to workers. After a branch returns an outcome, GateAgent consolidates available records into a review capsule for the Planner. The Planner revises the branch plan using this capsule and its local outcome; GateAgent then delivers the updated plan and a tailored execution capsule to the worker. Branches proceed asynchronously, with worker context refreshed as evidence arrives. This cycle couples two decisions: which shared findings still apply, and how the branch should proceed given those findings. Evidence sources and completion checks vary by task; Appendix E describes their instantiation for software repair and tool-free reasoning.

## 23 PDF p. 4: 3.2 Record lifecycle and applicability (a8e84df2f04fbadd:p4:23:c0f00d89a95d)
3.2 Record lifecycle and applicability A record contains its type, content, evidence, scope, branch provenance, version, status, and repository revision when applicable. Types distinguish facts, observations, attempted approaches, failures, claims, and candidate progress. These fields tie evidence to its conditions of use: a test result refers to the candidate at revision r, and a derived conclusion depends on its stated premises. Reuse requires checking those conditions against the recipient’s current state. Deterministic admission checks validate format, require evidence references for designated record types, reject rec- ognized private-evaluation records and obsolete versions, and remove exact duplicates. GateAgent then reconciles records within their declared scope. Conflicting claims are marked disputed, while an accepted replacement super- sedes its predecessor. Both remain in the record history but are excluded from ordinary delivery. This distinction

## 24 PDF p. 5: 3.2 Record lifecycle and applicability (a8e84df2f04fbadd:p5:24:5dad299d01c9)
separates unresolved disagreement from an update that replaces earlier information. Before delivery, active records must satisfy type, role, phase, and cross-branch safety constraints. Supporting evidence must match the record’s declared scope, and shared claims retain their provenance. A change to the recipient’s candidate can make a record inapplicable without superseding it for other recipients.

## 25 PDF p. 5: 3.3 Recipient-specific delivery (a8e84df2f04fbadd:p5:25:5ce7108c7635)
3.3 Recipient-specific delivery For a recipient with role a, phase p, branch b, and revision r, GateAgent constructs an eligible record set Et(a, p, b, r). Delivery receipts suppress previously delivered records, with a limited repeat allowance for high-signal evidence. Delivery history and record validity are tracked separately. GateAgent ranks eligible records and packs them into a context capsule: K a,b

## 26 PDF p. 5: 3.3 Recipient-specific delivery (a8e84df2f04fbadd:p5:26:02f9168831a4)
t = PackW a,b

## 27 PDF p. 5: 3.3 Recipient-specific delivery (a8e84df2f04fbadd:p5:27:a78429c56536)
t Rank(Et(a, p, b, r)) , ctok(K a,b

## 28 PDF p. 5: 3.3 Recipient-specific delivery (a8e84df2f04fbadd:p5:28:aa058a39e5b1)
t ) ≤ W a,b

## 29 PDF p. 5: 3.3 Recipient-specific delivery (a8e84df2f04fbadd:p5:29:09f781bac633)
t , where W a,b t is the delivery budget and ctok is the configured token counter. This budget covers delivered record text; the worker’s full prompt and private history are accounted for separately. Selection reflects the current task, recipient role, execution phase, and branch plan. The Planner receives evidence for reviewing progress and unresolved requirements, while the worker receives evidence relevant to executing the updated plan. GateAgent uses LLM-based selection to choose records that support these decisions within the delivery budget. Lifecycle management tracks which records remain active; plan-conditioned selection turns this shared state into evidence for the next branch decision. The selection interface and fallback rules are specified in Appendix F.

## 30 PDF p. 5: 3.4 Feedback-driven branch planning (a8e84df2f04fbadd:p5:30:5760b4d668ed)
3.4 Feedback-driven branch planning After the initial dispatch, the Planner updates each branch plan using a fresh review capsule and the latest local outcome zb t : P b

## 31 PDF p. 5: 3.4 Feedback-driven branch planning (a8e84df2f04fbadd:p5:31:fc01dc69eaa0)
t+1 = Update

## 32 PDF p. 5: 3.4 Feedback-driven branch planning (a8e84df2f04fbadd:p5:32:03f095958da4)
P b t , Kplanner,b t , zb t . The outcome summarizes execution status, new evidence, validation results, and unresolved requirements. The re- view capsule supplies applicable peer findings alongside evidence of remaining problems. Together, they allow the Planner to retain supported progress while redirecting work toward an unresolved assumption or check. The revised plan then determines which records GateAgent selects for the worker, closing the loop between shared evidence and branch execution. A branch-local regulator checks critical assumptions before execution. Unsupported premises require revision, fur- ther derivation, or a bounded read-only probe when tools are available. Separate plan histories prevent a rejected hypothesis from automatically invalidating the peer’s plan. After an incomplete result, the Planner revises objectives, assumptions, actions, or verification targets while retaining supported progress. Conservative execution refines the candidate or its checks; exploratory execution expands promising alternatives and stops contradicted or dominated directions. These decisions use recorded progress, candidate validity, and remaining requirements to guide continued execution. Submission checks deliverable validity, requirement coverage, and outstanding verification obligations using the feedback available in the task. Branches submit their own candidates after the task-specific completion procedure;

## 33 PDF p. 5: 3.4 Feedback-driven branch planning (a8e84df2f04fbadd:p5:33:ea2dac0b505f)
the held-out evaluator determines final success. Algorithm 1 summarizes the cycle, with implementation details in Appendix E. 4 Experiments

## 34 PDF p. 5: 4.1 Evaluation settings (a8e84df2f04fbadd:p5:34:7fb5dbed640e)
4.1 Evaluation settings Benchmarks. We evaluate GateTree on three benchmarks spanning software engineering, expert-level reasoning, and dynamic agent interaction: SWE-bench Pro’s 731 public repository-level issue-resolution tasks (Deng et al., 2025),

## 35 PDF p. 6: 4.1 Evaluation settings (a8e84df2f04fbadd:p6:35:4088c1ba2ac9)
HLE’s 2,158 text-only questions evaluated without tools ( Phan et al. , 2025), and GAIA2’s 800 scenarios, with 160

## 36 PDF p. 6: 4.1 Evaluation settings (a8e84df2f04fbadd:p6:36:750076d37105)
scenarios each for ambiguity, adaptability, execution, search, and time ( Froger et al., 2026). Baselines. We compare five baselines. ReAct interleaves reasoning and action (Yao et al., 2023), OpenClaw (2026.8.1) provides a general-purpose agent framework ( OpenClaw contributors, 2026), and mini-SWE-agent v2 (2026.8.1) is a lightweight software-engineering scaffold ( Yang et al., 2024). DeLM and AgentFugue are the closest shared-context baselines. DeLM combines verified progress with task-queue coordination ( Mao & Mirhoseini , 2026). AgentFugue supports selective access to peer reasoning through a shared hub ( Hu et al., 2026), and we replace its original trained hub model with the evaluation backbone while retaining the remaining framework settings. Models and implementation. We use GLM-5.2 and DeepSeek-V4-Pro-0813 (DeepSeek), deployed on eight NVIDIA H20 GPUs. All frameworks use temperature 1.0, top-p 1.0, a 32K-token generation limit per call, a 400K-token context window, and maximum thinking effort. For the main comparison, we report means and standard deviations over three repeated evaluations, each with two submissions per task. Pass@2 measures success in at least one submission, and Avg. measures the mean success rate across the two submissions. Cost is mean inference cost per task, with token usage converted to USD using the fixed rates in Appendix E.5. Framework budgets. DeLM’s original SWE-bench Verified configuration allows up to 50 agent–environment steps

## 37 PDF p. 6: 4.1 Evaluation settings (a8e84df2f04fbadd:p6:37:dedc0a621c69)
and six internal attempts ( Mao & Mirhoseini , 2026). To accommodate the more demanding tasks in SWE-bench Pro, we increase these limits to 75 steps and eight internal attempts and apply the same limits across the compared frameworks. Each framework produces two submitted attempts per task. ReAct, OpenClaw, and mini-SWE-agent generate independent trajectories; DeLM runs two concurrent solvers, matching GateTree’s two execution branches. AgentFugue likewise produces two submissions, with internal peer teams that vary by benchmark. This setup aligns submission and execution budgets while preserving each framework’s coordination mechanism. We also analyze branch scalability and role complementarity in Appendix C, comparing GateTree with two, four, and eight parallel branches against one to eight independent attempts.

## 38 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:38:b8698b9fa86a)
4.2 Main results

## 39 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:39:ab84727a77f4)
Table 1: Performance and inference cost across three benchmarks and two backbone models. Results are reported

## 40 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:40:f168267cddb1)
as mean ± standard deviation over three repeated evaluations. Pass@2 and Avg. are percentages; Cost is the mean

## 41 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:41:9bcdded4b01a)
inference cost per task in USD. Overall reports equally weighted means across the benchmarks. Bold and underline indicate the best and second-best means, respectively. SWE-bench Pro HLE text-only GAIA2 Overall

## 42 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:42:83033e32458a)
Method P @2 Avg. Cost P @2 Avg. Cost P @2 Avg. Cost P @2 Avg. Cost

## 43 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:43:8efd4aa5f78a)
GLM-5.2

## 44 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:44:341af35c63f7)
ReAct 30.46±1.14 22.09±0.87 1.18±0.06 39.36±0.94 32.87±0.79 0.34±0.02 41.25±1.19 35.60±1.03 0.78±0.04 37.02 30.19 0.77

## 45 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:45:9ad8055078bf)
OpenClaw 31.87±1.23 27.93±1.02 1.76±0.09 43.57±1.03 36.74±0.86 0.47±0.03 43.83±1.26 39.69±1.09 0.83±0.05 39.76 34.79 1.02

## 46 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:46:5ea38955de6f)
mini-SWE-agent 57.73 ±0.96 50.50±0.91 2.37±0.13 — — — — — — — — —

## 47 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:47:17771475a596)
DeLM 53.67±1.16 49.86±1.04 1.81±0.08 49.63±1.08 44.72±0.93 0.35±0.02 51.67±1.32 40.96±1.14 0.81±0.04 51.66 45.18 0.99

## 48 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:48:072ed72d2825)
AgentFugue 50.75 ±1.30 45.62±1.10 1.07±0.05 51.48±0.97 44.61±0.89 0.71±0.04 55.79±1.16 45.71±1.02 0.79±0.04 52.67 45.31 0.86

## 49 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:49:bbf5cc45804a)
GateTree (ours) 59.19±0.93 50.21±0.94 1.19±0.05 57.09±0.83 44.20±0.87 0.38±0.02 57.13±0.98 44.00±1.06 0.73±0.03 57.80 46.14 0.77

## 50 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:50:4cfe9f89b3f4)
DeepSeek-V4-Pro-0813

## 51 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:51:9d4b86e26641)
ReAct 31.87±1.12 24.17±0.93 0.42±0.02 47.07±0.92 37.98±0.81 0.08±0.01 40.17±1.21 29.98±1.03 0.45±0.03 39.70 30.71 0.32

## 52 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:52:5b18cf67aac1)
OpenClaw 39.95±1.19 31.24±1.06 0.82±0.04 48.18±1.02 42.73±0.87 0.15±0.01 40.92±1.23 30.85±1.07 0.54±0.03 43.02 34.94 0.50

## 53 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:53:995018ac53be)
mini-SWE-agent 61.24±0.97 53.51±0.94 0.76±0.04 — — — — — — — — —

## 54 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:54:853bc24a827a)
DeLM 54.08±1.14 44.51±1.01 0.65±0.03 55.64±1.04 52.80±0.92 0.18±0.01 47.21±1.18 43.21±1.01 0.49±0.03 52.31 46.84 0.44

## 55 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:55:68b0deb943ad)
AgentFugue 54.40 ±1.23 43.91±1.07 0.48±0.03 56.53±0.99 52.91±0.86 0.12±0.01 43.17±1.28 40.75±1.09 0.39±0.02 51.37 45.86 0.33

## 56 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:56:7e5df16700bd)
GateTree (ours) 60.28±0.89 46.01±0.98 0.44±0.02 60.09±0.84 53.10±0.91 0.10±0.01 51.63±0.98 40.60±1.03 0.40±0.02 57.33 46.57 0.31

## 57 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:57:f7ceed045377)
Table 1 shows that GateTree combines broad task coverage with efficient inference across software engineering,

## 58 PDF p. 6: 4.2 Main results (a8e84df2f04fbadd:p6:58:850f73b173d6)
reasoning, and dynamic interaction. GateTree leads Overall Pass@2 under both backbones, with lower cost than the strongest Pass@2 baseline in each setting and an average reduction of 30.17%. It ranks first in Overall Avg.

## 59 PDF p. 7: 4.2 Main results (a8e84df2f04fbadd:p7:59:829073232f3d)
with GLM-5.2 and second with DeepSeek, reaching 46.14% and 46.57%, respectively. On SWE-bench Pro, GateTree

## 60 PDF p. 7: 4.2 Main results (a8e84df2f04fbadd:p7:60:c1a54f34f70d)
exceeds mini-SWE-agent by 1.46 Pass@2 points with GLM-5.2 at 49.79% lower cost. With DeepSeek, it achieves

## 61 PDF p. 7: 4.2 Main results (a8e84df2f04fbadd:p7:61:343b8e2bf3b4)
60.28% compared with mini-SWE-agent’s 61.24%, while reducing cost by 42.11%. Its shared coordination framework also supports tool-free reasoning and dynamic interaction, extending beyond the software-engineering evaluation of mini-SWE-agent. GateTree also exceeds both shared-context baselines, DeLM and AgentFugue, in Pass@2 and ranks second in Avg. under both backbones. These results show strong repair coverage at substantially lower inference cost than the leading software-engineering scaffold. The coverage gains are larger on text-only HLE, where GateTree improves over AgentFugue by 5.61 and 3.56 per- centage points while lowering cost. With DeepSeek, it also achieves the highest Avg. at 53.10%. GateAgent manages evolving derivations and critiques, allowing branches to revise their reasoning using applicable peer evidence. These gains demonstrate effective shared-context coordination in a tool-free setting, extending the framework beyond exe- cutable feedback. On GAIA2, GateTree leads Pass@2 under both backbones at lower cost than the strongest Pass@2 baseline, extending its coverage–cost advantage to dynamic interaction. The following ablations examine how con- text management and adaptive planning contribute to these gains, both individually and through their interaction.

## 62 PDF p. 7: 4.2 Main results (a8e84df2f04fbadd:p7:62:5146e41518e1)
On GAIA2–DeepSeek, GateTree has higher Pass@2 than DeLM (51.63% vs. 47.21%) but lower Avg. (40.60% vs. 43.21%),

## 63 PDF p. 7: 4.2 Main results (a8e84df2f04fbadd:p7:63:cee9c9c1fd37)
distinguishing broader coverage from average submission quality. The context study below further examines when selective delivery helps. 5 Analysis

## 64 PDF p. 7: 5.1 Component ablation (a8e84df2f04fbadd:p7:64:56f38a3e84f0)
5.1 Component ablation Full (GateT ree) Passive Shared Context No Shared Context Homogeneous-2 Static Planner Passive context + static planning 0 10 20 30 40 50 60 70 80Success rate (%) 55.17 43.50 41.00 46.83 38.33 35.33 44.50 38.67 34.83 38.58 32.33 30.50 0.00 0.10 0.20 0.30 0.40 0.50 Cost (USD) $0.40 $0.45 $0.43 $0.47 $0.27 $0.30 Pass@2 Avg. Mean cost

## 65 PDF p. 7: 5.1 Component ablation (a8e84df2f04fbadd:p7:65:c8644ac64d2f)
Figure 3: Component ablation. Bars show the three-run mean ± sample SD for Pass@2 and Avg.; the line shows

## 66 PDF p. 7: 5.1 Component ablation (a8e84df2f04fbadd:p7:66:b74f619bd371)
mean cost per task.

## 67 PDF p. 7: 5.1 Component ablation (a8e84df2f04fbadd:p7:67:8109832a2e95)
We repeat each component ablation three times on the same 200 SWE-bench Pro tasks with DeepSeek. Table4 reports

## 68 PDF p. 7: 5.1 Component ablation (a8e84df2f04fbadd:p7:68:829875106759)
mean and sample standard deviation. Full GateTree achieves 55.17 ± 2.57% Pass@2 and 44.50 ± 1.64% Avg. Passive

## 69 PDF p. 7: 5.1 Component ablation (a8e84df2f04fbadd:p7:69:5228b0f78191)
Shared Context replaces GateAgent with an append-only chronological board, jointly removing admission checks, recipient-specific routing, deduplication, and priority selection. No Shared Context disables cross-branch delivery; Homogeneous-2 gives both workers the same profile; and Static Planner executes the initial plans without replanning. Combining passive sharing with static planning completes a 2 × 2 comparison. Across the three runs, passive sharing improves over independent branches. Managed context adds another 11.67

## 70 PDF p. 7: 5.1 Component ablation (a8e84df2f04fbadd:p7:70:10bdba713e7a)
Pass@2 points. In Run 1 it also reduces mean cost from $0.45 to $0.40. The success gain reflects the combined

## 71 PDF p. 7: 5.1 Component ablation (a8e84df2f04fbadd:p7:71:946b15321ba6)
contribution of admission, selection, and delivery to reuse of shared progress. Differentiated branches outperform homogeneous workers by 8.33 points, supporting the combination of conservative and exploratory strategies. Remov- ing replanning causes the largest single-component decline. The factorial comparison shows that adaptive planning

## 72 PDF p. 8: 5.1 Component ablation (a8e84df2f04fbadd:p8:72:24b58547dc22)
improves mean Pass@2 by 16.83 points with GateAgent and 8.17 points with passive sharing. The resulting 8.67-point

## 73 PDF p. 8: 5.1 Component ablation (a8e84df2f04fbadd:p8:73:bbe13b163a87)
interaction supports complementarity between evidence management and replanning (Appendix B).

## 74 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:74:af05daa136c5)
5.2 Context management effectiveness Effective sharing requires selecting evidence that supports the recipient’s next decision. We examine this capabil- ity through two studies: a comparison of context-selection policies and a controlled analysis of source length and evidence density. Both follow the component ablation’s task subset, backbone, and evaluation settings. Dynamic context selection. We compare GateAgent with four alternatives. Recent selects the newest records; Priority ranks patch progress, failures, observations, and facts in a fixed order. Plan-aware retrieval uses Sentence- BERT embeddings and Milvus cosine search with the same adaptive Planner. These policies use a 2K-token delivery budget, excluding private context. All Context delivers all eligible records without this cap. Appendix B.3 details the retrieval baseline.

## 75 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:75:8bacd0cc9940)
Table 2: Context-policy comparison. Cost is mean total inference cost per task in USD.

## 76 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:76:5441bf544434)
Method Budget Pass@2 Attempts Steps Cost

## 77 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:77:81856ec3e00d)
Recent 2K 44.50% 6.32 52.32 0.48

## 78 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:78:684a061fa3d0)
Priority 2K 49.50% 6.11 51.66 0.45

## 79 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:79:d09d94face74)
Sentence-BERT retrieval 2K 51.50% 6.03 50.21 0.37

## 80 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:80:f9064311648a)
GateAgent 2K 54.50% 5.88 48.84 0.40

## 81 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:81:575c2676a7bc)
All Context Unlimited 49.00% 6.70 56.46 0.67

## 82 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:82:8e706e7043e0)
GateAgent achieves the highest Pass@2 (Table 2). It exceeds plan-aware retrieval by 3.00 points (109 vs. 103 solved

## 83 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:83:d3aa616f9b2c)
tasks) and 1.50 Avg. points (44.25% vs. 42.75%), at USD 0.03 additional cost per task. Retrieval recovers much of the

## 84 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:84:a879ede186d3)
gain over passive sharing; full governance adds a further benefit. GateAgent also exceeds Recent, Priority, and All Context by 10.00, 5.00, and 5.50 points, respectively, with fewer attempts and steps and lower cost than these three policies. Robustness to distracting context. We vary source length and evidence density to identify when selective delivery helps. Direct Read receives the full source each round; GateAgent selects a 2K–16K-token capsule. Relevant content comprises target-task repository observations before the first edit, including file reads, searches, and call-relationship outputs. Distractors contain the same observation types from other tasks, preferentially in the same repository, and can share symbols, structures, and terminology with the target. Relevance is defined by task provenance. Both

## 85 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:85:35a9116aa3cc)
methods receive identical sources across twelve conditions: source lengthsL ∈ {8K, 32K, 96K} and relevant-content

## 86 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:86:dadc8e2b80a1)
fractions D ∈ { 5%, 10%, 20%, 50%}, measured with the DeepSeek tokenizer. For example, the 32K, 20% source

## 87 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:87:6feee1db87ea)
contains 32,768 tokens: 6,554 target-task tokens and 26,214 distractor tokens. Post-edit repair results are excluded.

## 88 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:88:45bd319d46d8)
Appendix A details construction.

## 89 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:89:358f735adc90)
GateAgent’s advantage grows as the source context becomes longer and relevant evidence more dispersed (Figure 4).

## 90 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:90:6b43a67c8575)
At 32K, it improves macro-average Pass@2 by 4.63 points while reducing cost by 11.07%; at 96K, these gains reach 6.13

## 91 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:91:d8f082297fea)
points and 43.22%, respectively. The largest accuracy improvement occurs at 96K and 5% density, where GateAgent

## 92 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:92:baf2f35206f8)
achieves 55.50% Pass@2 compared with 43.50% for Direct Read. Across densities of 5%–20%, selective delivery be-

## 93 PDF p. 8: 5.2 Context management effectiveness (a8e84df2f04fbadd:p8:93:d6fe4e177486)
comes increasingly effective as shared history grows, concentrating worker context on evidence from the target task. Source density determines the trade-off between selective and full-context delivery. GateAgent provides its strongest success–cost gains for long, sparse histories. Direct Read is more accurate at 50% density across all lengths, while GateAgent remains cheaper at 32K and 96K; at 8K, selection adds cost without an aggregate accuracy gain. These results identify when selection is most useful and when preserving more of the available evidence improves accuracy.

## 94 PDF p. 8: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p8:94:da43e898f0a0)
5.3 Branch scalability and role complementarity We examine whether shared collaboration improves on independent attempts and how its benefits scale with branch count. The experiment uses the same 200 SWE-bench Pro tasks and DeepSeek backbone as the component study.

## 95 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:95:14445ca6439b)
5% 10% 20% 50%

## 96 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:96:f1720e954321)
8K 32K 96K Context length

## 97 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:97:3b601110439c)
47.0% 48.5% 50.5% 57.0%

## 98 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:98:f935578b562d)
43.0% 47.0% 54.0% 60.5%

## 99 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:99:3c3a4b24f79d)
43.5% 46.0% 49.5% 58.0%

## 100 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:100:14445ca6439b)
5% 10% 20% 50%

## 101 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:101:7853456103aa)
8K 32K 96K

## 102 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:102:cfc67e26f859)
45.5% 48.5% 53.0% 54.5%

## 103 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:103:a147614a763d)
52.0% 54.5% 57.5% 59.0%

## 104 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:104:c55db5d4c905)
55.5% 56.0% 56.5% 53.5%

## 105 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:105:b6683e5a01ce)
40% 45% 50% 55% 60% 65%

## 106 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:106:14445ca6439b)
5% 10% 20% 50%

## 107 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:107:7853456103aa)
8K 32K 96K

## 108 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:108:b308eb5c7475)
-1.50 0.00 +2.50 -2.50

## 109 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:109:058ae5334438)
+9.00 +7.50 +3.50 -1.50

## 110 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:110:fce1c2301222)
+12.00 +10.00 +7.00 -4.50

## 111 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:111:4bf22cf03540)
-12.00 0.00 +12.00

## 112 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:112:14445ca6439b)
5% 10% 20% 50%

## 113 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:113:f1720e954321)
8K 32K 96K Context length

## 114 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:114:aa549becae1a)
$0.25 $0.25 $0.24 $0.25

## 115 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:115:fe366564ed52)
$0.35 $0.35 $0.36 $0.34

## 116 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:116:d743d96c080f)
$0.68 $0.67 $0.66 $0.68

## 117 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:117:14445ca6439b)
5% 10% 20% 50%

## 118 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:118:7853456103aa)
8K 32K 96K

## 119 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:119:86cea4aea099)
$0.27 $0.27 $0.27 $0.28

## 120 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:120:02747653479b)
$0.31 $0.31 $0.30 $0.32

## 121 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:121:ec9ee9c3d370)
$0.36 $0.37 $0.38 $0.41

## 122 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:122:18708eeb9e24)
$0.20 $0.30 $0.40 $0.50 $0.60 $0.70

## 123 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:123:14445ca6439b)
5% 10% 20% 50%

## 124 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:124:7853456103aa)
8K 32K 96K

## 125 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:125:6c6aa09806cd)
-7.14 -8.38 -8.52 -12.78

## 126 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:126:39bd3d8320ef)
+10.36 +12.55 +15.83 +5.26

## 127 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:127:a93e128eab98)
+46.64 +44.83 +42.44 +38.93

## 128 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:128:68e499831dc5)
-50.00% 0.00% +50.00% (a) Direct Read (b) GateAgent (c) Gain Pass@2 ↑ Pass@2 gain (pp) ↑ Cost per run ↓ Cost reduction ↑

## 129 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:129:e403ee2506f2)
Figure 4: Selective delivery improves the success–cost trade-off most in long contexts with sparse relevant evidence.

## 130 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:130:621e2c7fcd2c)
Gain reports the Pass@2 difference in percentage points and relative cost reduction against Direct Read; positive values favor GateAgent. GateTree maintains equal numbers of conservative (C) and exploratory (E) branches. Independent baselines repeat each role without sharing information. Comparisons match branch or attempt counts and per-branch budgets; total

## 131 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:131:bd86e84a138a)
available budget scales with count, and actual token use is reported separately. Figure 5 summarizes the results, with

## 132 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:132:271ef26615ba)
complete per-attempt statistics in Appendix C.

## 133 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:133:9c68572e87e2)
Table 3: Matched-count comparison on 200 SWE-bench Pro tasks. Coverage is in percent; tokens are mean totals per

## 134 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:134:b6e92ffed3b4)
task in millions. C and E denote independent conservative and exploratory attempts. N Coverage (%) ↑ Tokens (M) ↓ Independent C Independent E GateTree Independent E GateTree

## 135 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:135:9a2afe96fa3c)
2 45.50 50.50 54.50 1.134 0.828

## 136 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:136:4c14783899bb)
4 51.50 55.50 59.00 2.199 1.658

## 137 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:137:981a271d8060)
8 59.50 61.00 62.50 4.368 3.309

## 138 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:138:63d9219a6006)
1 2 3 4 5 6 7 8

## 139 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:139:68843b874eaa)
Branches / independent attempts 35 40 45 50 55 60 65Success rate (%) 54.5% 59.0% 62.5% (a) Success versus scale

## 140 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:140:e1c6f278f4f3)
1 2 3 4

## 141 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:141:ce66150d770a)
Mean tokens per task (millions) 35 40 45 50 55 60 65Success rate (%)

## 142 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:142:53432140975c)
N=2

## 143 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:143:30b42daacadc)
N=4

## 144 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:144:020c760449b3)
N=8

## 145 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:145:bf6c562596cd)
(b) Success versus token use

## 146 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:146:63d9219a6006)
1 2 3 4 5 6 7 8

## 147 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:147:ad25dc8efa1f)
Independent attempts per role 0 40 80 120T asks solved 65 12 14 91 84 7 17 108 89 7 17 113 95 8 16 119 103 7 11 121 107 6 10 123 110 5 11 126 111 8 11 130 (c) Complementary role coverage Independent C Independent E GateTree Both roles C only E only

## 148 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:148:9e625ce8705f)
Figure 5: Scaling shared branches and independent attempts on 200 SWE-bench Pro tasks with DeepSeek. (a) Success

## 149 PDF p. 9: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p9:149:57090ff145f7)
at matched branch or attempt counts. (b) Success versus mean token use per task. (c) Overlap between tasks solved by the first k conservative attempts and the first k exploratory attempts; bar totals are their union and therefore involve 2k independent attempts. Coverage and token efficiency. GateTree solves 109, 118, and 125 tasks with two, four, and eight branches, respec- tively. It exceeds the stronger independent exploratory baseline by 4.00, 3.50, and 1.50 percentage points, while using

## 150 PDF p. 10: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p10:150:0fa817878710)
26.98%, 24.60%, and 24.24% fewer tokens (Table 3). Thus, shared execution improves the coverage–token trade-off at

## 151 PDF p. 10: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p10:151:5ec3f7315374)
all three matched scales. Coverage increases from 54.50% to 59.00% and 62.50%, with progressively smaller gains as branches are added. Complementary roles. Independent exploratory attempts solve more tasks overall, but conservative attempts con- tribute exclusive successes at every scale. A single C attempt solves 77 tasks and a single E attempt solves 79; they

## 152 PDF p. 10: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p10:152:0fe40efd2ec1)
share 65 successes, with 12 C-only and 14 E-only successes. Together, these two independent attempts cover 91 tasks

## 153 PDF p. 10: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p10:153:dd37e7e9fc08)
(45.50%) using 1.191 million tokens, compared with 109 tasks (54.50%) and 0.828 million tokens for two-branch Gate-

## 154 PDF p. 10: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p10:154:83e5c5046ea5)
Tree. With eight attempts per role, the union reaches 130 tasks, including eight C-only and eleven E-only successes,

## 155 PDF p. 10: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p10:155:5676a5b48ce5)
across sixteen total attempts. The overlap in Figure 5(c) therefore measures complementarity across 2k attempts,

## 156 PDF p. 10: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p10:156:a3e3ba74ab3d)
separately from the matched-count comparisons in panels (a) and (b). A separate sharing-toggle experiment holds the total token-budget settings fixed and measures each branch’s success and exclusive coverage. Sharing increases conservative success from 30.00% to 39.00% and exploratory success from

## 157 PDF p. 10: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p10:157:78ce1cd2e32b)
39.00% to 49.50%; Avg. rises by 9.75 points and Pass@2 by 14.00 points. Appendix C reports these results separately

## 158 PDF p. 10: 5.3 Branch scalability and role complementarity (a8e84df2f04fbadd:p10:158:5c0107d23f7d)
from the independent-attempt series. Together, the analyses show gains in individual quality alongside broader collaborative coverage.

## 159 PDF p. 10: 5.4 Failure modes and trajectory analysis (a8e84df2f04fbadd:p10:159:a745f5bf7fc4)
5.4 Failure modes and trajectory analysis

## 160 PDF p. 10: 5.4 Failure modes and trajectory analysis (a8e84df2f04fbadd:p10:160:c772907733d8)
Figure 1 summarizes four non-exclusive problem categories across 1,200 two-branch runs on 200 SWE-bench Pro

## 161 PDF p. 10: 5.4 Failure modes and trajectory analysis (a8e84df2f04fbadd:p10:161:9b4c02584fe2)
tasks, two models, and three frameworks. Appendix D provides definitions, independent reannotation, and a critical- evidence omission audit. GateTree has the lowest incidence in all three coordination categories across both models and outcome groups. Among failed DeepSeek runs, information-governance incidence is 18.2%, versus 43.8% for

## 162 PDF p. 10: 5.4 Failure modes and trajectory analysis (a8e84df2f04fbadd:p10:162:4aa23d1c80af)
DeLM and 61.0% for AgentFugue; validation or termination rates are 26.1%, 48.2%, and 69.5%, respectively. GLM

## 163 PDF p. 10: 5.4 Failure modes and trajectory analysis (a8e84df2f04fbadd:p10:163:99b2423cc61c)
shows the same pattern, and failed runs exhibit more problems in every category. OpenLibrary · List model consolidation Remove ListMixin, unify registration and preserve owner-name parsing. DeLM Two homogeneous branches with shared progress and replanning Same worker profile Branches A / B Shared progress and follow-up Further execution Final evaluation Planner to A / B Consolidate ListMixin into List. Remove legacy references and duplicate registration. Verify the required list behavior. Workers A / B Located the relevant classes and registrations. No edits or tests in the first worker rounds. A: 74 stepsA / B: same worker profile B: 74 steps Known locations + peer failure ListMixin core / lists List core / models ListChangeset upstream / models Planner to both workers Use mapped locations. Edit early, then verify. Avoid repeated full-file reads. Follow-up attempts Work continues for 38 / 74 steps. One branch again reaches the limit with a handoff-format error. Forced evaluation follows without a submit action. NOTE section missing 0 / 2 branches pass 2,956,163 model-input tokens GateTree Managed evidence informs the next plan and further worker execution Initial branch plans Branch reports GateAgent: extract and distribute Replan and execute Final evaluation Conservative A Preserve supported changes. Remove old references and verify the consolidated model. Exploratory B Inspect the alternative implementation path. Resolve registration and behavioral regressions

## 164 PDF p. 10: 5.4 Failure modes and trajectory analysis (a8e84df2f04fbadd:p10:164:095f214cb2da)
without changing tests. A: supported progress ListMixin removed One lists registration Focused checks pass Clean diff B: unresolved evidence The current implementation still has a targeted regression. pytest: failed Completion criteria remain unmet Shared context Extract eligible evidence Branch A Branch B Active Disputed Superseded Scoped shared records Scope Revision Recipient Filter before delivery Capsule for exploratory Planner A Supported consolidation; checks pass B Targeted regression still unresolved Excluded from this delivery 6 Stale revision 2 Superseded 8 Role / phase Planner to exploratory worker 1 Keep the current patch 2 Fix the targeted regression 3 Verify without changing tests New worker execution Repair preserved code and rerun checks. Targeted tests Fresh evidence to Planner Targeted tests pass; current diff clean. A B 2 / 2 branches pass 618,920 model-input tokens 79.06% fewer input tokens

## 165 PDF p. 10: 5.4 Failure modes and trajectory analysis (a8e84df2f04fbadd:p10:165:8df10463094d)
Figure 6: Managed evidence guides targeted replanning in a SWE-bench Pro case with DeepSeek. DeLM fails in both

## 166 PDF p. 10: 5.4 Failure modes and trajectory analysis (a8e84df2f04fbadd:p10:166:306e9254fd56)
branches, whereas GateTree passes in both with fewer input tokens. Dialogue paraphrases selected events; token counts cover cumulative model inputs over each full run.

## 167 PDF p. 10: 5.4 Failure modes and trajectory analysis (a8e84df2f04fbadd:p10:167:e6dcb9b15809)
Figure 6 illustrates coordination on an OpenLibrary list-model consolidation task. DeLM’s workers locate relevant

## 168 PDF p. 11: 5.4 Failure modes and trajectory analysis (a8e84df2f04fbadd:p11:168:961e1956b8bf)
code but complete neither edits nor tests. Despite instructions to edit early, one branch reaches the step limit with a format error. Forced evaluation proceeds without an explicit submission; neither candidate passes. GateTree combines the conservative branch’s supported progress with the exploratory branch’s unresolved regres- sion. GateAgent excludes stale and inapplicable records, and the revised plan preserves the candidate while targeting the regression and its verification. Both branches pass final evaluation with 79.06% fewer input tokens than DeLM, illustrating how scoped evidence guides subsequent execution. The next execution follows a concrete plan grounded in the two branches’ current evidence. 6 Conclusion GateTree couples shared-context management with adaptive planning across complementary branches. GateAgent selects applicable evidence to inform plan revision, and updated plans guide subsequent delivery. Across three bench- marks, GateTree achieves the highest benchmark-averaged Pass@2 under both backbones, with 30.17% lower cost on average than each setting’s strongest Pass@2 baseline. Ablations support the contributions of evidence governance and plan-conditioned selection beyond lightweight retrieval; controlled studies show when selective delivery is most useful. This feedback loop ties evidence validity and selection to the recipient’s changing plan, enabling concurrent agents to reuse progress while adapting and verifying their own solution paths.
