# Polyphonic Agents: Scaling Multi-Agent Automated Discovery with Directive Divergence and Selective Convergence

Authors: Yihong Tang; Guilong Li; Chunwei Yang; Fengjie Liang; Junlin He; Ao Qu; Weipeng Deng; Dingyi Zhuang; Zihan Wang; Chuanyang Jin; Haolun Wu; Tong Nie; Sicong Jiang; Yu Tang; Bang Liu; Lijun Sun; Issam H. Laradji; Spandana Gella
Source: https://manualmechanic.invalid/local-source/4c0859d8b280edd88d0cef0372a3eb130efe2d84ab9bf03eeb308a16d5638ef1
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (4c0859d8b280edd8:p1:1:a2ba4b241ac7)
Polyphonic Agents: Scaling Multi-Agent Automated Discovery with Directive Divergence and Selective Convergence

## 2 PDF p. 1: Abstract (4c0859d8b280edd8:p1:2:2c8ae007e9de)
Yihong Tang1,2,3,ã,/envel⌢pe-square,Guilong Li 4,ã,Chunwei Yang 5,ã,Fengjie Liang 4,ã,Junlin He 4,ã,Ao Qu 6,

## 3 PDF p. 1: Abstract (4c0859d8b280edd8:p1:3:993daae7b6d7)
Weipeng Deng7,Dingyi Zhuang 6,Zihan Wang 1,2,3,Chuanyang Jin 8,Haolun Wu 2,9,Tong Nie 4,

## 4 PDF p. 1: Abstract (4c0859d8b280edd8:p1:4:8ed92c838f3f)
Sicong Jiang1,Yu Tang 1,Bang Liu 2,10,/envel⌢pe-square,Lijun Sun 1,/envel⌢pe-square,Issam H. Laradji 3,11,/envel⌢pe-square,Spandana Gella 1,2,3,/envel⌢pe-square

## 5 PDF p. 1: Abstract (4c0859d8b280edd8:p1:5:b759c7b5aecb)
1McGill University, 2Mila – Quebec AI Institute, 3ServiceNow AI Research, 4The Hong Kong Polytechnic University, 5City University of Hong Kong, 6Massachusetts Institute of Technology, 7The University of Hong Kong, 8Johns Hopkins University, 9Stanford University, 10Université de Montréal, 11University of British Columbia Many LLM agent frameworks for automated discovery have emerged recently. They usually bundle single- agent search and multi-agent orchestration designs into one system. Which component drives their gains remains underexplored. To study this, we buildAgent Stave, an extensible and composable infrastructure that fairly evaluates these methods. It faithfully ingests task environments, single-agent search, and multi-agent orchestration methods from their source code, and then composes these designs and evaluates them under identical settings. We find that existing multi-agent methods do not consistently outperform their single-agent counterparts. Agents sharing progress without maintaining distinct search directions tend to converge early, while pruning agents by score can discard promising solutions that these agents are still developing. We proposePolyphonic Agents, where a hierarchy of orchestrators coordinates parallel agent tracks in separate workspaces. Each track has its own orchestrator and searches in isolation along an assigned direction (directive

## 6 PDF p. 1: Abstract (4c0859d8b280edd8:p1:6:d28a7521096f)
divergence). At scheduled migrations, each track’s orchestrator decides whether to ignore, combine, or adopt candidates from other tracks (selective convergence). Polyphonic Agents achieve 906 cycles on Anthropic’s kernel task and 99.1% density on polyomino packing, the best reported results to date, and outperform existing methods on eight diverse FrontierCS and FrontierOR tasks. Our analysis shows that agents combine strengths from migrated candidates while following their assigned directions, and a small-budget run can further indicate whether a task benefits from additional agent tracks. These insights provide practical value for real-world automated discovery within constrained budgets. ãEqual contribution /envel⌢pe-squareCorresponding authors /githubgithub.com/ServiceNow/Polyphonic-Agents 3M 10M 100M 1B Observed tokens (log scale) 900 1,000 1,100 1,200 1,300 1,400Cycles EvoX 1,033.5

## 7 PDF p. 1: Abstract (4c0859d8b280edd8:p1:7:dff99bfa389d)
90 92 94 96 98 100

## 8 PDF p. 1: Abstract (4c0859d8b280edd8:p1:8:819d805edfae)
Mean density (%) GPT-6 Astra (low) Opus 5.5 (high) Sonnet 5.5 (max) Polyphonic Agents Sonnet 5.5 (high) 94.83 97.17 98.43 99.08 pack no overlap

## 9 PDF p. 1: Abstract (4c0859d8b280edd8:p1:9:5e19c53da9f4)
30 of the 155 polyominoes density 1,480 / (71 × 21) = 99.3%

## 10 PDF p. 1: Abstract (4c0859d8b280edd8:p1:10:95de0fec5c2b)
a Anthropic’s performance take-home (kernel task) b FrontierCS 0: polyomino packing 1,039 SLA, Opus 4.8

## 11 PDF p. 1: Abstract (4c0859d8b280edd8:p1:11:ae92b4ec5fdd)
1,103 CORAL, Opus 4.6, 4 agents

## 12 PDF p. 1: Abstract (4c0859d8b280edd8:p1:12:b384e5f8cba3)
1,112 SLA, GPT-5.5 1,363 Opus 4.5 995 SwarmResearch 966 CORAL 906 Polyphonic Agents (ours) 904 cycles, best reported to date lower is better higher is better

## 13 PDF p. 1: Abstract (4c0859d8b280edd8:p1:13:d570e7fa7972)
Figure 1Polyphonic Agents set the best reported results on two challenges. (a) Anthropic’s kernel task (Codex, gpt-6.1-sol):

## 14 PDF p. 1: Abstract (4c0859d8b280edd8:p1:14:7bcc2da54bc5)
906 cycles. (b) Polyomino packing (Claude Code, Claude Sonnet 5.5): polyominoes are packed without overlap into the smallest rectangle, reaching 99.1% mean density on the official instances. arXiv:2612.30761v1 [cs.AI] 18 Dec 2026

## 15 PDF p. 2: Abstract (4c0859d8b280edd8:p2:15:33221ce1dfe3)
1 Introduction LLM-driven automated discovery has recently drawn wide attention. These methods usually build on iterative

## 16 PDF p. 2: Abstract (4c0859d8b280edd8:p2:16:0bab023f2301)
search (Romera-Paredes et al., 2024; Novikov et al., 2025; Jiang et al., 2025; Nam et al., 2025), where an LLM agent

## 17 PDF p. 2: Abstract (4c0859d8b280edd8:p2:17:2a915276fc65)
proposes acandidatesolution, scores it with an evaluator, and uses that feedback to propose a better one. Frameworks for automated discovery operate at two levels: single-agent search and multi-agent orchestration. Some improve how a single agent searches and acts (Lange et al., 2026; Liu et al., 2026a; Yang et al., 2026). Others coordinate multiple agents through a shared workspace, a central orchestrator, or parallel branches ( Qu et al., 2026; Virk et al., 2026; Park et al., 2026; Cai et al., 2026; Tan et al., 2026). Most frameworks bundle changes at both levels and use different models and budgets (Oved et al., 2026). When a system improves a result, it remains unclear whether the gain comes from single-agent search, multi-agent orchestration, or extra computation. To study this question, we buildAgent Stave, an extensible and composable infrastructure. It separates discovery frame- works into three layers: task environments, single-agent search, and multi-agent orchestration. Agent Stave describes each search method by three modules: Context, Proposal, and Loop. This abstraction captures what information an agent sees, how it generates candidates, and how it updates state across iterations. Fair comparison relies on preserving the original behavior of each method. To this end, a coding agent wraps the source code of each method in a command line interface (Yang et al., 2026) and describes the method by these layers and modules. Agent Stave therefore ingests

## 18 PDF p. 2: Abstract (4c0859d8b280edd8:p2:18:a86457720a28)
methods faithfully, and ingested methods perform on par with their original implementations (Section 3). Modules can then be composed across methods under a unified architecture. Using Agent Stave, we find two patterns under a constrained token budget. For single-agent search, simple de- signs that get more evaluations match or outperform complex search designs on most tasks we study (Section 3.1). Across tasks, higher scores are positively associated with more evaluation signals. For multi-agent orchestration, existing methods do not consistently outperform their single-agent counterparts (Section 3.2). When agents share a workspace (Qu et al., 2026) or follow a central orchestrator (Virk et al., 2026), they are drawn to the leading direction and tend to converge early. When systems select across parallel agents solely by score (Cai et al., 2026; Tan et al., 2026), they can discard promising developing solutions from other agents. Island models ( Romera-Paredes et al., 2024; Lange et al., 2026) transfer and replace candidates by mechanical rules, which can overwrite what each population is developing. Given these challenges, we proposePolyphonic Agents, a multi-agent orchestration method for automated discovery. A hierarchy oforchestratorscoordinates parallel agent tracks in isolated workspaces. Each agent track has an orchestrator and runs Monophonic Agent, a lightweight search method with simplified designs for all modules (Section 3.1).

## 19 PDF p. 2: Abstract (4c0859d8b280edd8:p2:19:c57b0e359f17)
Polyphonic Agents introduce two mechanisms. Underdirective divergence, orchestrators assign each agent track a distinctdirectionat the start. A direction states a core solution strategy in natural language. Each agent track searches in isolation along its direction throughout the run. Underselective convergence, agent tracks periodically share their best candidates, and each track’s orchestrator decides whether to ignore, combine, or adopt candidates from other tracks based on its direction, combining strengths while keeping each track on its own direction. Polyphonic Agents reach a mean of 906 cycles on Anthropic’s kernel task and 99.1% mean density on polyomino pack-

## 20 PDF p. 2: Abstract (4c0859d8b280edd8:p2:20:70716028631e)
ing (Figure 1). Both are the best reported results to date. Under the same model and token budget, Polyphonic Agents

## 21 PDF p. 2: Abstract (4c0859d8b280edd8:p2:21:15c405587e73)
also outperform all existing methods on eight diverse FrontierCS (Mang et al., 2025) and FrontierOR (Kong et al., 2026) tasks. To summarize, our contributions are: • We build Agent Stave, an extensible and composable infrastructure that faithfully ingests task environments and methods from source code for controlled evaluation. We find that simple designs that obtain more evaluation signals match or outperform complex search designs on most tasks under a constrained budget, and existing multi-agent methods do not consistently outperform their single-agent counterparts. • We propose Polyphonic Agents, a multi-agent orchestration method for automated discovery with LLM agents. Through directive divergence and selective convergence, parallel agent tracks search in isolation along assigned directions and selectively ignore, combine, or adopt migrant candidates. • We show that assigned directions lead agent tracks to distinct approaches and that agent tracks combine strengths from migrated candidates while following their directions. A small-budget run can also indicate whether a task benefits from more agent tracks, which helps decide how many agent tracks to run within a constrained budget.

## 22 PDF p. 3: Abstract (4c0859d8b280edd8:p3:22:a3156e6b41de)
2 Related Work LLM agents for automated discovery.Existing methods operate at two levels: single-agent search and multi- agent orchestration. Single-agent search methods explore candidates in different ways. Some evolve programs or

## 23 PDF p. 3: Abstract (4c0859d8b280edd8:p3:23:a6f9aeeb9ab6)
heuristics across populations ( Romera-Paredes et al., 2024; Novikov et al., 2025; Lange et al., 2026; Liu et al., 2024;

## 24 PDF p. 3: Abstract (4c0859d8b280edd8:p3:24:8d8c8cce15d0)
Ye et al., 2024), or evolve the search strategy itself (Liu et al., 2026a). Others search over trees of candidates or hy- potheses (Jiang et al., 2025; Chi et al., 2024; Jin et al., 2026a), iteratively refine a single candidate (Nam et al., 2025), or merge candidates in a graph ( He et al., 2026). General multi-agent frameworks assign agents distinct roles in a fixed workflow (Li et al., 2023; Hong et al., 2024). Multi-agent orchestration methods differ in how agents share progress. Agents share one workspace in CORAL (Qu et al., 2026) and pool experience in GEA (Weng et al., 2026). A central agent selects parents or assigns experiments in Stateless Language Agents (Zhang et al., 2026) and SwarmRe- search (Virk et al., 2026). SwarmResearch also reports that agents in a shared workspace converge on one approach. Fork-and-Flush (Cai et al., 2026) continues from the best branch and discards the others. A team restarts from its best candidate in Tan et al. (2026). In Park et al. (2026), each agent claims a distinct approach in a shared directory and adopts a peer’s approach after a better result. Their analysis models herding onto a few approaches. Infrastructure for automated discovery with LLM agents.Platforms such as SkyDiscover ( Liu et al., 2026b), RSIHub (Wang et al., 2026), and FlashRSI (Jin et al., 2026b) integrate multiple methods for automated discovery into a single codebase. However, they either reimplement each method with custom code or call its source code as a

## 25 PDF p. 3: Abstract (4c0859d8b280edd8:p3:25:6da62f58d0fb)
black box. Reimplementation can alter original behavior, while calling a black box prevents composing components across methods. They also bound runs by iterations, generations, or custom units, making comparisons across methods uneven. Recent studies highlight the need for fairer evaluation protocols, such as running unmodified upstream code and counting tokens for every agent role (Zhang et al., 2026), or comparing methods under equal token budgets (Oved et al., 2026). Following these protocols, Agent Stave runs the source code of each method and enforces a shared budget across all agents. Each search method is described by three modules that can be composed across methods. Agent Stave is also extensible, so users can ingest new task environments and methods and verify them against their original implementations. Diversity and migration in population-based search.Population-based search balances sharing can- didates against keeping searches diverse. Evolutionary island models replace local candidates under fixed rules (Tanese, 1989; Whitley et al., 1999), and dense communication in multi-agent LLM systems drives ideas to converge (Chen et al., 2026; Li et al., 2024). Quality diversity methods maintain diverse solutions through predefined descriptors and an archive ( Mouret & Clune, 2015; Lehman & Stanley, 2011; Bradley et al., 2024). In Polyphonic Agents, agent tracks differ through assigned directions in natural language. At scheduled migrations, each agent

## 26 PDF p. 3: Abstract (4c0859d8b280edd8:p3:26:9db9c68233b3)
track’s orchestrator evaluates each migrant candidate and decides whether to ignore, combine, or adopt it. The agent track then keeps its assigned direction throughout the run. 3 Agent Stave: An Extensible and Composable Infrastructure

## 27 PDF p. 3: Abstract (4c0859d8b280edd8:p3:27:b635cae76368)
Agent Stave is an infrastructure organized intolayers,execution, andruntime(Figure 2).

## 28 PDF p. 3: Abstract (4c0859d8b280edd8:p3:28:e6793bb17da5)
Layers.Agent Stave has three layers: multi-agent orchestration, single-agent search, and a task environment. Multi- agent orchestration organizes how several agents work together, single-agent search improves a candidate over rounds, and the task environment defines the problem and its evaluator. Each single-agent search method has three modules: Context(what the agent sees),Proposal(how it proposes candidates), andLoop(how rounds are organized). This abstraction accommodates diverse single-agent search designs. Following CLI-Anything (Yang et al., 2026), a coding agent such as Claude Code or Codex ingests each method by wrapping its source code in a command line interface (CLI) and connecting it to our common task interface and orchestration protocol (Appendix A.5). For single-agent search, the coding agent also records which source files and prompts implement each module. Task environments are ingested through format plug-ins or a coding agent that wraps the original evaluator. Eachingestedlayer runs its source code and passes automated tests and replay checks against the source. Across three methods on two tasks, ingested runs score within 3.3% ofnativeruns using the original setup (Appendix A.5), confirming that ingestion preserves native behavior. New methods and task environments can be ingested through the same workflow, making Agent Staveextensible. Execution.Each run executes a single-agent search method on a task environment, optionally under a multi-agent

## 29 PDF p. 4: Abstract (4c0859d8b280edd8:p4:29:429c1745a44c)
Layers Execution Runtime orchestration framework e.g., CORAL, Fork-and-Flush search framework e.g., EvoX task source e.g., Harbor orchestration method orchestrators: LLMs or rules search method Context Proposal Loop task environment evaluator held-out test assignment starting candidate · budget · instructionworker 1 ... W candidate score · feedback event log replay · fork lifecycle pause · resume · fork budget every agent tokens cost time evaluations ingest ingest ingest actions model calls evaluations

## 30 PDF p. 4: Abstract (4c0859d8b280edd8:p4:30:f6a673fd37c1)
Figure 2Architecture of Agent Stave.Layers(left): a coding agent wraps the source code of each method in a command line

## 31 PDF p. 4: Abstract (4c0859d8b280edd8:p4:31:b1dfc40978e7)
interface and describes the method by layers and modules, and ingests each task environment through a similar process.Execution (middle): the orchestration method starts assignments on W workers running the search method, and the task environment evaluates their candidates.Runtime(right): logs every action of the execution, enforces a shared budget across all agents, and can pause, resume, or fork a run. orchestration method. When used, the multi-agent orchestration method receives evaluated candidates and their scores from each single-agent search run. Between search rounds, it coordinates these runs via a standardized interface by specifying inputs such as initial or shared candidates, budgets, and instructions. This interface separates the two layers from each other’s internal code. As a result, any ingested multi-agent orchestration method can coordinate any ingested single-agent search method. Within single-agent search, each of the three modules can also be replaced independently. This design makes methods in Agent Stavecomposable. Experiments can therefore vary a single layer or module while holding all others constant, allowing us to attribute score differences directly to that change. Runtime.Every run records its resource usage against a budget shared by all its agents, measured in evaluations, tokens, costs, or time (Appendix A.7). This ensures that methods of any structure are compared under the same budget.

## 32 PDF p. 4: Abstract (4c0859d8b280edd8:p4:32:c30acba3f70f)
The runtime also logs every action and evaluation and can fork a new run from this log. Runs that differ only in a later setting can then share earlier search rounds and start from identical histories.

## 33 PDF p. 4: 3.1 Module Ablation of Single-Agent Search (4c0859d8b280edd8:p4:33:2c5b23234e49)
3.1 Module Ablation of Single-Agent Search Recent frameworks attribute their gains to specific designs in single-agent search, such as notes, skills, shared directories, and reflection. To test the impact of these designs, we replace one module of CORAL or SwarmResearch at a time with a lightweight version (Appendix A.3). In these lightweight versions, Context provides only the task description, the parent candidate with its evaluation feedback, and short summaries of earlier candidates. Proposal makes a fresh LLM agent call to improve the parent candidate. Loop then evaluates the new candidate and selects the next parent from the top-scoring candidates. We defineMonophonic Agentas the single-agent search method in which all three modules use these lightweight versions. On cs45, a graph partitioning task from FrontierCS, replacing any single module changes the mean score by at most 0.023, while Monophonic Agent reaches 0.464 and outperforms both

## 34 PDF p. 4: 3.1 Module Ablation of Single-Agent Search (4c0859d8b280edd8:p4:34:79d2fd91e6c8)
full methods (Figure 10a, b). On this task, the added components therefore contribute little on their own. Heavier

## 35 PDF p. 4: 3.1 Module Ablation of Single-Agent Search (4c0859d8b280edd8:p4:35:83d8787de024)
single-agent search methods spend more tokens per candidate. Across four methods and nine tasks, however, run

## 36 PDF p. 4: 3.1 Module Ablation of Single-Agent Search (4c0859d8b280edd8:p4:36:741e7c1ec13d)
scores are positively associated with the number of evaluated candidates (rank correlation 0.35, Figure 10c). Under

## 37 PDF p. 4: 3.1 Module Ablation of Single-Agent Search (4c0859d8b280edd8:p4:37:0b57694e371f)
a constrained token budget, Monophonic Agent evaluates more candidates. Across the nine tasks, it matches or outperforms the best existing method on six and stays within 2% on the other three (Tables 1 and 2).

## 38 PDF p. 4: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p4:38:234e107372d7)
3.2 Multi-Agent Orchestration Multi-agent orchestration lacks consistent gains.To test whether existing multi-agent orchestration methods outperform their single-agent search counterparts, we keep the underlying single-agent search method fixed and vary the number of agents (Appendix D.2). Specifically, we compare three-agent CORAL against single-agent CORAL, and Fork-and-Flush over four Monophonic Agents against the Monophonic Agent alone. Three CORAL agents change the

## 39 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:39:5050149e0934)
a Adding agents b Selection discards the progress of other forks c Sharing pulls agents to one candidate CORAL Fork-and-Flush cs0 cs45 cs46 −50% 0 +50% Gain over one agent Fork-and-Flush 0.495 0.500 0.505 edge sweeps, union order next round starts here raster contours, edge refinement finer join grid smoothed contour 0 4M 8M 12M Tokens per fork CORAL Shared workspace notes, candidates agent 1own agent 2own agent 3own After 2% of the budget, all build on agent 1's candidate Builds on the candidate of agent 1 agent 2 agent 3 1M 10M 100M Tokens (log scale)

## 40 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:40:63f49734d783)
Figure 3(a) On three tasks, adding agents helps on some and hurts on others ( ±: standard deviation). (b) Fork-and-Flush keeps

## 41 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:41:857e041e00f1)
the best fork and discards the different changes of the others. (c) In a shared workspace, all CORAL agents build on one candidate after 2% of the budget, and the other approaches stop developing.

## 42 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:42:57070cb0263b)
score by −39% to +31% across eight tasks, and Fork-and-Flush by −14% to +13% (Figure 3a, Table 1). Thus, these

## 43 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:43:3398ee6023e4)
multi-agent orchestration methods do not consistently outperform their single-agent counterparts. Continuous sharing causes early convergence.When agents share candidates continuously or receive parents from a central orchestrator, one leading candidate quickly dominates the entire team. Every agent sees this candidate

## 44 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:44:2c42b8852e52)
and builds on it, leaving other approaches unexplored. In the CORAL run of Figure 3c, all three agents converge on

## 45 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:45:8c183a514070)
one candidate after just 2% of the budget, before distinct approaches have time to mature. In SwarmResearch, the near-greedy orchestrator (Virk et al., 2026) assigns every agent’s parent, leading all agents to build on one candidate within 9% to 20% of the budget on FrontierOR. TTC notes that communicating agents may converge in this way and models it as herding (Park et al., 2026). Winner-take-all selection discards developing solutions.Some methods isolate agents during a round, but at synchronization points they keep only the top candidate and reset all agents to it, or overwrite weaker branches with top-scoring ones. Because each candidate is kept or discarded whole, useful improvements inside slightly lower-scoring candidates are lost. On cs167, Fork-and-Flush runs four branches in parallel and keeps only the best one, discarding a

## 46 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:46:fa8cb8e7c993)
runner-up that trails by 0.004 along with its distinct improvements (Figure 3b). Similarly, Forgetting (Tan et al., 2026)

## 47 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:47:6b42cba50842)
resets every agent to the team’s best candidate. Both continuous sharing and winner-take-all selection limit multi-agent gains over single-agent search. The challenge for multi-agent orchestration is thus to let agents develop distinct approaches in isolation while still benefiting from each other’s progress. 4 Polyphonic Agents In Agent Stave, Polyphonic Agents operate as an orchestration method over the Monophonic Agent and coordinate

## 48 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:48:7a61c1f192ba)
parallel agent tracks in separate workspaces (Figure 4). Eachagent trackconsists of aworkerrunning Monophonic

## 49 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:49:343a909e2324)
Agent, an orchestrator, and a workspace. The worker iteratively proposes improved candidates inside the workspace, which keeps the track’s files and candidates isolated from other tracks. Agent tracks are organized into groups under a hierarchy of orchestrators: a top orchestrator above the groups, a group orchestrator for each group, and an agent

## 50 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:50:cf736d683f8c)
track orchestrator for each agent track (Figure 4a). With L= 2 levels of upper orchestrators and K children per upper

## 51 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:51:741141282ef4)
orchestrator, a run has W=K L agent tracks. Orchestrators and workers are LLM agents like Codex. Orchestrators’

## 52 PDF p. 5: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p5:52:cbaaeab7b1a8)
tokens count against the shared budget. Polyphonic Agents introduce two mechanisms. Under directive divergence, upper orchestrators subdivide the task into distinct directions down the hierarchy before the search starts (Section 4.1). Each agent track then searches in isolation along its assigned direction. Under selective convergence, each agent track receives the best candidates from other agent tracks as migrants at scheduled migrations, and its agent track orchestrator decides whether to ignore, combine, or adopt each migrant based on its direction (Section 4.2). A run ends when the shared budget is spent, returning the best candidate across all agent tracks (Appendix B).

## 53 PDF p. 6: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p6:53:ebe1ce8fd4ee)
a Directive divergence Each orchestrator gives its agent tracks different directions. b Selective convergence An agent track receives the best candidates of other agent tracks only at migrations. Migration, level 1 within a group Migration, level 2 across groups Migration, level 1 within a group ignore combine adopt rounds Level 2 Level 1 · K groups Agent tracks · K per group up to level L Route-first construction Conflict-focused search Space-time decomposition Feasible schedule search Conflict-focused repair Route trajectory search orchestrator worker ignore keeps its own candidate combine builds on both for a round adopt continues from the migrant

## 54 PDF p. 6: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p6:54:cb01b8780739)
Figure 4Polyphonic Agents. (a) Upper orchestrators assign directions hierarchically, first to groups and then to agent tracks.

## 55 PDF p. 6: 3.2 Multi-Agent Orchestration (4c0859d8b280edd8:p6:55:c98664f856e6)
(b) Each row is an agent track and each dot a candidate. At a migration, each agent track orchestrator ignores, combines or adopts each migrant based on its agent track’s direction.

## 56 PDF p. 6: 4.1 Directive Divergence (4c0859d8b280edd8:p6:56:36778ea4b65f)
4.1 Directive Divergence Agents that share candidates soon converge on one approach (Section 3.2). Directive divergence therefore separates the agent tracks in two ways. First, each agent track searches in its own workspace and cannot see candidates from other agent tracks before a migration. Second, before the search starts, the upper orchestrators assign each agent track a distinctdirection, a natural-language statement specifying a core solution strategy without seeing any candidate or score (Appendix E). With two levels of upper orchestrators, the top orchestrator reads the task and assigns each group a distinct direction. Each group orchestrator then reads its group’s direction and subdivides it into distinct directions for its agent tracks. When the hierarchy extends to more levels, additional levels of group orchestrators similarly read their assigned directions and subdivide them for smaller groups before directions reach the agent tracks. Agent tracks in separate groups thus pursue broadly distinct approaches. Each direction is assigned once (Appendix E). During the search, the worker sees its agent track’s direction in every round, and the direction stays fixed throughout the run, including after migrations.

## 57 PDF p. 6: 4.2 Selective Convergence (4c0859d8b280edd8:p6:57:02153b449ba7)
4.2 Selective Convergence Selective convergence exchanges candidates only at scheduled migrations and lets each agent track orchestrator

## 58 PDF p. 6: 4.2 Selective Convergence (4c0859d8b280edd8:p6:58:dd5f522bb2e8)
decide whether to ignore, combine, or adopt each migrant (Figure 4b).

## 59 PDF p. 6: 4.2 Selective Convergence (4c0859d8b280edd8:p6:59:d2f8b74c74fe)
Schedule.Migrations occur at predefined points during a run. Migrations happen frequently within each group to share progress among related directions, and less frequently across groups to share progress among more distant directions. Both within-group and cross-group migrants go through the same decision step at the receiving agent track orchestrator. Migrants.At a within-group migration, an agent track receives the best candidate from every other agent track in its group. At a cross-group migration, it receives the best candidate from every other group. Each migrant includes its code, score, summary, last change, and the direction of its originating agent track. This information lets thereceiving orchestratorevaluate a migrant beyond its score. Orchestrator decisions.For each migrant, the receiving orchestrator chooses whether toignore,combine, oradopt it. Ignoring a migrant leaves the workspace unchanged. Combining a migrant pairs it with the agent track’s best candidate for the next round. The worker starts from the higher-scoring one and reads the other as a reference, guided by a note from the receiving orchestrator on what to integrate. Adopting a migrant adds it directly to the agent track’s workspace, so the worker continues from that candidate if it is the highest-scoring one. Because a score alone cannot show whether a migrant fits an assigned direction, the receiving orchestrator inspects the migrant alongside the agent

## 60 PDF p. 6: 4.2 Selective Convergence (4c0859d8b280edd8:p6:60:1f1812bdb01d)
track’s direction and progress. It can thus ignore a higher-scoring migrant that adds nothing new, or combine one

## 61 PDF p. 7: 4.2 Selective Convergence (4c0859d8b280edd8:p7:61:8cb439fe4243)
a Approaches over one run Polyphonic Agents SwarmResearch dispatch and layout construction conflict reinsertion repair route-level LNS berth candidates and lookahead speed and departure timing search over ship orders 0% 50% 100% share of the run b Directive divergence gain of migration without with directions FrontierCS FrontierOR cs0 +1.7 +2.9 cs45 +1.4 +1.9 cs46 +6.5 +16.2 cs167 +3.5 +5.0 martin +9.2−1.0 wang 0.0−0.5 wu +4.0 +32.8 roberti +18.2−5.2 0% 10% 20% c Without selective convergence migrants taken by score FrontierCS −3.4cs0 −2.6cs45 −6.1cs46 −3.9cs167 FrontierOR −19.5martin −3.5wang −24.0wu −24.1roberti 0% −10% −20%

## 62 PDF p. 7: 4.2 Selective Convergence (4c0859d8b280edd8:p7:62:4962c7c46e8e)
Figure 5(a) On martin, the agent tracks of Polyphonic Agents sustain one approach across long stretches, while SwarmResearch

## 63 PDF p. 7: 4.2 Selective Convergence (4c0859d8b280edd8:p7:63:75b41fe9c6d9)
repeatedly picks up and drops approaches. (b) Migration yields larger gains with directions than without. (c) Without selective convergence, when every migrant joins the agent track, the score falls on all eight tasks. that offers a useful improvement the agent track lacks (Section 5.4). Even after combining or adopting a migrant, the agent track keeps its fixed direction and continues improving candidates along that direction. 5 Experiments

## 64 PDF p. 7: 5.1 Experimental Setup (4c0859d8b280edd8:p7:64:ddbf329b00ed)
5.1 Experimental Setup Tasks.We use four computer science tasks, four operations research tasks and one kernel task (Appendix C), in which every candidate is a program. The computer science tasks come from FrontierCS (Mang et al., 2025) (cs0, cs45, cs46 and cs167) and are scored between 0 and 1. The operations research tasks come from FrontierOR (Kong et al., 2026) (martin, wang, wu and roberti) and are scored against benchmark reference solutions, where scores can exceed 1 and candidate programs call no solver. Higher is better on these eight tasks. On thekernel task( Anthropic, 2026), a program for a simulated machine is scored in processor cycles, so lower is better. Methods and budget.We compare Polyphonic Agents with the Monophonic Agent, Fork-and-Flush ( Cai et al., 2026) over the Monophonic Agent as a multi-agent control, and three published methods ingested into Agent Stave: CORAL (Qu et al., 2026) (with one and three agents), SwarmResearch (Virk et al., 2026), and EvoX (Liu et al., 2026a). Under the Codex harness, all methods use the same model and shared token budget across all agents: gpt-6-luna with 200M tokens on the eight FrontierCS and FrontierOR tasks and 500M tokens on the kernel task, and gpt-6.1-sol with 1B tokens on the kernel task. On cs0 (polyomino packing), Polyphonic Agents also run with Claude Sonnet 5.5 in Claude Code with 500M tokens. All models run at high reasoning effort. In the main setting, Polyphonic Agents use

## 65 PDF p. 7: 5.1 Experimental Setup (4c0859d8b280edd8:p7:65:e68489d220db)
two levels with K= 3 : nine agent tracks in three groups. Migration occurs within each group every tenth of the

## 66 PDF p. 7: 5.1 Experimental Setup (4c0859d8b280edd8:p7:66:134998c4f11c)
budget and across groups every quarter (Appendix D.1). These are defaults, not specifically tuned on these tasks. Scores.Each run is scored by the best candidate found within the budget. On FrontierOR, this final candidate is evaluated five times after the search. We report the mean and standard deviation across at least two runs. In Tables 1 and 2, bold marks the best score and underline the second best, and the last row gives the change from the best of EvoX, CORAL, and SwarmResearch.

## 67 PDF p. 7: 5.2 Main Results (4c0859d8b280edd8:p7:67:578ddfaf2df2)
5.2 Main Results FrontierCS and FrontierOR tasks.Polyphonic Agents outperform the existing methods and Fork-and-Flush on

## 68 PDF p. 7: 5.2 Main Results (4c0859d8b280edd8:p7:68:43c58c8d738d)
all eight tasks (Table 1). The gain of Polyphonic Agents over the best existing method is largest on martin, wu, and

## 69 PDF p. 7: 5.2 Main Results (4c0859d8b280edd8:p7:69:4d9975afb18f)
cs46, from 15.0% to 17.6%, and smallest on cs45 and wang, below 3%. On cs45, most agent tracks reach a strong approach (Section 5.5), leaving less room for multiple directions to add value. On cs0 (polyomino packing), Polyphonic

## 70 PDF p. 7: 5.2 Main Results (4c0859d8b280edd8:p7:70:ee1c1a583fe0)
Agents with Claude Sonnet 5.5 (Section 5.1) reach a mean density of 99.1% on the official instances (Figure 1b), the

## 71 PDF p. 7: 5.2 Main Results (4c0859d8b280edd8:p7:71:28bdc9cd1686)
highest result reported to our knowledge. Ablations.Figures 5b and 5c further show the effectiveness of both mechanisms (Appendix D.1). For directive

## 72 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:72:ee52ea488f2f)
Method FrontierCS↑FrontierOR↑ cs0 cs45 cs46 cs167 martin wang wu roberti polyomino graph job shop polygon berth freight lot fixed-charge packing partitioning scheduling enclosure scheduling routing sizing transportation

## 73 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:73:735fe753fc2f)
EvoX 0.827±0.0070.431±0.0350.085±0.0010.536±0.0050.647±0.3560.897±0.0470.816±0.0411.262±0.451

## 74 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:74:906d3f8bc8c7)
CORAL 0.790±0.0370.340±0.0470.077±0.0150.506±0.0760.461±0.1450.895±0.0260.482±0.4740.910±0.042

## 75 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:75:b0a42eafaefa)
CORAL (3 agents) 0.820±0.0080.445±0.0060.066±0.0080.457±0.0600.298±0.0420.862±0.0230.292±0.3011.020±0.182

## 76 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:76:c6aedb4b636b)
SwarmResearch 0.812±0.0030.453±0.0010.083±0.0070.508±0.0030.751±0.1700.890±0.0370.973±0.1551.158±0.012

## 77 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:77:d23ecc524368)
Fork-and-Flush 0.853 ±0.0000.455±0.0030.082±0.0020.558 ±0.0220.831 ±0.2670.914 ±0.0061.080 ±0.0021.274 ±0.138

## 78 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:78:fe59cbd4068a)
Monophonic Agent 0.837±0.004 0.464±0.001 0.095 ±0.002 0.536±0.046 0.744±0.221 0.881±0.071 0.957±0.200 1.269±0.162

## 79 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:79:3230315402d3)
Polyphonic Agents 0.860±0.008 0.462 ±0.001 0.098±0.001 0.567±0.003 0.883±0.125 0.920±0.004 1.130±0.032 1.367±0.012

## 80 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:80:06a2f1223dcc)
vs. best existing+4.0% +1.9% +15.0% +5.8% +17.6% +2.6% +16.1% +8.3%

## 81 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:81:ad84f3c01a5b)
Table 1Scores on FrontierCS and FrontierOR, mean±standard deviation.

## 82 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:82:7dd4849483fa)
Method gpt-6.1-sol↓gpt-6-luna↓ 100M 200M 500M 1B 100M 200M 500M

## 83 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:83:587cbe44694a)
EvoX 1,033.5±0.71,033.5±0.71,033.5±0.71,033.5±0.72,120.5±0.72,120.5±0.72,120.5±0.7

## 84 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:84:6cdad7e710ac)
CORAL 1,024.5±24.71,013.5±29.0970.0±5.7966.0±2.82,010.0±7.11,923.5±17.71,845.0±7.1

## 85 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:85:cc49f7186d65)
CORAL (3 agents) 1,077.0±21.21,007.5±20.5983.0±17.0974.5±9.21,830.0±106.11,739.5±208.61,479.0±33.9

## 86 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:86:d144518de438)
SwarmResearch 1,104.5±4.91,066.5±47.41,009.0±49.5995.0±43.81,921.0±340.81,752.5±290.61,572.0±195.2

## 87 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:87:c0e10378a957)
Fork-and-Flush 971.0 ±9.9968.0±11.3959.5 ±3.5954.0 ±2.81,491.0 ±11.31,370.0 ±38.21,367.0 ±36.8

## 88 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:88:8d5e223cdebc)
Monophonic Agent (ours) 965.0±26.9 964.0 ±28.3 963.5±29.0 963.5±29.0 1,593.0±261.6 1,469.5±87.0 1,416.0±86.3

## 89 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:89:a629551d84b6)
Polyphonic Agents (ours) 973.5±17.7 957.5±6.4 931.5±19.1 906.0±2.8 1,453.5±20.5 1,291.0±121.6 1,264.0±110.3

## 90 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:90:b8bb48ab746b)
vs. best existing−5.0%−5.0%−4.0%−6.2%−20.6%−25.8%−14.5%

## 91 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:91:1c92fa69f941)
Table 2Kernel task: processor cycles after each number of tokens, mean±standard deviation.

## 92 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:92:9bb5d010a79e)
divergence, migration raises the score by 10.7% on average with assigned directions, compared with 1.4% without them,

## 93 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:93:6f0ed47ec0e2)
and gains more with directions on most tasks (Figure 5b), showing that distinct directions are needed for migration to

## 94 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:94:473675ed16d0)
yield large gains. Independent Monophonic Agents with the same number of agent tracks score 6.1% lower on average. For selective convergence, we replace the receiving orchestrator with a score rule: every migrant joins the receiving agent track, and the worker continues from a migrant only when it scores highest. Scores then fall on all eight tasks

## 95 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:95:b1e70133a51f)
by 2.6% to 24.1%, below the Monophonic Agent on six of them (Figure 5c). A rule-based combination variant that

## 96 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:96:234519451823)
removes the receiving orchestrator while keeping combination narrows this drop to 3.0% on average across eight tasks, showing that combination itself is beneficial while the receiving orchestrators provide additional value beyond a simple combination rule (Appendix F).

## 97 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:97:98dfbbf496cc)
Kernel task.Polyphonic Agents achieve the best final score with both models (Table 2). Withgpt-6.1-sol, Polyphonic

## 98 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:98:f748f2b8ec81)
Agents end at 906.0 cycles (Figure 1a), 6.2% below CORAL, the best existing method, and pass CORAL’s final score

## 99 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:99:4111ab9eed28)
after 14% of the budget. Figure 1a also includes the results ofAnthropic (2026), Zhang et al. (2026), and Qu et al. (2026).

## 100 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:100:f4a866231458)
With gpt-6-luna, Polyphonic Agents end at 1,264.0 cycles after 500M tokens, 14.5% below the best existing method.

## 101 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:101:5e5b5fa0d4ef)
With gpt-6.1-sol, the Monophonic Agent reaches its final score within the first quarter of the budget and does not improve afterward, while Polyphonic Agents keep improving until the end. Gains from orchestration.On FrontierOR, a single Monophonic Agent is within 2% of the best existing method. Over the Monophonic Agent, Polyphonic Agents improve scores by up to 19% on seven of the eight FrontierCS and

## 102 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:102:99da2bdf0227)
FrontierOR tasks, and outperform it on the kernel task with both models (Table 2). On cs45, the two score similarly

## 103 PDF p. 8: 5.2 Main Results (4c0859d8b280edd8:p8:103:5d0d9f2f70c5)
(0.462 and 0.464), because a single agent track already reaches a strong approach here (Section 5.5). Because Polyphonic Agents use the Monophonic Agent as their worker, these gains come from orchestration. Fork-and-Flush, using the same search method, outperforms the Monophonic Agent on six tasks but trails Polyphonic Agents on all eight.

## 104 PDF p. 8: 5.3 Effects of Directive Divergence (4c0859d8b280edd8:p8:104:2be4e7789fa3)
5.3 Effects of Directive Divergence To isolate the effect of directive divergence, we compare runs of Polyphonic Agents with and without assigned directions, using four agent tracks per run (Appendix D.1). We label each agent track’s best candidate with its approach,

## 105 PDF p. 9: 5.3 Effects of Directive Divergence (4c0859d8b280edd8:p9:105:5ab41389e822)
such as shifting-bottleneck construction or tabu search on critical blocks for job shop scheduling (Appendix E). Across cs0, cs45, cs46, cs167, and martin, runs average 3.2 distinct approaches with directions, compared with 2.2 without. Directions increase the number of distinct approaches on cs0, cs46, and martin, and leave it unchanged on cs45 and cs167. On martin, all four agent tracks without directions anneal the order of ships, whereas four with directions develop three distinct types of algorithms. Assigned directions thus change which approach each agent track takes.

## 106 PDF p. 9: 5.3 Effects of Directive Divergence (4c0859d8b280edd8:p9:106:927154c15760)
Agent tracks also maintain their approaches throughout a run. Figure 5a shows the approach pursued in each tenth of

## 107 PDF p. 9: 5.3 Effects of Directive Divergence (4c0859d8b280edd8:p9:107:ff254206b0f3)
a run on martin (Appendix E). In Polyphonic Agents, 3.5 distinct approaches are developed per tenth on average, and two agent tracks each sustain one approach from the first tenth to the last. SwarmResearch develops 1.8 approaches per tenth. Its 27 agents each run for only one or two tenths, so approaches are repeatedly picked up and dropped. Moreover, agent tracks follow their assigned directions: of the 16 agent tracks across the four FrontierCS tasks, 10 implement their directions fully and 4 implement only part of them. Separate workspaces isolate the agent tracks, while assigned directions keep their approaches distinct and persistent.

## 108 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:108:9393ec5106f0)
5.4 Effects of Selective Convergence To isolate the effect of selective convergence, we compare runs starting migration at round 25 against controls forked from the same first 25 rounds without migration (Appendix D.1). Orchestrator decisions on migrants.At a cost of only 2.1% of the shared budget, receiving orchestrators combine useful migrants while filtering out redundant ones. Across 761 migrants, they combine 58%, ignore 38%, and adopt

## 109 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:109:80c1615bd284)
only 4% (Figure 13b). In particular, they avoid wasting rounds on candidates already seen by the receiving track,

## 110 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:110:bf26039a6c87)
ignoring 61% of repeated migrants compared with 30% of first-time migrants. Round outcomes are consistent with these decisions: combining a first-time migrant produces a new best candidate in 25% of rounds, beating ordinary

## 111 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:111:066d9e62562a)
rounds without migration (21%), whereas combining a repeated migrant succeeds in only 11% (Figure 13c). Appendix F

## 112 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:112:28c3e76915a9)
examines three examples. Candidate combinations.A combination integrates code from both candidates. Depending on whether the round starts from the migrant or the agent track’s own candidate, 71% to 88% of combined candidates contain code unique to

## 113 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:113:58c367bd8904)
the reference candidate (Figure 13a). Without migration, no candidate contains code unique to another agent track.

## 114 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:114:4f37575d7b2f)
Convergence on a shared candidate.Through these decisions, the agent tracks converge, mostly by combining. A median of 13 rounds after migration starts, all four agent tracks build on one candidate from theleader, the agent track that led when migration started. Most agent tracks then keep developing this shared candidate along their own directions. By the end of most runs, the final best candidate incorporates code from all four agent tracks. 0.0 0.3 0.6 0.9 score

## 115 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:115:80e6e578f521)
0 25 50 75 100

## 116 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:116:8af4dbe50c3e)
round migration starts by round 38 all four agent tracks hold agent track 2’s program

## 117 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:117:bcf0bc282e73)
2 1 4 3 4 2 1 3 4 3 4 3

## 118 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:118:beedde4457ce)
2 3 1 4

## 119 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:119:a28fbff819d8)
1 2 3 4 0.89with migration 0.59without migrationA B C Agent track directions Added to the shared program 1 space-time decomposition 2 feasible schedule search 3 conflict-focused repair 4 route trajectory search A blocker moves in both directions 2 0.60→0.75 B two-ship conflict repair 3 0.75→0.82 C connected route rebuilds 4 0.82→0.87 agent track that holds the best score

## 120 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:120:fd6d701258b4)
Figure 6A run on martin with migration from round 25. Thin curves: best score of each agent track. Thick curve: best score of

## 121 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:121:3ced578347de)
the run, colored by the agent track that holds it. Gray: its control without migration. A to C: added improvements.

## 122 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:122:7b28ce5d20f0)
Berth scheduling case.Figure 6 shows the Polyphonic Agents run from Figure 5a alongside the same run without

## 123 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:123:b94a57fe6f47)
migration. At round 25, the four agent tracks hold four distinct approaches. Agent track 2 leads with 0.52 under a direction exploring feasible schedules. By round 38, all four agent tracks build on its candidate, and each extends

## 124 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:124:f4226deb3519)
it along its own direction: agent track 2 corrects an annealing move (0.60 to 0.75), agent track 3 adds a repair for

## 125 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:125:eeda2db09303)
two-ship conflicts (0.75 to 0.82), and agent track 4 adds rebuilding of connected routes (0.82 to 0.87). The run ends at

## 126 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:126:84158fe85ba7)
0.89, compared with 0.59 without migration. Across runs on martin, migration with directions raises the mean score

## 127 PDF p. 9: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p9:127:23c66a91d45c)
by 51.0%, whereas without assigned directions it raises the mean score only from 0.648 to 0.672 (Figure 5b).

## 128 PDF p. 10: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p10:128:f063eddeeb58)
Gains across tasks.A similar pattern holds across tasks (Appendix F, Figure 14). With migration, every one of the

## 129 PDF p. 10: 5.4 Effects of Selective Convergence (4c0859d8b280edd8:p10:129:f23628357f23)
four agent tracks sets a new best score for the run on seven of the eight tasks, whereas without migration a single agent track accounts for every new best score on five tasks. Agent tracks other than the leader supply a median of 49% of the score gain after round 25, compared with 0% without migration. After migration, the agent tracks thus build on one candidate while continuing to improve it along their assigned directions.

## 130 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:130:f667c2f41f1e)
5.5 Scaling Search Width and Depth Under a fixed budget, Polyphonic Agents can run more agent tracks or run more rounds per track. We call the number of tracks thewidthWand the number of rounds per track thedepthD. Because total evaluations scale withW D, a fixed budget creates a direct trade-off between width and depth. We study this trade-off across tasks and budgets to see when wider search helps and how to setWandDin practice. a martin Mean best score 0.31 1.08 16 9 4 1

## 131 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:131:90d45f5b6be0)
10 25 50 75 100

## 132 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:132:272724e06bd0)
Rounds per agent track (depth) Agent tracks (width)

## 133 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:133:eac8e4cb6443)
0.807 0.886 1.059 1.080 1.080

## 134 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:134:dd97bee0a03c)
0.787 0.826 0.871 0.909 0.918

## 135 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:135:ea07712079a6)
0.588 0.657 0.821 0.842 0.845

## 136 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:136:b36cb391cde3)
0.310 0.373 0.408 0.434 0.467

## 137 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:137:43541b28f4eb)
50M 200M 800M b cs45 Mean best score 0.40 0.47 16 9 4 1

## 138 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:138:90d45f5b6be0)
10 25 50 75 100

## 139 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:139:272724e06bd0)
Rounds per agent track (depth) Agent tracks (width)

## 140 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:140:db67b99e305b)
0.450 0.458 0.461 0.464 0.467

## 141 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:141:4ddefbf64452)
0.447 0.457 0.463 0.465 0.467

## 142 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:142:f50407a77915)
0.429 0.442 0.450 0.452 0.455

## 143 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:143:1d41d990dd8f)
0.401 0.426 0.429 0.438 0.449

## 144 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:144:3674aa499537)
50M 200M 800M c Early gains mostly persist gain of 4 agent tracks over 1 (%)

## 145 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:145:49bf8d359fa1)
−20 0 20 40

## 146 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:146:5c0254825601)
0 10 20 30 after 100 evaluations at the end cs0 cs45 cs46 cs167 martin wang wu roberti

## 147 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:147:c3bf7bf60f69)
Figure 7Width and depth. (a) martin, (b) cs45: mean best score. Dashed: equal total tokens. (c) Gain of four agent tracks over one

## 148 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:148:69ed3ea1cc2d)
without migration, after 100 evaluations and at the end, across all eight tasks. Dashed: equal gains. Gray: within 3%. The best width depends on the task.Running four agent tracks for 25 rounds each reaches 0.657 on martin,

## 149 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:149:d5e8baddb2d9)
compared with 0.467 for running one track for 100 rounds (Figure 7a). On cs45, the split has little effect: 0.442 compared

## 150 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:150:3b03d6318e57)
with 0.449 (Figure 7b). The difference lies in how rare strong approaches are. On martin and cs46, only 8% and 16%

## 151 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:151:3685dc8989ba)
of individual tracks end within 5% of the best score, so trying more directions raises the chance of finding a strong algorithm. On cs0 and cs45, more than half of the tracks reach that level, so a single deep track is already enough. The need for width shows early.In practice, we want to know whether a new task needs wide search before spending the entire budget. Comparing four tracks against one without migration isolates the effect of width alone, and

## 152 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:152:103a0e746a63)
the advantage of four tracks at 100 evaluations persists to the end on six of the eight tasks (Figure 7c). A small-budget

## 153 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:153:62252b15a66e)
run can therefore indicate whether a task benefits from more agent tracks. Width is the safer choice.To evaluate practical allocation strategies, we resample independent tracks from runs without migration and estimate the score of every width-depth split across budgets from 150 to 4,800 evaluations on martin, cs46, cs0, and cs45. The downside is asymmetric: using too few tracks loses 5% to 20% of the best score on martin and cs46, whereas using too many loses only about 1% on cs0 and cs45. A simple heuristic works well across all four tasks: first add tracks of 25 rounds each up to 16, then spend any remaining budget on deeper runs. From

## 154 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:154:fc30c9666381)
1,200 to 4,800 evaluations, this heuristic runs 16 tracks and stays within 2% of the optimal split at every budget.

## 155 PDF p. 10: 5.5 Scaling Search Width and Depth (4c0859d8b280edd8:p10:155:95c0ece8788e)
6 Conclusion Comparing methods under a matched budget in Agent Stave clarifies what helps test-time search scale in practice. Keeping individual workers lightweight leaves more budget for evaluator feedback, while giving parallel tracks persistent directions lets them share and combine promising candidates without drifting into one approach. As Polyphonic Agents show, converging on a shared candidate can support progress when each track keeps adding complementary edits along its own direction. Our width and depth experiments also point to a useful asymmetry: running too few tracks can miss strong approaches on hard tasks, whereas running extra tracks costs very little even when a single deep search track suffices, making wider search a sensible default on our tasks. Extending Agent Stave and Polyphonic Agents beyond automatic evaluators and fixed migration schedules is left to future work.
