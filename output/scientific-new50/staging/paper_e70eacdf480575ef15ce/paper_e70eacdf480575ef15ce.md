# A Mathematical Framework for Industrial Asset Maintenance and Policy Assessment

Authors: Nianjun Zhou; Achille Fokoue-Nkoutche
Source: https://manualmechanic.invalid/local-source/4090d3b84e4784fb9c1c09e79d47d9d3eba450ab0ec7b5a0eac81eae1ec421e9
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (4090d3b84e4784fb:p1:1:f3a75b8000f3)
Abstract Industrial asset management needs a principled way to assess maintenance decisions when experiments on ex- pensive equipment are impractical and operating histo- ries differ. This paper develops a mathematical frame- work for maintenance policy assessment: theIndustrial Asset Model(IAM). It connects asset dynamics, failure risk, partial observations, and maintenance interventions. Each failure mode has a latent (unobserved) virtual age, a model-defined measure of accumulated deterioration. Failure-risk laws use these ages, and maintenance can re- duce them by a specified fraction. A separate observa- tion law represents condition signals and findings avail- able to a maintenance policy; an optional risk forecast can be inferred from that information. A specified set of tasks allows policies to select preventive, corrective, inspection, and condition-based interventions. The tran- sition and evaluation laws provide a common basis for comparative policy assessment using reliability, availabil- ity, and cost measures, and for future policy optimization. The formulation supports commissioning and in-service initial states. The policy optimization problem is outside the scope of this paper. 1 Introduction Industrial assets such as pumps, chillers, fans, compres- sors, and HV AC equipment must deliver useful service despite aging, failures, and maintenance interventions. Maintenance decisions include preventive tasks triggered

## 2 PDF p. 1: Abstract (4090d3b84e4784fb:p1:2:82acdd9897a4)
by calendar time or accumulated use, condition-based in- tervention prompted by evidence of degradation, and re-

## 3 PDF p. 1: Abstract (4090d3b84e4784fb:p1:3:a2afb5ed3b91)
pair after failure [2, 7, 11, 19, 1]. Operating use can

## 4 PDF p. 1: Abstract (4090d3b84e4784fb:p1:4:cdca5e227897)
include runtime, throughput, operation cycles, or load- weighted exposure. Controlled A/B tests of maintenance policies are of- ten impractical on expensive equipment in service. Tri- als can interrupt operations, and comparable assets may have different operating and maintenance histories. En- gineers cannot replay the same asset from an identical condition to observe what would have happened under another policy. With limited evidence from direct com- parisons, maintenance decisions often rely on engineering judgment, historical records, and rules of thumb. A probabilistic predictive model allows alternative maintenance policies to be assessed under a common mod- eled starting condition and operating scenario. Sensors and inspections reveal only part of the asset’s condition, so decisions use information available at the time. A model that predicts asset evolution under sequences of actions can serve as a world model for decision support. Each comparison depends on the assumed dynamics, observa- tion laws, and intervention effects. Published simulations compare maintenance decisions for industrial compressors, mining equipment, and pro- duction lines [24, 32, 10]. These studies show how simula- tion can inform maintenance decisions in specific settings. The formulation developed here uses a common mathe- matical interface for asset state, failure, observations, in- terventions, and outcomes across asset types. Whether

## 5 PDF p. 1: Abstract (4090d3b84e4784fb:p1:5:8e849909c6cc)
this interface improves reuse or policy prediction requires empirical study. This paper presents the Industrial Asset Model (IAM), a mathematical framework for maintenance policy as- sessment that brings common maintenance practices into one formulation. It represents preventive maintenance, inspection, condition-based intervention, and corrective repair as actions selected with the information avail- able at each decision point. Its age and restoration laws build on established virtual-age and imperfect-repair models [20, 8]. The formulation accounts for uncertainty in asset condition, failure occurrence, and inspection out- comes. It links alternative sequences of maintenance ac- tions to reliability, downtime, and cost. Physical relations among operating quantities are specified independently of monitoring; when their inputs are reported, they can also provide derived observations. The paper makes four contributions:

## 6 PDF p. 1: 1. It defines a parameterized state-transition model for (4090d3b84e4784fb:p1:6:c27189e877f6)
1. It defines a parameterized state-transition model for failure mode-specific virtual ages [20, 8]. The model also represents asset failure, downtime, and main- tenance effects on age. It supports initialization at commissioning or for an asset already in service.

## 7 PDF p. 1: 2. It defines one interface for maintenance policies cov- (4090d3b84e4784fb:p1:7:7850ad732ab8)
2. It defines one interface for maintenance policies cov- arXiv:2612.23437v1 [cs.CE] 14 Dec 2026

## 8 PDF p. 2: 2. It defines one interface for maintenance policies cov- (4090d3b84e4784fb:p2:8:a1a728a457e5)
ering preventive tasks triggered by time or use, cor- rective repair after failure, and condition-based main- tenance, with optional inspection and detection.

## 9 PDF p. 2: 3. It separates state-conditional failure probabilities (4090d3b84e4784fb:p2:9:5b4acc891d73)
3. It separates state-conditional failure probabilities from observed condition signals and decision-time risk forecasts, and distinguishes observations spec- ified by their own law from those derived through physical relations.

## 10 PDF p. 2: 4. It defines trajectory-based reliability, availability, and (4090d3b84e4784fb:p2:10:d7ed49831b9a)
4. It defines trajectory-based reliability, availability, and cost measures for comparative policy assessment and formulates how these measures can guide constrained policy optimization. The framework specifies how to assess supplied main- tenance policies. Section 2 introduces the maintenance decision context and related work. Section 3 presents the modeling workflow and specifies the asset state, failure and observation laws, action selection, and policy com- parison. Section 4 discusses strengths, limitations, and validation. The policy optimization problem is outside the scope of this paper. 2 Asset Maintenance Context and Related Work

## 11 PDF p. 2: 2.1 Current Maintenance Practices (4090d3b84e4784fb:p2:11:cd5867110890)
2.1 Current Maintenance Practices Maintenance policies differ in what triggers an interven- tion. Planned preventive maintenance (PM) can use thresholds on elapsed calendar time, operating hours, run cycles, throughput, or accumulated load exposure as trig- gers [2, 7, 33]. A reactive maintenance policy selects corrective maintenance (CM) after a failure. Condition- based maintenance (CBM) uses information about as- set condition, often obtained through inspection or di- agnosis, to trigger an intervention before functional fail- ure [11, 19, 1]. Reliability-centered maintenance (RCM) provides a process for choosing a mix of maintenance strategies for the asset and its failure modes [25, 23, 30]. Interpreting maintenance history requires consistent records of equipment, failure modes, and interventions. ISO 14224 specifies these data categories for petroleum, petrochemical, and natural-gas equipment, while Reeve and Burley discuss coding failure modes in maintenance work orders [15, 29]. Consistent coding helps interpret failure modes and maintenance actions across assets and supports comparison with observed outcomes. In the IAM, an asset’s action space lists the tasks it supports. A maintenance policy selects a task using the information available at each decision point. One policy can combine usage-triggered PM with a rule for CM af- ter a reported failure. The formulation below defines the policy and inspection interfaces and the effects of actions on the asset state.

## 12 PDF p. 2: 2.1 Current Maintenance Practices (4090d3b84e4784fb:p2:12:cac3d3798688)
For a particular asset, an IAM instance specifies its state transition and failure-risk laws, service conditions, available actions, observation law and physical relations, and initial state. The initial state may represent commis- sioning or an asset already in service. The formulation below defines the interface for these inputs.

## 13 PDF p. 2: 2.1 Current Maintenance Practices (4090d3b84e4784fb:p2:13:1e4016f18123)
Table 1 summarizes current maintenance practices and

## 14 PDF p. 2: 2.1 Current Maintenance Practices (4090d3b84e4784fb:p2:14:724a39531a30)
relevant standards. Figure 1 shows how these practices

## 15 PDF p. 2: 2.1 Current Maintenance Practices (4090d3b84e4784fb:p2:15:590324f954e9)
enter the IAM: the policy layer evaluates their triggers, and the intervention layer carries out inspection, diagnos- tics, or service. The standards in the second part of the table inform the choice of applicable tasks, diagnostic ev- idence, and criteria for comparing policies for a particular asset.

## 16 PDF p. 2: 2.2 Related Work (4090d3b84e4784fb:p2:16:ff1913c79d13)
2.2 Related Work Reliability theory, maintenance practice, simulation, and digital twins inform the IAM formulation. Peer-reviewed reliability and simulation studies provide scientific con- text; standards and practitioner publications describe in- dustrial practices and terminology. These sources play different roles in the formulation. Reliability and maintenance modelsprovide the mathematical basis for system reliability [28], imperfect repair and virtual age [20, 8], and maintenance policy

## 17 PDF p. 2: 2.2 Related Work (4090d3b84e4784fb:p2:17:9b201ab49e10)
comparison [2, 7, 34, 6]. These results inform the IAM’s

## 18 PDF p. 2: 2.2 Related Work (4090d3b84e4784fb:p2:18:21f200ba7771)
component laws. Its mode-specific state and common pol- icy interface are modeling choices specified in the sections that follow. Asset management and maintenance practice place those choices in an operational context. ISO 55000 and Hastings describe asset management across the as- set life cycle [16, 14]. Reliability-centered and condition- based maintenance distinguish inspection, diagnosis, and

## 19 PDF p. 2: 2.2 Related Work (4090d3b84e4784fb:p2:19:7a67b897207e)
restoration tasks [25, 23, 30, 11, 19, 1]. These practices

## 20 PDF p. 2: 2.2 Related Work (4090d3b84e4784fb:p2:20:d7eb226f2ac5)
motivate the IAM’s intervention categories and its dis- tinction between information gathered and maintenance actions taken. Maintenance simulation and digital twinsalready support policy comparison in specific settings. Nordal and El-Thalji simulate mixed maintenance strategies for an industrial compressor [24]. Savolainen and Urbani com- bine discrete-event simulation with an economic model for mining equipment [32]. Gosavi and Gosavi use a simulation-based digital twin and reinforcement learning for production-line maintenance scheduling [10]. Dwight and coauthors present maintenance-planning principles and case studies involving desalination equipment [9]. The IAM specifies a parameterized state, observation, failure, action, and outcome interface intended for use across as- set types. Its reuse and predictive validity across assets remain open empirical questions. AI-enabled digital twins and world modelsmoti- vate different parts of the proposed decision loop. Digital twins link physical assets and digital representations [12]; AI-enhanced maintenance twins use condition data to support diagnosis and decisions [4]. Learned world models use predictive dynamics to inform actions [13]. A broader review discusses digital twins as part of emerging Physi- cal AI systems in cyber-physical settings [3]. This liter- ature motivates a future sensor-connected decision loop

## 21 PDF p. 3: 2.2 Related Work (4090d3b84e4784fb:p3:21:bb1464050d04)
Table 1: Current Maintenance Practices and Supporting Standards

## 22 PDF p. 3: 2.2 Related Work (4090d3b84e4784fb:p3:22:b48a8c6a5a8f)
Practice or standard T rigger or purpose Role in the IAM A. Current maintenance practices Preventive Maintenance (PM) [2, 7, 33] Calendar-time or accumulated-use threshold Calendar time, runtime, cycles, throughput, or load exposure can make a scheduled service task due; service can reduce virtual age for the targeted modes. Corrective Maintenance (CM) Reported failure Corrective work aims to restore function and can also affect virtual age. Inspection [5, 35] Scheduled or prompted by an observed signal Checks for signs of a fault and reports a finding for a later decision. Diagnostics (standalone or bundled) Abnormal signal or reported failure Investigates the cause or affected mode. A standalone diagnostic task uses the inspection category. Condition-Based Maintenance (CBM) [11, 19, 1] Observed condition or inspection result A targeted service task responds to evidence of degradation before functional failure. B. Standards relevant to model specification and evaluation SAE JA1011 (2024) [30] Reliability-centered maintenance Use asset functions, failure modes, and consequences to select applicable tasks.

## 23 PDF p. 3: 2.2 Related Work (4090d3b84e4784fb:p3:23:d88d00dac435)
ISO 13379-1:2025 [18] Machine condition

## 24 PDF p. 3: 2.2 Related Work (4090d3b84e4784fb:p3:24:96f329642ab6)
monitoring and diagnostics Choose diagnostic methods suited to the available measurements and the faults of interest. ISO 55001:2024 [17] Asset management objectives and decision criteria Contextualize reliability, availability, and cost measures within asset-management objectives; the standard does not prescribe these IAM-specific KPIs. for industrial maintenance. The IAM specifies transition and observation laws and maintenance policy evaluation; learning and empirical assessment remain open research questions. 3 Methodology and Mathematical Formulation The IAM compares alternative maintenance policies from a common initial asset condition under a specified operat- ing scenario. Within a trajectory, the policy layer selects the next action from the available decision historyH t. Across trajectories, the decision layer uses the resulting outcomes to compare candidate policies or guide a search

## 25 PDF p. 3: 2.2 Related Work (4090d3b84e4784fb:p3:25:88bb4672890d)
for a better one. Figure 1 shows how these two levels

## 26 PDF p. 3: 2.2 Related Work (4090d3b84e4784fb:p3:26:b2fc62185b45)
connect. The following sections define the asset state, physical relations, failure probabilities, observations, maintenance

## 27 PDF p. 3: 2.2 Related Work (4090d3b84e4784fb:p3:27:94a68a1a12f7)
actions, and outcome measures shown in Figure 1.

## 28 PDF p. 3: 2.2 Related Work (4090d3b84e4784fb:p3:28:c0c8c751f1cf)
F ormulation scope and parametersThis paper de- fines the state transition, observation, policy, and evalua- tion interfaces. An application supplies the initial condi- tion, component laws, and parameters for its asset. State estimation and calibration require separate evidence and methods.

## 29 PDF p. 3: 3.1 Modeling Workflow (4090d3b84e4784fb:p3:29:3c50ab55c7bc)
3.1 Modeling Workflow The scenario specifies the initial state and operating in- puts. Physical relations determine other quantities from specified physical inputs, whether or not those inputs are monitored. Failure laws evaluate one-step probabilities from the current asset state and scenario. The physical transition then advances operating exposure and failure mode-specific virtual ages. The same aggregation rule summarizes mode failure probabilities by component or failure mechanism. The observation layer reports selected condition sig- nals, inspection findings, and selected quantities derived through physical relations. Optional inference uses that information to estimate hidden condition or a decision- time forecast ˆpt; the physical transition uses the state- conditional failure probabilityp t. A maintenance policy

## 30 PDF p. 3: 3.1 Modeling Workflow (4090d3b84e4784fb:p3:30:6bffcf21d113)
πselects an admissible actiona t from the available his-

## 31 PDF p. 3: 3.1 Modeling Workflow (4090d3b84e4784fb:p3:31:e71a27e27f15)
tory, and the intervention law describes its effects. The event order within a step is shown schematically by st − →ot − →at − →st+1 − →ot+1.(1) Hereo t is the observation vector supplied to the policy: it combines reported state fields, condition variables, and

## 32 PDF p. 4: 3.1 Modeling Workflow (4090d3b84e4784fb:p4:32:8a8587fd2c42)
Asset evolution under a maintenance policy Scenario inputs Starting conditions 0 Operating conditions Physical layer RelationsF phys States t →s t+1 F ailure probabilities Modeq m,t Group/assetp G,t , pt Intervention layer Inspect, diagnose, or service (a t) Policy layer HistoryH t

## 33 PDF p. 4: 3.1 Modeling Workflow (4090d3b84e4784fb:p4:33:94c5458cefce)
Policyπselectsa t

## 34 PDF p. 4: 3.1 Modeling Workflow (4090d3b84e4784fb:p4:34:2db71b59d06a)
Observation layer Signals and findings Observationo t Statistical inference Estimated virtual age Risk forecast ˆpt Decision layer Policy comparison Constrained optimization Outcome evaluation

## 35 PDF p. 4: 3.1 Modeling Workflow (4090d3b84e4784fb:p4:35:698cf07c1dd6)
Failure probabilityP F (π)

## 36 PDF p. 4: 3.1 Modeling Workflow (4090d3b84e4784fb:p4:36:cffa6e767f3f)
AvailabilityA o; costC tot later findings

## 37 PDF p. 4: 3.1 Modeling Workflow (4090d3b84e4784fb:p4:37:b9680b364c14)
candidateπ trajectories

## 38 PDF p. 4: 3.1 Modeling Workflow (4090d3b84e4784fb:p4:38:c1f38e8f9d53)
Figure 1: IAM formulation and policy assessment. Scenario inputs condition physical evolution and may affect

## 39 PDF p. 4: 3.1 Modeling Workflow (4090d3b84e4784fb:p4:39:3ad3d54a499d)
observations. Physical relations determine dependent quantities whether or not they are monitored. One-step mode failure probabilitiesq m,t combine into group and asset failure probabilitiespG,t andp t. Condition signals and inspection findings inform later maintenance decisions; optional inference yields a risk forecast ˆpt. The policy selects actions from available history, without direct access to latent ages. Service can change virtual age through the retained-age factor

## 40 PDF p. 4: 3.1 Modeling Workflow (4090d3b84e4784fb:p4:40:c2be75eaa08f)
φm(at). Outcome measures compare policies over simulated trajectories and can guide constrained optimization.

## 41 PDF p. 4: 3.1 Modeling Workflow (4090d3b84e4784fb:p4:41:42f87dbd4c34)
Dashed arrows show optional inference. inspection findings. It can be incomplete or noisy, rather than a direct subvector ofs t. The arrows indicate timing. The policy useso t when choosinga t; the transition tos t+1

## 42 PDF p. 4: 3.1 Modeling Workflow (4090d3b84e4784fb:p4:42:5677efee5da7)
usess t,a t, and the interval’s scenario inputζ t, without

## 43 PDF p. 4: 3.1 Modeling Workflow (4090d3b84e4784fb:p4:43:1b9d39bea9b9)
usingo t directly. Trajectory measures of reliability, availability, and cost define the basis for comparative policy assessment and future constrained optimization.

## 44 PDF p. 4: 3.2 Asset State and Initialization (4090d3b84e4784fb:p4:44:8c93e12a79eb)
3.2 Asset State and Initialization We define the Industrial Asset Model (IAM) as a con- trolled Markov state process [27] with partial observa- tions: the next state depends on the current state, the chosen action, and the operating scenario, while observa- tions reveal only part of that state. It represents the evo- lution of an industrial asset under scheduled operation, maintenance interventions, and stochastic failure. The transition and observation laws are conditional on exoge-

## 45 PDF p. 4: 3.2 Asset State and Initialization (4090d3b84e4784fb:p4:45:4ca7bfa5048d)
nous scenario inputζ t, which can specify three facets of

## 46 PDF p. 4: 3.2 Asset State and Initialization (4090d3b84e4784fb:p4:46:4ff91eac74ec)
service conditions: (i) operating duty and use, described by the operating schedule and load profile, with realized runtime and cycles accumulated as exposure; (ii) ambi- ent and other environmental conditions, such as ambi- ent temperature, humidity, or airborne contaminants; and (iii) process conditions, such as the temperature, pressure, flow, or composition of material handled. The scenario may also include demand inputs. These categories are asset-dependent: for example, load can be represented as operating duty or as a process input, depending on how it enters the asset model. Scenario paths may be specified from operating records, control schedules, environmental histories or forecasts, process measurements, or hypothetical conditions. A sim- ulation run conditions on the supplied scenario path; al- ternative paths can represent uncertainty about future conditions. Scenario inputs can affect asset evolution whether or not they are monitored. A commanded set- ting, such as valve position, can differ from its measured realization. The maintenance policy can use only sce- nario information available at decision time through the decision historyH t. Here the policy selects maintenance tasks; operating settings are specified by the scenario or operating-schedule law. Joint optimization of operation and maintenance would require an expanded action set and transition law. The asset state and related notation are summarized in

## 47 PDF p. 4: 3.2 Asset State and Initialization (4090d3b84e4784fb:p4:47:3efcbf4f270d)
Table 2.

## 48 PDF p. 4: 3.2 Asset State and Initialization (4090d3b84e4784fb:p4:48:85cbba95e3da)
At discrete timet= 0,1, . . .with time-step length ∆t,

## 49 PDF p. 4: 3.2 Asset State and Initialization (4090d3b84e4784fb:p4:49:565b81680933)
the state of the asset is

## 50 PDF p. 4: 3.2 Asset State and Initialization (4090d3b84e4784fb:p4:50:011bb58a8fe4)
st = (vt, Tt, Ht, ut, ft, dt, zt),(2)

## 51 PDF p. 4: 3.2 Asset State and Initialization (4090d3b84e4784fb:p4:51:53e44550b63d)
where:

## 52 PDF p. 4: 3.2 Asset State and Initialization (4090d3b84e4784fb:p4:52:42fcc5c90c1b)
•v t = (v1,t, . . . , vM,t) collects thevirtual agesof theM

## 53 PDF p. 4: 3.2 Asset State and Initialization (4090d3b84e4784fb:p4:53:fe164020ee4d)
failure modes, following the virtual-age repair frame- work [20, 8]. Each age accumulates operating expo- sure and is adjusted by the maintenance law in (7).

## 54 PDF p. 4: 3.2 Asset State and Initialization (4090d3b84e4784fb:p4:54:eebe6faa569f)
WhenM= 1, writev t =v 1,t.

## 55 PDF p. 4: 3.2 Asset State and Initialization (4090d3b84e4784fb:p4:55:e70a149c505c)
•T t is theeffective cumulative age, reflecting both op- erating wear and idle deterioration; unlike the failure mode-specific virtual ages, it is not reduced by main- tenance in this basic model.

## 56 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:56:b8825272e726)
Table 2: Asset State and Model Notation

## 57 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:57:7d1c1ab3c2af)
Symbol Meaning t,∆tTime index and time-step length Tmax Number of simulated intervals and index of the terminal state m, MFailure mode index and number of failure modes st Asset state, (v t, Tt, Ht, ut, ft, dt, zt) vt, vm,t Latent virtual-age vector and its entry for failure modem Tt Effective cumulative age (operating wear + idle deterioration) Ht Accumulated operating hours since commissioning

## 58 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:58:54b069cce1a7)
ut ∈ {0,1}Operating schedule indicator (1 = scheduled on, 0 = scheduled off)

## 59 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:59:7b6405ab0efc)
ft ∈ {0,1}Failure indicator (1 = required function lost)

## 60 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:60:5e3c59484a71)
dt ∈ {0,1}Downtime indicator (1 = unavailable because of failure or maintenance)

## 61 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:61:00818787ff43)
zt ∈ {0,1, . . . , M}Simulated failure-mode label (0 = not failed;m >0 = assigned mode)

## 62 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:62:265f521de6b5)
slat t Latent age components ofs t, (vt, Tt) sobs t Reported fields (H t, ut, dt, ˆ︁ft,ˆ︁zt); unavailable entries are marked explicitly ˆ︁ft,ˆ︁zt Reported failure status and mode label; either may be unavailable Yind t ,Y dep t Physical quantities specified independently of, or derived by, a physical relation Xt Available generated and physically derived observed variables

## 63 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:63:01d51cc3fcf4)
ot, gθ Observation vector received by the policy and its conditional law

## 64 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:64:68f43a685c42)
bt Auxiliary state for temporal dependence in observations and reports

## 65 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:65:a101bf1748d3)
θModel parameters indexing the transition and observation laws

## 66 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:66:eadd23b033c3)
Fphys Deterministic physical relation; also used to derive observations when its inputs are reported

## 67 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:67:3f94e6f52a0b)
Pθ Transition law: distribution of next states t+1 givens t, actiona t, and scenarioζ t

## 68 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:68:590bfd1d8a30)
ζt Exogenous scenario input for intervalt, such as operating load, ambient conditions,

## 69 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:69:34d2d4171a9f)
or process inputs •H t is theaccumulated operating hourssince commis- sioning.

## 70 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:70:e84c2b4f1b7e)
•u t ∈ {0,1}is theoperating schedule indicator. The

## 71 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:71:f98058924551)
value 1 means the asset is scheduled on, even if it is unavailable.

## 72 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:72:1ff91c869d3c)
•f t ∈ {0,1}is thefailure indicator. The value 1 means

## 73 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:73:730ea9ea8141)
the asset has lost its required function. Withf t = 0,

## 74 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:74:d7e19e8ab5c0)
the asset can still show degradation or an incipient fault.

## 75 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:75:f0fb9f466ffd)
•d t ∈ {0,1}is thedowntime indicator. The value 1

## 76 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:76:8c485aff8656)
means the asset is unavailable because of failure or maintenance.

## 77 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:77:983a4ebaba31)
•z t ∈ {0,1, . . . , M}is thesimulated failure-mode label.

## 78 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:78:540c6bec282f)
The value 0 means the asset is outside the failed state, andm >0 identifies the mode assigned to a simulated failure. The reported labelˆ︁zt can remain unavailable until diagnosis.

## 79 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:79:7e695e29b0ba)
Feasible states satisfyf t = 1⇒(d t = 1, zt ∈ {1, . . . , M})

## 80 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:80:cb1091cc63dd)
andf t = 0⇒z t = 0. A maintenance outage can have

## 81 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:81:075ccbc0a309)
dt = 1 whilef t = 0. The schedule and downtime flags

## 82 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:82:ca228f6ead5e)
describe different things:u t = 0, dt = 0 means scheduled

## 83 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:83:ffeed0242aee)
idle and available;u t = 1, dt = 0 means scheduled on and

## 84 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:84:2ae7c7c9423e)
available; andd t = 1 means unavailable whetheru t = 0

## 85 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:85:0b918058365b)
oru t = 1. Thus a failure or maintenance outage can

## 86 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:86:8802610b8f41)
continue during scheduled idle time, withu t = 0, dt = 1.

## 87 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:87:1119c4216233)
Virtual ages are latent modeling constructs that sum- marize deterioration and the assumed effects of mainte- nance [20, 8]. They are not directly measured physical ages. Their values belong to the underlying asset model; the observation and maintenance policy interfaces do not expose them as measured inputs. The initial states 0 belongs to the state space of (2).

## 88 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:88:8cd4fc25b852)
Commissioning is represented by (v 0 = 0,T 0 =H 0 = 0,

## 89 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:89:d441e86243c0)
f0 =d 0 = 0, andz 0 = 0). The scenario specifiesu 0. For

## 90 PDF p. 5: 3.2 Asset State and Initialization (4090d3b84e4784fb:p5:90:c0671dbd15f1)
an asset already in service, the starting condition is an input to the framework. The application supplies any es- timates of latent state. Both commissioning and in-service initial states use the same transition law conditional on s0. An observation model with temporal dependence also requires an initial auxiliary stateb 0. The physical and auxiliary states together determine the state of the full stochastic process. At each decision time, the maintenance policy receives available information and selects a maintenance action. The transition law describes how the state evolves. Re- peated transitions under the policy give the trajectory used for evaluation.

## 91 PDF p. 6: 3.3 Failure Probabilities and State Tran- (4090d3b84e4784fb:p6:91:239d5c6a7b10)
3.3 Failure Probabilities and State Tran- sitions The state transition uses the current asset state and se- lected maintenance action. We first define failure prob- abilities and the failure-mode label. We then give the general transition structure.

## 92 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:92:8d557fbbd9c4)
3.3.1 F ailure Probabilities and F ailure-Mode La- bel

## 93 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:93:9503e532f6d8)
Each failure mode has a probability function. Letξ m,t

## 94 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:94:1e15d4dd7a5f)
collect the state components and scenario inputs relevant to failure modem. For an age-dependent law, these inputs include its latent virtual agev m,t; they can also include effective cumulative ageT t and service conditions. Let

## 95 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:95:8dac32a7abca)
Em,t = 1 mean that modemwould trigger functional

## 96 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:96:881f628a4860)
failure duringt→t+ 1 if the asset is functional att, whether or not another mode also triggers. The model supplies

## 97 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:97:12bad3f6a2dc)
qm,t =Q m(ξm,t;θ m)

## 98 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:98:b41434b5987f)
= Pr(Em,t = 1|f t = 0, ξm,t;θ m), (3)

## 99 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:99:36e56bc10afb)
whereq m,t ∈[0,1] andθ m denotes mode-specific parame-

## 100 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:100:f28505ab3650)
ters. An aggregation functionCmaps the mode probabil- ities to the one-step probability of any failure given that the asset is outside the failed state at the start of the step:

## 101 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:101:5d53bc492d50)
pt =C(q 1,t, . . . , qM,t).(4)

## 102 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:102:b2b0dca85678)
In the single-mode case,p t =q 1,t.

## 103 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:103:8104a4f19067)
Operating duty, ambient conditions, and process con- ditions can affect a mode’s failure probability through its inputs or calibrated parameters. A law used outside its calibration conditions requires separate justification. Mode-specific trigger events can coincide within a step; qm,t is their state-conditional marginal probability, before aggregation into a single asset failure event and simulated failure-mode label. The probabilitiesq m,t andp t govern the physical failure transition conditional on the modeled state. They are distinct from observed condition signals and from the decision-time forecast ˆpt formed from avail- able information. The notation used by the transition and failure model

## 104 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:104:3519e59a9864)
is summarized in Table 3.

## 105 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:105:820bb56a892b)
For conditionally independent mode-trigger events, one aggregation is

## 106 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:106:d9fea92f4551)
pt = 1−

## 107 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:107:55a202aa52d8)
M∏︂

## 108 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:108:a8de8aa13b07)
m=1

## 109 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:109:452485990d1a)
(1−q m,t).(5) For dependent events,Cmust reflect their joint law; marginal probabilities alone do not determinep t. F ailure probabilities for groups of failure modes. For reporting, a subsetGof modes can represent a com- ponent or a failure mechanism. Its one-step failure prob- abilityp G,t is the probability that at least one mode inG triggers, conditional on a functional asset att. The same aggregation assumptions used forp t apply to each group. Groups can share modes, and their trigger events can oc- cur together. Adding group probabilities can therefore double count events. When a new failure occurs, the transition assigns one la-

## 110 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:110:b18b392c42ca)
belz t+1 ∈ {1, . . . , M}under a specified conditional distri-

## 111 PDF p. 6: 3.3.1 F ailure Probabilities and F ailure-Mode La- (4090d3b84e4784fb:p6:111:4e70aa819da1)
bution. The marginal probabilitiesq m,t do not by them- selves determine this distribution when mode triggers can coincide. The label law is part of an asset-specific model. A group trigger probability and the probability of a par- ticular assigned label are different quantities. The formulation requires valid failure-probability func- tionsQ m but does not prescribe a particular curve or degradation process. The risk functions govern entry into the failed state. Condition observations provide information about degra- dation and can appear before functional failure. The tran- sition rules below specify how maintenance changes the state used to evaluate future risk.

## 112 PDF p. 6: 3.3.2 State T ransition Dynamics (4090d3b84e4784fb:p6:112:40e915dfdf7f)
3.3.2 State T ransition Dynamics The physical dynamics are described by the transition ker- nel

## 113 PDF p. 6: 3.3.2 State T ransition Dynamics (4090d3b84e4784fb:p6:113:a32fe03590ce)
st+1 ∼P θ(· |st, at, ζt),(6)

## 114 PDF p. 6: 3.3.2 State T ransition Dynamics (4090d3b84e4784fb:p6:114:3e906c44cd04)
which specifies the distribution of the next physical state given the current state, selected action, and scenario in- put. The observationo t informs the choice ofa t. Virtual age and rejuvenation.For failure modem, let ∆ op be the actual operating time in intervalt. Let

## 115 PDF p. 6: 3.3.2 State T ransition Dynamics (4090d3b84e4784fb:p6:115:51aabd3b68d7)
φm(at) be the fraction of virtual age retained after ac-

## 116 PDF p. 6: 3.3.2 State T ransition Dynamics (4090d3b84e4784fb:p6:116:26055cbdb2fd)
counting for that exposure. The update follows Kijima’s Model II for imperfect repair [20, 8].

## 117 PDF p. 6: 3.3.2 State T ransition Dynamics (4090d3b84e4784fb:p6:117:f62ab2e12506)
vm,t+1 =φ m(at)

## 118 PDF p. 6: 3.3.2 State T ransition Dynamics (4090d3b84e4784fb:p6:118:e64ffe31eb1a)
(︁ vm,t + ∆op )︁

## 119 PDF p. 6: 3.3.2 State T ransition Dynamics (4090d3b84e4784fb:p6:119:7a33d21f1577)
,0≤φ m(at)≤1.(7)

## 120 PDF p. 6: 3.3.2 State T ransition Dynamics (4090d3b84e4784fb:p6:120:fd4428bbd557)
A factor of zero resets the mode’s virtual age. A factor of one retains the full age after exposure. A service ac- tion can restore function while retaining some or all of the virtual age. For no service, including an information-

## 121 PDF p. 6: 3.3.2 State T ransition Dynamics (4090d3b84e4784fb:p6:121:b9fe4ac1eebd)
gathering action alone,φ m(at) = 1.

## 122 PDF p. 6: 3.3.2 State T ransition Dynamics (4090d3b84e4784fb:p6:122:d3578a23d5f2)
Other state components.An asset-specific model sup- plies the laws for operation, cumulative exposure, failure, restoration, and downtime. For an asset outside the failed state, the probability of a new failure during the inter- val isp t, evaluated from the starting state and scenario. Maintenance affects later one-step risks through the next state. The transition kernel must assign probability only to feasible next states.

## 123 PDF p. 6: 3.4 Observations and Statistical Infer- (4090d3b84e4784fb:p6:123:672b28347b75)
3.4 Observations and Statistical Infer- ence A maintenance policy selects an action from the tasks available to the asset. Its inputs include reported state fields, observed variables, and optional inspection out- comes.

## 124 PDF p. 7: 3.4 Observations and Statistical Infer- (4090d3b84e4784fb:p7:124:895b705d8aed)
Table 3: Failure-Probability Notation

## 125 PDF p. 7: 3.4 Observations and Statistical Infer- (4090d3b84e4784fb:p7:125:f741ee400667)
Symbol Meaning m, MFailure mode index and number of failure modes qm,t, Qm One-step probability for modemand its risk function

## 126 PDF p. 7: 3.4 Observations and Statistical Infer- (4090d3b84e4784fb:p7:126:b84891f4e55a)
pt State-conditional one-step probability of any failure, givenf t = 0

## 127 PDF p. 7: 3.4 Observations and Statistical Infer- (4090d3b84e4784fb:p7:127:2e43d20a69e2)
G, pG,t Mode subset and its one-step probability of at least one failure ˆpt Optional one-step failure-risk forecast from available decision history CRule aggregating mode-specific probabilities

## 128 PDF p. 7: 3.4 Observations and Statistical Infer- (4090d3b84e4784fb:p7:128:d719d19a96ba)
zt Failure-mode label (0 = outside failed state,m= modem)

## 129 PDF p. 7: 3.4 Observations and Statistical Infer- (4090d3b84e4784fb:p7:129:2f50cfbd59d6)
ft, dt Failure and downtime indicators

## 130 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:130:4a8cbe836806)
3.4.1 Information Available for Maintenance De- cisions The information available to the decision-maker depends on the reporting assumptions for the asset. The age com- ponents are latent, slat

## 131 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:131:42e011c59422)
t = (vt, Tt),

## 132 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:132:b6f8fdceffdf)
and the reported state fields are sobs

## 133 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:133:325c5da241cf)
t = (Ht, ut, dt, ˆ︁ft,ˆ︁zt).

## 134 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:134:204915f8e539)
The first three fields represent reported operating hours, schedule, and downtime. The observation law specifies when failure status ˆ︁ft and modeˆ︁zt are available. An observation law assigns probabilities to reports and signals given the asset state, scenario, and observation memory. Some variables are specified independently un- der their own law and can feed physical relations that derive other observations. Here “independent” refers to variables reported under their own law; it does not mean physically or statistically independent. For a generated variablei, its conditional law is X ind

## 135 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:135:3d9d061e1423)
i,t ∼G ψi (· |ξobs

## 136 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:136:5f40d31b0e1d)
i,t ),

## 137 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:137:40ae38423eed)
whereξ obs

## 138 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:138:599948d5cb0e)
i,t includes the relevant asset condition, scenario, and observation memory when the signal has temporal de-

## 139 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:139:4ff87f9bda95)
pendence, andψ i contains its law’s parameters. Separate

## 140 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:140:406212262708)
conditional laws for individual variables do not specify de- pendence among them; correlated variables require a joint observation law. The model can represent processed ob- servations. The maintenance policy uses these variables along with the reported state fields and past actions in the decision historyH t. A condition signal is a measured or processed observa- tion, such as vibration amplitude or leak rate, that can provide evidence about asset condition. A signal can carry information about one or more failure modes. Its value is an observation, distinct from latent age and from the failure probabilitiesq m,t andp t. The policy receives the observation vectoro t, a par- tial, potentially noisy view of the asset states t under the current scenario. It contains reported state fieldss obs t , in-

## 141 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:141:725e019bad4b)
spection findingsδ t, and observed variablesX t. Its con-

## 142 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:142:91785a0cf3ff)
ditional law is

## 143 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:143:fbe240ef0b0b)
ot ∼g θ(· |st, bt, ζt).(8)

## 144 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:144:08c5c69afc21)
The symbol∼means “is distributed according to,” and

## 145 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:145:f9fbac6c590b)
the dot ing θ(· |st, bt, ζt) stands for a possible value of

## 146 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:146:be7b692d5311)
the complete observation vector. The inspection findings and observed variables are additional to the reported state fields; they are not entries of the asset states t. The find-

## 147 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:147:eb97bd2610ff)
ingsδ t are optional. The lawg θ combines reported fields,

## 148 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:148:3831c98a0f30)
findings, and observed variables under the specified sce- nario input. When the law needs memory,b t represents that memory and the asset-specific model supplies its dy-

## 149 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:149:635af730b777)
namics. Otherwise the law depends ons t andζ t. Depen-

## 150 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:150:851f0933a5cb)
dence ofg θ on latent ages specifies how condition affects

## 151 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:151:fcebbc878278)
the distribution of signals; it does not make those ages observable. Neitherv t norT t is supplied as an observed state field or condition measurement ino t. An observed

## 152 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:152:9b756baa8433)
signal inX t or inspection finding inδ t can inform a main-

## 153 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:153:883835a7e287)
tenance decision before failure. A reported failure ˆ︁ft in- stead concerns a realized loss of function. None of these observations is the state-conditional failure probabilityp t; a policy may use a signal directly or infer a risk forecast from its history. The analyst chooses which candidate variables to mon-

## 154 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:154:390f1bf30023)
itor. LetI ⊆ {1, . . . , N}denote the set of independently

## 155 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:155:6a755050dfec)
generated variables available to the policy, whereNis the number of candidate variables. Each available vari- able has a costc i per interval, such as data handling or diagnostic effort. The observation contains the selected generated inputsX ind

## 156 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:156:06aab1a83225)
i,t fori∈ Iand any selected vari-

## 157 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:157:24369a580ad9)
ables derivable from those inputs. The reward charges an

## 158 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:158:72db17fb8dc1)
observation cost for the chosen set:C obs(I) = ∑︁

## 159 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:159:90ac66c8c42f)
i∈I ci.

## 160 PDF p. 7: 3.4.1 Information Available for Maintenance De- (4090d3b84e4784fb:p7:160:ed80c24bedee)
Physical relations for derived observations are defined below.

## 161 PDF p. 7: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p7:161:513f93482922)
3.4.2 Physical Relations and Derived Observa- tions LetY ind t collect physical variables specified independently of a chosen relation, such as operating variables, external environmental conditions, process inputs, and condition quantities not derived by that relation. LetY dep t collect the quantities that the relation determines. For admissi- ble inputs, the physical quantities satisfy Ydep

## 162 PDF p. 7: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p7:162:9cfb574cf759)
t =F phys

## 163 PDF p. 7: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p7:163:74d953f6c7a3)
(︁ Yind

## 164 PDF p. 7: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p7:164:8ec8847aa077)
t ;θ phys

## 165 PDF p. 7: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p7:165:a831a788f259)
)︁ ,(9) whereF phys collects the applicable physical relations and

## 166 PDF p. 7: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p7:166:2e8a2f1c4e40)
θphys their constants or calibrated parameters. These la-

## 167 PDF p. 8: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p8:167:e7ec38a08127)
bels distinguish quantities specified independently of the relation from its outputs; they do not assert statistical independence. A condition quantity inY ind t may still de- pend on latent asset condition. Physical quantities exist whether or not they are monitored. When they affect as- set evolution, the transition or failure-risk law uses them through the specified state and scenario inputs. External environmental conditions belong toY ind t ; they are not derived outputs. Separately, the variables available to the maintenance policy form a selected observation vector with generated and derived components:

## 168 PDF p. 8: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p8:168:dea3851d9ccd)
Xt = (Xind

## 169 PDF p. 8: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p8:169:e6846a3d9964)
t ,X dep t ). The underlying physical quantities represented inX t can be any selected subset of those inY ind t andY dep t . This is a selection of quantities, not an assertion that reported values equal physical values: measurements may be noisy or processed. The superscripts onX t describe how re- ported values are produced, rather than which part ofY t

## 170 PDF p. 8: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p8:170:3234337b10cc)
they represent. Inspection findingsδ t are separate fields

## 171 PDF p. 8: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p8:171:2c71217ed5b7)
ofo t.

## 172 PDF p. 8: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p8:172:23e19b23b783)
A commanded setting may be specified byζ t; its mea-

## 173 PDF p. 8: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p8:173:3fbb05731e9d)
sured realization is a distinct observation. Unobserved physical quantities remain outsideX t. If the inputs re- quired for a relation are observed, let ̃Xind t denote their reported values expressed in compatible units and in the relation’s valid domain. The corresponding derived obser- vation is Xdep

## 174 PDF p. 8: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p8:174:9cfb574cf759)
t =F phys

## 175 PDF p. 8: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p8:175:7f8b89c12e1d)
(︂ ̃Xind

## 176 PDF p. 8: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p8:176:8ec8847aa077)
t ;θ phys

## 177 PDF p. 8: 3.4.2 Physical Relations and Derived Observa- (4090d3b84e4784fb:p8:177:2e67e6be2f98)
)︂ . The relation must give a unique output for each admissi- ble input. Any domain projection is an explicit modeling assumption; a large adjustment can indicate a mismatch between the observation law and the physical relation. Measurement error in the reported inputs can makeX dep t differ from the underlyingY dep t . Computing a derived ob- servation adds no separate deterioration update or data- acquisition cost. A direct sensor reading of a dependent physical quantity is a separate, independently generated observation with its own error and acquisition cost. An observed quantity without a specified derivation requires its own observation law; an unobserved physical quantity need not belong to either part ofX t. The mapping is deterministic in this formulation. If an approximate physical relation is used, its parameters should be calibrated to the intended operating range; stochastic model discrepancy would require an additional explicit model and is not included in this basic formula- tion.

## 178 PDF p. 8: 3.4.3 Inference from Observations (4090d3b84e4784fb:p8:178:8ea687b8d0cb)
3.4.3 Inference from Observations LetH t denote the information available when the policy

## 179 PDF p. 8: 3.4.3 Inference from Observations (4090d3b84e4784fb:p8:179:0ae8d1cc395f)
choosesa t. Fort≥1, its observation–action sequence

## 180 PDF p. 8: 3.4.3 Inference from Observations (4090d3b84e4784fb:p8:180:8cb175aeccb1)
iso 0, a0, o1, a1, . . . , at−1, ot: the current observationo t is available, and the current actiona t has yet to be chosen.

## 181 PDF p. 8: 3.4.3 Inference from Observations (4090d3b84e4784fb:p8:181:52006ff09d89)
The history starts witho 0 att= 0. It can also include

## 182 PDF p. 8: 3.4.3 Inference from Observations (4090d3b84e4784fb:p8:182:932fb41c8c54)
scenario information available at the decision time. Inputs to the maintenance policy and its admissibility rule must be derived fromH t. The underlying latent ages and state-conditional failure probabilityp t are not sup- plied directly. Any virtual-age estimate or risk forecast used for decision support must be inferred from the avail- able history under the specified model; an estimate is not a direct observation of latent state. Virtual age can be estimated when an available signal carries enough information about the associated mode. The estimator depends on the observation law and its calibration. For an asset known to be outside the failed state, the one-step forecast averages the state-conditional failure probabilityp t over the inferred condition distribu- tion.

## 183 PDF p. 8: 3.4.3 Inference from Observations (4090d3b84e4784fb:p8:183:c5b916890b3c)
ˆpt := Pr

## 184 PDF p. 8: 3.4.3 Inference from Observations (4090d3b84e4784fb:p8:184:59590d0003ac)
θ

## 185 PDF p. 8: 3.4.3 Inference from Observations (4090d3b84e4784fb:p8:185:a64521f9bbf7)
(ft+1 = 1|f t = 0,H t) =E θ[pt |f t = 0,H t].

## 186 PDF p. 8: 3.4.3 Inference from Observations (4090d3b84e4784fb:p8:186:21246b226abd)
(10) The average reflects uncertainty about the asset’s current condition and any scenario inputs not yet available to the policy. The forecast ˆpt is a quantity for decision support; the transition still usesp t evaluated from the modeled physical state.

## 187 PDF p. 8: 3.5 Policy Layer and Interventions (4090d3b84e4784fb:p8:187:8239979a39f7)
3.5 Policy Layer and Interventions For each asset,Alists the maintenance tasks it supports, including no action. The categories include inspection (including standalone diagnostics), scheduled preventive maintenance (PM), condition-based maintenance (CBM), corrective maintenance (CM), and asset replacement. The action setAis fixed for an asset model, but the admissible actions at a decision time may depend on the information then available. Let At(Ht)⊆ A contain the actions allowed by the asset’s maintenance and operational constraints. Since the policy seesH t rather than the latent physical state, admissibility de- pends only on information available at the decision time.

## 188 PDF p. 8: 3.5.1 Diagnostics (4090d3b84e4784fb:p8:188:653c720fa812)
3.5.1 Diagnostics Inspection checks for evidence of a fault. Diagnostics in- vestigate the affected component, failure mode, or cause. Standalone diagnostic tasks belong to the inspection cat- egory. Their findings enter the observation law, and diag- nosis may identify a reported failure mode. Information- gathering alone does not rejuvenate virtual age. An action can combine diagnosis with restoration.

## 189 PDF p. 8: 3.5.2 Action Selection (4090d3b84e4784fb:p8:189:e02fb3b2c105)
3.5.2 Action Selection A candidate maintenance policy fixes the decision rule over the evaluation horizon. Its actions can vary with the observed history along each trajectory. A deterministic maintenance policy selects

## 190 PDF p. 8: 3.5.2 Action Selection (4090d3b84e4784fb:p8:190:f5a932ee7400)
at =π(H t)∈ At(Ht).(11)

## 191 PDF p. 8: 3.5.2 Action Selection (4090d3b84e4784fb:p8:191:b7cebe10c077)
A randomized maintenance policy drawsa t ∼π(· | Ht)

## 192 PDF p. 8: 3.5.2 Action Selection (4090d3b84e4784fb:p8:192:1b2a5d707450)
from a distribution supported onA t(Ht). Either type of

## 193 PDF p. 9: 3.5.2 Action Selection (4090d3b84e4784fb:p9:193:68b9fb83df63)
policy can produce different actions across trajectories as observations vary. Policies can use elapsed time, accumulated use, re- ported condition, or an inferred forecast. Each policy specifies its own decision rules using the information in Ht.

## 194 PDF p. 9: 3.5.2 Action Selection (4090d3b84e4784fb:p9:194:7f917ed9cd23)
Table 4: Maintenance Policy and Action Notation

## 195 PDF p. 9: 3.5.2 Action Selection (4090d3b84e4784fb:p9:195:51793b2d1352)
Symbol Meaning

## 196 PDF p. 9: 3.5.2 Action Selection (4090d3b84e4784fb:p9:196:393dad2fcbe2)
Ht, πAvailable decision history and

## 197 PDF p. 9: 3.5.2 Action Selection (4090d3b84e4784fb:p9:197:ba159e57829c)
maintenance policy AAsset-specific set of maintenance actions At(Ht) Admissible actions given the avail- able decision history

## 198 PDF p. 9: 3.5.2 Action Selection (4090d3b84e4784fb:p9:198:d864ac3e25c1)
at ∈ At(Ht) Selected admissible action

## 199 PDF p. 9: 3.5.2 Action Selection (4090d3b84e4784fb:p9:199:a301d01d8724)
φm(at) Mode-specific retained-age factor

## 200 PDF p. 9: 3.5.2 Action Selection (4090d3b84e4784fb:p9:200:30615d68f426)
in [0,1]

## 201 PDF p. 9: 3.5.3 Detection via Inspection and CBM (4090d3b84e4784fb:p9:201:a2b219c2ee09)
3.5.3 Detection via Inspection and CBM Inspection can reveal signs of degradation before func- tional failure. This possibility motivates condition mon-

## 202 PDF p. 9: 3.5.3 Detection via Inspection and CBM (4090d3b84e4784fb:p9:202:8c053a7378cd)
itoring and CBM [5, 35, 25, 11, 19]. When inspection

## 203 PDF p. 9: 3.5.3 Detection via Inspection and CBM (4090d3b84e4784fb:p9:203:cecaedfa0798)
is modeled, the observation lawg θ describes the findings

## 204 PDF p. 9: 3.5.3 Detection via Inspection and CBM (4090d3b84e4784fb:p9:204:4a35318a9053)
available to the policy. A finding from an inspection cho- sen attenters a later observation when reported; it cannot affecta t. The policy can then use it for CBM. The asset- specific observation model specifies detection performance and reporting delays.

## 205 PDF p. 9: 3.6 Performance and Cost Measures (4090d3b84e4784fb:p9:205:2a16f8bd4665)
3.6 Performance and Cost Measures

## 206 PDF p. 9: 3.6 Performance and Cost Measures (4090d3b84e4784fb:p9:206:5fcfade3a735)
LetT max ≥1 be the number of simulated intervals. The

## 207 PDF p. 9: 3.6 Performance and Cost Measures (4090d3b84e4784fb:p9:207:3a4a585b59aa)
actiona t is selected fort= 0, . . . , Tmax −1, ands Tmax is

## 208 PDF p. 9: 3.6 Performance and Cost Measures (4090d3b84e4784fb:p9:208:6e41f4747974)
the terminal state. Write the trajectory as

## 209 PDF p. 9: 3.6 Performance and Cost Measures (4090d3b84e4784fb:p9:209:d8f27c4dc826)
τ=

## 210 PDF p. 9: 3.6 Performance and Cost Measures (4090d3b84e4784fb:p9:210:fcfc4b8aa206)
(︁

## 211 PDF p. 9: 3.6 Performance and Cost Measures (4090d3b84e4784fb:p9:211:c1c2db089d90)
{(st, ot, at)}Tmax−1

## 212 PDF p. 9: 3.6 Performance and Cost Measures (4090d3b84e4784fb:p9:212:2a22a51d7767)
t=0 , sTmax

## 213 PDF p. 9: 3.6 Performance and Cost Measures (4090d3b84e4784fb:p9:213:d8fa332e9ac3)
)︁ . Each simulation interval uses its starting state for time and cost accounting and its ending state to identify tran- sitions, including a failure on the last step. Key perfor- mance indicators (KPIs) summarize reliability, availabil- ity, and cost over this horizon.

## 214 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:214:d67ae0d52fac)
3.6.1 Reward and Discounted Return The one-step reward combines the value of productive op- eration with maintenance, downtime, failure, and obser- vation costs:

## 215 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:215:ccd332b32027)
Rθ(st, at) =η run ut(1−d t)(1−f t)

## 216 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:216:7a192e5894cd)
−C maint(at) −C down utdt −C fail utft −C obs(I).

## 217 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:217:831795debd1c)
Hereη run is the value of one productive interval, and

## 218 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:218:61bcc3b87b51)
Cmaint(at) is the cost of actiona t. The model charges Cdown for each scheduled operating interval that starts in downtime andC fail for each scheduled operating interval that starts in the failed state. Neither charge applies when

## 219 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:219:e4c5e08155f1)
ut = 0; both apply whenu t = 1 and both flags are set.

## 220 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:220:836832a825c5)
The observation costC obs(I) applies every interval. The chosen observation setIis fixed for the run. Action cost is booked whena t is selected. If an action causes down- time ins t+1, its downtime cost is booked in the follow- ing interval when that interval lies within the evaluation

## 221 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:221:93e805b5ec62)
horizon andu t+1 = 1. Terminal-state downtime adds no

## 222 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:222:2ef6e1c2b4b5)
downtime cost within this horizon. The expected discounted return evaluates a supplied maintenance policy over the horizonT max and provides one possible objective for policy optimization.

## 223 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:223:0fe0f526c5bf)
Jθ(π) =E π

## 224 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:224:001fef79bd17)
[︄Tmax−1∑︂

## 225 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:225:0eb4f782edc9)
t=0

## 226 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:226:eb58a5169814)
γtRθ(st, at)

## 227 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:227:c46d00a1923e)
]︄ .(12)

## 228 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:228:b373eaa7c594)
Hereγ∈(0,1] is the discount factor;γ= 1 gives the

## 229 PDF p. 9: 3.6.1 Reward and Discounted Return (4090d3b84e4784fb:p9:229:46e77be6f700)
undiscounted finite-horizon return.

## 230 PDF p. 9: 3.6.2 T rajectory-Based Evaluation (4090d3b84e4784fb:p9:230:ba7a995f19c6)
3.6.2 T rajectory-Based Evaluation The discounted return gives one aggregate score. The tra- jectory measures below report reliability, availability, and cost separately, following reliability engineering [28] and asset-management practice [16]. Under a supplied pol-

## 231 PDF p. 9: 3.6.2 T rajectory-Based Evaluation (4090d3b84e4784fb:p9:231:a0e51cf4cf0e)
icyπ,P θ andg θ induce a distribution over trajectories.

## 232 PDF p. 9: 3.6.2 T rajectory-Based Evaluation (4090d3b84e4784fb:p9:232:956199a16a7f)
Sample averages of defined trajectory measures estimate policy-level expectations; comparisons should report sam- pling uncertainty.

## 233 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:233:33f52b6a7507)
3.6.3 Availability Measures Time-based measures use the simulated schedule and fail- ure and downtime indicators. Productive uptimeU, downtime during scheduled operationD, and operational availabilityA o are

## 234 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:234:1cf81af143cb)
U=

## 235 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:235:91c0f2fe8514)
Tmax−1∑︂

## 236 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:236:0eb4f782edc9)
t=0

## 237 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:237:a9b5ed10945a)
ut(1−d t)(1−f t) ∆t,

## 238 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:238:feac43d40618)
D=

## 239 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:239:91c0f2fe8514)
Tmax−1∑︂

## 240 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:240:0eb4f782edc9)
t=0

## 241 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:241:a6c4fa1c2358)
utdt ∆t,

## 242 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:242:af7756d83c10)
Ao = U

## 243 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:243:ce10e52e2dc3)
U+D , U+D >0.

## 244 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:244:71fb6fc4af6b)
Scheduled idle intervals (u t = 0) enter neitherUnor

## 245 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:245:417477029ada)
D, including intervals withd t = 1. Downtime includes

## 246 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:246:8b315937a967)
failure and maintenance outages during scheduled oper-

## 247 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:247:68917a10b9c1)
ation. Sincef t = 1 impliesd t = 1 in feasible states,

## 248 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:248:59dd197e1c53)
U+D= ∑︁Tmax−1

## 249 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:249:4b1f4c33b43d)
t=0 ut∆t:A o is productive time divided

## 250 PDF p. 9: 3.6.3 Availability Measures (4090d3b84e4784fb:p9:250:11c205f458a5)
by scheduled operating time, and is undefined when no operation is scheduled.

## 251 PDF p. 9: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p9:251:aad9b244f9fd)
3.6.4 Reliability and Maintainability KPIs LetFdenote the state indices at which a new failure is registered:

## 252 PDF p. 9: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p9:252:e23943df061b)
F={t∈ {1, . . . , Tmax}:f t−1 = 0, ft = 1}.

## 253 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:253:5c83c09226e9)
This set includes failures on the last simulated transition. A failure already present at initialization does not count as a new event. Mean time between failures (MTBF).The operat- ing hours accumulated during the simulation areH Tmax − H0. The mean time between failures is

## 254 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:254:04c9df2316fe)
MTBF = HTmax −H 0

## 255 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:255:2524fa960f09)
|F | when at least one simulated failure occurs. This measure is operating time per failure. Horizon failure probability .The probability of at least one failure over the horizon is

## 256 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:256:b16c6d6aae7c)
PF (π) = Pr(|F | ≥1).(13)

## 257 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:257:a9cdd862a49a)
It measures whether any new failure occurs, and can re- spond differently to a change in maintenance policy. This policy-level outcome differs from the state-conditional one-step failure probabilityp t and the decision-time fore- cast ˆpt. For a 7-, 30-, or 90-day assessment, choose Tmax∆tto match the reporting horizon and evaluate the resulting policy trajectories. The one-step probability can change as the asset state and scenario evolve.

## 258 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:258:3ea33698b085)
Mean time to repair (MTTR).For each failuret f ∈

## 259 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:259:cb2727723a09)
F, lett rep(tf ) be the first state indext > tf at whichf t =

## 260 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:260:53073f13d7aa)
dt = 0, if observed byT max. LetF rep be the subset with

## 261 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:261:8c706fd6bdef)
an observed completion. Here time to repair is elapsed time from failure to restored availability. It includes any time spent waiting for repair. The mean for completed repairs is

## 262 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:262:c54c89132c41)
MTTR = 1

## 263 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:263:7a3486853a2f)
|Frep|

## 264 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:264:e95141861fed)
∑︂

## 265 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:265:78bcb0bb5cc7)
tf ∈Frep

## 266 PDF p. 10: 3.6.4 Reliability and Maintainability KPIs (4090d3b84e4784fb:p10:266:71e95e6506f4)
(︁ trep(tf )−t f )︁ ∆t. Failures without a recorded repair completion byTmax are right-censored: their repair time exceeds the time remain- ing in the horizon. The completed-repair mean is unde- fined whenF rep is empty and can underrepresent longer repairs. Report the number of censored repairs alongside it.

## 267 PDF p. 10: 3.6.5 Cost Measures (4090d3b84e4784fb:p10:267:6265dae2d255)
3.6.5 Cost Measures The total realized cost sums the cost terms in the one-step reward:

## 268 PDF p. 10: 3.6.5 Cost Measures (4090d3b84e4784fb:p10:268:a66e3dfe2ceb)
C tot =

## 269 PDF p. 10: 3.6.5 Cost Measures (4090d3b84e4784fb:p10:269:91c0f2fe8514)
Tmax−1∑︂

## 270 PDF p. 10: 3.6.5 Cost Measures (4090d3b84e4784fb:p10:270:0eb4f782edc9)
t=0

## 271 PDF p. 10: 3.6.5 Cost Measures (4090d3b84e4784fb:p10:271:f93787d6400f)
[︁ Cmaint(at) +C obs(I) +u t(Cdowndt +C failft) ]︁ . Cost per operating hour is

## 272 PDF p. 10: 3.6.5 Cost Measures (4090d3b84e4784fb:p10:272:4d77bf891355)
CPUH = C tot

## 273 PDF p. 10: 3.6.5 Cost Measures (4090d3b84e4784fb:p10:273:cad8f29c2109)
HTmax −H 0 , defined only when operating hours accrue.

## 274 PDF p. 10: 3.7 Decision Layer (4090d3b84e4784fb:p10:274:52234e3757eb)
3.7 Decision Layer Comparative policy assessmentTo compare mainte- nance policies, specify a baseline and one or more alter- natives. Evaluate each from the same initial condition, using the same model, operating scenario, and time hori- zon. Each policy acts on observations generated by (8) and selects actions according to (11) along its own tra-

## 275 PDF p. 10: 3.7 Decision Layer (4090d3b84e4784fb:p10:275:29b54548d68c)
jectories. Compare the horizon failure probabilityP F (π),

## 276 PDF p. 10: 3.7 Decision Layer (4090d3b84e4784fb:p10:276:4d21c0ef75ad)
availability, and cost, and report the sampling uncertainty when these quantities are estimated from sampled trajec- tories. Adding or removing one task while retaining the other rules gives a model-based comparison of that task’s effect within the specified policy and scenario. Constrained policy optimizationCandidate policies may differ in PM thresholds on time or accumulated expo- sure, inspection frequency, or condition thresholds. The

## 277 PDF p. 10: 3.7 Decision Layer (4090d3b84e4784fb:p10:277:32fa0d4134ca)
analyst specifies the allowed policies Π, the objective, and

## 278 PDF p. 10: 3.7 Decision Layer (4090d3b84e4784fb:p10:278:97e116ad5f4d)
any requirements. One option is to maximize the expected

## 279 PDF p. 10: 3.7 Decision Layer (4090d3b84e4784fb:p10:279:cf441a58075f)
discounted returnJ θ(π) from (12), subject to a horizon

## 280 PDF p. 10: 3.7 Decision Layer (4090d3b84e4784fb:p10:280:2da9bff6ffa9)
failure-probability limit: max

## 281 PDF p. 10: 3.7 Decision Layer (4090d3b84e4784fb:p10:281:03da27118d48)
π∈Π

## 282 PDF p. 10: 3.7 Decision Layer (4090d3b84e4784fb:p10:282:2a3b0ab15f73)
Jθ(π) subject toP F (π)≤ε,(14)

## 283 PDF p. 10: 3.7 Decision Layer (4090d3b84e4784fb:p10:283:05fa0f0fc4e1)
whereεcaps the probability of at least one failure over

## 284 PDF p. 10: 3.7 Decision Layer (4090d3b84e4784fb:p10:284:2fb2df9bede0)
the evaluation horizon, defined in (13). Each candidate is evaluated using the same trajectory measures. The choice depends on the assumed dynamics, costs, and scenario. Over the fixed horizonT max, the model reports mul- tiple policy-level measures, including expected total cost,

## 285 PDF p. 10: 3.7 Decision Layer (4090d3b84e4784fb:p10:285:cc2edb5937e6)
PF (π), and expected uptime. Equation (14) optimizes one

## 286 PDF p. 10: 3.7 Decision Layer (4090d3b84e4784fb:p10:286:057f3013d86b)
return subject to a failure-probability constraint. Treat- ing these measures as separate objectives instead gives a multiobjective problem. Lower cost and failure probabil- ity, and higher uptime are preferred. A feasible policy is Pareto efficient if no other feasible policy improves one measure without worsening any other. The resulting fron- tier depends on the candidate policy class, constraints, and model parameters. 4 Discussion and Conclusions

## 287 PDF p. 10: 4.1 Strengths and Limitations of the (4090d3b84e4784fb:p10:287:4637d953ee91)
4.1 Strengths and Limitations of the Mathematical Framework StrengthsShared transition, observation, and outcome laws allow policy comparisons from a common modeled starting condition. Separating state-conditional failure probabilityp t from observed signals and forecasts ˆp t clarifies what a maintenance policy can know. Explicit restoration factors make repair assumptions visible for sensitivity analysis; their effect on later risk still depends on the specified failure law. Identifying virtual ageVirtual age is a latent, model- defined summary of deterioration. Different combinations of virtual age and risk model parameters can explain the same observed failure times. Predictive accuracy on held- out failures therefore gives evidence about the combined

## 288 PDF p. 11: 4.1 Strengths and Limitations of the (4090d3b84e4784fb:p11:288:3c79c16dfd6a)
model. It cannot establish the virtual age of an individual asset at a given time. Inferring virtual age requires an informative, calibrated observation law and records that distinguish condition changes from changes in operating context. Joint esti- mation of virtual age and model parameters remains an open question. Dependence among failure modesThe product ag- gregation in Section 3.3 assumes failure events are inde- pendent after conditioning on the modeled state and sce- nario. Effects of shared service conditions omitted from that state, common-cause shocks, or cascading failures can leave the modes dependent. Their individual proba- bilitiesq m,t then do not determine the probability of any failure or its assigned mode label. Such cases require ad- ditional joint-event assumptions or shared state, with a mode-label law consistent with the chosen joint law. A fu- ture extension could use a structural causal model [26] to represent shared causes and directed propagation among mode states, then derive a joint transition law for group failure probabilities and failure-mode labels. Grouping modes by component or mechanism is for reporting and does not define causal links. A causal extension would re- quire engineering assumptions about those links and ev- idence to assess them; it is not specified by the current marginal mode failure probabilities. Model assumptions and measuresA coarse time step can obscure the order of events within an interval.

## 289 PDF p. 11: 4.1 Strengths and Limitations of the (4090d3b84e4784fb:p11:289:110dc0925fdb)
Predictions depend on the assumed repair effects and on how operating inputs enter the risk law. A change in service conditions requires a law calibrated for the rele- vant conditions. Changes in load profile, ambient condi- tions, or process conditions cannot be inferred from an unchanged age-only risk curve. Long maintenance tasks may require richer state and action models than those specified here.

## 290 PDF p. 11: 4.2 Validation Challenges and Open (4090d3b84e4784fb:p11:290:1a7b7ff44c72)
4.2 Validation Challenges and Open Questions V erificationSimulation methodology distinguishes in- ternal consistency checks from validation against indepen- dent evidence [22, 31]. Relevant checks include normal- ization of probability laws, preservation of feasible states, consistency of the event order, and agreement with ana- lytical special cases. These checks establish consistency with the stated assumptions, rather than agreement with the behavior of a real asset. Parameter and output validationValidation con- cerns both the parameter values supplied to the model and the predictions and outcomes those parameters produce. This requires tracing parameter values to their engineer- ing sources or estimation data, checking their units, plau- sible ranges, and operating domain, and assessing sensi- tivity to uncertain values. These checks support, but do not replace, comparison of model outputs with indepen- dent observations. The present study specifies the math- ematical formulation and the evidence needed to assess its parameters and results; asset-specific estimation and empirical validation remain open. Indirect validationWhen controlled equipment tri- als are impractical, historical sensor readings, operat- ing records, maintenance work orders, and failure his- tories can provide evidence about the model’s predic- tions [21, 31]. Predictions can be compared with condition signals, failure timing and modes, and downtime on assets

## 291 PDF p. 11: 4.2 Validation Challenges and Open (4090d3b84e4784fb:p11:291:50a37137a60f)
or periods held out from calibration. Well-documented service events can also be used to check whether changes in observable quantities after maintenance agree with the model under similar operating conditions. Rare failures and incomplete records limit these comparisons. Evidence for policy comparisonsMaintenance work orders often respond to signs of degradation that are only partly recorded. Agreement with historical outcomes pro- vides evidence for prediction under observed conditions. Establishing whether an alternative maintenance policy would have performed better requires additional evidence about intervention effects. Empirical validation of the IAM and the reliability of policy rankings remain open.

## 292 PDF p. 11: 4.3 Outlook (4090d3b84e4784fb:p11:292:214144d992b9)
4.3 Outlook The IAM can serve as a world model for studying sequen- tial maintenance decisions: its transition and observation laws relate available evidence and interventions to future asset condition and outcomes. Sensor observations could inform estimates of hidden condition and the assessment of subsequent maintenance options. This connection mo- tivates research toward Physical AI for industrial main- tenance, alongside policy search and learning. Reliable recommendations would depend on validating the asset dynamics, intervention effects, and policy comparisons in the intended operating setting.

## 293 PDF p. 11: 4.4 Conclusion (4090d3b84e4784fb:p11:293:a58a54a0b2df)
4.4 Conclusion The IAM provides a mathematical framework for indus- trial asset maintenance and policy assessment by con- necting physical time dynamics, mode-specific failure risk, partial observation, maintenance actions, and trajectory outcomes. Empirical assessment of parameters, predic- tions, and policy rankings is the next step toward using the framework for decision support.
