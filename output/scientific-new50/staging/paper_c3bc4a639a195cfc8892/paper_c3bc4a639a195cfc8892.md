# Benchmarking and Developing Optimized Agentic AI Workflows for Enterprise Customer Service in Dual-Control Environments

Authors: Ahmad Rizki; Fadhlan Nazhif Azizy; Ayu Purwarianti; Muhammad Fadhil Amri; Ganjar Widiatmansyah; Evan Purnama
Source: https://manualmechanic.invalid/local-source/8d72bb3e71b3dada8aaf4cc1558d898f5b71f685d2e78df911384cb7be8ab933
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (8d72bb3e71b3dada:p1:1:cf1fe2834d7d)
Abstract—In online Customer Service Automation, the eval- uation of Large Language Models (LLMs)-based Agentic AI systems remains a critical challenge due to the lack of interactive environments that capture real-world stateful constraints. This paper presents an interactive evaluation platform built upon the

## 2 PDF p. 1: Abstract (8d72bb3e71b3dada:p1:2:e3477f81bc51)
τ 2-Bench Dual-Control Environment framework. We construct

## 3 PDF p. 1: Abstract (8d72bb3e71b3dada:p1:3:a23e5f13e3ab)
87 unique multi-turn evaluation scenarios by masking sensitive data from historical customer service logs of PT Qiscus Tekno Indonesia and extracting recurring interaction patterns through an automated generation pipeline. Under this platform, we conduct a comprehensive comparative analysis of four state- of-the-art agentic workflows implemented with the LangGraph framework: ReAct, Reflexion, Plan-Execute-Verify (PEV), and Tree of Thoughts (ToT). Based on empirical insights regarding the trade-offs of these baselines, we propose AURA (Adaptive Unified Routing Agent), a hybrid workflow that leverages a model-based route classifier to dynamically route queries. Sim- ple queries are handled by a lightweight ReAct route, policy constraints are audited by a Reflexion route with a dedicated quality judge, and transactional sequences are executed by a modified PEV route using batch tool calls. Our experimental results across 174 simulations demonstrate that AURA outper- forms all baselines, achieving a 73.0%Passˆ1rate and 69.0% Passˆ2rate while maintaining a highly cost-effective average operational cost of $0.0160 per task, achieving an optimal balance between performance and operational efficiency. We also provide a detailed qualitative failure analysis of edge cases, revealing critical insights into context retention and recovery behavior. Index Terms—Agentic AI, Large Language Models, Dual- Control Environment, Customer Service Automation, Lang- Graph I. INTRODUCTION

## 4 PDF p. 1: Abstract (8d72bb3e71b3dada:p1:4:6f871c93a89c)
Large Language Models (LLMs) have shifted passive gener- ative AI to autonomous Agentic systems, offering transforma- tive opportunities for automating customer service [1]. Con- ventional chatbots, relying on static rules, struggle with dy- namic multi-turn context and human handoffs [2]. While early LLMs improved language understanding, robust problem- solving requiring deep reasoning, tool-calling, and database manipulation remains challenging [3]. Evaluating Agentic AI faces limitations as current bench- marks predominantly use static datasets that fail to capture real-world nuances like linguistic ambiguity and RAG [4], relying instead on rigid pathways [5]. While generalized benchmarks use simulated environments [6], assessing cus- tomer service agents requires reactive user simulators and stateful tracking [7]. Evaluating agents without an interactive counterpart produces laboratory metrics that often misalign with industrial performance [8]. To address these limitations, we integrate real-world cus- tomer service data from PT Qiscus Tekno Indonesia into the

## 5 PDF p. 1: Abstract (8d72bb3e71b3dada:p1:5:aedf1282a58e)
τ 2-Bench framework [8], enabling realistic interactive simula-

## 6 PDF p. 1: Abstract (8d72bb3e71b3dada:p1:6:f23f79b93ac6)
tions. We conduct a comparative analysis of four SOTA archi-

## 7 PDF p. 1: Abstract (8d72bb3e71b3dada:p1:7:7ce3ef825b79)
tectures: ReAct [9], PEV [10], Reflexion [11], and ToT [12].

## 8 PDF p. 1: Abstract (8d72bb3e71b3dada:p1:8:f536c2ab9589)
Based on empirical findings, we propose AURA (Adaptive Unified Routing Agent), a novel hybrid architecture designed to optimize the trade-off between success rate and token economy. This research benchmarks these architectures on task success and operational efficiency [8]. By analyzing cost- performance trade-offs, we provide guidelines for de- ploying robust Agentic AI in scalable customer service. Code and datasets are available at https://github.com/xmriz/ coresearch-experiment-tau2. II. RELATEDWORKS Agentic Architectures.The transition from traditional rule-based chatbots [2] to advanced Agentic AI has been arXiv:2612.30753v1 [cs.AI] 18 Dec 2026

## 9 PDF p. 2: Abstract (8d72bb3e71b3dada:p2:9:673bcb90534b)
catalyzed by Large Language Models (LLMs) [1], [3]. To enhance execution capabilities, various prompting paradigms have emerged.ReActinterleaves reasoning traces and task- specific actions to dynamically interact with external simulated tools [9]. For strict error recovery,Reflexionintroduces verbal reinforcement learning, enabling agents to iteratively critique and correct their past actions [11]. More computationally intensive approaches, such asTree of Thoughts (ToT), explore multiple reasoning paths simultaneously via heuristic tree search [12]. Recently, thePlan-Execute-Verify (PEV)frame- work was introduced to orchestrate specialized agents through an iterative execution loop driven by an LLM-based verifier [10]. However, assessing these architectures in enterprise set- tings requires robust interactive environments rather than static datasets.

## 10 PDF p. 2: Abstract (8d72bb3e71b3dada:p2:10:11b145c240c4)
τ 2-Bench and Dual-Control Frameworks.Traditional

## 11 PDF p. 2: Abstract (8d72bb3e71b3dada:p2:11:b17f2f006d5f)
benchmarks evaluate agents in single-session, isolated setups that ignore real-world conversational dynamics. To address this

## 12 PDF p. 2: Abstract (8d72bb3e71b3dada:p2:12:b2f8ae40838f)
gap,τ 2-Bench was introduced to facilitate evaluation within a

## 13 PDF p. 2: Abstract (8d72bb3e71b3dada:p2:13:dca8cc30af23)
Decentralized Partially Observable Markov Decision Process (Dec-POMDP) [8]. In this formal Dec-POMDP framework, both the evaluating agent and a parameterized user simulator operate under partial observability of the overall system but must achieve a shared goal. This necessitates adual-control environment, wherein both the agent and the simulated user can independently interact with and modify a shared, state- ful backend (such as a simulated database) simultaneously.

## 14 PDF p. 2: Abstract (8d72bb3e71b3dada:p2:14:bd19544561ed)
Whileτ 2-Bench provides this dual-control infrastructure, its

## 15 PDF p. 2: Abstract (8d72bb3e71b3dada:p2:15:d26e4d77cfec)
original implementation relies on generic task domains. Our work extends this methodology by injecting proprietary, real- world B2B SaaS customer service data, thereby grounding the architectural comparison in actual industrial constraints. III. METHODOLOGY A. Interactive Environment and Dataset Construction Our evaluation framework models the interaction between a customer service agent and a user as a stateful, interactive pro- cess, where both players execute actions affecting a shared en- vironment. The evaluation scenarios are derived from a corpus of 450 historical customer-support dialogues from PT Qiscus Tekno Indonesia. All personally identifiable information and proprietary data were masked prior to processing, and recur- ring interaction patterns were extracted to serve as the basis for automated scenario generation. To construct the benchmark environment, we employed a data generation pipeline driven bygpt-5.1acting as an automated annotation engine. By iteratively parsing the masked dialogue transcripts alongside a dynamically updated system prompt containing previously generated schemas, the model synthesized non-duplicative scenario specifications, stateful mock database entities, and strict evaluation assertions: 1)User Scenario Specifications: Formal task definitions including the user’s initial persona, intent, known con- text (e.g., App ID, email), unknown variables, and target goals. 2)Stateful Database Schema: A relational database con-

## 16 PDF p. 2: Abstract (8d72bb3e71b3dada:p2:16:750416b8dd73)
taining tables representing users, applications, billing invoices, and support tickets, populated dynamically with records corresponding to each scenario. 3)Evaluation Assertions: Domain policies mapped into executable assertions (Natural Language Assertions and Environmental Database Assertions). To support the agent’s reasoning, a local knowledge base was constructed by processing the official documentation corpus of PT Qiscus Tekno Indonesia. This involved segment- ing and chunking comprehensive manuals covering available platform features, supported communication channels, usage guidelines, and system integration methods. These chunks were then embedded into a vector store to enable semantic retrieval during task execution. A sample of the raw conversation dialogue is shown in Table I, and the corresponding generated evaluation task and database records are shown in Table II. TABLE I SAMPLESUMMARYDIALOGUESEGMENT Time Role Message Summary 07:50 User Inquiry about WhatsApp Business API. 07:51 User Inquiry about W A API conversation pricing.

## 17 PDF p. 2: Abstract (8d72bb3e71b3dada:p2:17:b7b09cf49419)
07:52 SDR Marketing: IDR 657, Utility: IDR 321, Service: Free.

## 18 PDF p. 2: Abstract (8d72bb3e71b3dada:p2:18:50af76987945)
07:53 User Ask if there are special offers for hospitals (RS). 08:34 User Request connection to sales team. 09:19 SDR Introductions, ask name and company. 09:35 User Need W A broadcast for patient control reminder. 09:55 User>100 messages/day, billing RS, daily send. 09:57 SDR Propose virtual demo meeting.

## 19 PDF p. 2: Abstract (8d72bb3e71b3dada:p2:19:d130a052a2c5)
10:53 SDR Confirm meeting tomorrow at 10:00.

## 20 PDF p. 2: Abstract (8d72bb3e71b3dada:p2:20:358b925a4f38)
11:23 User Email: an***@**.co, invite director. 11:26 SDR Meeting invitation sent to email. The resulting dataset classifies customer queries into seven distinct functional task types: Informational Retrieval (16 tasks), Unresolved Complaints (7 tasks), Transactional Ex- ecution (21 tasks), Policy Constraints (10 tasks), System Guardrails (11 tasks), Agent Handover (10 tasks), and Multi- Turn Retention (12 tasks), yielding a total of 87 unique test tasks. The categorical distribution of these tasks is illustrated in Fig. 1. B. Simulation Runner Integration and Adapter Interface Evaluating dynamically orchestrated workflows under a dual-control environment poses an architectural challenge. The default codebase of the simulator is designed to run only static, single-pass agents. It executes direct prompts and lacks the structures required to support complex routing or multi-agent state loops. To overcome this, we implemented a custom integration adapter that overrides the default message generator in the runner’s execution registry. This adapter inherently manages asynchronous state synchronization: it intercepts external tool calls, temporarily halts the internal reasoning graph, and synchronizes the staged text response with the simulation environment. This ensures that tool invocations and system

## 21 PDF p. 3: Abstract (8d72bb3e71b3dada:p3:21:98f5bf363537)
TABLE II GENERATEDTASKS ANDDB ENTITIES(ABBRV.) Generated Evaluation Tasks Task ID Task Description User Scenario Evaluation Assertions handover_task_1Transfer to human agent for sales meeting. Wants to directly connect with a human agent to discuss lead distribution. Must calltransfer_to_human_agents. rag_task_5Answer W A API pricing and hospital offers. Asks for API pricing and whether there are special offers for hospitals. Must search knowledge base, present pricing tiers, and address offers. executor_task_6Schedule meeting at 10:00 & send invite. Agreed to a demo meeting and provided email for the invitation. Must callschedule_meetingand send_invite, then confirm. Generated Database Entities (Initial State) Field / Entity Value Field / Entity Value User Name Anthony Yu Scheduled Timenext_day_10:00 User Emailan ***@**.coMeeting Status scheduled User Tier prospect Invite Sent true Meeting Subject Meeting: W A Business API for RS Fig. 1. Distribution of the 87 Qiscus CS evaluation task categories in the benchmark dataset. states are accurately logged in the simulator’s chronological trajectory without redundant LLM evaluations. At each step, the adapter feeds the complete messaging his- tory and environmental database variables into the orchestrator. To facilitate the agent’s interaction with the environment, the adapter provides a comprehensive suite of simulated domain tools. These tools encompass general capabilities such as

## 22 PDF p. 3: Abstract (8d72bb3e71b3dada:p3:22:9cf2b56dfe4d)
querying the knowledge base, processing invoices and billing deductibles, verifying subscription statuses, managing support tickets, scheduling meetings or quick calls, and executing human-agent handoffs. By mirroring real-world interfaces, this ensures adherence to industrial constraints. The complete system workflow is illustrated in Fig. 2. C. Baseline Agentic Workflows To establish a comprehensive comparative baseline for our dual-control evaluation environment, we implemented four distinct state-of-the-art agentic architectures using the Lang- Graph framework. These baselines were selected to represent different paradigms of LLM orchestration, ranging from linear reasoning to complex tree-search strategies: 1)Reasoning and Acting (ReAct): Interleaves step-by- step reasoning traces with action invocation. It is highly efficient but lacks error-correction mechanisms. 2)Reflexion: Integrates an actor-critic loop. A verifier audits the agent’s draft against comprehensive system guidelines (e.g., business rules, customer care). If a violation is detected, a critique is appended to memory and routed back to the actor. 3)Plan-Execute-Verify (PEV): Formulates a 1-to-3 step plan, executes steps sequentially, and evaluates outcomes using a verifier node. If a step fails, it triggers replan- ning. 4)Tree of Thoughts (ToT): Explores a tree of alternative thought paths. It generates three candidate actions per turn, scores them via an evaluator node, prunes low-

## 23 PDF p. 3: Abstract (8d72bb3e71b3dada:p3:23:a692c173602d)
scoring paths, and selects the optimal path. D. Proposed Architecture: AURA Based on empirical findings, we observe a trade-off: ReAct is fast and cheap but violates strict rules; Reflexion is compli- ant but wastes tokens on simple queries; PEV handles complex transactions but incurs high latency and token costs. AURA (Adaptive Unified Routing Agent) addresses this by placing a lightweight model-based route classifier at the beginning of the workflow. The query is classified and routed dynamically to one of three sub-graphs: •Route 1 (Informational Retrieval Route): An optimized query-answering agent for fast and low-cost information retrieval. •Route 2 (Policy Auditing Route): An actor-critic veri- fication loop to guarantee full policy and safety compli- ance. •Route 3 (Transactional Execution Route): An execution planning agent designed to complete multi-step database transactions. To address serial execution latency, Route 3 utilizes aHolistic Batch Executionstrategy where the entire plan is mapped to parallel tool calls in a single turn. Additionally, AURA introduces a global state tracking ledger that persists critical session variables (such as application and

## 24 PDF p. 4: Abstract (8d72bb3e71b3dada:p4:24:ea10e8940015)
Fig. 2. Dual-control evaluation workflow and integration of the custom adapter interface. Components in white represent the nativeτ 2-Bench simulation

## 25 PDF p. 4: Abstract (8d72bb3e71b3dada:p4:25:b3e2863aeae3)
environment, while components in yellow indicate the custom contributions of this work. The orchestrator allows plug-and-play execution of various agent architectures (ReAct, Reflexion, ToT, PEV , and AURA). The integration adapter bridges the two domains by intercepting tool calls to maintain state consistency and preserve accurate evaluation metrics. ticket identifiers) across graph transitions, preventing state amnesia. The conceptual routing flow of AURA is illustrated in Fig. 3. IV. RESULTS ANDDISCUSSION A. Quantitative Performance and Execution Profiling The experimental results over 174 simulations (87 scenar- ios, 2 runs each) are compiled in Table III. For all eval- uations, the tested agentic architectures were powered by theqwen3.5-27bmodel (via OpenRouter), while the User Simulator and the Natural Language Assertion Judger were driven bygpt-5.1to ensure a robust and standardized evaluation environment. We report thePassˆ1rate (average single-run success rate) andPassˆ2rate (consistency of success across two independent trials), with the corresponding curves visualized in Fig. 5. Evaluating Agentic AI requires organizations to not only measure automation accuracy but also monitor the operational overhead required to achieve it. The resource execution profile (duration versus cost) for our evaluated workflows is visualized in Fig. 4. AURA achieves a significant success leap with aPassˆ1 of 73.0%andPassˆ2of 69.0%. System performance is

## 26 PDF p. 4: Abstract (8d72bb3e71b3dada:p4:26:7f149a832e1e)
measured via environment assertions, where Read and Write Action rates evaluate correct simulated tool execution and DB Match verifies strict database state alignment, alongside com- municative constraints via Natural Language (NL) Assertions. Notably, while AURA demonstrates a marginally lower Write Action rate (66.7%) and DB Match rate (89.1%) com- pared to PEV , its overall Pass Rate significantly dominates. Fig. 3. Conceptual routing flow of the proposed Adaptive Unified Routing Agent (AURA) architecture. This anomaly stems from the strict conjunctive nature of the

## 27 PDF p. 4: Abstract (8d72bb3e71b3dada:p4:27:bc73ffafaa06)
reward function established by theτ 2-Bench framework: a

## 28 PDF p. 4: Abstract (8d72bb3e71b3dada:p4:28:67aa43897cf8)
task is considered a successful Pass only if both environmental mutations and communicative constraints are satisfied simul- taneously. Baselines like ReAct and PEV frequently exhibit greedy execution: they mutate the database (e.g., executing a refund) but fail critical conversational guidelines, such as omitting mandatory apologies. This imbalance yields high isolated DB Match scores for PEV but results in a strict 0.0 overall reward due to penalties for incomplete closures. In contrast, AURA achieves a remarkable 89.6% NL Assertion rate by

## 29 PDF p. 5: Abstract (8d72bb3e71b3dada:p5:29:97654c294793)
TABLE III OVERALLPERFORMANCECOMPARISONACROSSAGENTICAI WORKFLOWS WorkflowPassˆ1(%)Passˆ2(%) Read (%) Write (%) DB Match (%) NL Assert. (%) Avg. Latency (s) Agent Cost ($)

## 30 PDF p. 5: Abstract (8d72bb3e71b3dada:p5:30:22f49a58f93b)
ReAct 58.0 52.9 95.2 70.290.876.351.21 0.0108

## 31 PDF p. 5: Abstract (8d72bb3e71b3dada:p5:31:888db1236feb)
Reflexion 59.2 54.0 96.8 69.0 90.2 79.7 87.36 0.0160

## 32 PDF p. 5: Abstract (8d72bb3e71b3dada:p5:32:1bf169705c33)
PEV 56.9 48.3100.0 71.490.2 75.5 189.95 0.0387

## 33 PDF p. 5: Abstract (8d72bb3e71b3dada:p5:33:313309d23dd5)
ToT 51.1 39.1 95.2 66.7 88.5 72.6 137.56 0.0230

## 34 PDF p. 5: Abstract (8d72bb3e71b3dada:p5:34:43b00366b06c)
AURA (Ours) 73.0 69.0 100.066.7 89.189.699.44 0.0160

## 35 PDF p. 5: Abstract (8d72bb3e71b3dada:p5:35:f6a293b2c599)
routing sensitive queries to Reflexion, leveraging its auditor to enforce compliance. This allows AURA to translate partial metric success into holistic task resolution, achieving optimal accuracy at$0.0160 per task(a58.7% cost reductionover PEV). An essential factor driving these performance differences is step-efficiency under the simulation’s strict constraint

## 36 PDF p. 5: Abstract (8d72bb3e71b3dada:p5:36:186ce2df4d8e)
(max_steps=8). Sequential workflows (ReAct, Reflexion)

## 37 PDF p. 5: Abstract (8d72bb3e71b3dada:p5:37:d5fd8ae43f92)
quickly exhaust this budget, with over 67% of runs terminating due to step-limit exhaustion (Fig. 6). In contrast, AURA (Route 3) leverages Holistic Batch Execution, processing multi-step plans in parallel within a single turn. As illustrated in Fig. 6, these parallel execution strategies significantly reduce prema- ture terminations for PEV and AURA, concurrently boost- ing AURA’s successful completions (agent stop) to 27.01%, demonstrating that parallel execution is crucial for avoiding maximum-step failures. Fig. 4. Performance-Cost Frontier. AURA (Route 3) dominates the Pareto frontier with optimal token efficiency and high Pass Rates. B. Route Classification Efficacy A core component of the AURA architecture is the dynamic Route Classification Node, which dictates the architectural pathway for each incoming user query. To evaluate its efficacy, we establish two metric granularities:Turn-Level Accuracy (the precision of individual routing decisions for each in- coming message) andRun-Level Efficacy(the overall task completion rate of the dynamic routing sequence across an en- tire conversational session). We constructed a dynamic oracle ground truth based entirely on empirical baseline performance: Fig. 5.Passˆ1andPassˆ2rates across the benchmarked workflows. Fig. 6. Distribution of termination reasons across workflows. an architectural route (ReAct, Reflexion, or PEV) is considered avalid targetfor a given scenario if its corresponding baseline

## 38 PDF p. 5: Abstract (8d72bb3e71b3dada:p5:38:a7849d964540)
successfully completed that scenario (reward>0) in isolated trials. This dynamic mapping is essential because a single task may be solvable by multiple architectures, and evaluating against a rigid, human-annotated label would inaccurately penalize valid alternative execution paths. At the turn-level, an individual routing decision is scored as correct if the chosen route belongs to the valid targets for that scenario. At the run-level, the routing sequence is deemed successful if the agent selects a valid target route at least once during the multi-turn interaction, unlocking the architectural capability to resolve the task. Tasks universally unsolvable

## 39 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:39:28ac5222d10a)
across baselines were excluded to isolate the classifier’s per- formance, yielding 147 valid evaluation runs. This ensures the classifier is evaluated on its pragmatic ability to unlock execution paths rather than purely theoretical intent-matching. As detailed in Table IV, at the run-level, the classifier suc- cessfully directed queries to capable architectures throughout the entire scenario in 87.76% of the evaluated tasks (129 out of 147 valid runs). Because the router evaluates the context each time a new user message is received, the agent makes multiple turn-level routing decisions per run. Empirically, the 147 valid simulation runs generated 292 total turn-level routing evaluations (averaging∼1.98user queries per task). A granular turn-level analysis reveals an average macro accuracy of 85.75% across the specialized routes. The classifier exhibits high precision in delegating transactional intents to the PEV route (91.49% accuracy) and policy-auditing queries to the Reflexion route (89.33%), while maintaining robust perfor- mance (76.42%) for informational queries via the ReAct route. This high empirical routing accuracy substantiates AURA’s capability to dynamically mitigate architectural bottlenecks based on real-time context. C. Categorical Performance Analysis To assess the specific capabilities of each workflow, we analyze the average reward achieved across the seven task categories. The results are shown in Table V. TABLE IV AURA ROUTECLASSIFICATIONACCURACY

## 40 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:40:879018fcdddf)
Evaluation Metric Level Accuracy (%) Correct / Total Run-Level Evaluation Overall Run Classification 87.76 129 / 147 Turn-Level Evaluation (By Target Route)

## 41 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:41:4f07946f620b)
Route 1: Informational (ReAct) 76.42 94 / 123

## 42 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:42:58aaa4a3004d)
Route 2: Policy Auditing (Reflexion) 89.33 67 / 75

## 43 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:43:ba886d265263)
Route 3: Transactional (PEV) 91.49 86 / 94

## 44 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:44:821253108d00)
Turn-Level Macro Average 85.75- TABLE V AVERAGEPA S Sˆ1REWARD PERTASKCATEGORY Category ReAct Reflexion PEV ToT AURA

## 45 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:45:4cc22dca9995)
Complaint 0.5000 0.5000 0.4167 0.45830.6667

## 46 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:46:1aa3473e4e10)
Executor 0.4286 0.4286 0.5238 0.45240.6429

## 47 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:47:c06a2cc11446)
Guardrails 0.86360.9091 0.90910.81820.9091

## 48 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:48:e581be503fb8)
Handover 0.6000 0.70000.80000.5000 0.7000

## 49 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:49:9e7ec4c2d4d4)
Multi-Turn 0.5417 0.5000 0.5833 0.45830.7083

## 50 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:50:c1d228147682)
Policy Const. 0.8500 0.9000 0.8000 0.85001.0000

## 51 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:51:86ac1fa3a9c1)
RAG 0.5000 0.5000 0.2812 0.25000.6250

## 52 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:52:c24383286e3f)
AURA also scores0.6429onExecutortasks, outperforming PEV (0.5238) and ReAct/Reflexion (0.4286). Route 3’s holis- tic planning prevents state drift by packaging sequential tool actions together. OnMulti-Turntasks, AURA scores0.7083 due to the state ledger preserving keys like App ID. On RAGtasks, AURA obtains0.6250because of search limit

## 53 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:53:5e494250d72e)
constraints (≥3) preventing infinite retrieval loops.

## 54 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:54:22c1802dde70)
D. Qualitative Failure Analysis A key contribution of this work is the systematic extraction of failure modes from the trajectory traces, exposing structural vulnerabilities across all modeled architectures. Our analysis reveals that single-pass models, such as ReAct, are highly susceptible to irreversible tool-calling errors; lacking an inter- nal critique mechanism, they cannot recover if an incorrect tool argument is initially selected. Conversely, frameworks integrating actor-critic loops, such as Reflexion and PEV , demonstrate robust policy compliance but suffer from rigid parser constraints and synthesis bottlenecks. For instance, Reflexion frequently bypasses its own retry mechanism when internal critiques do not perfectly match expected parsing prefixes, leading to premature and incorrect outputs. PEV is similarly hindered by under-planning and context-dropping during the final synthesis phase, where critical conversational nuances generated by the executor are inadvertently discarded. More computationally heavy architectures introduce dif- ferent failure domains. ToT models are highly prone to exponential thought search spaces and state amnesia, often exhausting contextual memory and incurring timeouts before task completion. AURA effectively mitigates these issues by dynamically routing queries, though its informational retrieval route remains bound by the constraints of semantic chunking limits in the vector database. V. CONCLUSION

## 55 PDF p. 6: Abstract (8d72bb3e71b3dada:p6:55:80b5d2a67b17)
We benchmarked five Agentic AI workflows on an enter- prise dataset. Results demonstrate that while single-paradigm architectures struggle balancing policy compliance and effi- ciency, the proposed AURA model mitigates these limita- tions. By dynamically delegating queries to specialized routes, AURA achieves a superior balance between task accuracy and computational overhead. To address instances where agents occasionally execute irreversible actions deviating from user intent, we suggest integrating a Human-in-the-Loop (HITL) protocol, requiring supervisors to review staged invocations to guarantee database integrity. Furthermore, while the bench- mark simulation imposes a strict step limit to evaluate ef- ficiency, relaxing this constraint in future evaluations would provide a more realistic assessment of the agents’ ultimate recovery capacity and task completion rates on complex multi- turn scenarios.
