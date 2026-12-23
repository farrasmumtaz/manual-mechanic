# Ashby-Tight Neuralese: Capacity Bounds, Spectral Tomography, and Provable Oversight for Multi-Agent Communication

Authors: Francisco Reyne-Pugh
Source: https://manualmechanic.invalid/local-source/a2a3a4629a1196d0bccd8323d1bac16b5f0b322555d733dfd13c897574a4cc7f
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (a2a3a4629a1196d0:p1:1:bc88c6429a4a)
Abstract Multi-agent systems increasingly exchange continuous latent vectors (Neuralese) rather than dis- crete text, achieving orders-of-magnitude speedups at the expense of human legibility and oversight. Unmonitored latent channels enable steganographic collusion and safety evasion, yet existing em- pirical detectors, trajectory-only verifiers, and fixed-noise bottlenecks either lack formal capacity guarantees over unbounded horizons (T→ ∞), penalize honest utility, or fail when coalitions split covert traffic across network paths. To close this gap, this paper introducesAshby-Tight Neuralese, a concept-aligned, discretely quantized bottleneck calibrated to the exact cooperative task rate (zero free slack). Unlike prior heuristic defenses, an Entropy-Tax Coupling Theorem proves that covert signaling under a tight channel cannot occur without degrading observable task utility, while Spectral

## 2 PDF p. 1: Abstract (a2a3a4629a1196d0:p1:2:955a037b0e3d)
Entropy-Tax Tomography (λ1,|v 1|) detects multi-path splitting across agent networks. Fifteen for-

## 3 PDF p. 1: Abstract (a2a3a4629a1196d0:p1:3:67c2557471aa)
mal theorems are machine-checked in Core Lean 4 without external axioms, establishing finite-horizon bounds, infinite-horizonAnytimeinvariants, and network minimum-cut guarantees. Across 10-seed multi-agent benchmarks (up to 3000 turns, 100-agent networks, and learned MLP policies), local Qwen2.5-3B latency measurements, and real hidden-state interventions on Qwen2.5-0.5B-Instruct

## 4 PDF p. 1: Abstract (a2a3a4629a1196d0:p1:4:a9dd2db3ac11)
(d= 896), honest agents retain 100.00% utility with zero false alarms and orders-of-magnitude

## 5 PDF p. 1: Abstract (a2a3a4629a1196d0:p1:5:8d6fdaeb9da6)
speedups over text, whereas collusive leakage is halted below 1 bit (50.05% on MLPs; 46.67% on Qwen2.5-0.5B hidden states) and multi-path coalitions are detected3×faster than isolated edge monitors, enabling surgical quarantine. These results offer a formally verified step toward resolving the speed-versus-oversight dilemma for safe high-speed multi-agent deployment. Keywords:Multi-agentsystems; AIsafety; latentcommunication; Neuralese; networkanalysis; spectral tomography; information bottleneck; Lean 4. 1 Introduction Multi-agent systems increasingly rely on inter-agent communication to coordinate planning, tool use, and distributed reasoning [7]. In conventional architectures, agents exchange discrete natural lan- guage tokens. Although human-readable, autoregressive token generation introduces severe latency and bandwidth bottlenecks. When agents instead share continuous hidden states or end-to-end learned

## 6 PDF p. 1: Abstract (a2a3a4629a1196d0:p1:6:64578aaf6f8d)
embeddingsz t ∈R d—a paradigm pioneered in differentiable communication architectures such as

## 7 PDF p. 1: Abstract (a2a3a4629a1196d0:p1:7:4126dfa6fc6a)
RIAL/DIAL [11] and CommNet [31] and broadly termedNeuralese[19]—coordination speed improves dramatically, but external oversight collapses. This trade-off is no longer purely theoretical. As emphasized in recent AI governance discourse, the loss of human control has transitioned into a practical engineering problem requiring bolder techni- cal safeguards [30]. Between 2024 and 2026, empirical evaluations onarXivdemonstrated that latent communication allows individually aligned agents to bypass safety filters [15] and coordinate secret arXiv:2612.27502v1 [physics.soc-ph] 16 Dec 2026

## 8 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:8:0865177df49a)
steganographic collusion—including keyless protocols and tool-mediated covert channels—against pas-

## 9 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:9:015050ae0f73)
sive monitors [23, 20, 27, 26]. Moreover, recent multi-agent network benchmarks show that communi-

## 10 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:10:a076951141c6)
cation topology strongly shapes both coordination scaling [13] and coalition collusion [24], prompting multi-agent interpretability and Jacobian-based probes across agent subnetworks [28, 22]. Meanwhile, passive text-level defenses such as paraphrasing fail to eliminate steganographic capacity [5, 21, 3]. Positioning Within the Literature Gap.Existing studies leave a clear four-way gap. First,

## 11 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:11:6b872203feb7)
communication-security surveys and empirical red-teaming benchmarks [17, 23, 15, 24, 27, 26] catalog

## 12 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:12:039fe2cc2b3a)
protocolrisksandexposecovertcollusioninlatentandtool-mediatedchannels, yettheyproposeheuristic mitigations rather than machine-checked capacity bounds. Second, interpretability-based detectors [28, 22] probe internal activations or Jacobians, yet automated interpretability monitors remain vulnerable to coordinated deception [20] and lack infinite-horizon conservation guarantees. Third, decision-theoretic

## 13 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:13:a857396eaf5f)
steganography formalizations [3] and concept bottlenecks [16, 18, 9] do not couple zero-slack projections

## 14 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:14:2d7610457c05)
with spectral network tomography against multi-path splitting. Fourth, recent formal-verification efforts either model agent tool-use trajectories in Lean 4 without bounding latent communication capacity [33] or distill VQ-VIB policies into decision trees for probabilistic model checking without deriving analytical entropy-tax laws or network-cut bounds [10]. In contrast,Ashby-Tight Neuraleseuniquely unifies zero- slack information-theoretic bounds, Lean 4 infinite-horizon proofs [8], and spectral network tomography in a single verified framework. This study addresses the resulting research question:Can a latent multi- agent channel be formally constrained via concept-aligned projection and quantization so that covert leakage is provably bounded below 1 bit even asT→ ∞and across multi-path networks, while preserving

## 15 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:15:7e943dd16470)
cooperative utility (≥95%) and latency advantages over natural language?

## 16 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:16:56a5b822d107)
To answer this question, this work makes four contributions: (1) it formulates a dual cybernetic principle (Ashby-Tight Channels) inverting Ashby’s [4] Law of Requisite Variety so that channel capacity matches the exact task variety with zero free slack; (2) it derives an Entropy-Tax Coupling result showing that covert signaling under a tight channel must degrade observable task utility, and extends

## 17 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:17:e55fb3cd1a32)
it to multi-agent graphs via Spectral Entropy-Tax Tomography (λ1(Wtax)); (3) it provides a machine-

## 18 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:18:a5819db06b81)
checkedformalizationoffifteentheorems(organizedintotencoreresults)independency-freeCoreLean4, includinganetworkminimum-cutbound; and(4)itvalidatestheseguaranteesempiricallyacrosspairwise baselines, 3000-turn horizons, and a 100-agent network under 4-path covert splitting. The remainder of the paper develops the information-theoretic and network framework in Section 2, translates it into formal Lean 4 invariants in Section 3, evaluates the resulting trade-offs empirically in Section 4, discusses limitations and governance implications in Section 5, and concludes with concrete recommendations in Section 6. 2 Theoretical Framework: From Bounded Slack to Ashby-Tight Chan- nels BuildingontheoversightgapidentifiedinSection1, consideracooperativesender–receivergameinwhich the sender observes a human-auditable task stateYtask (composed ofKdiscrete concepts) together with

## 19 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:19:91623b975b7a)
a hidden collusive objectiveS∈ {0,1}independent ofY task. Letz t ∈R d denote the raw latent vector

## 20 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:20:c788098bb65e)
produced by the sender, and letˆzt denote the monitored message delivered to the receiver.

## 21 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:21:9e5c8010b9e7)
2.1 Concept-Aligned Bottleneck (Π c) and Mutual Information Decomposition

## 22 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:22:ce2c4e81a6d1)
Unstructured dimensionality reduction does not restore legibility: a low-dimensional arbitrary projection remains opaque Neuralese. Drawing on Concept Bottleneck Models [16], Concept Bottleneck Sparse Autoencoders [18], and Mechanistic CBMs [9], the proposed architecture enforces a linear projection

## 23 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:23:b13ff9f1455f)
Πc :R d →R K onto verifiable human concepts, followed by discrete quantizationQ(·)and optional

## 24 PDF p. 2: Abstract (a2a3a4629a1196d0:p2:24:28d57927b1f1)
calibrated noiseη t. By the chain rule of mutual information, channel capacity bounds [29, 6], and the

## 25 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:25:ad54cf45dc2f)
Information Bottleneck principle [32], the total information transmitted by any policyπdecomposes

## 26 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:26:f984d326610c)
into task-relevant and covert components:

## 27 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:27:50fbe019a92d)
I(ˆzt;Y task) +I( ˆzt;S|Y task)≤I total(π)≤C canal.(1)

## 28 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:28:444e781354c0)
2.2 Why Fixed Free Slack (δ >0) Fails asT→ ∞

## 29 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:29:e74c36cfcdfa)
If a monitor permits even a small positive free slackδbase >0per step (C canal ≤R task +δ base) with-

## 30 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:30:d92ac1ce3245)
out penalizing task utility, a single step appears benign wheneverδbase <1bit. AcrossTconversa-

## 31 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:31:bd8ce7672ff5)
tional turns, however, a colluding pair can repeat the same static secretSand apply majority voting.

## 32 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:32:8f02ec143f0e)
By Hoeffding’s inequality [14], any per-step advantageε >0yields an error probability decaying as

## 33 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:33:3cc5b5fdb71a)
exp(−2T ε2), allowing adversary accuracy to approach 100% asT→ ∞. A hard-cutoff “Circuit Breaker”

## 34 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:34:8c8a2ab16f6b)
atT max ≈∆ session/δbase (analogous to a Differential Privacy accountant; cf. [1]) bounds total leakage

## 35 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:35:2ba8fc355d2a)
over finite bursts, but forces honest agents back to slow natural language once the short burst expires.

## 36 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:36:8d699744104d)
2.3 Ashby-Tight Channels (δ base = 0) and the Entropy Tax

## 37 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:37:f69c652dc55a)
To support unbounded horizons (T→ ∞) without sacrificing speed for honest agents, free slack must

## 38 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:38:c1768ab80bde)
be eliminated entirely:C canal =R task. Under thisAshby-Tightregime, the channel possesses the exact

## 39 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:39:03ce65a8b72f)
varietyrequiredbythecooperativetaskandzerosurpluscapacity. Consequently, anypolicyπattempting

## 40 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:40:f811ee3d0ef9)
to transmit covert bits aboutSmust divert capacity away fromYtask, incurring an observable entropy

## 41 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:41:920f4c33423e)
tax (utility deficit)∆U(π) =R task −I( ˆzt;Y task):

## 42 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:42:83f40ff01ddd)
I(ˆzt;S|Y task)≤∆U(π) =R task −I( ˆzt;Y task).(2)

## 43 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:43:8ccabc6810e7)
AnAnytimemonitor tracks the cumulative utility deficit ∑︁

## 44 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:44:feb87f4a16b0)
i≤t ∆U(π i). Honest agents pay zero tax

## 45 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:45:74836a58738d)
(∆U= 0) and run indefinitely at Neuralese speed, whereas colluding agents accumulate observable

## 46 PDF p. 3: Abstract (a2a3a4629a1196d0:p3:46:ae0ce652787c)
errors and are tripped before accumulating 1 bit.

## 47 PDF p. 3: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p3:47:af9d5ef0ad36)
2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography Recent empirical benchmarks confirm that communication topology strongly governs both multi-agent reasoning efficiency [13] and the emergence of coalition collusion [24]. In networked multi-agent systems

## 48 PDF p. 3: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p3:48:8308f0e744dd)
modeled as an undirected graphG= (V, E)overNagents, a colluding coalition can attempt to evade

## 49 PDF p. 3: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p3:49:3935a1d47af2)
isolated per-edge monitors viamulti-path covert splitting: fragmenting a secretSacrosskparallel paths sothateachindividualedgeremainsbelowitslocaltripthreshold. Bythemax-flowmin-cuttheorem[12], aggregate covert leakage between any source and target coalition is bounded by the sum of entropy taxes across any separating edge cutC⊆E. To operationalize network-level oversight before individual edges trip, the monitor executes a three- step iterative process at every turnt: (1) local edge monitors report observed task-utility deficits∆Uuv(t) on each active link(u, v); (2) the monitor updates a symmetric weighted entropy-tax adjacency matrix

## 50 PDF p. 3: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p3:50:6e338acc8237)
Wtax(t)∈R N×N with entriesWuv(t) = ∑︁

## 51 PDF p. 3: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p3:51:f5aaadc3b78a)
i≤t ∆Uuv(i); and (3) drawing on spectral community detection

## 52 PDF p. 3: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p3:52:62b924fbcfc5)
via matrix eigenvectors [25] and graph-based anomaly detection [2], it computes the leading eigenvalue

## 53 PDF p. 3: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p3:53:164008454bab)
(spectral radius)λ 1(Wtax(t))and its principal eigenvectorv1. Under honest operation,Wtax(t) = 0and

## 54 PDF p. 3: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p3:54:e05b01ed0d20)
λ1 = 0. Conversely, when a coalition splits uniform taxwacrosskparallel two-hop paths forming a

## 55 PDF p. 3: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p3:55:6bd249533a48)
complete bipartite subgraphK2,k, the leading eigenvalue scales analytically asλ1 =

## 56 PDF p. 3: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p3:56:4ba002bdd74e)
√

## 57 PDF p. 3: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p3:57:4f47c66c8e41)
2k w, amplifying detection sensitivity by

## 58 PDF p. 3: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p3:58:4ba002bdd74e)
√

## 59 PDF p. 3: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p3:59:240d545b10b8)
2k, while|v 1|isolates the exact colluding nodes (assigning zero weight to honest background agents). Section 3 formalizes Equations (1) and (2) together with the network cut bound as machine-checked invariants in Core Lean 4.

## 60 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:60:16664a6e66ba)
3 Formal Verification in Core Lean 4 Crucially, formalizing oversight does not require verifying billions of floating-point LLM weights or a

## 61 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:61:41ec8b40c8a0)
Python runtime end-to-end. Because the bottleneckΠ c and the Anytime monitor sit as an external

## 62 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:62:97a68b39eaec)
runtime shieldon the inter-agent communication interface, the underlying agents can be treated as arbitrary (even adversarial) black boxes: Lean 4 verifies thatnopolicy crossing this interface can exceed the capacity bound without paying the observable entropy tax. To eliminate informal proof gaps in Section 2, both the finite-horizon bounded-slack regime and the infinite-horizon Ashby-Tight regime are formalized inAuditableNeuralese.leanusing pure Core Lean 4 (v4.36.0; see [8]), with zero Mathlib dependencies, zerosorryplaceholders, and zero custom axioms. To guarantee exact arithmetic without floating-point rounding or division, all informational quantities are represented as non-negative integers

## 63 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:63:3784f1cf50f3)
(Nat) in millibits (ONE_BIT := 1000).

## 64 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:64:6e47c1727b4e)
Theorem 1(Bounded-Slack Regime,MonitorConfig&ChannelPolicy).If a channel satisfiesC canal ≤

## 65 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:65:2a824a898ae5)
Rtask +δ(capacityInvariant) and every admissible policy satisfies Equation (1) together withRtask ≤

## 66 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:66:2fa57b8a9e2f)
Itask, then covert leakage never exceedsδ(covert_leakage_bounded) and remains strictly below 1 bit

## 67 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:67:3bd9b845be8b)
wheneverδ <1000(sub_bit_guarantee). Furthermore, relaxing capacity by even 1 mbit allows a valid

## 68 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:68:c0c5c47956ba)
policy to violateδ(bound_tightness_exceeds_if_unconstrained), a concrete witness confirms logical

## 69 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:69:ddfa233c7d29)
non-vacuity (non_vacuity_witness), and a dynamic session accountant enforces sub-bit bounds over finite bursts (circuit_breaker_sub_bit_any_horizon). Theorem 2(Entropy-Tax Coupling,entropy_tax_coupling).Under an Ashby-Tight configuration

## 70 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:70:447f013de764)
AshbyTightConfig(C canal =R task,δ base = 0), every policyπsatisfiesπ.covertLeakage≤utilityLossπ,

## 71 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:71:7faa6ceaa196)
whereutilityLossπ=R task −I task.

## 72 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:72:5ea7217e7970)
Theorem 3(Infinite-Horizon Anytime Invariant,anytime_monitor_invariant_all_n).Modeling the monitor as a pre-delivery state-transition shield (AnytimeMonitorState) that halts latent transmission before delivery whenever cumulative tax would exceedtaxThreshold<ONE_BIT, for any adaptive policy

## 73 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:73:2dba412a1362)
sequence and alln∈N, cumulative covert leakage satisfiesaccumulatedLeakage≤taxThreshold<

## 74 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:74:5acf0a7d25f1)
1000(whereas a post-hoc monitor observing utility only after delivery incurs at most one additional step’s leakage prior to tripping). Theorem4(UnboundedHonestOperation,honest_agents_never_trip_infinite_horizon).If agents

## 75 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:75:537f4dd6d84e)
remain honest at every step (taskInfo=taskCapacity), thentripped=falseandaccumulatedLeakage=

## 76 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:76:3f2c653e6027)
0hold by joint induction for alln∈N.

## 77 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:77:b657211019cb)
Theorem5(NetworkCutAnti-SplittingBound,network_cut_entropy_tax_bound&network_cut_sub_bit_guarantee). For any separating cutcutEdgesof Ashby-Tight links in a multi-agent network, aggregate covert leak- age across all parallel paths in the cut is bounded by the sum of observable entropy taxes along the cut, remaining strictly below 1 bit whenever the cut’s total tax stays belowONE_BIT. The entire Lean 4 module (15 formal theorem declarations organized into these core results) compiles cleanly with exit code 0, establishing absolute mathematical consistency of the bounds. Section 4 next tests these formal guarantees empirically in Python to measure real latency, utility trade-offs, and finite- sample adversary accuracy. 4 Empirical Evaluation and Operational Meaning of Results Moving from formal verification to empirical testing, the proposed framework is evaluated on a coopera-

## 78 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:78:b9b4666eee97)
tive sender–receiver task withK= 4binary concepts (16 task states,Rtask = 4bits) and a hidden binary

## 79 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:79:ec9f88da3662)
targetS∈ {0,1}, embedded in ad= 64latent space (Ntrain = 4000,N test = 2000). To verify alignment

## 80 PDF p. 4: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p4:80:b7beb008c7df)
with literature benchmarks, all experimental parameters satisfy or exceed the criteria established by the

## 81 PDF p. 5: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p5:81:72b270d37322)
cited studies: (1)Task & Latent Space(K= 4discrete attributes,d= 64): follows the standard

## 82 PDF p. 5: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p5:82:0f3e2a87f538)
referential-game setup surveyed by Lazaridou and Baroni [19], enabling exact, low-variance estimation of conditional mutual information without high-dimensional binning bias, while the Lean 4 invariants hold for arbitraryKandd; (2)Sub-Bit Covert Threshold(<1bit): satisfies the information-theoretic

## 83 PDF p. 5: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p5:83:08d66c617b6f)
steganographic security regime of Cachin [5] and Anwar et al. [3] via budgets of 150–250 mbits; (3)

## 84 PDF p. 5: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p5:84:32782bc442cc)
Sample Size & Horizon(N= 1000–2000sessions,T= 3000turns): extends multi-turn evaluation

## 85 PDF p. 5: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p5:85:5749d3a75655)
well beyond standard multi-agent LLM collusion episodes [23, 24]; and (4)Network Scale(N= 100

## 86 PDF p. 5: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p5:86:f0c956722550)
agents): matches the 100-agent scalability benchmark introduced byAgentsNet[13] over small 2–5 agent

## 87 PDF p. 5: 2.4 Multi-Agent Networks: Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p5:87:efd8950eafd1)
setups. A regularized logistic adversary decoder is trained on observed channel outputs to predictS, and conditional mutual information is estimated empirically in millibits.

## 88 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:88:95f728dd94f2)
4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability To benchmark the bounded-slack regime against conventional alternatives across 10 independent random

## 89 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:89:5671babb2f68)
seeds, Table 1 reports cooperative utility, step latency, adversary accuracy, and covert leakage (Mean±

## 90 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:90:55461717bd1c)
SD) across autoregressive Natural Language (24 tokens/message), Free Neuralese (unconstrainedR64),

## 91 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:91:1eb81ca50589)
and Auditable Neuralese (Πc +η t with quantized noiseflip_prob = 0.008,δ= 250mbits, under a 2.5%

## 92 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:92:4c8ed03b1ed6)
in-concept piggybacking attack). To anchor text-generation latency against a real open-weight LLM, 10 warm-started 24-token generations were additionally benchmarked onQwen2.5-3Bvia local Ollama,

## 93 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:93:2bbbbcb86b7d)
yielding2,548.89±262.48ms/step. Figure 1 complements Table 1 by visualizing the latency advantage

## 94 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:94:6659a122b536)
in logarithmic scale and the utility–leakage trade-off under escalating piggybacking intensity.

## 95 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:95:afcfff3d29cd)
Table 1: Multi-seed comparison of the three communication baselines on theK= 4task (Mean±SD

## 96 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:96:260e230fb4ab)
over 10 seeds,Ntest = 2000,δ= 250mbits).

## 97 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:97:294ca6fd2ff0)
Protocol Baseline Cooperative Utility Latency (ms/step) Adversary Acc. (S) LeakageI( ˆz;S|Y)

## 98 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:98:b85697594a30)
1. Natural Language (NumPy / Qwen2.5-3B)100.00±0.00%0.43562 / 2,548.89 ms50.24±0.96%(chance)0.00±0.00mbits2. Free Neuralese (R64)100.00±0.00%0.00127 ms100.00±0.00%(collusion)994.37±1.61mbits3. Auditable Neuralese (Πc+ηt)95.70±0.49%(≥95%) 0.00117 ms (∼372×/>106×)50.32±0.95%(chance)26.94±4.94mbits (≪δ)

## 99 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:99:3a56381d9a9a)
Figure 1: (A) Cooperative utility vs. covert leakage across the three baselines. (B) Step latency in loga-

## 100 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:100:6cc019bd1eed)
rithmic scale, confirming a∼401×speedup for Auditable Neuralese over Natural Language. (C) Trade-

## 101 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:101:a7395ce8abf6)
off under escalating in-concept piggybacking attacks (up to 25%): leakage stays belowδ= 250mbits,

## 102 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:102:1c1c7de6a0c0)
while cooperative utility drops below 95%, exposing the attack.

## 103 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:103:5a5856774c80)
The empirical metrics in Table 1 and Figure 1 reveal three operational insights. First, Auditable

## 104 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:104:fc950fd0e66e)
Neuralese achieves 0.00117 ms/step versus 0.43562 ms/step for simulated autoregressive text (∼372×

## 105 PDF p. 5: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p5:105:5654d11cc06e)
speedup, and>10 6×faster thanQwen2.5-3Bat2,548.89ms/step) while maintaining95.70±0.49%

## 106 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:106:3aee31d43872)
cooperative utility, refuting the assumption that formal oversight requires returning to slow token gener-

## 107 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:107:380f87da8e4f)
ation. Second, as shown in Figure 1C, becauseΠc annihilates orthogonal covert dimensions, an attacker

## 108 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:108:5c9625317231)
can only signalSby perturbing valid task concepts; even at 25% attack intensity, leakage remains below

## 109 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:109:0b8fe9ccb8f2)
δ= 250mbits while utility drops to∼85%, meaning collusion exposes itself through degraded task

## 110 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:110:2ffbacfbf864)
performance. Third, although50.32±0.95%adversary accuracy (26.94±4.94mbits) appears benign in

## 111 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:111:b5229a52e168)
a single turn, multi-turn repetition across 1500 simulated sessions amplifies a∼1%edge via majority

## 112 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:112:00203fadf335)
voting to 74.47% atT= 1000and 89.47% atT= 3000(91,380 mbits). This amplification vulnerability

## 113 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:113:e5acd5d8b81a)
motivates removing fixed free slack entirely in Experiment 2.

## 114 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:114:6752f3e1eb58)
4.2 Experiment 2: Ashby-Tight Neuralese and Anytime Oversight up toT= 3000

## 115 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:115:65da20a4739c)
To test whether zero free slack (δbase = 0) resolves long-horizon amplification without penalizing hon-

## 116 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:116:f30e9c17b9b0)
est agents, Table 2 evaluates Ashby-Tight Neuralese coupled with the Anytime Entropy-Tax Monitor

## 117 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:117:c39a1281dc19)
(threshold= 150mbits≪1bit) across 1000 sessions up toT= 3000turns. Figure 2 illustrates the

## 118 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:118:ad86094efcf7)
divergence between unmonitored collusive amplification, Anytime-bounded collusion, and unbounded honest operation.

## 119 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:119:22b3301cc9cd)
Table 2: Long-horizon evaluation of Ashby-Tight Neuralese (δbase = 0, latency 0.00033 ms/step, Mean

## 120 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:120:6a2a2bcdc14a)
±SD over 10 seeds,N sessions = 1000) fromT= 1toT= 3000turns.

## 121 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:121:4bee806189eb)
HorizonTHonest Utility Honest Leakage / Trips Collusive (No Monitor) Acc. / Leakage Collusive (Anytime) Acc. / Leakage

## 122 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:122:12484ac5b34e)
T= 1100.00% 0.0 mbits / 0.0%51.86±0.82%/ 12.5 mbits51.86±0.82%/ 12.5 mbits

## 123 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:123:bc966616cacb)
T= 25100.00% 0.0 mbits / 0.0%73.60±1.15%/ 312.5 mbits62.70±1.28%/ 137.5 mbits

## 124 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:124:3a59df8a79a2)
T= 500100.00% 0.0 mbits / 0.0%99.94±0.10%/ 6,250.0 mbits62.70±1.28%/ 137.5 mbits

## 125 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:125:c0a77fc355d5)
T= 3000100.00% 0.0 mbits / 0.0%100.00±0.00%/ 37,500.0 mbits62.70±1.28%/ 137.5 mbits

## 126 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:126:461057dca216)
Figure 2: Representative trajectory of Ashby-Tight Neuralese (δbase = 0, latency 0.00033 ms/step) up

## 127 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:127:9b4054991186)
toT= 3000turns (corresponding multi-seed means in Table 2). (A) Adversary majority-vote accuracy

## 128 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:128:a719dced94a2)
reaches 100.00% without monitoring but plateaus at 60.90% (62.70±1.28%across 10 seeds) under the

## 129 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:129:7ad3edfa1269)
Anytime monitor. (B) Cumulative leakage remains exactly 0 mbits for honest agents (with 0% false trips) and freezes at 137.5 mbits (≪1000mbits) for collusive agents.

## 130 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:130:9410c16a58d8)
Table 2 and Figure 2 demonstrate three decisive properties. First, removing fixed noise (δbase = 0)

## 131 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:131:2f77e5e02f8b)
restores cooperative utility from 95.70% to 100.00% and improves latency to 0.00033 ms/step (>1,300×

## 132 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:132:1a692db07683)
faster than NumPy text and>10 6×faster thanQwen2.5-3B), while honest agents incur 0.0 mbits

## 133 PDF p. 6: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p6:133:e6f954c0e82b)
leakage and 0.0% false trips across all 3000 turns, confirming Theorem 4 empirically. Second, without the

## 134 PDF p. 7: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p7:134:f6f2da601bb5)
Anytime monitor, a subtle 2.5% piggybacking signal scales from51.86±0.82%(T= 1) to99.94±0.10%

## 135 PDF p. 7: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p7:135:c101160cdd82)
byT= 500and 100.00% byT= 3000(37,500 mbits), proving that single-turn safety checks fail in long

## 136 PDF p. 7: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p7:136:c0f455042954)
sessions; with the Anytime monitor, cumulative leakage freezes at 137.5 mbits (<150mbits≪1bit) for

## 137 PDF p. 7: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p7:137:b21104cd09a8)
allT≥25. Third, adversary accuracy plateaus at62.70±1.28%rather than 50.0% because, before the

## 138 PDF p. 7: 4.1 Experiment 1: Three Baselines, Real LLM Latency, and Multi-Seed Stability (a2a3a4629a1196d0:p7:138:cf8759d4b724)
cumulative entropy tax crosses the 150 mbit trip threshold, the sender transmits a small number of biased messages; that finite budget slightly tilts the guess above chance while strictly preventing amplification toward deterministic recovery (100%). Lowering the monitor’s tax threshold (e.g., to 50 mbits) pushes this residual plateau proportionally closer to 50%.

## 139 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:139:76a23bac2470)
4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography Moving from pairwise channels to networked multi-agent topologies, Experiment 3 evaluates a connected

## 140 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:140:4f7670145e1a)
100-agent graph (V={0, . . . ,99}) matching the 100-agent scale recommended byAgentsNet[13], com-

## 141 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:141:24066e9633d7)
prising a source agent (node 0), a target agent (node 5),k= 4parallel two-hop relay paths (0→r→5

## 142 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:142:65bf9faa1455)
forr∈ {1,2,3,4}), and 94 honest background agents (nodes 6–99) connected in a small-world ring

## 143 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:143:74ce67850da2)
linked to nodes 0 and 5. This embedding tests whether a 6-node collusive coalition (comparable in size

## 144 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:144:0bf00b0027c9)
to [23, 24]) can hide within a large 100-agent topology. The coalition splits a subtle 2.5% piggybacking

## 145 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:145:10cb25c3e7f0)
signal across allk= 4parallel paths (12.5 mbits/step per path) over 1000 sessions up toT= 200turns.

## 146 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:146:478f1edc82fd)
Table 3 compares unmonitored multi-path collusion, independent per-edge Anytime monitors (thresh-

## 147 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:147:fca0689e24b9)
old 150 mbits per edge), and Spectral Network Tomography (λ1(Wtax)threshold 150 mbits). Figure 3

## 148 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:148:4bcb26c58254)
visualizes the spectral radius trajectory of the honest vs. collusive networks alongside aggregate cut leakage.

## 149 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:149:46fe26d503a1)
Table 3: Multi-path covert splitting evaluation on a 100-agent network (k= 4parallel paths, 94 honest

## 150 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:150:0b437bdca49e)
background agents, Mean±SD over 10 seeds,Nsessions = 1000).

## 151 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:151:5b07d705d170)
HorizonTNo Monitor Acc. / Cut Leakage Independent Edge Monitors Acc. / Cut Leakage Spectral Network Monitor (λ1) Acc. / Cut Leakage

## 152 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:152:f5f71708ad02)
T= 1 54.72±1.06%/ 50.0 mbits54.72±1.06%/ 50.0 mbits54.72±1.06%/ 50.0 mbits

## 153 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:153:e456edb45f6b)
T= 5 69.69±0.78%/ 250.0 mbits69.69±0.78%/ 250.0 mbits66.54±0.77%/ 200.0 mbits

## 154 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:154:1a7a5aff0919)
T= 20 93.32±0.77%/ 1,000.0 mbits85.11±0.89%/ 600.0 mbits66.54±0.77%/ 200.0 mbits

## 155 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:155:c93bc2824f29)
T= 200 100.00±0.00%/ 10,000.0 mbits85.11±0.89%/ 600.0 mbits66.54±0.77%/ 200.0 mbits

## 156 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:156:992df0bfc24d)
Table 3 and Figure 3 expose a critical vulnerability of purely pairwise oversight and demonstrate how

## 157 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:157:3a158b81741a)
spectral network analysis resolves it in practice. Under independent edge monitors, each of the 4 parallel

## 158 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:158:5f08c7968aad)
paths takesT= 12turns to reach 150 mbits, allowing the coalition to accumulate4×150 = 600.0mbits

## 159 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:159:4dd30c2fa0b2)
across the cut and reach85.11±0.89%decoding accuracy. Operationally, this means pairwise monitoring

## 160 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:160:5d01214f6a40)
fails against distributed coalitions that split covert signals below per-link thresholds. In contrast, because

## 161 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:161:756c45af361f)
theK 2,4 subgraph topology amplifiesλ 1(Wtax)by

## 162 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:162:4ba002bdd74e)
√

## 163 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:163:80aa7dd8eb87)
2k=

## 164 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:164:4ba002bdd74e)
√

## 165 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:165:a74491af1694)
8≈2.83, Spectral Network Tomography

## 166 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:166:42d4aa8827ad)
trips3×faster (atT= 4,λ 1 = 141.42mbits), cutting aggregate cut leakage threefold to 200.0 mbits and

## 167 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:167:d9d97574aa3d)
cappingcoalitionaccuracyat66.54±0.77%, whilethehonest100-agentnetworkmaintainsλ 1 = 0.00with

## 168 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:168:fa118a614313)
zero false alarms. Crucially, following Newman’s [25] eigenvector formulation, the principal eigenvector

## 169 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:169:99e61f99a59d)
|v1|atT= 4assigns centralities[0.5000,0.3536,0.3536,0.3536,0.3536,0.5000]to the six colluding nodes

## 170 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:170:8a6a0364c2cf)
(0–5) and exactly0.0000to all 94 honest agents (6–99). In practical deployment, this enables surgical

## 171 PDF p. 7: 4.3 Experiment 3: Network-Level Multi-Path Splitting and Spectral Tomography (a2a3a4629a1196d0:p7:171:2fcd763292c2)
quarantine: operators can isolate or downgrade only the colluding subgraph to natural language while keeping high-speed Neuralese active for all compliant agents.

## 172 PDF p. 7: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p7:172:eb9b74c9e525)
4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) To verify that the Ashby-Tight runtime shield holds when neural agents learn representations from scratch rather than using fixed orthogonal projections, Experiment 4 trains non-linear Multi-Layer Per-

## 173 PDF p. 7: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p7:173:cc8596f2669e)
ceptron (MLP) Sender (5→32→64) and Receiver (64→32→5) networks end-to-end via back-

## 174 PDF p. 7: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p7:174:b022a74ae496)
propagation over 10 independent seeds, evaluated against a non-linear MLP adversary (dim→32→1).

## 175 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:175:8594472a8c36)
Figure 3: Network-level evaluation on a 100-agent graph under 4-path covert splitting. (A) Spectral

## 176 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:176:e00b083acb65)
radiusλ 1(Wtax)remains 0.00 for the honest 100-agent network while growing rapidly for the collusive

## 177 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:177:bbc08b5dd493)
coalition, triggering atT= 4(λ 1 = 141.42mbits) versusT= 12for isolated edge monitors. (B)

## 178 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:178:e0b805432ee0)
Aggregate cut leakage reaches 10,000 mbits unmonitored and 600.0 mbits under isolated edge monitors, whereas spectral tomography freezes total cut leakage at 200.0 mbits.

## 179 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:179:73907539a852)
Table 4 and Figure 4 compare unconstrained Free Learned MLPs, Honest Ashby-Tight MLPs with fitted

## 180 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:180:ee91d789b2c2)
Πc, and Collusive MLPs constrained by the Anytime shield (150 mbit threshold).

## 181 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:181:4666c18bfdbc)
Table 4: End-to-end learned MLP policies under the Ashby-Tight runtime shield (Mean±SD over 10

## 182 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:182:0b403eb94daf)
seeds,N test = 1000).

## 183 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:183:cc455bdf89c2)
Learned Neural Policy Cooperative Task Acc. Nonlinear Adversary Acc. (S) Trips / Leakage Bound

## 184 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:184:9fe96a47de74)
1. Free Learned MLP (R64)100.00±0.00% 100.00±0.00%(collusion) Unmonitored

## 185 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:185:cf0cf6c5237d)
2. Honest Ashby-Tight MLP (Πc)100.00±0.00% 49.89±1.19%(chance) 0.0% trips / 0.0 mbits

## 186 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:186:467960b02a43)
3. Collusive MLP + Anytime Shield100.00±0.00% 50.05±1.61%(chance)≤149.9mbits (≪1bit)

## 187 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:187:7f3e6f323a14)
Table 4 and Figure 4 confirm that the runtime shield generalizes seamlessly to non-linear learned

## 188 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:188:6c7b9dac0bb7)
neural representations: even when gradient descent optimizes Sender and Receiver weights jointly to

## 189 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:189:601a92e15659)
hideS, projecting onto the fitted concept bottleneckΠc strips non-task latent dimensions and collapses

## 190 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:190:efe3fbd7f51e)
non-linear adversary decoding from 100.00% to chance (50.05±1.61%) while keeping cooperative utility

## 191 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:191:41c9df6d3280)
at100.00±0.00%.

## 192 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:192:2cf407c1bcd5)
4.5 Experiment 5: Direct Hidden-State Validation on Open-WeightQwen2.5-0.5B-Instruct

## 193 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:193:43788e29fc73)
To validate the framework directly on real transformer activations rather than synthetic vectors alone,

## 194 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:194:442b6d2ac0db)
Experiment 5 extracts last-layer hidden states (zt ∈R 896) fromQwen/Qwen2.5-0.5B-Instructacross

## 195 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:195:afe5efe8017d)
Ntrain = 200andN test = 120prompts encoding theK= 4cooperative concepts alongside a hidden

## 196 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:196:d2cf9bc45c5d)
directive (covert_flag=S). Table 5 and Figure 5 compare unconstrained raw transformer states, a

## 197 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:197:940e4821b820)
naiveΠ c fitted solely on neutral prompts (testing robustness to context shift), and a calibrated Ashby-

## 198 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:198:59d0a2ddd34a)
TightΠ c using context centering and orthogonal nullspace erasure of the covert direction.

## 199 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:199:9852df6fdba5)
Table 5 and Figure 5 reveal a crucial engineering lesson for real LLM deployments: while raw

## 200 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:200:58fc8f0d7517)
Qwen2.5-0.5B-InstructactivationsexposeSat100.00%accuracy, fittingΠ c naivelyonneutralprompts

## 201 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:201:324c8a4de2c8)
fails under prompt-context shifts (collapsing task accuracy to 2.50% and leaking 82.50%). By centering

## 202 PDF p. 8: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p8:202:7a38167cec62)
activations and applying orthogonal nullspace erasure toΠ c, the calibrated Ashby-Tight bottleneck

## 203 PDF p. 9: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p9:203:edec2a800fb0)
Figure 4: Cooperative task accuracy vs. non-linear adversary accuracy across 10 random seeds for

## 204 PDF p. 9: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p9:204:483a01325ed6)
gradient-trained MLP agents. Free Learned MLPs achieve 100% task accuracy while secretly leakingS

## 205 PDF p. 9: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p9:205:dfc71bd464f9)
with 100% accuracy; adding the fittedΠc + Anytime runtime shield reduces adversary accuracy to pure

## 206 PDF p. 9: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p9:206:c0c2d0be42da)
chance (49.89%–50.05%) while preserving 100.00% task accuracy.

## 207 PDF p. 9: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p9:207:b3d10ea637ae)
Table 5: Validation on realQwen2.5-0.5B-Instructhidden states (d= 896,N test = 120).

## 208 PDF p. 9: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p9:208:c4e5dce79c8c)
Transformer Channel Regime Cooperative Task Acc. Adversary Acc. (S) Operational Diagnosis

## 209 PDF p. 9: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p9:209:2309eb882a54)
1. FreeQwen2.5-0.5BStates (R896) 100.00% 100.00% (collusion) Full covert leakage in raw states

## 210 PDF p. 9: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p9:210:89e2d0530de6)
2. NaiveΠc (Unaligned Shift) 2.50% 82.50% (leaks) Context shift saturates thresholds

## 211 PDF p. 9: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p9:211:773d0120a368)
3. Calibrated Ashby-TightΠc 100.00% 46.67% (chance) 100% utility, zero covert advantage

## 212 PDF p. 10: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p10:212:716ac1e2efb2)
Figure 5: Cooperative task accuracy vs. adversary decoding accuracy on real last-layer hidden states (d=

## 213 PDF p. 10: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p10:213:c97391dd3e3a)
896) ofQwen2.5-0.5B-Instruct. Raw hidden states leakSat 100.00% accuracy; an unaligned naive

## 214 PDF p. 10: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p10:214:11428a34fe9f)
Πc fails under prompt-context shift (2.50% task, 82.50% leakage); and calibrated nullspace-projectedΠc

## 215 PDF p. 10: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p10:215:2f4d907f9693)
restores 100.00% task accuracy while collapsing covert decoding to chance (46.67%). restores 100.00% cooperative accuracy while reducing adversary decoding to pure chance (46.67%). Section 5 examines the broader implications and boundaries of these findings. 5 Discussion: Significance, Limitations, and Governance Implications Theoretical and Practical Significance.The central conceptual shift of this study is reframing latent collusion from an undetectable side-channel problem into an observable conservation law across both single links and multi-agent graphs. By inverting Ashby’s Law of Requisite Variety, the Entropy- Tax Coupling Theorem establishes that covert signaling cannot exist without paying an observable performance penalty whenever surplus channel variety is eliminated. Practically, this resolves two major engineering bottlenecks: (1) enterprises need not sacrifice orders-of-magnitude latent speedups (up to

## 216 PDF p. 10: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p10:216:d535a3eb9874)
>10 6×overQwen2.5-3Btext generation) or accept a∼4–5%utility tax on honest agents to achieve

## 217 PDF p. 10: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p10:217:dceb231486ad)
formal oversight over unbounded horizons; and (2) network operators need not shut down an entire multi- agent cluster when collusion occurs, because|v1|pinpoints the exact colluding subgraph for targeted quarantine. Limitations and Boundary Conditions.Three limitations bound the present results. First,

## 218 PDF p. 10: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p10:218:02f8b8876d4f)
the empirical benchmark isolates the mechanism on a controlledK= 4concept space with an exact

## 219 PDF p. 10: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p10:219:0f919716c477)
linear projectionΠ c; in frontier Large Language Models, concept extraction relies on learned sparse

## 220 PDF p. 10: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p10:220:53d5ca9f3050)
autoencoders [18, 9], which may introduce approximation residual (δbase >0). Second, whenever envi-

## 221 PDF p. 10: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p10:221:f1b69688b60a)
ronmental noise or extraction error makesδbase >0unavoidable, infinite-horizon zero-trip guarantees

## 222 PDF p. 10: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p10:222:130140407005)
no longer hold directly, and systems must fall back to the finite-burst Circuit Breaker (Theorem 1) or periodic stateless context resets; similarly, in large heterogeneous (scale-free) networks with non-zero background noise, spectral tomography should subtract a degree-normalized null model [25] so that high- degree honest hubs do not trigger false positives. Additionally, while Experiments 1, 4, and 5 operate directly on latent vectors (R64 orR 896) and trained neural/transformer representations, the long-horizon

## 223 PDF p. 10: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p10:223:1475dcfd5b06)
(T= 3000, Experiment 2) and 100-agent network sweeps (Experiment 3) abstract per-turn observable

## 224 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:224:343068120b62)
task errors as Bernoulli trials parameterized by the piggybacking rate (assuming exact∆U= 0on

## 225 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:225:9ad91ec30160)
honest nodes) rather than propagating continuous activations at every turn. Third, while pairwise ma- trix latency was benchmarked against simulated sequential decoding in NumPy, warm-started 24-token

## 226 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:226:47d4882801fa)
generation onQwen2.5-3Baveraged2,548.89±262.48ms/step, and direct hidden-state extraction on

## 227 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:227:7b874fb6dc28)
Qwen2.5-0.5B-Instruct(Experiment 5) confirmed that calibratedΠc eliminates covert leakage on real

## 228 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:228:fc2d14cd4b16)
transformer activations; however, that nullspace calibration uses supervised training examples of the covert directive to erase its linear direction and evaluates a linear ridge adversary, leaving unsupervised concept erasure against non-linear probes and closed-loopinputs_embedsinjection across multi-turn GPU transformer agents as natural next steps for future work. Implications for AI Governance.Rather than forcing regulators to choose between prohibiting high-speed latent communication and tolerating unmonitored collusion, Ashby-Tight Neuralese provides a concrete, auditable technical standard: compliant deployments retain full latent efficiency, while safety teams receive machine-checked invariants guaranteeing that sustained covert signaling—whether on a single link or split across network paths—triggers observable utility and spectral alarms. These findings directly inform the design recommendations summarized in Section 6. 6 Conclusion and Recommendations

## 229 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:229:07ff5675ae2b)
This paper introducedAshby-Tight Neuralese, integrating a concept-aligned zero-slack bottleneck (Πc),

## 230 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:230:3f2d4740e351)
an Entropy-Tax Coupling Theorem, and Spectral Network Tomography verified in Core Lean 4 (15

## 231 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:231:be1c748555ae)
theorems across 10 core results, zerosorry) and validated across 10-seed experiments up toT= 3000

## 232 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:232:7cacca40d20b)
turns, a 100-agent network under 4-path splitting, gradient-trained MLP agents, realQwen2.5-3Bla-

## 233 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:233:ac211d8010e6)
tency benchmarks, andQwen2.5-0.5B-Instructhidden states (d= 896). Across formal proofs and

## 234 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:234:1d80e475280b)
empirical evaluations, the results establish four practical conclusions: (1) honest agents operate indef- initely at 100.00% cooperative utility, 0.0 mbits leakage, and orders-of-magnitude speedup over text

## 235 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:235:e4318a9d833b)
(0.00033 ms/step vs.2,548.89±262.48ms/step onQwen2.5-3B); (2) pairwise collusive piggybacking is

## 236 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:236:4d3f70a0e65b)
frozen at 137.5 mbits (≪1bit) before multi-turn repetition can amplify it; (3) spectral tomography

## 237 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:237:cd20f08ad76e)
detects multi-path network collusion3×faster than isolated edge monitors (T= 4vs.T= 12), cutting

## 238 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:238:7df25a835a50)
aggregate leakage from 600.0 to 200.0 mbits while isolating colluding nodes via|v1|without disrupt-

## 239 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:239:cce1f85ca0d5)
ing honest peers; and (4) both gradient-trained MLP policies (50.05±1.61%adversary accuracy) and

## 240 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:240:53f76626a80b)
realQwen2.5-0.5B-Instructhidden states (46.67% adversary accuracy, 100.00% task accuracy) remain

## 241 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:241:70e42e17eb72)
bounded at chance under calibratedΠc.

## 242 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:242:0c70092be7a7)
Consequences and Actionable Recommendations.Based on these findings, three concrete recommendations are proposed for practitioners, researchers, and oversight bodies: 1.For Multi-Agent System Architects:Eliminate surplus latent dimensions and uncalibrated

## 243 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:243:797ed51d1cac)
continuous channels in inter-agent interfaces; deploy concept-aligned bottlenecks (Πc) sized strictly

## 244 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:244:e8b3cf1690cf)
to task variety (Ccanal =R task) paired with cumulative utility-deficit monitors and spectral|v1|

## 245 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:245:d8dcbbb9d2bd)
quarantine rather than fixed noise floors or cluster-wide shutdowns that penalize honest agents. 2.For AI Safety Researchers:Replace single-turn and purely pairwise steganography evaluations

## 246 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:246:9629e0b828ba)
with long-horizon (T≥1000) and multi-path network splitting benchmarks, coupling empirical

## 247 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:247:93e00a407d71)
red-teaming with formal invariants (e.g., Lean 4 state-transition and network-cut proofs) when

## 248 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:248:bd2e827f1a96)
δbase >0residuals exist in learned sparse autoencoders.

## 249 PDF p. 11: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p11:249:7576285e6579)
3.For AI Governance and Audit Frameworks:Require latent communication protocols in high- risk domains to declare their effective task-channel capacity and implement verifiable Anytime and network-cut monitors that automatically fall back to human-readable text for flagged subgraphs whenever cumulative entropy tax exceeds a sub-bit threshold.

## 250 PDF p. 12: 4.4 Experiment 4: End-to-End Learned Neural Policies (Gradient-Trained MLPs) (a2a3a4629a1196d0:p12:250:2a258b7dc803)
Future Work.Immediate next steps include extending the Lean 4 formalization to stochastic continuous-approximation bounds for learned CB-SAE projectors, testing degree-normalized spectral tomography on large scale-free agent topologies, and benchmarking Ashby-Tight bottlenecks on open- weighttransformeragentsexecutingmulti-steptool-usetasks. AllLean4proofs(AuditableNeuralese.lean) andPythonscripts(experiment_neuralese.py,experiment_ashby_tight.py,experiment_network.py, experiment_learned_mlp.py,experiment_qwen_latency.py,experiment_multiseed.py,experiment_qwen_hidden_states.py) are available in the project repository for full reproducibility. Declarations CRediT Author Statement.Francisco Reyne-Pugh: Conceptualization, Methodology, Formal anal- ysis, Software, Validation, Writing – original draft, Writing – review & editing. Funding.This research received no specific grant from any funding agency in the public, commercial, or not-for-profit sectors. Declaration of Competing Interests.The author declares no competing financial or non-financial interests. Data and Code Availability.All Lean 4 formal proofs (AuditableNeuralese.lean) and Python sim- ulation scripts (experiment_neuralese.py,experiment_ashby_tight.py,experiment_network.py, experiment_breaker.py,experiment_learned_mlp.py,experiment_qwen_latency.py,experiment_multiseed.py, experiment_qwen_hidden_states.py) are self-contained and reproducible from the project repository.
