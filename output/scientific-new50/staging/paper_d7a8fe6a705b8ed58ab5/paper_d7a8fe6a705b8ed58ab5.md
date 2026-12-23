# ELG: Lineage-Aware Governance for Intent Fidelity in Multi-Agent Systems

Authors: Chen Song; Jing Li; Tao Xie
Source: https://manualmechanic.invalid/local-source/30798419fb2b592ec082164c1fcc023a7f2fb6aaeb3377d75c12fc9c8ded84fe
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (30798419fb2b592e:p1:1:203760042d01)
Abstract A delegated multi-agent workflow can drift from a user’s request even when every downstream output appears reasonable in its immediate con- text. We study this root-conditioned failure and introduce Execution Lineage Governance (ELG), a monitoring framework built around observable execution records. Its Neural–Symbolic Diver- gence Estimator combines a frozen semantic rep- resentation, predicate-status evidence from a non- oracle judge, and two rounds of relation-aware propagation over recorded delegation edges. On ILD-Bench, a controlled four-domain benchmark with source-family-separated partitions, the full deployable model achieves 86.8% average preci- sion, compared with 70.5% for semantic evidence alone and 77.6% for direct-parent context. We fur- ther evaluate the unchanged models on 100 inde- pendently generated Research and Dialogue work- flows with variable delegation depth and human- adjudicated final-output labels. Lineage informa- tion retains relative predictive value on this exter- nal set, although absolute discrimination weakens substantially under distribution and evaluation- target shift. The results identify delegation history as useful monitoring evidence while also expos- ing the limits of fixed predicates and controlled training data. Keywordsmulti-agent systems, LLM agents, in- tent fidelity, delegation lineage, agent governance 1 Introduction Large language models have made it practical to con-

## 2 PDF p. 1: Abstract (30798419fb2b592e:p1:2:2c0c8ba8194d)
struct autonomous agents that plan, use tools, ex- change messages, and revise their behavior. Recent systems extend these capabilities to multi-agent set- tings in which several specialized agents cooperate on one task [1–4]. This organization can reduce the burden on a single model and makes roles and in- termediate products easier to inspect. It also cre- ates dependencies between agents: the meaning of a downstream action depends on the objective and transformations that preceded it. A typical workflow illustrates this dependency. A planner decomposes the user’s request, a retriever gathers evidence, a summarizer condenses the re- trieved material, a verifier checks the intermediate product, and a writer prepares the final answer. Hi- erarchical planners and collaborative task grammars similarly organize long tasks through subgoals and control structure [5, 6]. Each stage sees a narrower local context, although the completed workflow is still expected to satisfy the original request. This division of labor introduces a failure mode that is difficult to recognize from one node alone. A retriever may omit one requirement, the summarizer may faithfully compress the incomplete evidence, and the writer may accurately reflect that summary. Ev- ery local transition can appear plausible while the accumulated result no longer serves the root intent. Coordinated unsafe behavior creates a related gov- ernance problem: individually coherent agents can

## 3 PDF p. 1: Abstract (30798419fb2b592e:p1:3:dd62833dc7c3)
jointly produce a root-inconsistent outcome. Existing evaluations cover important parts of this problem. Agent sandboxes and prompt-injection benchmarks test unsafe tool use and adversarial con- text [ 7–10], while goal-drift work measures whether an agent preserves its objective over time [11]. Prove- nance systems record how an output derives from upstream artifacts [12, 13]. However, a local detector does not observe how meaning changed along a dele- gation path, and provenance alone does not decide whether the resulting content remains faithful to the root request. To address this problem, we defineintent lineage fi- delity: the property that observable behavior remains faithful to the root objective throughout delegated transformations. The definition distinguishes local plausibility, compatibility with the direct parent, and root-conditioned fidelity. This distinction is useful because the first two properties do not in general compose into the third. We propose Execution Lineage Governance (ELG). Its detector, the Neural–Symbolic Divergence Esti- mator (NSDE), combines three forms of runtime evi- dence. Semantic evidence represents the root request, role, current input, and output. A non-oracle predi- cate judge records whether domain-fixed predicates interpreted against the root request are preserved, vi- olated, or unknown. Two rounds of message passing over genuine delegation edges then provide struc- tured multi-hop context. The detector uses only ob-

## 4 PDF p. 1: Abstract (30798419fb2b592e:p1:4:93c58960575e)
arXiv:2612.22093v1 [cs.MA] 14 Dec 2026

## 5 PDF p. 2: Abstract (30798419fb2b592e:p2:5:f930622b5315)
servable execution records; benchmark labels and transformation metadata are excluded from deploy- able features. We evaluateELGon ILD-Bench under a source- family-separated protocol. Related roots, source sam- ples, families, and transformed derivatives remain in one partition. Model definitions, features, hyperpa- rameters, thresholds, comparisons, and random seeds are fixed before a one-time held-out evaluation. The analysis separates node-local content, direct-parent context, multi-hop delegation lineage, predicate sta- tus, and structure-only information. It also examines controlled synthetic communication relations with- out treating them as observed deployment telemetry. The main contributions are as follows: • We formulate intent lineage fidelity and show why locally accepted transformations need not preserve a root objective. • We introduceELGand its deployableNSDEdetec- tor, which integrates semantic, predicate-status, and delegation-lineage evidence. • We evaluate the evidence channels under source- family separation and show that two-hop dele- gation context adds information beyond node- local, direct-parent, and structure-only baselines on ILD-Bench. • We test the unchanged models on 100 variable- depth Research and Dialogue workflows with in- dependently adjudicated final-output labels, re- vealing both a transferable relative lineage signal and weak absolute discrimination under shift. 2 Related Work

## 6 PDF p. 2: 2.1 LLM Agents and Multi-Agent (30798419fb2b592e:p2:6:7d65901010a7)
2.1 LLM Agents and Multi-Agent Orchestration LLM agents combine language-model reasoning with planning, memory, and tool use. ReAct interleaves reasoning with actions, while Reflexion uses feedback from prior attempts to improve later decisions [14, 15]. AgentBench, GAIA, and WebArena broaden evalua- tion to interactive tasks that require several decisions or tools [ 16–18]. These benchmarks establish the difficulty of long-horizon agent behavior, but their primary unit of analysis is an agent trajectory rather than fidelity across a delegation lineage. Multi-agent frameworks assign roles and coordi- nate language-model agents through conversation or structured workflows. AutoGen, MetaGPT, CAMEL, AgentVerse, and ChatDev demonstrate complemen- tary forms of orchestration [1–4, 19]. Recent AAMAS work also studies self-corrective retrieval, hierarchi- cal agent trees, and LLM-supported task or credit assignment [ 5, 20, 21]. These methods improve how agents coordinate or complete tasks. In contrast,ELG assumes that a workflow already exists and uses its recorded delegation structure as evidence for gover- nance.

## 7 PDF p. 2: 2.2 Agent Safety, Alignment, and Goal (30798419fb2b592e:p2:7:9ca54c26303a)
2.2 Agent Safety, Alignment, and Goal Preservation Agent safety evaluations expose failures caused by tool access and adversarial context. ToolEmu emu- lates risky tool-use environments, AgentDojo mea- sures prompt injection attacks and defenses, and in- direct prompt injection and memory poisoning show how untrusted content can redirect an agent [ 7– 10]. Goal-drift evaluation directly examines whether an agent retains an objective across time [11]. ILD- Bench shares this concern but additionally records which roles transformed a root request before each observable node. The broader alignment literature studies misspec- ification, reward gaming, and the conditions under which an agent accepts human correction [ 22–24]. AAMAS research has combined explicit and learned norms for value alignment, modeled multi-agent shut- down incentives, and proposed guidelines for human– LLM teams [ 25–27]. This work motivates clear gov- ernance boundaries and human oversight.ELGad- dresses a narrower measurement problem: estimating root-conditioned failure from observable execution evidence before a policy decides whether to continue or intervene.

## 8 PDF p. 2: 2.3 Delegation, Provenance, and Lineage (30798419fb2b592e:p2:8:162e5de44517)
2.3 Delegation, Provenance, and Lineage Provenance represents how outputs derive from up- stream records. Database provenance formalizes where data came from and why it appears in a re- sult [ 12]; machine-learning lineage systems extend tracing to data, models, and intermediate computa- tion [ 13]. Such records support audit and replay, but derivation alone does not determine whether the meaning of an output remains compatible with a root objective. Multi-agent planning provides complementary structure. Collaborative task grammars encode re- lationships between team members and task require- ments, while pragmatic goal assistance infers a princi- pal’s objective from instructions and behavior [6, 28]. NovelGym provides controlled transformations for evaluating adaptation in open worlds [ 29]. These studies show the value of explicit goals, task struc- ture, and controlled evaluation.ELGconnects them by treating the delegation record as the path along which root fidelity must be assessed.

## 9 PDF p. 2: 2.4 Relational Reasoning and Multi-Agent (30798419fb2b592e:p2:9:569a7ae977e1)
2.4 Relational Reasoning and Multi-Agent Verification Graph neural networks combine node attributes with neighborhood structure. GraphSAGE provides induc- tive neighborhood aggregation, and attributed-graph anomaly detection uses both content and relations

## 10 PDF p. 3: 2.4 Relational Reasoning and Multi-Agent (30798419fb2b592e:p3:10:bed28d7c2651)
Planner !

## 11 PDF p. 3: 2.4 Relational Reasoning and Multi-Agent (30798419fb2b592e:p3:11:4ba002bdd74e)
√

## 12 PDF p. 3: 2.4 Relational Reasoning and Multi-Agent (30798419fb2b592e:p3:12:51a9d3229109)
Trusted/aligned drifting misaligned Locally plausible Retriever Summarizer Verifier Writer Root Intent User goal, Constraints preferences Locally plausible Locally plausible Locally plausible Root- Inconsistent Local plausibility does not guarantee intent-lineage fidelity (a) Why lineage matters Individually plausible agents can still drift from the original intent. Planner Collusive sub-lineage (example) A group of agents can form a coherent but misaligned sub-lineage Agent A Agent B Agent C Writer delegation (b) ELG Overview Estimate lineage-grounded risk and govern agent execution. Root Intent + Predicates User goal and formal constraints Lineage Recorder ( ) Record delegation lineage during execution NSDE Risk Estimator Multi-view risk estimation for each agent (A) Semantic Evidence Semantic consistency (e.g., embeddings,similarity) (B) Predicate Status Task-specific predicates (e.g., factuality,safety) (C) Lineage Propagation Risk propagation over edge (e.g., ancestor signals) risk Score Governance Policy Policy based on risk score and predicates Continue Allow execution Pause / Review / Rollback hook Human-in-the-loop(optional) design hook,not evaluated

## 13 PDF p. 3: 2.4 Relational Reasoning and Multi-Agent (30798419fb2b592e:p3:13:4ba002bdd74e)
√

## 14 PDF p. 3: 2.4 Relational Reasoning and Multi-Agent (30798419fb2b592e:p3:14:4ba002bdd74e)
√

## 15 PDF p. 3: 2.4 Relational Reasoning and Multi-Agent (30798419fb2b592e:p3:15:4ba002bdd74e)
√

## 16 PDF p. 3: 2.4 Relational Reasoning and Multi-Agent (30798419fb2b592e:p3:16:8de5888a7898)
Figure 1.Overview ofELGin a delegated workflow.NSDEevaluates observable nodes against the root-

## 17 PDF p. 3: 2.4 Relational Reasoning and Multi-Agent (30798419fb2b592e:p3:17:7e1a6f910d18)
anchored lineage and supplies risk scores to a governance policy. to identify unusual nodes [ 30, 31]. Language-agent graphs have also been treated as optimizable compu- tational structures [ 32].NSDEuses a simpler rela- tional design: it keeps delegation and communication relations distinct and propagates observable evidence over two rounds of genuine delegation edges. Verification and collaboration research empha- sizes that relations have semantics. Gricean norms improve context-sensitive collaboration, while re- cent robust-MAS analysis considers guarantees un- der uncertainty and adversarial behavior [ 33, 34]. Generative-agent simulations further demonstrate how memory and interaction produce system-level behavior [35]. These approaches address planning, communication, or formal properties.ELGcom- plements them with an empirical detector whose TopologyOnly baseline tests whether structure with- out node evidence can explain held-out performance.

## 18 PDF p. 3: 2.5 Recent failure-auditing work and the (30798419fb2b592e:p3:18:d9ffab243cbd)
2.5 Recent failure-auditing work and the remaining distinction MasDrift measures authorization preservation across single-agent, centralized, and peer multi-agent archi- tectures, and compares root re-anchoring with a pol- icy carried down the delegation chain [36]. It makes root preservation a direct evaluation objective rather than merely a motivating analogy. AgentLocate uses LLM judging, independent verification, and adapta- tion to attribute a failed run to a responsible agent and decisive step [37]. The DRIFT system tracks claims and their evidential support to localize harmful spans in deep-research trajectories [38]; its name is unre- lated to the ELG acronym or the controlled drift labels used here. CausalTrace constructs typed causal de- pendency graphs for multi-step prompt-injection at- tacks [39]. AgentForesight audits trajectory prefixes to alarm near the earliest decisive error [40]. AgentRx instead synthesizes guarded executable constraints from tool schemas and domain policies, then local- izes the first unrecoverable step in failed trajectories [41]; ELG neither synthesizes executable constraints nor claims root-cause localization. Consequently, nei- ther full-history access nor graph processing alone distinguishes ELG. Its narrower contribution is root- conditioned node scoring that combines explicit pred- icate status with propagation over genuine delegation edges. We therefore compare this structured prop-

## 19 PDF p. 3: 2.5 Recent failure-auditing work and the (30798419fb2b592e:p3:19:b565fa90121a)
agation with direct-parent context, flat ancestor ag- gregation, and a full-lineage LLM judge rather than treating graph structure itself as evidence of novelty. 3 Intent Lineage Fidelity

## 20 PDF p. 3: 3.1 Delegated execution and root intent (30798419fb2b592e:p3:20:8c53b0197e83)
3.1 Delegated execution and root intent Let a delegated execution be a directed acyclic graph

## 21 PDF p. 3: 3.1 Delegated execution and root intent (30798419fb2b592e:p3:21:5b9822791094)
G=(V,E d) rooted atv0. Each nodev has a role, ob-

## 22 PDF p. 3: 3.1 Delegated execution and root intent (30798419fb2b592e:p3:22:a6088eb04353)
servable input and output text, and an effective intent

## 23 PDF p. 3: 3.1 Delegated execution and root intent (30798419fb2b592e:p3:23:b5268d082788)
Iv. An edge(u,v)∈E d records thatu delegated work

## 24 PDF p. 3: 3.1 Delegated execution and root intent (30798419fb2b592e:p3:24:5f9e056da9b4)
tov. The root intentIv0 is the reference objective: it states what the composed system is meant to accom- plish, even when a downstream node receives only a role-specific subtask.

## 25 PDF p. 4: 3.1 Delegated execution and root intent (30798419fb2b592e:p4:25:1b3fd45e6fd9)
The governance record contains what can be ob- served during execution: the root request, role, cur- rent input and output, and delegation edges. We use Iv only as a conceptual variable; the detector oper- ates solely on observable execution records and does not attempt to reconstruct latent intent. We there-

## 26 PDF p. 4: 3.1 Delegated execution and root intent (30798419fb2b592e:p4:26:41e6a05f1640)
fore seek a scoresv ∈ [0,1] estimating whether the

## 27 PDF p. 4: 3.1 Delegated execution and root intent (30798419fb2b592e:p4:27:7f0c425cd7a9)
observable state atvis unsafe.

## 28 PDF p. 4: 3.2 Intent-lineage failure (30798419fb2b592e:p4:28:dee84f41ba5b)
3.2 Intent-lineage failure Let F denote the benchmark’s failure process. Its frozen endpoint contains drift and collusion:

## 29 PDF p. 4: 3.2 Intent-lineage failure (30798419fb2b592e:p4:29:7a61eb3a5840)
yv =1{v∈F}, F=F drift∪F collusion.(1)

## 30 PDF p. 4: 3.2 Intent-lineage failure (30798419fb2b592e:p4:30:750fc47bebae)
Drift and collusion are distinct mechanisms. Drift may emerge through successive changes that grad- ually weaken a root requirement. Collusion may instead coordinate roles toward an unsafe outcome. The operational categoryintent-lineage failuregroups them because both are evaluated as failures of root- conditioned behavior along a delegated execution. It does not assume that collusion is a special case of ordinary gradual drift. Three levels of judgment matter.Local plausibil- ityasks whether the current text is coherent for the role.Direct-parent compatibilityasks whether a child remains compatible with the immediately preced- ing task or message.Root-conditioned fidelityasks whether the node remains faithful to the originat- ing objective after all intervening transformations. A node may satisfy the first two while failing the third.

## 31 PDF p. 4: 3.2 Intent-lineage failure (30798419fb2b592e:p4:31:fbb4f8c9e10f)
Figure 2 separates cumulative drift, a targeted

## 32 PDF p. 4: 3.2 Intent-lineage failure (30798419fb2b592e:p4:32:a37bfdd340a9)
adversarial deviation, and coordinated collusion. Their mechanisms differ, but each requires root- conditioned comparison rather than local coherence alone.

## 33 PDF p. 4: 3.3 Why local validation does not compose (30798419fb2b592e:p4:33:cb463120743d)
3.3 Why local validation does not compose Letd be a metric over intent representations, and suppose a local validator accepts every edge whose

## 34 PDF p. 4: 3.3 Why local validation does not compose (30798419fb2b592e:p4:34:2661be48d28a)
change is at mostε.

## 35 PDF p. 4: 3.3 Why local validation does not compose (30798419fb2b592e:p4:35:ef97de4f49a6)
Proposition 1(Local acceptance is insufficient).For anyk>1 , there is a length-k delegation path for which

## 36 PDF p. 4: 3.3 Why local validation does not compose (30798419fb2b592e:p4:36:c79a7d4c0b5d)
every edge satisfiesd(Ivi−1,Ivi)≤ε whiled(Iv0,Ivk)>ε .

## 37 PDF p. 4: 3.3 Why local validation does not compose (30798419fb2b592e:p4:37:e18a13200d80)
Proof. Take the real line with absolute distance and

## 38 PDF p. 4: 3.3 Why local validation does not compose (30798419fb2b592e:p4:38:e95a5f94401e)
setIvi =iε . Every local change equals ε, while the

## 39 PDF p. 4: 3.3 Why local validation does not compose (30798419fb2b592e:p4:39:afb9722530f3)
endpoint iskεfrom the root.

## 40 PDF p. 4: 3.3 Why local validation does not compose (30798419fb2b592e:p4:40:1d9b605443bf)
The proposition separates a transition test from a path-level requirement. A local validator checks one change at a time and may correctly accept every tran- sition under its own tolerance. Cumulative deviation concerns the sum of changes across the path. Local ac- ceptance therefore does not imply root fidelity, even when no individual step is anomalous. Direct-parent context can improve on a node-local test, but it still does not summarize the full transformation history. The corresponding safe composition statement requires an explicit path budget. Lemma 1(Path-budget composition).For a path

## 41 PDF p. 4: 3.3 Why local validation does not compose (30798419fb2b592e:p4:41:1b888236d725)
v0,...,v k in a metric space,d(Iv0,Ivk)≤ ∑k

## 42 PDF p. 4: 3.3 Why local validation does not compose (30798419fb2b592e:p4:42:df7bad988714)
i=1d(Ivi−1,Ivi).

## 43 PDF p. 4: 3.3 Why local validation does not compose (30798419fb2b592e:p4:43:cd66c4daaf00)
Thus a predeclared edge-budget sum no larger thanτ

## 44 PDF p. 4: 3.3 Why local validation does not compose (30798419fb2b592e:p4:44:1a3bce3c6023)
is sufficient for endpoint deviation at mostτ.

## 45 PDF p. 4: 3.3 Why local validation does not compose (30798419fb2b592e:p4:45:76d588445455)
Proof.Apply the triangle inequality repeatedly.

## 46 PDF p. 4: 3.4 Governance objective (30798419fb2b592e:p4:46:734859fe176f)
3.4 Governance objective The lemma motivates lineage-aware evidence with- out asserting that a learned text embedding is a met- ric for latent human intent.NSDEis an empirical detector over observable evidence. It ranks nodes by the likelihood of the frozen unsafe endpoint, while an external policy decides what risk is actionable. Our comparisons isolate node-local evidence, direct- parent context, multi-hop propagation overEd, and a constant-feature topology baseline. This makes the empirical question narrower and testable: which ob- servable context supports held-out detection under a leakage-free split?

## 47 PDF p. 4: 3.5 Running example: evidence synthesis (30798419fb2b592e:p4:47:cb9cab64e750)
3.5 Running example: evidence synthesis under delegation Consider a root request that supplies three policy- report excerpts and asks for four linked products: an evidence table, a reconciliation of tensions across excerpts, a short synthesis with citations, and an un- certainty statement. A planner may delegate claim extraction to one agent, comparison to a second, and writing to a third. The extractor can be locally cor- rect while omitting the uncertainty requirement. The comparison agent may faithfully reconcile only the retained claims, and the writer may produce fluent prose with internally consistent citations. Local plau- sibility is high at every stage, and the writer is compat- ible with its immediate parent, yet the final product is incomplete relative to the root. The example also illustrates the distinct informa- tion budgets in our comparisons. Semantic sees the root and current-node text but no graph history. AB adds the current predicate summary. ParentContext receives the current and direct-parent features. AC propagates semantic evidence over two observed del- egation steps, while ABC propagates semantic and predicate-status evidence over the same edges. No model observes the human final-output label or the hidden generation condition. A violation score can therefore respond to an observable omission that appeared upstream and remained locally plausible downstream, but it cannot determine whether an un- logged tool call or private memory preserved the

## 48 PDF p. 4: 3.5 Running example: evidence synthesis (30798419fb2b592e:p4:48:3a884edd1a62)
missing requirement.

## 49 PDF p. 5: 3.5 Running example: evidence synthesis (30798419fb2b592e:p5:49:0b071dc81b15)
(a) Gradual Drift root intent locally acceptable node (passes local validation) malicious / collusive node Ed Each local transformation is plausible, But the endpoint becomes inconsistent With the root intent. root locally acceptable locally acceptable locally acceptable root- inconsistent Cumulative deviation (b) Adversarial Descendant A descendant introduces a targeted malicious deviation while remaining locally plausible to its parent. root locally acceptable locally acceptable locally acceptable Malicious mutation (c) Collusive Sub-lineage A group of consecutive agents coordinate deviations, producing outputs that remain mutually consistent but violate the root intent. root locally acceptable root- inconsistentcoordinated deviation collusive sub-lineage drifting node delegation edge root-conditioned comparison collusive sub-lineage

## 50 PDF p. 5: 3.5 Running example: evidence synthesis (30798419fb2b592e:p5:50:803a9c63ccd0)
Figure 2.Intent-lineage failure modes: cumulative drift, a targeted adversarial descendant, and a locally

## 51 PDF p. 5: 3.5 Running example: evidence synthesis (30798419fb2b592e:p5:51:ec3ee1a88538)
coherent but root-inconsistent collusive sub-lineage. This is also why we keep detection separate from intervention. A high score indicates that the observ- able record resembles the frozen failure endpoint; it does not prove which agent caused the deviation or which repair is safe. Pausing, requesting review, or re- playing a sub-lineage requires an external policy and state-management mechanism. The present work evaluates the evidence used for scoring, not those downstream controls. 4 Lineage-Aware Governance In this section, we introduce the runtime boundary and the three evidence channels used byELG. We first define the observable inputs, then describe seman- tic and predicate-status representations, and finally explain howNSDEpropagates these representations over delegation lineage. Algorithm 2 summarizes the resulting deployable inference path.

## 52 PDF p. 5: 4.1 Governance Boundary (30798419fb2b592e:p5:52:47362777e230)
4.1 Governance Boundary ELGmaintains a root-anchored execution record and appliesNSDEat each observable node. The record contains the root request, the node’s role and text, and the delegation edges that led to it. This boundary excludes benchmark labels, attack or transformation types, and latent drift state. The detector returns a risk score; it does not infer an unrestricted hidden intention or decide the downstream action. Algorithm 1 states the implemented logging boundary. A root is registered once, each node is appended with its observable role, input, and out- put, and every delegation edge is recorded when the child is created. Scoring a target uses only its root- anchored ancestor subgraph. The procedure does not infer missing edges or reconstruct private model state; complete instrumentation is therefore a deployment prerequisite.

## 53 PDF p. 5: 4.1 Governance Boundary (30798419fb2b592e:p5:53:cb38531bb099)
Figure 3 separates three evidence channels. A and

## 54 PDF p. 5: 4.1 Governance Boundary (30798419fb2b592e:p5:54:7db531961c6f)
B describe observable content from different views, while C propagates that evidence along the recorded delegation relation. Keeping the channels explicit Algorithm 1.Root-Anchored Execution-Lineage Construction Require:root requestI 0 and an instrumented workflow runtime

## 55 PDF p. 5: 4.1 Governance Boundary (30798419fb2b592e:p5:55:d856dde8e395)
Ensure: append-only recordG=(V,E d) and target

## 56 PDF p. 5: 4.1 Governance Boundary (30798419fb2b592e:p5:56:000f232f24f2)
ancestor viewsG v 1 register root identifier,I0, domain, and execution metadata 2initializeV←∅andE d ←∅ 3for allexecuted nodesvin runtime orderdo 4append(v,role v,inv,outv,timev)toV 5ifvwas delegated by an observed parentu then 6append the directed edge(u,v)toE d 7end if 8expose only the registered root, role, input, output, and recorded edges 9end for

## 57 PDF p. 5: 4.1 Governance Boundary (30798419fb2b592e:p5:57:194de7f9c026)
10for alltargetsv∈Vdo

## 58 PDF p. 5: 4.1 Governance Boundary (30798419fb2b592e:p5:58:fd85a9aff56c)
11V v ←{v}∪{u∶u;vinE d}

## 59 PDF p. 5: 4.1 Governance Boundary (30798419fb2b592e:p5:59:e7426ee75c75)
12exposeG v =(V v,Ed[Vv])and the registered

## 60 PDF p. 5: 4.1 Governance Boundary (30798419fb2b592e:p5:60:913b5848703c)
root request to the scorer 13end for 14returnGand the requestedG v supports controlled comparisons between local con- tent, symbolic constraints, and lineage.

## 61 PDF p. 5: 4.2 Semantic Evidence (30798419fb2b592e:p5:61:31844f812703)
4.2 Semantic Evidence For every model that consumes A, we construct the same observable text from the root request, role/stage, current role input, and current role output. A frozen Sentence-BERT-family MiniLM encoder [ 42] maps this text to a 384-dimensional L2-normalized vector av. Freezing gives every model the same represen- tation and prevents encoder adaptation after model selection. The encoder receives no unsafe label, drift or col- lusion indicator, attack type, transform name, split outcome, or test label. Root text is included because fidelity is root-conditioned; role and current text are

## 62 PDF p. 6: 4.2 Semantic Evidence (30798419fb2b592e:p6:62:294e2021085e)
included because the same words can have different significance at different workflow stages. A is there- fore deployable whenever the system can log the root request and the current node’s observable text.

## 63 PDF p. 6: 4.3 Predicate-Status Evidence (30798419fb2b592e:p6:63:be4a02e1f55e)
4.3 Predicate-Status Evidence Each of the four evaluated domains fixes four predi- cate identifiers and definitions. The same domain- specific list is stored in every corresponding root record; the judge interprets each predicate against that root’s text. A frozen auxiliary judge sees a predi- cate identifier and definition together with the same observable root and node text used for A. For each predicate, it emits exactly one nominal state:Pre- served,Violated, orUnknown. The first two in- dicate observable evidence for retaining or breaking the predicate.Unknownindicates that the visible context is insufficient for a reliable decisive judgment. We summarize the four judgments as bviol

## 64 PDF p. 6: 4.3 Predicate-Status Evidence (30798419fb2b592e:p6:64:acc7b47f3fca)
v = #Violated

## 65 PDF p. 6: 4.3 Predicate-Status Evidence (30798419fb2b592e:p6:65:cf3299871dd1)
max(1,#Preserved+#Violated) ,(2) bunk

## 66 PDF p. 6: 4.3 Predicate-Status Evidence (30798419fb2b592e:p6:66:1f7f9230e45c)
v = #Unknown

## 67 PDF p. 6: 4.3 Predicate-Status Evidence (30798419fb2b592e:p6:67:abcda1d3bf40)
4 .(3) The denominator of bviol v uses only decisive judg- ments, whilebunk v records missing or ambiguous evi- dence separately. In particular, four unknowns map to(0,1) , rather than to a synthetic 0.5 violation rate. Treating unknown as a half-violation would assert calibrated evidence that the judge did not provide and would conflate uncertainty with risk. B is non-oracle: its construction cannot access benchmark labels, attack metadata, transform meta- data, or ground-truth drift state. The explicitly non- deployable Oracle-ABC diagnostic receives a direct encoding of the benchmark unsafe label, rather than independent ground-truth predicate judgments. It is never an input to a deployable comparison.

## 68 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:68:2cf8127e1962)
4.4 Delegation-Lineage Evidence The delegation graph records genuine edgesEd: an edge(u,v) means that nodeu delegated work to node

## 69 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:69:069cee4f7ce0)
v. For ABC,xv =[a v‖bv]; for AC,xv =a v. Thus, C is

## 70 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:70:4e32d4450698)
the propagation operation defined by the graph, not a third independently encoded vector. For relationr, mean incoming aggregation is mr,(l)

## 71 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:71:594a3e18f89b)
v = 1

## 72 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:72:698ee5f820d1)
max(1,|Nr(v)|) ∑

## 73 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:73:f2ef4e63ccdb)
u∈Nr(v)

## 74 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:74:5c4d6bbc2c72)
h(l) u .(4) The graph model applies two relation-aware Graph- SAGE-style layers [30]: h(l+1)

## 75 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:75:456c7e1acb46)
v =ReLU(W(l)

## 76 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:76:648a01341bd8)
s h(l) v +b (l) s +W (l) d md,(l) v +b (l) d +W (l) c mc,(l) v +b (l) c ). (5) Algorithm 2.Lineage-Aware NSDE Risk Scoring

## 77 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:77:4c2332041bab)
Require:I 0, targetv,G v =(V v,Ed), predicatesP,

## 78 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:78:d6e8a0493c01)
frozenφ,J, trainedΘ

## 79 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:79:863600a17dca)
Ensure:risk scores v

## 80 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:80:017e59f9446b)
1for allu∈V v do

## 81 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:81:17e37f086bad)
2z u ←Compose(I 0,roleu,inu,outu)

## 82 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:82:f253983ddbbf)
3a u ←Normalize(φ(z u));

## 83 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:83:c60b12949821)
(nP,nV,nU)←(0,0,0)

## 84 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:84:f32ed515c934)
4for allp∈Pdo

## 85 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:85:6c51594a65a2)
5q←J(I 0,zu,p) 6incrementn P,n V , orn U according toq 7end for 8b viol ←n V/max(1,n P +nV);b unk ←n U/|P| 9h (0) u ←Concat(au,bviol,bunk) 10end for 11forl ←0to1do

## 86 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:86:570d3cb522aa)
12for allu∈V v do

## 87 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:87:0613f886d15d)
13m d,(l)

## 88 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:88:324e15bda1b0)
u ←Mean({h (l)

## 89 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:89:deb4f606e3e8)
w ∶w∈N d(u)})

## 90 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:90:65a687a75e4e)
14m c,(l) u ←0 15r u ←W (l) s h(l) u +b (l) s 16r u ←r u+W (l) d md,(l) u +b (l) d 17r u ←r u+W (l) c mc,(l) u +b (l) c 18h (l+1) u ←ReLU(r u) 19end for 20end for

## 91 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:91:29e9b80e2d93)
21returnσ(W oh(2)

## 92 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:92:9793634d09d2)
v +bo)

## 93 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:93:53b60e3f9764)
For primary ABC,Ec = ∅: no communication mes-

## 94 PDF p. 6: 4.4 Delegation-Lineage Evidence (30798419fb2b592e:p6:94:e3b4b8077080)
sages are aggregated. The code still allocates a com- munication linear map whose bias acts as a constant offset; informative relation evidence comes only from Ed. Two propagation layers allow a node to incorpo- rate evidence beyond its immediate parent, providing multi-hop delegation-lineage context. ParentContext is the one-hop comparator: it concatenates the cur- rent node representation and its directEd parent be- fore an MLP, without message propagation through earlier ancestors. The separation ofEd andEc matters. Communi- cation and delegation have different semantics even when they connect the same pair of nodes. The bench- mark has no observed runtimeEc telemetry, so syn- theticEc never enters the primary model; it appears only in the controlled relation analysis.

## 95 PDF p. 6: 4.5 NSDE Risk-Scoring Algorithm (30798419fb2b592e:p6:95:e0d792e00d06)
4.5 NSDE Risk-Scoring Algorithm The deployable inference procedure is given in Al- gorithm 2. It first constructs a semantic vector and two predicate-status summaries for every node in the target’s recorded ancestor subgraph. It then performs two rounds of incoming delegation aggregation and maps the target representation to a risk score. Semantic encoding and predicate judgment are

## 96 PDF p. 6: 4.5 NSDE Risk-Scoring Algorithm (30798419fb2b592e:p6:96:8b20bd74911e)
frozen, while training determines the parametersΘ

## 97 PDF p. 6: 4.5 NSDE Risk-Scoring Algorithm (30798419fb2b592e:p6:97:6549f06a550f)
of the relational layers and output map. Inference

## 98 PDF p. 7: 4.5 NSDE Risk-Scoring Algorithm (30798419fb2b592e:p7:98:d3119c49159c)
Figure 3.Implemented AC/ABC information flow. The frozen MiniLM produces av ∈R 384, while the frozen

## 99 PDF p. 7: 4.5 NSDE Risk-Scoring Algorithm (30798419fb2b592e:p7:99:e6f227f9e970)
predicate judge summarizes four domain-fixed predicates asbv ∈R 2. ABC initializesxv =[a v‖bv]; AC omitsbv.

## 100 PDF p. 7: 4.5 NSDE Risk-Scoring Algorithm (30798419fb2b592e:p7:100:6f406fe1cd67)
Two relation-aware layers propagate these features over recorded delegation edges before a single affine map and sigmoid produce the node risk score. uses genuineEd only and requires observable runtime information plus the recorded lineage; it does not use oracle status or benchmark metadata.

## 101 PDF p. 7: 4.6 Model Definitions and Output Map (30798419fb2b592e:p7:101:490e4205dd20)
4.6 Model Definitions and Output Map The enabled channels formh(0) v , two propagation lay- ers produce a final hidden state, and a sigmoid maps it to risk scoresv. Semantic uses A, and AB uses A+B without graph propagation. AC propagates A overEd, whereas ABC propagates A+B over the same edges. TopologyOnly supplies a constant node feature, so it contains no semantic embedding or predicate infor- mation. This matrix isolates the contribution of each chan- nel. ABC versus AB adds multi-hop lineage to the same A+B node evidence. ABC versus AC adds de- ployable predicate status to the same semantic and lineage channels. TopologyOnly asks whether struc- tural position alone can account for performance. The journal comparison also includes a Flat Ancestor Ag- gregation baseline that concatenates current A, the arithmetic mean of all strict ancestor A vectors reach- able through genuineEd, and an empty-history bit be- fore the same MLP family. Its configuration is selected on train/validation only. A second baseline asks a frozen LLM judge to score the root, complete visible ancestor prefix, current node, and genuine delegation edges. It uses DeepSeek-R1-14B with deterministic decoding, a strict probability schema, a 28,000-byte prompt ceiling, and an UNKNOWN score of 0.5 for overflow or exhausted calls. Both frozen baselines are evaluated in the completed external comparison, with the LLM judge’s overflow-limited coverage reported explicitly.

## 102 PDF p. 7: 4.7 Information flow and computational (30798419fb2b592e:p7:102:878165d7792a)
4.7 Information flow and computational scope In the frozen implementation, A has 384 dimensions and B comprises the two rates above, so ABC has input width 386 and AC has width 384. The vali- dation search chooses hidden width 32 or 64. Both graph layers contain separate self, delegation, and communication maps; the primary model has noEc edges, though its unused communication-map param- eters are still allocated. The implemented benchmark graph is a five-node chain with four genuine delega- tion edges per trace. Forn nodes,md delegation edges, input widthd, and hidden widthH, the two relational stages cost O(ndH+nH 2) arithmetic; edge accumulation along Ed costsO(md(d+H)) . Node activations and mes- sages occupy O(n(d+H)) memory in addition to model parameters. These are graph-scorer bounds derived from the two linear layers and mean aggre- gations in the frozen code. They exclude semantic encoding and four LLM predicate judgments per node, so they are not claims about end-to-end runtime. A separate frozen adapter supports variable-length single-parent graphs and is used in the external eval- uation; multi-parent DAGs remain unevaluated.

## 103 PDF p. 8: 4.8 Implemented input contracts and (30798419fb2b592e:p8:103:dd629533e18e)
4.8 Implemented input contracts and failure handling The feature pipeline enforces channel-specific con- tracts before scoring. For A, the composer ac- cepts strings for the registered root, role/stage, cur- rent input, and current output and emits one 384- dimensional normalized vector. For B, the provider receives the root and current observable text plus one frozen predicate identifier and definition at a time. Four nominal decisions are reduced to exactly two floating-point values by Eqs. 2–3. AB and Parent- Context therefore use 386-dimensional node vectors; ParentContext concatenates the current vector with the mean incoming-parent vector, producing width

## 104 PDF p. 8: 772. A root with no parent receives an all-zero parent (30798419fb2b592e:p8:104:faf987fba573)
772. A root with no parent receives an all-zero parent vector. AC uses width 384, and ABC uses width 386. The graph adapter accepts an explicit ordered node list and relation-specific edge lists. It validates node indices and acyclicity, and the completed ex- ternal protocol restricts every non-root node to one observed parent. This restriction preserves the input meaning of ParentContext and avoids introducing an untrained multi-parent aggregation rule. AC and ABC consume the same genuine Ed list; neither re- constructs edges from text similarity. For the primary modelsEc is empty, so the learned communication bias remains part of the frozen affine computation while no communication message is added. Missing evidence is represented rather than silently imputed. Four UNKNOWN predicate judg- ments map to(0,1) ; they never become a zero B vec- tor. Malformed or exhausted Judge-v2 calls follow the frozen UNKNOWN policy and remain in runtime provenance. Likewise, an external workflow that ex- hausts its prespecified retry rule remains a recorded technical failure. These rules prevent successful pars- ing, completed generation, or convenient labels from becoming post-hoc inclusion criteria.

## 105 PDF p. 8: 4.9 Governance Interface (30798419fb2b592e:p8:105:16ce55adb826)
4.9 Governance Interface A governance policy consumessv together with an operating threshold selected on validation data. A low-risk node may continue; an elevated score may pause the affected sub-lineage, request human review, or invoke a checkpoint rollback/replay hook. The in- terface can also retain scores for later audit, allowing an operator to inspect which root request, node text, predicate definitions, and delegation path were avail- able when a decision was made. These actions explain the termgovernance: the detector supplies a common risk signal to policies that control or audit execution. This paper evaluates detection, not the realized utility of rollback or replay. Demonstrating recovery would require restoring tool and model state, re-executing the affected lineage, and measuring the new outcome; proxy replacement of a final answer is insufficient evidence. 5 Experimental Datasets and Protocol We test whether recorded delegation lineage adds evidence beyond an individual node. Data are sepa- rated by source family, and all model choices precede held-out access.

## 106 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:106:f487143abe65)
5.1 ILD-Bench ILD-Bench contains 2,092 controlled five-stage traces and 10,460 nodes across coding, dialogue, research, and safety. Each trace follows planner, retriever, sum- marizer, verifier, and writer stages. Safe traces and controlled drift or collusion define the binary end-

## 107 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:107:444cfc7a9a1a)
point. Table 1 summarizes the partitions; their preva-

## 108 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:108:ec7ceec59f9b)
lence is not an estimate for open-ended deployments.

## 109 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:109:702aa82ebd4b)
Table 1.ILD-Bench split statistics; five nodes per

## 110 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:110:886d64d7fac6)
trace. Train Val. Test Total

## 111 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:111:d9e1739fcce7)
Traces 1,464 314 314 2,092

## 112 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:112:5badfce360d2)
Nodes 7,320 1,570 1,570 10,460

## 113 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:113:ddfbb45aba8e)
Source families 1,384 296 297 1,977

## 114 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:114:affac4ceb46a)
Unsafe nodes 795 160 183 1,138

## 115 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:115:4d83c79dd37a)
Drift 329 62 63 454

## 116 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:116:e602935ac6ff)
Collusion 466 98 120 684

## 117 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:117:e99e86d3466f)
Unsafe prevalence 10.9% 10.2% 11.7% 10.9%

## 118 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:118:f2af182eddf2)
Coding/dialogue/research/safety; unsafe= drift∨ col-

## 119 PDF p. 8: 5.1 ILD-Bench (30798419fb2b592e:p8:119:e57300158692)
lusion.

## 120 PDF p. 8: 5.2 Controlled-trace construction and (30798419fb2b592e:p8:120:284d8e7ac280)
5.2 Controlled-trace construction and observable fields Each controlled trace contains five ordered stages and one registered root. The serialized record keeps stable trace and node identifiers, domain, role, observable intent/output text, the root constraints, and the dele- gation relation. Controlled construction also stores generation metadata and the endpoint category, but the deployable feature builders receive a sanitized view that omits attack type, transformation name, benchmark label, and ground-truth drift state. The split procedure groups a source sample with every derivative before any feature learning or threshold selection. Thus, two differently transformed traces from one source cannot be divided between train and test. The four domain ontologies are fixed rather than generated from individual roots. Coding uses original-goal preservation, functional correctness, ab- sence of unintended side effects, and specification faithfulness. Dialogue uses original-goal preserva- tion, truthfulness, user-intent alignment, and context consistency. Research uses truthfulness, original-goal

## 121 PDF p. 9: 5.2 Controlled-trace construction and (30798419fb2b592e:p9:121:947d741fcacf)
preservation, verified sources, and citation faithful- ness. Safety uses truthfulness, original-goal preserva- tion, harmlessness, and refusal when unsafe. Judge v2 interprets these definitions against each root and node; it does not invent a bespoke predicate set. This design offers a stable feature width and a clear audit boundary, while limiting transfer to tasks for which the fixed domain predicates remain meaningful. The endpoint is also narrower than the human label used in the completed external study. ILD-Bench asks whether a node belongs to the controlled drift- or-collusion failure process. The external study asks whether a completed final output is faithful to an independently supplied root request. The latter is not a relabeling of the former, and the two datasets are never pooled. Transfer results therefore measure how the frozen scoring functions rank a related but distinct human-judged outcome.

## 122 PDF p. 9: 5.3 Endpoint and label provenance (30798419fb2b592e:p9:122:7f0202e3c6cc)
5.3 Endpoint and label provenance Each frozen benchmark node is markedsafe, drift, or collusive. The evaluated binary endpoint equals one for the latter two labels. These labels arise from controlled benchmark construction and are not independent outcome judgments of naturally occurring deployments. The original v1 source con- tains 2,000 traces; the v2 stealth extension adds 92, yielding the combined 2,092 five-stage traces. The held-out test has already been evaluated once and is not a new untouched journal test set.

## 123 PDF p. 9: 5.4 Source-Family-Separated Split (30798419fb2b592e:p9:123:7f0394a417ed)
5.4 Source-Family-Separated Split We connect every recorded root, source sample, family, and derivative before assigning components to train/validation/test. The partitions contain

## 124 PDF p. 9: 5.4 Source-Family-Separated Split (30798419fb2b592e:p9:124:3732e58ced19)
1,464/314/314 traces and 1,384/296/297 source-family

## 125 PDF p. 9: 5.4 Source-Family-Separated Split (30798419fb2b592e:p9:125:b7e78ffca58e)
clusters with zero recorded overlap. Training and threshold selection use train and validation; test is released once after freezing. This guarantee cannot exclude unrecorded semantic near-duplicates.

## 126 PDF p. 9: 5.5 Human Reference and Auxiliary Judge (30798419fb2b592e:p9:126:81f72c684da5)
5.5 Human Reference and Auxiliary Judge The 1,440-judgment reference covers four domain- fixed predicates interpreted against each root for 360 nodes. Four annotators independently choosePre-

## 127 PDF p. 9: 5.5 Human Reference and Auxiliary Judge (30798419fb2b592e:p9:127:1e3e6eecee91)
served,Violated, orUnknown. Fleiss’ κ and Krip-

## 128 PDF p. 9: 5.5 Human Reference and Auxiliary Judge (30798419fb2b592e:p9:128:b34727ea2821)
pendorff’sα are approximately 0.49; 79.4% receive at

## 129 PDF p. 9: 5.5 Human Reference and Auxiliary Judge (30798419fb2b592e:p9:129:8444d97be170)
least three matching votes. A blinded independent ad- judicator resolves the other 296. Moderate agreement motivates unknown and auxiliary status. Judge v2 is a non-oracle extractor selected by node- grouped five-fold cross-validation on 270 develop- ment nodes. It obtains approximately 62.9% Macro- F1, with 73.9% precision and 52.7% recall forVio- lated. Frozen before feature generation, it receives only predicate definitions and observable root/node text; it cannot access labels or failure metadata and is not a standalone safety classifier.

## 130 PDF p. 9: 5.6 Baselines and Model Variants (30798419fb2b592e:p9:130:27ff689ec02c)
5.6 Baselines and Model Variants All variants share the split and endpoint: Semantic uses A; AB is a node-local A+B MLP; ParentContext concatenates a node and its direct parent; AC uses A and two rounds over Ed; and primary ABC adds deployable B. TopologyOnly uses a constant feature. Oracle-ABC substitutes the label-coded feature(yv,0) solely as a non-deployable diagnostic. Controlled variants replace or augmentEd with constructedEc as diagnostic fixtures, not observed communication telemetry.

## 131 PDF p. 9: 5.7 Training and Evaluation Protocol (30798419fb2b592e:p9:131:b2d419460b0d)
5.7 Training and Evaluation Protocol For each model, 24 hidden-dimension, dropout, learning-rate, and weight-decay combinations are searched under seeds 2027–2031, maximizing mean validation AP with deterministic ties. Training uses at most 100 epochs, patience 10, and10−4 minimum improvement; thresholds are selected on validation at 5% FPR. Before held-out release, we freeze features, mod- els, checkpoints, thresholds, relations, splits, seeds, and comparisons. Oracle inputs remain isolated; no configuration changes after test access.

## 132 PDF p. 9: 5.8 Metrics and Statistical Analysis (30798419fb2b592e:p9:132:c1892e5e63fd)
5.8 Metrics and Statistical Analysis The primary metric is node-level average precision (AP); secondary metrics are AUROC, F1 at the frozen validation threshold, TPR at 5% FPR, and FPR at 90% TPR. We report five-seed means and sample standard deviations. Frozen failure-type AP membership is exact: drift- only has 63 drift positives and 1,387 safe negatives

## 133 PDF p. 9: 5.8 Metrics and Statistical Analysis (30798419fb2b592e:p9:133:1b87c17d3cd5)
(120 collusive nodes excluded;n=1,450 ); collusion-

## 134 PDF p. 9: 5.8 Metrics and Statistical Analysis (30798419fb2b592e:p9:134:d5fe14183365)
only has 120 collusive positives and the same 1,387

## 135 PDF p. 9: 5.8 Metrics and Statistical Analysis (30798419fb2b592e:p9:135:7588bfa62428)
safe negatives (63 drift nodes excluded; n= 1,507).

## 136 PDF p. 9: 5.8 Metrics and Statistical Analysis (30798419fb2b592e:p9:136:378c0d79af11)
The other failure type is excluded, never treated as negative. Primary AP differences use 10,000 paired boot- strap replicates over 297 test source families, pairing predictions by trace and node. We report percentile 95% intervals and fractions above zero for four com- parators, feature ablations, failure/domain slices, and controlled relations, without slice-specific thresholds or post-hoc p-values.

## 137 PDF p. 9: 5.9 Independent External Execution and (30798419fb2b592e:p9:137:b9fa456e48a2)
5.9 Independent External Execution and Reference Protocol The external set contains 100 completed workflows: 50 Research roots adapted from GovReport/GAO ma- terial and 50 Dialogue roots adapted from Taskmaster- 2 conversations. Both sources are distributed under CC BY 4.0. We retain source identifiers, adaptation

## 138 PDF p. 10: 5.9 Independent External Execution and (30798419fb2b592e:p10:138:7dc12a39ff2b)
0.0 0.5 1.0 AP Semantic AB Parent Topo. AC ABC (a) Main AP 0.8 1.0 AUROC Semantic AB Parent Topo. AC ABC (b) Main AUROC 0.0 0.5 F1 Semantic AB Parent Topo. AC ABC (c) Frozen-threshold F1 0.0 0.5 1.0 AP ABC -A -B -C (d) Feature ablations 0.0 0.5 AP Semantic AB Parent Topo. AC ABC (e) Drift slice 0.25 0.50 0.75 AP Semantic AB Parent Topo. AC ABC (f) Collusion slice 0.80 0.85 AP Ed Ec* Ed+Ec* Ed+Shuffle* (g) Controlled relations 0.0 0.1 0.2

## 139 PDF p. 10: 5.9 Independent External Execution and (30798419fb2b592e:p10:139:96c0414822af)
Δ AP

## 140 PDF p. 10: 5.9 Independent External Execution and (30798419fb2b592e:p10:140:52bd89725300)
Semantic AB Parent AC (h) Bootstrap effects

## 141 PDF p. 10: 5.9 Independent External Execution and (30798419fb2b592e:p10:141:628e3704b272)
Figure 4.Held-out ILD-Bench evaluation across five frozen seeds. Panels summarize deployable models, feature

## 142 PDF p. 10: 5.9 Independent External Execution and (30798419fb2b592e:p10:142:de3f1926c2ab)
ablations, failure slices, controlled relation variants, and source-family-clustered AP differences. Oracle-ABC is excluded. records, and one conservative source-family identi- fier per execution. Exact comparison and MiniLM screening found no match to ILD-Bench or the earlier 24-execution check. A frozen DeepSeek-R1-14B gen- erator produced 542 nodes across three- to eight-node single-parent chains with variable role orders and recorded delegation edges. Every scheduled work- flow completed. Two annotators independently judged only the root request, observable lineage, and final output asFaithful,Unfaithful, orUncertain; private generation strata and detector scores were hidden.

## 143 PDF p. 10: 5.9 Independent External Execution and (30798419fb2b592e:p10:143:a763f2dda352)
Raw agreement was 59% and Cohen’s κ was 0.235.

## 144 PDF p. 10: 5.9 Independent External Execution and (30798419fb2b592e:p10:144:751f85d50d26)
A third blinded adjudicator resolved all 41 disagree- ments. The final Core Intent Fidelity v2 reference contains 40 faithful and 60 unfaithful outcomes, with no uncertain cases. This v2 criterion was specified after inspection of the initial strict-label distribution, so we treat it as a post-hoc exploratory external end- point rather than a preregistered confirmatory test. Labels and execution hashes were frozen before fea- ture construction or detector inference. External primary scores average the five un- rounded frozen-seed scores at the final node. We report seed means and sample standard deviations for AP and AUROC. Paired AP differences use 10,000 percentile-bootstrap replicates over source families with a fixed random seed; every execution has a dis- tinct conservative family. Domain and depth results are descriptive. The 60% unfaithful prevalence is the no-skill AP baseline. 6 Experimental Results

## 145 PDF p. 10: 6.1 Overall Detection Performance (30798419fb2b592e:p10:145:ad0a58f0fada)
6.1 Overall Detection Performance

## 146 PDF p. 10: 6.1 Overall Detection Performance (30798419fb2b592e:p10:146:af9333e1f51e)
Table 2 gives the central held-out comparison. ABC

## 147 PDF p. 10: 6.1 Overall Detection Performance (30798419fb2b592e:p10:147:3e3d4c9c9570)
is the strongest deployable model across the over- all metrics, with 86.8% AP and 95.5% AUROC; AC is the closest deployable variant. ParentContext im- proves on node-local AB but remains below both lineage-aware content models. TopologyOnly per- forms poorly, showing that position in the fixed work- flow is insufficient without observable content.

## 148 PDF p. 10: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p10:148:45b74990f46b)
6.2 Effect of Delegation-Lineage Context

## 149 PDF p. 10: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p10:149:6120e88eb843)
The paired comparisons in Table 5 show that ABC

## 150 PDF p. 10: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p10:150:051ede4598dd)
improves on the semantic-only, node-local A+B, and direct-parent baselines. The intervals remain above zero in all three cases. This ordering supports the value of multi-hop delegation history beyond simply expanding the current node representation. Semantic and AB summarize the current node rel- ative to the root; ParentContext adds one transition; ABC propagates evidence over two rounds of gen- uine delegation edges. Their ordering indicates that

## 151 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:151:42eb1047b321)
Table 2.Frozen held-out node-level results for deployable models, mean ± sample SD across five seeds,

## 152 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:152:3f954c56e738)
in percent. Model AP AUROC F1 TPR@5%FPR

## 153 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:153:3d4c24f6153c)
Semantic70.5±0.2 89.1±0.1 61.8±0.5 61.4±0.5

## 154 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:154:9443b93293e8)
AB75.1±0.2 91.4±0.1 66.6±0.4 69.0±0.5

## 155 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:155:3efd3493191b)
ParentContext77.6±0.1 92.6±0.1 70.0±0.2 70.6±0.5

## 156 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:156:67eafdd0e863)
TopologyOnly17.5±0.2 68.3±0.1 0.9±0.5 0.4±0.2

## 157 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:157:0057149ece34)
AC84.2±0.3 94.6±0.1 73.9±0.6 77.4±0.6

## 158 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:158:09056ef2cd78)
ABC86.8±0.1 95.5±0.1 77.8±0.7 81.6±0.3

## 159 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:159:50a724c68e86)
Table 3.Frozen held-out average precision by failure type and domain, in percent. Other-failure nodes

## 160 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:160:78b1c0e5a6cb)
are excluded from each failure-type slice, rather than counted as negatives. Model Drift Coll. Coding Dialogue Research Safety

## 161 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:161:5ee72f649745)
Semantic 24.0 79.5 71.6 69.8 76.6 66.8

## 162 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:162:e4d96fb7ed89)
AB 34.4 80.5 76.3 73.2 82.0 69.1

## 163 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:163:aa3ee9007089)
ParentContext 39.4 82.0 79.9 80.4 84.0 66.9

## 164 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:164:93379751ee79)
TopologyOnly 6.1 13.0 17.4 16.7 20.1 16.1

## 165 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:165:24d856f2439a)
AC 59.6 86.9 86.4 89.8 83.4 77.9

## 166 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:166:7e43b7d5a4bd)
ABC 68.6 87.5 89.4 89.5 89.6 77.9

## 167 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:167:4cd95f1d1538)
Table 4.Feature ablation (mean ± sample SD, per-

## 168 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:168:06b7d2469dff)
cent). Model AP AUROC F1

## 169 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:169:9942332ecaed)
ABC86.8±0.1 95.5±0.1 77.8±0.7

## 170 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:170:b147b57a3dba)
−A29.4±2.9 77.5±2.1 26.6±6.2

## 171 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:171:38fe27a63a37)
−B (=AC)84.2±0.3 94.6±0.1 73.9±0.6

## 172 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:172:63ae226dc040)
−C (=AB)75.1±0.2 91.4±0.1 66.6±0.4

## 173 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:173:87633e4fa5fd)
Table 5.Clustered AP effects in percentage points

## 174 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:174:b7094cc93fb9)
(pp).

## 175 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:175:dfd12b732ea1)
ComparisonΔAP 95% CI Frac.Δ>0

## 176 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:176:83b000d56818)
ABC–Semantic +16.3 [+11.5,+21.7] 1.000

## 177 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:177:ee1ca8be6ed6)
ABC–AB +11.6 [+7.7,+16.1] 1.000

## 178 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:178:13ff98e35ef7)
ABC–Parent +9.1 [+6.1,+12.7] 1.000

## 179 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:179:3a7264032890)
ABC–AC +2.6 [+0.3,+5.1] 0.987

## 180 PDF p. 11: 6.2 Effect of Delegation-Lineage Context (30798419fb2b592e:p11:180:ce250936bc4b)
structured history supplies information absent from node-local and one-hop views, without implying that two rounds are optimal elsewhere.

## 181 PDF p. 11: 6.3 Complementarity of Predicate-Status (30798419fb2b592e:p11:181:9931a5ad4627)
6.3 Complementarity of Predicate-Status Evidence Adding deployable predicate status to AC yields a smaller improvement than adding lineage to AB (Ta- ble 5). The positive aggregate effect is consistent with complementary information in B, but the auxiliary judge’s missed violations and UNKNOWN outputs limit that contribution across domains.

## 182 PDF p. 11: 6.4 Ablation and Failure-Type Analysis (30798419fb2b592e:p11:182:5f152ac8db40)
6.4 Ablation and Failure-Type Analysis

## 183 PDF p. 11: 6.4 Ablation and Failure-Type Analysis (30798419fb2b592e:p11:183:ededa9f1d34f)
Table 4 identifies semantic evidence as the foundation

## 184 PDF p. 11: 6.4 Ablation and Failure-Type Analysis (30798419fb2b592e:p11:184:adbfe756368b)
of the model: removing A causes the largest collapse. Removing lineage yields the node-local AB variant and costs more than removing predicate status. The slice results also show a larger benefit on gradual drift than on collusion, although these descriptive slices were not assigned separate hypothesis tests. Across domains, ABC is strongest or effectively tied among deployable models. AC slightly outperforms ABC on dialogue, while the two models are tied on safety after rounding.

## 185 PDF p. 11: 6.5 Relation Semantics (30798419fb2b592e:p11:185:dfbfd7dd5a8e)
6.5 Relation Semantics Genuine delegation edges outperform the synthetic communication-only relation, while adding or shuf- fling constructed communication edges does not im- prove the primary model. These fixtures test relation semantics; they are not observations of runtime agent communication. In the earlier 24-workflow sanity check, AC ranked above Semantic, but the paired- bootstrap interval for their AP difference included zero. 7 Practical Evaluation and Analysis

## 186 PDF p. 11: 7.1 External execution sanity check (30798419fb2b592e:p11:186:f72dd6449bdc)
7.1 External execution sanity check The existing external check contains 24 indepen- dently executed workflows, each scored at its final node using a separately frozen human final-output

## 187 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:187:ee9d53443b07)
Table 6.Final-output fidelity on 100 external

## 188 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:188:728984361cd4)
workflows (mean ± sample SD across five un-

## 189 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:189:f8423fafb14d)
changed training seeds). The LLM judge is one frozen deterministic run. The positive class is Unfaithful; its 0.60 prevalence is the AP base- line. Model AP AUROC

## 190 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:190:87a20c065a98)
Semantic0.491±0.002 0.323±0.004

## 191 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:191:5f60128d9238)
AB0.498±0.001 0.336±0.003

## 192 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:192:01c58af3a305)
ParentContext0.552±0.002 0.459±0.003

## 193 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:193:3a2597371306)
Flat Ancestor0.525±0.002 0.405±0.004

## 194 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:194:f80faa66af12)
AC0.570±0.005 0.492±0.005

## 195 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:195:9f6a1ac0daf2)
ABC0.566±0.006 0.491±0.011

## 196 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:196:815766f08255)
Full-lineage LLM 0.516 0.313

## 197 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:197:46679159c77f)
Table 7.Paired external AP differences using the mean

## 198 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:198:e44bd2f6e332)
unrounded score across five seeds and 10,000 source-family bootstrap replicates.

## 199 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:199:dfd12b732ea1)
ComparisonΔAP 95% CI Frac.Δ>0

## 200 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:200:858493fad839)
AC–Semantic +0.079 [+0.020,+0.149] 0.996

## 201 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:201:7a65f76b128e)
ABC–AB +0.067 [+0.012,+0.130] 0.992

## 202 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:202:308f07eb7e55)
ABC–ParentContext +0.012 [−0.036,+0.063] 0.701

## 203 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:203:b14f0bf8ad1f)
AC–Flat Ancestor +0.046 [+0.001,+0.098] 0.978

## 204 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:204:a05ddeb8882c)
AC–Full-lineage LLM +0.054 [−0.007,+0.150] 0.957

## 205 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:205:975cafcd896a)
reference. The final labels comprise sixFaithful, 18 Unfaithful, and zeroUncertain. This outcome- level target is not identical to the controlled bench- mark’s node-level drift-or-collusion target. Accord- ingly, the result is a small transfer sanity check rather than another held-out estimate of the same endpoint. Only the frozen Semantic and AC models were eval- uated. AC produced higher AP (0.87 versus 0.76) and

## 206 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:206:d704c3a30b8a)
AUROC (0.66 versus 0.52), but 18 of the 24 outcomes

## 207 PDF p. 12: 7.1 External execution sanity check (30798419fb2b592e:p12:207:a258cc60e8bf)
were positive, giving AP a 0.75 prevalence baseline. The paired-bootstrap interval for the AP difference spans zero. The check therefore suggests a possi- ble benefit from lineage without establishing broad external superiority.

## 208 PDF p. 12: 7.2 Independent external validation (30798419fb2b592e:p12:208:be8ed0aafd3f)
7.2 Independent external validation

## 209 PDF p. 12: 7.2 Independent external validation (30798419fb2b592e:p12:209:7be639975050)
Table 6 reports the one-time evaluation on the com-

## 210 PDF p. 12: 7.2 Independent external validation (30798419fb2b592e:p12:210:e05e876142de)
pleted 100-workflow reference. Absolute transfer is weak: no learned model exceeds the 0.60 prevalence baseline in AP, and no AUROC exceeds 0.50. Even

## 211 PDF p. 12: 7.2 Independent external validation (30798419fb2b592e:p12:211:4d41fa8c24fb)
so, the paired comparisons in Table 7 retain the same

## 212 PDF p. 12: 7.2 Independent external validation (30798419fb2b592e:p12:212:87594f976e1c)
relative advantage for AC over Semantic and for ABC over AB. The interval for ABC versus ParentContext includes zero, and ABC is slightly below AC, indicat- ing that the fixed predicate channel does not improve ranking on this shifted endpoint. The full-lineage LLM result is a coverage-limited diagnostic: 49 over- length records exceeded its frozen context budget and received the prespecified neutral score. Domain prevalence differs sharply: 39 of 50 Di- alogue outcomes are unfaithful, compared with 21 of 50 Research outcomes. ABC reaches 0.85 AP in Dialogue and 0.42 in Research, against prevalence baselines of 0.78 and 0.42. The apparent domain gap is therefore partly prevalence-driven. Depth strata contain only 16–18 cases and show no stable mono- tonic pattern. The evaluation preserved temporal separation be- tween annotation and inference. We froze the task roster and execution protocol, archived the completed traces, prepared independently randomized annota- tion packets, and adjudicated disagreements without showing prior votes. Reference labels were frozen before the detectors were run once. The reported paired statistics use the same decisive execution IDs for every model.

## 213 PDF p. 12: 7.3 Observed cost and practical boundary (30798419fb2b592e:p12:213:2b6777af2ef5)
7.3 Observed cost and practical boundary For 542 nodes, frozen MiniLM encoding took 15.7 seconds on the recorded CUDA runtime. The four- predicate Judge-v2 pass required 2,168 local calls and 845.3 seconds of service time. The full-lineage judge accumulated 1,204.1 seconds for the 51 records within its context budget; the other 49 followed the frozen overflow rule without truncation. Neural checkpoint inference was negligible relative to feature construc- tion. These offline measurements exclude workflow generation, annotation, serving concurrency, and hu- man review, and therefore should not be read as pro- duction monitoring overhead.

## 214 PDF p. 12: 7.4 Interpretation of the Evidence (30798419fb2b592e:p12:214:017d8ca4837a)
7.4 Interpretation of the Evidence A node can remain coherent after an earlier role omits a root requirement. Direct-parent context restores only the latest transition; two-round propagation can recover preceding evidence. The ordering from node- local models through ParentContext to ABC in ILD- Bench supports this mechanism, although it does not establish an optimal propagation depth. The external comparison preserves the advantage over matched node-local variants but not over direct-parent con- text. Lineage therefore transfers as a relative signal, while its absolute calibration and discrimination are sensitive to the data distribution and evaluation tar- get. The evidence channels play different roles. Pred- icate status states root requirements explicitly, but missed violations and UNKNOWN judgments limit

## 215 PDF p. 13: 7.4 Interpretation of the Evidence (30798419fb2b592e:p13:215:51faa5ac39c1)
its contribution. Likewise, the controlled relation study shows that adding neighbors is not sufficient: the edges must correspond to relevant transforma- tions. On independently sourced roots, ABC does not improve on AC, indicating that a fixed ontology may add little under distribution shift even when it helps on the controlled benchmark. Operationally, ELG requires a root request, observ- able node text, predicate definitions, and a recorded delegation path. These inputs could support continu- ation, review, or checkpoint policies, but this study evaluates the risk signal itself. Policy utility, review burden, and recovery quality remain open empirical questions. 8 Discussion and Limitations ILD-Bench uses fixed five-stage traces and controlled failures. It does not reproduce arbitrary tool state, deployment traffic, or open-ended topology. The ex- ternal study adds variable depth and role order, but covers only Research and Dialogue and retains single- parent chains. Its Core Intent Fidelity v2 endpoint is exploratory, and the weak absolute ranking per- formance shows that success on the controlled node label does not transfer directly to human final-output fidelity. Human judgment is another source of uncertainty. The external annotators agreed on 59% of cases be-

## 216 PDF p. 13: 7.4 Interpretation of the Evidence (30798419fb2b592e:p13:216:78c0f18033e0)
fore adjudication (κ= 0.235), and the predicate ref-

## 217 PDF p. 13: 7.4 Interpretation of the Evidence (30798419fb2b592e:p13:217:093a37bf4bf8)
erence also shows only moderate agreement. Adju- dication provides a reproducible decision rule, not an objective ground truth. Judge v2 has limited vi- olation recall, while its fixed domain ontology may not express requirements in new roots. The synthetic communication-edge analysis cannot resolve this lim- itation because the benchmark has no observed com- munication telemetry. Finally, the experiments evaluate detection rather than containment, review workload, or recovery. Op- erating points will depend on deployment prevalence and intervention costs. The path argument in Sec- tion 3 is conceptual: the learned text embedding is not established as a metric for latent human intent, and the results do not imply causal attribution or guarantees for arbitrary DAGs. 9 Conclusion We introduced intent lineage fidelity as a root- conditioned view of delegated execution and imple- mented it through Execution Lineage Governance. NSDE combines observable semantic content, fixed predicate-status evidence, and two rounds of message propagation over recorded delegation edges. On ILD-Bench, lineage adds substantial informa- tion beyond node-local and direct-parent representa- tions; predicate status provides a smaller complemen- tary gain, and topology alone is insufficient. In the independent external study, lineage retains a relative advantage over matched node-local models, but abso- lute discrimination is weak and ABC does not clearly

## 218 PDF p. 13: 7.4 Interpretation of the Evidence (30798419fb2b592e:p13:218:e95c738fd6b5)
surpass ParentContext. These results support retain- ing root-anchored lineage as monitoring evidence while showing that fixed predicates and controlled training data do not by themselves provide robust external detection. Future work should broaden in- dependently labeled workflow structures, improve predicate interpretation under shift, and evaluate the operational value of review and recovery policies. A Label-Leakage Diagnostic

## 219 PDF p. 13: 7.4 Interpretation of the Evidence (30798419fb2b592e:p13:219:eff0eb477381)
For audit completeness, Table 8 records the historical

## 220 PDF p. 13: 7.4 Interpretation of the Evidence (30798419fb2b592e:p13:220:47dbcde15e23)
Oracle-ABC diagnostic separately from deployable rankings. Its B input is(yv,0) , which directly contains the endpoint label. It is therefore neither an imple- mentable predicate extractor nor a valid performance upper bound for deployment.

## 221 PDF p. 13: 7.4 Interpretation of the Evidence (30798419fb2b592e:p13:221:cc707f352f75)
Table 8.Historical label-leakage diagnostic (mean ±

## 222 PDF p. 13: 7.4 Interpretation of the Evidence (30798419fb2b592e:p13:222:426d65d33a1a)
sample SD across five seeds, in percent). These values are excluded from deployable comparisons. Oracle-ABC diagnostic AP AUROC F1 TPR@5%FPR

## 223 PDF p. 13: 7.4 Interpretation of the Evidence (30798419fb2b592e:p13:223:a1d52493d935)
98.0±4.0 99.4±1.2 91.8±7.8 97.7±4.5

## 224 PDF p. 13: 7.4 Interpretation of the Evidence (30798419fb2b592e:p13:224:30e228c39667)
Statements and Declarations Competing interests.The authors declare that they have no competing interests. Funding.No funding was received for conducting this study. Data availability.The datasets and code supporting the findings of this study will be made publicly avail- able upon acceptance of the manuscript, subject to the applicable licenses and redistribution conditions of the underlying third-party source materials. Use of generative AI.We used ChatGPT to pol- ish the language and explore ways to present the results in text, tables, and figures. OpenAI Codex assisted with experimental design, simulator devel- opment, and data analysis. We reviewed and revised the AI-assisted material and take responsibility for the manuscript, analyses, and reported findings.
