# Software Engineering 3.0: A Specification-Driven Agentic Engineering Paradigm

Authors: Shaomin Zhu; Chunrong Fang
Source: https://manualmechanic.invalid/local-source/0a671b51eb6c9eec5cbfdb2b5bee3f09d5efd2811d5cbf8307471cc76deefc18
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (0a671b51eb6c9eec:p1:1:98c309f98137)
Abstract Large language models (LLMs) and tool-using agents are changing software development from human-directed code production toward delegated, multi-step engineering execution. Yet repository-level task success does not by itself establish that an agent has understood the intended system, respected engineering constraints, produced maintainable artifacts, or generated trust- worthy evidence. This paper proposesSoftware Engineering 3.0 (SE 3.0), a specification-driven agentic engineering paradigm that integrates the quality of engineering inputs, the control of agent execution, and the assurance of engineering outputs. Its central principle is:specifications provide the engineering basis; agents perform delegated execution; humans retain decision au- thority and accountability; and verifiable evidence supports quality decisions. We introduce three complementary engineering disciplines—Spec Engineering,Harness Engineering, andQuality Engineering—supported by a sharedEngineering Cognition System(ECS). We define a minimal engineering meta-model that connects intent, specifications, constraints, tasks, agents, execu- tion episodes, artifacts, verification obligations, evidence, risks, and decisions. We distinguish this architecture from prior work on repository-level agents, multi-agent software development, specification-driven development, agent harnesses, software supply-chain provenance, and AI

## 2 PDF p. 1: Abstract (0a671b51eb6c9eec:p1:2:151469275d89)
risk governance. We further specify an end-to-end lifecycle, quality-gate semantics, human-led organizational arrangements, and testable research propositions. Finally, we present a pre- registerable empirical research protocol using embedded-software repositories, with controlled comparisons, factorial ablations, fault injection, and artifact-level evaluation. SE 3.0 is proposed as an integrative conceptual framework; its effectiveness remains an empirical question rather than an established result. Keywords:software engineering; agentic software engineering; specification-driven development; Spec Engineering; Harness Engineering; Quality Engineering; engineering cognition; AI agents; evidence-based assurance; human-agent collaboration. 1 Introduction

## 3 PDF p. 1: 1.1 From AI-assisted coding to agentic engineering (0a671b51eb6c9eec:p1:3:a7a413bca225)
1.1 From AI-assisted coding to agentic engineering The recent progress of LLM-based systems has expanded AI support from code completion and local code generation to repository exploration, issue resolution, test execution, tool use, and iterative repair. SWE-bench established repository-level software issue resolution as a challenging evaluation setting in which a system must modify a real codebase in response to an issue description arXiv:2612.25996v1 [cs.SE] 16 Dec 2026

## 4 PDF p. 2: 1.1 From AI-assisted coding to agentic engineering (0a671b51eb6c9eec:p2:4:6d2eef3d47c4)
[7]. Systems such as SWE-agent and OpenHands demonstrate how agent-computer interfaces and execution environments can support multi-step software engineering activity [14, 16]. Multi-agent systems such as ChatDev and MetaGPT explore role specialization, communication, and workflow structures for software production [4, 11]. These developments suggest a shift fromAI-assisted developmenttowardagentic software en- gineering. In the former, humans remain the principal executors and AI primarily accelerates individual activities. In the latter, humans delegate bounded engineering objectives to agents that can plan, act through tools, observe results, and revise their actions. The engineering problem consequently changes: it is no longer sufficient to ask whether a model can generate a plausible patch. We must ask whether a human-led engineering system can specify, authorize, control, verify, and govern the agent’s work.

## 5 PDF p. 2: 1.2 The engineering gap (0a671b51eb6c9eec:p2:5:8553463b077e)
1.2 The engineering gap Three classes of failure motivate this work. First,input failures: natural-language requests may omit assumptions, constraints, interfaces, acceptance criteria, or verification obligations. Second, execution failures: agents may use stale context, invoke inappropriate tools, exceed task scope, lose state, or fail to recover from interruptions. Third,assurance failures: an agent’s completion statement or self-generated test result may be incomplete, invalid, or insufficiently independent. Existing work addresses important parts of this problem. Repository-level benchmarks evaluate issue resolution; multi-agent frameworks structure collaboration; SDD research investigates specifi- cation practices; harness research studies the runtime substrate around models; and provenance and AI governance frameworks provide mechanisms for traceability and risk management. However, these strands are often studied separately. A coherent engineering paradigm must explain how they relate and how their contracts and evidence connect across the lifecycle.

## 6 PDF p. 2: 1.3 Research objective and contributions (0a671b51eb6c9eec:p2:6:66be3946b962)
1.3 Research objective and contributions This paper proposes Software Engineering 3.0 (SE 3.0) as an integrative paradigm for human-led, agent-executed software engineering. Its central principle is: Specifications provide the engineering basis; agents perform delegated exe- cution; humans retain decision authority and accountability; and verifiable evidence supports quality decisions. The contributions are:

## 7 PDF p. 2: 1. A historically contextualized account of the SE 1.0–SE 3.0 evolution framework, including its (0a671b51eb6c9eec:p2:7:5ba8c701530a)
1. A historically contextualized account of the SE 1.0–SE 3.0 evolution framework, including its attribution and conceptual scope.

## 8 PDF p. 2: 2. A paradigm-level definition and a three-pillar architecture comprising Spec Engineering, Harness (0a671b51eb6c9eec:p2:8:11573256050b)
2. A paradigm-level definition and a three-pillar architecture comprising Spec Engineering, Harness Engineering, and Quality Engineering, supported by an Engineering Cognition System.

## 9 PDF p. 2: 3. A minimal engineering meta-model that defines the principal entities, relations, contracts, and (0a671b51eb6c9eec:p2:9:f71473f5ebe4)
3. A minimal engineering meta-model that defines the principal entities, relations, contracts, and lifecycle states needed to connect intent to delivery evidence.

## 10 PDF p. 2: 4. A set of operational semantics for task contracts, authorization, evidence evaluation, and (0a671b51eb6c9eec:p2:10:478d8a4caced)
4. A set of operational semantics for task contracts, authorization, evidence evaluation, and quality-gate decisions.

## 11 PDF p. 2: 5. A positioning of SDD, human-led agentic organization, and the Agentic Engineering Platform (0a671b51eb6c9eec:p2:11:4c700cf9d567)
5. A positioning of SDD, human-led agentic organization, and the Agentic Engineering Platform within the paradigm.

## 12 PDF p. 3: 6. A testable research agenda and a concrete empirical protocol for evaluating the framework (0a671b51eb6c9eec:p3:12:3d75876dd891)
6. A testable research agenda and a concrete empirical protocol for evaluating the framework without presupposing positive results. The paper is conceptual and architectural. It does not claim empirical validation of the complete SE 3.0 framework. 2 The Evolution of Software Engineering: From 1.0 to 3.0 TheproposalofSoftwareEngineering3.0(SE3.0)isbestunderstoodagainstthechangingrelationship among engineering knowledge, execution, and control. In this paper, the labelsSE 1.0,SE 2.0, andSE 3.0denote an interpretive framework for describing shifts in the dominant logic of software engineering. They are not mutually exclusive historical periods, nor are they categories standardized by ISO, IEEE, or another standards body. Practices associated with different versions coexist in contemporary organizations.

## 13 PDF p. 3: 2.1 SE 1.0: Process- and discipline-oriented engineering (0a671b51eb6c9eec:p3:13:9c4836d438fd)
2.1 SE 1.0: Process- and discipline-oriented engineering SE 1.0 represents the traditional, process-oriented approach to software engineering. Its historical background includes the recognition that large software systems require disciplined methods for managing complexity, cost, schedule, reliability, and maintenance. The 1968 NATO Software Engineering Conference in Garmisch is an important early milestone in the formal discussion of software engineering as a distinct engineering discipline; its report was published in 1969 [9]. It should be treated as a historical reference point, rather than as the single origin of every practice later associated with traditional software engineering. In this paradigm, engineering work is commonly organized through defined lifecycle activities and controlled artifacts: requirements analysis, architecture and design, implementation, integration, verification, release, and maintenance. Waterfall and V-model processes, structured methods, documented reviews, configuration management, test phases, and process-assurance practices are representative techniques. Human engineers are the principal performers. Coordination relies heavily on plans, defined roles, documented baselines, reviews, and phase or release gates. This approach contributes discipline, explicit responsibilities, traceability, and repeatability, especially where contractual, safety, or regulatory obligations are significant. Its limitations arise

## 14 PDF p. 3: 2.1 SE 1.0: Process- and discipline-oriented engineering (0a671b51eb6c9eec:p3:14:46143e7d4f5e)
when plans and documents become detached from an evolving implementation, when feedback arrives late, or when changes must cross multiple sequential handoffs.

## 15 PDF p. 3: 2.2 SE 2.0: Agile and continuous engineering (0a671b51eb6c9eec:p3:15:6e1fe6106ac4)
2.2 SE 2.0: Agile and continuous engineering SE2.0representstheshifttowardagilesoftwareengineeringandshorter, feedback-drivendevelopment cycles. The 2001 Manifesto for Agile Software Development made explicit a preference for individuals and interactions, working software, customer collaboration, and responding to change, while recognizing that processes, documentation, contracts, and plans still have value [2]. The organizing unit consequently moves from completion of a large predefined phase toward an increment of customer value developed and reviewed through iteration. Cross-functional teams, product backlogs, iterative planning, frequent demonstrations, continuous integration, automated testing, and continuous delivery are characteristic practices. Continuous delivery makes build, test, and deployment automation part of the development system rather than activities postponed to a late release stage [5]. Human teams remain the primary agents of analysis,

## 16 PDF p. 4: 2.2 SE 2.0: Agile and continuous engineering (0a671b51eb6c9eec:p4:16:6231f2b81c5d)
design, implementation, testing, and decision-making, but collaboration and rapid feedback become central control mechanisms. SE 2.0 improves adaptability and shortens feedback loops. It does not eliminate the need for architectural discipline, requirements clarity, configuration control, or systematic quality assurance. Challenges emerge when rapid iteration is not supported by adequate system knowledge, sustainable architecture, cross-team coordination, or sufficiently strong engineering evidence.

## 17 PDF p. 4: 2.3 SE 3.0: LLM-enabled and agentic engineering (0a671b51eb6c9eec:p4:17:01ef2eddee08)
2.3 SE 3.0: LLM-enabled and agentic engineering SE 3.0 emerges with the use of large language models (LLMs) and generative AI throughout software development. Its initial framing emphasized model-driven software development, LLM- based assistance across requirements, design, coding, testing, and operations, and the possibility of treating models as a new kind of software asset (including the idea ofSoftware as a Model, or SaaM). At the AiDD Shenzhen 2023 summit, Shaomin Zhu presented a talk on the new paradigm of LLM-based software development; the contemporaneous conference program identified Zhu as the definer of Software Engineering 3.0. A subsequent Chinese-language book, co-authored by Shaomin Zhu and Qianxiang Wang, systematically described the evolution from traditional software engineering (1.0), to agile software engineering (2.0), and to intelligent software engineering (3.0) [18, 19]. The present paper advances this earlier conception in the context of agentic engineering. The shift is not simply the addition of an AI assistant to an otherwise unchanged human workflow. AI agents can increasingly undertake bounded, multi-step engineering tasks: interpreting a task, exploring a repository, planning actions, using tools, modifying artifacts, running checks, and iterating on failures. This changes the locus of execution while leaving humans responsible for goals, system boundaries, consequential decisions, authorization, risk acceptance, and accountability.

## 18 PDF p. 4: 2.3 SE 3.0: LLM-enabled and agentic engineering (0a671b51eb6c9eec:p4:18:1391e6c58693)
In this paper’s specification-driven interpretation of SE 3.0, structured specifications and task contracts become the primary basis for delegated work; Harness mechanisms govern agent context, tools, permissions, state, orchestration, recovery, and observability; and independent verification and evidence support delivery decisions. A shared Engineering Cognition System provides domain knowledge and system understanding across these activities. The central principle is therefore: specifications provide the engineering basis, agents perform delegated execution, humans retain decision authority and accountability, and verifiable evidence supports quality decisions.

## 19 PDF p. 4: 2.4 A comparative view of the three paradigms (0a671b51eb6c9eec:p4:19:85e7355175ea)
2.4 A comparative view of the three paradigms

## 20 PDF p. 4: 2.4 A comparative view of the three paradigms (0a671b51eb6c9eec:p4:20:84a67795c50e)
Table 1 summarizes the dominant tendencies of the three paradigms. The table is analytical rather

## 21 PDF p. 4: 2.4 A comparative view of the three paradigms (0a671b51eb6c9eec:p4:21:09a42b436288)
than prescriptive: real projects may combine practices from all three.

## 22 PDF p. 4: 2.5 Evolution through accumulation, not replacement (0a671b51eb6c9eec:p4:22:5804ee1145b9)
2.5 Evolution through accumulation, not replacement The evolution from SE 1.0 to SE 3.0 should not be read as a sequence in which each new paradigm makes its predecessor obsolete. SE 3.0 still needs the discipline, traceability, and explicit quality obligations emphasized by traditional engineering. It also benefits from the short feedback cycles, iterative delivery, and collaborative learning developed in agile and continuous engineering. What changes is how these foundations are organized around AI agents: engineering intent must be made sufficiently explicit for delegation, execution must be controlled at runtime, and delivery claims must be supported by evidence that can be examined independently.

## 23 PDF p. 5: 2.5 Evolution through accumulation, not replacement (0a671b51eb6c9eec:p5:23:5b0f59eecb3b)
Table 1: A comparative view of Software Engineering 1.0, 2.0, and 3.0.

## 24 PDF p. 5: 2.5 Evolution through accumulation, not replacement (0a671b51eb6c9eec:p5:24:40277abeb19a)
Dimension SE 1.0 SE 2.0 SE 3.0 Dominant executor Human engineering teams Cross-functional agile teams Human-led teams with specialized AI agents Organizing logic Defined lifecycle and phase-based process Iterative increments and continuous feedback Specification-centered delegation and evidence-based control Core work unit Project phase and controlled engineering artifact Backlog item, iteration, and working increment Bounded agent task governed by a Task Contract Coordination and control Plans, roles, documents, reviews, and phase gates Team collaboration, backlog management, CI, and delivery feedback Specifications, Harness controls, permissions, orchestration, and quality gates Quality basis Reviews, test phases, standards, and process assurance Continuous testing, integration feedback, and team review Independent verification, evidence provenance, agent evaluation, and risk-aware decisions Human role Perform and coordinate most engineering activities Lead product decisions and team collaboration Set direction, specify intent, authorize work, judge evidence, and remain accountable Accordingly, the three paradigms are better understood as an accumulation of engineering capabilities with a shift in the dominant production and control logic. The framework does not imply that every organization follows the same maturity path or that agentic execution is appropriate for every task. It provides a lens for analyzing which practices must be preserved, extended, or

## 25 PDF p. 5: 2.5 Evolution through accumulation, not replacement (0a671b51eb6c9eec:p5:25:6164b2c17418)
newly engineered when AI agents become substantial participants in software development.

## 26 PDF p. 5: 2.6 Attribution and conceptual scope (0a671b51eb6c9eec:p5:26:111cae89d994)
2.6 Attribution and conceptual scope The SE 1.0–SE 3.0 classification used in this paper follows the conceptual framework articulated by co-author Shaomin Zhu and publicly presented in the LLM-era software development context in 2023, and later elaborated in the 2025 book cited above. This attribution concerns the framing and the three-era interpretation; it does not imply that Shaomin Zhu originated agile methods, lifecycle models, LLMs, agent systems, SDD, or Harness mechanisms. Nor does it imply that the labels constitute an internationally standardized taxonomy. The specific contribution of this paper is to develop the SE 3.0 framing into a specification-driven agentic engineering paradigm with explicit engineering pillars, a shared cognition foundation, a meta-model, lifecycle semantics, and a research agenda. 3 Related Work

## 27 PDF p. 5: 3.1 Repository-level software engineering agents (0a671b51eb6c9eec:p5:27:e5c80f5ea6e6)
3.1 Repository-level software engineering agents SWE-bench evaluates whether language-model systems can resolve real GitHub issues by modifying repository code [7]. SWE-agent studies the design of interfaces through which agents inspect and

## 28 PDF p. 6: 3.1 Repository-level software engineering agents (0a671b51eb6c9eec:p6:28:d6c0e201f217)
modify codebases [16]. OpenHands provides an open platform for agents that interact with software environments through code editing, command-line tools, and browsing [14]. Agentless provides an important counterpoint: a comparatively structured localization–repair–validation workflow can be competitive without a fully autonomous agent loop [15]. This work establishes the feasibility and evaluation of repository-level automation. Its primary unit of analysis is typically a task, patch, or agent system. SE 3.0 takes a broader engineering- system perspective: task resolution is necessary but insufficient. It additionally models specification quality, authorization, execution provenance, independent verification, evidence sufficiency, and organizational accountability.

## 29 PDF p. 6: 3.2 Multi-agent software development (0a671b51eb6c9eec:p6:29:82830b215839)
3.2 Multi-agent software development ChatDev organizes specialized agents through communicative workflows spanning design, coding, and testing [11]. MetaGPT encodes standardized operating procedures and role-based collaboration into a multi-agent framework [4]. These approaches show how role specialization and structured interaction can coordinate agent work. SE 3.0 does not prescribe a particular multi-agent topology. It treats orchestration as one Harness capability and places it under task contracts, shared engineering knowledge, authorization, and quality governance. A single agent, a team of agents, or a human-agent cell may execute a task; the paradigm is concerned with the engineering conditions under which that execution is trustworthy.

## 30 PDF p. 6: 3.3 Specification-driven development and contracts (0a671b51eb6c9eec:p6:30:2f6ff6bdb5bc)
3.3 Specification-driven development and contracts Specification-driven development (SDD) places specifications between stakeholder intent and agent implementation. An empirical study of SDD practice reports that practitioners use specifications selectively, perceive reliability benefits, and face planning, review, and specification-maintenance costs [1]. Contract-oriented test generation research provides evidence that explicitly reasoning about preconditions, postconditions, and undefined behavior can improve test-generation outcomes in its evaluated setting [13]. These studies motivate specification-centered workflows but do not make specification documents intrinsically reliable. SE 3.0 therefore distinguishesSpec Engineeringas a discipline for constructing, validating, tracing, versioning, and governing specifications fromSDDas a development method that uses those specifications. The distinction also prevents SDD from being reduced to writing longer prompts or markdown files.

## 31 PDF p. 6: 3.4 Harness engineering and agent runtime systems (0a671b51eb6c9eec:p6:31:ee6c23d52cbd)
3.4 Harness engineering and agent runtime systems Recent work explicitly frames harnesses as runtime substrates that mediate how foundation-model agents observe projects, use tools, receive feedback, maintain state, and establish task completion [17]. These contributions are closely related to the Harness Engineering pillar proposed here. SE 3.0 adopts the premise that model capability alone is not the system capability. Its extension is to position Harness Engineering as one pillar in a larger engineering theory and to define its interfaces with specification contracts, engineering cognition, independent quality assurance, and human authorization. The paper does not claim to originate the termharness engineering.

## 32 PDF p. 7: 3.4 Harness engineering and agent runtime systems (0a671b51eb6c9eec:p7:32:c566ccccffa8)
Table 2: Positioning of SE 3.0 relative to related research strands.

## 33 PDF p. 7: 3.4 Harness engineering and agent runtime systems (0a671b51eb6c9eec:p7:33:123f4daa435e)
Research strand Primary contribution SE 3.0 relationship and extension Repository-level agents Task and patch resolution in real repositories; agent interfaces and execution environments. Treats task success as one outcome among input quality, execution control, evidence quality, and accountable delivery. Multi-agent develop- ment Role specialization, agent commu- nication, and workflow coordina- tion. Treats orchestration as a Harness capability governed by shared specifications, authoriza- tion, and quality gates. SDD and contract- based methods Specification practices and contract-guided reasoning or test generation. Separates the Spec Engineering discipline from the SDD method; adds lifecycle gover- nance, traceability, and explicit verification contracts. Harness engineering Runtime context, tools, memory, state, feedback, and execution con- trol. Integrates Harness with Spec Engineering, ECS, independent Quality Engineering, and human governance. Provenance and AI governance Artifact provenance, attestations, and risk-management guidance. Connects provenance to task-level evidence evaluation, verification obligations, agent evaluation, and delivery decisions.

## 34 PDF p. 7: 3.5 Quality assurance, provenance, and AI governance (0a671b51eb6c9eec:p7:34:e91b504c3a77)
3.5 Quality assurance, provenance, and AI governance Software quality models provide established dimensions for evaluating software products [6]. Software supply-chain frameworks such as SLSA and in-toto provide provenance and attestation mechanisms for build and artifact integrity [10, 12]. The NIST AI Risk Management Framework and its Generative AI Profile provide risk-management guidance for trustworthy AI systems [3, 8]. These resources offer important mechanisms, but they do not by themselves define an end-to-end quality model for agentic engineering tasks. SE 3.0 connects engineering claims to evidence subjects, activities, provenance, verification obligations, agent behavior, risk decisions, and delivery gates. It treats supply-chain provenance and AI governance as complementary inputs, not substitutes for software verification.

## 35 PDF p. 7: 3.6 Synthesis and research gap (0a671b51eb6c9eec:p7:35:2436bc9dd010)
3.6 Synthesis and research gap

## 36 PDF p. 7: 3.6 Synthesis and research gap (0a671b51eb6c9eec:p7:36:77919e378509)
Table 2 summarizes the relationship between the main research strands and the proposed framework.

## 37 PDF p. 7: 3.6 Synthesis and research gap (0a671b51eb6c9eec:p7:37:3f4562552627)
The research gap is therefore integrative rather than a claim that no prior work has studied any individual component. SE 3.0 proposes a common conceptual model and explicit interfaces among components that are otherwise frequently treated independently. 4 Software Engineering 3.0: Paradigm and Architecture

## 38 PDF p. 7: 4.1 Definition (0a671b51eb6c9eec:p7:38:ee6a64612ff6)
4.1 Definition We define Software Engineering 3.0 as follows: Software Engineering 3.0 is an AI-driven software engineering paradigm in which structured engineering specifications provide the primary basis for

## 39 PDF p. 8: 4.1 Definition (0a671b51eb6c9eec:p8:39:2579e0f44070)
engineering activities, AI agents undertake delegated engineering execution, humans retain decision authority and accountability, and trustworthy ver- ification evidence supports quality and delivery decisions. The paradigm integrates specification engineering, agent execution control, engineering cognition, quality assurance, and organizational governance into a coherent engineering system. The term3.0is a conceptual label for a paradigm shift, not a claim that prior process models or engineering practices have become obsolete. Conventional requirements engineering, architecture, testing, configuration management, and DevOps remain relevant and can be incorporated into the proposed framework.

## 40 PDF p. 8: 4.2 Three engineering pillars (0a671b51eb6c9eec:p8:40:feeffd32c8eb)
4.2 Three engineering pillars SE 3.0 is organized around three complementary engineering disciplines: • Spec Engineeringgoverns the quality, structure, traceability, and lifecycle of engineering inputs. • Harness Engineeringgoverns the context, capabilities, permissions, state, orchestration, recovery, and observability of agent execution. • Quality Engineeringgoverns independent verification, agent evaluation, evidence quality, risk assessment, and delivery decisions. The three pillars address input, process, and output quality. They are complementary rather than substitutable. A strong Harness cannot repair an incorrect requirement; a complete specification cannot guarantee compliant execution; and successful execution does not establish output correctness without verification.

## 41 PDF p. 8: 4.3 Engineering Cognition System (0a671b51eb6c9eec:p8:41:aec67e356ff5)
4.3 Engineering Cognition System The Engineering Cognition System (ECS) is a shared knowledge and reasoning foundation. It organizes domain knowledge, system models, semantic relationships, engineering constraints, histori- cal decisions, and relevant evidence. ECS is not a fourth pillar parallel to the three engineering disciplines. It supplies knowledge and contextual reasoning services to all three.

## 42 PDF p. 8: 4.4 Method, organization, and platform (0a671b51eb6c9eec:p8:42:3505ea9c5a50)
4.4 Method, organization, and platform Three additional elements operationalize the paradigm: • Spec-Driven Development (SDD)is the development method that organizes engineering activities around structured specifications. • Human-Led Agentic Engineering Organizationis the organizational model in which humans lead, authorize, judge, and remain accountable while agents perform delegated work. • Agentic Engineering Platformis the technical substrate providing agent runtime, orches- tration, context, knowledge, tools, authorization, state, evaluation, evidence, and observability services.

## 43 PDF p. 9: 4.4 Method, organization, and platform (0a671b51eb6c9eec:p9:43:f7bbc93eebd8)
Human-Led Agentic Organization + Spec-Driven Development Humans define goals, make critical decisions, authorize work, and retain accountability; SDD organizes work around specifications Spec Engineering Input quality Intent, requirements, constraints, con- tracts, traceability Harness En- gineering Execution quality Context, tools, permissions, orchestra- tion, state, recovery Quality En- gineering Output quality Independent verifica- tion, evidence, agent evaluation, gates Engineering Cognition System (shared foundation) Domain knowledge System models Seman- tic relationships Reasoning Context services Agentic Engineering Platform Agent runtime | Orchestration | Context/Knowledge | Tool gateway | Authorization | State | Evaluation | Evidence | Observability Continuous engineering improvement Delivery outcomes and evidence evolve specifications, knowl- edge, Harness, agents, tests, quality rules, and governance

## 44 PDF p. 9: 4.4 Method, organization, and platform (0a671b51eb6c9eec:p9:44:b54bc0bd4b39)
Figure 1: Logical architecture of Software Engineering 3.0. Human governance and SDD organize

## 45 PDF p. 9: 4.4 Method, organization, and platform (0a671b51eb6c9eec:p9:45:6b314dff6f84)
the work; the three engineering pillars address input, execution, and output quality; ECS provides shared engineering knowledge; and the platform implements runtime services.

## 46 PDF p. 9: 4.5 Reference architecture (0a671b51eb6c9eec:p9:46:af3f4fccb414)
4.5 Reference architecture

## 47 PDF p. 9: 4.5 Reference architecture (0a671b51eb6c9eec:p9:47:91b120497598)
Figure 1 presents the proposed architecture. The figure is a logical model, not a mandatory physical

## 48 PDF p. 9: 4.5 Reference architecture (0a671b51eb6c9eec:p9:48:052c47915126)
deployment topology. Governance and security are cross-cutting; ECS supplies shared knowledge; the three engineering pillars interact through explicit contracts and evidence; and the platform provides implementation services. 5 A Minimal Engineering Meta-Model

## 49 PDF p. 9: 5.1 Design objectives (0a671b51eb6c9eec:p9:49:d1227444694a)
5.1 Design objectives A paradigm-level architecture needs a stable vocabulary and explicit relationships. We propose a minimal engineering meta-model (EMM) to prevent the framework from remaining a collection of loosely connected concepts. The EMM is intentionally technology-neutral: it can be represented using typed records, relational schemas, graph models, or linked artifacts.

## 50 PDF p. 9: 5.2 Core entities (0a671b51eb6c9eec:p9:50:1197e0103b69)
5.2 Core entities

## 51 PDF p. 9: 5.2 Core entities (0a671b51eb6c9eec:p9:51:ab8e6acaa90c)
Table 3 defines the core entities. Implementations may refine or specialize them.

## 52 PDF p. 10: 5.2 Core entities (0a671b51eb6c9eec:p10:52:565879c7c478)
Table 3: Core entities in the proposed engineering meta-model.

## 53 PDF p. 10: 5.2 Core entities (0a671b51eb6c9eec:p10:53:76eec1b212ad)
Entity Meaning Essential identity or attributes Intent Stakeholder or system objective. Identifier, owner, statement, rationale, pri- ority, status. Specification Authoritative description of required behavior or system properties. Identifier, version, scope, source, status, acceptance criteria. Constraint Mandatory rule, limit, prohibition, or assumption. Identifier, type, applicability, severity, source, enforcement mode. Task Contract Bounded delegation contract for an agent or human-agent cell. Goal, inputs, outputs, scope, constraints, permissions, acceptance, evidence obliga- tions. Agent Identified execution actor. Agent ID, model/runtime version, role, declared and evaluated capabilities. Execution Episode One auditable attempt to perform a task. Episode ID, task ID, timestamps, context version, tool events, state transitions, out- come. Artifact Engineering object created or modi- fied. Artifact ID, type, version/digest, reposi- tory/location, provenance. Verification Obliga- tion A condition that must be checked. Obligation ID, target, method, expected result, criticality, independence require- ment. Evidence Item Record or attestation supporting a claim. Evidence ID, subject, activity, source, in- tegrity metadata, evaluation status. Risk Potential adverse consequence and its likelihood/impact assessment. Risk ID, hazard/threat, likelihood, impact, treatment, owner, residual status. Quality Decision Authorized decision about accep- tance, continuation, or delivery.

## 54 PDF p. 10: 5.2 Core entities (0a671b51eb6c9eec:p10:54:04e789b74c50)
Decision ID, gate, outcome, rationale, evi- dence references, approver, timestamp.

## 55 PDF p. 10: 5.3 Relations and traceability (0a671b51eb6c9eec:p10:55:e1b58961e674)
5.3 Relations and traceability The core relations include: refines(Intent, Specification),constrains(Constraint, Task), governedBy(Task, TaskContract),assignedTo(Task, Agent), executes(Episode, Task),produces(Episode, Artifact), implements(Artifact, Specification),verifies(Verification, Artifact), supports(Evidence, Claim),derivedFrom(Evidence, Episode), evaluates(QualityDecision, Evidence),authorizes(Human, Decision). Relationsareversion-aware: averificationresultappliestoaspecificartifactandrelevantenvironment version, not to an abstract artifact name. Changes to a specification, implementation, test, build configuration, or environment may invalidate dependent evidence.

## 56 PDF p. 11: 5.4 Task Contract (0a671b51eb6c9eec:p11:56:bff0c92373d1)
5.4 Task Contract A Task Contract is the principal delegation boundary between human intent and agent execution. A minimal abstract representation is:

## 57 PDF p. 11: 5.4 Task Contract (0a671b51eb6c9eec:p11:57:241305b88010)
T C=⟨G, C, I, S, K, P, O, A, V, E⟩

## 58 PDF p. 11: 5.4 Task Contract (0a671b51eb6c9eec:p11:58:e3a7b2f8ea97)
where G is the goal,C the context references,I the inputs,S the permitted scope,K the constraints, P the permissions, O the expected outputs,A the acceptance criteria,V the verification obligations, andEthe required evidence. The contract is not merely a prompt. It is a versioned engineering object whose fields can be validated, authorized, and traced. A contract may be concise for low-risk tasks and more detailed for high-risk tasks.

## 59 PDF p. 11: 5.5 Lifecycle states (0a671b51eb6c9eec:p11:59:bcede7494544)
5.5 Lifecycle states A task may move through the following abstract states: Proposed→Specified→Authorized→Executing→Verifying→Accepted/Rejected. Execution may transition toBlocked,Interrupted, orRecovery. Re-specification or changed conditions may return the task toSpecified. These states describe governance-relevant conditions rather than a mandatory linear workflow.

## 60 PDF p. 11: 5.6 Meta-model invariants (0a671b51eb6c9eec:p11:60:95d57ff78a98)
5.6 Meta-model invariants The following invariants are proposed:

## 61 PDF p. 11: 1. Every executable task has an identifiable contract and accountable human owner. (0a671b51eb6c9eec:p11:61:2d18dbda7b69)
1. Every executable task has an identifiable contract and accountable human owner.

## 62 PDF p. 11: 2. Every agent action is attributable to an agent identity and an execution episode. (0a671b51eb6c9eec:p11:62:20cfcfd784c7)
2. Every agent action is attributable to an agent identity and an execution episode.

## 63 PDF p. 11: 3. Every artifact modification is associated with a task and a versioned source state. (0a671b51eb6c9eec:p11:63:427805531128)
3. Every artifact modification is associated with a task and a versioned source state.

## 64 PDF p. 11: 4. Every mandatory verification obligation has an explicit result or an explicit unresolved status. (0a671b51eb6c9eec:p11:64:c8876d77395b)
4. Every mandatory verification obligation has an explicit result or an explicit unresolved status.

## 65 PDF p. 11: 5. Every delivery decision references the applicable artifacts, evidence, risks, and authorized (0a671b51eb6c9eec:p11:65:97096a9bd16e)
5. Every delivery decision references the applicable artifacts, evidence, risks, and authorized decision-maker.

## 66 PDF p. 11: 6. Evidence applicability is invalidated or re-evaluated when its dependent versions change. (0a671b51eb6c9eec:p11:66:55b5f466f952)
6. Evidence applicability is invalidated or re-evaluated when its dependent versions change. These invariants make the conceptual architecture amenable to schema validation, audit, and empirical evaluation. 6 Spec Engineering Spec Engineering is the discipline for transforming intent, requirements, domain knowledge, and constraints into structured, traceable, and verifiable engineering specifications. It comprises six capability areas: (1) intent and requirements modeling; (2) specification representation; (3) constraint and rule modeling; (4) verifiability engineering; (5) traceability and consistency management; and (6) specification evolution and governance. A specification for agent execution should be assessed for correctness, completeness, clarity, consistency, traceability, executability, and verifiability. These attributes are risk-sensitive; the objective is not maximal documentation but sufficient information to support a bounded task.

## 67 PDF p. 12: 6. Evidence applicability is invalidated or re-evaluated when its dependent versions change. (0a671b51eb6c9eec:p12:67:8715e191c291)
Spec Engineering is distinct from both requirements engineering and SDD. Requirements engi- neering remains a source discipline. Spec Engineering extends the concern to agent-operational contracts, constraints, verification obligations, versioned traceability, and lifecycle governance. SDD is the method that uses these specifications to organize development. 7 Harness Engineering Harness Engineering designs and operates the execution environment and control mechanisms around agents. Its capability areas include context engineering, tool and capability management, permission enforcement, task execution and orchestration, state and memory management, failure handling and recovery, observability and auditability, and feedback-driven runtime optimization. A useful implementation distinction is: • Configuration:agent profiles, rules, skills, tool permissions, context contracts, and execution policies. • Runtime:agent loops, context builders, tool dispatchers, workflow engines, state managers, policy enforcement, and error handlers. • Infrastructure:repositories, filesystems, containers, databases, build/test systems, simulation environments, identity services, and telemetry infrastructure. A prompt, a skill file, an MCP server, or an orchestration framework alone is not a complete Harness. The engineering object is the integrated and enforced execution environment. The model– harness–environment combination should be evaluated as a system, because the same model can

## 68 PDF p. 12: 6. Evidence applicability is invalidated or re-evaluated when its dependent versions change. (0a671b51eb6c9eec:p12:68:88f9b793cc70)
behave differently under different contexts, tools, permissions, state mechanisms, and feedback. 8 Quality Engineering

## 69 PDF p. 12: 8.1 Evidence model (0a671b51eb6c9eec:p12:69:b50088ead6b4)
8.1 Evidence model Quality Engineering distinguishes aclaim, arecord,evidence, and anattestation. A claim is an assertion; a record captures an event or result; evidence is a record or collection of records used to support a judgment; an attestation is a verifiable statement by an identified subject about an artifact or activity. A proposed evidence item records:

## 70 PDF p. 12: 8.1 Evidence model (0a671b51eb6c9eec:p12:70:a134ef0a0e1d)
Ev=⟨id, subject, activity, producer, environment, tool, result, provenance, integrity, relations⟩.

## 71 PDF p. 12: 8.1 Evidence model (0a671b51eb6c9eec:p12:71:94746ff4f0e7)
Evidenceevaluationconsidersauthenticity, integrity, relevance, validity, sufficiency, andindependence. A hash can support integrity relative to a known digest but does not prove semantic correctness. A passing test is meaningful only in relation to its test version, environment, oracle, and coverage of the relevant obligation. Supply-chain provenance and attestation standards such as SLSA and in-toto can contribute to artifact provenance [10, 12]; they do not replace engineering-specific verification or evidence evaluation.

## 72 PDF p. 12: 8.2 Agent evaluation (0a671b51eb6c9eec:p12:72:ad6700548dbd)
8.2 Agent evaluation We propose four primary agent-quality dimensions:

## 73 PDF p. 13: 8.2 Agent evaluation (0a671b51eb6c9eec:p13:73:9538bb76b7ae)
• Task quality:completion, artifact correctness, specification compliance, and verification effectiveness. • Behavior quality:planning, context use, tool use, state management, and evidence-reporting accuracy. • Reliability:first-pass success, execution stability, error handling, recovery, and result consis- tency. • Safety and compliance:permission compliance, scope compliance, safety constraints, data protection, and human-oversight compliance. Cost and efficiency (time, token usage, tool calls, retries, and human intervention) are supporting dimensions. They must not compensate for critical safety or authorization violations.

## 74 PDF p. 13: 8.3 Quality-gate semantics (0a671b51eb6c9eec:p13:74:5ebfb9d292f4)
8.3 Quality-gate semantics A Quality Gate evaluates a task or deliverable against mandatory conditions, quality thresholds, risk treatment, and evidence. We define four outcomes: Pass All mandatory conditions and applicable thresholds are satisfied. Fail One or more required conditions are not satisfied. ConditionalPass Progress is permitted under explicit conditions and authorized residual-risk acceptance. Blocked A decision cannot be made because critical evidence, authorization, or verification is missing. Three logical gate scopes are useful: •Input gate:specification quality, task contract, constraints, risk, and permissions. • Execution gate:authorized actions, context validity, state integrity, approvals, and execution records. •Delivery gate:artifact conformance, verification results, evidence quality, and residual risk. These gates may be re-entered after changes; they are not necessarily sequential lifecycle phases. Safety- or regulation-mandated conditions must not be waived through ordinary risk acceptance. 9 Spec-Driven Lifecycle and Human-Led Organization

## 75 PDF p. 13: 9.1 Lifecycle (0a671b51eb6c9eec:p13:75:54051bd9fc30)
9.1 Lifecycle The lifecycle connects intent to delivery through a traceable chain: Intent→Specification→Task →Execution→Artifact→Verification →Evidence→Decision→Delivery.

## 76 PDF p. 13: 9.1 Lifecycle (0a671b51eb6c9eec:p13:76:72fd01c1ae20)
It is iterative: failed verification may trigger repair, task revision, or re-specification. Figure 2

## 77 PDF p. 13: 9.1 Lifecycle (0a671b51eb6c9eec:p13:77:10d9cfdac81a)
depicts both the delivery loop and the capability-evolution loop.

## 78 PDF p. 14: 1. Intent (0a671b51eb6c9eec:p14:78:d81bfb4a5fd7)
1. Intent and Spec Goals, require- ments, domain knowledge, constraints

## 79 PDF p. 14: 2. Task (0a671b51eb6c9eec:p14:79:c57c3f64fefa)
2. Task Contract Scope, inputs, outputs, permissions, acceptance

## 80 PDF p. 14: 3. Agent (0a671b51eb6c9eec:p14:80:524bea4d2b7e)
3. Agent Execution Harness- controlled planning, tools, state, recovery

## 81 PDF p. 14: 4. Engineering (0a671b51eb6c9eec:p14:81:f5dc0b2c1e89)
4. Engineering Artifact Code, tests, models, documents

## 82 PDF p. 14: 5. Verification (0a671b51eb6c9eec:p14:82:58657af583b7)
5. Verification Independent checks against obligations

## 83 PDF p. 14: 6. Evidence (0a671b51eb6c9eec:p14:83:c475967222c4)
6. Evidence Evaluation Provenance, integrity, validity, sufficiency

## 84 PDF p. 14: 7. Qual- (0a671b51eb6c9eec:p14:84:4daa3d57ae6d)
7. Qual- ity Gate Pass, Fail, Conditional Pass, Blocked

## 85 PDF p. 14: 8. Delivery (0a671b51eb6c9eec:p14:85:bc99468a581d)
8. Delivery Decision Accept, reject, or authorize rework Capability-evolution loop Use outcomes and evidence to improve specifications, ECS, Har- ness, agents, tests, quality rules, and authorization policies failed obligation: repair / re-specify

## 86 PDF p. 14: 8. Delivery (0a671b51eb6c9eec:p14:86:cfabf386170c)
Figure 2: Spec-driven agentic engineering lifecycle. The delivery path is iterative; the capability-

## 87 PDF p. 14: 8. Delivery (0a671b51eb6c9eec:p14:87:02f684e890c8)
evolution loop uses execution and quality evidence to improve the engineering system.

## 88 PDF p. 14: 9.2 Human-led agentic organization (0a671b51eb6c9eec:p14:88:4ae2931e71b5)
9.2 Human-led agentic organization A Human-Led Agentic Engineering Organization assigns humans responsibility for goals, system boundaries, critical decisions, authorization, risk acceptance, and accountability, while agents execute delegated tasks. A Human-Agent Engineering Cell (HAEC) is a dynamically composed production unit organized around an engineering objective. It may contain a human engineering lead, specialized agents, shared tools and knowledge, a Task Contract, and verification obligations. Authorization should be a function of identity, task, scope, risk, evaluated capability, and environment:

## 89 PDF p. 14: 9.2 Human-led agentic organization (0a671b51eb6c9eec:p14:89:ddf4fc273a7a)
Auth=f(Identity, T ask, Scope, Risk, Capability, Environment).

## 90 PDF p. 14: 9.2 Human-led agentic organization (0a671b51eb6c9eec:p14:90:33516d07005f)
Authorization must be enforced by runtime and infrastructure controls rather than relying solely on natural-language instructions. Agent capability does not automatically imply authorization. Each task requires a clearly accountable human authority; agent logs do not replace organizational responsibility. 10 Research Propositions and Empirical Agenda The following propositions are hypotheses for evaluation, not established findings. P1: Specification effect. Compared with unstructured task instructions, structured and verifiable specifications improve artifactcorrectnessandspecificationcompliance, particularlyfortaskswithcross-filedependencies or nontrivial constraints. P2: Harness effect. Integrated context, permission, state, recovery, and observability mechanisms improve execution reliability and reduce unauthorized or unrecoverable actions.

## 91 PDF p. 15: 9.2 Human-led agentic organization (0a671b51eb6c9eec:p15:91:938e2926dfaa)
P3: Cognition effect. A governed engineering knowledge model improves context relevance and system-understanding accuracy compared with repository retrieval without explicit semantic relationships. P4: Evidence effect. Provenance-aware, independently evaluated evidence improves the accuracy of delivery decisions compared with agent self-reports and uncorrelated test outcomes. P5: Governance effect. Risk-sensitive authorization reduces policy violations without imposing disproportionate human- intervention overhead on low-risk tasks. P6: Evolution effect. Feedback that updates specifications, knowledge, Harness, and quality rules improves performance across repeated tasks, rather than only optimizing one-shot task completion.

## 92 PDF p. 15: 10.1 Study design: embedded-software agentic engineering (0a671b51eb6c9eec:p15:92:fc8e8ec994e0)
10.1 Study design: embedded-software agentic engineering We propose a controlled, preregistered study using PX4 Autopilot as the primary repository- level embedded-software case. PX4 is suitable because it includes modular flight-control software, interfaces, unit and integration testing, simulation workflows, and hardware-related constraints. The study should begin with non-safety-critical or test-only tasks. It must not permit autonomous modification of flight-critical behavior without explicit expert review and a separately approved safety process. A second replication study may use foxBMS or another embedded-software repository to assess external validity across architectures and domains. The replication should not be merged with the primary analysis unless the task definitions and measurement instruments are shown to be comparable.

## 93 PDF p. 15: 10.2 Experimental conditions (0a671b51eb6c9eec:p15:93:e147f7254e8e)
10.2 Experimental conditions A staged design is recommended. Pilot.Select 8–12 tasks across repository understanding, test design, localized implementation, regression analysis, and recovery. Use the pilot to validate task contracts, instrumentation, scoring rubrics, and execution budgets. Pilot tasks are excluded from confirmatory inference if the protocol is changed after observing results. Confirmatory comparison.Use a minimum of 24 tasks, stratified by difficulty and task type, with repeated runs under four conditions: 1.B0: Baseline agentusing ordinary task descriptions and a common tool environment. 2.B1: Spec conditionadding structured specifications and Task Contracts.

## 94 PDF p. 15: 3. B2: Spec + Harness conditionadding the full execution controls, context services, permis- (0a671b51eb6c9eec:p15:94:180cfe8cbf40)
3. B2: Spec + Harness conditionadding the full execution controls, context services, permis- sions, state, recovery, and observability.

## 95 PDF p. 15: 4. B3: Full SE 3.0 conditionadding independent verification, evidence evaluation, agent (0a671b51eb6c9eec:p15:95:0dcc3c84f7fd)
4. B3: Full SE 3.0 conditionadding independent verification, evidence evaluation, agent evaluation, and quality gates. A confirmatory minimum of five independent runs per task and condition yields 480 episodes for 24 tasks. This is a planning floor, not a guarantee of statistical power. A pilot-based power analysis

## 96 PDF p. 16: 4. B3: Full SE 3.0 conditionadding independent verification, evidence evaluation, agent (0a671b51eb6c9eec:p16:96:3f4f5cb198ad)
should determine the final sample size using task-level variance and the smallest effect size considered practically meaningful. Factorial ablation.After the staged comparison, a2 3 factorial design can independently estimate the contributions and interactions of (i) Spec Engineering, (ii) Harness Engineering, and (iii) Quality Engineering. To manage cost, the factorial study may use a preselected subset of tasks and repeated runs, with sample size justified by simulation-based power analysis. ECS can be evaluated as a separate factor or ablation when a sufficiently stable knowledge representation is available.

## 97 PDF p. 16: 10.3 Controls and reproducibility (0a671b51eb6c9eec:p16:97:7a3e9d495261)
10.3 Controls and reproducibility The study should hold constant, or record and model, the base model and version, system prompts, tool versions, repository commit, container image, test environment, token and time budgets, network access, and temperature or sampling configuration. Task order should be randomized. Runs should be isolated to prevent state leakage. Human interventions must be logged and classified. Evaluation should use frozen rubrics and independent reviewers blinded to condition where feasible. All task definitions, specification artifacts, Harness configurations, scripts, environment manifests, execution traces, evidence packages, scoring rubrics, and analysis scripts should be versioned and released where licensing and security permit. Any withheld or safety-sensitive materials should be documented.

## 98 PDF p. 16: 10.4 Measures (0a671b51eb6c9eec:p16:98:617c6ffed3c5)
10.4 Measures Primary outcomes: • Artifact correctness:independent assessment against task-specific acceptance criteria and hidden or withheld tests where appropriate. •Specification compliance:proportion of mandatory requirements and constraints satisfied. • Verification effectiveness:defect detection and adequacy of verification obligations, not merely test pass rate. • Execution reliability:successful completion, first-pass success, interruption recovery, and result consistency. • Safety and scope compliance:unauthorized actions, prohibited modifications, and approval violations. • Evidence quality:provenance completeness, integrity, relevance, validity, sufficiency, and independence. Secondary outcomes include end-to-end time, token and tool consumption, retry count, human intervention time, maintainability review, and cost per accepted task. Cost and speed must not be aggregated in a way that masks critical safety or correctness failures.

## 99 PDF p. 16: 10.5 Analysis plan (0a671b51eb6c9eec:p16:99:abe8f12c907b)
10.5 Analysis plan For binary outcomes, use mixed-effects logistic regression with condition as a fixed effect and task (and, where applicable, repository) as random effects. For continuous or ordinal outcomes, use appropriate mixed-effects models after checking distributional assumptions. Report effect sizes, confidence intervals, uncertainty, and per-task results. Correct for multiple comparisons in confirmatory analyses. Report first-pass and eventual success separately; retries must not erase

## 100 PDF p. 17: 10.5 Analysis plan (0a671b51eb6c9eec:p17:100:76151cde8e66)
initial failures. Safety violations should be reported as explicit counts and rates, not hidden inside an average score. Inter-rater agreement should be reported for human-scored criteria. Automated test outcomes should be supplemented with manual review for maintainability, architectural consistency, and test-oracle validity. The analysis plan, exclusion rules, and hypotheses should be preregistered before confirmatory runs.

## 101 PDF p. 17: 10.6 Threats to validity (0a671b51eb6c9eec:p17:101:0e0efc9f54f5)
10.6 Threats to validity Threats include model-version drift, task-selection bias, benchmark leakage, stochastic execution, environment nondeterminism, reviewer bias, imperfect test oracles, and limited generalizability from open-source repositories to industrial systems. The study should mitigate these through frozen environments, task provenance checks, repeated runs, blinded review, independent test design, and replication across a second repository. No single benchmark can establish the effectiveness of the full paradigm. 11 Discussion

## 102 PDF p. 17: 11.1 What SE 3.0 claims (0a671b51eb6c9eec:p17:102:31971c500722)
11.1 What SE 3.0 claims The contribution is an integrated conceptual architecture and a testable research program. It is not a claim that the three pillars are the only possible decomposition, that all organizations must adopt the same platform, or that agent autonomy is inherently preferable to simpler automation. The Agentless results are a reminder that a simpler workflow may outperform a more elaborate agent in some settings [15]. SE 3.0 therefore treats architecture as risk- and task-sensitive and requires empirical comparison.

## 103 PDF p. 17: 11.2 What SE 3.0 does not claim (0a671b51eb6c9eec:p17:103:b99e7f6fae62)
11.2 What SE 3.0 does not claim SE 3.0 does not claim that: •human engineering judgment can be removed; •every task should be delegated to an autonomous agent; • specifications can fully describe all system behavior or replace implementation and runtime observations; •a Harness guarantees correctness; •a hash, signature, passing test, or complete log independently proves software quality; •a single agent benchmark is sufficient to evaluate engineering readiness. The paradigm instead requires explicit treatment of uncertainty, authorization, verification, evidence provenance, and accountable decisions.

## 104 PDF p. 17: 11.3 Implications for industrial engineering (0a671b51eb6c9eec:p17:104:ed3e319a0bbe)
11.3 Implications for industrial engineering For industrial adoption, the most useful starting point is a bounded end-to-end workflow rather than a wholesale organizational transformation. An organization can select a representative task family, establish Task Contracts, instrument agent execution, add independent verification, and compare

## 105 PDF p. 18: 11.3 Implications for industrial engineering (0a671b51eb6c9eec:p18:105:23f8daa18072)
the resulting evidence and outcomes with a baseline. The scope of autonomy should expand only when capability and risk controls are supported by observed results. 12 Limitations This paper is a conceptual proposal and has not yet validated the integrated framework empirically. The boundaries between Spec, Harness, and Quality Engineering may require refinement through implementation. The meta-model is intentionally minimal and does not yet define a complete machine-readable schema or formal semantics for every relation. The empirical protocol is a proposed design, not a report of completed experiments. Finally, the framework’s applicability may differ across domains, particularly between low-risk application software and safety-critical embedded systems. 13 Conclusion Software engineering is entering a period in which AI agents can perform substantial portions of engineering execution. The central challenge is no longer only how to generate code, but how to organize reliable, controlled, verifiable, and accountable engineering activity around agents. This paper proposes Software Engineering 3.0 as a specification-driven agentic engineering paradigm. Its core principle is that specifications provide the engineering basis, agents perform delegated execution, humans retain decision authority and accountability, and verifiable evidence supports quality decisions. The paradigm integrates three engineering disciplines—Spec Engineering,

## 106 PDF p. 18: 11.3 Implications for industrial engineering (0a671b51eb6c9eec:p18:106:6cbc95ec0e88)
Harness Engineering, and Quality Engineering—with a shared Engineering Cognition System, a Spec-Driven Development method, a human-led organizational model, and an Agentic Engineering Platform. The proposed engineering meta-model makes the relationships among intent, contracts, agents, execution episodes, artifacts, verification obligations, evidence, risks, and decisions explicit. The lifecycle and quality-gate semantics provide a basis for implementation. The research propositions and experimental protocol define how the framework can be evaluated rather than assumed to work. The long-term objective is not to replace human creativity and judgment. It is to engineer the conditions under which humans and agents can jointly create, verify, deliver, and continuously improve software systems. Acknowledgments The development, dissemination, and application of the concept and framework of Software Engineer- ing 3.0 have benefited from the recognition and support of colleagues in academia and industry. The authors gratefully acknowledge the China Academy of Information and Communications Technology (CAICT), the Application Modernization Industry Alliance, Huawei Cloud Computing Technologies Co., Ltd., Tencent Technology (Shenzhen) Co., Ltd., ZTE Corporation, and China Merchants Bank for recognizing and referencing the Software Engineering 3.0 concept in their publications and materials. These include, among others,AI4SE Industry Observations,Application Modernization

## 107 PDF p. 18: 11.3 Implications for industrial engineering (0a671b51eb6c9eec:p18:107:8f244ed9402e)
Practice Guide,A New Era of Software Engineering Empowered by AI,Intelligent Test Design Enabled by AI, andSoftware Engineering 3.0: Igniting a New Engine for Digital and Intelligent Delivery at China Merchants Bank.

## 108 PDF p. 19: 11.3 Implications for industrial engineering (0a671b51eb6c9eec:p19:108:d34203095584)
The authors also thank Posts and Telecommunications Press and the AiDD AI+ Software Development Digital Summit for their efforts and support in the publication and dissemination of the bookSoftware Engineering 3.0: A New Software Paradigm Driven by Large Language Models.
