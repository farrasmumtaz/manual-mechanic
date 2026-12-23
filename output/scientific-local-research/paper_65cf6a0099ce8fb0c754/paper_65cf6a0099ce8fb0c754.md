# AI Agents in Industry 4.0: AAS–OPC UA–LLM Architecture as the Foundation of Intelligent Manufacturing Systems in the Context of Industrial Enterprise Implementation

Authors: Cezary Graul; Wojciech Żarski; Dariusz Mikołajewski; Izabela Rojek
Source: https://doi.org/10.3390/app16115428
License: CC-BY-version-unspecified
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (859c76b27d50f081:p1:1:11a369da3ab9)
Abstract Industry 4.0 and 5.0 technologies have made industrial environments data-rich, yet a persis- tent cognitive gap remains: operators face substantial difficulty interpreting and acting on this data in unstructured, time-critical situations. This paper presents an architecture that integrates the Asset Administration Shell (AAS), OPC UA, and a Large Language Model (LLM)-based agentic AI within a mandatory Human-in-the-Loop (HITL) framework. The AAS acts as a semantic grounding layer through Retrieval-Augmented Generation (RAG), supplying the LLM agent with ECLASS-referenced technical parameters that reduce the risk of hallucination. OPC UA Methods form a deterministic execution layer that keeps agent actions within PLC-validated safety boundaries. The HITL mechanism enforces a crypto- graphic approval gate so that no physical machine action can occur without documented

## 2 PDF p. 1: Abstract (859c76b27d50f081:p1:2:3cc6afb63a7a)
human authorization. This requirement was motivated by an industrial survey (n = 117),

## 3 PDF p. 1: Abstract (859c76b27d50f081:p1:3:e20303295638)
in which 47% of employees stated that human oversight is irreplaceable, combined with enterprise safety and accountability requirements and broader governance considerations for AI-driven actuation in safety-critical cyber-physical systems. Two proof-of-concept case studies evaluate the architecture under controlled laboratory conditions. Proof-of-concept results indicate system processing latencies of 1.7 s (maintenance) and ∼15 s (schedul- ing), with end-to-end latencies (including mandatory human approval) of 14.9 s and 62 s, respectively, representing estimated improvements of approximately 97% and 96% over expert-estimated manual baselines (∼8 min and 25–40 min). All figures derive from single scripted runs under controlled laboratory conditions and should be read as indicating architectural feasibility at Technology Readiness Level 4, not as statistically validated per- formance benchmarks: variability bounds and confidence intervals are unavailable, the manual baselines are expert estimates rather than instrumented measurements, and opera- tor deliberation times derive from a single response per scenario. A structured comparison with related work shows that, to the authors’ knowledge, no published approach in the surveyed literature combines AAS semantic grounding, OPC UA deterministic execution, and mandatory cryptographic HITL within a single empirically grounded framework. Appl. Sci. 2026, 16, 5428 https://doi.org/10.3390/app16115428

## 4 PDF p. 2: Abstract (859c76b27d50f081:p2:4:d8674cceda0c)
Keywords: Industry 4.0; Asset Administration Shell (AAS); OPC UA; AI agents; Large Language Models; Human-in-the-Loop; RAMI 4.0; intelligent manufacturing; Retrieval- Augmented Generation; Industry 5.0

## 5 PDF p. 2: 1. Introduction (859c76b27d50f081:p2:5:6e62ee82e3df)
1. Introduction

## 6 PDF p. 2: 1.1. From Automation to Cognitive Manufacturing (859c76b27d50f081:p2:6:05b638323afa)
1.1. From Automation to Cognitive Manufacturing Manufacturing has changed substantially over the past decade. Industry 4.0 brought sensors, connectivity, and large volumes of operational data to the shop floor [1–4]. The infrastructure is now in place. What has not kept pace is the ability to make sense of that data in real time, particularly in dynamic or unexpected situations. Industry 5.0 reframes the relationship between humans and machines. Rather than treating workers as operators to be replaced, it positions them as essential collaborators in intelligent production environments [5]. The shift reflects a broader recognition that purely autonomous systems face adoption barriers in sectors where safety, reliability, and regu- latory compliance are non-negotiable [6]. Survey data from manufacturing organizations consistently show workforce resistance to full automation, concerns about accountability, and a preference for human authority over critical decisions [7,8]. On the technical side, two interoperability standards have become central to Indus- try 4.0 deployments. The Asset Administration Shell (AAS), developed by the IDTA and embedded in RAMI 4.0, provides a standardized digital representation of industrial assets across their entire lifecycle [9]. It enables semantic interoperability between heterogeneous systems—from PLCs to cloud platforms—without requiring bespoke integration for each

## 7 PDF p. 2: 1.1. From Automation to Cognitive Manufacturing (859c76b27d50f081:p2:7:41fc88083b56)
connection [ 10,11]. OPC UA has, in parallel, become the de facto communication stan- dard for Industry 4.0, offering a platform-independent, secure messaging framework that bridges operational technology (OT) and information technology (IT) [12]. Yet a gap remains. MES, SCADA, and ERP systems handle structured workflows well, but they are not designed for the cognitive side of operations: interpreting ambiguous sensor data in context, generating adaptive responses to novel disruptions, or synthesizing knowledge from unstructured documentation. This “cognitive gap” is not just a technical inconvenience. It is a productivity constraint, a source of operator overload, and one reason why the efficiency gains promised by Industry 4.0 have not been fully realized [13–15].

## 8 PDF p. 2: 1.2. LLM-Based Agents as a Potential Response (859c76b27d50f081:p2:8:fda1d441794e)
1.2. LLM-Based Agents as a Potential Response Large Language Models offer capabilities that are directly relevant to this problem [16]. They are not rule-based systems with predefined logic boundaries. Instead, they can handle the kinds of tasks that have resisted automation until now. Contextual language understanding: an LLM can parse a natural language request such as “the pump is making a strange sound, check if it is safe to continue” and interpret it in context, something that conventional NLP approaches cannot reliably do [13]. Adaptive reasoning and planning: LLMs can generate multi-step action plans for situations that were never explicitly anticipated during system design. This zero-shot reasoning capability is useful in manufacturing environments with high product variety and frequent disruptions [17,18].

## 9 PDF p. 3: 1.2. LLM-Based Agents as a Potential Response (859c76b27d50f081:p3:9:613ffdb469a9)
Knowledge synthesis: an LLM can combine sensor readings, maintenance logs, and technical specifications in a single response, which is exactly what operators currently have to do manually by consulting several separate systems [19]. Natural language interaction: replacing rigid command interfaces with natural lan- guage lowers the cognitive effort required to operate complex systems, reduces the knowl- edge barrier for new operators, and supports the human-centric vision of Industry 5.0 [5,20]. These properties have given rise to the concept of agentic AI: systems that per- ceive their environment, reason about goals, and execute actions to achieve complex objectives [21,22]. Recent work has shown that LLM agents can act as orchestrators in smart factory environments, translating high-level human intent into specific technical operations [17,23–25]. The combination with multi-agent architectures has extended this further [18,26].

## 10 PDF p. 3: 1.3. The Core Problem: Probabilistic AI in Deterministic Environments (859c76b27d50f081:p3:10:a44bf0de0160)
1.3. The Core Problem: Probabilistic AI in Deterministic Environments Deploying probabilistic AI in industrial control environments creates a tension that this paper addresses directly. Safety-critical manufacturing requires determinism, repeatability, and auditability. A machine command must produce the same result every time. A maintenance procedure must follow a validated protocol. Every intervention must be attributable to an authorized person. LLMs are stochastic by nature. The same prompt can produce different outputs across runs. More seriously, LLMs hallucinate: they generate plausible but factually wrong responses [27]. In a general context, a hallucinated answer is an inconvenience. In industrial control, a hallucinated temperature limit could cause equipment damage, production loss, or injury. This is widely recognized as the main barrier to industrial LLM adoption [ 7,27]. Retrieval-Augmented Generation (RAG) helps by grounding responses in verified sources rather than parametric memory alone [13]. Chain-of-thought prompting improves reason- ing transparency. Fine-tuning reduces domain-inappropriate outputs [17]. None of these mitigations is sufficient on its own, however. A structural governance layer is needed–one that constrains what an AI agent can do regardless of what it reasons.

## 11 PDF p. 3: 1.4. Motivation from Industrial Practice in Poland (859c76b27d50f081:p3:11:eafda9bb2309)
1.4. Motivation from Industrial Practice in Poland The architecture described in this paper was not designed in the abstract. It was shaped by empirical findings from an active industrial environment. A survey study was conducted in a large enterprise producing safety-critical components. The full statistical analysis of that study is reported separately by ̇Zarski and Borys [8]. Here we use those findings as a functional specification for the proposed architecture.

## 12 PDF p. 3: 1.4. Motivation from Industrial Practice in Poland (859c76b27d50f081:p3:12:f4154d9d09e2)
The sample comprised n = 117 employees, stratified across management (18%),

## 13 PDF p. 3: 1.4. Motivation from Industrial Practice in Poland (859c76b27d50f081:p3:13:ac2a9f46a709)
technical specialists (18%), quality inspectors (19%), machine operators (9%), and other roles (36%). Three results are directly relevant to the architecture. First, the cognitive gap: Despite the enterprise having MES, ERP , and SCADA systems in active use (utilized by 62% of the workforce), 47% of employees described production management as a complex and difficult process that causes problems. Data availability does not translate into cognitive relief. Second, the oversight imperative: Of the respondents, 47% stated that human over- sight is irreplaceable and that automation should only complement human judgment. Only 35% supported full automation.

## 14 PDF p. 4: 1.4. Motivation from Industrial Practice in Poland (859c76b27d50f081:p4:14:70a85cb1597d)
Third, capability priorities: The three most expected benefits of advanced digital sys- tems were rapid failure and defect detection (26%), speed and precision of order fulfillment (20%), and production control and supervision (13%). These priorities directly shaped the two case studies in Section 5.

## 15 PDF p. 4: 1.5. Problem Statement and Proposed Solution (859c76b27d50f081:p4:15:213984e22584)
1.5. Problem Statement and Proposed Solution The research question is: how can the cognitive flexibility of LLM-based agentic AI be integrated with the deterministic execution requirements of industrial standards (AAS, OPC UA) in a way that is technically sound, empirically motivated, and acceptable to workers in a safety-critical manufacturing context? The proposed solution combines three technology layers: • the Asset Administration Shell (AAS) as a semantic grounding layer, providing the agent with verified, standards-compliant technical knowledge to reduce the risk of hallucination; • OPC UA as a deterministic execution layer, exposing machine capabilities through Methods that encapsulate PLC safety logic and prevent the agent from accessing low-level registers directly; • an LLM-based agentic AI as a cognitive orchestration layer, interpreting natural language inputs and generating structured action plans. All three layers operate under a mandatory HITL framework that implements a cryptographic approval gate. No physical machine action can be executed without opera- tor authorization.

## 16 PDF p. 4: 1.6. Research Contributions (859c76b27d50f081:p4:16:9b20515766c3)
1.6. Research Contributions This paper makes the following contributions:

## 17 PDF p. 4: 1. An architectural model, evaluated through proof-of-concept scenarios, integrating (859c76b27d50f081:p4:17:74e64104cdc4)
1. An architectural model, evaluated through proof-of-concept scenarios, integrating probabilistic LLM agents with deterministic OPC UA execution via AAS semantic grounding, mapped to RAMI 4.0. The model provides a replicable blueprint for cognitive manufacturing systems that maintain deterministic safety guarantees.

## 18 PDF p. 4: 2. A design-level specification and proof-of-concept implementation of a HITL approval (859c76b27d50f081:p4:18:e4169febdc23)
2. A design-level specification and proof-of-concept implementation of a HITL approval mechanism with cryptographic digital signatures, immutable audit logging, and a state-machine execution gate. The mechanism is specified directly from the docu-

## 19 PDF p. 4: 2. A design-level specification and proof-of-concept implementation of a HITL approval (859c76b27d50f081:p4:19:0cf6078e6bc0)
mented safety requirements of a large industrial enterprise (n = 117).

## 20 PDF p. 4: 3. Proof-of-concept evaluation through two case studies: a maintenance scenario (hy- (859c76b27d50f081:p4:20:d6824b986003)
3. Proof-of-concept evaluation through two case studies: a maintenance scenario (hy- draulic pump overheat) with 1.7 s automated processing latency, and a production scheduling scenario with an estimated ∼96% reduction in response time relative to an expert-estimated manual baseline, observed under controlled single-run conditions.

## 21 PDF p. 4: 4. An empirical requirements analysis that bridges workforce sentiment surveys and (859c76b27d50f081:p4:21:5e991f9a54b0)
4. An empirical requirements analysis that bridges workforce sentiment surveys and system architecture design, offering a methodology that can be generalized to other industrial AI contexts.

## 22 PDF p. 4: 5. A structured literature comparison (Section 2) showing that, to the authors’ knowledge, (859c76b27d50f081:p4:22:4ff811a646f8)
5. A structured literature comparison (Section 2) showing that, to the authors’ knowledge, no published approach in the surveyed literature combines AAS semantic grounding, OPC UA deterministic execution, and mandatory cryptographic HITL in a single unified framework.

## 23 PDF p. 5: 1.7. Paper Organization (859c76b27d50f081:p5:23:ecbb04efecd5)
1.7. Paper Organization Section 2 reviews related work across four areas: LLM-based agents in industrial automation, RAG for manufacturing knowledge management, AAS and digital twin inter- operability, and governance frameworks for agentic AI. Section 3 describes the materials and methods. Section 4 presents the proposed architecture. Section 5 reports the proof-of- concept empirical evaluation through two case studies. Section 6 discusses implications and limitations. Section 7 concludes.

## 24 PDF p. 5: 2. Related Work (859c76b27d50f081:p5:24:af39e47cb1cb)
2. Related Work

## 25 PDF p. 5: 2.1. LLM-Based Agents in Industrial Automation (859c76b27d50f081:p5:25:3a023c9884df)
2.1. LLM-Based Agents in Industrial Automation Research on integrating LLMs into industrial automation has expanded quickly over the past two years. Xia et al. [ 17] developed a framework for end-to-end control of automation systems using LLM agents, showing that a hierarchical manager-operator- summarization structure can interpret natural language commands and translate them into machine-executable OPC UA instructions. Their system validates the feasibility of LLM-controlled manufacturing, though it does not address AAS-based semantic grounding and does not include a safety-critical HITL approval mechanism. A follow-up by the same group [ 24] extended this concept to digital twin environ- ments, proposing a multi-agent system for automating simulation model parametrization. The four-role architecture (Observation, Reasoning, Decision, Summarization) manages task complexity effectively, but operates in simulation only. Its applicability to real-time deterministic control with safety constraints remains untested. Zhao et al. [18] focused on intelligent shopfloor management under dynamic distur- bances. Their five-module system replaces pre-defined heuristic negotiation rules with LLM-driven dynamic reasoning, which is a notable improvement for multi-variety, small- batch production. The framework does not use AAS or OPC UA and does not include HITL safeguards, which limits its application in safety-critical settings.

## 26 PDF p. 5: 2.1. LLM-Based Agents in Industrial Automation (859c76b27d50f081:p5:26:2cf63fc90951)
Chen et al. [28] introduced IRCSAD, a five-agent system for generating and testing robot control software. It addresses the development phase effectively but does not operate in runtime control mode and does not integrate semantic standards for asset description. Lim, Vogel-Heuser, and Kovalenko [25] presented a multi-agent manufacturing frame- work in which Product Agents and Resource Agents communicate via natural language to allocate G-code tasks in CNC machining. GPT-4 (OpenAI, San Francisco, CA, USA) outperformed GPT-3.5 for manufacturing-specific tasks in their evaluation. The framework does not address safety governance or the AAS semantic layer. Farahani et al. [ 26] proposed a hybrid agentic AI and multi-agent framework for prescriptive maintenance, combining an LLM Planner Agent with rule-based and Small Language Model (SLM) agents at the edge. A HITL interface ensures transparency and auditability. This is among the most mature work in the field, but the HITL mechanism remains advisory rather than acting as a mandatory cryptographic approval gate for physical actuation. AAS-based semantic grounding is also not used.

## 27 PDF p. 5: 2.2. Retrieval-Augmented Generation for Manufacturing Knowledge Management (859c76b27d50f081:p5:27:d49d5e4a3546)
2.2. Retrieval-Augmented Generation for Manufacturing Knowledge Management RAG has become the preferred technique for grounding LLMs in domain-specific manufacturing knowledge, primarily because hallucination is especially dangerous in industrial settings [29]. Kernan Freire et al. [19] evaluated an LLM-powered knowledge management system at an active manufacturing facility, benchmarking GPT-4 against open- source alternatives (LLaMA, Meta Platforms, Menlo Park, CA, USA; Mistral, Mistral AI, Paris, France). GPT-4 consistently outperformed the others in factuality and completeness. One finding is particularly relevant: factory operators prefer consulting a human expert

## 28 PDF p. 6: 2.2. Retrieval-Augmented Generation for Manufacturing Knowledge Management (859c76b27d50f081:p6:28:b4cc1dd345aa)
when one is available, which supports the HITL approach taken here. The system is limited to information retrieval and does not extend to process control. The use of RAG with structured industrial ontologies is also examined in [ 17,30], where Semantic Web Services described by domain ontologies serve as the factual basis for LLM reasoning in production planning. The present work shares this orientation but relies on standardized AAS submodels and ECLASS dictionaries rather than custom ontologies, which ensures compliance with IEC and IDTA interoperability standards.

## 29 PDF p. 6: 2.3. Asset Administration Shell and Digital Twins as Interoperability Foundations (859c76b27d50f081:p6:29:3db4da92b55f)
2.3. Asset Administration Shell and Digital Twins as Interoperability Foundations The AAS has been established as the standard digital representation of industrial

## 30 PDF p. 6: 2.3. Asset Administration Shell and Digital Twins as Interoperability Foundations (859c76b27d50f081:p6:30:83ee0dde0324)
assets within Industry 4.0 [31,32]. Zhang et al. [33] analysed the three AAS types: Type 1

## 31 PDF p. 6: 2.3. Asset Administration Shell and Digital Twins as Interoperability Foundations (859c76b27d50f081:p6:31:c7b6c0bd807d)
(passive file exchange), Type 2 (active API with runtime updates), and Type 3 (peer-to-peer I4.0 language). Their conclusion is that Type 2 and Type 3 AASs are needed for dynamic digital twin behaviors such as real-time monitoring and adaptive control. The architecture in this paper uses Type 2 AAS, querying its API to give the LLM agent both static technical specifications and up-to-date operational parameters. Pajpach et al. [34] demonstrated practical AAS–OPC UA integration for interoperable digital twin platforms on a modular educational hardware platform. Their work confirms that OPC UA provides the communication backbone across all RAMI 4.0 hierarchy levels, while AAS handles standardized asset description. This architectural principle is extended here: instead of simple variable writes, the agent invokes OPC UA Methods that encapsulate complex PLC logic, preventing direct manipulation of low-level registers. Broader digital twin architectures and their relationships with IoT, AI, and cloud platforms are reviewed in [35–37], establishing that the combination of semantic standards and cognitive AI represents the next maturity level for intelligent manufacturing.

## 32 PDF p. 6: 2.4. Safety Governance and HITL Frameworks for Agentic AI (859c76b27d50f081:p6:32:a7680ea02128)
2.4. Safety Governance and HITL Frameworks for Agentic AI OpenAI [38] defines agentic AI systems as those capable of pursuing complex goals with limited direct supervision. Their baseline safety practices include: constraining the agent’s action space, requiring explicit human approval for consequential actions, ensuring transparency through readable reasoning traces, implementing monitoring for anomalous behavior, and maintaining interruptibility. These principles directly influenced the Approval Gate and Secure Executor Module designs in this work. Legal aspects of autonomous industrial AI are examined by Gervais [6], who identi- fies the “retribution gap”: when an AI agent causes harm, legal liability often cannot be clearly attributed. This is a real concern in safety-critical manufacturing, where a machine misconfiguration could result in product failures with serious consequences. The HITL mechanism proposed here requires cryptographic digital signatures from authorized oper- ators before any physical actuation, creating an immutable audit trail that makes liability attribution possible. The empirical justification for mandatory HITL in this specific industrial context comes from the survey [8] described in Section 1.4.

## 33 PDF p. 6: 2.5. Research Gap and Contribution Positioning (859c76b27d50f081:p6:33:8783f405b87e)
2.5. Research Gap and Contribution Positioning

## 34 PDF p. 6: 2.5. Research Gap and Contribution Positioning (859c76b27d50f081:p6:34:690afcb3e2cb)
Table 1 compares the most relevant related works across five dimensions: LLM-based

## 35 PDF p. 6: 2.5. Research Gap and Contribution Positioning (859c76b27d50f081:p6:35:c76c3cddd543)
orchestration, AAS-based semantic grounding, OPC UA execution layer, HITL safety mechanism, and empirical industrial evaluation.

## 36 PDF p. 7: 2.5. Research Gap and Contribution Positioning (859c76b27d50f081:p7:36:d4fb3e34cd25)
Table 1. Comparison of LLM-based intelligent manufacturing architectures. ✓ = feature present in

## 37 PDF p. 7: 2.5. Research Gap and Contribution Positioning (859c76b27d50f081:p7:37:a6b7d40a61d6)
the cited work; × = feature absent or not addressed.

## 38 PDF p. 7: 2.5. Research Gap and Contribution Positioning (859c76b27d50f081:p7:38:c5895c3ff351)
Reference LLM Orchestration AAS Grounding OPC UA Execution Mandatory HITL Industrial Evaluation Xia et al. [17] (2024) Manager–operator × ✓ × Lab (Stuttgart) Xia et al. [24] (2024) Obs–reason–dec × × × Simulation only Zhao et al. [18] (2024) 5-module MAS × × × Physical shopfloor Farahani et al. [26] (2025) Hybrid LLM + SLM × × Advisory Industrial datasets Lim et al. [25] (2024) PA + RA agents × × × Simulation only Chen et al. [28] (2025) 5-agent IRCSAD × × × Robot dev. lab Kernan Freire [19] (2024) RAG retrieval × × × Factory user study Pajpach et al. [34] (2025) × Type 1 ✓ × Educational platform Zhang et al. [33] (2025) × Analysis × × Conceptual Shi et al. [39] (2026) RAG + CoT Type 2 × × Machining center (sim.) Shi et al. [40] (2024) Semantic search SMT × × Injection molding

## 39 PDF p. 7: 2.5. Research Gap and Contribution Positioning (859c76b27d50f081:p7:39:cf535542b818)
Proposed (2026) Cognitive loop Type 2 AAS Methods Cryptographic Industrial ( n = 117)

## 40 PDF p. 7: 2.5. Research Gap and Contribution Positioning (859c76b27d50f081:p7:40:2c1b854ee552)
The pattern is clear: within the surveyed literature, no published work combines all three components, namely AAS semantic grounding, OPC UA deterministic execution, and mandatory HITL with cryptographic approval, within a unified LLM-orchestrated architecture evaluated through empirically derived industrial requirements. Approaches that address the cognitive intelligence layer (LLM agents) tend to skip standardized inter- operability; those that address interoperability (AAS, OPC UA) typically lack cognitive orchestration. Recent work by Shi et al. [ 39,40] shows growing interest in AAS + LLM combinations for capability matching and quality control, but neither study incorporates OPC UA as a deterministic execution layer or enforces mandatory human authorization. The present paper addresses this gap.

## 41 PDF p. 7: 2.5. Research Gap and Contribution Positioning (859c76b27d50f081:p7:41:316f6fe70149)
The single “Mandatory HITL” column in Table 1 simplifies a distinction that matters

## 42 PDF p. 7: 2.5. Research Gap and Contribution Positioning (859c76b27d50f081:p7:42:b9c55b4ffb1f)
in practice, and a more nuanced reading is warranted. Farahani et al. [ 26] implement a command-line HITL interface with audit logging that lets a domain expert review reasoning traces and accept or reject prescriptive recommendations; the authors describe this oversight explicitly as “a supervisory mechanism rather than a technical requirement” [26]. In their proof-of-concept, no physical machine action occurs and OPC UA integration is listed as future work, so the question of structural enforcement at the moment of actuation does not yet arise. The cryptographic approval gate proposed here differs in two respects relevant to safety-critical actuation. First, it is structurally blocking: the Secure Executor Module’s state machine cannot transition to EXECUTING without a valid signed token, so disengagement from the dashboard cannot accidentally permit an action. Second, the signed token binds operator identity to the specific plan and to the reasoning trace shown at approval time, producing an attributable record sufficient to address the legal “retribution gap” [6]. This is complementary to, rather than a substitute for, OPC UA role-based access control: RBAC authorises a software client to invoke a Method but does not require, attribute, or document a human decision at the moment of physical actuation. The contribution of the proposed work is therefore not the discovery that human oversight matters, which is well

## 43 PDF p. 7: 2.5. Research Gap and Contribution Positioning (859c76b27d50f081:p7:43:5a6459225a6b)
established [38,41], but the integration of that oversight as a non-bypassable structural constraint within the AAS–OPC UA execution chain.

## 44 PDF p. 7: 3. Materials and Methods (859c76b27d50f081:p7:44:50fa81733fa5)
3. Materials and Methods The research methodology combines three elements: (1) empirical requirements engi- neering from industrial surveys, (2) constructive design research grounded in Industry 4.0 and 5.0 standards, and (3) proof-of-concept implementation with scenario-based evalu- ation [1,5]. Using only empirical studies of existing systems would not reveal what is technically possible; using only theoretical design would risk missing what the industry actually needs. The combination avoids both problems.

## 45 PDF p. 8: 3.1. Empirical Basis: Industrial Survey Methodology (859c76b27d50f081:p8:45:c816f0669625)
3.1. Empirical Basis: Industrial Survey Methodology

## 46 PDF p. 8: 3.1.1. Study Context and Enterprise Profile (859c76b27d50f081:p8:46:545f2bc40ff6)
3.1.1. Study Context and Enterprise Profile The survey was conducted in a large enterprise producing safety-critical components. It was selected for four reasons: it operates in a sector with strict regulatory requirements; it has a mature digital infrastructure (MES, ERP , SCADA in active use), which provides a realistic context for AI integration; its workforce spans the full range of roles relevant to manufacturing AI adoption; and it represents a segment of industry that has not been studied previously in the context of LLM-based industrial AI. The enterprise employs approximately 250 people across production, engineering, quality assurance, logistics, and management. Production involves high-complexity, low-to- medium volume items with strict dimensional tolerances and full traceability requirements. This context differs from high-volume assembly and presents distinct challenges: each production order is largely unique, disruption events are frequent, and the cost of a quality defect reaching the field is high.

## 47 PDF p. 8: 3.1.2. Sampling Strategy and Instrument Design (859c76b27d50f081:p8:47:a8e4614f2106)
3.1.2. Sampling Strategy and Instrument Design A purposive stratified sampling strategy was used to ensure representation across

## 48 PDF p. 8: 3.1.2. Sampling Strategy and Instrument Design (859c76b27d50f081:p8:48:47e586cbb57b)
all organizational levels. The sample comprised five strata: management ( n = 21, 18%),

## 49 PDF p. 8: 3.1.2. Sampling Strategy and Instrument Design (859c76b27d50f081:p8:49:6b05f43fd3c1)
technical specialists and engineers ( n = 21, 18%), quality assurance inspectors ( n = 22,

## 50 PDF p. 8: 3.1.2. Sampling Strategy and Instrument Design (859c76b27d50f081:p8:50:0b4bb1486d19)
19%), machine operators and technicians (n = 11, 9%), and other support functions (n = 42,

## 51 PDF p. 8: 3.1.2. Sampling Strategy and Instrument Design (859c76b27d50f081:p8:51:f2923d774102)
36%). Total: n = 117.

## 52 PDF p. 8: 3.1.2. Sampling Strategy and Instrument Design (859c76b27d50f081:p8:52:11f5161d94d6)
The survey instrument had four modules: Module A—digital technology familiarity (8 items):assessed respondents’ familiarity with and usage of digital systems deployed in the enterprise. Response format: 5-point

## 53 PDF p. 8: 3.1.2. Sampling Strategy and Instrument Design (859c76b27d50f081:p8:53:c3593e813120)
Likert scale (1 = never/not familiar, 5 = daily/expert-level).

## 54 PDF p. 8: 3.1.2. Sampling Strategy and Instrument Design (859c76b27d50f081:p8:54:be14f0a12e77)
Module B—perceived complexity of production management (6 items): assessed the subjective difficulty of production management tasks. This module was designed to operationalize the cognitive gap construct. Module C—attitudes toward AI autonomy (7 items): probed comfort with AI systems performing specific decision types at varying levels of human oversight, from information- only (no autonomy) to fully autonomous execution. Response format: 5-point Likert scale. Module D—prioritized benefits of digital systems (10 items, forced ranking): re- spondents ranked ten candidate benefits of advanced digital manufacturing systems and selected their top three priorities. The instrument was piloted with eight enterprise employees (not in the final sample) and revised based on feedback on item clarity and relevance.

## 55 PDF p. 8: 3.1.3. Data Collection and Analysis (859c76b27d50f081:p8:55:7f71bcb9e429)
3.1.3. Data Collection and Analysis Surveys were administered on paper during scheduled team meetings across all pro- duction shifts, ensuring coverage of morning, afternoon, and night operations. Participation was anonymous. Data collection ran over four weeks. Descriptive statistics (frequencies, means, standard deviations) and cross-tabulation by role stratum were used to analyze the data. The Kruskal–Wallis test was applied to Likert- scale items that were not normally distributed (Shapiro–Wilk test confirmed non-normality for 6 of 21 scaled items, p < 0.05). Open-ended items were analyzed by thematic coding.

## 56 PDF p. 9: 3.1.4. Key Survey Results (859c76b27d50f081:p9:56:37c2cf4bc56b)
3.1.4. Key Survey Results

## 57 PDF p. 9: 3.1.4. Key Survey Results (859c76b27d50f081:p9:57:09b5c298b870)
Table 2 summarizes the findings that shaped architectural design decisions.

## 58 PDF p. 9: 3.1.4. Key Survey Results (859c76b27d50f081:p9:58:6f3dcf52869a)
Table 2. Key survey findings (n = 117) with architectural implications.

## 59 PDF p. 9: 3.1.4. Key Survey Results (859c76b27d50f081:p9:59:a95479ccd7da)
Finding Statistic Architectural Implication IT systems manage production better than traditional methods 89% agree Validates AI integration direction Production management perceived as “complex and difficult” 47% Primary motivation for LLM cognitive layer IoT rated as “very good solution” for production management 75% Confirms sensor data foundation for AI grounding SCADA utilized regularly in workflow 62% Existing digital infrastructure for integration “Humans are irreplaceable” 47% Motivates HITL mechanism Support for full automation 35% Defines upper bound of acceptable autonomy Rapid failure/defect detection—top priority 26% Drives Case Study 1 (maintenance) Speed and precision of order fulfillment—second priority 20% Drives Case Study 2 (scheduling) Control and supervision over production—third priority 13% Validates dashboard/monitoring design Digital technologies are critical for production 79% Confirms organizational readiness Cross-tabulation revealed that resistance to full automation was substantially higher

## 60 PDF p. 9: 3.1.4. Key Survey Results (859c76b27d50f081:p9:60:1b56977e0851)
among machine operators ( M = 2.1 on the 5-point autonomy scale) than among man-

## 61 PDF p. 9: 3.1.4. Key Survey Results (859c76b27d50f081:p9:61:37fc90a28ad9)
agement (M = 3.2, p = 0.032, Kruskal–Wallis). This has a practical implication for HITL

## 62 PDF p. 9: 3.1.4. Key Survey Results (859c76b27d50f081:p9:62:a670f8593deb)
design: approval workflows need to be accessible and intuitive for shop-floor personnel,

## 63 PDF p. 9: 3.1.4. Key Survey Results (859c76b27d50f081:p9:63:996f8957bbc9)
not only for management-level users. The machine-operator subgroup (n = 11) is small,

## 64 PDF p. 9: 3.1.4. Key Survey Results (859c76b27d50f081:p9:64:f1ad3119db87)
and the cross-tabulation result should be read as suggestive rather than definitive. Interpreting the 47% finding and the limits of generalisability. The 47% of respon- dents stating that “humans are irreplaceable” does not constitute an absolute majority, and 35% indicated support for full automation; the remaining 18% are distributed across intermediate positions that the present study does not analyse in detail. The 47% figure should therefore not be presented as a universal mandate for mandatory HITL. Adop- tion of mandatory HITL in the proposed architecture is motivated by a combination of factors: the survey signal of substantial workforce demand for human oversight, the docu- mented industrial safety and accountability requirements of the studied enterprise, and broader governance considerations for AI-driven actuation in safety-critical cyber-physical systems [6,38]. The architecture was deliberately designed conservatively to prioritise traceability, operator accountability, and regulatory compliance in environments where autonomous task execution may have physical consequences. The survey provided contex- tual support for, but was not the sole driver of, the mandatory HITL design principle. The findings themselves are subject to context-dependence: the study was conducted in a single large enterprise producing safety-critical components, with purposive stratified sampling, so quantitative results may not transfer directly to other industries, cultural settings, or

## 65 PDF p. 9: 3.1.4. Key Survey Results (859c76b27d50f081:p9:65:054a3dfb2a33)
organisational scales. The survey is used in this paper as a functional specification for one industrial context, not as evidence of a universal requirement; further empirical work in different sectors and regions is needed to assess cross-context generalisability.

## 66 PDF p. 9: 3.2. System Components and Technical Standards (859c76b27d50f081:p9:66:57bef3015cbc)
3.2. System Components and Technical Standards

## 67 PDF p. 9: 3.2.1. Asset Administration Shell (AAS)—Semantic Layer (859c76b27d50f081:p9:67:a2b40908c141)
3.2.1. Asset Administration Shell (AAS)—Semantic Layer The AAS acts as the standardized digital representation of industrial assets in the pro- posed architecture. It is configured as a Type 2 AAS [33], providing both static and dynamic data via a REST API. Two submodels are used, structured according to IDTA specifications

## 68 PDF p. 9: 3.2.1. Asset Administration Shell (AAS)—Semantic Layer (859c76b27d50f081:p9:68:95202194bc75)
(IDTA-01001-3-0, v3.0, 2023 [42]) with ECLASS as the semantic reference dictionary:

## 69 PDF p. 10: 3.2.1. Asset Administration Shell (AAS)—Semantic Layer (859c76b27d50f081:p10:69:9d2844ed07fb)
TechnicalData submodel: contains the static asset specification, including physical and mechanical parameters, operational limits, maintenance schedules, component identi- fiers, and approved operational procedures. Every property has a semanticId referencing an ECLASS code—for example, temperature limit: 0173-1#AA-AAF542#002. This means the LLM agent receives not just a numerical value but a semantically identified parameter with a standardized meaning, which removes the ambiguity that tends to produce hallucinations in unconstrained LLM-industrial integrations. OperationalData submodel: contains dynamic runtime values updated from OPC UA telemetry, including current sensor readings (temperature, pressure, vibration, speed), operating hours, current status, last intervention records, and active alarms. The default polling interval is 5 s for production scenarios and 1 s for maintenance-critical assets. The AAS is implemented on Eclipse BaSyx (Java V2, 2.0.0-milestone-09; eclipse.dev/basyx), which provides a production-ready implementation of the IDTA AAS specification with

## 70 PDF p. 10: 3.2.1. Asset Administration Shell (AAS)—Semantic Layer (859c76b27d50f081:p10:70:ec2a18c32b61)
REST API endpoints conforming to the AAS Part 2 specification (IDTA-01002-3-0, v3.0,

## 71 PDF p. 10: 3.2.1. Asset Administration Shell (AAS)—Semantic Layer (859c76b27d50f081:p10:71:21cb0f56e720)
2023 [43]).

## 72 PDF p. 10: 3.2.2. OPC UA—Execution Layer (859c76b27d50f081:p10:72:8a39cbc62409)
3.2.2. OPC UA—Execution Layer OPC UA (IEC 62541, v1.05, 2021) is the execution layer of the architecture. A key design decision—taken from Xia et al. [17] and refined here—is that the system invokes OPC UA Methods rather than writing directly to OPC UA variables. The distinction matters. OPC UA Methods are server-side functions that encapsulate validated control logic within the PLC. When the agent calls a Method with a parameter, the PLC’s built-in validation logic checks the value before executing. An incorrectly reasoned parameter will be rejected by the Method if it falls outside the defined safe range, regardless of the LLM’s confidence. The AI agent therefore cannot bypass PLC safety logic. Methods exposed in the prototype: SetSpeed(value: Float), SetTemperatureSetpoint(value: Float), CreateMaintenanceTicket(description: String), SetOperationalMode(mode: Enum), Reset- FaultState(), and RequestInspection(priority: Enum). The OPC UA server uses Certificate-Based Authentication and Role-Based Access Control (RBAC). The Secure Executor Module holds the credentials required to invoke control methods. The LLM Orchestrator does not have access to these credentials, so a compromised LLM cannot trigger machine actions directly.

## 73 PDF p. 10: 3.2.3. LLM-Based Agentic AI—Cognitive Layer (859c76b27d50f081:p10:73:39b1cfb3766d)
3.2.3. LLM-Based Agentic AI—Cognitive Layer The cognitive layer uses a Large Language Model as an autonomous agent within the architectural constraints described above. The implementation uses OpenAI GPT-4o as the primary model, with GPT-4o-mini as a fallback for classification subtasks to reduce latency. System prompt architecture: the agent’s behavior is governed by a structured system prompt with five components:

## 74 PDF p. 10: 1. Role definition: the agent is defined as an industrial AI assistant with read access to (859c76b27d50f081:p10:74:64c67c20dfd0)
1. Role definition: the agent is defined as an industrial AI assistant with read access to AAS data and the ability to propose (not execute) OPC UA Method calls.

## 75 PDF p. 10: 2. AAS context injection: at initialization and with each query, the relevant AAS sub- (859c76b27d50f081:p10:75:8c17baf04523)
2. AAS context injection: at initialization and with each query, the relevant AAS sub- model data is retrieved and injected into the prompt.

## 76 PDF p. 10: 3. Approved Method catalog: a machine-readable description of all OPC UA Methods (859c76b27d50f081:p10:76:5504e06c6728)
3. Approved Method catalog: a machine-readable description of all OPC UA Methods available for the target asset, including parameter types, valid ranges, and preconditions.

## 77 PDF p. 10: 4. Standard operating procedures (SOPs): abbreviated text from the enterprise’s main- (859c76b27d50f081:p10:77:4cad77cdf071)
4. Standard operating procedures (SOPs): abbreviated text from the enterprise’s main- tenance SOPs.

## 78 PDF p. 10: 5. Output format specification: the agent produces structured JSON containing: (859c76b27d50f081:p10:78:f11cb1935fca)
5. Output format specification: the agent produces structured JSON containing: (a) reasoning_trace, (b) proposed_actions, (c) risk_classification (LOW/MEDIUM/HIGH/ CRITICAL), and (d) confidence_score (0.0–1.0).

## 79 PDF p. 11: 5. Output format specification: the agent produces structured JSON containing: (859c76b27d50f081:p11:79:b7fdf9a438d4)
RAG implementation [ 13,16]: semantic grounding uses a two-stage pipeline. In stage 1, the LLM parses the input alert to identify the relevant AssetID and phenomenon (e.g., temperature, vibration). In stage 2, the AAS API is queried for the TechnicalData and OperationalData submodels of that asset. The retrieved JSON is formatted as structured text and injected into the context window before the generation step. This keeps the agent’s responses anchored to current, asset-specific technical reality rather than to knowledge acquired during pre-training from unrelated sources.

## 80 PDF p. 11: 3.3. Architectural Design Methodology (859c76b27d50f081:p11:80:798e7bbd1cf1)
3.3. Architectural Design Methodology

## 81 PDF p. 11: 3.3.1. RAMI 4.0 Alignment (859c76b27d50f081:p11:81:0de000b39671)
3.3.1. RAMI 4.0 Alignment The integration strategy follows the RAMI 4.0 three-dimensional hierarchy [ 11]. The proposed architecture maps to the layer axis as follows: • Asset layer: physical machines instrumented with sensors and connected to OPC UA servers. • Integration layer: OPC UA servers and the AAS OperationalData submodel, provid- ing the real-time link between physical reality and digital representation. • Communication layer: REST API for AAS access, OPC UA binary protocol for PLC communication, HTTPS for the HITL dashboard. • Information layer: AAS with TechnicalData and OperationalData submodels, which act as the semantic grounding source for the LLM agent. • Functional layer: LLM Orchestrator and Secure Executor Module, implementing the Cognitive Loop. • Business layer: Approval Dashboard, operated by authorized personnel, forming the HITL interface.

## 82 PDF p. 11: 3.3.2. The Cognitive Loop Design Pattern (859c76b27d50f081:p11:82:38d81c765f46)
3.3.2. The Cognitive Loop Design Pattern The central design pattern is the Cognitive Loop: a sequential control flow that sepa- rates probabilistic AI decision-making from physical execution. The invariant it enforces is simple: no physical action can result from AI reasoning alone. The sequence is: Perception (AAS retrieval) → Reasoning (LLM generation) → Validation (HITL approval) → Action (OPC UA execution) → Feedback (AAS update). Safety here is a structural property, not a correctness assumption. The LLM does not need to produce perfect outputs—it needs to produce outputs that a qualified operator can evaluate. If the operator approves, execution proceeds; if not, the plan expires. This is analogous to defense-in-depth in industrial cybersecurity, where multiple independent layers ensure that no single failure point causes a breach.

## 83 PDF p. 11: 3.3.3. Secure Executor Module (859c76b27d50f081:p11:83:a6b4eba0abb7)
3.3.3. Secure Executor Module The Secure Executor Module (SEM) is the sole authorized component for OPC UA Method invocation. Its key properties are: • State machine: The SEM operates with states IDLE → PLAN_RECEIVED → WAIT_ FOR_APPROVAL → EXECUTING → COMPLETED/FAILED. The EXECUTING state can only be entered from WAIT_FOR_APPROVAL upon receipt of a valid crypto- graphic token. • Token validation: authorization tokens are issued by the dashboard’s signing server after receiving a valid operator digital signature (RSA-2048, stored on a hardware security module or smart card).

## 84 PDF p. 12: 3.3.3. Secure Executor Module (859c76b27d50f081:p12:84:39cde35d4083)
• Action scope limiting: The SEM maintains a whitelist of permitted OPC UA Methods per asset. Any plan referencing a Method outside the whitelist is rejected without execution and flagged for review. • Timeout handling: if the approval gate is not resolved within a configurable timeout (10 min for standard scenarios, 3 min for HIGH/CRITICAL risk), the plan expires automatically. Cryptographic key lifecycle. The architecture specifies the following requirements for production deployment: (1) issuance—operator key pairs are generated by an enterprise PKI and provisioned exclusively onto an HSM, never exposed in software; (2) rotation—keys are rotated on a configurable schedule (recommended annually or on role change); (3) revo- cation—on token loss or compromise, the certificate is revoked via CRL or OCSP , which the SEM checks before accepting any token; (4) dual authorization for CRITICAL risk—plans at CRITICAL risk require co-authorization from two independent operators, preventing single-operator errors or coercion [6,38]. These are prerequisites for TRL 6 deployment and are not implemented in the current proof-of-concept, which uses a simulated signing server. Authorization token structure and binding. The authorization token is a signed JSON Web Token (JWT, RFC 7519) with the following claims:iss (signing-server identifier), sub (operator identifier bound to the X.509 certificate fingerprint), plan_id (UUID of the

## 85 PDF p. 12: 3.3.3. Secure Executor Module (859c76b27d50f081:p12:85:bc4cb247e63c)
specific action plan being authorised), plan_hash (SHA-256 digest of the canonicalised JSON plan, including the ordered list of OPC UA Method calls, parameter values, and target AssetIDs), rationale_hash (SHA-256 of the reasoning trace shown to the operator at approval time), aas_snapshot_hash (SHA-256 of the AAS submodel values retrieved during plan generation), risk_class (LOW/MEDIUM/HIGH/CRITICAL), iat (issuance timestamp), exp (expiry timestamp matching the configured timeout), jti (single-use token identifier), and nonce (server-issued challenge bound to the WAIT_FOR_APPROVAL state of the specific SEM instance). The token is signed by the operator’s private key under the PS256 algorithm (RSA-PSS with SHA-256, RFC 7518), keeping the existing RSA-2048 key material. Before execution, the SEM (i) verifies the operator signature against the certificate chain anchored at the enterprise root CA; (ii) checks certificate validity against the CRL/OCSP service; (iii) recomputes plan_hash, rationale_hash, and aas_snapshot_hash locally and compares them with the values inside the token, so any post-approval modification of the plan, reasoning trace, or AAS context invalidates the token; (iv) rejects any token whose jti has already been seen (single-use semantics), or whose nonce does not match the current SEM state (replay protection across SEM instances); and (v) rejects any token with exp in the past. Audit log structure. Each Cognitive Loop cycle produces an append-only audit

## 86 PDF p. 12: 3.3.3. Secure Executor Module (859c76b27d50f081:p12:86:4e83a26e746c)
record containing: timestamp; AssetID; LLM model identifier and version; full reasoning trace; AAS submodel snapshot used as RAG context; proposed plan as canonicalised JSON; risk classification and confidence score; operator identifier and certificate finger- print; verbatim copy of the JWT used for authorisation; OPC UA execution outcome (suc- cess/failure/diagnostic codes); and post-execution AAS update. Records are chained via a hash-of-previous-record field, producing a tamper-evident log in which any retroactive modification breaks the hash chain. In production deployment, records would addition- ally be written to write-once-read-many (WORM) storage and time-stamped against an external trusted time source to support forensic and regulatory audit (EU AI Act logging obligations [44]).

## 87 PDF p. 13: 3.3.3. Secure Executor Module (859c76b27d50f081:p13:87:e76a5ccad2b3)
Boundaries of the proof-of-concept implementation. The current HITL implemen- tation demonstrates the feasibility of a cryptographically enforced authorization logic, not a complete, production-certified security system. The current TRL 4 prototype imple- ments the JWT structure, plan/rationale hashing, and jti/nonce replay protection, with operator signatures generated by a simulated signing server rather than by hardware- backed keys. PKI integration, HSM-resident key storage, certificate lifecycle management, CRL/OCSP-based revocation, multi-factor operator authentication, dual-approval work- flows for CRITICAL plans, and WORM-backed log storage are compatible with but not implemented within the current prototype, and represent the planned extension path toward TRL 6 in line with industrial cybersecurity practice [ 6,38]. The present contribution is the architectural integration of these mechanisms into the AAS–OPC UA–LLM execution chain as a non-bypassable structural constraint, not the delivery of a production-certified cybersecurity system. While the current work demonstrates the architectural feasibility of mandatory HITL cryptographic enforcement, production-ready implementation would require integration with a mature industrial cybersecurity and management infrastructure. The authorization token structure, the binding of the token to a specific plan and

## 88 PDF p. 13: 3.3.3. Secure Executor Module (859c76b27d50f081:p13:88:780dee253fb8)
reasoning trace, and the five-step SEM verification procedure are summarised in Figure 1.

## 89 PDF p. 13: 3.3.3. Secure Executor Module (859c76b27d50f081:p13:89:676580eec3b8)
Figure 1. Authorization token structure and SEM five-step verification procedure. The signed JWT

## 90 PDF p. 13: 3.3.3. Secure Executor Module (859c76b27d50f081:p13:90:45e4f812c24b)
binds operator identity to plan, reasoning trace, and AAS context via SHA-256 hashes; jti (single- use) and nonce (per-SEM-instance) provide replay protection; the Secure Executor Module verifies signature, certificate validity, recomputed hashes, identifier freshness, and expiry before unlocking the EXECUTING state. Source: own elaboration.

## 91 PDF p. 13: 3.3.4. Evaluation Approach (859c76b27d50f081:p13:91:e7a7057f1417)
3.3.4. Evaluation Approach The architecture was evaluated through scenario-based testing, which is consistent with the methodology used in closely related works [ 17,24,26] and appropriate for a TRL 4 proof-of-concept. A live production trial would require a multi-month commission- ing and safety validation process that is beyond the scope of this study. The evaluation involved: (1) a simulated OPC UA server modeling two industrial assets with realistic parameter values derived from enterprise documentation; (2) AAS submodels populated with technical specifications from that same documentation; and (3) scripted test scenarios executed with three qualified engineers serving as operators for the HITL approval steps. Performance metrics were captured automatically by the logging subsystem, with timestamps recorded for each Cognitive Loop phase transition. Human deliberation time was measured as the interval between the dashboard notification and receipt of the authorization token. It should be noted explicitly that each case study was a single scripted run under controlled laboratory conditions. Reported latency values indicate architectural feasibility, not statistically validated performance. Variability due to LLM inference latency, network conditions, and operator response time was not characterized across repeated trials. This is a recognized limitation addressed in Section 6.7.

## 92 PDF p. 14: 3.3.4. Evaluation Approach (859c76b27d50f081:p14:92:84bf41b84ac0)
Origin of the manual baseline values. The manual baselines used as comparators

## 93 PDF p. 14: 3.3.4. Evaluation Approach (859c76b27d50f081:p14:93:094f7b56652f)
in Case Studies 1 and 2 (8–15 min for failure response, 25–40 min for order rerouting,

## 94 PDF p. 14: 3.3.4. Evaluation Approach (859c76b27d50f081:p14:94:3d12a28b506c)
5–10 min for operator notification, 20 min for manual documentation in Section 6) were

## 95 PDF p. 14: 3.3.4. Evaluation Approach (859c76b27d50f081:p14:95:8e58083b9387)
derived from expert estimates obtained during enterprise consultations with industrial practitioners (maintenance technicians, production planners, and quality specialists) and from informal observations of existing operational workflows in the studied enterprise. They were not obtained through instrumented time-and-motion studies under repeated measurement, nor sampled across multiple production environments. Their function in this study is to provide representative contextual benchmarks for comparison rather than statistically validated baseline values, an approach consistent with the methodology used

## 96 PDF p. 14: 3.3.4. Evaluation Approach (859c76b27d50f081:p14:96:26f46b775fc1)
in comparable TRL 4 proof-of-concept studies in the field [ 17,19,24,26]. The percentage

## 97 PDF p. 14: 3.3.4. Evaluation Approach (859c76b27d50f081:p14:97:cd514531c1e4)
reductions reported in Section 5 should therefore be read as indicative comparative observa- tions characterising the order of magnitude of potential improvement, not as quantitatively validated performance gains. Empirical baseline measurement across multiple production environments is identified in Section 6.7 as a prerequisite for moving toward TRL 6.

## 98 PDF p. 14: 4. Results: Proposed Architecture (859c76b27d50f081:p14:98:cd8f543cb011)
4. Results: Proposed Architecture This section presents the proposed architecture as the design outcome of the empirical requirements engineering described in Section 3. The architecture is described through three subsections: the layered organisation mapped onto RAMI 4.0 (Section 4.1), the seven- phase Cognitive Loop (Section 4.2), and the mandatory Human-in-the-Loop mechanism (Section 4.3). The preliminary proof-of-concept empirical evaluation of the architecture is reported separately in Section 5.

## 99 PDF p. 14: 4.1. Architectural Layers (859c76b27d50f081:p14:99:0214884e041e)
4.1. Architectural Layers The system has four hierarchical layers that map to RAMI 4.0 and reflect the empirical requirements from the survey [5]. Layer 1—business layer (human supervision). The Approval Dashboard sits at the top. No critical command is executed without operator validation, which directly addresses the 47% of the surveyed workforce who view human oversight as irreplaceable [8]. The dashboard shows: (a) the LLM agent’s full reasoning trace, (b) the proposed OPC UA Method call in human-readable format, (c) the AAS technical parameters that informed the decision, and (d) a risk classification. The operator issues a cryptographic signature (RSA-2048) that is time-stamped and stored in an immutable audit log. Layer 2—functional layer (cognitive logic). The LLM Orchestrator lives here. It is decoupled from direct execution—it can only propose plans to the Secure Executor Module, which implements the “security by design” principle [38]. Layer 3—information layer (semantic data). The AAS operates as a Type 2 AAS [33], providing static and dynamic data via a REST API. All data points are semantically ref- erenced using ECLASS dictionaries [9]. Two submodels are active: TechnicalData (static operational limits, material specifications, component identifiers) and OperationalData (dynamic runtime values from OPC UA telemetry). Layer 4—integration and asset layer. The OPC UA server exposes machine function-

## 100 PDF p. 14: 4.1. Architectural Layers (859c76b27d50f081:p14:100:5519cba81321)
ality through Methods rather than direct variable access, abstracting hardware complexity while preventing the agent from manipulating low-level registers [45]. This follows the design principles established by Pajpach et al. [34] and Xia et al. [17].

## 101 PDF p. 14: 4.1. Architectural Layers (859c76b27d50f081:p14:101:c2a8cd63bfaf)
The architectural data flow is shown in Figure 2.

## 102 PDF p. 15: 4.1. Architectural Layers (859c76b27d50f081:p15:102:819fa9041e83)
Figure 2. AAS–OPC UA–LLM system architecture mapped onto RAMI 4.0 layers. The Authorization T oken

## 103 PDF p. 15: 4.1. Architectural Layers (859c76b27d50f081:p15:103:af86d5a6f129)
block in the Business Layer follows the signed JWT structure detailed in Figure 1. Source:own elaboration.

## 104 PDF p. 16: 4.2. Cognitive Layer and Data Flow (859c76b27d50f081:p16:104:a0eedbf75b63)
4.2. Cognitive Layer and Data Flow

## 105 PDF p. 16: 4.2. Cognitive Layer and Data Flow (859c76b27d50f081:p16:105:f4133cf40021)
The LLM Orchestrator follows a seven-phase Cognitive Loop (Figure 3):

## 106 PDF p. 16: 4.2. Cognitive Layer and Data Flow (859c76b27d50f081:p16:106:705da0a5908d)
Figure 3. Seven-phase Cognitive Loop of the LLM agent. Phase 6 (Deterministic Execution) invokes

## 107 PDF p. 16: 4.2. Cognitive Layer and Data Flow (859c76b27d50f081:p16:107:f5e2ff2db893)
the SEM verification procedure detailed in Figure 1. Source: own elaboration.

## 108 PDF p. 17: 1. Intent recognition: the agent parses the operator’s natural language command or (859c76b27d50f081:p17:108:030acfb5f6fb)
1. Intent recognition: the agent parses the operator’s natural language command or SCADA alert to identify the target asset (AssetID) and the observed phenomenon (e.g., temperature, vibration, pressure).

## 109 PDF p. 17: 2. Semantic grounding (RAG): Before generating any response, the agent queries the (859c76b27d50f081:p17:109:cbd3bc9cf15f)
2. Semantic grounding (RAG): Before generating any response, the agent queries the AAS TechnicalData submodel to validate parameter names and retrieve operational limits by ECLASS code. This step reduces the risk of hallucination [13,16].

## 110 PDF p. 17: 3. Telemetry comparison: Real-time values are retrieved from the OPC UA server (859c76b27d50f081:p17:110:70b202872d77)
3. Telemetry comparison: Real-time values are retrieved from the OPC UA server and compared against AAS limits. The deviation magnitude is calculated and risk-classified.

## 111 PDF p. 17: 4. Plan generation: if a limit violation is detected, the agent constructs a structured (859c76b27d50f081:p17:111:3f76984913cd)
4. Plan generation: if a limit violation is detected, the agent constructs a structured sequence of OPC UA Method calls, formatted as JSON.

## 112 PDF p. 17: 5. HITL approval gate: The plan is suspended in WAIT_FOR_APPROVAL. The JSON (859c76b27d50f081:p17:112:1b4025b13a3d)
5. HITL approval gate: The plan is suspended in WAIT_FOR_APPROVAL. The JSON payload, including the full reasoning trace, is sent to the HMI Dashboard. Physical execution is blocked until a cryptographic signature is received.

## 113 PDF p. 17: 6. Deterministic execution: the Secure Executor Module translates the approved plan (859c76b27d50f081:p17:113:fa5a8a55bc04)
6. Deterministic execution: the Secure Executor Module translates the approved plan into OPC UA Method calls, executed by the PLC.

## 114 PDF p. 17: 7. Feedback loop: the OPC UA server confirms the action, and the AAS OperationalData (859c76b27d50f081:p17:114:82a8d309ceb9)
7. Feedback loop: the OPC UA server confirms the action, and the AAS OperationalData submodel is updated.

## 115 PDF p. 17: 4.3. The Human-in-the-Loop Mechanism (859c76b27d50f081:p17:115:710d5f093142)
4.3. The Human-in-the-Loop Mechanism The HITL mechanism is not a user interface feature—it is a structural architectural constraint. The Secure Executor Module is implemented as a state machine that can only transition from WAIT_FOR_APPROVAL to EXECUTING on receipt of a valid crypto- graphic token. There is no code path that bypasses this. The design follows the OpenAI governance framework [ 38] and regulatory frameworks for autonomous systems in critical infrastructure [6]. The cryptographic signature serves two purposes. First, it requires a deliberate action by the operator—approval cannot happen accidentally. Second, it creates an attributable audit record linking every physical machine action to a specific, identified, authorized person. This addresses the legal “retribution gap” identified by Gervais [6], where liability for AI-caused harm cannot be traced to anyone.

## 116 PDF p. 17: 5. Proof-of-Concept Evaluation of the Architecture (859c76b27d50f081:p17:116:3bb1762b6279)
5. Proof-of-Concept Evaluation of the Architecture This section reports a preliminary proof-of-concept evaluation of the architecture described in Section 4. Two scripted case studies were executed under controlled laboratory conditions, each as a single instrumented run with three qualified engineers participating in the HITL approval step. The results characterise the order of magnitude of potential operational improvement and confirm the architectural feasibility of the design; they are not statistically validated performance benchmarks. The empirical requirements engineering

## 117 PDF p. 17: 5. Proof-of-Concept Evaluation of the Architecture (859c76b27d50f081:p17:117:0dc9137aa92e)
reported in Section 3 (grounded in the n = 117 survey [8]) is methodologically sound,

## 118 PDF p. 17: 5. Proof-of-Concept Evaluation of the Architecture (859c76b27d50f081:p17:118:92f31dc5956d)
whereas the architectural evaluation reported here is preliminary; the methodological origin of the manual baselines, including the absence of instrumented time-and-motion measurement, is also described in Section 3. Terminology used throughout this section. Three latency notions are used consis- tently in the case studies, the comparative table, and the discussion: • System latency: Time from alert dispatch to plan generation completion. This corre- sponds to pure AI and system processing and explicitly excludes the time taken by the human operator to review and approve the proposed plan.

## 119 PDF p. 18: 5. Proof-of-Concept Evaluation of the Architecture (859c76b27d50f081:p18:119:d8e88b53c70b)
• End-to-end latency: Total time from alert dispatch to physical execution confirmation by the OPC UA server. This includes mandatory HITL deliberation and any post- approval execution and write-back. • Manual baseline: Estimated duration of the current enterprise procedure for the same task. Baselines were obtained from enterprise documentation, expert estimation, and informal workflow observations (Section 3); they are not derived from instrumented time-and-motion measurements. The two latencies are not interchangeable: A single quantitative value can describe either an automated processing phase or a full operator-in-the-loop workflow, and the percentage improvement reported depends on which one is taken as the reference. Every

## 120 PDF p. 18: 5. Proof-of-Concept Evaluation of the Architecture (859c76b27d50f081:p18:120:baceaafeb92e)
numerical result below is annotated accordingly, and Table 3 reports both system-only and

## 121 PDF p. 18: 5. Proof-of-Concept Evaluation of the Architecture (859c76b27d50f081:p18:121:572150b2bf63)
end-to-end improvements in separate columns to avoid the ambiguity that arises when a single “improvement” figure is quoted without scope.

## 122 PDF p. 18: 5. Proof-of-Concept Evaluation of the Architecture (859c76b27d50f081:p18:122:22a2568c5870)
Table 3. Performance of the proposed architecture against empirically derived requirements. Im-

## 123 PDF p. 18: 5. Proof-of-Concept Evaluation of the Architecture (859c76b27d50f081:p18:123:02065815c52e)
provements are reported separately for the automated phase only (“system only”) and for the full workflow including mandatory human approval (“end-to-end”), in order to avoid the ambiguity of a single “improvement” figure. Requirement (Source: [8]) Manual Baseline System Processing End-to-End (incl. HITL) Improvement (System Only) Improvement (End-to-End)

## 124 PDF p. 18: 5. Proof-of-Concept Evaluation of the Architecture (859c76b27d50f081:p18:124:8988d782c3f1)
Maintenance scenario (CS1) 8–15 min 1.7–1.8 s 14.9 s ∼99% ∼97%

## 125 PDF p. 18: 5. Proof-of-Concept Evaluation of the Architecture (859c76b27d50f081:p18:125:6ff0017b5969)
Scheduling scenario (CS2) 25–40 min ∼15 s 62 s ∼99% ∼96%

## 126 PDF p. 18: 5. Proof-of-Concept Evaluation of the Architecture (859c76b27d50f081:p18:126:53478531b783)
Operator notification 5–10 min 1.1 s — ∼99% —

## 127 PDF p. 18: 5. Proof-of-Concept Evaluation of the Architecture (859c76b27d50f081:p18:127:7f85db5e42ec)
Human oversight informal — cryptographic gate — formalized Audit traceability none — immutable log — new capability Note: Improvement percentages are calculated against estimated manual baselines derived from enterprise documentation, expert estimation, and informal workflow observations (Section 3); automated-phase latencies are based on single proof-of-concept executions and have not been characterised by repeated trials. “System only” refers to AI/system processing from alert dispatch to plan generation, excluding operator deliberation; “end-to-end” includes mandatory HITL deliberation and post-approval execution. “CS1” and “CS2” refer to Case Studies in Sections 5.1 and 5.2.

## 128 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:128:1881f42cd071)
5.1. Case Study 1: Hydraulic Pump Overheat Scenario To validate the primary functional requirement—rapid failure detection andresponse—a

## 129 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:129:b2f6415ce253)
hydraulic pump overheat scenario was implemented (Figure 4).

## 130 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:130:d669aa701d9a)
Experimental setup: A simulated OPC UA server modeled a CNC hydraulic

## 131 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:131:d75d6242fe29)
pump with parameters from the AAS TechnicalData submodel: MaxTemp = 80 ◦C,

## 132 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:132:f5c42d824cb3)
SafeSpeed = 1400 RPM, NominalSpeed = 1800 RPM. The LLM Orchestrator (GPT-4o)

## 133 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:133:44d2782fb515)
was initialized with a system prompt referencing the AAS submodel structure and the approved OPC UA Method catalog. Event sequence:

## 134 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:134:4aecf88bd2d9)
• t = 0 s: SCADA detects a temperature anomaly (T = 85 ◦C, 5 °C above MaxTemp).

## 135 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:135:1297b760594f)
Alert dispatched: “Hydraulic pump PMP-042 temperature critical.”

## 136 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:136:17e3e235231c)
• t = 0.4 s: Agent queries AAS TechnicalData (REST API). Retrieved: MaxTemp= 80 ◦C

## 137 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:137:f979da279720)
(ECLASS: 0173-1#AA-AAF542#002), SafeSpeed = 1400 RPM.

## 138 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:138:6100429b51d7)
• t = 0.9 s: Agent retrieves current speed from OPC UA: 1800 RPM. Calculates

## 139 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:139:778cfd9a9904)
∆T = +5 ◦C (6.25% above limit). Risk classified as medium.

## 140 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:140:86cd127e49ed)
• t = 1.1 s: Two-step mitigation plan generated: (1) SetSpeed(PMP-042, 1400) ,

## 141 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:141:05a1615a5cf0)
(2) CreateMaintenanceTicket(PMP-042, “Thermal overheat”). Reasoning trace generated in natural language.

## 142 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:142:951accae1702)
• t = 1.1–13.1 s: System enters WAIT_FOR_APPROVAL. Plan displayed on HMI

## 143 PDF p. 18: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p18:143:e1cfc09539fa)
Dashboard. Operator reviews the reasoning trace and approves.

## 144 PDF p. 19: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p19:144:b29ed7de85a0)
• t = 13.1 s: Cryptographic signature received (RSA-2048, OperatorID: USR-017). Secure

## 145 PDF p. 19: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p19:145:b98ff35694fc)
Executor initiates execution.

## 146 PDF p. 19: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p19:146:a8f5c082bb7e)
• t = 14.9 s: SetSpeed confirmed by OPC UA server. Machine speed reduced from 1800

## 147 PDF p. 19: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p19:147:acc1c3d54afc)
to 1400 RPM. Total latency from alert to execution: 14.9 s, of which 13.1 s was human deliberation and 1.8 s was system processing and execution.

## 148 PDF p. 19: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p19:148:e2c6260dd09a)
• t = 15.1 s: AAS OperationalData submodel updated. Audit log entry created.

## 149 PDF p. 19: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p19:149:5898d488ed70)
Figure 4. Sequence diagram for Case Study 1: hydraulic pump overheat (asset PMP-042). The SEM

## 150 PDF p. 19: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p19:150:dd3e1612b1c8)
five-step verification block executed before Phase 6 follows the procedure detailed in Figure 1. Source:

## 151 PDF p. 19: 5.1. Case Study 1: Hydraulic Pump Overheat Scenario (859c76b27d50f081:p19:151:b8e2a31af48b)
own elaboration. The system addressed the top workforce priority of rapid failure detection (cited by 26% of survey respondents [ 8]). The 1.7 s system latency contrasts with the estimated 8–15 min required for the current manual procedure, which involves locating documenta- tion, identifying the safe parameter, and manually adjusting the machine.

## 152 PDF p. 19: 5.2. Case Study 2: Production Scheduling Disruption (859c76b27d50f081:p19:152:9b0805173122)
5.2. Case Study 2: Production Scheduling Disruption A second scenario was implemented to address the second survey priority: speed and precision of order fulfillment (20% of respondents [8]). Scenario: machining center MC-07 goes offline unexpectedly during a production shift, affecting two active work orders (WO-1142 and WO-1147) totaling 34 components. An operator queries the agent: “MC-07 is down. What do we do with the current orders?”

## 153 PDF p. 20: 5.2. Case Study 2: Production Scheduling Disruption (859c76b27d50f081:p20:153:c156a711e1e0)
Agent response sequence:

## 154 PDF p. 20: 5.2. Case Study 2: Production Scheduling Disruption (859c76b27d50f081:p20:154:ef82e6c736f5)
1. Intent recognition: AssetID = MC-07, phenomenon = unplanned downtime, affected

## 155 PDF p. 20: 5.2. Case Study 2: Production Scheduling Disruption (859c76b27d50f081:p20:155:a6a79262d3df)
orders = WO-1142, WO-1147.

## 156 PDF p. 20: 2. Semantic grounding: agent queries AAS submodels for MC-07 (OperationalData: (859c76b27d50f081:p20:156:3242d331e823)
2. Semantic grounding: agent queries AAS submodels for MC-07 (OperationalData:

## 157 PDF p. 20: 2. Semantic grounding: agent queries AAS submodels for MC-07 (OperationalData: (859c76b27d50f081:p20:157:8a81dadbcdbf)
status = FAULT) and for MC-09 and MC-11 (alternative machining centers with

## 158 PDF p. 20: 2. Semantic grounding: agent queries AAS submodels for MC-07 (OperationalData: (859c76b27d50f081:p20:158:583e127292da)
compatible capability profiles per TechnicalData).

## 159 PDF p. 20: 3. Plan generation: Agent proposes (a) reroute WO-1142 (18 components, priority high) (859c76b27d50f081:p20:159:625d7d193b6e)
3. Plan generation: Agent proposes (a) reroute WO-1142 (18 components, priority high)

## 160 PDF p. 20: 3. Plan generation: Agent proposes (a) reroute WO-1142 (18 components, priority high) (859c76b27d50f081:p20:160:d6893d2ea63b)
to MC-09 at adjusted cycle time +12%; (b) reroute WO-1147 (16 components, priority

## 161 PDF p. 20: 3. Plan generation: Agent proposes (a) reroute WO-1142 (18 components, priority high) (859c76b27d50f081:p20:161:34c24ae288b9)
medium) to MC-11; (c) flag MC-07 for maintenance via CreateMaintenanceTicket(). Risk classified as low (no safety-critical operation, capacity available).

## 162 PDF p. 20: 4. HITL approval gate: Plan presented to the production manager. Approval granted (859c76b27d50f081:p20:162:5971d2b72ba5)
4. HITL approval gate: Plan presented to the production manager. Approval granted after 47 s of deliberation.

## 163 PDF p. 20: 5. Deterministic execution: OPC UA Method calls update production schedules in the (859c76b27d50f081:p20:163:50c4f0cec364)
5. Deterministic execution: OPC UA Method calls update production schedules in the MES integration layer. Order rerouting was completed within 62 s of the initial alert, compared to an estimated 25–40 min for manual analysis and reconfiguration. Both work orders met their shift delivery targets.

## 164 PDF p. 20: 5.3. Comparative Performance Analysis (859c76b27d50f081:p20:164:a05df187cd9e)
5.3. Comparative Performance Analysis

## 165 PDF p. 20: 5.3. Comparative Performance Analysis (859c76b27d50f081:p20:165:3fc0fa040026)
Table 3 compares the results from both case studies against the key requirements from

## 166 PDF p. 20: 5.3. Comparative Performance Analysis (859c76b27d50f081:p20:166:49e530b98b28)
the survey. The case studies span two distinct phases of the same workflow: automated AI/system processing and the full operator-in-the-loop chain. For the maintenance scenario, the system processed alert reception, AAS lookup, risk classification, and plan generation in 1.7–1.8 s; the full end-to-end chain, including 13.1 s of operator deliberation, reached 14.9 s. For the scheduling scenario, system processing accounted for ∼15 s, while the end-to-end chain (including ∼47 s of operator deliberation) reached 62 s. The two latencies and their respective baselines therefore yield two distinct improvement figures: one against the system-only phase and one against the end-to-end workflow. Both are reported separately

## 167 PDF p. 20: 5.3. Comparative Performance Analysis (859c76b27d50f081:p20:167:63d84b10b523)
in Table 3 below, with the abstract reporting the end-to-end figures (97% and 96%) as the

## 168 PDF p. 20: 5.3. Comparative Performance Analysis (859c76b27d50f081:p20:168:e7cb40e5cea2)
operationally meaningful quantities. The reported reductions are based on the single-run latencies obtained in the case studies and on expert-estimated manual baselines; neither is statistically validated. The most practically relevant result is that total end-to-end latency (14.9 s for mainte- nance, ∼62 s for scheduling, both including human deliberation) represents a qualitative step change from current manual procedures. The 13 s human deliberation time in the pump scenario is not a bottleneck inherent to the architecture—it reflects the time needed by a qualified operator to review a clearly presented, single-decision request. The reported latency values represent single-run architectural feasibility benchmarks. Repeated trials under varying network conditions, with multiple operators of differing experience levels, and across different LLM inference workloads were not conducted; con- sequently, variability bounds, confidence intervals, and operator-dependent distributions of deliberation time are unavailable. The 13.1 s operator deliberation time in CS1 and the 47 s deliberation time in CS2 each derive from a single operator response and should not be interpreted as representative of the full range of operator performance. The val- ues are reported in order to characterise architectural feasibility at Technology Readiness Level (TRL) 4 rather than to establish statistically valid performance benchmarks. Future

## 169 PDF p. 20: 5.3. Comparative Performance Analysis (859c76b27d50f081:p20:169:cced3039ef83)
evaluation campaigns (n ≥ 10 runs per scenario, multiple operators, instrumented net-

## 170 PDF p. 20: 5.3. Comparative Performance Analysis (859c76b27d50f081:p20:170:585f7ef037ab)
work and inference conditions) are required before confidence intervals and operator-level performance distributions can be reported (see Section 6.6).

## 171 PDF p. 21: 5.4. Architectural Limitations and Boundary Conditions (859c76b27d50f081:p21:171:b0a707875b82)
5.4. Architectural Limitations and Boundary Conditions Several inherent architectural boundaries should be understood before applying this architecture to a specific context. Residual hallucination risk: RAG-based grounding reduces but does not eliminate hallucination. If the AAS submodel is incomplete or uses non-standard ECLASS identifiers, the LLM may misinterpret a parameter. The HITL gate is the primary mitigation, but it assumes that operators have sufficient domain expertise to evaluate the reasoning trace. Latency in high-frequency environments: The architecture targets supervisory-level decisions with response times from seconds to minutes. It is not suitable for real-time control loops at millisecond frequencies (servo control, safety PLCs). This is a deliberate scope boundary. AAS data quality dependency: The quality of the agent’s reasoning depends directly on the completeness and accuracy of the AAS submodels. In organizations where asset data is fragmented or not maintained in AAS format, a data migration effort is a prerequisite for deployment. This dependency deserves closer analysis, because the safety proposition of the ar- chitecture rests on the AAS acting as an “authoritative source” from which the LLM extracts ECLASS-referenced parameters. Error propagation pathway. If an AAS submodel contains an incorrect technical parameter—for example, a maintenance engineer typing

## 172 PDF p. 21: 5.4. Architectural Limitations and Boundary Conditions (859c76b27d50f081:p21:172:ccf255911ce2)
MaxTemp = 90 ◦C into the TechnicalData submodel for an asset whose true safe tempera-

## 173 PDF p. 21: 5.4. Architectural Limitations and Boundary Conditions (859c76b27d50f081:p21:173:e1e2c88318b3)
ture ceiling is 80 ◦C—the agent will retrieve the erroneous value through the RAG pipeline, inject it into the LLM reasoning context, and generate a plan that treats 89 ◦C as nominal rather than as an overheat condition. The reasoning trace will appear internally consistent, and the HITL operator may approve the plan on the assumption that the AAS-grounded parameter is correct. In other words, AAS grounding does not protect against errors that are present in the AAS itself; on the contrary, it can amplify them by replacing operator judge- ment with apparent semantic authority. The same pathway applies to silent inconsistencies between AAS static data and OPC UA real-time constraints—for instance, a SafeSpeed recorded in the AAS that no longer matches the actual permissible range enforced by the PLC after a firmware update—which the present architecture has no automatic means of detecting. Mitigation. A practical mitigation is the introduction of a Data Validation Layer between the AAS and the LLM context-assembly stage: a consistency-checking module that periodically cross-validates the safety-relevant fields of AAS TechnicalData against the corresponding enforced limits exposed by the PLC over OPC UA, and that flags any divergence for human review before the affected asset can be used as a grounding source for new plans. Out-of-band data quality controls—AAS submodel validation against ECLASS dictionaries, schema conformance checks, and stewardship of submodel updates inside

## 174 PDF p. 21: 5.4. Architectural Limitations and Boundary Conditions (859c76b27d50f081:p21:174:a9efadf95197)
the existing CMMS/EAM change-management workflow—are complementary defences. Operator-facing safeguards. The HITL approval interface should explicitly label the prove- nance of each parameter shown in the reasoning trace, distinguishing AAS static data from OPC UA real-time telemetry and from operator-entered values. This provenance labelling makes silent inconsistencies visible at the moment of approval and gives the operator a basis on which to challenge the AI plan rather than defaulting to rubber-stamping a well-formatted recommendation. The current proof-of-concept implementation does not include either the Data Validation Layer or provenance labelling; both are required for TRL 6 readiness and are explicitly added as future research directions in Section 6.7. Single-enterprise scope: The architecture covers the intra-enterprise context, where a single AAS repository is the authoritative knowledge source. Cross-enterprise or supply- chain scenarios with federated AAS instances would require Type 3 AAS, which is out of scope here.

## 175 PDF p. 22: 6. Discussion (859c76b27d50f081:p22:175:408cb9470d2d)
6. Discussion

## 176 PDF p. 22: 6.1. Positioning the Architecture in the State of the Art (859c76b27d50f081:p22:176:b0615ea4fa0a)
6.1. Positioning the Architecture in the State of the Art The closest comparable work is Farahani et al. [26], whose hybrid agentic AI frame- work for prescriptive maintenance also combines LLM orchestration with a HITL interface and industrial dataset validation. Three differences are worth highlighting. First, the HITL mechanism in [26] is described as ensuring “transparency and auditability”. The authors characterise their HITL explicitly as “a supervisory mechanism rather than a technical requirement” [26] and implement it as a command-line interface with audit logging that allows a domain expert to review reasoning traces and accept or reject recommendations after the fact. It is not implemented as a mandatory blocking gate—recommendations can in principle be bypassed without cryptographic accountability. In the proposed ar- chitecture, physical execution is structurally impossible without operator authorization. Second, ref. [26] does not use AAS-based semantic grounding. Third, the proposed ar- chitecture achieves actual machine actuation via OPC UA upon approval, which [ 26] does not demonstrate; the authors list OPC UA streaming integration explicitly as fu- ture work, and state that their system “will evolve to autonomously perform operational actions under user supervision and approval” [26], confirming that the current proof-of- concept generates prescriptive recommendations but does not execute operational actions on physical equipment.

## 177 PDF p. 22: 6.1. Positioning the Architecture in the State of the Art (859c76b27d50f081:p22:177:9831f943c1ab)
Xia et al. [17] achieve OPC UA integration and a manager-operator agent structure, but include neither AAS semantic grounding nor a HITL mechanism. In a workforce where 47% view human oversight as irreplaceable [ 8], a fully autonomous agent would face a significant adoption barrier regardless of its technical performance. Positioning relative to commercial EAM/CMMS platforms. SAP Plant Maintenance (SAP SE, Walldorf, Germany) and IBM Maximo Application Suite (IBM Corporation, Ar- monk, NY, USA) are the dominant platforms for industrial asset and maintenance manage- ment. Both have added AI-assisted features: Maximo includes IBM Watson-based anomaly scoring; SAP S/4HANA has predictive maintenance modules using time-series ML models. However, these implementations differ substantially from the present proposal. They use pre-trained, task-specific ML models rather than general-purpose LLM reasoning. They do not use AAS-based semantic grounding with ECLASS-referenced operational parameters. Neither enforces a cryptographic, legally attributable HITL approval gate at the point of machine actuation. The proposed architecture operates at a different layer—cognitive interpretation and actuation decision-support bridging real-time OPC UA telemetry and structured maintenance action—and is designed to complement commercial EAM plat- forms, not replace them. The structured output of the Cognitive Loop maps naturally to

## 178 PDF p. 22: 6.1. Positioning the Architecture in the State of the Art (859c76b27d50f081:p22:178:853b9815cb0d)
SAP PM notification fields or IBM Maximo work order data, suggesting a straightforward integration path. A formal integration study is proposed in Section 6.7.

## 179 PDF p. 22: 6.2. Technological Implications (859c76b27d50f081:p22:179:4e13adb029d5)
6.2. Technological Implications

## 180 PDF p. 22: 6.2.1. AAS as a Grounding Substrate for LLM Agents (859c76b27d50f081:p22:180:e575a852b81e)
6.2.1. AAS as a Grounding Substrate for LLM Agents One finding worth emphasizing is that AAS submodels can function as a structured, machine-readable knowledge base for LLM reasoning—a use case they were not originally designed for. The AAS specification was developed for machine-to-machine interoper- ability: standardized exchange of asset information between MES, ERP , and procurement platforms. Using AAS submodels as a RAG corpus for LLM grounding repurposes this infrastructure in a new direction, one that exploits precisely the properties (semantic preci- sion, ECLASS-referenced definitions, standardized submodel structure) that make AAS valuable for machine-to-machine communication.

## 181 PDF p. 23: 6.2.1. AAS as a Grounding Substrate for LLM Agents (859c76b27d50f081:p23:181:97d5c4433c13)
This has a practical consequence. Organizations that have already invested in AAS im- plementation for interoperability get a cognitive AI grounding layer essentially forfree—no additional data preparation or ontology construction is needed beyond what the AAS spec- ification already mandates. As more assets receive AAS-compliant representations, the scope of AI-assistable decisions expands without changes to the architecture. This reuse argument is, however, contingent on data governance maturity. Treating AAS submodels as a grounding substrate places them on the safety-critical path: every parameter retrieved through RAG can shape an action proposal that the HITL operator is asked to approve, and any defect in the AAS data—missing or stale TechnicalData fields, non-standard ECLASS identifiers, ambiguous units, or inconsistencies with the live PLC limits exposed over OPC UA—propagates into the LLM reasoning context in a way that the present architecture cannot automatically detect (Section 5). The value of AAS as a grounding substrate therefore depends on the same data quality dimensions—accuracy, completeness, consistency, timeliness, and provenance—that the broader Data Quality Management literature has identified as fundamental for any enterprise data asset, codified in standard reference frameworks such as the ISO/IEC 25012 data quality model [46] and the DAMA-DMBOK Data Management Body of Knowledge [47]. In practice, this means

## 182 PDF p. 23: 6.2.1. AAS as a Grounding Substrate for LLM Agents (859c76b27d50f081:p23:182:88e59b4baab8)
that the architecture proposed here should be integrated with the existing CMMS/EAM data auditing and change-control workflows of the deploying enterprise, rather than maintained as a separate “AI data layer”. AAS submodel updates triggered by maintenance events, retrofits, and firmware changes should follow the same change review, approval, and audit trail as other safety-relevant master data, and AAS quality metrics should be monitored alongside the operational metrics that the architecture is intended to improve. Without this integration, the cognitive layer can deliver false confidence: reasoning that is grammatically coherent and ECLASS-referenced, but grounded in stale or inconsistent data.

## 183 PDF p. 23: 6.2.2. OPC UA Methods as AI Safety Boundaries (859c76b27d50f081:p23:183:73e431bfe1fc)
6.2.2. OPC UA Methods as AI Safety Boundaries The decision to restrict all AI-initiated machine interactions to OPC UA Methods rather than direct variable writes is more than an implementation detail—it is a primary safety boundary. OPC UA Methods implement a call-with-validated-parameters paradigm: the PLC programmer defines input validation logic, preconditions, and execution procedures at design time, following the enterprise’s safety engineering process. An LLM that calls a Method with an incorrectly reasoned parameter will trigger that validation logic, which rejects the call if the parameter is out of range, regardless of the LLM’s confidence score. This can be described as hardware-enforced semantic safety, complementing the software-level HITL mechanism. This architectural constraint reduces the attack surface for AI-initiated unsafe actions, but it does not eliminate risk. The safety guarantee depends on the quality of the PLC programming itself: if a Method’s internal validation is incomplete or its precondition logic is incorrectly specified, a parameter that passes the formal check could still trigger unsafe behaviour. Pajpach et al. [ 34] make this point explicit, observing that the PLC “must be fast, respond within milliseconds and ensure safe operation” [34]—a responsibility that the digital twin and any cognitive layer above it cannot replace. Rigorous safety engineering at the PLC level—formal verification of Method preconditions, structured PLC programming,

## 184 PDF p. 23: 6.2.2. OPC UA Methods as AI Safety Boundaries (859c76b27d50f081:p23:184:22dacc3f8f06)
and defense-in-depth alarm logic—therefore remains a prerequisite for deployment. The architecture proposed here should be understood as constraining how a probabilistic AI agent can interact with that engineered safety logic, not as a substitute for it. The same caveat applies to OPC UA’s transport-layer security mechanisms (Certificate-Based Authentication, RBAC, symmetric and asymmetric encryption [12,34]): they govern which

## 185 PDF p. 24: 6.2.2. OPC UA Methods as AI Safety Boundaries (859c76b27d50f081:p24:185:389a8e612efb)
client may invoke a Method, but the correctness of the Method’s effect on the physical process remains a property of the PLC programmer’s safety analysis. The principle generalizes: any industrial AI architecture should identify the lowest- level interface at which validated, safety-checked logic is implemented, and restrict AI- initiated interactions to calls that cannot bypass that validation.

## 186 PDF p. 24: 6.2.3. Edge AI and Latency (859c76b27d50f081:p24:186:078df24c7cd5)
6.2.3. Edge AI and Latency The current implementation uses cloud-hosted GPT-4o API inference, which intro- duces 0.4–0.9 s of network latency per query. For the supervisory-level decisions this architecture targets, that is not a problem. For time-critical scenarios requiring reactions under 100 ms, cloud-hosted inference is not suitable. Deploying quantized LLMs on local inference hardware (e.g., NVIDIA Jetson; NVIDIA Corporation, Santa Clara, CA, USA) would reduce latency to the 50–200 ms range and eliminate the external dependency. Benchmarking results from [19] suggest that current open-source models still trail GPT-4 on manufacturing-specific RAG tasks, but the gap is closing.

## 187 PDF p. 24: 6.3. Economic Implications (859c76b27d50f081:p24:187:ea628f13685a)
6.3. Economic Implications

## 188 PDF p. 24: 6.3.1. MTTR Reduction (859c76b27d50f081:p24:188:2eeb167237de)
6.3.1. MTTR Reduction The primary economic driver from Case Study 1 is Mean Time to Repair reduction. Current practice requires approximately 8–15 min to process a well-documented failure event: alert acknowledgment, documentation lookup, decision-making, and maintenance dispatch. The proposed architecture reduces automated processing to 1.7 s, with operator deliberation adding approximately 13 s. The total of 14.9 s indicates an estimated ∼97% improvement over the 8 min manual lower bound, observed in a single-run controlled scenario against an expert-estimated baseline. The following figures are presented as an illustrative projection of the potential eco- nomic value of MTTR reduction, not as a validated cost saving for any specific deployment. The input assumptions were obtained from internal enterprise consultations and infor- mal practitioner discussions in the studied facility, and have not been derived from an instrumented financial study. In manufacturing, machine downtime costs at the studied enterprise were estimated by management to range from €80 to €250/min depending on the production line, which is broadly consistent with practitioner reports for discrete manufacturing of safety-critical components; comparable per-minute figures are commonly cited in industry surveys, although they vary considerably across sectors and plant sizes. An estimate based on the assumed profile of 3 medium-severity failure events per shift × 2

## 189 PDF p. 24: 6.3.1. MTTR Reduction (859c76b27d50f081:p24:189:eab3a7236e04)
shifts/day × 250 working days/year = 1500 events/year, each with an assumed average

## 190 PDF p. 24: 6.3.1. MTTR Reduction (859c76b27d50f081:p24:190:1fc3952d69c0)
5 min reduction in downtime, gives 7500 machine-minutes saved annually. At €150/min, that is approximately €1,125,000 per production line in avoided downtime costs. The result is therefore an order-of-magnitude projection conditional on the above assumptions; quantifying realised savings would require an instrumented before/after study at a specific site, which is outside the scope of the present proof-of-concept.

## 191 PDF p. 24: 6.3.2. Documentation Efficiency (859c76b27d50f081:p24:191:a0e95b2efcea)
6.3.2. Documentation Efficiency The Cognitive Loop generates a complete, structured maintenance record as a by- product of every intervention: the reasoning trace, AAS parameter values, operator ap- proval record, and OPC UA execution confirmation. This replaces the 20 min (an enterprise- internal estimate, not an instrumented mean) that maintenance technicians currently spend documenting each event. At 1500 events/year, that is 500 person-hours saved, or approx- imately €15,000 per year in labor efficiency at specialist salary rates. As in the previous subsection, this is an illustrative projection conditional on the input assumptions.

## 192 PDF p. 25: 6.3.3. Quality Risk (859c76b27d50f081:p25:192:81027c495e8d)
6.3.3. Quality Risk In safety-critical manufacturing, a product defect reaching field installation typically costs over €50,000 including logistics, downtime, and penalties; this figure is reported by enterprise management as representative of past incidents at the studied facility and is included as a contextual order-of-magnitude reference rather than a benchmark. Ear- lier anomaly detection and more consistent maintenance documentation can reduce the probability of such events, though quantifying the exact contribution is difficult.

## 193 PDF p. 25: 6.4. Social Implications: Human-Centricity in Practice (859c76b27d50f081:p25:193:b545a389e322)
6.4. Social Implications: Human-Centricity in Practice The architecture’s core design philosophy—the human operator as sovereign decision- maker while the AI handles cognitive complexity—is a concrete implementation of the Industry 5.0 human-centricity principle [ 5,48]. Basing this design choice on empirical data (47% of the workforce viewing oversight as irreplaceable) rather than on intuition provides a direct link between social research and engineering decisions that is uncommon in industrial AI work. The role change enabled by the architecture is from operator (executing routine proce- dures) to supervisor (validating AI-generated plans against domain expertise). This shift has potential benefits for skill development. The supervisor role demands more process un- derstanding and critical judgment than routine operation, which suggests that AI adoption here may drive upskilling rather than deskilling—consistent with the Industry 5.0 vision of AI as a capability amplifier [20,49]. There is also an organizational resilience benefit. By encoding tacit expert knowl- edge in LLM prompts and AAS submodel structures, the system makes that knowledge accessible to all operators through the natural language interface. This reduces depen- dency on specific individuals and helps manage knowledge continuity in sectors with aging workforces.

## 194 PDF p. 25: 6.5. Ethical and Regulatory Implications (859c76b27d50f081:p25:194:e8e03b045466)
6.5. Ethical and Regulatory Implications

## 195 PDF p. 25: 6.5.1. Liability Attribution (859c76b27d50f081:p25:195:268a5f368048)
6.5.1. Liability Attribution Under current legal frameworks in most jurisdictions, liability for harm caused by a machine action traces to the human who authorized or initiated that action [ 6]. When AI acts autonomously without documented human authorization, this traceability breaks down—the “retribution gap” identified by Gervais [6]. The cryptographic approval gate addresses this directly: every physical machine action is preceded by a signed authorization from an identified operator. The resulting audit record contains the operator identity, the exact OPC UA plan, the reasoning trace that was shown at the time of approval, and a cryptographic timestamp. When incidents occur, their causes and authorizations are fully traceable.

## 196 PDF p. 25: 6.5.2. AI Act Compliance (859c76b27d50f081:p25:196:c289c11182aa)
6.5.2. AI Act Compliance

## 197 PDF p. 25: 6.5.2. AI Act Compliance (859c76b27d50f081:p25:197:7cb378d095ab)
The EU AI Act (Regulation (EU) 2024/1689) [ 44], in force since August 2024, may

## 198 PDF p. 25: 6.5.2. AI Act Compliance (859c76b27d50f081:p25:198:e5a5f5dda002)
classify AI systems in safety-critical industrial manufacturing as high-risk under Annex III. High-risk systems are subject to conformity assessment, technical documentation, opera- tional logging, transparency obligations, and human oversight requirements. The proposed architecture addresses several of these requirements: the Cognitive Loop logs every operational cycle (logging requirement); the mandatory HITL gate im- plements human oversight; and the reasoning trace on the HMI Dashboard satisfies the transparency obligation. The primary gap is the absence of a formal conformity assess- ment process, which requires engagement with a Notified Body and is a prerequisite for operational deployment.

## 199 PDF p. 26: 6.5.3. Workforce Acceptance and Change Management (859c76b27d50f081:p26:199:a6698618777a)
6.5.3. Workforce Acceptance and Change Management Technology adoption in manufacturing is driven primarily by organizational and psychological factors: trust, perceived usefulness, user-friendliness, and management support [7]. The 89% of the surveyed workforce that acknowledges that IT systems manage production more effectively than traditional methods is a positive signal. However, the same workforce’s resistance to full automation means that any deployment must clearly communicate the HITL constraint before rollout. Recommended change management practices include: transparent communication of the HITL constraint to all affected employees before deployment; participatory design of the dashboard interface with input from representative operators; a staged rollout starting with non-critical assets in advisory-only mode; and regular review sessions where operators can flag cases where the AI’s reasoning was unclear or its recommendations questionable.

## 200 PDF p. 26: 6.6. Limitations and Boundary Conditions (859c76b27d50f081:p26:200:24b675e9b8e3)
6.6. Limitations and Boundary Conditions

## 201 PDF p. 26: 6.6.1. Scope Limitations (859c76b27d50f081:p26:201:b07c74f98f67)
6.6.1. Scope Limitations The purpose of the presented case studies was not to establish statistically validated industrial performance benchmarks, but rather to assess the operational feasibility and integration potential of the proposed AAS–OPC UA–LLM–HITL architecture in realis- tic industrial workflows. The scripted scenarios were deliberately chosen because they enabled repeatable verification of deterministic OPC UA execution, semantic grounding via AAS-based RAGs, and mandatory human authorization under controlled conditions typical of industrial practice. The reported reductions in response and redirection times therefore serve as engineering metrics illustrating the potential performance gains achiev- able with AI-assisted orchestration, rather than as universal, generalisable performance claims. Rigorous quantitative validation would require long-term implementation stud- ies, controlled comparisons across multiple production environments, and standardised operational datasets, which are currently difficult to obtain in industrial settings due to con- fidentiality and security constraints. The results presented in Section 5 should accordingly be read as a limited proof of concept confirming the feasibility of the architecture and its practical relevance in industry, motivating further detailed research rather than supporting generalised performance claims. Evaluation is constrained to TRL 4 proof-of-concept scenario testing. Several real-

## 202 PDF p. 26: 6.6.1. Scope Limitations (859c76b27d50f081:p26:202:9faef85d9b69)
production conditions were not systematically tested: concurrent access by multiple users, network interruptions, OPC UA server failures, incomplete AAS data, and adversarial inputs. Reaching TRL 6 (demonstration in operational environment) would require a 6–12 month field trial with full safety engineering and risk assessment. A specific consequence of the single-run protocol is that the performance figures reported in Section 5 carry no statistical guarantees. Future evaluation campaigns should

## 203 PDF p. 26: 6.6.1. Scope Limitations (859c76b27d50f081:p26:203:62c92a05df47)
run each scenario at leastn ≥ 10 times under varying network and inference conditions and

## 204 PDF p. 26: 6.6.1. Scope Limitations (859c76b27d50f081:p26:204:6f30466f93d6)
with operators of differing experience levels, in order to establish confidence intervals for system processing latency, end-to-end latency, and operator deliberation time, and to test the sensitivity of end-to-end performance to operator-dependent factors. Multi-operator, repeated-trial designs of this kind are a prerequisite for any generalisation of the reported improvement percentages beyond architectural feasibility.

## 205 PDF p. 26: 6.6.2. Model Dependency and API Risk (859c76b27d50f081:p26:205:869004448413)
6.6.2. Model Dependency and API Risk The cognitive layer depends on the OpenAI GPT-4o API, which introduces an external dependency on a provider that may change pricing, availability, or model behavior without notice. For safety-critical production deployment, a self-hosted inference solution using

## 206 PDF p. 27: 6.6.2. Model Dependency and API Risk (859c76b27d50f081:p27:206:1fcec562e818)
open-weight models (LLaMA 3.1, Mistral Large, Qwen2.5) should be evaluated as the primary backend [19].

## 207 PDF p. 27: 6.6.3. Scalability to Multi-Asset Environments (859c76b27d50f081:p27:207:25f9a10293f5)
6.6.3. Scalability to Multi-Asset Environments The current implementation handles single-asset orchestration. Industrial deploy- ment typically involves dozens to hundreds of assets. Scaling requires a discovery and registration mechanism for new assets, a routing layer mapping alerts to appropriate agent instances, a coordination mechanism for inter-asset decisions, and load balancing of LLM inference requests. These are engineering challenges, not fundamental architectural constraints, and the modular design of the system is intended to facilitate this extension.

## 208 PDF p. 27: 6.7. Future Research Directions (859c76b27d50f081:p27:208:345d06f02caf)
6.7. Future Research Directions Seven research directions follow from the findings and limitations described above. Barriers from TRL 4 to TRL 6. Before listing those directions, it is worth identifying the principal technical and organisational hurdles separating the present proof-of-concept from operational demonstration in a real production setting. Validation in controlled en- vironments does not guarantee reliable behaviour under industrial operating conditions. (i) Regulatory conformity: Compliance with the EU Artificial Intelligence Act (Regulation (EU) 2024/1689) [44], particularly the high-risk obligations on transparency, traceability, risk classification, conformity assessment, and human accountability in safety-critical in- dustrial AI [6]. Conformity assessment requires engagement with a Notified Body and is a prerequisite for operational deployment in the EU. (ii) Brownfield AAS data population: Most existing industrial facilities operate heterogeneous legacy equipment without stan- dardised semantic descriptions or interoperable communication interfaces; constructing the AAS submodels needed by the cognitive layer requires substantial data engineering effort, and the architecture’s practical value scales with the completeness and quality of that data [32,34]. (iii) Integration with enterprise IT and CMMS: connecting the Cognitive Loop output to systems such as SAP Plant Maintenance or IBM Maximo introduces cybersecurity,

## 209 PDF p. 27: 6.7. Future Research Directions (859c76b27d50f081:p27:209:cebc7957512c)
vendor compatibility, and long-term maintenance constraints that go beyond the archi- tectural prototype. (iv) Operator trust over time: sustaining meaningful human oversight requires resistance to automation bias and the gradual erosion of situational awareness that can accompany prolonged exposure to high-quality AI recommendations [49,50]; even a mandatory HITL mechanism can degrade into a “rubber stamp” if dashboard design, training, and review processes are not actively maintained. (v) Organisational adaptation: adoption depends on management support, training procedures, and clear role redefinition from operator to supervisor [5,7]. Reaching TRL 6 therefore requires not only technical scal- ability and interoperability validation but also organisational adaptation and continuous verification of safe human–AI collaboration in real industrial environments. The directions below address subsets of these hurdles.

## 210 PDF p. 27: 1. Edge AI deployment. Replacing cloud-hosted inference with on-premises quantized (859c76b27d50f081:p27:210:082e5d62aa03)
1. Edge AI deployment. Replacing cloud-hosted inference with on-premises quantized models (e.g., using llama.cpp (open-source) or vLLM (open-source) on NVIDIA Jetson AGX Orin) to achieve sub-100 ms inference latency and eliminate external API dependencies [51]. This is the highest priority for operational readiness.

## 211 PDF p. 27: 2. Multi-asset orchestration. Extending the architecture to factory-wide deployment (859c76b27d50f081:p27:211:eca6486cc89c)
2. Multi-asset orchestration. Extending the architecture to factory-wide deployment with a hierarchical agent structure: asset-level agents coordinated by a factory-level orchestrator, with a shared AAS repository and inter-agent coordination protocols for disruptions affecting multiple machines.

## 212 PDF p. 27: 3. Formal AAS-LLM interface specification. Developing a standardized interface speci- (859c76b27d50f081:p27:212:76070549ef21)
3. Formal AAS-LLM interface specification. Developing a standardized interface speci- fication, potentially as an IDTA submodel template, for LLM agent context injection

## 213 PDF p. 28: 3. Formal AAS-LLM interface specification. Developing a standardized interface speci- (859c76b27d50f081:p28:213:05e1bdcced59)
from AAS submodels. This would enable plug-and-play integration of different LLM frameworks with compliant AAS implementations.

## 214 PDF p. 28: 4. AAS data quality assurance framework. Developing an automated Data Validation (859c76b27d50f081:p28:214:d31bd70e5b0a)
4. AAS data quality assurance framework. Developing an automated Data Validation Layer that periodically cross-validates safety-relevant fields of AAS TechnicalData submodels against the corresponding limits enforced by the PLC over OPC UA, flags any divergence for human review, and integrates with the existing CMMS/EAM change-management workflow. Companion work includes conformance checking of AAS submodels against ECLASS dictionaries, provenance labelling of parameters surfaced in the HITL approval interface (AAS static data versus OPC UA real-time data versus operator-entered values), and quantitative study of how operator approval behaviour changes when provenance and data quality indicators are made explicit. This direction targets the error propagation risks analysed in Section 5 and the data governance dependency identified in Section 6.

## 215 PDF p. 28: 5. Long-term effectiveness study. A longitudinal field study measuring actual MTTR (859c76b27d50f081:p28:215:3869a1276dcb)
5. Long-term effectiveness study. A longitudinal field study measuring actual MTTR reduction, documentation quality improvement, and operator cognitive load change over a 12-month period compared against a matched control period.

## 216 PDF p. 28: 6. Integration with commercial EAM/CMMS platforms. Developing and evaluating an (859c76b27d50f081:p28:216:0347f910af3c)
6. Integration with commercial EAM/CMMS platforms. Developing and evaluating an integration adapter connecting the Cognitive Loop output to SAP Plant Maintenance notification APIs and IBM Maximo work order APIs, and running a head-to-head comparison measuring MTTR, documentation quality, and operator cognitive load against native SAP/Maximo AI features.

## 217 PDF p. 28: 7. Generalization to other sectors. Assessing the architecture’s applicability in aerospace (859c76b27d50f081:p28:217:deb18e118958)
7. Generalization to other sectors. Assessing the architecture’s applicability in aerospace component production, pharmaceutical manufacturing (GxP compliance), and energy infrastructure maintenance, where similar tensions between AI cognitive capability and deterministic safety requirements exist.

## 218 PDF p. 28: 7. Conclusions (859c76b27d50f081:p28:218:92a53b7a8f1f)
7. Conclusions Integrating Large Language Models into the industrial control loop is a meaningful step toward cognitive manufacturing, but only when that integration is constrained by established interoperability standards and solid human governance. This paper showed that grounding generative AI in the AAS semantic layer and confining its execution reach to OPC UA Methods validated by PLC safety logic makes it possible to use the cognitive flexibility of LLM agents without giving up the deterministic safety guarantees that critical manufacturing requires. The mandatory HITL framework, implemented as a cryptographic approval gate rather than a procedural guideline, is the paper’s most architecturally distinctive contribu- tion. It is not a conservative compromise with full autonomy. It is the direct architectural expression of the empirical finding that 47% of the studied workforce considers human

## 219 PDF p. 28: 7. Conclusions (859c76b27d50f081:p28:219:f09adf8a74ad)
oversight irreplaceable (n = 117) [8]. Treating that social reality as a functional requirement

## 220 PDF p. 28: 7. Conclusions (859c76b27d50f081:p28:220:40ef4c435f08)
rather than an obstacle to work around produces an architecture that purely autonomous approaches cannot match in terms of workforce acceptance. The two case studies indicate that the HITL constraint does not impair operational util- ity. The 14.9 s end-to-end maintenance response (including 13.1 s of operator deliberation) suggests an estimated ∼97% improvement over the expert-estimated 8–15 min manual baseline; the 62 s scheduling rerouting time suggests an estimated∼96% improvement over the expert-estimated 25–40 min manual procedure. Both figures derive from single scripted runs under controlled laboratory conditions; variability bounds, confidence intervals, and operational-deployment validation are not yet available, so the numbers should be read as proof-of-concept estimates rather than benchmarked deployment metrics. These indicative results address the top two priorities identified in the survey: rapid failure detection (26%

## 221 PDF p. 29: 7. Conclusions (859c76b27d50f081:p29:221:d7df40d119da)
of respondents) and order fulfillment speed (20%). At the same time, the architecture intro- duces capabilities with no manual equivalent: immutable audit logging, cryptographically attributable decision records, and automated structured maintenance documentation. The structured literature comparison shows that the combination of AAS semantic grounding, OPC UA deterministic execution, and mandatory cryptographic HITL has not been demonstrated previously in a unified, empirically grounded framework. All eleven surveyed prior works address at most two of these three components. None grounds the architecture in empirically derived workforce requirements from the deployment context. The economic case is indicative rather than measured. An illustrative projection based on enterprise-internal cost assumptions suggests approximately €1,125,000 per year in avoided downtime costs per production line from MTTR reduction alone, with further gains from documentation efficiency (approximately €15,000/year) and reduced quality risk (field defect costs above €50,000 per incident). These projections are conditional on the assumptions stated in Section 6 (€80–250/min downtime cost band, three medium-severity events per shift, 5 min average downtime reduction) and have not been validated through an instrumented before/after study; they are included to support the case for further investigation, not as a benchmark. These figures support investment in AAS infrastructure

## 222 PDF p. 29: 7. Conclusions (859c76b27d50f081:p29:222:743f5ba678bc)
and LLM integration capabilities. The path to industrial AI adoption runs not through replacement of human judgment, but through its amplification by systems that are intelligent enough to be useful, constrained enough to be safe, and transparent enough to be trusted. The AAS–OPC UA–LLM architec- ture presented here offers one such blueprint, evaluated through proof-of-concept scenarios derived from empirical industrial requirements gathered in a safety-critical manufactur- ing context. Future work will pursue seven directions: edge AI deployment, multi-asset orchestration, a formal AAS-LLM interface specification, an AAS data quality assurance framework with automated AAS–PLC consistency checks and operator-facing provenance labelling, a longitudinal field study, integration with commercial EAM/CMMS platforms, and generalization to other regulated manufacturing sectors. Author Contributions: Conceptualization, C.G., D.M., and I.R.; methodology, C.G. and W. ̇Z.; software, C.G.; validation, C.G.; investigation, C.G.; data curation, C.G.; visualization, C.G.; writing—original draft preparation, C.G.; writing—review & editing, W. ̇Z., D.M., and I.R.; supervi- sion, W. ̇Z., D.M., and I.R.; project administration, I.R.; funding acquisition, I.R. All authors have read and agreed to the published version of the manuscript. Funding: This work was co-financed by the Polish Minister of Science and Higher Education under

## 223 PDF p. 29: 7. Conclusions (859c76b27d50f081:p29:223:5d07eb62f3f9)
the program “Regional Initiative of Excellence” program (RID/SP/0048/2024/01) for Kazimierz Wielki University and a grant to maintain the research potential of Kazimierz Wielki University. Institutional Review Board Statement: The study was conducted in accordance with the Declaration

## 224 PDF p. 29: 7. Conclusions (859c76b27d50f081:p29:224:7141f8c36372)
of Helsinki. The survey ( n = 117) was conducted with the informed consent of all participants

## 225 PDF p. 29: 7. Conclusions (859c76b27d50f081:p29:225:1df9096e033f)
and with the approval of the enterprise management. Formal ethics committee approval was not required under applicable Polish regulations for anonymized workplace surveys conducted as part of academic research (Regulation of the Minister of Science and Higher Education of 27September 2016). Informed Consent Statement: Informed consent was obtained from all subjects involved in the study. Survey participation was voluntary and anonymous; no personally identifiable data were collected or processed.

## 226 PDF p. 29: 7. Conclusions (859c76b27d50f081:p29:226:2ff73b71b853)
Data Availability Statement: The primary empirical data (survey responses, n = 117) cannot be

## 227 PDF p. 29: 7. Conclusions (859c76b27d50f081:p29:227:0e0b7b01cd6b)
made publicly available due to GDPR (Regulation EU 2016/679) obligations guaranteeing participant anonymity and a confidentiality agreement with the industrial partner. Anonymized aggregate statistics derived from the survey are available from the corresponding author upon reasonable

## 228 PDF p. 30: 7. Conclusions (859c76b27d50f081:p30:228:c5f138dc8fea)
request for non-commercial research purposes. The proof-of-concept case study data are fully described within the manuscript, including all architectural parameters and performance metrics. Acknowledgments: The authors thank the management and employees of the studied enterprise for their participation in the survey and their openness to the research process. Conflicts of Interest: The authors declare no conflicts of interest. Abbreviations The following abbreviations are used in this manuscript: AAS Asset Administration Shell AI Artificial Intelligence API Application Programming Interface CNC Computer Numerical Control CPS Cyber–Physical Systems CRL Certificate Revocation List ECLASS Reference data standard (Electrical, Electronic, and Process Engineering) EAM Enterprise Asset Management ERP Enterprise Resource Planning GenAI Generative Artificial Intelligence HITL Human-in-the-Loop HMI Human-Machine Interface HSM Hardware Security Module IDTA Industrial Digital Twin Association IoT Internet of Things LLM Large Language Model MAS Multi-Agent System MES Manufacturing Execution System MTTR Mean Time to Repair OPC UA Open Platform Communications Unified Architecture PKI Public Key Infrastructure PLC Programmable Logic Controller RAG Retrieval-Augmented Generation RAMI Reference Architecture Model Industry RBAC Role-Based Access Control RSA Rivest–Shamir–Adleman (cryptographic algorithm) SCADA Supervisory Control and Data Acquisition SEM Secure Executor Module

## 229 PDF p. 30: 7. Conclusions (859c76b27d50f081:p30:229:418607f5f279)
SLM Small Language Model SOP Standard Operating Procedure TRL Technology Readiness Level
