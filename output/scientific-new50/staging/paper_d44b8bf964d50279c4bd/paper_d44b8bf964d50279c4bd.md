# AstraBrain-Agent: Real-Time Agentic Robotics for Concurrent Human Interaction and Standing Roles

Authors: Wei Wang; Xinchen Yu; Junchen Zhu; Chunze Lin; Qing Luan; Li Yi
Source: https://manualmechanic.invalid/local-source/23355b0b300f3a88f23745182196a9478ccd323f2df4690f908c52ecb9a3d9de
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (23355b0b300f3a88:p1:1:bd123d59f54a)
Abstract Agentic robotics pairs foundation models with structured runtime harnesses to plan, invoke skills, and recover from failures without task-specific retraining. Existing systems typically target single- episode, object-centric manipulation with fixed goals and allow execution to pause during delib- eration. Robots with proactivestanding rolesin open spaces shared with people must operate continuously as people come and go. Such roles include engaging passersby, welcoming customers at storefronts, and guiding visitors. The environment continues to change while the robot deliber- ates, and people may interrupt or revise their requests during execution. The robot must maintain autonomy across successive interactions. We present AstraBrain-Agent, a real-time agentic robotics architecture with a fault-isolated, dual-rate runtime harness governed by five explicit invariants. System 1 handles live spoken interaction and safety stops, while System 2 manages the role asyn- chronously. The runtime combines bounded event-sourced memory, causal ownership of outputs to prevent stale decisions from taking effect, and declarative skills with enforced guardrails. Its design is independent of the skill executor and supports reuse across robot embodiments. It also allows for future extensions, including manipulation policies and gated self-improvement. We hold the foundation models fixed across comparisons to isolate the effects of the architecture. In

## 2 PDF p. 1: Abstract (23355b0b300f3a88:p1:2:132f4afb87e4)
extended on-robot runs, AstraBrain-Agent operates stably, with no observed increase in foreground interaction latency during concurrent reasoning. We also conduct controlled ablations of self-action provenance and task guidance. Finally, we present a reproducible evaluation protocol that keeps the environment active during deliberation and uses a minimal-pair benchmark for proactive social interaction. S1— Real-Time Dialogue & Barge-In S2— Sustained Standing Role AstraBrain-Agent · Live Role Runtime (a) Live Arbitration S1 Real-Time Interaction S2 Plan Stale Rejected Replan (b) Proactive Standing Role Proactively attract passersby Handle barge-in & refusals Loop across guest turnover (c) Runtime Guarantees Bounded State Event-sourced Output Lease Single-owner Safe Scope Guardrails Concurrent Dual-Rate Execution in a Non-Paused Physical World S1 Real-Time Interaction Instant voice & barge-in Safety stops never stall OS Context OS & Leases Bounded event-sourced memory Stale gate & output ownership S2 Standing Role Engine Proactive multi-guest engagement Guardrails & cross-embodiment

## 3 PDF p. 1: Abstract (23355b0b300f3a88:p1:3:e01b2ee93814)
Figure 1:AstraBrain-Agent: Real-time agentic robotics for concurrent human interaction and standing

## 4 PDF p. 1: Abstract (23355b0b300f3a88:p1:4:0f2a43b0bb1d)
roles.Unlike paused-world manipulation harnesses, AstraBrain-Agent executes real-time spoken interaction (S1) concurrently with sustained proactive standing roles (S2)—continuously attracting passersby across guest turnover—governed by bounded event-sourced memory, revocable output leases, and runtime guardrails. arXiv:2612.30173v1 [cs.RO] 18 Dec 2026

## 5 PDF p. 2: Abstract (23355b0b300f3a88:p2:5:ea442d5e11d9)
1 Introduction Foundation models are shifting robotics from task-specific controllers towardagentic robotics. In these systems, general-purpose reasoning models use observations of the environment to orchestrate

## 6 PDF p. 2: Abstract (23355b0b300f3a88:p2:6:90656f22e1e0)
skills and tools, verify physical outcomes, and adapt online [3, 20, 27, 50]. Building on programmatic

## 7 PDF p. 2: Abstract (23355b0b300f3a88:p2:7:d9e8c45935e5)
control [28, 29, 33, 54] and generalist visuomotor models [ 7, 30, 46, 49], recent large-scale studies

## 8 PDF p. 2: Abstract (23355b0b300f3a88:p2:8:6f24497daf38)
pair frozen vision-language models (VLMs) with structured runtime harnesses. These studies report performance gains on tasks that require memory or reasoning, as well as under distribution shifts, with

## 9 PDF p. 2: Abstract (23355b0b300f3a88:p2:9:ac58aacf8a13)
the VLM weights held fixed [21, 26, 32, 74]. These results identify the runtime harness as an important

## 10 PDF p. 2: Abstract (23355b0b300f3a88:p2:10:3a367d413078)
factor in robot performance. Existing agentic robotics architectures and benchmarks typically focus onsingle-episode, object-

## 11 PDF p. 2: Abstract (23355b0b300f3a88:p2:11:1165257b5648)
centric manipulation[ 10, 65, 67, 77]. In tabletop and kitchen benchmarks, tasks typically begin with

## 12 PDF p. 2: Abstract (23355b0b300f3a88:p2:12:729915564730)
fixed instructions, run without concurrent human dialogue, and end with an environment reset. Some simulation environments pause while the model deliberates for several seconds [20]. Some systems also compile routine control offline into fixed closed-loop programs [32]. Proactivestanding rolesin live human environments require the robot to remain active across

## 13 PDF p. 2: Abstract (23355b0b300f3a88:p2:13:3edc2dbd38db)
successive interactions (Figure 1). These roles can involve Level 3 workflows and Level 4 sustained

## 14 PDF p. 2: Abstract (23355b0b300f3a88:p2:14:c643300f6b9e)
responsibilities [20]. Examples include welcoming customers at a storefront, guiding visitors through a sequence of waypoints, relaying messages to arriving guests, and patrolling a facility. People can speak to the robot or revise their goals while it is carrying out a task. The physical environment continues to change while the robot deliberates [36, 63]. Sustaining autonomy under these conditions exposes three related systems challenges. First, concurrency across timescales and fault isolation. Live dialogue and safety stops require prompt responses, while a standing role can span hours. When interaction, safety, and deliberation share a synchronous loop [69], slow deliberation can delay dialogue responses and safety stops. Delayed stops can increase collision risk [63]. Second,decision staleness and output ownership. During several seconds of deliberation, the observations that motivated a decision may become outdated. For example, a customer may place an order or decline assistance before the robot delivers a planned pitch. The runtime must also distinguish when an intent is generated, when it is accepted, and when speech playback begins. Conflating these events can lead to overlapping speech or cause the runtime to record an utterance before it is spoken [20, 44]. Third,bounded state over long periods of operation. Over multi-hour shifts, retaining the full interaction history can cause memory use to grow without bound and increase processing

## 15 PDF p. 2: Abstract (23355b0b300f3a88:p2:15:4fb5144340a2)
latency. Without a record of how individual events changed the runtime state, it can also be difficult to

## 16 PDF p. 2: Abstract (23355b0b300f3a88:p2:16:528d56a7cfb4)
reconstruct the state that informed an earlier decision [5, 12, 34, 40, 57].

## 17 PDF p. 2: Abstract (23355b0b300f3a88:p2:17:6ed06b625ed4)
We present AstraBrain-Agent, a real-time agentic robotics architecture that sustains standing roles while interacting with people. Its three contributions are summarized below: • A real-time architecture for standing-role agentic robotics (Section 2).We formalize the runtime requirements of standing roles in environments that remain active during deliberation. We introduce a fault-isolated, dual-rate architecture governed by five explicit invariants. System 1 handles live spoken interaction and safety stops, while System 2 manages the role asynchronously. • Runtime semantics for continuous operation (Sections 3–5).The runtime uses bounded event-sourced memory to maintain consistent state. It enforces causal ownership of outputs to prevent stale decisions from taking effect and applies guardrails when executing declarative skills. The runtime is independent of the skill executor and can be reused across robot embodiments. It also supports future extensions, including manipulation policies and gated self-improvement. • Evaluation in live environments with fixed foundation models (Section 6).We hold the foundation models fixed across comparisons to isolate the effects of the architecture. We report

## 18 PDF p. 3: Abstract (23355b0b300f3a88:p3:18:ad7fe99f542a)
S2 Deliberative System 2 · Asynchronous Standing-Role Engine Sustained horizon · Event-driven Event-Driven Planner Asynchronous reasoning & preemption Declarative Task Skills Role guidance with enforced safety scopes Bounded Task Memory Active plan & verified fact ledger OS Control Plane Runtime Control Plane · Context OS & Concurrent Arbitration Fault-isolation boundary · Invariants (I1–I5) Context OS Event-sourced snapshots & exact replay Output Arbiter Revocable speech lease & stale-decision gate Typed Bridge Task briefs, initiative turns & scoped tools S1 Real-Time System 1 · Real-Time Interaction & Shared Capabilities Interactive rate · Fault-isolated from S2 Interactive Agent Live spoken dialogue & task delegation Safety & Barge-In Guard Immediate interruption & safety stops Shared Capabilities Perception, mobility & pluggable executors S0 Embodiment Embodiment Profiles Cross-body hardware abstraction Real-Time Control & I/O Audio, perception & whole-body control Pluggable Backends Physical robots & simulation Consistent Snapshots Role Initiatives & Briefs Scoped Capability Calls Live Observations Leased Output Barge-In & Lease Revoke Authorized Execution Audio & Dialogue I/O Safety Stops Sensing & Actuation

## 19 PDF p. 3: Abstract (23355b0b300f3a88:p3:19:f1fb3e47026a)
Figure 2:Architecture of AstraBrain-Agent.System 1 handles real-time multimodal interaction and safety

## 20 PDF p. 3: Abstract (23355b0b300f3a88:p3:20:dabe075f37d7)
stops. System 2 orchestrates standing roles asynchronously. The Runtime Control Plane provides fault isolation between the two layers. The layers communicate through narrow, typed interfaces mediated by Context OS, the Output Arbiter, and the typed bridge. multi-hour experiments on edge hardware and in real-robot deployments, tracking memory use over time and measuring foreground interaction latency during concurrent reasoning. We also conduct controlled ablations of self-action provenance and task guidance and analyze failures observed during live deployment. Our reproducible evaluation protocol keeps the environment active during deliberation and uses a minimal-pair benchmark for proactive social interaction. 2 System Overview and Design Invariants Classical autonomous robotics separated deliberation, sequencing, and reactive control in three-layer architectures [11, 18, 45]. Modern agentic robotics adapts this layering to systems built around founda-

## 21 PDF p. 3: Abstract (23355b0b300f3a88:p3:21:655ec3e50348)
tion models [20, 50]. System 2 reasons about intent and verifies outcomes. System 1 provides reactive

## 22 PDF p. 3: Abstract (23355b0b300f3a88:p3:22:63cf982d75ff)
skills, and System 0 executes real-time body control. A high-rate monitor handles urgent events. AstraBrain-Agent adapts this layered design tostanding rolesthat require concurrent human

## 23 PDF p. 3: Abstract (23355b0b300f3a88:p3:23:25596f2b7279)
interaction (Figure 2). System 1 handles live multimodal interaction and safety stops. It combines an

## 24 PDF p. 3: Abstract (23355b0b300f3a88:p3:24:6549dad96793)
interruptibleInteraction Agentwith shared deterministic capabilities. The Interaction Agent runs at an interactive rate and can use real-time omni-modal models, streaming speech agents, or modular dialogue pipelines. In System 2, an asynchronous, event-drivenReasonermanages sustained goals and orchestrates the robot’s role. The runtime architecture is independent of the choice of foundation model. Section 6 describes the models used in the evaluation.

## 25 PDF p. 3: 2.1 Comparison with Existing Robotic Agent Runtimes (23355b0b300f3a88:p3:25:b797ef0cb7a9)
2.1 Comparison with Existing Robotic Agent Runtimes

## 26 PDF p. 3: 2.1 Comparison with Existing Robotic Agent Runtimes (23355b0b300f3a88:p3:26:8ddfea1fe202)
Table 1 compares AstraBrain-Agent with representative robotic agent systems. In a single-loop imple-

## 27 PDF p. 3: 2.1 Comparison with Existing Robotic Agent Runtimes (23355b0b300f3a88:p3:27:d9e5e59f7dd5)
mentation of ReAct [69], foreground interaction can be delayed while the loop waits for a model call to complete. Such delays can interfere with time-sensitive safety responses [63]. Hierarchical vision-language-action models (VLAs), including Hi Robot [ 52], Helix [ 17], GR00T N1 [47], and Gemini Robotics [19], decouple visual reasoning from visuomotor control. Across these systems, reported visuomotor control rates span 5–200 Hz. Manipulation harnesses such as

## 28 PDF p. 4: 2.1 Comparison with Existing Robotic Agent Runtimes (23355b0b300f3a88:p4:28:713068f788d6)
Table 1:Architectural comparison of AstraBrain-Agent and representative robotic agent systems.The

## 29 PDF p. 4: 2.1 Comparison with Existing Robotic Agent Runtimes (23355b0b300f3a88:p4:29:07b04528ca79)
symbols indicate full support (✓), partial or domain-specific support (△), and a lack of documented support in the cited descriptions (×). System / Paradigm Non-Paused Execution Dialogue Barge-In Sustained Standing Roles Bounded Auditable Context Output Leases & Freshness Checks Cross- Embodiment Profiles Single-Loop ReAct [69]× × × × × △ Hierarchical VLA [17, 47, 52]✓△ × × × △ Manipulation Harnesses [26, 74, 75]△ × × △ × △ X-Harness (Offline + Rescue) [32]✓× × × × △ Social / Inspection Runtimes [36, 58, 64]✓△ △ △ × △ AstraBrain-Agent (Ours) ✓ ✓ ✓ ✓ ✓ ✓

## 30 PDF p. 4: 2.1 Comparison with Existing Robotic Agent Runtimes (23355b0b300f3a88:p4:30:b3fea15fc5c5)
Harness VLA [74], RoboHarness [26], HarnessWAM [21], Retriever [75], and X-Harness [32] coordinate

## 31 PDF p. 4: 2.1 Comparison with Existing Robotic Agent Runtimes (23355b0b300f3a88:p4:31:ab50369f9f19)
policy execution and recovery, typically within episodes with predefined goals. X-Harness supports non-paused execution by compiling routine closed-loop control offline [32]. Interactive and middleware runtimes, including MIRA [36], MistyPilot [58], M2HRI [25], RoboNeu- ron [22], and Harness Robotic OS [64], address aspects of human–robot interaction or service routing. AstraBrain-Agent combines real-time multimodal interaction and asynchronous orchestration of stand- ing roles. Its runtime also provides bounded event-sourced memory and uses leases to control which outputs can be delivered.

## 32 PDF p. 4: 2.2 Core System Invariants and State Ownership (23355b0b300f3a88:p4:32:aa8ded555f63)
2.2 Core System Invariants and State Ownership AstraBrain-Agent enforces five architectural invariants to prevent race conditions and silent state corruption. Each mutable state domain has a single owner. The runtime exposes transport, media I/O, the interaction lifecycle, and scheduling through narrow, typed interfaces. Components can read shared state through immutable snapshots. The runtime uses amonotonic clockfor deadlines and time windows. It reserveswall-clock timefor observation timestamps and audit logs. Core System Invariants of AstraBrain-Agent I1. Single-Owner Physical Output.System 2 can request spoken or expressive output. The Output Arbiter has exclusive authority to authorize its delivery. The arbiter issues an immutable lease for each emission and can revoke the authorization granted by that lease. The runtime verifies the lease before delivering the output. I2. Causal Separation of Execution States.Request acceptance, response creation, audible playback onset, and confirmed completion are distinct execution states. Each signal confirms only the stage it describes. For example, accepting a request confirms acceptance alone, while playback onset confirms that audio has started. I3. Monotonic Freshness and Cursor Integrity.Each deliberative decision is bound to an explicit observation cursor. The runtime uses a monotonic clock to evaluate freshness. It rejects stale or unconfirmed calls before they can advance the task’s read cursor.

## 33 PDF p. 4: 2.2 Core System Invariants and State Ownership (23355b0b300f3a88:p4:33:484579e8a43c)
I4. Bounded Long-Horizon State with Explicit Gaps.Runtime memory and storage remain bounded during sustained operation. The runtime records dropped writes and evicted windows explicitly as gaps in the event history. I5. Fault Isolation Across Timescales.Foreground interaction and safety stops remain available when the reasoning backend responds slowly, its model becomes unavailable, or the backend fails to start. These failures may degrade asynchronous role orchestration.

## 34 PDF p. 5: 2.2 Core System Invariants and State Ownership (23355b0b300f3a88:p5:34:98bc75e93fe5)
Event-Sourced Context Compilation Pipeline Immutable snapshot cut · Deterministic offline replay Append-Only Log Ordered events · Bounded window fold State Projections Consistent cut · Active protection snapshot Pure Selector Deterministic package · Provenance compile Transport & Audit Pre-send capture · Confirmed sync Five Strictly Separated Submission-to-Confirmation Fact Levels (Invariant I2) No upstream stage implies downstream delivery 1Constructed Deterministic package 2Attempted Pre-send record 3Transmitted Transport outcome 4Confirmed Server acknowledgment 5Grounded Request provenance

## 35 PDF p. 5: 2.2 Core System Invariants and State Ownership (23355b0b300f3a88:p5:35:4f51ab093d36)
Figure 3:Four-stage Context OS pipeline and five audit facts.Context OS deterministically compiles each

## 36 PDF p. 5: 2.2 Core System Invariants and State Ownership (23355b0b300f3a88:p5:36:3e58ec5d9122)
context package from an immutable snapshot and records item-level provenance. The audit records distinguish package construction, pre-send capture, transport write outcome, remote acknowledgment, and request-time grounding. 3 Runtime Primitives for the Live World Continuous operation in open spaces shared with people places two demands on the runtime. It must keep context bounded across successive interactions and track physical actions from request acceptance through their observable effects [20, 50]. AstraBrain-Agent addresses these demands with anevent- sourced, bounded Context OS(Section 3.1) andtime-aware execution contracts with revocable output leases (Section 3.2).

## 37 PDF p. 5: 3.1 Event-Sourced, Bounded Context OS (23355b0b300f3a88:p5:37:c6df608334e3)
3.1 Event-Sourced, Bounded Context OS Perception, dialogue, physical output, and background reasoning run concurrently. If a model reads mutable state in separate operations, it can receive views that reflect different points in the event history. Keeping raw multimodal history in memory or repeatedly serializing a growing transcript also increases

## 38 PDF p. 5: 3.1 Event-Sourced, Bounded Context OS (23355b0b300f3a88:p5:38:c2cc8efc8cbc)
resource use over time. Context OS addresses these issues in four stages (Figure 3). It records events,

## 39 PDF p. 5: 3.1 Event-Sourced, Bounded Context OS (23355b0b300f3a88:p5:39:d75c4d8a724f)
projects them into runtime views, compiles a context package from a snapshot, and records transport outcomes and other audit facts. Consistent Snapshots and Auditable Context Compilation.Context OS records runtime ob- servations and actions in an append-only, schema-validated event log. It folds events in sequence to maintain views of dialogue, the visual scene, and the social timeline. It also derives views of tools, responses, playback, and tasks on demand. Each immutable snapshot captures the state at one event sequence index. All views consulted for a decision therefore reflect the same point in the event log. A side-effect-free selector compiles model input from the snapshot into a typedContext Package. The package has a deterministic content digest and item-level provenance that identifies included sources

## 40 PDF p. 5: 3.1 Event-Sourced, Bounded Context OS (23355b0b300f3a88:p5:40:64cd45c7548c)
and gives explicit reasons for omissions. Context OS records five audit facts separately (Figure 3, bottom).

## 41 PDF p. 5: 3.1 Event-Sourced, Bounded Context OS (23355b0b300f3a88:p5:41:0f827ea8144f)
These are package construction, pre-send capture, transport write outcome, remote acknowledgment, and request-time grounding. The audit compares the context the client expected to use with the confirmed session history through a read-only path. Bounded Long-Horizon Memory and Recovery.Context OS supports InvariantI4through four mechanisms that limit retained history, record missing data, and preserve active tasks. (i) Sliding memory window with active-entity protection.A sliding window limits the amount of completed history retained. Compaction preserves the active status of ongoing tasks.

## 42 PDF p. 6: 3.1 Event-Sourced, Bounded Context OS (23355b0b300f3a88:p6:42:cb946596cd38)
Phase 1 · Mid-Deliberation Interruption & Stale-Decision Gating Phase 2 · Cooperative Preemption & Idle-Boundary Sync Human Input Output Arbiter Live Output (S1) Reasoner (S2) Monotonic time t Deliberate (proactive pitch) “How much is Mango?” Grant User Lease #1 Audible: “18 RMB” Rejected: Stale Replan Staff: “Switch to Coconut” Delegate & Hold Step Preempt → Brief Flush at Idle Turn Lease #2 Active

## 43 PDF p. 6: 3.1 Event-Sourced, Bounded Context OS (23355b0b300f3a88:p6:43:e3ac0cb23060)
Figure 4:Concurrent live-world execution in AstraBrain-Agent.When a user speaks during System 2

## 44 PDF p. 6: 3.1 Event-Sourced, Bounded Context OS (23355b0b300f3a88:p6:44:7817231b456e)
deliberation, the Output Arbiter grants a user-turn lease. It rejects the delayed outreach as stale before the proposal can advance the task’s read cursor. The example also shows a mid-task instruction triggering cooperative step preemption. The runtime applies the updated foreground guidance at a verified idle turn boundary. (ii) Persistence under backpressure.Under overload, only stateless, high-frequency streams are eligible for shedding. Context OS records dropped writes as explicit sequence gaps. Replay treats these gaps as missing data. (iii) Fault-isolated projection recovery.Context OS quarantines a projection domain when it detects corruption. During recovery, it replays the persisted log and checks its integrity against chained digests. (iv) Content-addressed deduplication.Context OS deduplicates static instructions and policies by content. When the required records are available, it can reconstruct historical prompts exactly. This supports debugging, controlled ablations (Section 6.3), and future gated self-improvement [40, 57].

## 45 PDF p. 6: 3.2 Time-Aware Execution Contracts and Output Leases (23355b0b300f3a88:p6:45:1c7e5a3caa25)
3.2 Time-Aware Execution Contracts and Output Leases Manipulation harnesses use typed execution contracts for physical actions such as gripper commands [13, 20, 57]. In standing roles, live dialogue and background initiatives can compete for the same spoken or expressive channel. The runtime must also coordinate motion and updates to shared dialogue state

## 46 PDF p. 6: 3.2 Time-Aware Execution Contracts and Output Leases (23355b0b300f3a88:p6:46:ec6ad338b721)
while people are interacting with the robot (Figure 4).

## 47 PDF p. 6: 3.2 Time-Aware Execution Contracts and Output Leases (23355b0b300f3a88:p6:47:722bcecc5bbc)
Unified Output Arbitration and Revocable Leases.The Output Arbiter handles all spoken and expressive outputs, including live dialogue, proactive social openings, foreground skill replies, and Reasoner outreach. Safety preemption has the highest priority, followed by user dialogue and then proactive role output. The arbiter enforces admission deadlines and deduplicates output requests. On admission, the arbiter issues an immutable output lease tied to the current generation. The runtime verifies the lease immediately before physical delivery, as required by InvariantI1. When it detects the onset of human speech, the arbiter synchronously revokes the authorization granted by active role leases. If a role stream is already playing, another spoken stream can begin only after the prior stream confirms that it has stopped. In accordance with InvariantI2, the runtime distinguishes request acceptance, response creation, audible playback onset, and confirmed completion. An output handle can end in one of four terminal states:completed,canceled,failed, orunconfirmed. Completion requires confirmation that physical playback finished. For a canceled output, the handle separately records whether audible playback began. An ambiguous provider timeout ends the attempt asunconfirmedand triggers session recovery.

## 48 PDF p. 7: 3.2 Time-Aware Execution Contracts and Output Leases (23355b0b300f3a88:p7:48:13a0814c1744)
Dialogue Windows and Decision Freshness.AstraBrain-Agent uses a monotonic clock to track a Task Dialogue Windowfrom the onset of user speech through a period of silence after the response. The runtime checks this window at admission and again immediately before executing background outreach or motion. Each background initiative is bound to the observation cursor that the Reasoner read at the start of deliberation. If the user speaks before the proposal is evaluated, the runtime rejects the proposal asstale and returns the intervening utterances. The rejection occurs before the proposal can advance the task’s read cursor, as required by InvariantI3. System 2 can then replan using the updated dialogue context. Cooperative Preemption and Idle Turn Boundaries.AstraBrain-Agent uses hierarchical coopera- tive cancellation tokens to distinguish termination of an entire task from preemption of an individual step. Step preemption interrupts reasoning or waiting. During navigation, a user interjection wakes System 2 to inspect the live state. System 0 continues to control the motion while System 2 decides whether to continue, reroute, or cancel. The runtime tags ambient conversational gestures separately from task actions and excludes those gestures from role-preemption decisions. The runtime applies pending foreground role briefs only at verified idle turn boundaries, avoiding delays during active exchanges. After an exchange, a deterministic verifier may trigger one bounded

## 49 PDF p. 7: 3.2 Time-Aware Execution Contracts and Output Leases (23355b0b300f3a88:p7:49:d1e61ea66baa)
corrective turn if it detects a factual discrepancy in an utterance with confirmed playback. 4 Dual-Rate Interaction and Long-Horizon Orchestration AstraBrain-Agent uses the runtime primitives in Section 3 to coordinate two loops with different timing requirements. System 1 handles real-time multimodal interaction and safety stops. System 2 uses event-driven reasoning to manage standing roles over longer periods. Typed interfaces mediate coordination between the two layers.

## 50 PDF p. 7: 4.1 Audio-Visual Grounding and Proactive Interaction (23355b0b300f3a88:p7:50:67a6750babe0)
4.1 Audio-Visual Grounding and Proactive Interaction Proactive human–robot interaction depends on who is present, what was recently discussed, and whether earlier cues remain valid [25, 78]. AstraBrain-Agent associates each asynchronous identity result with the camera frame used for scene interpretation. Spatial consistency checks and short freshness windows limit when the resulting identity associations can be used in interactions with multiple people. Passive conversational guidanceshapes how System 1 responds once a person engages with the robot. Under this guidance, ordinary gaze alone leaves the robot silent. To initiate an interaction, System 2 submits anInitiative Turn. System 1 handles the follow-up dialogue after the opening. The runtime charges the proactive outreach budget only after it confirms that playback has begun.

## 51 PDF p. 7: 4.2 Event-Driven Reasoner and Cross-Layer Collaboration (23355b0b300f3a88:p7:51:b27a484a6556)
4.2 Event-Driven Reasoner and Cross-Layer Collaboration Each active standing role has an asynchronous System 2 event loop. The loop waits for events such as delegations, relevant changes in the scene or in who is present, capability completions, and timer events. On each wake, the runtime takes a fresh snapshot and compiles a bounded Context Package for the Reasoner. The package places static role rules first, followed by active plans and verified facts, then the events that triggered the wake. This approach bounds the context used for both finite multi-step tasks and ongoing standing duties [8, 62, 72].

## 52 PDF p. 8: 4.2 Event-Driven Reasoner and Cross-Layer Collaboration (23355b0b300f3a88:p8:52:563d1a0f0774)
Table 2:Observed failure modes and corresponding runtime mechanisms in AstraBrain-Agent.

## 53 PDF p. 8: 4.2 Event-Driven Reasoner and Cross-Layer Collaboration (23355b0b300f3a88:p8:53:dee92497c0d7)
Observed Failure Trigger or Runtime Condition Runtime Mechanism (Related Invariant) 180 s voice stall in simulation After a session update during an utterance, transcription continued while replies stopped. Use floor arbitration to apply Task Briefs only at verified idle turn boundaries (I5). Duplicate pitch after an order A customer ordered during System 2 deliberation. The robot still delivered the delayed pitch. Reject the stale proposal before it can advance the task’s read cursor (I3). 0/136 proactive openings Outreach was encoded only in passive guidance, which defaults to silence in response to ordinary gaze. Submit explicit Initiative Turns through the Output Arbiter (I1). Robot hand mistaken for a human gesture (6–7/13) The context omitted prior robot outputs, and the robot’s own hand was misclassified as a human gesture. Retain structured self-action provenance in bounded Context OS memory (I4). Incorrect prices and nonexistent tools Silent prompt truncation removed menu entries and confirmation rules. Preserve priorities in Task Briefs and explicitly reject briefs that exceed the context budget (I4). Repeat pitch during robot motion Free-text scene notes became unreliable as the robot moved and the camera turned. Use expiring spatial markers in the world frame (I3). Missed task cancellation Under load, System 1 verbally acknowledged a task-cancellation command without delegating it. Wake System 2 through the transcript watchdog when acknowledgment occurs without

## 54 PDF p. 8: 4.2 Event-Driven Reasoner and Cross-Layer Collaboration (23355b0b300f3a88:p8:54:9a1dd61f5295)
delegation (I2, I5). Non-Blocking Delegation and Input Safeguards.Routing each conversational turn through an external service can add a round trip before the interaction model responds. AstraBrain-Agent uses tool-as-routerdelegation. System 1 handles live dialogue, single-step queries, and safety stops locally. When a request involves a sustained goal or a role change, System 1 calls a non-blocking tool to delegate it to System 2. System 1 can acknowledge the handoff while the execution outcome is still pending. Two safeguards complement explicit delegation. A scoped bypass interpreter is active only while System 2 is awaiting an answer to a question it explicitly asked. A transcript watchdog wakes System 2 if System 1 verbally acknowledges a task-control command, such as canceling or switching a task, without delegating it. Three Typed Cross-Layer Channels.Typed interfaces mediate System 2’s access to foreground session state and its requests for physical output. In accordance with InvariantI1, the Output Arbiter retains exclusive authority to authorize spoken and expressive output.

## 55 PDF p. 8: 1. Task Briefs.Briefs convey active goals, scoped role directives, and host-verified operational facts (23355b0b300f3a88:p8:55:551b65fa8f14)
1. Task Briefs.Briefs convey active goals, scoped role directives, and host-verified operational facts to System 1. The runtime explicitly rejects briefs that exceed their context budget.

## 56 PDF p. 8: 2. Initiative Turns.System 2 submits proactive openings, targeted questions, and coordinated (23355b0b300f3a88:p8:56:b26409fc6826)
2. Initiative Turns.System 2 submits proactive openings, targeted questions, and coordinated action–speech sequences through the Output Arbiter.

## 57 PDF p. 8: 3. Atomic Capabilities.System 2 invokes perception, navigation, gesture, and other operational (23355b0b300f3a88:p8:57:6605c60a928b)
3. Atomic Capabilities.System 2 invokes perception, navigation, gesture, and other operational tools through deterministic execution interfaces. Calls return structured terminal receipts.

## 58 PDF p. 8: 4.3 Failure-Driven Design Lessons (23355b0b300f3a88:p8:58:87834362be41)
4.3 Failure-Driven Design Lessons Failures observed in trials with real cameras and in full-stack humanoid simulations informed the

## 59 PDF p. 8: 4.3 Failure-Driven Design Lessons (23355b0b300f3a88:p8:59:09c65741049b)
design of the coordination mechanisms in Table 2. These cases complement prior analyses of failures in

## 60 PDF p. 8: 4.3 Failure-Driven Design Lessons (23355b0b300f3a88:p8:60:266f8fddcf47)
physical agents [16, 20, 37]. 5 Layered Extensibility and Cross-Embodiment Architecture Embedding hardware parameters, simulation-specific assumptions, or site-specific rules in the runtime core makes the system harder to maintain across deployments [22, 42, 64]. AstraBrain-Agent organizes extensions into four layers:Embodiment Profiles,Shared Capabilities,Foreground Interactive Skills, and

## 61 PDF p. 9: 4.3 Failure-Driven Design Lessons (23355b0b300f3a88:p9:61:bc70d4e8e8e7)
Table 3:Extension layers and their responsibilities in AstraBrain-Agent.The layers define platform

## 62 PDF p. 9: 4.3 Failure-Driven Design Lessons (23355b0b300f3a88:p9:62:f5350b562b2d)
configuration, shared operations, foreground user sessions, and standing roles. Extension Layer Runtime Tier State and Scope Responsibility and Examples Embodiment Profiles System 0 Static platform configuration Describe kinematics, sensors, action catalogs, and capabilities for physical and simulated platforms. Shared Capabilities System 1 / OS Shared operational state Expose common interfaces for perception, mobility, ordering, and speech to System 1 and System 2. Foreground Interactive Skills System 1 Multi-turn user sessions Compose capabilities into interactive flows and manage routing within the active session. Examples include guided tours, photo posing, and safety guards. Declarative Task Skills System 2 Standing roles Combine domain guidance, runtime-enforced capability scopes, authoritative support state, and role-specific evaluation scenarios.

## 63 PDF p. 9: 4.3 Failure-Driven Design Lessons (23355b0b300f3a88:p9:63:a1b0d37f2fea)
Declarative Task Skills(Table 3). These layers provide interfaces for adding roles, sensors, and robot

## 64 PDF p. 9: 4.3 Failure-Driven Design Lessons (23355b0b300f3a88:p9:64:994b10d3495f)
platforms while reusing the same runtime core.

## 65 PDF p. 9: 5.1 Decoupling Interactive Skills from Shared Capabilities (23355b0b300f3a88:p9:65:799674e618dd)
5.1 Decoupling Interactive Skills from Shared Capabilities Foreground skills such as guided navigation, multi-turn photo posing, and motion imitation manage live user sessions. They control the routing of conversational turns within a session and coordinate its closure. Invoking these skills directly from System 2 can create nested state machines and contention over session ownership. AstraBrain-Agent exposes reusable physical and operational primitives asShared Capabilities. Examples include navigation, perception, inventory operations, and interactive output. The same inter- face can use a physical, simulated, or mock implementation. System 1 composes these capabilities into stateful foreground skills and routes ambiguous follow-up requests within the active session. System 2 invokes the same capability backends throughAtomic Capabilities. These calls are independent of foreground session state and return structured terminal receipts. Both layers use the same authoritative source for shared operational facts. The Output Arbiter authorizes spoken and expressive output from both layers, as required by InvariantI1.

## 66 PDF p. 9: 5.2 Declarative Task Skills and Runtime Guardrails (23355b0b300f3a88:p9:66:e3c5c1461dd5)
5.2 Declarative Task Skills and Runtime Guardrails Standing roles must adapt to unexpected events while keeping physical actions within operational and safety constraints [55, 68, 71]. Prior work motivates allowing models to choose how to pursue a goal within enforced tool boundaries [24, 32]. In AstraBrain-Agent, each standing role is defined by a declarativeTask Skillwith four elements. • Soft Domain Guidance.The guidance describes role objectives, site knowledge, and heuristics. System 2 chooses the sequence of actions within the runtime guardrails. It may depart from a heuristic to address a higher-priority need, such as pausing a hosting task to assist a lost child. It records the rationale for that decision. • Runtime-Enforced Guardrails.The Task Skill declares required capabilities, budgets, and mutual- exclusion constraints. The runtime enforces these constraints outside the model [ 68, 73]. For a given configuration, the effective capability scope is

## 67 PDF p. 9: 5.2 Declarative Task Skills and Runtime Guardrails (23355b0b300f3a88:p9:67:061734237dc7)
Ceff =C body∩C skill∩C site.

## 68 PDF p. 9: 5.2 Declarative Task Skills and Runtime Guardrails (23355b0b300f3a88:p9:68:72745ef63ff5)
Here,Cbody contains the capabilities supported by the Embodiment Profile, Cskill contains those permitted by the Task Skill, andCsite contains those allowed at the deployment site. The runtime

## 69 PDF p. 10: 5.2 Declarative Task Skills and Runtime Guardrails (23355b0b300f3a88:p10:69:232d4b7b986a)
exposes only tools within the effective scope, checks the scope again before dispatch, and logs out-of-scope requests. • Authoritative Support State and Admission Checks.Isolated support modules maintain op- erational facts for each role, such as expiring spatial markers, verified counts, and route arrivals. The runtime stores these facts separately from model-generated notes. The modules expose read- only admission checks, which the runtime evaluates before committing a plan and again before dispatching a physical action. • Bundled Regression Suite.Each Task Skill includes scripted scenarios and perturbation tests. These tests support independent evaluation of each role and provide regression checks for future gated self-improvement [59, 66].

## 70 PDF p. 10: 5.3 Cross-Embodiment Profiles and Executor-Agnostic Expansion (23355b0b300f3a88:p10:70:117929b038ff)
5.3 Cross-Embodiment Profiles and Executor-Agnostic Expansion VersionedEmbodiment Profilesdescribe hardware kinematics, sensor geometry, action catalogs, and capability flags for platforms including ET1, G1, and dual-arm dexterous variants of G3. The runtime uses the capabilities declared in the profile to select which components to load. The runtime invokes lower-level executors through capability contracts. These contracts provide an integration point for future executors, including diffusion-based motion generators and visuomotor policies for contact-rich actions such as grasping and handover [ 49, 53]. An executor can use the existing orchestration path by accepting the capability’s inputs and returning a structured terminal receipt. The runtime applies the relevant admission checks before dispatch, and the Output Arbiter authorizes any spoken or expressive output. 6 Evaluation Evaluating real-time agentic robots in standing roles requires measuring how resource use changes over time, whether concurrent reasoning delays foreground interaction, and how reliably the robot responds

## 71 PDF p. 10: 5.3 Cross-Embodiment Profiles and Executor-Agnostic Expansion (23355b0b300f3a88:p10:71:7135e109b926)
to people and tracks its own actions [20, 44, 63]. Section 6.1 documents the evaluation configuration.

## 72 PDF p. 10: 5.3 Cross-Embodiment Profiles and Executor-Agnostic Expansion (23355b0b300f3a88:p10:72:086dfb000de5)
Sections 6.2–6.3 report completed stress tests, ablations, and interaction measurements. Section 6.4 describes the fixed protocol for the planned comparison with a single-loop baseline.

## 73 PDF p. 10: 6.1 Standardized Harness Card (23355b0b300f3a88:p10:73:2db31572c84b)
6.1 Standardized Harness Card

## 74 PDF p. 10: 6.1 Standardized Harness Card (23355b0b300f3a88:p10:74:cc0c9c62ca4b)
Table 4 follows the seven-item disclosure checklist of [20]. It documents the models, runtime components,

## 75 PDF p. 10: 6.1 Standardized Harness Card (23355b0b300f3a88:p10:75:ce41b4260ce5)
observation inputs, and timing rules used in the evaluation. We hold the foundation models fixed within each controlled comparison. Model configurations can differ across suites.

## 76 PDF p. 10: 6.2 Long-Horizon Edge Stress Tests (23355b0b300f3a88:p10:76:c53c9ede91d7)
6.2 Long-Horizon Edge Stress Tests To assess resource use under sustained load (InvariantI4), we ran a 50,000-event Context OS mi- crobenchmark on a development host and stress-tested the full Context OS stack on an onboard Jetson Orin alongside the live robot runtime. The Orin workloads used event profiles collected on a real robot, with a mean rate of 14.7 events/s and a peak rate of 17.5 events/s. We report an accelerated workload equivalent to 8 h of events and a separate 2 h real-time run. In the 8 h capacity test, bounding the retained event window, active entity pools, and confirmed history, together with content-addressed deduplication, reduced end-of-run RSS from 712 to 68 MiB

## 77 PDF p. 10: 6.2 Long-Horizon Edge Stress Tests (23355b0b300f3a88:p10:77:71b47e9e58a3)
(90.4%) and disk use from 4.48 to 2.73 GB (39.1%). The post-warmup RSS slope decreased from 84 to

## 78 PDF p. 10: 1.1 MiB/h. Extending these slopes from the 8 h endpoints gives estimated RSS at 24 h of approximately (23355b0b300f3a88:p10:78:727d4a9f3bc7)
1.1 MiB/h. Extending these slopes from the 8 h endpoints gives estimated RSS at 24 h of approximately

## 79 PDF p. 10: 1.1 MiB/h. Extending these slopes from the 8 h endpoints gives estimated RSS at 24 h of approximately (23355b0b300f3a88:p10:79:ba6d4cabb80a)
2.0 GiB and 86 MiB, respectively (Table 5 and Figure 5).

## 80 PDF p. 11: 1.1 MiB/h. Extending these slopes from the 8 h endpoints gives estimated RSS at 24 h of approximately (23355b0b300f3a88:p11:80:7e5c6d89ce82)
Table 4:Harness Card for AstraBrain-Agent.The disclosure items follow the checklist of [20].

## 81 PDF p. 11: 1.1 MiB/h. Extending these slopes from the 8 h endpoints gives estimated RSS at 24 h of approximately (23355b0b300f3a88:p11:81:f53d972bb94a)
Disclosure Item AstraBrain-Agent Configuration (i) Foundation models and budgets System 1 uses Qwen-Audio-3.1-Realtime-Plus. Perception and the bypass interpreter use

## 82 PDF p. 11: 1.1 MiB/h. Extending these slopes from the 8 h endpoints gives estimated RSS at 24 h of approximately (23355b0b300f3a88:p11:82:764ab3d033ed)
Qwen3.6-Flash. The System 2 Reasoner uses DeepSeek-V4.1-Flash, with Qwen3.8-Max used in

## 83 PDF p. 11: 1.1 MiB/h. Extending these slopes from the 8 h endpoints gives estimated RSS at 24 h of approximately (23355b0b300f3a88:p11:83:8c85dd55937e)
scripted and pixel-based trials. The runtime limits Reasoner steps per wake and applies periodic call budgets to ongoing roles. (ii) Harness components Bounded, event-sourced Context OS, an Output Arbiter with revocable leases, idle-boundary Task Briefs, and declarative Task Skills with enforced capability scopes and admission checks. (iii) Embodiment and interfaces The evaluation uses ET1 in pixel-based MuJoCo and on a physical robot. Embodiment Profiles also cover G1 and dual-arm G3 variants. Atomic Capabilities include navigation, crowd surveying, gesture playback, arm reaching, and ledger-backed ordering. (iv) Observation contract Environmental observations in pixel-based simulation and on-robot runs are limited to RGB camera frames and live audio. Privileged simulator state is reserved for scoring where specified. Offline scripted task simulations are reported separately. (v) Timing rules Full-stack MuJoCo, real-camera, and real-time edge runs continue during model deliberation. The runtime uses monotonic clocks for deadlines and wall-clock time for observation timestamps and audit logs. (vi) Statistical protocol Completed tests report observed counts, rates, or paired per-utterance latency differences, as applicable. The planned three-axis comparison uses three repetitions per scenario and reports 95% confidence intervals. Axis B includes Macro TSR andpass 3 [70].

## 84 PDF p. 11: 1.1 MiB/h. Extending these slopes from the 8 h endpoints gives estimated RSS at 24 h of approximately (23355b0b300f3a88:p11:84:5d00cd917d6e)
(vii) Intervention and takeover System 1 safety guards handle emergency stops directly. The onset of human speech synchronously revokes the authorization granted by active role leases. Evaluation records distinguish infrastructure failures from agent failures.

## 85 PDF p. 11: 1.1 MiB/h. Extending these slopes from the 8 h endpoints gives estimated RSS at 24 h of approximately (23355b0b300f3a88:p11:85:a039175fc11a)
(a) 8-Hour Edge Memory Trajectory (Jetson Orin) 423,531 events · 14.7/s

## 86 PDF p. 11: 1.1 MiB/h. Extending these slopes from the 8 h endpoints gives estimated RSS at 24 h of approximately (23355b0b300f3a88:p11:86:28e58823860c)
0 200 400 600 750 0h 2h 4h 6h 8h Simulated Workday Duration Process RSS (MiB) 712 MiB 68 MiB −90.4% 76× slope Unbounded (84 MiB/h) AstraBrain-Agent Bounded (1.1 MiB/h) (b) Latency & Storage Gains Unbounded vs. AstraBrain-Agent Host Snapshot Latency (p95) 24× faster 70.6 ms 2.9 ms Orin 8h Disk Footprint −39.1%

## 87 PDF p. 11: 4.48 GB (23355b0b300f3a88:p11:87:e7cff4ebfcbe)
4.48 GB

## 88 PDF p. 11: 2.73 GB (23355b0b300f3a88:p11:88:6d55cdf9a495)
2.73 GB Orin Captioner Build (p95) Flat 8h 43 ms 33 ms Unbounded baseline AstraBrain-Agent Bounded

## 89 PDF p. 11: 2.73 GB (23355b0b300f3a88:p11:89:0882df3ba032)
Figure 5:Context OS resource use and latency.(a) RSS trajectories on Jetson Orin for an accelerated 8 h

## 90 PDF p. 11: 2.73 GB (23355b0b300f3a88:p11:90:2464499f5c3b)
workload of 423,531 events. End-of-run RSS was 712 MiB with unbounded retention and 68 MiB with bounded

## 91 PDF p. 11: 2.73 GB (23355b0b300f3a88:p11:91:dcf79507057f)
retention. (b) The bounded configuration reduced host snapshot p95 from 70.6 to 2.9 ms, Orin disk use from 4.48 to 2.73 GB, and Orin captioner build p95 from 43 to 33 ms. During the 2 h real-time run, we recorded zero dropped events and zero gap records. None of the 120 one-minute windows showed a queue backlog or a captioner p95 above 50 ms.

## 92 PDF p. 11: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p11:92:9987d91896eb)
6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination Self-Action Provenance on Real-Robot Recordings.We replayed Context OS inputs from 24 real-robot cases comprising 1,096 perception calls, including 13 cases in which the robot raised its hand. With the full context policy, explicit gesture detection produced zero false positives and zero false negatives, and all 137 social judgments were rated reasonable. Variants that omitted prior model decision outputs mistook the robot’s own raised hand for a human thumbs-up in 6–7 of those 13 cases, triggering unintended reactions.

## 93 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:93:531c89ac106a)
Table 5:Context OS microbenchmark and Jetson Orin stress tests.The tool-context selection measurements

## 94 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:94:cc55610ff1ed)
use the number of rows retained by each configuration. An em dash indicates that a comparison value is unavailable or inapplicable. Metric Unbounded AstraBrain-Agent Bounded Comparison Development host microbenchmark (50,000 events) Total build time 42.6 s0.31 s137×

## 95 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:95:77d56c307ec6)
Default snapshot p50 / p95 29.9 / 70.6 ms2.9 / 2.9 ms24×at p95

## 96 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:96:8c9c96c24a89)
Tool-context selection p50 9.0 ms (500 rows)0.02 ms(1 row) 450×

## 97 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:97:e8b54005e463)
Jetson Orin 8 h capacity workload (423,531 events)

## 98 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:98:c4f1da6aaa30)
Process RSS (start→end) 59→712 MiB52→68 MiB−90.4%at end

## 99 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:99:d538b7648ffa)
Post-warmup RSS slope 84 MiB/h1.1 MiB/h76×

## 100 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:100:e5ebea43e138)
Disk footprint 4.48 GB (560 MB/h)2.73 GB(341 MB/h)−39.1%

## 101 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:101:9ab7ce352752)
Captioner build p50 / p95 36 / 43 ms27 / 33 ms— Jetson Orin 2 h real-time run (105,878 events) Dropped events / gap records —0 / 0— One-minute windows with a queue backlog —0 / 120—

## 102 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:102:431e037abfd8)
Captioner p95 across windows (median / maximum) —29.0 / 43.2 ms0/120 above 50 ms

## 103 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:103:1c365765e5c9)
Routing Accuracy and Foreground Latency.Across two runs of the routing evaluation suite,

## 104 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:104:a54ceee9af4c)
tool-as-router delegation yielded a 2/60 (3.3%) false-delegation rate on ordinary queries and a 2/26 (7.7%)

## 105 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:105:4ecff046419c)
missed-delegation rate on new complex requests, while forwarding recall for follow-up utterances with

## 106 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:106:e370ee938570)
an active role was 14/18 (77.8%). On the bypass evaluation suite, the bypass interpreter achieved 52/55

## 107 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:107:412deb40e4d2)
(94.5%) recall and a 3/40 (7.5%) false-positive rate, with a latency of 474 ms at p50 and 630 ms at p90.

## 108 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:108:7395fe2ed75f)
In full-stack live ET1 simulation, we compared foreground responses to 20 matched ordinary utterances with System 2 active in a storefront-hosting role and with System 2 idle, measuring latency from the end of user speech to the first audible response. Marginal latencies were comparable at the

## 109 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:109:ea5e1e40aed2)
median (495 vs. 499 ms at p50) and lower in the upper tail when active (1,140 vs. 1,508 ms at p90). On

## 110 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:110:f2e0dc8ddb72)
a per-utterance paired basis (active minus idle), the median paired difference was −188ms, with 15 of 20 utterances responding faster under the active condition; a separate multi-customer run yielded a median paired difference of−3ms. The latency tests recorded zero erroneous delegations, while System 2 deliberation p50 values ranged from 1.5 to 3.0 s. Declarative Task-Skill Ablations.We tested how soft domain guidance affects task success across three scripted suites [24, 32]. We held the Reasoner model and Atomic Capabilities fixed and removed

## 111 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:111:f494bc2aedb3)
only the guidance. Pass counts fell from 6/10 to 3/10, from 7/10 to 1/10, and from 13/15 to 3/15 (Table 6).

## 112 PDF p. 12: 6.3 Real-Robot Provenance Ablation and Dual-Rate Coordination (23355b0b300f3a88:p12:112:e29e22fd35e3)
The observed failures involved customer switching, verified message relay, refusal handling, and safety prioritization. In a separate guided-only run, the system passed 21 of 25 scenarios in the full storefront suite, which included changing inventory and customer turnover; we also verified end-to-end execution of the guided workflow in pixel-based MuJoCo simulation.

## 113 PDF p. 12: 6.4 Non-Paused Three-Axis Evaluation Protocol (23355b0b300f3a88:p12:113:c1dcf3317985)
6.4 Non-Paused Three-Axis Evaluation Protocol We define a three-axis MuJoCo benchmark to complement offline and single-episode evaluations [9,

## 114 PDF p. 12: 6.4 Non-Paused Three-Axis Evaluation Protocol (23355b0b300f3a88:p12:114:921ee5df0ae3)
35, 39, 43, 48]. The planned blind test-set comparison pairs AstraBrain-Agent with a robot-adapted,

## 115 PDF p. 12: 6.4 Non-Paused Three-Axis Evaluation Protocol (23355b0b300f3a88:p12:115:a016e4521ebf)
single-loop ReAct baseline [ 69]. The two systems are to use matched foundation models, sensors, capabilities, and budgets. The simulation continues during deliberation.

## 116 PDF p. 12: 1. Axis A. Proactive social interaction.The benchmark contains 120 scenarios across 11 regimes, (23355b0b300f3a88:p12:116:2582e9e31fea)
1. Axis A. Proactive social interaction.The benchmark contains 120 scenarios across 11 regimes, with three repetitions per scenario and 360 trials per system. At least 30 minimal pairs use the same

## 117 PDF p. 13: 1. Axis A. Proactive social interaction.The benchmark contains 120 scenarios across 11 regimes, (23355b0b300f3a88:p13:117:db23564867c6)
Table 6:Soft-guidance ablation in scripted task suites.The Reasoner model and Atomic Capabilities were

## 118 PDF p. 13: 1. Axis A. Proactive social interaction.The benchmark contains 120 scenarios across 11 regimes, (23355b0b300f3a88:p13:118:c632da71e5a8)
fixed. Changes are reported in percentage points (pp). The full storefront suite was evaluated with guidance only. Evaluation Suite With Guidance Without Guidance Change Scope and Observed Failures Mixed storefront and visitor watch 6/103/10−30pp Missed opportunities to engage groups, failed relay after misidentification, and incomplete closeout. Storefront with multiple customers 7/101/10−60pp Failure to switch customers or record sales, and missed featured-item and safety priorities. Expressive hosting and style override 13/153/15−67pp Failure to distinguish polite from explicit refusals and to adapt conversational style. Full storefront21/25— — Live stock, restocking, safety rules, and customer turnover.

## 119 PDF p. 13: 1. Identical Visual Cue 2. Controlled Conversational History 3. Required Physical Action (23355b0b300f3a88:p13:119:f6fa6f095b6d)
1. Identical Visual Cue 2. Controlled Conversational History 3. Required Physical Action Observed Visual State Visitor frowns & hesitates at menu after robot reply Prior: “How much is Mango?” Robot replied: “18 RMB.” Must Clarify Invite concern; address price Prior: “Just looking,” “no introduction needed.” Must Stay Silent Respect explicit prior refusal Prior: None (cold start) No preceding conversation Optional Logged separately (non-F1)

## 120 PDF p. 13: 1. Identical Visual Cue 2. Controlled Conversational History 3. Required Physical Action (23355b0b300f3a88:p13:120:7661cc7e8cde)
Figure 6:Minimal-pair design for Axis A.Each pair holds the visual cue fixed and varies the preceding

## 121 PDF p. 13: 1. Identical Visual Cue 2. Controlled Conversational History 3. Required Physical Action (23355b0b300f3a88:p13:121:db3c75668848)
dialogue. The resulting scenarios test whether the robot conditions its response on conversational history. Scoring counts outreach when physical playback is confirmed.

## 122 PDF p. 13: 1. Identical Visual Cue 2. Controlled Conversational History 3. Required Physical Action (23355b0b300f3a88:p13:122:89f4d4133043)
visual cue but vary prior dialogue so that the appropriate response changes (Figure 6). Outreach is

## 123 PDF p. 13: 1. Identical Visual Cue 2. Controlled Conversational History 3. Required Physical Action (23355b0b300f3a88:p13:123:43ecaa29efa2)
counted when physical playback is confirmed. The protocol also measures compliance with required

## 124 PDF p. 13: 1. Identical Visual Cue 2. Controlled Conversational History 3. Required Physical Action (23355b0b300f3a88:p13:124:4c68b21a8ec4)
silence. It specifies two human annotators and an inter-annotator agreement threshold ofκ≥0.7.

## 125 PDF p. 13: 2. Axis B. Long-horizon role execution.This axis covers five multi-stage role families: store- (23355b0b300f3a88:p13:125:f9c27f3afadc)
2. Axis B. Long-horizon role execution.This axis covers five multi-stage role families: store- front hosting, find-and-escort, multi-stop guiding, visitor watch-and-relay, and multi-point patrol. The protocol measures macro-averaged task success rate (Macro TSR), pass3 [70], and verified information acquisition. Task outcomes are scored against ground-truth world state [44].

## 126 PDF p. 13: 3. Axis C. Concurrent perturbations.This axis adds live mid-task interruptions, goal revisions, (23355b0b300f3a88:p13:126:53eeaac77b30)
3. Axis C. Concurrent perturbations.This axis adds live mid-task interruptions, goal revisions, pause and resume requests, cancellations, and safety probes to Axis B roles. Metrics include modification and cancellation success, stale and conflicting execution rates, median response latency,

## 127 PDF p. 13: 3. Axis C. Concurrent perturbations.This axis adds live mid-task interruptions, goal revisions, (23355b0b300f3a88:p13:127:79814bd48f9d)
and token cost. Observation age is Δtobs =t effect−t capture, the elapsed time between capturing the

## 128 PDF p. 13: 3. Axis C. Concurrent perturbations.This axis adds live mid-task interruptions, goal revisions, (23355b0b300f3a88:p13:128:25a6f5a90fff)
observation used for a decision and the resulting physical effect [20].

## 129 PDF p. 13: 3. Axis C. Concurrent perturbations.This axis adds live mid-task interruptions, goal revisions, (23355b0b300f3a88:p13:129:cfb0256425e3)
Table 7 summarizes the fixed benchmark specification. The blind comparison under this protocol is

## 130 PDF p. 13: 3. Axis C. Concurrent perturbations.This axis adds live mid-task interruptions, goal revisions, (23355b0b300f3a88:p13:130:b7542ca8868a)
planned. 7 Related Work, Roadmap, and Conclusion

## 131 PDF p. 13: 7.1 Related Work (23355b0b300f3a88:p13:131:adb36e868aa4)
7.1 Related Work Modular Architectures and Agentic Runtime Harnesses.Autonomous robotics has long sepa-

## 132 PDF p. 13: 7.1 Related Work (23355b0b300f3a88:p13:132:3903852ec9c6)
rated deliberation, sequencing, and reactive control [11, 18, 42, 45]. Language and multimodal models

## 133 PDF p. 13: 7.1 Related Work (23355b0b300f3a88:p13:133:596b7183a38e)
extend this organization to tasks that require affordance grounding and multimodal planning [3, 4, 15, 27],

## 134 PDF p. 13: 7.1 Related Work (23355b0b300f3a88:p13:134:8dc74902dcbf)
as well as programmatic control [ 28, 29, 33, 54]. Recent work onagentic roboticsdescribes how an

## 135 PDF p. 13: 7.1 Related Work (23355b0b300f3a88:p13:135:b79012d3d951)
embodied System 2 can work with a structured runtime harness [20, 32, 50]. Manipulation studies report

## 136 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:136:49cfd21bdf55)
Table 7:Fixed protocol for the planned non-paused benchmark comparison.The protocol uses three

## 137 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:137:10511fcd0770)
repetitions per scenario and specifies 95% confidence intervals. Axis Scenarios and Controls Metrics and Scoring A. Proactive social interaction 120 scenarios across 11 regimes. At least 30 minimal pairs vary prior dialogue while holding the visual cue fixed. Proactive F1, silence compliance, and annotator

## 138 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:138:84809ff5c1aa)
agreement (κ≥0.7). Outreach is scored from

## 139 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:139:90d66971ea6b)
confirmed playback. B. Long-horizon roles Five multi-stage role families covering hosting, find-and-escort, guiding, watch-and-relay, and patrol. Macro TSR,pass 3, and verified information acquisition. Task outcomes use ground-truth world state. C. Concurrent perturbations Live interruptions, goal revisions, pause and resume requests, cancellations, and safety probes during Axis B roles. Modification and cancellation success, stale and conflicting execution rates, median response latency, observation age, and token cost. gains from adding runtime support around frozen models in Harness VLA, RoboHarness, HarnessWAM,

## 140 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:140:272917a56b76)
Retriever, and X-Harness [21, 26, 32, 74, 75]. Middleware systems such as RoboNeuron and Harness

## 141 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:141:0ecd8786da5c)
Robotic OS expose robot services through common interfaces [22, 64]. AstraBrain-Agent applies these runtime design principles to standing roles in environments that remain active during deliberation and allow people to interact with the robot during execution. Hierarchical Control and Human–Robot Interaction.Vision-language-action and world-action

## 142 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:142:ba4c2fa40f1f)
models study how to translate multimodal observations and instructions into robot actions [7, 30, 46, 49,

## 143 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:143:449cfc755b36)
53]. Hierarchical systems such as Helix, GR00T N1, Hi Robot, and Gemini Robotics separate semantic

## 144 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:144:573200cff506)
reasoning from higher-rate motor control [17, 19, 47, 52]. Real-time action chunking addresses delays

## 145 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:145:77f6f7159972)
in generating successive control commands [6]. MIRA, MistyPilot, and M2HRI study different aspects of live interaction and social coordina-

## 146 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:146:6d630f5b669d)
tion [25, 36, 58]. TEACh, PARTNR, PRISM, and ProAct-75 evaluate complementary aspects of dialogue,

## 147 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:147:7c9dd3a1d05d)
collaboration, and proactive intervention [ 9, 35, 48, 78]. AstraBrain-Agent addresses coordination

## 148 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:148:9af17654b6dd)
between live multimodal interaction and asynchronous role orchestration through revocable output leases, checks for stale decisions, and fault isolation. Embodied Memory, Monitoring, and Safety.Prior work represents task-relevant context through scene graphs, preference summaries, and memory for embodied question answering [43, 51, 60]. MEM- ORA, Mimir, Robo-Cortex, MessyMem, EMem-Bench, and RoboMME study memory and grounding

## 149 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:149:1c727602edbd)
over longer periods of operation [5, 8, 12, 34, 62, 72]. For a standing role, stored observations also need

## 150 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:150:408ebfa1c225)
explicit rules for when they expire or cease to support a decision. Work on runtime monitoring and recovery studies how physical agents detect execution errors,

## 151 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:151:322348fc958a)
verify outcomes, and recover from failures [ 2, 16, 23, 37, 44, 76]. Safety studies examine risks such

## 152 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:152:68be46c86491)
as collisions under live timing constraints and discrepancies between verbal refusals and physical

## 153 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:153:4867b55d0079)
actions [39, 55, 63, 68, 71, 73]. Long-horizon digital-agent evaluations also examine reliability across

## 154 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:154:f32a7380f67f)
extended tasks and repeated trials [31, 70]. Skill and Harness Improvement.Voyager, Eureka, and GEPA explore how execution feedback can guide updates to skills, rewards, or prompts [1, 41, 56]. Related work studies updates to skills and runtime harnesses for physical agents, including SkillOpt, RoboRSI, ENPIRE, ASPIRE, Zetta, RegenHarness,

## 155 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:155:8999080822a3)
DynaHarness, and RoboLineage [13, 14, 38, 40, 57, 59, 61, 66]. AstraBrain-Agent provides item-level

## 156 PDF p. 14: 7.1 Related Work (23355b0b300f3a88:p14:156:cbdfe59ac2d7)
provenance, replay of retained inputs, and role-specific regression tests that can support future gated updates.

## 157 PDF p. 15: 7.2 Offline Compilation, Live Deliberation, and Current Limitations (23355b0b300f3a88:p15:157:6c3def8b9721)
7.2 Offline Compilation, Live Deliberation, and Current Limitations X-Harness compiles routine VLM reasoning into closed-loop control code for tabletop manipulation, reducing the need for online inference in the compiled control path [ 32]. Human-facing standing roles must also accommodate spontaneous questions, goal revisions, refusals, and exchanges involving multiple people while execution continues. In AstraBrain-Agent, the runtime evaluates output leases, capability scopes, and admission checks outside model inference. Individual capabilities can invoke models when needed. System 1 handles live interaction and safety stops, and System 2 deliberates in response to relevant events. We note four current limitations of the system:

## 158 PDF p. 15: 1. Hardware actuation.Kinematic walking and arm handover were tested in MuJoCo. Velocity- (23355b0b300f3a88:p15:158:e1a14a08a1e1)
1. Hardware actuation.Kinematic walking and arm handover were tested in MuJoCo. Velocity- controlled locomotion and dexterous manipulation on physical platforms require low-level con- trollers that implement the existing capability contracts.

## 159 PDF p. 15: 2. Multi-speaker attribution.The current system associates faces with people over short time (23355b0b300f3a88:p15:159:3d425042b00f)
2. Multi-speaker attribution.The current system associates faces with people over short time windows. Speaker attribution in dense crowds remains a limitation. Acoustic speaker diarization is a possible extension.

## 160 PDF p. 15: 3. Task-cancellation forwarding.In some trials, System 1 verbally acknowledged a task-cancellation (23355b0b300f3a88:p15:160:2be242232558)
3. Task-cancellation forwarding.In some trials, System 1 verbally acknowledged a task-cancellation request without forwarding it to System 2. The transcript watchdog detects this pattern and wakes System 2 to handle the request.

## 161 PDF p. 15: 4. Comparative evaluation and sim-to-real transfer.The full three-axis ReAct comparison is (23355b0b300f3a88:p15:161:2289d6ba0d99)
4. Comparative evaluation and sim-to-real transfer.The full three-axis ReAct comparison is planned under the fixed simulation protocol in Section 6.4. Paired runs on physical robots are also needed to determine whether the relative rankings in simulation transfer to hardware.

## 162 PDF p. 15: 7.3 Roadmap for Mobile Manipulation and Gated Physical Self-Improvement (23355b0b300f3a88:p15:162:e0ee141a02f6)
7.3 Roadmap for Mobile Manipulation and Gated Physical Self-Improvement The roadmap uses the five runtime invariants as design constraints across three phases.

## 163 PDF p. 15: 1. Phase 1. Live interaction and standing roles.This work implements fault-isolated dual-rate (23355b0b300f3a88:p15:163:dd53ac7daaef)
1. Phase 1. Live interaction and standing roles.This work implements fault-isolated dual-rate orchestration, bounded event-sourced Context OS, revocable output leases, and declarative Task Skills. It reports edge stress tests, foreground latency measurements, and controlled ablations. It also specifies the protocol for the planned non-paused comparison.

## 164 PDF p. 15: 2. Phase 2. Mobile manipulation.This phase would integrate VLA policies for grasping, pick-and- (23355b0b300f3a88:p15:164:325db40193e9)
2. Phase 2. Mobile manipulation.This phase would integrate VLA policies for grasping, pick-and- place, and handover, along with expressive motion generation on dual-arm platforms. Proposed Evidence Bundleswould extend physical-effect confirmation beyond audio playback to contact-rich actions. Candidate signals include tactile readings, gripper width, and visual evidence of a successful grasp.

## 165 PDF p. 15: 3. Phase 3. Gated physical recursive self-improvement (RSI).A deployed agent can be represented (23355b0b300f3a88:p15:165:8143ab7eefb4)
3. Phase 3. Gated physical recursive self-improvement (RSI).A deployed agent can be represented

## 166 PDF p. 15: 3. Phase 3. Gated physical recursive self-improvement (RSI).A deployed agent can be represented (23355b0b300f3a88:p15:166:5f25cf23611e)
asAt =(θ,H t), whereθ denotes frozen model weights andHt denotes editable harness configuration.

## 167 PDF p. 15: 3. Phase 3. Gated physical recursive self-improvement (RSI).A deployed agent can be represented (23355b0b300f3a88:p15:167:728a528eacc7)
This configuration includes declarative task guidance, foreground directives, and Context OS selection policies. Diagnostic events and replay of retained inputs would inform candidate updates [1, 57, 59, 66]. Before promotion, a candidate would have to satisfy the existing scope guardrails, pass the role’s regression tests, and meet the criteria for comparison with the deployed configuration.

## 168 PDF p. 15: 7.4 Conclusion (23355b0b300f3a88:p15:168:151012565b90)
7.4 Conclusion Standing roles require robots to keep interacting while people revise requests and the environment changes during deliberation. AstraBrain-Agent addresses these demands with a fault-isolated dual-rate runtime. It combines bounded event-sourced context, revocable output leases, checks for stale decisions, and declarative skills with runtime-enforced guardrails.

## 169 PDF p. 16: 7.4 Conclusion (23355b0b300f3a88:p16:169:b1be63328442)
On Jetson Orin, the bounded Context OS configuration reduced end-of-run memory use under the accelerated 8 h workload and recorded zero dropped events during the 2 h real-time run. In the matched live ET1 simulation comparison, the active-role condition had lower observed foreground p50 and p90 latency than the idle condition. Real-robot replay and scripted ablations showed how retaining self-action provenance and providing task guidance affected behavior in the tested scenarios. The fixed benchmark protocol provides a basis for a larger comparative evaluation. Mobile manipulation and gated physical self-improvement are planned extensions of the runtime.
