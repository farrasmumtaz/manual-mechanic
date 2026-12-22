# MIRA: Safety-Constrained Multi-Agent Reinforcement Learning for Joint Prescriptive Maintenance and Production Rescheduling in Industrial IoT

Authors: Md. Ashraful Babu; Ali AlArjani; Mohamed Lahby
Source: https://doi.org/10.3390/fi18080430
License: CC-BY-version-unspecified
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (a77ab47e5b974117:p1:1:d314049b88bb)
Abstract Industrial IoT maintenance often stops at health prediction, leaving maintenance, reschedul- ing, safety, and communication to separate decision processes. This study presents MIRA, a safety-constrained graph-based multi-agent reinforcement learning architecture for joint prescriptive maintenance, production rescheduling, and event-triggered communication. Machine condition was estimated from CNC milling data using temporal convolutional models; because predictive uncertainty failed a predefined validation gate, the controller used deterministic health estimates. Evaluation covered five controllers, six simulated scenarios, and 1800 matched episodes. Relative to Graph-MAPPO, MIRA reduced opera- tional cost by 9.38%, weighted tardiness by 28.10%, unexpected failures by 17.39%, message count by 84.98%, and transmitted data by 83.83%, while increasing on-time completion by 23.55%, without a detectable difference in corrected critical-message recall. Across the three independently trained seeds, failures, safety violations, and message count favored MIRA consistently, whereas cost and tardiness favored MIRA in two seeds. Disabling the execu- tion shield increased safety violations from 0 to 3.56 per episode. Post-training variation in the projected-health safe-start threshold from 0.124 to 0.132 produced no safety violations and only small changes in aggregate operational outcomes. Cross-domain health trans-

## 2 PDF p. 1: Abstract (a77ab47e5b974117:p1:2:425dc1c98e57)
fer to PHM 2010 failed without adaptation. The results support simulator-level decision coordination, while broader replication, variable-size deployment, and factory validation remain necessary. Keywords: Industrial Internet of Things; prescriptive maintenance; production rescheduling; multi-agent reinforcement learning; heterogeneous graph; safety-constrained control; event- triggered communication

## 3 PDF p. 1: 1. Introduction (a77ab47e5b974117:p1:3:9e72485ba96b)
1. Introduction Industrial manufacturing is increasingly managed as a connected decision environ- ment in which machines, sensors, edge devices, production resources, and factory-level services exchange information continuously. The Industrial Internet of Things (IIoT) and the IoT–edge–cloud continuum make it possible to process time-sensitive signals near Future Internet 2026, 18, 430 https://doi.org/10.3390/fi18080430

## 4 PDF p. 2: 1. Introduction (a77ab47e5b974117:p2:4:4264d5e0e1a0)
physical assets while retaining cloud resources for model training and system-wide coor- dination [1,2]. This connectivity, however, does not resolve the operational consequences of equipment deterioration. When a machine-health indicator worsens, the factory must decide whether production may continue, whether maintenance should be initiated, which jobs require reassignment, and which information must be communicated without delay. These decisions are tightly coupled. An early intervention may protect the equipment but disrupt urgent orders, whereas delayed maintenance can preserve short-term throughput while increasing the likelihood of failure, extended downtime, or unsafe operation. Effec- tive IIoT intelligence must therefore move beyond prediction and coordinate maintenance, production, safety, and communication within a common decision loop. Safety is therefore treated as an execution requirement rather than as an auxiliary performance indicator. The learned actors may propose actions that are attractive under the shared operational objective, but a proposal is not applied until production feasibility, maintenance resource availability, projected machine condition, and active interlocks have been checked. The central question is whether this hard pre-execution protection can be combined with distributed learning without forfeiting the operational and communication benefits of coordinated control.

## 5 PDF p. 2: 1. Introduction (a77ab47e5b974117:p2:5:7dc4c2c95f9a)
In recent years, growing research attention has been directed toward health-state monitoring and prognosis for industrial equipment and critical components. A wide range of data-driven methods, optimization models, and learning-based strategies have been developed; however, these advances are often treated separately, leaving limited support for the joint coordination of maintenance, rescheduling, safety enforcement, and selective communication.

## 6 PDF p. 2: 1.1. Machine Health and Prescriptive Maintenance (a77ab47e5b974117:p2:6:892f744245e1)
1.1. Machine Health and Prescriptive Maintenance Condition monitoring and remaining-useful-life (RUL) estimation provide the health information needed for maintenance decisions. Recent machining datasets support the development of data-driven tool-condition models under realistic operating variability [3], while probabilistic prognostic studies have improved the representation of uncertainty through Bayesian deep learning, stochastic degradation models, and prediction inter- vals [4,5]. Reinforcement learning (RL) has subsequently been used to translate health estimates into maintenance actions. Existing examples include preventive maintenance for serial production lines [6], flexible assembly-line maintenance [7], probabilistic RUL- informed maintenance [5], combinatorial prescriptive-maintenance decisions [8], and risk- aware or uncertainty-aware maintenance scheduling [ 9,10]. These studies mark a clear progression from prognosis to prescription, but most remain asset-centered. Production queues, precedence relations, alternative routing, and IIoT communication are generally outside the maintenance policy. Moreover, uncertainty estimates are not always shown to improve downstream decisions.

## 7 PDF p. 2: 1.2. Joint Maintenance and Production Scheduling (a77ab47e5b974117:p2:7:7f94ee32b7eb)
1.2. Joint Maintenance and Production Scheduling The interdependence between maintenance and production has been addressed through optimization, simulation, and RL. Early RL formulations jointly considered pro- duction, maintenance, and quality control [11], while later work integrated flexible main- tenance with deteriorating single-machine schedules [12], preventive maintenance with multi-state production systems [13], and distributed dynamic coordination through model predictive control and Benders decomposition [ 14]. Real-time flexible job-shop models further incorporated machine deterioration, random breakdowns, job arrivals, due-date changes, and condition-based maintenance [15]. More recent studies extended the deci- sion scope to demand, spare-parts planning, quality inspection, and variable replacement

## 8 PDF p. 3: 1.2. Joint Maintenance and Production Scheduling (a77ab47e5b974117:p3:8:cb0d75d7316c)
thresholds [16–19]. A conceptual review nevertheless found that integrated prescriptive- maintenance and production-planning models remain highly use-case-specific and often omit important interactions among objectives, decision variables, and operational environ- ments [20]. Multi-agent reinforcement learning (MARL) has improved the ability to represent distributed decisions. Cooperative agents have been used for multi-level preventive main- tenance [21], predictive maintenance of parallel machines and technician allocation [22], and joint condition-based maintenance and production scheduling [ 23]. Ding et al. [ 24] further combined RUL prediction with production and maintenance agents for adaptive real-time scheduling. These contributions establish joint maintenance–production learning as an active research field. The remaining weakness is operational assurance: learned actions are typically accepted through reward design, predefined constraints, or action abstraction, with limited provision for revising a technically admissible but unsafe or disruptive decision immediately before execution.

## 9 PDF p. 3: 1.3. Graph-Based and Multi-Agent Scheduling (a77ab47e5b974117:p3:9:70bb6202659f)
1.3. Graph-Based and Multi-Agent Scheduling Dynamic manufacturing systems are difficult to represent with fixed-length state vectors because the number of jobs, feasible routes, machine states, and active distur- bances changes over time. Graph and multi-agent models address this problem by pre- serving relational structure. Distributed MARL has been applied to online smart-factory scheduling [25], cloud-manufacturing tasks with graph convolution [26], self-organizing production under stochastic processing times and breakdowns [ 27], and dynamic job shops under centralized training and decentralized execution [28]. Related work has in- troduced multi-action deep RL [29], hierarchical RL for large-scale flexible job shops [30], graph reinforcement learning with auxiliary strategies [31], and graph-attention actor–critic scheduling [32]. These methods improve scalability and reduce reliance on hand-crafted state vectors, yet their emphasis is primarily on production dispatching. Machine degra- dation, maintenance resources, safety interlocks, and communication states are seldom represented together.

## 10 PDF p. 3: 1.4. Safety-Constrained and Communication-Efficient Coordination (a77ab47e5b974117:p3:10:c4e31fe85c13)
1.4. Safety-Constrained and Communication-Efficient Coordination Safety and communication introduce two additional constraints that reward optimiza- tion alone cannot reliably resolve. Penalty terms discourage unsafe behavior but do not ensure that every proposed action is suitable for execution. Basic action masking removes impossible choices, such as assigning an operation to an ineligible machine, but may not capture conflicts involving projected machine condition, production urgency, maintenance timing, or shared resources. Safe MARL has demonstrated the value of a post-policy filter in generation-unit maintenance and bidding [33]; however, that setting does not address degradation-aware production rescheduling. Communication is equally important in distributed IIoT control. Continuous state exchange can overload constrained links and delay urgent information. Event-triggered MARL has shown that agents can learn when communication is worth its bandwidth cost [34], while edge-oriented IIoT research has emphasized distributed orchestration and real-time resource allocation [1,2]. Yet communication-efficient MARL is usually evaluated in generic cooperative tasks, whereas maintenance–production studies commonly assume complete and cost-free information exchange. The unresolved manufacturing question is whether routine traffic can be suppressed without losing messages associated with abrupt degradation, safety intervention, or route infeasibility.

## 11 PDF p. 4: 1.5. Research Gap and Contribution of This Study (a77ab47e5b974117:p4:11:87d3a1de5daa)
1.5. Research Gap and Contribution of This Study The literature has established effective methods for health prediction, prescriptive maintenance, joint scheduling, graph-based reinforcement learning, safe control, and selective communication. The remaining problem is their operational integration. Lim- ited evidence is available for a single IIoT decision process that converts machine-health estimates into maintenance and rescheduling actions, represents changing production and resource relationships, enforces hard safety requirements immediately before execu- tion, and suppresses routine communication without losing critical operational messages.

## 12 PDF p. 4: 1.5. Research Gap and Contribution of This Study (a77ab47e5b974117:p4:12:de27acb27c9e)
Table 1 represents MIRA relative to representative studies and identifies the remaining

## 13 PDF p. 4: 1.5. Research Gap and Contribution of This Study (a77ab47e5b974117:p4:13:296940826462)
capability gaps.

## 14 PDF p. 4: 1.5. Research Gap and Contribution of This Study (a77ab47e5b974117:p4:14:0e89ba787cac)
Table 1. Comparison of representative studies with the integrated capabilities addressed by MIRA.

## 15 PDF p. 4: 1.5. Research Gap and Contribution of This Study (a77ab47e5b974117:p4:15:3dbeb3647cf7)
Study Method and Decision Scope Main Contributions Scope Relative to MIRA Huang et al. [6] Deep reinforcement learning for preventive maintenance in serial production lines Production-state-informed maintenance timing Maintenance is optimized without dynamic job rescheduling, graph representation, safety repair, or communication control Paraschos et al. [11], Wang et al. [12], and Yang et al. [13] Reinforcement learning models for combined production, maintenance, and quality-related decisions Joint treatment of deterioration and production performance The models use centralized and comparatively simplified system representations without heterogeneous graph learning, distributed execution, or selective communication Rokhforoz and Fink [14] Distributed maintenance and production scheduling using model predictive control and Benders decomposition Coordinated decision-making across production units The method depends on explicit system models and iterative optimization rather than a reusable graph-conditioned multi-agent policy Ghaleb et al. [15] Real-time flexible job-shop scheduling with machine deterioration, breakdowns, and condition-based maintenance Integrated response to production and maintenance disturbances Metaheuristic replanning does not provide learned decentralized execution, explicit action repair, or communication-aware coordination Su et al. [21] Cooperative multi-agent reinforcement learning for multi-level preventive maintenance Coordination of maintenance

## 16 PDF p. 4: 1.5. Research Gap and Contribution of This Study (a77ab47e5b974117:p4:16:b7742143aeaf)
decisions among multiple agents The decision scope is limited mainly to maintenance and does not include dynamic operation routing or event-triggered IIoT communication Ruiz Rodríguez et al. [22] Multi-agent deep reinforcement learning for predictive maintenance of parallel machines Joint maintenance and technician allocation Production sequencing, job tardiness, heterogeneous production relations, and communication decisions are not optimized jointly Wang et al. [26], Liu et al. [28], Lei et al. [30], Liu et al. [31], and Liu et al. [32] Graph-based and multi-agent reinforcement learning for dynamic manufacturing scheduling Relational state representation and rapid scheduling under changing shop conditions The graph models primarily describe jobs, operations, and machines; degradation-driven maintenance, safety intervention, and IIoT communication are generally excluded Lee and Mitici [5], Goby et al. [8], Xu and Zhang [9], and Walia and Kumar [10] Probabilistic, combinatorial, risk-aware, and uncertainty-aware reinforcement learning for prescriptive maintenance Conversion of prognostic information into maintenance decisions The policies remain largely asset-centered and do not coordinate maintenance with flexible job-shop rescheduling and network communication Zhang et al. [23] Counterfactual-attention MARL for joint condition-based maintenance and production scheduling Cooperative maintenance–production decision-making The policy does not include a separate

## 17 PDF p. 4: 1.5. Research Gap and Contribution of This Study (a77ab47e5b974117:p4:17:c13659ca5e0c)
pre-execution mechanism for repairing unsafe actions or an event-triggered communication policy Rokhforoz et al. [33] Safe multi-agent reinforcement learning with a predicted safety filter Post-policy screening of unsafe maintenance and bidding actions The method is developed for power-generation units and does not address machine-health-informed shop-floor rescheduling or IIoT traffic Hu et al. [34] Event-triggered communication for bandwidth-constrained multi-agent reinforcement learning Learned suppression of unnecessary inter-agent messages The communication method is evaluated on general cooperative tasks rather than degradation-aware maintenance and production systems

## 18 PDF p. 5: 1.5. Research Gap and Contribution of This Study (a77ab47e5b974117:p5:18:d136de637d30)
Table 1. Cont.

## 19 PDF p. 5: 1.5. Research Gap and Contribution of This Study (a77ab47e5b974117:p5:19:b0d190c262f6)
Study Method and Decision Scope Main Contributions Scope Relative to MIRA Zhang et al. [18] and Zhang et al. [19] Integrated production scheduling, condition-based maintenance, replacement-threshold selection, and spare-parts ordering Broader consideration of production and maintenance resources The formulations rely on centralized optimization and do not jointly learn distributed policies, safety repair, and selective communication Ding et al. [24] RUL-informed multi-agent deep reinforcement learning for adaptive production and maintenance scheduling Real-time coordination between production and maintenance agents Explicit action repair, heterogeneous resource representation, and communication-volume control are not included in the joint policy MIRA (proposed) Graph-based multi-agent deep reinforcement learning for health-informed maintenance, production rescheduling, and IIoT communication Heterogeneous graph learning, centralized training with decentralized execution, safety-constrained action repair, and event- triggered communication Evaluated in simulation with deterministic operational health input after the uncertainty-validation gate was not satisfied Aim and Objectives The aim was to determine whether graph-conditioned multi-agent reinforcement learning with hard pre-execution safety enforcement can coordinate maintenance, produc- tion rescheduling, and IIoT communication more effectively than learned and conventional

## 20 PDF p. 5: 1.5. Research Gap and Contribution of This Study (a77ab47e5b974117:p5:20:a5dc30151768)
controllers. The objectives were to: (i) construct a leakage-safe machine-health input and typed manufacturing graph; (ii) develop coordinated maintenance, scheduling, and communication actors with soft failure/safety constraints and hard action repair; and (iii) evaluate operational performance, safety, communication demand, checkpoint stability, and robustness under controlled disturbances. Hypotheses Three hypotheses were examined: H1, MIRA reduces cost, tardiness, and failures and increases on-time completion relative to Graph-MAPPO; H2, removing the execution shield from the same trained policy increases safety violations; and H3, MIRA reduces communication demand relative to Graph-MAPPO without a material reduction in critical- message recall. Contributions The contribution of this study lies in the manufacturing-specific integration of estab- lished learning components rather than in the individual use of temporal convolution, heterogeneous graph attention, MAPPO, or centralized training with decentralized execu- tion. The principal contributions are as follows: • We developed MIRA, a graph-conditioned multi-agent architecture that jointly coor- dinates health-informed maintenance, production rescheduling, and event-triggered IIoT communication. • We implemented a hard execution-safety layer that applies feasibility masking, mainte- nance resource checks, projected-health screening, interlocks, and deterministic action

## 21 PDF p. 5: 1.5. Research Gap and Contribution of This Study (a77ab47e5b974117:p5:21:1bceced8ec77)
repair before execution. Disabling this layer increased safety violations from 0 to 3.56 per episode and operational cost from 242.24 to 262.85. • We designed an event-triggered communication mechanism with a mandatory critical- event bypass. Relative to Graph-MAPPO, MIRA reduced message count by 84.98% and transmitted data by 83.83%, without a statistically detectable difference in cor- rected critical-message recall. • We evaluated MIRA against two learned controllers and two conventional maintenance– scheduling methods. Relative to Graph-MAPPO, MIRA reduced operational cost,

## 22 PDF p. 6: 1.5. Research Gap and Contribution of This Study (a77ab47e5b974117:p6:22:c4de94ae55b3)
weighted tardiness, and unexpected failures by 9.38%, 28.10%, and 17.39%, respec- tively, while increasing on-time completion by 23.55%. The remainder of the paper is organized as follows. Section 2 describes the data, man- ufacturing and communication environments, MIRA architecture, safety mechanism, base- lines, and statistical analysis. Section 3 presents health-estimation, controller-comparison, safety, checkpoint, and robustness results. Section 4 discusses the findings, limitations, and industrial implications.

## 23 PDF p. 6: 2. Materials and Methods (a77ab47e5b974117:p6:23:f93715918a63)
2. Materials and Methods

## 24 PDF p. 6: 2.1. Study Design and Computational Workflow (a77ab47e5b974117:p6:24:9e08d869ba27)
2.1. Study Design and Computational Workflow The study combined machine-condition data from two CNC milling sources with a discrete-event model of a dynamic flexible job shop and a controlled Industrial Internet of Things (IIoT) communication environment. The real data were used to construct and assess the machine-health estimator. Maintenance, dispatching, rescheduling, safety, and communication policies were then evaluated in simulation because the two public datasets do not contain the production queues, maintenance resource states, network conditions, or counterfactual operational decisions required for policy learning. This separation also prevented simulated production outcomes from being presented as measurements obtained from a physical factory. The resulting workflow comprised four linked stages. First, cycle-level condition records were converted into normalized machine-health trajectories using leakage-safe, tool- grouped partitions. Second, a temporal convolutional network (TCN) produced the health estimate used by the control environment. Third, the manufacturing state was represented as a dynamic heterogeneous graph containing machines, jobs, operations, maintenance resources, and the IIoT network state. Finally, graph-conditioned maintenance, scheduling, and communication actors proposed coordinated actions, after which a deterministic safety

## 25 PDF p. 6: 2.1. Study Design and Computational Workflow (a77ab47e5b974117:p6:25:e54755a1c425)
layer checked feasibility and projected health before execution. Figure 1 summarizes the

## 26 PDF p. 6: 2.1. Study Design and Computational Workflow (a77ab47e5b974117:p6:26:4f29f97b925e)
device–edge–factory organization used in the experiments. Controller assessment comprised a five-method operational comparison and four fo- cused analyses. Graph-MAPPO, MIRA without Safety Constraints, MIRA, CBM-EDD, and CBM-Beam were evaluated with matched scenario and random-number conditions. The validation-selected MIRA checkpoints were also examined with the execution shield disabled, compared with the latest training checkpoints, tested under graded degrada- tion, production-load, sensing, missing-observation, and network perturbations, and re- evaluated under lower and higher projected-health dispatch start margins. Independent- seed summaries were additionally formed by averaging the six scenarios within each trained policy seed. These analyses used fixed health models and controller parameters and addressed different aspects of performance; they were therefore summarized separately.

## 27 PDF p. 6: 2.2. Machine-Condition Data (a77ab47e5b974117:p6:27:1562bcddaeaa)
2.2. Machine-Condition Data

## 28 PDF p. 6: 2.2.1. Primary CNC Milling Dataset (a77ab47e5b974117:p6:28:9ec3c11c24f5)
2.2.1. Primary CNC Milling Dataset The primary data source was the open CNC milling tool-life dataset reported by Piecuch and ̇Zabi ́ nski[3]. It contains complete-life measurements from 14 cutting tools and 968 milling cycles. The experimental platform used a Haas VF-1 machining center instrumented with vibration and current sensors, and the public release provides raw signals, cycle-level aggregates, and metadata linking each record to the corresponding tool and operating condition. The MIRA pipeline used the processed cycle-level feature table when available, thereby avoiding repeated extraction of high-frequency descriptors during each training run.

## 29 PDF p. 7: 2.2.1. Primary CNC Milling Dataset (a77ab47e5b974117:p7:29:50198d09db91)
Industrial IoT System Architecture Industrial Shop-Floor Layer Maintenance Resources Jobs and Operations CNC Machines and Sensors Industrial Network State Factory Operations Layer Maintenance Execution Production Rescheduling Performance and Safety Monitoring Heterogeneous Graph State Edge Intelligence Layer Safety-Constrained Action Repair Deterministic Machine-Health Estimation MIRA Multi-Agent Decision Layer Event-Triggered Communication

## 30 PDF p. 7: 2.2.1. Primary CNC Milling Dataset (a77ab47e5b974117:p7:30:52babd78c371)
Figure 1. Industrial IoT system architecture linking shop-floor assets, edge intelligence, and factory

## 31 PDF p. 7: 2.2.1. Primary CNC Milling Dataset (a77ab47e5b974117:p7:31:d778682fff63)
operations. The edge layer performs machine-health estimation, graph-state construction, multi-agent decision-making, and safety-constrained action repair, whereas the factory operations layer executes maintenance and production-rescheduling decisions and monitors operational and safety outcomes. The regression target was the provided normalized cycle-to-failure variable (CycleToFailure Normalized ). Tool identity and cycle order were retained only for group- ing and temporal ordering; they were not used as unrestricted predictors. Records were partitioned by independent tool or run rather than by randomly sampled rows. The final split contained 490 training cycles, 190 validation cycles, and 288 test cycles. Consequently, observations from a given physical degradation trajectory occurred in one partition only. This design was adopted to prevent the optimistic estimates that arise when adjacent cycles from the same tool appear in both training and testing sets. Continuous inputs were transformed using statistics estimated from the training partition and then applied without refitting to the validation and test partitions. Missing or non-finite values were handled before scaling, and features that were unavailable at inference time were excluded. Cycle records were ordered within each tool trajectory before temporal samples were formed. All model selection decisions, including uncertainty calibration and the operational health-input gate described in Section 2.3.2, used the

## 32 PDF p. 7: 2.2.1. Primary CNC Milling Dataset (a77ab47e5b974117:p7:32:965e018c224f)
validation partition only; the 288-cycle test partition remained untouched until the final health-model assessment.

## 33 PDF p. 8: 2.2.2. PHM 2010 Cross-Domain Dataset (a77ab47e5b974117:p8:33:cf80ec06c318)
2.2.2. PHM 2010 Cross-Domain Dataset External assessment used the 2010 PHM Society CNC milling challenge data [ 35]. The challenge concerns remaining-useful-life estimation for high-speed milling cutters and includes dynamometer, accelerometer, and acoustic-emission measurements. Labeled records from cutters C1, C4, and C6 were retained, yielding 945 cycles for the cross-domain stress test. Unlabeled cutters were not used to compute regression metrics. The PHM records were not concatenated with the primary data. The sensor layouts, operating conditions, and target definitions differ, and direct pooling would have obscured domain shift. Transfer was therefore assessed through the cycle-level descriptor interface used by the trained health pipeline rather than through direct raw-channel correspondence. Feature ordering, target orientation, and missing-descriptor handling were fixed before external evaluation, and the primary-data scaler was applied without refitting. The exact correspondence is retained in the versioned preprocessing configuration and is available from the corresponding author upon reasonable request. No PHM record was used to select the TCN, calibrate prediction intervals, determine the operational controller input, or update a model parameter. The resulting analysis is consequently interpreted as a zero- adaptation domain-shift stress test rather than as a directly harmonized external cohort.

## 34 PDF p. 8: 2.2.2. PHM 2010 Cross-Domain Dataset (a77ab47e5b974117:p8:34:568a8a356a2b)
Table 2 records the role of each data source and the simulation layers used to complete

## 35 PDF p. 8: 2.2.2. PHM 2010 Cross-Domain Dataset (a77ab47e5b974117:p8:35:20fcce9713f8)
the operational study.

## 36 PDF p. 8: 2.2.2. PHM 2010 Cross-Domain Dataset (a77ab47e5b974117:p8:36:d62b8f24fa25)
Table 2. Data sources and their roles in the MIRA experimental workflow.

## 37 PDF p. 8: 2.2.2. PHM 2010 Cross-Domain Dataset (a77ab47e5b974117:p8:37:a656caed87da)
Source Scale Used Information Retained Role in the Study Piecuch– ̇Zabi ́ nski CNC milling data [3] 14 tools; 968 cycles; 490/190/288 train–validation–test split Cycle-level vibration/current descriptors, tool grouping, cycle order, normalized cycle-to-failure target Development, validation, and held-out testing of deterministic, evidential, and MC-dropout TCN health estimators PHM Society 2010 CNC challenge [35] 945 labeled cycles from cutters C1, C4, and C6 Cycle-level force, vibration, acoustic-emission, and wear-related descriptors External cross-domain stress test; not pooled with the primary training data Dynamic flexible job-shop model 18 jobs per evaluation episode Jobs, operations, eligible machines, precedence, due dates, priorities, machine availability, and maintenance resources Joint maintenance, dispatching, reassignment, interruption, recovery, and tardiness evaluation Controlled IIoT environment Scenario-dependent network state Message queue, data volume, latency/congestion state, critical-message status, and edge availability Evaluation of event-triggered communication and communication-aware decentralized execution

## 38 PDF p. 8: 2.3. Machine-Health Estimation (a77ab47e5b974117:p8:38:c5fd8be3b4e3)
2.3. Machine-Health Estimation

## 39 PDF p. 8: 2.3.1. Temporal Convolutional Backbone (a77ab47e5b974117:p8:39:e4e33878cb65)
2.3.1. Temporal Convolutional Backbone Machine health was estimated with a TCN because causal dilated convolutions pro- vide a finite and auditable receptive field while retaining parallel computation across a

## 40 PDF p. 8: 2.3.1. Temporal Convolutional Backbone (a77ab47e5b974117:p8:40:6f5f31b5e79b)
sequence [36]. Let Xi,t ∈ Rw×d denote the ordered feature history for tool or machine i at

## 41 PDF p. 8: 2.3.1. Temporal Convolutional Backbone (a77ab47e5b974117:p8:41:c142e9c6f4d0)
decision time t, where w is the temporal context and d is the number of retained cycle-level variables. A stack of causal residual convolutional blocks produced a latent representation

## 42 PDF p. 8: 2.3.1. Temporal Convolutional Backbone (a77ab47e5b974117:p8:42:bdfe7f71253a)
zi,t = fθ(Xi,t), (1)

## 43 PDF p. 8: 2.3.1. Temporal Convolutional Backbone (a77ab47e5b974117:p8:43:b37953dc9574)
where dilation increased across successive blocks so that the receptive field covered short- term fluctuations and longer degradation trends. The output head mapped zi,t to the

## 44 PDF p. 8: 2.3.1. Temporal Convolutional Backbone (a77ab47e5b974117:p8:44:223fab9c810c)
normalized health target bhi,t ∈ [0, 1]. The three health estimators shared the same temporal

## 45 PDF p. 9: 2.3.1. Temporal Convolutional Backbone (a77ab47e5b974117:p9:45:a04410922eff)
backbone and training partition, allowing differences to be attributed to the output and uncertainty formulation rather than to a different feature extractor. The deterministic TCN minimized the mean squared regression loss,

## 46 PDF p. 9: 2.3.1. Temporal Convolutional Backbone (a77ab47e5b974117:p9:46:1711e6cd317b)
Ldet = 1

## 47 PDF p. 9: 2.3.1. Temporal Convolutional Backbone (a77ab47e5b974117:p9:47:ca36f59f919f)
N N

## 48 PDF p. 9: 2.3.1. Temporal Convolutional Backbone (a77ab47e5b974117:p9:48:be27c7179a61)
∑

## 49 PDF p. 9: 2.3.1. Temporal Convolutional Backbone (a77ab47e5b974117:p9:49:a269f7e0d4a2)
n=1

## 50 PDF p. 9: 2.3.1. Temporal Convolutional Backbone (a77ab47e5b974117:p9:50:705c33bef326)
hn − bhn 2 . (2) An evidential TCN was trained using a normal–inverse-gamma output and the evidential regression objective of Amini et al. [ 37]. This model returned a predictive location and evidence parameters from one forward pass. A third model used dropout during training and inference; 40 stochastic forward passes were used to obtain the MC-dropout predictive mean and variance, following the approximate Bayesian interpretation of dropout [ 38]. Each health model was trained for 180 epochs, with checkpoint selection based only on validation performance. Prediction intervals were adjusted using a validation-derived conformal scale. Cover- age was then examined using prediction interval coverage probability, mean prediction interval width, interval score, and negative log-likelihood. Conformal calibration was used as a finite-sample correction rather than as evidence that the estimated variance ranked individual errors correctly [39].

## 51 PDF p. 9: 2.3.2. Pre-Specified Uncertainty Gate and Operational Health Input (a77ab47e5b974117:p9:51:02c8472488c1)
2.3.2. Pre-Specified Uncertainty Gate and Operational Health Input The pre-specified analysis plan allowed predictive uncertainty to enter the operational state only when it demonstrated useful error ranking on unseen validation data. The gate was defined before controller confirmation as

## 52 PDF p. 9: 2.3.2. Pre-Specified Uncertainty Gate and Operational Health Input (a77ab47e5b974117:p9:52:ff2c3d5a3bfd)
ρs

## 53 PDF p. 9: 2.3.2. Pre-Specified Uncertainty Gate and Operational Health Input (a77ab47e5b974117:p9:53:6a5988a0af58)
ui,t, hi,t − bhi,t

## 54 PDF p. 9: 2.3.2. Pre-Specified Uncertainty Gate and Operational Health Input (a77ab47e5b974117:p9:54:55924fe876c9)
≥ 0.05, (3)

## 55 PDF p. 9: 2.3.2. Pre-Specified Uncertainty Gate and Operational Health Input (a77ab47e5b974117:p9:55:96423e75792c)
where ui,t is the MC-dropout uncertainty estimate and ρs is Spearman’s rank correlation.

## 56 PDF p. 9: 2.3.2. Pre-Specified Uncertainty Gate and Operational Health Input (a77ab47e5b974117:p9:56:34dcbf70a231)
The validation estimate did not meet this threshold. The deterministic estimator, which had been fixed as the control input during policy development, was therefore retained and the uncertainty channel was disabled. The evidential and MC-dropout models were evaluated as diagnostic alternatives for point prediction, interval behavior, and uncertainty ranking; their outputs were not introduced into the confirmed policy. Substituting the evidential predictive mean after inspection of the held-out test results would have changed the controller input and required policy retraining and a new confirmation study. No such post hoc substitution was made. This procedure preserves the distinction between interval coverage, decision-relevant uncertainty ranking, and operational model selection.

## 57 PDF p. 9: 2.4. Dynamic Manufacturing and IIoT Environment (a77ab47e5b974117:p9:57:10d100381dce)
2.4. Dynamic Manufacturing and IIoT Environment

## 58 PDF p. 9: 2.4.1. Flexible Job-Shop Model (a77ab47e5b974117:p9:58:515aedf42c53)
2.4.1. Flexible Job-Shop Model The production layer was implemented as a process-based discrete-event simula- tion using SimPy and exposed through a Gymnasium-compatible reinforcement learn- ing interface [ 40,41]. Its structure followed the flexible job-shop setting introduced in

## 59 PDF p. 9: 2.4.1. Flexible Job-Shop Model (a77ab47e5b974117:p9:59:0d53000792fc)
the Brandimarte benchmark family [ 42]. Let J = {J1, . . ., JNJ } be the set of jobs and

## 60 PDF p. 9: 2.4.1. Flexible Job-Shop Model (a77ab47e5b974117:p9:60:1e7d1854dced)
M = {M1, . . ., MNM } the set of machines. Job Jj comprises an ordered sequence of op-

## 61 PDF p. 9: 2.4.1. Flexible Job-Shop Model (a77ab47e5b974117:p9:61:9a51ef56e1dc)
erations Oj1, . . ., Ojnj. Each operation has a non-empty eligible-machine set Mjk ⊆ M and a machine-dependent processing time pjkm. A feasible schedule satisfies operation precedence, exclusive machine capacity, release-time constraints, and machine eligibility. Each evaluation episode contained 18 jobs. The simulated shop contained six machines and a 300-step horizon. Each job comprised two to five precedence-constrained operations. Machine-dependent processing times were sampled from 2 to 7 simulation steps before

## 62 PDF p. 10: 2.4.1. Flexible Job-Shop Model (a77ab47e5b974117:p10:62:a9dcbdc4599a)
scenario scaling, and each operation was eligible on a random subset of machines with probability 0.65; a repair rule ensured that every real operation retained at least one eligible machine. Release times were sampled within the first 35% of the horizon. Due dates were generated from the minimum eligible processing workload using a factor sampled from 1.3 to 2.1 and the scenario-specific tightness multiplier. Job weights were

## 63 PDF p. 10: 2.4.1. Flexible Job-Shop Model (a77ab47e5b974117:p10:63:dfd32fc275dd)
sampled from {1, 2, 4} with probabilities 0.55, 0.30, and 0.15, respectively. The simulator

## 64 PDF p. 10: 2.4.1. Flexible Job-Shop Model (a77ab47e5b974117:p10:64:c3e0f8d381d6)
maintained job release times, due dates, priority weights, remaining operations, machine queues, operation progress, and current assignments. Health-dependent interruptions could render an assigned machine temporarily unavailable. The scheduling policy could retain the current assignment, dispatch a ready operation, reassign an eligible operation, change dispatch priority, defer a non-critical operation, or resume a previously interrupted operation when the safety conditions were restored. Pre-emption was permitted only where the configured operation state allowed interruption; otherwise, the safety layer delayed the intervention or applied a physical interlock. Total weighted tardiness was computed as

## 65 PDF p. 10: 2.4.1. Flexible Job-Shop Model (a77ab47e5b974117:p10:65:6cabd4de46c1)
TWT = ∑

## 66 PDF p. 10: 2.4.1. Flexible Job-Shop Model (a77ab47e5b974117:p10:66:73c461dc86c7)
j∈J

## 67 PDF p. 10: 2.4.1. Flexible Job-Shop Model (a77ab47e5b974117:p10:67:7563bf07f655)
wj max 0, Cj − dj , (4) where Cj, dj, and wj denote completion time, due date, and priority weight, respectively. Machine availability was the proportion of scheduled production time for which the machine remained capable of processing an eligible operation. The environment separately recorded planned interventions, unnecessary maintenance, unexpected failures, safety violations, emergency stops, and maintenance-induced downtime.

## 68 PDF p. 10: 2.4.2. Degradation and Maintenance Transitions (a77ab47e5b974117:p10:68:f70204be67fe)
2.4.2. Degradation and Maintenance Transitions The normalized health estimate was mapped to the simulator state without treating the regression output as a direct failure label. The transition model combined progressive deterioration with scenario-dependent perturbations. Processing under heavier loading accelerated deterioration; maintenance or tool replacement restored health according to the configured intervention type; and failures caused an unplanned interruption with a larger operational penalty than a planned intervention. The maintenance actor selected among continuing operation, initiating a maintenance-related intervention, or requesting a protec- tive reduction or interruption when the projected condition made continued processing unsafe. All interventions consumed time and affected machine availability, the job queue, and downstream completion times. Maintenance resource feasibility was checked explicitly. An intervention could be executed only when the required resource was available, and the machine state permitted interruption. The simulator therefore represented the principal trade-off of prescriptive maintenance: early intervention reduces failure exposure but may increase maintenance frequency and disrupt production, whereas delayed intervention preserves short-term capacity but raises failure and safety risk.

## 69 PDF p. 10: 2.4.3. IIoT Communication Model (a77ab47e5b974117:p10:69:bb4bb3f23137)
2.4.3. IIoT Communication Model The communication layer represented the message exchange required to synchronize local machine state with the factory-level coordination process. At each decision point, the environment updated network congestion, message queues, transmitted payload, and critical-event status. Communication expenditure was measured using both message count and transmitted data in kilobytes. Critical messages included events that could change a safety decision, invalidate an assignment, or require urgent rescheduling.

## 70 PDF p. 11: 2.4.3. IIoT Communication Model (a77ab47e5b974117:p11:70:b2c7d82c21e2)
Six confirmation scenarios were used: normal operation, accelerated degradation, high production load, network congestion, degraded health-input reliability, and sudden deterioration. The degraded health-input reliability scenario perturbed the reliability of the health input but did not reactivate the rejected uncertainty channel. In other words, it tested controller behavior under degraded health information rather than an uncertainty- aware policy.

## 71 PDF p. 11: 2.4.4. Industrial Grounding and Simulator Validity (a77ab47e5b974117:p11:71:5b558c733c92)
2.4.4. Industrial Grounding and Simulator Validity The operational environment was constructed as a controlled, real-data-grounded testbed rather than as a digital replica of a specific factory. Its industrial grounding has three components. First, the machine-condition input is derived from measured CNC milling trajectories, so the degradation signal entering the control workflow is not wholly synthetic. Second, the simulator retains the mechanisms that are directly material to joint maintenance and rescheduling: precedence-constrained operations, exclusive machine capacity, machine- dependent processing times, alternative-machine eligibility, release times, due dates and priority weights, queueing, degradation-related interruptions, planned and unplanned maintenance, a shared maintenance resource, and IIoT communication impairment. These mechanisms are consistent with flexible-job-shop and integrated production–maintenance formulations used in the literature [15,23,42]. Third, the graded stress tests provide behav- ioral checks on the implemented mechanisms. Under severe production load, weighted tardiness increased from 34.75 to 298.33, and on-time completion decreased from 0.743 to

## 72 PDF p. 11: 0.164. Severe degradation increased operational cost from 193.77 to 247.92; missing health (a77ab47e5b974117:p11:72:b0f551785081)
0.164. Severe degradation increased operational cost from 193.77 to 247.92; missing health observations increased unexpected failures from 1.42 to 1.88; and severe network stress reduced corrected critical-message recall from 0.9922 to 0.9257. These directional responses are consistent with the disturbances simulated and provide internal consistency checks for the implemented disturbance-response mechanisms. They do not constitute empirical calibration to a particular production line. The public CNC datasets do not provide synchronized production schedules, main- tenance resource records, industrial network traces, or counterfactual maintenance and rescheduling actions. They therefore cannot support factory-level validation of the com- plete closed-loop environment. The simulator is consequently used as a reproducible comparative testbed in which controller policies experience the same production, degrada- tion, maintenance, and communication conditions. Plant-specific calibration, hardware- in-the-loop assessment, and factory deployment remain necessary to establish external operational validity.

## 73 PDF p. 11: 2.5. MIRA Architecture (a77ab47e5b974117:p11:73:dd4029fea40f)
2.5. MIRA Architecture MIRA (Maintenance Intelligence and Rescheduling Architecture) is a graph-conditioned multi-agent actor–critic system with centralized training and decentralized execution. The architecture comprises a fixed deterministic health estimator, a heterogeneous graph en- coder, maintenance, scheduling, and communication actors, centralized reward, failure,

## 74 PDF p. 11: 2.5. MIRA Architecture (a77ab47e5b974117:p11:74:fe07035514fc)
and safety critics used during training, and a deterministic execution shield. Figure 2

## 75 PDF p. 11: 2.5. MIRA Architecture (a77ab47e5b974117:p11:75:254665886c23)
shows the information flow, while Algorithm 1 formalizes the training and decentralized execution procedure.

## 76 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:76:832a79fe55d4)
Algorithm 1 MIRA Training and Safety-Constrained Decentralized Execution Require: Machine-condition dataset D; training and validation environments Etr and Eval;

## 77 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:77:a660603621d0)
graph encoder fφ; actor policies πM

## 78 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:78:1f66dd7d388c)
ψM, πP

## 79 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:79:241bacf33ea5)
ψP, and πC

## 80 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:80:66d18ee1e98e)
ψC; critics VR

## 81 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:81:675e7c5a8164)
ωR, VF

## 82 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:82:088f23ecaf39)
ωF, and VS

## 83 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:83:bdcab0ce61b9)
ωS; execution

## 84 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:84:898a00cc8582)
shield S; maximum training iterations K; rollout horizon T Ensure: Validation-selected graph encoder and decentralized actor policies

## 85 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:85:571226c3b048)
1: Train the health estimator fθ on D using leakage-safe partitions

## 86 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:86:29b779d10865)
2: Freeze θ

## 87 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:87:eaa4f68d889a)
3: Initialize φ, ψM, ψP, ψC, ωR, ωF, ωS, and dual variables λF, λS ≥ 0

## 88 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:88:fe188ed60b05)
4: Jbest ← ∞

## 89 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:89:43981b63d498)
5: for k = 1, . . . ,K do

## 90 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:90:133c990fc7a3)
6: Reset Etr and initialize rollout buffer B

## 91 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:91:c6e8caaffb98)
7: for t = 0, . . . ,T − 1 do

## 92 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:92:0dd74b7e3549)
8: Obtain local observations {oi,t} and global training state st

## 93 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:93:9b522aa2c4a5)
9: Estimate machine health: bht ← fθ(Xt)

## 94 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:94:96f5091624af)
10: Construct graph embeddings: Ht ← fφ(Gt)

## 95 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:95:fac56a30ba3c)
11: Generate feasible-action masks Mt 12: Sample maintenance proposals: aM

## 96 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:96:01241ed71f98)
t ∼ πM

## 97 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:97:b11525177456)
ψM (· |oM

## 98 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:98:52289c689d1a)
t , Ht, Mt) 13: Sample scheduling proposals: aP

## 99 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:99:d940c845b07d)
t ∼ πP

## 100 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:100:3a3e3c4b753f)
ψP (· |oP

## 101 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:101:cd38c73da7ae)
t , Ht, Mt) 14: Sample communication decision: aC

## 102 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:102:b3842027f974)
t ∼ πC

## 103 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:103:ce0a0fa550a6)
ψC (· |oC

## 104 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:104:ac30e9834aa1)
t , Ht) 15: if a critical operational event occurs then 16: aC t ← TRANSMIT 17: end if 18: Form the joint proposal: eat ← (aM t , aP t , aC t ) 19: Apply hard feasibility and safety enforcement: at ← S(eat, st, bht, Mt) 20: Execute at and observe (rt, cF t , cS t , st+1)

## 105 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:105:24a06d06bf2c)
21: Store (st, {oi,t}, Ht, eat, at, rt, cF

## 106 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:106:083d2a579381)
t , cS t , st+1) in B 22: end for 23: Compute reward, failure-cost, and safety-cost advantages from B

## 107 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:107:c5355677ad81)
24: Update φ, ψM, ψP, and ψC using the clipped PPO objective with dual-weighted cost

## 108 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:108:2e64cce306a6)
surrogates

## 109 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:109:69805e821c64)
25: Update ωR, ωF, and ωS

## 110 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:110:0a4bc0dac25a)
26: Update λF and λS according to the configured failure and safety limits

## 111 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:111:a7b2ae40e02f)
27: if k is a validation iteration then 28: Evaluate the current policy in Eval and compute Jval 29: if Jval < Jbest then

## 112 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:112:9af6482642f7)
30: Save (φ∗, ψ∗

## 113 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:113:6a89504ea8b6)
M, ψ∗

## 114 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:114:428772de607c)
P, ψ∗

## 115 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:115:d0537c103c5a)
C) ← (φ, ψM, ψP, ψC)

## 116 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:116:177665d6f8f3)
31: Jbest ← Jval 32: end if 33: end if 34: end for 35: Decentralized execution:

## 117 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:117:99529c72b4c7)
36: Load ( fθ, fφ∗, πM

## 118 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:118:932966372fc0)
ψ∗

## 119 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:119:08f271887ce9)
M

## 120 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:120:17c3194b96cc)
, πP

## 121 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:121:932966372fc0)
ψ∗

## 122 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:122:5c62e091b8c0)
P

## 123 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:123:32499096e02b)
, πC

## 124 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:124:932966372fc0)
ψ∗

## 125 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:125:5f7648d3b76d)
C ) and discard the centralized critics 37: for each execution decision epoch t do 38: Compute bht, Ht, and Mt 39: Generate decentralized maintenance, scheduling, and communication proposals 40: Apply the critical-event communication bypass

## 126 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:126:239e41895fc3)
41: Execute only at = S(eat, st, bht, Mt)

## 127 PDF p. 12: 2.5. MIRA Architecture (a77ab47e5b974117:p12:127:d3b4afa9cd20)
42: end for

## 128 PDF p. 13: 2.5. MIRA Architecture (a77ab47e5b974117:p13:128:d8b47a8935cf)
MIRA Model Architecture Maintenance Intelligence and Rescheduling Architecture Industrial IoT Inputs1 Machine-Health Estimation2 Heterogeneous Graph State3 can process contains supports reports through Job Node Network-State Node Operation Node Machine Node Maintenance Resource Node affects communication affects communication Coordinated Decision Layer4 Feasibility and Safety Layer5 Execution and Feedback6

## 129 PDF p. 13: 2.5. MIRA Architecture (a77ab47e5b974117:p13:129:8ed6c86d78fc)
Figure 2. MIRA model architecture for joint maintenance, production rescheduling, communication

## 130 PDF p. 13: 2.5. MIRA Architecture (a77ab47e5b974117:p13:130:3c96e605c0ff)
control, and safety-constrained action execution. Centralized critics receive the global graph state during training, whereas the actors use their permitted observations at execution time.

## 131 PDF p. 13: 2.5.1. Constrained Decentralized Decision Process (a77ab47e5b974117:p13:131:8f1d6fa1b9f8)
2.5.1. Constrained Decentralized Decision Process The sequential problem was represented as a constrained decentralized partially observable Markov decision process

## 132 PDF p. 13: 2.5.1. Constrained Decentralized Decision Process (a77ab47e5b974117:p13:132:674b0605710d)
G = ⟨I, S, {Oi}i∈I , {Ai}i∈I , P, R, γ, C⟩, (5)

## 133 PDF p. 13: 2.5.1. Constrained Decentralized Decision Process (a77ab47e5b974117:p13:133:6ee7a981230d)
where I is the set of maintenance, scheduling, and communication agents; S is the global manufacturing state; Oi and Ai are the observation and action spaces of agent i; P is the

## 134 PDF p. 13: 2.5.1. Constrained Decentralized Decision Process (a77ab47e5b974117:p13:134:c68f7353d552)
transition kernel; R is the shared operational reward; γ is the discount factor; and C is the

## 135 PDF p. 13: 2.5.1. Constrained Decentralized Decision Process (a77ab47e5b974117:p13:135:c37f4f135712)
set of production and safety constraints. The maintenance actor observed the local health estimate, machine status, current operation, queue condition, and maintenance resource context. The scheduling actor ob- served the graph embeddings of ready jobs, operations, machine eligibility, and production urgency. The communication actor decided whether the current local update should be transmitted. During training, the centralized critics received the global graph represen- tation and joint-action context. During execution, the actors did not require privileged future information or access to the complete training state. This follows the centralized- training/decentralized-execution structure commonly used with MAPPO [43].

## 136 PDF p. 14: 2.5.2. Heterogeneous Graph Representation (a77ab47e5b974117:p14:136:fc51ace39cee)
2.5.2. Heterogeneous Graph Representation At decision time t, the manufacturing state was encoded as a typed graph

## 137 PDF p. 14: 2.5.2. Heterogeneous Graph Representation (a77ab47e5b974117:p14:137:9092b55db410)
Gt = (Vt, Et, τV, τE), (6)

## 138 PDF p. 14: 2.5.2. Heterogeneous Graph Representation (a77ab47e5b974117:p14:138:32c3c13435d1)
where τV and τE assign node and relation types. The node set comprised machine, job,

## 139 PDF p. 14: 2.5.2. Heterogeneous Graph Representation (a77ab47e5b974117:p14:139:ee79deaa915d)
operation, maintenance resource, and network-state nodes. Machine features represented health, availability, workload, queue state, and current processing status. Job and operation nodes represented release and due-date information, priority, precedence, completion status, eligible machines, and remaining processing requirements. Maintenance resource nodes represented current intervention capacity, and the network-state node summarized the communication condition. Relations represented whether a machine could process an operation, an operation belonged to a job, an intervention required a maintenance resource, a resource supported a machine, and a machine reported through the IIoT network. Type-specific projections mapped raw attributes to a common latent space. Relation-aware attention then aggregated messages from neighboring nodes, h(l+1)

## 140 PDF p. 14: 2.5.2. Heterogeneous Graph Representation (a77ab47e5b974117:p14:140:afda07e1153f)
v = σ

## 141 PDF p. 14: 2.5.2. Heterogeneous Graph Representation (a77ab47e5b974117:p14:141:1f0443e7dd1f)
 W(l)

## 142 PDF p. 14: 2.5.2. Heterogeneous Graph Representation (a77ab47e5b974117:p14:142:ce2867869653)
τV (v)h(l)

## 143 PDF p. 14: 2.5.2. Heterogeneous Graph Representation (a77ab47e5b974117:p14:143:49a80206ba08)
v + ∑

## 144 PDF p. 14: 2.5.2. Heterogeneous Graph Representation (a77ab47e5b974117:p14:144:45b6a789f412)
r∈R

## 145 PDF p. 14: 2.5.2. Heterogeneous Graph Representation (a77ab47e5b974117:p14:145:be27c7179a61)
∑

## 146 PDF p. 14: 2.5.2. Heterogeneous Graph Representation (a77ab47e5b974117:p14:146:f2ef4e63ccdb)
u∈Nr(v)

## 147 PDF p. 14: 2.5.2. Heterogeneous Graph Representation (a77ab47e5b974117:p14:147:b5f0a02efbc7)
α(l,r)

## 148 PDF p. 14: 2.5.2. Heterogeneous Graph Representation (a77ab47e5b974117:p14:148:198446fcc22d)
uv W(l,r)h(l) u  , (7) where Nr(v) is the set of neighbours connected to v by relation r. This representation follows the type-dependent attention principle of heterogeneous graph transformers [44], while using only relations that have a direct operational interpretation in the simulator.

## 149 PDF p. 14: 2.5.3. Graph-Conditioned Actors and Centralized Critics (a77ab47e5b974117:p14:149:5874137f9c59)
2.5.3. Graph-Conditioned Actors and Centralized Critics The actor networks received the relevant node embeddings together with agent- specific local variables. The maintenance actor produced categorical actions for each machine, the scheduling actor scored feasible operation–machine assignments plus an idle option, and the communication actor produced binary transmit/suppress decisions. Invalid maintenance and production actions were masked before sampling. A deterministic critical- event rule overrode communication suppression when machine condition, intervention, assignment, or interlock status required immediate transmission. Policy learning used the clipped proximal policy-optimization objective [45]. For agent i, the reward surrogate was Lclip

## 150 PDF p. 14: 2.5.3. Graph-Conditioned Actors and Centralized Critics (a77ab47e5b974117:p14:150:0f2e96c8473c)
i (θi) =Et

## 151 PDF p. 14: 2.5.3. Graph-Conditioned Actors and Centralized Critics (a77ab47e5b974117:p14:151:5cda660b2385)
h min

## 152 PDF p. 14: 2.5.3. Graph-Conditioned Actors and Centralized Critics (a77ab47e5b974117:p14:152:801b970a7baf)
ρi,t(θi) bAi,t, clip(ρi,t(θi), 1 − ε, 1 + ε) bAi,t

## 153 PDF p. 14: 2.5.3. Graph-Conditioned Actors and Centralized Critics (a77ab47e5b974117:p14:153:cb92df0aa46c)
i , (8)

## 154 PDF p. 14: 2.5.3. Graph-Conditioned Actors and Centralized Critics (a77ab47e5b974117:p14:154:4cae864996b1)
where ρi,t is the policy-probability ratio, bAi,t is the reward advantage, and ε = 0.2. Separate

## 155 PDF p. 14: 2.5.3. Graph-Conditioned Actors and Centralized Critics (a77ab47e5b974117:p14:155:33cb33c85ff2)
centralized critics estimated return, failure cost, and safety cost. Failure and safety advan- tages entered clipped cost surrogates with adaptive non-negative dual multipliers after an 80-update warm-up and a 120-update ramp. The total loss combined the reward-policy term, reward-value loss, failure and safety value losses, the dual-weighted cost surrogates, and entropy regularization. These terms encouraged safer proposals during learning but did not replace the hard checks applied immediately before execution.

## 156 PDF p. 14: 2.5.4. Operational Reward (a77ab47e5b974117:p14:156:2d836f875790)
2.5.4. Operational Reward All actors shared an operational objective so that local decisions were evaluated by their system-level effect. The cost function used explicit operational coefficients rather than normalizing all terms to an abstract common scale. At step t, the cost and reward were

## 157 PDF p. 15: 2.5.4. Operational Reward (a77ab47e5b974117:p15:157:e788f27e8786)
ct = 0.15 ∆TWTt + 0.60 Ninspect

## 158 PDF p. 15: 2.5.4. Operational Reward (a77ab47e5b974117:p15:158:c366b0ce9d60)
t + 0.20 Nload t + 4.00 Nmaint t + 6.00 Nreplace t + 18.00 Nfail t + 0.80 Dt + 8.00 Nunsafe t + 0.04 Bt + 2.50 NQoS t + 0.12 Nstop t ,

## 159 PDF p. 15: 2.5.4. Operational Reward (a77ab47e5b974117:p15:159:0c6158fc6420)
Rt = 3.50 Ncomplete

## 160 PDF p. 15: 2.5.4. Operational Reward (a77ab47e5b974117:p15:160:a9787a27e12d)
t − ct, (9) where ∆TWTt is incremental weighted tardiness, Dt is the number of unavailable machine- steps, Bt is transmitted data in kilobytes, and the remaining terms count the indicated actions or events. Unnecessary maintenance was retained as a diagnostic outcome but did

## 161 PDF p. 15: 2.5.4. Operational Reward (a77ab47e5b974117:p15:161:7e4ec18b9298)
not receive a separate reward coefficient. Table 3 records the implemented values.

## 162 PDF p. 15: 2.5.4. Operational Reward (a77ab47e5b974117:p15:162:96ac898cfef8)
Table 3. Operational reward and cost coefficients used for policy training and evaluation.

## 163 PDF p. 15: 2.5.4. Operational Reward (a77ab47e5b974117:p15:163:42554da94ca0)
Component Coefficient Unit Role Incremental weighted tardiness 0.15 per weighted tardy step Delivery-delay cost Inspection/load reduction 0.60/0.20 per action Low-cost condition response Planned maintenance/replacement 4.00/6.00 per action Planned intervention cost Unexpected failure 18.00 per event Unplanned interruption cost Unavailable machine 0.80 per machine-step Production downtime cost Unsafe operation 8.00 per event Soft safety penalty Communication/QoS violation 0.04/2.50 per kB/event Network-use and timeliness cost Emergency stop 0.12 per stop Protective-shield intervention cost Completed job 3.50 per job Positive production reward The coefficients were fixed before the confirmation analysis. Their ordering reflected the operational preference for avoiding failures and unsafe operation while keeping planned interventions, communication, and protective stops comparatively less costly.

## 164 PDF p. 15: 2.5.4. Operational Reward (a77ab47e5b974117:p15:164:47496ff8e9c4)
Sensitivity was assessed by varying each observed cost component by ±20% while holding

## 165 PDF p. 15: 2.5.4. Operational Reward (a77ab47e5b974117:p15:165:5c91c69fcc21)
policies and trajectories fixed. This analysis tests whether the reported outcome ranking depends on moderate accounting changes; it does not represent policy retraining under a different reward function.

## 166 PDF p. 15: 2.6. Safety-Constrained Action Repair (a77ab47e5b974117:p15:166:8a598852f135)
2.6. Safety-Constrained Action Repair The learned policy did not execute a proposed action until it passed a deterministic

## 167 PDF p. 15: 2.6. Safety-Constrained Action Repair (a77ab47e5b974117:p15:167:69873e6a30ba)
feasibility and projected-health check. Figure 3 presents this control path. The check

## 168 PDF p. 15: 2.6. Safety-Constrained Action Repair (a77ab47e5b974117:p15:168:577c0d320d11)
examined machine availability, operation eligibility, predecessor completion, resource availability, non-interruptible processing status, and the projected health at the completion of the proposed operation. For a candidate operationo assigned to machine m, the projected condition was represented as eh(o)

## 169 PDF p. 15: 2.6. Safety-Constrained Action Repair (a77ab47e5b974117:p15:169:0c8e1d989011)
m,t = bhm,t − ∆h(o)

## 170 PDF p. 15: 2.6. Safety-Constrained Action Repair (a77ab47e5b974117:p15:170:a71c83aaf3d1)
m,t, (10) where ∆h(o) m,t is the scenario- and load-adjusted degradation increment associated with completing the operation. A proposal was eligible for execution only when eh(o) m,t remained above the configured safe-start threshold and all production and resource constraints were satisfied. In the selected policy, the critical-wear health value was 0.12, and the nominal dispatch start margin was 0.008, giving a projected-health safe-start threshold of 0.128. The post-training sensitivity analysis retained the critical-wear value and evaluated dispatch

## 171 PDF p. 15: 2.6. Safety-Constrained Action Repair (a77ab47e5b974117:p15:171:ab6b775414b5)
start margins of 0.004, 0.008, and 0.012, corresponding to thresholds of 0.124, 0.128, and

## 172 PDF p. 15: 0.132. The degradation parameters and safety thresholds were fixed before confirmation (a77ab47e5b974117:p15:172:bf753dea38ab)
0.132. The degradation parameters and safety thresholds were fixed before confirmation and retained in the versioned experiment configuration. A feasible proposal was executed unchanged; an unsafe or infeasible proposal was repaired using a predefined hierarchy that preserved the policy’s intent where possible.

## 173 PDF p. 16: 0.132. The degradation parameters and safety thresholds were fixed before confirmation (a77ab47e5b974117:p16:173:78d3f3c3d795)
(a) Factory-State Heterogeneous Graph can process contains supports reports through Job Node Network-State Node Operation Node Machine Node Maintenance Resource Node affects communication affects communication (b) Safety-Constrained Decision Workflow Environment transitions to new state: Graph and node features are updated Next State Maintenance and Rescheduling Execution Updated Graph State Safe-Action Repair Projected Health and Feasibility Check Graph-Based Action Proposal Transmit/ SuppressCommunication Actor Event-Triggered Decision Event-Triggered Communication Path Heterogeneous Graph and Safety-Constrained Decision Workflow Transmitted update / critical-event bypass

## 174 PDF p. 16: 0.132. The degradation parameters and safety thresholds were fixed before confirmation (a77ab47e5b974117:p16:174:588e82598123)
Figure 3. Heterogeneous graph representation and safety-constrained decision workflow. Proposed

## 175 PDF p. 16: 0.132. The degradation parameters and safety thresholds were fixed before confirmation (a77ab47e5b974117:p16:175:3768b7fd3316)
actions are screened against production feasibility and projected machine health before maintenance and rescheduling decisions are executed. The repair hierarchy first searched for a safe alternative involving the same job. If none existed, the scheduler considered a globally urgent feasible operation. A priority intervention could be deferred when immediate interruption would create a less safe state, whereas the safe-start rule prevented a new operation from beginning when its projected completion condition violated the interlock. During active processing, the controller could issue an emergency safety stop, a physical interlock stop, or an instantaneous interlock trip according to event timing. Pre-empted work was returned to the ready queue and resumed when a valid assignment became available. Each modification was logged as a safe-action repair, same-job repair, global-urgency repair, priority-intervention deferral, or interlock event. This separation permitted direct comparison between the learned proposal and the action ultimately applied. For outcome reporting, an unexpected failure denoted an unplanned degradation- induced interruption before a scheduled intervention. A safety violation was recorded only when an unsafe simulated state was reached or an action proceeded despite an ac- tive interlock condition. Emergency stops and interlock events were therefore counted as protective interventions rather than violations when they prevented the unsafe transi-

## 176 PDF p. 16: 0.132. The degradation parameters and safety thresholds were fixed before confirmation (a77ab47e5b974117:p16:176:78f1ef01dbf9)
tion. Unnecessary maintenance denoted an intervention initiated before the configured maintenance-need criterion was reached. These definitions explain why failure counts, protective stops, and safety violations were reported as distinct measures. The full MIRA controller used both feasibility masking and post-proposal repair. The ablated controller labeled “MIRA without Safety Constraints” retained the same graph- conditioned policy and communication mechanism but removed the safety-interlock and repair pathway. Graph-MAPPO combines the centralized-training and decentralized- execution MAPPO framework [43] with the heterogeneous graph encoder described in Section 2.5.2, which follows type-dependent heterogeneous graph attention [44]. It excludes MIRA’s execution shield and event-triggered communication controls. The safety design therefore had two distinct levels. Soft constraints operated during learning through the unsafe-operation cost, failure and safety critics, and adaptive dual multipliers. Hard constraints operated during execution through action masks, shared maintenance-capacity checks, projected-health safe-start rules, physical interlocks, critical- event communication bypass, and deterministic repair. A hard violation could not be accepted because of a favorable expected reward. The same-policy shield analysis in

## 177 PDF p. 17: 0.132. The degradation parameters and safety thresholds were fixed before confirmation (a77ab47e5b974117:p17:177:d137489b7cfa)
Section 3.6 isolates the effect of disabling the execution layer while retaining the trained actor parameters.

## 178 PDF p. 17: 2.7. Event-Triggered Communication with Critical-Event Bypass (a77ab47e5b974117:p17:178:7d793bee3c38)
2.7. Event-Triggered Communication with Critical-Event Bypass The communication mechanism combined a learned routine message policy with a deterministic critical-event bypass. The communication actor was trained jointly with the maintenance and scheduling actors, and its decision was represented by acomm

## 179 PDF p. 17: 2.7. Event-Triggered Communication with Critical-Event Bypass (a77ab47e5b974117:p17:179:f880f46dc2f4)
i,t ∈ {0, 1},

## 180 PDF p. 17: 2.7. Event-Triggered Communication with Critical-Event Bypass (a77ab47e5b974117:p17:180:2cf6c74c5773)
where 1 transmitted the current local update and 0 retained it at the edge. The actor received the local health change, machine status, production criticality, pending assignment change, message-queue state, and current network condition. An event capable of changing a safety decision, invalidating an assignment, or requiring an interlock bypassed routine suppression remained eligible for immediate transmission. Critical-message retention therefore reflects the combined learned and deterministic mechanism rather than the learned gate alone. The communication cost in Equation(9) discouraged indiscriminate messaging but did not reward silence when a critical event required coordination. Performance was therefore assessed using message count and transmitted data together with critical-message recall. For a set of episodes E+ containing at least one critical message, corrected recall was computed as

## 181 PDF p. 17: 2.7. Event-Triggered Communication with Critical-Event Bypass (a77ab47e5b974117:p17:181:d6a066e65051)
Recallcrit = 1

## 182 PDF p. 17: 2.7. Event-Triggered Communication with Critical-Event Bypass (a77ab47e5b974117:p17:182:490f508e8639)
|E+| ∑

## 183 PDF p. 17: 2.7. Event-Triggered Communication with Critical-Event Bypass (a77ab47e5b974117:p17:183:893c0e75929f)
e∈E+

## 184 PDF p. 17: 2.7. Event-Triggered Communication with Critical-Event Bypass (a77ab47e5b974117:p17:184:520d7799a94e)
N(e) critical transmitted N(e) critical . (11) Episodes with no critical messages were excluded from the recall denominator rather than being assigned a value of zero.

## 185 PDF p. 17: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p17:185:cb9fd26fc2f6)
2.8. Training, Baselines, and Confirmation Protocol The study was implemented in Python using PyTorch and PyTorch Geometric [46,47]. The reinforcement learning program comprised 29 configured jobs spanning policy devel- opment, learned baselines, ablations, and confirmation. The workload was executed on two GPUs, with one independent job allocated per GPU. The selected MIRA policy was trained for at most 800 updates using 16 vectorized environments per job and 32 steps per environment, yielding 512 transitions per update. Validation was performed every 75 up- dates, and the retained checkpoint minimized the pre-specified selection score subject to

## 186 PDF p. 17: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p17:186:02f7977931ce)
the acceptance gates. Confirmation used seeds 11, 29, and 47; six scenarios; and 20 episodes

## 187 PDF p. 17: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p17:187:cf343169de5a)
per method–seed–scenario combination. The three learned controllers—Graph-MAPPO, MIRA without Safety Constraints, and MIRA—therefore contributed 1080 episodes. To quantify computational cost, a matched profiling run was conducted for MIRA and Graph-MAPPO, the closest learned comparator because both use the heterogeneous graph representation and MAPPO/PPO optimization backbone. The profiling platform comprised two NVIDIA Tesla T4 GPUs (15,360 MiB each), an Intel Xeon CPU at 2.00 GHz, approximately 31.35 GiB of system memory, and four logical CPU cores. The software

## 188 PDF p. 17: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p17:188:3e6ad37707cf)
environment used Python 3.12.13, PyTorch 2.10.0, and CUDA 12.8. One controller was

## 189 PDF p. 17: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p17:189:5c7b10bdbc21)
assigned to each GPU. Both profiling jobs used 16 vectorized environments, 32 rollout steps per environment, 512 transitions per update, five PPO epochs, a minibatch size of 512, and

## 190 PDF p. 17: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p17:190:bfc7ad836c83)
a learning rate of 1.2 × 10−4, with a maximum of 800 updates. MIRA retained its configured

## 191 PDF p. 17: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p17:191:fb2b9c712492)
validation-based early-stopping rule. The profiling run was performed specifically for computational-cost assessment and did not replace the controller-performance experiments reported below. Two conventional controllers were evaluated under the same simulator and matched random-number conditions. CBM-EDD combined threshold-based condition mainte- nance, consistent with integrated production–maintenance scheduling studies [ 15,48],

## 192 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:192:de8186f8bf56)
with earliest-due-date dispatching, a standard due-date-oriented shop-scheduling rule [49].

## 193 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:193:bf42a41177d9)
Planned maintenance was triggered at health ≤ 0.62, replacement at health ≤ 0.34, and

## 194 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:194:abe2a56f45aa)
inspection when the simulator’s diagnostic health-reliability variable was at least 0.12 and health did not exceed 0.80. This diagnostic variable was used only by the rule-based com- parator and did not reactivate the rejected uncertainty channel in MIRA. CBM-Beam used the same maintenance rules with a rolling-horizon beam-search scheduler of depth 3 and width 16, following the beam-search principle for scheduling large decision trees [50]; its score combined projected tardiness, urgency, processing time, and a low-health assignment penalty. Both controllers used continuous communication. The conventional comparison contributed 720 episodes, giving 1800 episodes in the five-method analysis. CBM-Beam is a bounded search heuristic, not an exact optimization optimum. Three paired analyses examined controller reliability. First, each validation-selected MIRA policy was evaluated with the execution shield and priority-intervention repair disabled. Second, the latest training checkpoint for each seed was compared with the corre- sponding validation-selected checkpoint. Each analysis used six scenarios and 20 episodes per seed, giving 360 episodes. Third, robustness was tested for five factors at nominal, moderate, and severe levels, with eight episodes per seed and level. Degradation mul-

## 195 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:195:811e5e94074f)
tipliers were 1.0, 1.5, and 2.5; sensor-noise standard deviations were 0.02, 0.08, and 0.15;

## 196 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:196:ff952f6d85d4)
missing-observation probabilities were 0, 0.10, and 0.20. Moderate and severe production

## 197 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:197:9323d5b94213)
load used processing multipliers of 1.2 and 1.5 with due-date multipliers of 0.85 and 0.70.

## 198 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:198:18f075808f44)
Moderate and severe network stress used bandwidth multipliers of 0.65 and 0.35, latency

## 199 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:199:d78d0d696cb9)
multipliers of 1.5 and 2.5, and packet-loss increments of 0.08 and 0.20. The robustness

## 200 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:200:31b8f397abe6)
analysis comprised 360 episodes. The action heads represented six machines and eighteen jobs; changing the number of agents or jobs would require architectural modification and retraining and was not evaluated. A fourth post-training analysis varied only the execution shield’s dispatch start margin. The selected checkpoints were evaluated at margins of 0.004,

## 201 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:201:ae2b9968a73d)
0.008, and 0.012, corresponding to projected-health safe-start thresholds of 0.124, 0.128,

## 202 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:202:a378e6677521)
and 0.132. Policy parameters, the critical-wear health value, reward coefficients, scenario definitions, and matched episode seeds were held fixed. The nominal 360 confirmation episodes were reused, and the lower- and higher-margin settings added 720 episodes, giving 1080 threshold-analysis episodes. No training or checkpoint modification was

## 203 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:203:3caa35d16291)
performed. The consolidated configuration is summarized in Table 4.

## 204 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:204:9b7c96d73b1c)
Table 4. Health-model, manufacturing, learning, and evaluation protocol.

## 205 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:205:95f5f4d07974)
Item Configuration

## 206 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:206:a9a8dc6ab2d2)
Health data 490 training, 190 validation, and 288 held-out primary cycles; 945 labeled PHM 2010

## 207 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:207:aff7c8a86b74)
cycles used only for cross-domain stress testing Health estimators Deterministic, evidential, and MC-dropout TCNs; common temporal backbone; 180 epochs; 40 MC-dropout passes Operational health input Validation uncertainty–error correlation required to be at least 0.05; the gate was not met, so deterministic health estimates were used Manufacturing system Six machines, 18 jobs, two to five operations per job, one shared maintenance resource, and a 300-step horizon

## 208 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:208:234a76ebc1d6)
Policy optimization Hidden dimension 128; γ = 0.995; GAE λ = 0.95; PPO clip 0.2; learning rate 1.2 × 10−4;

## 209 PDF p. 18: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p18:209:bcc8962bdbf4)
five PPO epochs; minibatch 512; maximum gradient norm 0.5 Constraint learning Failure and safety critics; 80-update warm-up; 120-update ramp; dual update every 10 updates; maximum multiplier 1.0

## 210 PDF p. 19: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p19:210:c5a9972c0ad9)
Table 4. Cont.

## 211 PDF p. 19: 2.8. Training, Baselines, and Confirmation Protocol (a77ab47e5b974117:p19:211:cb7c95975130)
Item Configuration Learned controllers Graph-MAPPO, MIRA without Safety Constraints , and MIRA; seeds 11, 29, and 47; six scenarios; 20 episodes per block; 1080 episodes Conventional controllers CBM-EDD and CBM-Beam; three matched evaluation groups; six scenarios; 20 episodes per block; 720 episodes Paired analyses Shield removal, 360 episodes; latest-checkpoint sensitivity, 360 episodes; graded robustness, 360 episodes Independent-Seed and Safety-Margin Analyses Independent-seed descriptive presentation; dispatch start safety-margin sensitivity, 1080 evaluations in total (360 nominal episodes reused and 720 new episodes); no retraining

## 212 PDF p. 19: 2.9. Evaluation Measures (a77ab47e5b974117:p19:212:8ce7dfb34d60)
2.9. Evaluation Measures Health estimation was evaluated using mean absolute error, root-mean-square error, and R2. Probabilistic estimates were additionally assessed with prediction interval coverage probability, mean prediction interval width, interval score, negative log-likelihood, and Spearman correlation between uncertainty and absolute error. The PHM 2010 results were treated as a cross-domain stress test and were not pooled with the primary test results. Controller measures covered operational cost, total weighted tardiness, throughput, on-time completion, machine availability, unexpected failures, unnecessary maintenance, safety violations, message count, transmitted data, and corrected critical-message recall. Protective stops, interlocks, blocked dispatch proposals, projected completion warnings, and repair counters were used to explain how the execution shield altered proposed actions. The shield analysis compared identical policy checkpoints with and without hard execution enforcement. Checkpoint sensitivity reported the relative change from the validation- selected to the latest checkpoint. Robustness outcomes were summarized separately for each factor level. The independent-seed presentation reported the direction and magnitude of the MIRA–Graph-MAPPO difference after averaging the six scenario summaries within each trained seed. Threshold sensitivity additionally reported cost, tardiness, availability,

## 213 PDF p. 19: 2.9. Evaluation Measures (a77ab47e5b974117:p19:213:124cc4826ab7)
failures, safety violations, on-time completion, communication demand, blocked dispatches, repairs, and protective interventions at each dispatch start margin.

## 214 PDF p. 19: 2.10. Statistical Analysis (a77ab47e5b974117:p19:214:c5505cc04a53)
2.10. Statistical Analysis Episode outcomes were averaged within each method–group–scenario combination, producing 18 matched blocks per method. For a learned controller, the independently trained policy seed was the primary replication unit; the six scenarios nested within a seed were repeated evaluations of the same policy and were not treated as six indepen- dent training replications. Seed-level summaries were therefore obtained by averaging the six scenario means within seeds 11, 29, and 47. Because only three independently trained policies were available, these seed-level outcomes were interpreted descriptively through their direction, magnitude, and between-seed range, and no formal seed-level significance test was conducted. For CBM-EDD and CBM-Beam, the group denoted the matched evaluation-seed condition and was not interpreted as a training replicate. Overall means, standard deviations, and descriptive 95% t-based intervals were retained across the 18 matched blocks:

## 215 PDF p. 19: 2.10. Statistical Analysis (a77ab47e5b974117:p19:215:4697a684dcc7)
CI0.95 = t0.975,n−1

## 216 PDF p. 19: 2.10. Statistical Analysis (a77ab47e5b974117:p19:216:ef90ba268d0b)
sx√n . (12)

## 217 PDF p. 19: 2.10. Statistical Analysis (a77ab47e5b974117:p19:217:806b1fcb097a)
The five-controller comparison used the Friedman test [ 51]. MIRA was compared with Graph-MAPPO, MIRA without Safety Constraints, CBM-EDD, and CBM-Beam using

## 218 PDF p. 20: 2.10. Statistical Analysis (a77ab47e5b974117:p20:218:5e5830e65419)
two-sided Wilcoxon signed-rank tests [52]; Holm’s procedure controlled the family-wise error rate across the four contrasts within each metric [53]. These tests were applied to the 18 matched seed–scenario blocks as secondary exploratory matched-condition analyses, not as evidence from 18 independent policy replications. The paired rank-biserial correlation was calculated as

## 219 PDF p. 20: 2.10. Statistical Analysis (a77ab47e5b974117:p20:219:42bf4027c53e)
rrb = W+ − W−

## 220 PDF p. 20: 2.10. Statistical Analysis (a77ab47e5b974117:p20:220:c40d9e845356)
W+ + W− , (13) where W+ and W− are the positive and negative signed-rank sums for MIRA minus the comparator. Corrected critical-message recall used the recorded episode recall only when at least one critical message occurred. The same-policy shield analysis retained seed and scenario pairing. Checkpoint, robustness, reward-component, and dispatch start threshold sensitivity were interpreted descriptively. Threshold results were summarized across the three independent seed-level means, without a seed-level significance claim. The rank-based p-values were interpreted together with effect sizes, independent-seed direction, scenario consistency, and checkpoint sensitivity; they do not replace additional independent training replications.

## 221 PDF p. 20: 3. Results and Analysis (a77ab47e5b974117:p20:221:874e5568977d)
3. Results and Analysis The learned controller confirmation set comprised 1080 episodes generated from three controllers, three independently trained seeds, six operating scenarios, and 20 episodes for each method–seed–scenario combination. Episode outcomes were averaged within each method–seed–scenario combination, yielding 18 matched summaries per learned controller. The conventional comparison comprised a further 720 episodes for CBM-EDD and CBM-Beam under the same scenarios and matched evaluation groups. Separate paired analyses used 360 episodes each to examine execution shield removal, latest-checkpoint behavior, and graded robustness. The independent-seed analysis formed three policy-level summaries per learned controller by averaging the six scenarios within each trained seed. The post-training safety-margin analysis evaluated the selected MIRA checkpoints at three dispatch start margins. The nominal 360 threshold episodes were reused, and 720 new episodes were generated for the lower- and higher-margin settings. These datasets address different analytical questions and were not pooled as independent training replications. Unless stated otherwise, reported intervals are descriptive 95% t-based intervals across the 18 matched blocks. The MIRA controller used the deterministic TCN health estimate. The predictive- uncertainty channel was not supplied to the operational policy because the pre-specified

## 222 PDF p. 20: 3. Results and Analysis (a77ab47e5b974117:p20:222:4b221a43d91a)
validation gate was not met. The following results therefore distinguish diagnostic eval- uation of probabilistic health estimators from evidence obtained for the deployed safety- constrained controller.

## 223 PDF p. 20: 3.1. Operational Input–Output Structure (a77ab47e5b974117:p20:223:ace228dbb345)
3.1. Operational Input–Output Structure MIRA operates on a structured decision state assembled from the machine-health estimate, the current machine–job graph, operational variables, maintenance resource status, and the IIoT communication condition. The maintenance, scheduling, and com- munication actors produce coordinated proposals, after which the deterministic action- repair layer either accepts, defers, blocks, or revises the proposed action before execu-

## 224 PDF p. 20: 3.1. Operational Input–Output Structure (a77ab47e5b974117:p20:224:a715b0126de8)
tion. Table 5 summarizes the resulting input–output sequence and the corresponding

## 225 PDF p. 20: 3.1. Operational Input–Output Structure (a77ab47e5b974117:p20:225:920091ecb7b3)
evaluation measures.

## 226 PDF p. 21: 3.1. Operational Input–Output Structure (a77ab47e5b974117:p21:226:4e53b95211fa)
Table 5. Operational input–output structure of the MIRA decision pipeline.

## 227 PDF p. 21: 3.1. Operational Input–Output Structure (a77ab47e5b974117:p21:227:1901ec7a5b39)
Stage Input Supplied Immediate Output Observable Result Health estimation Ordered cycle-level sensor and operating-feature history Normalized deterministic health estimate bhi,t Test-set MAE, RMSE, and R2; diagnostic interval and uncertainty measures for the probabilistic alternatives Graph state construction Health estimate, machine and queue status, ready operations, eligibility, due-date pressure, maintenance feasibility, and network condition Typed graph and agent-specific embeddings State representation used by maintenance, scheduling, and communication actors Multi-agent decision Permitted local observations and graph context Maintenance, dispatch- ing/rescheduling, and transmit/suppress proposals Proposed joint action at the current decision epoch Safety-constrained execution Proposed action, projected health, processing status, precedence, machine eligibility, and resource feasibility Accepted, deferred, blocked, or repaired action Safe-start blocked proposals, interlock events, priority deferrals, and safe-action repairs Environment response Executed action and subsequent production, degradation, and network transitions Next manufacturing state and shared reward Operational cost, weighted tardiness, failures, availability, on-time completion, message volume, transmitted data, and critical-message recall

## 228 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:228:96ea27933b10)
3.2. Machine-Health Estimation on the Primary Test Set

## 229 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:229:71504e131afa)
Table 6 and Figure 4 summarize the held-out primary test results. The evidential

## 230 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:230:cd5e0e884633)
TCN produced the lowest point-estimation errors, with an MAE of 0.1046 and an RMSE of

## 231 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:231:b8a746acf8f7)
0.1500, compared with 0.1220 and 0.1702 for the deterministic TCN. Its R2 of 0.7315 was

## 232 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:232:b07ca878882a)
also the highest of the three models. MC dropout occupied an intermediate position for point prediction, with an MAE of 0.1160, an RMSE of 0.1627, and an R2 of 0.6841.

## 233 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:233:7b05c4159d09)
Table 6. Health-estimation performance on the primary test set and the cross-domain PHM 2010

## 234 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:234:ee7b9f390459)
stress test. A dash indicates that an interval or uncertainty measure is not defined for the determinis- tic estimator.

## 235 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:235:f32862da8e86)
Dataset Health Model MAE RMSE R2 PICP MPIW ρs(u, |e|)

## 236 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:236:09722ae969d5)
Primary test Evidential TCN 0.1046 0.1500 0.7315 0.9722 0.5201 0.0372

## 237 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:237:2970902b22cd)
Primary test Deterministic TCN 0.1220 0.1702 0.6545 – – –

## 238 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:238:510238abb653)
Primary test MC-dropout TCN 0.1160 0.1627 0.6841 0.9792 0.4732 0.4424

## 239 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:239:738e034304d4)
PHM 2010 stress test Evidential TCN 0.3954 0.4401 −3.4742 0.6317 0.6110 −0.1923

## 240 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:240:4f73f0b2ff2f)
PHM 2010 stress test Deterministic TCN 0.4224 0.4643 −3.9783 – – –

## 241 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:241:7c64a07d9cb4)
PHM 2010 stress test MC-dropout TCN 0.4108 0.4539 −3.7594 0.0540 0.3193 0.1895

## 242 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:242:49c4a4f10a26)
PICP: prediction interval coverage probability; MPIW: mean prediction interval width; ρs(u, |e|): Spearman

## 243 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:243:3d83f9f27fe8)
correlation between predictive uncertainty and absolute error. The interval results require a separate interpretation. Both probabilistic estimators attained high marginal test coverage: 0.9722 for the evidential TCN and 0.9792 for MC dropout. The corresponding intervals were broad, with mean widths of 0.5201 and 0.4732 on a target normalized to [0, 1]. More importantly, high coverage did not by itself establish that uncertainty was suitable for controlling individual decisions. On the validation partition,

## 244 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:244:7268eb1bfb18)
the MC-dropout uncertainty–error correlation was only 0.0245 ( p = 0.7368), below the

## 245 PDF p. 21: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p21:245:aeb4db80627e)
pre-specified minimum of 0.05. The uncertainty gate therefore failed, and the deterministic health estimate was retained as the controller input. Although the held-out test correlation for MC dropout was higher (0.4424), using that post hoc result to reactivate the channel would have violated the stated model selection protocol. The lower held-out point error of

## 246 PDF p. 22: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p22:246:e5553da30089)
the evidential TCN was likewise not used to replace the pre-specified control input, because such a change would have required policy retraining and independent reconfirmation. Evidential TCN Deterministic TCN MC-Dropout TCN 0.000 0.025 0.050 0.075 0.100 0.125 0.150 0.175Normalized Health-Estimation Error MAE RMSE

## 247 PDF p. 22: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p22:247:40e77512b119)
Figure 4. Primary test-set health-estimation errors for the evaluated temporal convolutional models.

## 248 PDF p. 22: 3.2. Machine-Health Estimation on the Primary Test Set (a77ab47e5b974117:p22:248:a8288749ac01)
Lower values indicate better point-estimation performance.

## 249 PDF p. 22: 3.3. Cross-Domain Health Stress Test (a77ab47e5b974117:p22:249:6fa73c71c462)
3.3. Cross-Domain Health Stress Test Performance deteriorated sharply when the trained estimators were applied to the

## 250 PDF p. 22: 3.3. Cross-Domain Health Stress Test (a77ab47e5b974117:p22:250:cbff94c16d37)
PHM 2010 records (Figure 5). All three R2 values were negative, ranging from −3.4742 to

## 251 PDF p. 22: 3.3. Cross-Domain Health Stress Test (a77ab47e5b974117:p22:251:34dd93da01b4)
−3.9783, and MAE increased to 0.3954–0.4224. Thus, none of the models provided a useful zero-adaptation regression fit relative to a constant-mean reference in the external domain. The interval behavior also changed materially. Evidential coverage fell to 0.6317, whereas MC-dropout coverage fell to 0.0540 despite a mean interval width of 0.3193. The evidential uncertainty–error correlation became negative, indicating that larger uncertainty values did not correspond to larger errors in the required direction.

## 252 PDF p. 22: 3.3. Cross-Domain Health Stress Test (a77ab47e5b974117:p22:252:cdcb33f6f5f2)
0.395 0.400 0.405 0.410 0.415 0.420 0.425

## 253 PDF p. 22: 3.3. Cross-Domain Health Stress Test (a77ab47e5b974117:p22:253:f395d4991ee0)
Mean Absolute Error −4 −3 −2 −1 0 R Evidential TCN Deterministic TCN MC-Dropout TCN 2

## 254 PDF p. 22: 3.3. Cross-Domain Health Stress Test (a77ab47e5b974117:p22:254:7030e37ca81c)
Figure 5. Cross-domain PHM 2010 stress-test performance. Negative R2 for all estimators indicates

## 255 PDF p. 22: 3.3. Cross-Domain Health Stress Test (a77ab47e5b974117:p22:255:4e0b25443e7c)
that the primary-data models did not transfer without adaptation. These findings do not support a claim of successful external validation. They instead quantify a substantial sensor- and operating-domain shift. The PHM experiment remains

## 256 PDF p. 23: 3.3. Cross-Domain Health Stress Test (a77ab47e5b974117:p23:256:ed11c717568d)
informative because it identifies the boundary of the trained health module: the primary- data representation was adequate for held-out trajectories from the same data source but not for direct deployment on a differently instrumented milling dataset.

## 257 PDF p. 23: 3.4. Training Behavior of the Selected Policy (a77ab47e5b974117:p23:257:58c304d330c6)
3.4. Training Behavior of the Selected Policy

## 258 PDF p. 23: 3.4. Training Behavior of the Selected Policy (a77ab47e5b974117:p23:258:17774d24d817)
Figure 6 shows the smoothed rollout reward across the three confirmation seeds after

## 259 PDF p. 23: 3.4. Training Behavior of the Selected Policy (a77ab47e5b974117:p23:259:739056dbe496)
each history was interpolated to a common normalized training axis. The mean reward improved over the first two-thirds of training and reached its best region during the later updates. The trajectory did not settle into a monotonic plateau, however, and the between- seed dispersion remained appreciable. A decline near the end of the normalized axis further indicates that the last training update was not uniformly the best point across seeds. The confirmation analysis therefore relied on the retained selected checkpoints and independent episodes rather than inferring policy quality from the final training reward alone.

## 260 PDF p. 23: 3.4. Training Behavior of the Selected Policy (a77ab47e5b974117:p23:260:12ffa0c435ab)
0 20 40 60 80 100

## 261 PDF p. 23: 3.4. Training Behavior of the Selected Policy (a77ab47e5b974117:p23:261:af09d022d562)
Normalized Training Progress (%) −1.4 −1.3 −1.2 −1.1 −1.0 −0.9 −0.8Smoothed Mean Rollout Reward Mean across confirmation seeds

## 262 PDF p. 23: 3.4. Training Behavior of the Selected Policy (a77ab47e5b974117:p23:262:11c0be56ad58)
±1 standard deviation

## 263 PDF p. 23: 3.4. Training Behavior of the Selected Policy (a77ab47e5b974117:p23:263:2c83f59356df)
Figure 6. Normalized training convergence of the selected MIRA policy across three confirmation seeds.

## 264 PDF p. 23: 3.4. Training Behavior of the Selected Policy (a77ab47e5b974117:p23:264:8b901499232a)
The line is the mean smoothed rollout reward, and the shaded region denotes one standard deviation.

## 265 PDF p. 23: 3.4. Training Behavior of the Selected Policy (a77ab47e5b974117:p23:265:fbd6aaa7d53a)
The matched computational profile is reported in Table 7. Graph-MAPPO completed

## 266 PDF p. 23: 3.4. Training Behavior of the Selected Policy (a77ab47e5b974117:p23:266:5c8e6a7ffbb0)
the configured 800 updates (409,600 transitions) in 882.80 s, equivalent to 14.71 min or

## 267 PDF p. 23: 0.245 GPU-hours. MIRA met its validation-based early-stopping condition at update (a77ab47e5b974117:p23:267:d910f38e0f47)
0.245 GPU-hours. MIRA met its validation-based early-stopping condition at update

## 268 PDF p. 23: 0.245 GPU-hours. MIRA met its validation-based early-stopping condition at update (a77ab47e5b974117:p23:268:2349723fb926)
600 and therefore processed 307,200 transitions in 1038.54 s, equivalent to 17.31 min or

## 269 PDF p. 23: 0.288 GPU-hours. Thus, MIRA required 17.64% more wall-clock time despite complet- (a77ab47e5b974117:p23:269:b588c420f258)
0.288 GPU-hours. Thus, MIRA required 17.64% more wall-clock time despite complet- ing fewer updates. Normalized by completed updates, the measured training time was 1.104 s/update for Graph-MAPPO and 1.731 s/update for MIRA, a 56.86% increase. Cor- responding throughput was 463.98 and 295.80 transitions/s. The stored model states

## 270 PDF p. 23: 0.288 GPU-hours. Thus, MIRA required 17.64% more wall-clock time despite complet- (a77ab47e5b974117:p23:270:c1ddcc0f5a2b)
contained 411,490 parameters for Graph-MAPPO and 477,540 for MIRA, representing a

## 271 PDF p. 23: 0.288 GPU-hours. Thus, MIRA required 17.64% more wall-clock time despite complet- (a77ab47e5b974117:p23:271:5cbb557e8368)
16.05% increase. Representative checkpoint sizes were 3.91 and 4.55 MB, respectively. Peak accelerator memory observed during the matched runs was approximately 455 MiB for both controllers in the fixed six-machine, eighteen-job setting. These measurements are specific to the stated hardware and software environment and should not be interpreted as hardware-independent scalability estimates.

## 272 PDF p. 24: 0.288 GPU-hours. Thus, MIRA required 17.64% more wall-clock time despite complet- (a77ab47e5b974117:p24:272:bdf593d9328c)
Table 7. Matched computational profile of Graph-MAPPO and MIRA. Values refer to one seed-11

## 273 PDF p. 24: 0.288 GPU-hours. Thus, MIRA required 17.64% more wall-clock time despite complet- (a77ab47e5b974117:p24:273:f22443c58fda)
profiling run on one NVIDIA Tesla T4 per controller; MIRA stopped at update 600 according to its configured validation-based early-stopping rule. Measure Graph-MAPPO MIRA Maximum configured updates 800 800 Completed updates 800 600

## 274 PDF p. 24: 0.288 GPU-hours. Thus, MIRA required 17.64% more wall-clock time despite complet- (a77ab47e5b974117:p24:274:173fb3f3d5d4)
Processed transitions 409,600 307,200

## 275 PDF p. 24: 0.288 GPU-hours. Thus, MIRA required 17.64% more wall-clock time despite complet- (a77ab47e5b974117:p24:275:57e83a983a57)
Wall-clock time (min) 14.71 17.31 GPU-hours 0.245 0.288 Training time (s/update) 1.104 1.731 Throughput (transitions/s) 463.98 295.80

## 276 PDF p. 24: 0.288 GPU-hours. Thus, MIRA required 17.64% more wall-clock time despite complet- (a77ab47e5b974117:p24:276:24b8d2a312df)
Model parameters 411,490 477,540

## 277 PDF p. 24: 0.288 GPU-hours. Thus, MIRA required 17.64% more wall-clock time despite complet- (a77ab47e5b974117:p24:277:2a0db501df96)
Representative checkpoint size (MB) 3.91 4.55 Observed peak GPU memory (MiB) 455 455

## 278 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:278:de0d43a3c1b6)
3.5. Performance Across Learned and Conventional Controllers

## 279 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:279:5ba0f423a238)
Table 8 and Figure 7 report the five-method comparison. Relative to Graph-MAPPO,

## 280 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:280:80817ece9d0f)
MIRA reduced operational cost from 267.33 to 242.24 (9.38%), weighted tardiness from

## 281 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:281:3b7ef5fc9145)
128.36 to 92.29 (28.10%), and unexpected failures from 2.81 to 2.32 per episode (17.39%),

## 282 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:282:6ef4138418cf)
while increasing on-time completion from 0.436 to 0.539 (23.55% relative improvement). Relative to CBM-Beam, MIRA reduced cost by 54.96% and tardiness by 81.73%; relative to CBM-EDD, the reductions were 62.82% and 85.52%. All methods completed the same 18-job workload, so the differences concerned timing, interruptions, interventions, and resource continuity.

## 283 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:283:3037f110781c)
Table 8. Controller performance across 18 matched method–group–scenario blocks. Values are

## 284 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:284:439cfeaab3dd)
mean ± descriptive 95% t-based interval half-width.

## 285 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:285:008963b3b3d3)
Method Cost Tardiness Availability Failures Safety Violations Unnecessary Maintenance On-Time Rate

## 286 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:286:e5a15b3c93e3)
CBM-EDD [15,48] 651.61 ± 43.47 637.21 ± 97.45 0.8624 ± 0.0175 3.51 ± 0.75 9.94 ± 3.73 5.34 ± 1.49 0.019 ± 0.006

## 287 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:287:caa412c8a78e)
CBM-Beam [50] 537.82 ± 36.25 505.11 ± 102.05 0.8666 ± 0.0180 2.61 ± 0.64 6.13 ± 2.46 5.06 ± 1.41 0.098 ± 0.025

## 288 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:288:83f01cf75fc4)
Graph-MAPPO 267.33 ± 27.07 128.36 ± 47.23 0.9057 ± 0.0096 2.81 ± 0.78 3.54 ± 2.48 2.04 ± 0.55 0.436 ± 0.075

## 289 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:289:14fe2316cc8e)
MIRA without

## 290 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:290:81c3124231e4)
Safety Constraints 287.81 ± 39.69 147.44 ± 52.19 0.8979 ± 0.0105 2.96 ± 0.76 4.93 ± 2.17 2.42 ± 0.68 0.392 ± 0.072

## 291 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:291:bce67d882172)
MIRA 242.24 ± 37.89 92 .29 ± 43.53 0.8795 ± 0.0140 2.32 ± 0.81 0 .00 ± 0.00 2.62 ± 0.86 0.539 ± 0.107

## 292 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:292:8a8f5447e157)
200 300 400 500 600 700

## 293 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:293:c32463180c98)
Operational Cost MIRA Graph-MAPPO MIRA without Safety Constraints CBM-Beam CBM-EDD (a) Operational cost.

## 294 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:294:cb0e12bda184)
100 200 300 400 500 600 700

## 295 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:295:6147a8342f0a)
T otal Weighted T ardiness MIRA Graph-MAPPO MIRA without Safety Constraints CBM-Beam CBM-EDD (b) Weighted tardiness.

## 296 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:296:a67489110a42)
Figure 7. Operational performance across learned and conventional controllers. Error bars show

## 297 PDF p. 24: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p24:297:7bda3366a480)
descriptive 95% t-based intervals across matched blocks. MIRA’s availability was lower than that of Graph-MAPPO and MIRA without Safety Constraints, while unnecessary maintenance was higher than for Graph-MAPPO. These

## 298 PDF p. 25: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p25:298:b02a79898173)
results indicate a more conservative intervention policy. Nevertheless, MIRA exceeded the availability of both conventional controllers and required fewer unnecessary inter- ventions than either CBM baseline. The operational gains therefore reflect coordinated rescheduling and priority handling rather than preservation of machine uptime at all

## 299 PDF p. 25: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p25:299:99da64cf9643)
costs. Figure 8 visualizes the corresponding trade-off between unexpected failures and

## 300 PDF p. 25: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p25:300:ca0affb1ecf1)
machine availability.

## 301 PDF p. 25: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p25:301:886afb5dda46)
2.2 2.4 2.6 2.8 3.0

## 302 PDF p. 25: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p25:302:c3fdb860a7b5)
Unexpected Failures (Mean) 0.875 0.880 0.885 0.890 0.895 0.900 0.905 0.910Machine Availability (Mean) Graph-MAPPO MIRA MIRA without Safety Constraints

## 303 PDF p. 25: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p25:303:69b5cf59f609)
Figure 8. Trade-off between unexpected failures and machine availability. Marker size is proportional

## 304 PDF p. 25: 3.5. Performance Across Learned and Conventional Controllers (a77ab47e5b974117:p25:304:1e35577d7d3a)
to mean operational cost.

## 305 PDF p. 25: 3.6. Effect of the Execution Shield (a77ab47e5b974117:p25:305:f54731e1a388)
3.6. Effect of the Execution Shield The independently trained MIRA without Safety Constraints controller differs from MIRA in both training and execution. The same-policy comparison therefore provides a more direct test of hard enforcement. Removing the execution shield increased safety

## 306 PDF p. 25: 3.6. Effect of the Execution Shield (a77ab47e5b974117:p25:306:0ba9a4b19110)
violations from 0 to 3.56 per episode and operational cost from 242.24 to 262.85 (Table 9).

## 307 PDF p. 25: 3.6. Effect of the Execution Shield (a77ab47e5b974117:p25:307:566d326f76e3)
The paired differences were detectable for safety violations (p = 2.93 × 10−4, rrb = −1.000)

## 308 PDF p. 25: 3.6. Effect of the Execution Shield (a77ab47e5b974117:p25:308:b8d3ba446acb)
and cost (p = 0.00769, rrb = −0.696). Tardiness decreased from 92.29 to 86.43, and on-time

## 309 PDF p. 25: 3.6. Effect of the Execution Shield (a77ab47e5b974117:p25:309:58725cfa17d6)
completion increased from 0.539 to 0.571 without the shield, showing that hard protection entailed a measurable delivery trade-off.

## 310 PDF p. 25: 3.6. Effect of the Execution Shield (a77ab47e5b974117:p25:310:d737ade53fe0)
Table 9. Same-policy execution shield comparison across 18 matched seed–scenario blocks.

## 311 PDF p. 25: 3.6. Effect of the Execution Shield (a77ab47e5b974117:p25:311:c31fecd7ad78)
Execution Setting Cost Tardiness Failures Safety Violations On-Time Rate

## 312 PDF p. 25: 3.6. Effect of the Execution Shield (a77ab47e5b974117:p25:312:b4d042284cbc)
MIRA with execution shield 242.24 92.29 2.32 0.00 0.539

## 313 PDF p. 25: 3.6. Effect of the Execution Shield (a77ab47e5b974117:p25:313:7bfef185a512)
Same policy without execution shield 262.85 86.43 2.32 3.56 0.571

## 314 PDF p. 25: 3.6. Effect of the Execution Shield (a77ab47e5b974117:p25:314:3df65a7a8a8f)
MIRA recorded no safety violation in its 360 confirmation episodes. Graph-MAPPO and MIRA without Safety Constraints averaged 3.54 and 4.93 violations per episode. The action-repair layer was invoked frequently: MIRA averaged 74.87 health-aware blocked dispatch proposals, 74.84 safe-start blocks, 57.70 projected completion warnings, and 37.86 safe-action repairs per episode. Emergency stops and physical interlocks averaged 0.82 and 0.28 per episode. Zero violations therefore resulted from repeated screening and repair, not from uniformly safe proposals by the learned actors.

## 315 PDF p. 25: 3.7. Communication Efficiency and Critical-Message Retention (a77ab47e5b974117:p25:315:d56572bd7572)
3.7. Communication Efficiency and Critical-Message Retention

## 316 PDF p. 25: 3.7. Communication Efficiency and Critical-Message Retention (a77ab47e5b974117:p25:316:65c2a3b94f93)
Figure 9 summarizes the communication burden and corrected critical-message recall.

## 317 PDF p. 25: 3.7. Communication Efficiency and Critical-Message Retention (a77ab47e5b974117:p25:317:c7c075b4566b)
MIRA reduced message count from 747.77 for Graph-MAPPO to 112.35 messages per

## 318 PDF p. 26: 3.7. Communication Efficiency and Critical-Message Retention (a77ab47e5b974117:p26:318:4364beee450c)
episode (84.98%) and transmitted data from 1550.34 to 250.63 kB (83.83%). Corrected

## 319 PDF p. 26: 3.7. Communication Efficiency and Critical-Message Retention (a77ab47e5b974117:p26:319:c8ceb64035be)
critical-message recall was 0.98846 for MIRA and 0.98848 for Graph-MAPPO; the difference was not statistically detectable. MIRA without Safety Constraints sent 477.06 messages and 1001.28 kB per episode, with recall of 0.98219. CBM-EDD and CBM-Beam used continuous communication and sent 904.93 and 804.53 messages per episode; their corrected recall values were 0.99228 and 0.99286.

## 320 PDF p. 26: 3.7. Communication Efficiency and Critical-Message Retention (a77ab47e5b974117:p26:320:dcbe2abb708f)
0 200 400 600 800

## 321 PDF p. 26: 3.7. Communication Efficiency and Critical-Message Retention (a77ab47e5b974117:p26:321:f203553673c7)
Messages per Episode MIRA MIRA without Safety Constraints Graph-MAPPO

## 322 PDF p. 26: 3.7. Communication Efficiency and Critical-Message Retention (a77ab47e5b974117:p26:322:325f97812c15)
Recall = 0.988

## 323 PDF p. 26: 3.7. Communication Efficiency and Critical-Message Retention (a77ab47e5b974117:p26:323:004edb9f7bda)
Recall = 0.982

## 324 PDF p. 26: 3.7. Communication Efficiency and Critical-Message Retention (a77ab47e5b974117:p26:324:325f97812c15)
Recall = 0.988

## 325 PDF p. 26: 3.7. Communication Efficiency and Critical-Message Retention (a77ab47e5b974117:p26:325:a93a76e42199)
Figure 9. Communication burden and corrected critical-message recall. Error bars represent descrip-

## 326 PDF p. 26: 3.7. Communication Efficiency and Critical-Message Retention (a77ab47e5b974117:p26:326:9d78522b732d)
tive 95% t-based intervals for message count; recall was computed only for episodes containing at least one critical message. The conventional controllers achieved slightly higher conditional recall because they transmitted continuously, but at a substantially greater communication cost and with weaker production performance. Because an otherwise identical continuous- communication MIRA policy was not evaluated, the communication reduction is inter- preted as a system-level result rather than as an isolated causal estimate for the communi- cation actor.

## 327 PDF p. 26: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p26:327:aa3b7baefa0d)
3.8. Scenario and Robustness Analysis

## 328 PDF p. 26: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p26:328:203f066070ce)
Figure 10 reports MIRA’s favorable percentage change relative to Graph-MAPPO

## 329 PDF p. 26: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p26:329:15ff03cc77f1)
across the six confirmation scenarios. No safety violations were recorded for MIRA. The largest tardiness reduction occurred under network congestion (47.27%), followed by normal operation (41.88%) and sudden deterioration (38.33%). The degraded health-input reliability scenario was the principal exception to the overall cost pattern: MIRA’s cost was 393.25, compared with 347.79 for Graph-MAPPO, while tardiness improved by only 3.43%. This finding is consistent with a controller that relied on deterministic point estimates after the uncertainty gate was not met. The graded perturbation tests further examined degradation intensity, production

## 330 PDF p. 26: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p26:330:5802fc2fae49)
load, sensor noise, missing health observations, and network stress (Table 10). No safety

## 331 PDF p. 26: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p26:331:4c9f37783330)
violations occurred in the 360 robustness episodes. Severe production load produced the largest operational deterioration: weighted tardiness reached 298.33 and on-time completion fell to 0.164. Severe network stress reduced corrected critical-message recall to 0.9257. Severe degradation increased cost to 247.92, while severe missing observations increased cost to 215.27 and failures to 1.88. Sensor-noise perturbations had a smaller effect on the reported means.

## 332 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:332:2c1d627945a5)
Normal Operation Accelerated DegradationHigh Production LoadNetwork Congestion Degraded Health-Input Reliability Sudden Deterioration Operational Cost Weighted T ardiness Unexpected Failures Safety Violations Messages Machine Availability On-Time Completion Rate Corrected Critical-Message Recall

## 333 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:333:1cd360e88b4f)
10.3 14.3 17.2 12.1 -13.1 21.3

## 334 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:334:18c96a07b4e0)
41.9 27.4 23.9 47.3 3.4 38.3

## 335 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:335:5626e6c45009)
16.1 40.8 15.9 16.8 0.9 29.1

## 336 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:336:737f7757f613)
100.0 100.0 100.0 100.0 100.0 100.0

## 337 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:337:fef15948688e)
86.8 73.7 84.8 83.5 99.0 81.8

## 338 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:338:3f071509550c)
-3.8 -3.1 -4.2 -3.7 0.1 -2.7

## 339 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:339:f4e85ec3cbb5)
24.9 24.3 39.7 28.1 6.4 30.0

## 340 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:340:493ae8ab3a12)
0.3 -0.5 0.2 0.2 -0.2

## 341 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:341:2de4bcda8d3e)
0 20 40 60 80 100 Favourable Percentage Change Relative to Graph-MAPPO (%)N/A

## 342 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:342:4e3c3c207eff)
Figure 10. Scenario-wise favorable percentage change in MIRA relative to Graph-MAPPO. Positive

## 343 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:343:7ea41823c726)
values favor MIRA; negative values indicate deterioration. Blank cells occur where the percentage change was undefined.

## 344 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:344:9323cb3e62ea)
Table 10. MIRA performance under nominal and severe robustness conditions. Values are means

## 345 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:345:85a8b54d5d44)
over three checkpoints and eight episodes per checkpoint at each level. Factor Level Cost Tardiness Failures Safety Violations On-Time Rate Critical Recall

## 346 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:346:5b46b99b6763)
Degradation intensity Nominal 193.77 49.21 1.50 0.00 0.648 0.9907

## 347 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:347:45c3a4078d25)
Severe 247.92 81.75 1.67 0.00 0.572 0.9799

## 348 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:348:aeea5561f2c3)
Production load Nominal 179.88 34.75 1.33 0.00 0.743 0.9959

## 349 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:349:0226bfcc5dcd)
Severe 234.33 298.33 1.38 0.00 0.164 0.9877

## 350 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:350:935793615fd8)
Sensor noise Nominal 177.09 42.33 1.08 0.00 0.644 0.9938

## 351 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:351:137bf9d0c480)
Severe 197.83 44.67 1.04 0.00 0.674 0.9836

## 352 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:352:407417e5106c)
Missing health

## 353 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:353:6135f3c05114)
observations Nominal 180.82 35.63 1.42 0.00 0.734 0.9950

## 354 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:354:8e0731f64fd8)
Severe 215.27 66.04 1.88 0.00 0.581 0.9948

## 355 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:355:86ac59980147)
Network stress Nominal 185.75 35.92 1.58 0.00 0.674 0.9922

## 356 PDF p. 27: 3.8. Scenario and Robustness Analysis (a77ab47e5b974117:p27:356:a8d8fab6dcb2)
Severe 190.56 56.38 0.96 0.00 0.606 0.9257

## 357 PDF p. 27: 3.9. Checkpoint and Reward-Component Sensitivity (a77ab47e5b974117:p27:357:9156a2e3960a)
3.9. Checkpoint and Reward-Component Sensitivity Checkpoint behavior was examined because the training curves were non-monotonic and between-seed dispersion remained appreciable. For seeds 11 and 29, the latest check-

## 358 PDF p. 27: 3.9. Checkpoint and Reward-Component Sensitivity (a77ab47e5b974117:p27:358:547b9f9781ca)
point increased cost by 5.88% and 4.80%, tardiness by 53.23% and 53.45%, and message

## 359 PDF p. 27: 3.9. Checkpoint and Reward-Component Sensitivity (a77ab47e5b974117:p27:359:b44192d46898)
count by 53.23% and 32.03%, respectively. On-time completion decreased by 24.27% and 18.73%. Seed 47 was comparatively stable: cost changed by 0.39%, tardiness decreased by 6.34%, and on-time completion increased by 11.47%. All selected and latest checkpoints retained zero safety violations. These results support validation-based checkpoint selection

## 360 PDF p. 27: 3.9. Checkpoint and Reward-Component Sensitivity (a77ab47e5b974117:p27:360:69f94fcade46)
and show that the terminal training update was not uniformly optimal. Table 11 reports

## 361 PDF p. 27: 3.9. Checkpoint and Reward-Component Sensitivity (a77ab47e5b974117:p27:361:0d7dccec2be1)
the seed-specific changes.

## 362 PDF p. 28: 3.9. Checkpoint and Reward-Component Sensitivity (a77ab47e5b974117:p28:362:0c421dc8ae9a)
Table 11. Relative change from the validation-selected checkpoint to the latest checkpoint. Positive

## 363 PDF p. 28: 3.9. Checkpoint and Reward-Component Sensitivity (a77ab47e5b974117:p28:363:b87e13b6a418)
values indicate an increase. Seed Cost (%) Tardiness (%) Messages (%) On-Time Rate (%)

## 364 PDF p. 28: 3.9. Checkpoint and Reward-Component Sensitivity (a77ab47e5b974117:p28:364:1efaa5053c33)
11 5.88 53.23 53.23 −24.27

## 365 PDF p. 28: 3.9. Checkpoint and Reward-Component Sensitivity (a77ab47e5b974117:p28:365:f2991f608018)
29 4.80 53.45 32.03 −18.73

## 366 PDF p. 28: 3.9. Checkpoint and Reward-Component Sensitivity (a77ab47e5b974117:p28:366:abeb3598c2c0)
47 0.39 −6.34 −2.38 11.47

## 367 PDF p. 28: 3.9. Checkpoint and Reward-Component Sensitivity (a77ab47e5b974117:p28:367:54e6630ce622)
The ±20% fixed-trajectory component analysis retained MIRA as the lowest adjusted-

## 368 PDF p. 28: 3.9. Checkpoint and Reward-Component Sensitivity (a77ab47e5b974117:p28:368:37c6aa599a01)
cost method for every tested maintenance, failure, downtime, communication, QoS, unsafe- operation, emergency-stop, and residual tardiness-related component. For example, a 20% increase in maintenance cost raised MIRA’s adjusted mean cost from 242.24 to 255.38, while a 20% increase in failure cost raised it to 250.60; MIRA remained ranked first. This result supports stability of the outcome ranking to moderate cost-accounting changes, not invariance of a retrained policy to a different reward function.

## 369 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:369:bd6b3b29bb74)
3.10. Exploratory Statistical Comparisons Exploratory Friedman tests across the five controllers yielded matched-block dif-

## 370 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:370:07a8792d3d88)
ferences for operational cost ( p = 1.31 × 10−12), weighted tardiness ( p = 8.51 × 10−13),

## 371 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:371:6f7cf3ced577)
safety violations ( p = 1.49 × 10−12), messages ( p = 2.88 × 10−14), on-time completion

## 372 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:372:f399f799247e)
(p = 4.13 × 10−13), and corrected critical-message recall (p = 3.41 × 10−6). Table 12 reports

## 373 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:373:71780fc29423)
Holm-adjusted comparisons for the principal outcomes.

## 374 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:374:7cdcfa891a06)
Table 12. Exploratory Holm-corrected Wilcoxon comparisons across matched seed–scenario blocks.

## 375 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:375:1dc3178d26b0)
Each cell reports pHolm/rrb for MIRA minus the comparator; the six scenarios nested within a trained seed are repeated evaluations, not independent training replications. Metric Graph-MAPPO MIRA Without Safety Constraints CBM-EDD CBM-Beam

## 376 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:376:5bb99575672a)
Operational cost 0.02685/ −0.591 0.00168/ −0.836 3.1 × 10−5/−1.000 3.1 × 10−5/−1.000

## 377 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:377:070c3aa4ad42)
Weighted tardiness 0.00658/ −0.708 3.81 × 10−4/−0.906 3.1 × 10−5/−1.000 3.1 × 10−5/−1.000

## 378 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:378:fc49c7aec0e6)
Unexpected failures 0.00410/ −0.860 0.00410/ −0.882 0.00117/ −1.000 0.22263/ −0.327

## 379 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:379:514e7c29ab9c)
Safety violations 3.92 × 10−4/−1.000 3.92 × 10−4/−1.000 3.1 × 10−5/−1.000 3.1 × 10−5/−1.000

## 380 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:380:ba495498352f)
Messages 3.1 × 10−5/−1.000 8.39 × 10−4/−0.836 3.1 × 10−5/−1.000 3.1 × 10−5/−1.000

## 381 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:381:743b2364bcc6)
On-time completion 0.01132/0.699 0.00107/0.860 3.1 × 10−5/1.000 3.1 × 10−5/1.000

## 382 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:382:f23919829829)
Critical-message recall 0.80396/0.083 0.06030/0.633 0.01007/ −0.817 0.00342/ −0.900

## 383 PDF p. 28: 3.10. Exploratory Statistical Comparisons (a77ab47e5b974117:p28:383:c87441f65d82)
Negative rrb values indicate a lower MIRA outcome; the preferred direction depends on the metric. Conventional controller blocks are matched evaluation groups, not independent training seeds. MIRA had lower cost, tardiness, safety violations, and message count than both conventional controllers. Unexpected failures did not differ detectably between MIRA and CBM-Beam after Holm adjustment. The conventional controllers achieved slightly higher conditional critical-message recall because they communicated continuously. The statistical analysis remains limited by three independently trained MIRA checkpoints and is interpreted together with effect sizes, descriptive intervals, scenario consistency, and checkpoint sensitivity.

## 384 PDF p. 28: 3.11. Independent-Seed Descriptive Analysis (a77ab47e5b974117:p28:384:4d8656e8cad2)
3.11. Independent-Seed Descriptive Analysis

## 385 PDF p. 28: 3.11. Independent-Seed Descriptive Analysis (a77ab47e5b974117:p28:385:5351559bc0e2)
Table 13 reports the favorable percentage change in MIRA relative to Graph-MAPPO

## 386 PDF p. 28: 3.11. Independent-Seed Descriptive Analysis (a77ab47e5b974117:p28:386:ff4b800ddc03)
after averaging the six scenarios within each independently trained seed. MIRA reduced unexpected failures, safety violations, and message count in all three seeds. Operational

## 387 PDF p. 28: 3.11. Independent-Seed Descriptive Analysis (a77ab47e5b974117:p28:387:c2bd055a9579)
cost favored MIRA for seeds 11 and 47 but was 0.25% higher for seed 29. Weighted tardiness

## 388 PDF p. 28: 3.11. Independent-Seed Descriptive Analysis (a77ab47e5b974117:p28:388:a677ff8790a6)
favored MIRA for seeds 11 and 29 but was 10.99% higher for seed 47. On-time completion

## 389 PDF p. 29: 3.11. Independent-Seed Descriptive Analysis (a77ab47e5b974117:p29:389:f2a81d9f1dc4)
followed the same two-of-three pattern and was 10.29% lower for seed 47. The aggregate improvements in cost, tardiness, and on-time completion were therefore not uniform across independent training runs.

## 390 PDF p. 29: 3.11. Independent-Seed Descriptive Analysis (a77ab47e5b974117:p29:390:8dea94c0dbf3)
Table 13. Independent-seed favorable percentage change in MIRA relative to Graph-MAPPO after

## 391 PDF p. 29: 3.11. Independent-Seed Descriptive Analysis (a77ab47e5b974117:p29:391:f54216cddb8b)
averaging the six confirmation scenarios within each seed. Positive values favor MIRA; negative values indicate deterioration. Seed Cost (%) Tardiness (%) Failures (%) Safety Violations (%) Messages (%) On-Time Rate (%)

## 392 PDF p. 29: 3.11. Independent-Seed Descriptive Analysis (a77ab47e5b974117:p29:392:372eb645910c)
11 16.30 48.06 16.08 100.00 86.47 44.31

## 393 PDF p. 29: 3.11. Independent-Seed Descriptive Analysis (a77ab47e5b974117:p29:393:62e6ada12061)
29 −0.25 47.34 22.97 100.00 80.25 36.46

## 394 PDF p. 29: 3.11. Independent-Seed Descriptive Analysis (a77ab47e5b974117:p29:394:b4b000a69c64)
47 11.78 −10.99 12.88 100.00 88.19 −10.29

## 395 PDF p. 29: 3.12. Post-Training Safety-Margin Sensitivity (a77ab47e5b974117:p29:395:7d6dda9ebc4a)
3.12. Post-Training Safety-Margin Sensitivity The selected MIRA checkpoints were evaluated at projected-health safe-start thresh- olds of 0.124, 0.128, and 0.132, obtained by changing only the dispatch start margin while

## 396 PDF p. 29: 3.12. Post-Training Safety-Margin Sensitivity (a77ab47e5b974117:p29:396:d8830996af76)
retaining the critical-wear health value of 0.12. Table 14 summarizes the means across

## 397 PDF p. 29: 3.12. Post-Training Safety-Margin Sensitivity (a77ab47e5b974117:p29:397:b57a266560a4)
the three independent seed-level summaries. No safety violation occurred in any of the 1080 threshold-analysis episodes. Relative to the nominal setting, operational cost changed by less than 0.18%, weighted tardiness by less than 1.30%, unexpected failures by less than 2.04%, and on-time completion by less than 0.09%. The higher margin increased safe-start blocks from 74.84 to 77.60 per episode, confirming that the modified rule was active, while the remaining operational changes were small within the tested range.

## 398 PDF p. 29: 3.12. Post-Training Safety-Margin Sensitivity (a77ab47e5b974117:p29:398:8d7c25a4d77f)
Table 14. Post-training sensitivity to the projected-health dispatch start threshold. Values are means

## 399 PDF p. 29: 3.12. Post-Training Safety-Margin Sensitivity (a77ab47e5b974117:p29:399:57048c478f95)
across three independently trained seed summaries; each seed summary averages six scenarios with 20 episodes per scenario. Threshold Setting Safe-Start Threshold Cost Tardiness Failures Safety Violations On-Time Rate Safe-Start Blocks

## 400 PDF p. 29: 3.12. Post-Training Safety-Margin Sensitivity (a77ab47e5b974117:p29:400:2bfab7a38e9c)
Lower margin 0.124 242.07 93.17 2.29 0.00 0.539 74.66

## 401 PDF p. 29: 3.12. Post-Training Safety-Margin Sensitivity (a77ab47e5b974117:p29:401:12026eedfdb8)
Nominal 0.128 242.24 92.29 2.32 0.00 0.539 74.84

## 402 PDF p. 29: 3.12. Post-Training Safety-Margin Sensitivity (a77ab47e5b974117:p29:402:f0f579c57170)
Higher margin 0.132 241.83 93.49 2.28 0.00 0.539 77.60

## 403 PDF p. 29: 3.12. Post-Training Safety-Margin Sensitivity (a77ab47e5b974117:p29:403:28144e575adf)
This analysis isolates local execution-layer sensitivity after training. It does not estab- lish threshold invariance under policy retraining, certified industrial safety, or factory-level effectiveness.

## 404 PDF p. 29: 4. Discussion (a77ab47e5b974117:p29:404:54c664ce8062)
4. Discussion

## 405 PDF p. 29: 4.1. Comparative and Safety Performance (a77ab47e5b974117:p29:405:c7e66346a08b)
4.1. Comparative and Safety Performance The comparison with learned and conventional controllers supports the joint treatment of maintenance and production [ 23,54]. MIRA reduced cost, tardiness, failures, and communication demand relative to Graph-MAPPO and produced substantially lower cost and tardiness than CBM-EDD and CBM-Beam. The conventional comparison should nevertheless be interpreted within its scope: CBM-Beam is a bounded rolling-horizon search heuristic rather than an exact optimum, and both conventional controllers used continuous communication. The results establish an advantage over the implemented operational baselines under the implemented simulator, not global optimality. The independent-seed presentation qualifies the aggregate comparison. Failures, safety violations, and communication demand favored MIRA in all three trained seeds, but cost, tardiness, and on-time completion favored MIRA in only two. The overall means

## 406 PDF p. 30: 4.1. Comparative and Safety Performance (a77ab47e5b974117:p30:406:b9c9bc006ed6)
therefore summarize a heterogeneous three-seed result rather than a uniform improvement across independent policies. This pattern reinforces the need to interpret the matched-block tests as exploratory and to report effect magnitude together with seed-level direction. Safety entered MIRA at both learning and execution levels. Failure and safety critics with adaptive dual multipliers discouraged risky proposals, whereas masks, projected- health checks, interlocks, and deterministic repair prevented unsafe or infeasible execution. The same-policy comparison provides direct evidence for the hard layer: removing the

## 407 PDF p. 30: 4.1. Comparative and Safety Performance (a77ab47e5b974117:p30:407:59c24b452fbc)
shield increased safety violations from 0 to 3.56 and cost from 242.24 to 262.85 per episode.

## 408 PDF p. 30: 4.1. Comparative and Safety Performance (a77ab47e5b974117:p30:408:afe0a751bc01)
The accompanying decrease in tardiness and increase in on-time completion without the shield show that protection was not operationally free. MIRA’s lower availability and higher unnecessary maintenance rate relative to Graph-MAPPO reinforce this interpretation. The architecture therefore favored conservative intervention and safe completion rather than improving all operational outcomes simultaneously. The dispatch start analysis provides a local check on the configured safety margin. Thresholds from 0.124 to 0.132 retained zero safety violations and changed the principal aggregate outcomes only modestly, although the higher threshold increased blocked safe starts. This result indicates stability around the nominal simulator setting; it does not justify transferring the threshold to a factory, where engineering limits, hazard analysis, operator procedures, and certification requirements would determine the permissible value. Graph-MAPPO already used graph-conditioned learning, so the observed differences cannot be assigned to the graph encoder alone. They reflect the combined effects of coordinated actors, constraint learning, execution repair, and selective communication. The shield analysis isolates the complete hard enforcement layer but does not identify the marginal effect of each individual repair rule.

## 409 PDF p. 30: 4.2. Robustness and MARL Stability (a77ab47e5b974117:p30:409:50dd07d867df)
4.2. Robustness and MARL Stability The robustness results distinguish safety retention from operational invariance. No safety violations occurred under graded degradation, load, sensing, missing-observation, or network perturbations, but delivery and communication performance deteriorated under severe conditions. Production load produced the largest increase in tardiness and the largest loss of on-time completion, while severe network stress reduced critical-message recall. The controller therefore retained hard safety enforcement across the tested conditions but did not preserve nominal production performance. The profiling results quantify the additional training burden associated with the con- strained MIRA formulation. Graph-MAPPO and MIRA share the dominant graph-encoding and MAPPO/PPO policy-optimization structure; MIRA adds the communication actor, centralized failure and safety critics, adaptive dual updates, and deterministic feasibility and projected-health screening. The model-state parameter count increased by 16.05%, while the matched run required 17.64% more wall-clock time even though validation-based early stopping terminated MIRA after 600 rather than 800 updates. On a completed-update basis, the measured training cost increased from 1.104 to 1.731 s/update. The failure and safety critics and dual updates are training-time components and are not required during decentralized execution; consequently, the measured training overhead should not be

## 410 PDF p. 30: 4.2. Robustness and MARL Stability (a77ab47e5b974117:p30:410:78978f49b527)
interpreted as an equivalent increase in deployment-time computation. The checkpoint analysis also illustrates recognized limitations of multi-agent reinforce- ment learning. Training was computationally demanding, non-monotonic, and sensitive to initialization and checkpoint selection. The latest checkpoints for seeds 11 and 29 were ma- terially worse than the validation-selected checkpoints for cost, tardiness, communication, and on-time completion, whereas seed 47 changed little. Centralized critics, vectorized rollouts, gradient clipping, validation-based selection, and three independent seeds re-

## 411 PDF p. 31: 4.2. Robustness and MARL Stability (a77ab47e5b974117:p31:411:589c6a567f0f)
duced dependence on a single optimization trajectory but did not eliminate between-run variability. The independent-seed summaries further showed that seed 47 reversed the aggregate direction for tardiness and on-time completion, while seed 29 was marginally worse for cost. The checkpoint and seed-level analyses provide complementary evidence on within- and between-run stability; neither is equivalent to broader independent replication.

## 412 PDF p. 31: 4.3. Health Input, Reward Design, and Communication (a77ab47e5b974117:p31:412:a23b7ea028fb)
4.3. Health Input, Reward Design, and Communication The evidential TCN produced the lowest point-estimation error on the primary test set, but predictive uncertainty did not satisfy the pre-specified validation criterion for oper- ational use. High interval coverage was insufficient because uncertainty did not reliably rank validation cases by expected error. The deployed policy therefore used determin- istic health estimates, while the probabilistic models remained diagnostic alternatives. This distinction between interval coverage and decision relevance is also recognized in predictive-maintenance research [55]. The PHM 2010 stress test further limits generalization: negative R2 values and weak interval performance showed that the representation did not transfer directly across sensing systems and operating regimes. Cross-domain use would require sensor harmonization, recalibration, or domain adaptation. The explicit reward coefficients encode the intended operational priorities: failures and unsafe operation were more costly than planned intervention, while communication and protective stops carried smaller penalties. MIRA remained the lowest-cost method

## 413 PDF p. 31: 4.3. Health Input, Reward Design, and Communication (a77ab47e5b974117:p31:413:5541c49bf61c)
under the fixed-trajectory ±20% component analysis. This supports stability of the reported

## 414 PDF p. 31: 4.3. Health Input, Reward Design, and Communication (a77ab47e5b974117:p31:414:8f89792bee5e)
ranking to moderate coefficient accounting changes but does not establish that policies retrained with different weights would converge to the same behavior. MIRA reduced message count and transmitted data by approximately 85% and 84%, respectively, without a detectable recall difference relative to Graph-MAPPO, consistent with the motivation for communication-aware coordination in bandwidth-constrained IIoT systems [56]. Continu- ous communication gave CBM-EDD and CBM-Beam slightly higher conditional recall, but at a much greater traffic cost. Because no otherwise identical continuous-communication MIRA controller was trained, the communication result remains attributable to the complete architecture rather than to the communication actor alone.

## 415 PDF p. 31: 4.4. Limitations and Future Research (a77ab47e5b974117:p31:415:09a7241fcbd6)
4.4. Limitations and Future Research The operational study was simulation-based and does not establish factory-level effec- tiveness, certified functional safety, or real-time performance under industrial hardware and operator intervention. Only three policies were trained independently. The six scenario summaries within each seed reused the same policy and were not independent training replications; the matched-block rank tests were therefore treated as exploratory and sup- plemented by seed-level descriptive results. The dispatch start sensitivity analysis varied a narrow execution-layer margin after training and does not establish invariance under retraining or under wider threshold changes. The policy heads were fixed for six machines and eighteen jobs, so agent-count and variable-size scalability were not tested. Production demand stress was represented through processing-time and due-date-tightness multi- pliers; a separate experiment varying the stochastic job-arrival rate was not conducted. Although the revised evaluation included four comparators, it did not include an exact mixed-integer or constraint-programming optimum or an exhaustive set of reinforcement learning methods. Reward sensitivity used fixed trajectories rather than policy retraining. The communication mechanism lacks an otherwise identical continuous-communication control, the shield analysis disables the enforcement layer as a whole rather than individual

## 416 PDF p. 31: 4.4. Limitations and Future Research (a77ab47e5b974117:p31:416:2776f5763690)
rules, and the health representation did not transfer to PHM 2010 without adaptation.

## 417 PDF p. 32: 4.4. Limitations and Future Research (a77ab47e5b974117:p32:417:418c575b9e34)
The industrial grounding described in Section 2.4.4 establishes structural and behav- ioral consistency within the controlled testbed, but it is not equivalent to calibration against synchronized factory production records. The available CNC datasets contain machine- condition measurements without the production, maintenance resource, network, and counterfactual decision traces needed to validate the complete closed-loop environment. The reported computational measurements also have a limited scope: they were obtained from one matched seed on a two-Tesla-T4 platform and quantify implementation-specific training cost under the fixed six-machine, eighteen-job setting rather than universal runtime, energy consumption, or variable-size scalability. Future work should examine additional independent seeds, variable-size graph poli- cies, broader reinforcement learning baselines, exact optimization on tractable instances, re- ward and threshold retraining, individual shield-rule ablations, continuous-communication controls, and cross-domain adaptation. Hardware-in-the-loop and factory studies are required to determine machine-specific safety thresholds and to assess real latency, mainte- nance resource contention, operator override, failure modes, and certification requirements. Such studies should also report deployment latency, memory demand, and computational cost on representative edge or industrial computing hardware, together with plant-specific

## 418 PDF p. 32: 4.4. Limitations and Future Research (a77ab47e5b974117:p32:418:4a45e1b3437a)
calibration of production, maintenance, and communication dynamics.

## 419 PDF p. 32: 5. Conclusions (a77ab47e5b974117:p32:419:d98bc3c66d8f)
5. Conclusions In this paper, we developed MIRA, a deterministic-health-informed, safety-constrained graph-based multi-agent reinforcement learning architecture for joint maintenance, produc- tion rescheduling, and IIoT communication. Relative to Graph-MAPPO, MIRA reduced

## 420 PDF p. 32: 5. Conclusions (a77ab47e5b974117:p32:420:5d1016f8832f)
operational cost from 267.33 to 242.24, weighted tardiness from 128.36 to 92.29, and unex-

## 421 PDF p. 32: 5. Conclusions (a77ab47e5b974117:p32:421:ecccb8686d88)
pected failures from 2.81 to 2.32 per episode, while increasing on-time completion from

## 422 PDF p. 32: 5. Conclusions (a77ab47e5b974117:p32:422:80d959eb620a)
0.436 to 0.539. It also reduced message count and transmitted data by 84.98% and 83.83%,

## 423 PDF p. 32: 5. Conclusions (a77ab47e5b974117:p32:423:d3d4c406c4d1)
respectively, without a statistically detectable difference in corrected critical-message recall. MIRA achieved substantially lower cost and tardiness than CBM-EDD and the rolling- horizon CBM-Beam controller. The aggregate comparison was not uniform across independently trained policies. Failures, safety violations, and message count favored MIRA in all three seeds, whereas cost, tardiness, and on-time completion favored MIRA in two of the three seeds. Hard safety enforcement had a direct effect: removing the execution shield increased safety violations

## 424 PDF p. 32: 5. Conclusions (a77ab47e5b974117:p32:424:ef3d4f547901)
from 0 to 3.56 per episode and operational cost from 242.24 to 262.85, although tardiness

## 425 PDF p. 32: 5. Conclusions (a77ab47e5b974117:p32:425:005abbe5be42)
decreased and on-time completion improved slightly. Across projected-health safe-start

## 426 PDF p. 32: 5. Conclusions (a77ab47e5b974117:p32:426:23715a83d93c)
thresholds of 0.124, 0.128, and 0.132, no safety violations were observed in 1080 post-

## 427 PDF p. 32: 5. Conclusions (a77ab47e5b974117:p32:427:79aba87b2c1b)
training evaluation episodes, and the principal aggregate outcomes changed only modestly. No safety violations occurred in the graded robustness tests; however, severe production load increased weighted tardiness to 298.33, while severe network stress reduced critical- message recall to 0.9257. The latest-checkpoint analysis showed substantial increases in tardiness and corresponding reductions in on-time completion for seeds 11 and 29. Reward sensitivity was evaluated using fixed trajectories rather than through policy retraining. The results support MIRA as a coordinated decision-support architecture under con- trolled simulation, not as a factory-validated, domain-robust, or globally optimal controller. Cross-domain health transfer failed without adaptation, variable-size scalability was not evaluated, and the threshold analysis did not involve policy retraining or industrial cer- tification. Broader independent replication, expanded optimization and reinforcement learning baselines, variable-size policies, cross-domain adaptation, and hardware-in-the- loop or factory validation are required before practical safety–performance claims can be established.

## 428 PDF p. 33: 5. Conclusions (a77ab47e5b974117:p33:428:a138c4c00211)
Author Contributions: Conceptualization, M.A.B. and M.L.; methodology, M.A.B.; software, M.A.B.; validation, M.A.B., A.A. and M.L.; formal analysis, M.A.B.; investigation, M.A.B.; resources, A.A. and M.L.; data curation, M.A.B.; writing—original draft preparation, M.A.B.; writing—review and editing, A.A. and M.L.; visualization, M.A.B.; supervision, M.L.; project administration, M.A.B. and M.L. All authors have read and agreed to the published version of the manuscript. Funding: This research received no external funding. Institutional Review Board Statement: Not applicable. Data Availability Statement: The primary CNC milling data and the PHM Society 2010 challenge data are publicly available from the sources cited in this article [3,35]. Acknowledgments: This research was conducted within the Explainable Artificial Intelligence and Optimization Research (XAiOR) (https://iub.ac.bd/academics/departments/ps/research/dps- research-groups-artificial-intelligence accessed on 24 July 2026) group, Department of Physical Sciences, Independent University, Bangladesh. Conflicts of Interest: The authors declare no conflicts of interest. Abbreviations The following abbreviations are used in this manuscript: CNC Computer numerical control CTDE Centralized training and decentralized execution Dec-POMDP Decentralized partially observable Markov decision process IIoT Industrial Internet of Things MAE Mean absolute error MAPPO Multi-agent proximal policy optimization

## 429 PDF p. 33: 5. Conclusions (a77ab47e5b974117:p33:429:51e5e0fb0bcd)
MARL Multi-agent reinforcement learning MC Monte Carlo MPIW Mean prediction interval width PHM Prognostics and health management PICP Prediction interval coverage probability PPO Proximal policy optimization QoS Quality of service RL Reinforcement learning RMSE Root-mean-square error RUL Remaining useful life TCN Temporal convolutional network TWT Total weighted tardiness
