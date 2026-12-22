# Policy-Guided Latent Subgoal Learning for Hierarchical Offline Multi-Agent Goal-Conditioned Reinforcement Learning

Authors: Shiyi Yang; Rongpeng Li; Niannian Wu; Kechen Meng; Zhifeng Zhao
Source: https://manualmechanic.invalid/local-source/81049aa864c1c09b15e45f5965f7bf8b5a4d3649b39f804ddedcd72ee5d315aa
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (81049aa864c1c09b:p1:1:44572af1f7a5)
Abstract Hierarchical goal-conditioned reinforcement learning (GCRL) methods such as HIQL address long horizons through high-level subgoal selection and low-level action ex- ecution. Nevertheless, HIQL-CTDE, a hierarchical extension to offline cooperative multi-agent learning under centralized training with decentralized execution (CTDE), encounters a representation supervision gap: centralized value learning does not supervise the separate local subgoal encoders, whose outputs are detached during hierarchical policy optimization. We propose Policy-Guided Latent Subgoal Learning (PGLS) to connect these components. PGLS combines centralized goal-conditioned advantage-weighted regression with bottom-up low-level policy guidance. During training, a reference policy learned from uncompressed local observation pairs guides the latent-subgoal-conditioned policy to retain action-relevant behavior; execution remains fully decentralized. Experiments across all45configurations of the AntMaze and AntSoccer suites in MangoBench show that PGLS substantially improves upon HIQL-CTDE and compares favorably with representative offline multi-agent GCRL baselines. Code— https://github.com/zjunice/AAAI2027_PGLS Introduction Offlinereinforcementlearning(RL)learnspoliciesfrompre- collected data without further interaction with the environ- ment. Goal-conditioned reinforcement learning (GCRL) ex- tendsthissettingtoafamilyofgoals.Nevertheless,duetothe

## 2 PDF p. 1: Abstract (81049aa864c1c09b:p1:2:59ef7b902dac)
inherent reward sparsity in GCRL, long state–goal distances make value estimation and policy learning difficult (Park et al. 2025). Hierarchical Implicit Q-Learning (HIQL) ad- dresses this challenge by decomposing long-horizon control into high-level subgoal selection and low-level action exe- cution (Park et al. 2023). Owing to its strong empirical per- formance, HIQL has served as a common backbone for sub- sequent advances in offline GCRL (Ahn et al. 2025; Hyeon et al. 2026; Giammarino, Ni, and Qureshi 2025). Extending this successful framework to cooperative multi-agent set- tingsundercentralizedtrainingwithdecentralizedexecution (CTDE)isthereforeanaturalnextstep.MangoBenchfollows ∗Corresponding author. thisdirectionbyintroducingIndependentHIQL(IHIQL)un- der decentralized training and decentralized execution, and HIQL-CTDE under centralized training with decentralized execution(Wanget al.2026).Thereportedresults,however, exhibit a counterintuitive pattern: IHIQL performs strongly across many settings, whereas HIQL-CTDE does not con- sistently improve over IHIQL and performs worse in several settings, despite having access to joint information during training (Wang et al. 2026). This observation is surprising because centralized train- ing is expected to improve the evaluation of coordinated team behavior. We identify a representation supervision gap in HIQL-CTDE, arising from how centralized evaluation is connected to the local latent subgoals used for decentralized

## 3 PDF p. 1: Abstract (81049aa864c1c09b:p1:3:e9329e4a15df)
execution. In single-agent HIQL, the representation used to construct hindsight latent subgoals also participates in goal- conditionedvaluelearning,providingavalue–representation pathwaythatcanshapethelatentspace.HIQL-CTDEinstead evaluatesteam-levelprogressthroughaglobalrepresentation ofjointobservationsandgoals,whileeachdecentralizedpol- icy constructs latent subgoals using a separate local encoder (Wangetal.2026).Theresultingteamadvantagedetermines how strongly offline joint transitions are weighted during policy extraction, but does not directly specify which local informationshouldbepreservedineachagent’slatentspace. Moreover,becausethelocallatentsubgoalistreatedasfixed inthelow-levelpolicy-learningobjective,actionsupervision doesnotdirectlyshapetherepresentationusedfordecentral- ized execution. One established approach to connecting centralized eval- uation with agent-wise policy learning is value decompo- sition, which factorizes a team value into agent-wise util- ities (Sunehag et al. 2018; Rashid et al. 2020). In HIQL- CTDE,hierarchicalpoliciesareextractedfromtemporaldif- ferences of action-free goal-conditioned values, while local latent subgoals serve as intermediate representations for ac- tiongeneration.Consequently,thecentralizedsignalweights hindsight transitions without directly supervising the sepa- rate local subgoal encoders. Under this architecture, value decomposition alone does not resolve this representation-

## 4 PDF p. 1: Abstract (81049aa864c1c09b:p1:4:a09fad13c705)
learningproblemwithoutanexplicitsupervisionpathwayto the local encoder. We address this problem by proposing PGLS. PGLS re- tains the centralized value-learning backbone and decen- arXiv:2612.28626v1 [cs.AI] 17 Dec 2026

## 5 PDF p. 2: Abstract (81049aa864c1c09b:p2:5:07adaadfdf2a)
tralized hierarchical policies of HIQL-CTDE, while using low-level policy supervision to train the local encoder. A direct solution, termed PGLS-Direct, restores the gradient pathway from the dataset-action objective to the local en- coder.However,individualdatasetactionsmaycontainvari- ationthatisnotpredictablefromthelocalhindsightcontext. PGLS instead introduces a training-only reference policy to learn conditional behavior from uncompressed local obser- vation pairs and their corresponding dataset actions under the same team-aware weighting. A centralized advantage- weighted matching objective then transfers this supervision to the latent-subgoal-conditioned low-level policy and local encoder, encouraging the latent subgoals to retain informa- tionrequiredforlocalactionprediction.Forpotentiallymul- timodalactiondistributions,thesameprincipleisinstantiated with conditional flow policies through vector-field matching (Dong et al. 2026). The centralized value learner and refer- ence policy are used only during training, while execution remains fully decentralized. The main contributions are summarized as follows: •A structural analysis identifies a representation supervi- sion gap in HIQL-CTDE between centralized team eval- uationandtheagent-wiselatentsubgoalsusedfordecen- tralized action generation. •PGLScomplementstheconventionaltop-downexecution hierarchywithbottom-upguidancefromlow-levelaction prediction to latent subgoal learning. Centralized advan-

## 6 PDF p. 2: Abstract (81049aa864c1c09b:p2:6:293c52541b22)
tagesprioritizejointtransitions,whileatraining-onlyref- erence policy guides each local latent subgoal to retain information needed for local action prediction, thereby mitigating action-relevant information loss during latent encoding. •An optimization analysis shows that ideal Gaussian ref- erenceguidancepreservestheexpectedscale-normalized team-weighted local-encoder gradient while filtering a zero-mean weighted action-residual gradient component from single-transition supervision. Experiments across 45MangoBenchsettings,togetherwithaconditional-flow extension, evaluate these benefits across task difficulties and policy classes. Related Work Offline and Hierarchical GCRL.Offline GCRL learns goal-reaching policies from pre-collected datasets without further environment interaction. Hindsight relabeling ex- pands state-goal training pairs and provides an effective sig- nal under sparse rewards (Schaul et al. 2015; Andrychow- icz et al. 2017). Subsequent methods improve offline GCRL through conservative value learning, implicit policy ex- traction, and representation learning (Kumar et al. 2020; Kostrikov, Nair, and Levine 2022; Eysenbach et al. 2022; Myers et al. 2025). However, long-horizon goal reaching re- mains challenging as errors in value estimation and policy extraction accumulate over extended horizons (Park et al. 2025). HierarchicalGCRLaddressesthischallengethroughtem- poral abstraction by separating high-level subgoal selection

## 7 PDF p. 2: Abstract (81049aa864c1c09b:p2:7:74761701f97e)
from low-level execution (Sutton, Precup, and Singh 1999; Nachum et al. 2018; Levy et al. 2019). Existing approaches exploregraph-basedplanning(Kimetal.2023),learnedsub- goalrepresentations(Chane-Sane,Schmid,andLaptev2021; Kim, Seo, and Shin 2021; Wang et al. 2024; Li, Wang, and Tan 2025), and value-guided hierarchical policy extraction (Park et al. 2023; Ahn et al. 2025). These methods mainly focusonimprovingplanning,valueestimation,orpolicyex- traction.Recentstudiesfurtherinvestigaterepresentationsuf- ficiency for control and expressive conditional policy mod- eling (Hyeon et al. 2026; Dong et al. 2026). Nevertheless, howtolearnlatentsubgoalsthatpreserveexecution-relevant information under decentralized control remains largely un- explored. Offline and Goal-Conditioned Multi-Agent RL.Recent benchmarks have extended offline GCRL to cooperative multi-agent settings and introduced several representative baselines (Wang et al. 2026). GCMBC learns decentralized goal-conditioned policies through behavior cloning, while ICRL applies contrastive goal-conditioned representation learningindependentlytoeachagent(Ghoshetal.2021;Ey- senbach et al. 2022). IHIQL introduces hierarchical subgoal selectionandactionexecutionbutretainsindependentlearn- ingacrossagents.GCOMIGAandGCOMARinsteadincor- poratecentralizedtrainingthroughglobal-to-localvaluereg- ularization and actor rectification, respectively (Wang et al. 2023; Pan et al. 2022). These methods address direct policy

## 8 PDF p. 2: Abstract (81049aa864c1c09b:p2:8:b409d093222d)
learning, temporal abstraction, or centralized coordination, but do not explicitly study how team-level evaluation can shapethelocallatentsubgoalsusedfordecentralizedexecu- tion.PGLSconnectsthesecomponentsbycombininghierar- chical temporal abstraction and centralized team evaluation with policy-guided learning of locally executable subgoals. Related studies also introduce goals or subgoals into co- operative multi-agent RL for coordination and learning. La- tent Goal Allocation infers assignments between agents and explicitly specified subgoals from demonstrations (Chen, Huang, and Shi 2021). MASER selects agent-specific sub- goalsusingindividualandteamactionvaluesandconstructs intrinsic rewards for exploration (Jeon et al. 2022), while LAGMAuseslatentgoal-reachingtrajectoriestoguidevalue learning (Na and Moon 2024). In contrast, PGLS treats the latent subgoal as the execution interface of the hierarchical policy and learns its representation through policy-guided behavioralalignment.Itthereforeconnectsteam-levelevalu- ationtodecentralizedactiongenerationwithoutexplicitgoal assignment, auxiliary rewards, or reward shaping. Preliminaries Problem Setting Offline GCRL withNagents is modeled as a decentralized partiallyobservableMarkovdecisionprocess(Dec-POMDP) M“xS,tO iuN i“1,tA iuN

## 9 PDF p. 2: Abstract (81049aa864c1c09b:p2:9:f7007128bbbc)
i“1, P,G, r, γy. At time stept, the

## 10 PDF p. 2: Abstract (81049aa864c1c09b:p2:10:0a079247b47a)
environment is in a global statest PS. Each agentire- ceives a local observationo t i PO i and selects an action at i PA i. The joint observation and action are denoted by ot“po t 1, . . . , ot Nqanda t“pa t 1, . . . , at Nq,respectively,and theenvironmentevolvesaccordingtoPps t`1|s t,a tq.Each episodeisconditionedonajointgoalg“pg 1, . . . , gNqPG,

## 11 PDF p. 3: Abstract (81049aa864c1c09b:p3:11:c389a550c06c)
Joint context Team weight forward update HIQL-CTDE: No Local-Encoder Supervision 1 PGLS-Direct: Dataset-Action Supervision PGLS: Reference-Policy Supervision2 3 no update

## 12 PDF p. 3: Abstract (81049aa864c1c09b:p3:12:a6684f655e9c)
reachesφ loc

## 13 PDF p. 3: Abstract (81049aa864c1c09b:p3:13:fe400dd84433)
i action guidance reference guidance Reference matching Low-Level Objective Action Objective Dataset at i Dataset at i

## 14 PDF p. 3: Abstract (81049aa864c1c09b:p3:14:0738b74c4041)
Figure 1: Overview of PGLS. Centralized evaluation provides team-aware weights. The three panels differ in local-encoder

## 15 PDF p. 3: Abstract (81049aa864c1c09b:p3:15:5ffda6c855c5)
supervision: (1) none in HIQL-CTDE, (2) dataset-action supervision in PGLS-Direct, and (3) conditional behavior transfer from a raw-context reference policy in PGLS. Black and orange arrows denote forward computation and parameter updates, respectively; the centralized evaluator and reference policy are used only during training. whereg i is the projection of the shared team goal onto the local observation coordinates of agenti, rather than an in- dependent per-agent task. In the joint-control environments considered here, all agents receive the same sparse goal- reachingreward:r t“0whenthejointconfigurationreaches the relabeled goal andrt“ ́1otherwise.

## 16 PDF p. 3: Abstract (81049aa864c1c09b:p3:16:e6e7643b69f3)
ThelearnerreceivesafixedofflinedatasetD“tτ muM

## 17 PDF p. 3: Abstract (81049aa864c1c09b:p3:17:b135ba24a768)
m“1,

## 18 PDF p. 3: Abstract (81049aa864c1c09b:p3:18:67ec40f972e0)
with them-th trajectoryτ m “ pom

## 19 PDF p. 3: Abstract (81049aa864c1c09b:p3:19:96e69ffece0d)
0 ,a m 0 ,o m 1 , . . . ,om Tq. Traininggoals,rewards,andbootstrapmasksfollowthehind- sightrelabelingprotocolofMangoBench(Wangetal.2026). The objective is to maximize

## 20 PDF p. 3: Abstract (81049aa864c1c09b:p3:20:f43fd0a62a8f)
Jpπ;gq“E τ„p πp ̈|gq

## 21 PDF p. 3: Abstract (81049aa864c1c09b:p3:21:695cd2796678)
”ÿ8

## 22 PDF p. 3: Abstract (81049aa864c1c09b:p3:22:d116489212e2)
t“0 γtrt

## 23 PDF p. 3: Abstract (81049aa864c1c09b:p3:23:f397eef0f301)
ı using only data-supported supervision. Under CTDE, joint observations,jointgoals,andcentralizedvalueestimatesare availableduringtraining,whereasagentiactsonlyonpo t i, giq at execution. The deployed policy therefore satisfies

## 24 PDF p. 3: Abstract (81049aa864c1c09b:p3:24:a36c6cf5309a)
πpat|o t,gq“

## 25 PDF p. 3: Abstract (81049aa864c1c09b:p3:25:eb2400b0d7f6)
źN

## 26 PDF p. 3: Abstract (81049aa864c1c09b:p3:26:cc32591f39e0)
i“1 πipat

## 27 PDF p. 3: Abstract (81049aa864c1c09b:p3:27:8a13d45a4ed4)
i|o t i, giq.(1) HIQL-CTDE HIQL-CTDE extends hierarchical offline goal-conditioned learning to cooperative multi-agent control under central- ized training and decentralized execution. During training, jointinformationisusedtoevaluateteam-levelgoalprogress, whereaseachagentmustultimatelyexecutefromitslocalin- formation.Accordingly,thecentralizedvaluelearnerandthe decentralized hierarchy operate on different representations. Centralized Evaluation.Each agent estimates a central- ized team valueV teampot, gqfrom joint observations and goals, omitting the agent index for brevity: hglob

## 28 PDF p. 3: Abstract (81049aa864c1c09b:p3:28:02a46cec76a4)
t “φ globpot,gq, V teampot,gq“v teamphglob

## 29 PDF p. 3: Abstract (81049aa864c1c09b:p3:29:a58854cf960d)
t q, (2)

## 30 PDF p. 3: Abstract (81049aa864c1c09b:p3:30:1f2a6b0c4c71)
whereφ glob denotes the global encoder, andhglob

## 31 PDF p. 3: Abstract (81049aa864c1c09b:p3:31:aa41fcda0c32)
t is the re- sultingglobalrepresentation,whilev teamindicatesthevalue prediction function. The global encoder is learned through thecentralizedvalueobjective,enablingteam-levelprogress to be evaluated from joint information. A defining property of HIQL-CTDE is that this evaluator isaction-free:V team evaluatesobservation–goalpairsrather than joint actions. We measure team progress usingk-step and1-stepvaluedifferences,witht`kclippedseparatelyat each level Ah t “V teampot`k,gq ́V teampot,gq, Al t“V teampot`1,o t`kq ́V teampot,o t`kq, (3) which are converted into scalar regression weights wh

## 32 PDF p. 3: Abstract (81049aa864c1c09b:p3:32:eb38d013591f)
t “minte βhAh

## 33 PDF p. 3: Abstract (81049aa864c1c09b:p3:33:881f89a3a392)
t , wmaxu, wl

## 34 PDF p. 3: Abstract (81049aa864c1c09b:p3:34:bb17679de106)
t“minte βlAl

## 35 PDF p. 3: Abstract (81049aa864c1c09b:p3:35:0d16862105b4)
t , wmaxu.(4) Thus,centralizedevaluationaffectshierarchicalpolicylearn- ing by changing the relative importance assigned to individ- ual hindsight samples. Local Hierarchical Control.The hierarchy used for de- centralized control relies on a different representation con- structed from agent-local information. For agenti, a future local observation is encoded as zt`k

## 36 PDF p. 3: Abstract (81049aa864c1c09b:p3:36:a884690991e2)
i “φ loc

## 37 PDF p. 3: Abstract (81049aa864c1c09b:p3:37:666e68a2cd20)
i pot i, ot`k i q.(5) During training,z t`k i provides the hindsight subgoal used by the high- and low-level policies. During decentralized execution, the unavailable future observation is replaced by a subgoal predicted from local information,ˆzt

## 38 PDF p. 3: Abstract (81049aa864c1c09b:p3:38:d8156cea7a21)
i „π h

## 39 PDF p. 3: Abstract (81049aa864c1c09b:p3:39:be9dc2288853)
ip ̈ | ot i, giq, followed byat

## 40 PDF p. 3: Abstract (81049aa864c1c09b:p3:40:541535bf0a1a)
i„π l

## 41 PDF p. 3: Abstract (81049aa864c1c09b:p3:41:a09de87add37)
ip ̈|o t i,ˆzt iq. HIQL-CTDE does not impose an agent-wise decompo-

## 42 PDF p. 3: Abstract (81049aa864c1c09b:p3:42:eabc0e37e378)
sition ofφ glob into the local encodersφ loc

## 43 PDF p. 3: Abstract (81049aa864c1c09b:p3:43:1cb59e21cb09)
i ; instead, the two components are connected at the policy-learning stage through the scalar team-derived weights. Specifically, with ̄wh,l t “sgrw h,l t sand ̄z t`k i “sgrz t`k i s, wheresgdenotes stop-gradient, the hierarchical policy objectives are Lh,i“ ́E D “ ̄wh

## 44 PDF p. 3: Abstract (81049aa864c1c09b:p3:44:cfe71a52c758)
t logπ h

## 45 PDF p. 3: Abstract (81049aa864c1c09b:p3:45:90fd9631e180)
i ` ̄zt`k i |o t i, gi ̆‰ , Ll,i“ ́E D “ ̄wl

## 46 PDF p. 3: Abstract (81049aa864c1c09b:p3:46:43456818ddc6)
t logπ l

## 47 PDF p. 3: Abstract (81049aa864c1c09b:p3:47:6fbac0a7d8cb)
i ` at i|o t i, ̄zt`k i ̆‰ . (6)

## 48 PDF p. 4: Abstract (81049aa864c1c09b:p4:48:ec511259690f)
Sincethehindsightlatentistreatedasfixedinbothobjectives,

## 49 PDF p. 4: Abstract (81049aa864c1c09b:p4:49:c56e7e69e6a0)
∇θφloc

## 50 PDF p. 4: Abstract (81049aa864c1c09b:p4:50:de7d1b721a1e)
i

## 51 PDF p. 4: Abstract (81049aa864c1c09b:p4:51:29d8c6e0e9fb)
Lh,i“0,∇ θφloc

## 52 PDF p. 4: Abstract (81049aa864c1c09b:p4:52:5949a162b70f)
i Ll,i“0.(7)

## 53 PDF p. 4: Abstract (81049aa864c1c09b:p4:53:555338ab1064)
Hence,thecentralizedvalueobjectivelearnsφ glob,whilethe

## 54 PDF p. 4: Abstract (81049aa864c1c09b:p4:54:fce1871bd876)
hierarchical policy objectives use the local hindsight repre-

## 55 PDF p. 4: Abstract (81049aa864c1c09b:p4:55:8f4f70bd4ef1)
sentation without providing a policy gradient toφloc

## 56 PDF p. 4: Abstract (81049aa864c1c09b:p4:56:aa00febd5bfb)
i . Method Motivation TheextensionofHIQLtoHIQL-CTDEchangeshowthela- tentsubgoalrepresentationreceivessupervision.Intheorig- inalHIQLformulation,therepresentationusedbythehierar- chicalpolicyisalsoinvolvedingoal-conditionedvaluelearn- ing. This allows the value objective to shape it even when it is treated as fixed during policy optimization. This connec- tionchangesinHIQL-CTDE.Team-valuelearningusesjoint

## 57 PDF p. 4: Abstract (81049aa864c1c09b:p4:57:5bb8a14f3488)
information through the global encoderφglob, whereas the

## 58 PDF p. 4: Abstract (81049aa864c1c09b:p4:58:3b4eff9a0a57)
decentralized hierarchy is trained using the local hindsight latentz t`k

## 59 PDF p. 4: Abstract (81049aa864c1c09b:p4:59:a884690991e2)
i “φ loc

## 60 PDF p. 4: Abstract (81049aa864c1c09b:p4:60:ade2b8fc4be5)
i pot i, ot`k i q. As a result, the value-learning

## 61 PDF p. 4: Abstract (81049aa864c1c09b:p4:61:6c287796cd80)
signal that shapesφglob does not directly trainφloc

## 62 PDF p. 4: Abstract (81049aa864c1c09b:p4:62:0853cc1ebb6e)
i . Mean- while, Eq. (7) shows that neither the high- nor the low-level

## 63 PDF p. 4: Abstract (81049aa864c1c09b:p4:63:6700748757d7)
policy objective provides a gradient toφloc

## 64 PDF p. 4: Abstract (81049aa864c1c09b:p4:64:0928b7d89453)
i . The centralized evaluator influences policy learning through team-aware regression weights.V teampo,gqmea- sures progress toward the team goal rather than evaluating alternativejointactions.TheresultingweightsinEq.(4)only determine how strongly hindsight samples influence learn- ing, but do not specify which local information fromot`k i should be preserved for subsequent action generation. What is missing is a learning objective that directly relates the lo- cal latent representation to action generation while retaining the team-level weighting supplied by the centralized evalu-

## 65 PDF p. 4: Abstract (81049aa864c1c09b:p4:65:0e7d63b7540f)
ator. Figure 1 summarizes the resulting progression: shared

## 66 PDF p. 4: Abstract (81049aa864c1c09b:p4:66:e2a44b298d20)
team-awareweightingispairedwithnolocal-encoderupdate in HIQL-CTDE, direct dataset-action supervision in PGLS- Direct,orreference-guidedtransferfromuncompressedlocal hindsight in PGLS. Direct Policy Supervision A direct way to couple local representation learning with action generation is to jointly optimize the local encoder and low-level policy under the same team-weighted policy- extraction objective: Ldir,i“ ́E D “ ̄wl

## 67 PDF p. 4: Abstract (81049aa864c1c09b:p4:67:43456818ddc6)
t logπ l

## 68 PDF p. 4: Abstract (81049aa864c1c09b:p4:68:eb4614d93372)
i ` at i|o t

## 69 PDF p. 4: Abstract (81049aa864c1c09b:p4:69:fc697057c29d)
i, φloc

## 70 PDF p. 4: Abstract (81049aa864c1c09b:p4:70:7ab7491e96f0)
i pot i, ot`k i q ̆‰ ,(8) where ̄wl t is the fixed team-aware weight defined by the HIQL-CTDEobjective.Unlikethebaselinepolicy-extraction objective, which treats the local hindsight latent as a fixed conditioning variable, Eq. (8) preserves the differentiable connection between the local encoder and low-level policy.

## 71 PDF p. 4: Abstract (81049aa864c1c09b:p4:71:f403165bd65b)
This team-weighted action supervision trainsπl

## 72 PDF p. 4: Abstract (81049aa864c1c09b:p4:72:2c8131a29889)
i to generate actions from the latent subgoal while simultaneously shap-

## 73 PDF p. 4: Abstract (81049aa864c1c09b:p4:73:bdcbfc25495e)
ingφ loc

## 74 PDF p. 4: Abstract (81049aa864c1c09b:p4:74:0e2461c617c6)
i toretaininformationrelevanttodecentralizedaction generation. WerefertothisformulationasPGLS-Direct.Thecentral- izedvaluelearner,theteam-awareweightingmechanism,and the hierarchical execution architecture remain unchanged, which isolates the contribution of policy-guided local repre- sentation learning. PGLS-Direct nevertheless uses each in- dividual dataset action as its supervision target. Although this grounds the local latent representation in action gener- ation, the target also contains action variation that may not be predictable from the uncompressed local hindsight con- text. PGLS instead introduces a training-only reference pol- icy conditioned onpot i, ot`k i qto capture the corresponding weighted conditional behavior. Reference-Guided Latent Subgoal Learning To preserve the action information available before local hindsightcompression,PGLSintroducesatraining-onlyref- erence policy conditioned on the uncompressed local hind- sight context. For each agent, the reference policy is opti- mized using the same team-aware weight employed in low- level policy extraction: Lref,i“ ́E D “ ̄wl

## 75 PDF p. 4: Abstract (81049aa864c1c09b:p4:75:cd8d61307956)
t logπ ref

## 76 PDF p. 4: Abstract (81049aa864c1c09b:p4:76:d3a25b44c3c0)
i ` at i|o t i, ot`k i ̆‰ .(9) Because it directly observespot i, ot`k i q, the reference policy estimatestheweightedconditionalactionmeanavailablebe- forethehindsightcontextiscompressedintoz t`k i .Usingthe same team-aware weight further aligns this behavioral refer- encewiththetransitionpreferenceinducedbythecentralized team evaluator. The reference is used only during training and does not participate in hierarchical decision making or decentralized execution. During training, the reference distribution provides a be- havioral target for the latent-conditioned low-level policy. We define the corresponding Kullback–Leibler (KL) policy- guidance objective as LPG,i (10) “ED ” ̄wl t DKL ́ sg “

## 77 PDF p. 4: Abstract (81049aa864c1c09b:p4:77:4a701ef9c223)
πref

## 78 PDF p. 4: Abstract (81049aa864c1c09b:p4:78:12fa61d63c59)
i p ̈|o t i, ot`k i q

## 79 PDF p. 4: Abstract (81049aa864c1c09b:p4:79:a67ab38bbe40)
‰››› πl

## 80 PDF p. 4: Abstract (81049aa864c1c09b:p4:80:7a9208bb43a1)
ip ̈|o t i, zt`k i q ̄ı “ 1 2 ED ” ̄wl t

## 81 PDF p. 4: Abstract (81049aa864c1c09b:p4:81:f9fe35afc0b0)
››μl

## 82 PDF p. 4: Abstract (81049aa864c1c09b:p4:82:493070a1d380)
ipot i, zt`k i q ́sg “

## 83 PDF p. 4: Abstract (81049aa864c1c09b:p4:83:8efe6dd37345)
μref

## 84 PDF p. 4: Abstract (81049aa864c1c09b:p4:84:57f083b0d8a2)
i pot i, ot`k i q ‰››2

## 85 PDF p. 4: Abstract (81049aa864c1c09b:p4:85:4deeb3bb172c)
Σ ́1

## 86 PDF p. 4: Abstract (81049aa864c1c09b:p4:86:fb6da76c5504)
ı . The second equality follows because the reference and low- level policies are Gaussian with the same fixed covariance

## 87 PDF p. 4: Abstract (81049aa864c1c09b:p4:87:15e2fe397eef)
Σ,inwhichcasetheirconditionalKLdivergenceequalshalf

## 88 PDF p. 4: Abstract (81049aa864c1c09b:p4:88:2836eefccb61)
the squared Mahalanobis distance between their means. In

## 89 PDF p. 4: Abstract (81049aa864c1c09b:p4:89:5884d8d83316)
our implementation,Σ“I, and we use the corresponding

## 90 PDF p. 4: Abstract (81049aa864c1c09b:p4:90:18aa51100216)
squared Euclidean mean-matching lossrLPG,i“2L PG,i. Sincez t`k

## 91 PDF p. 4: Abstract (81049aa864c1c09b:p4:91:a884690991e2)
i “φ loc

## 92 PDF p. 4: Abstract (81049aa864c1c09b:p4:92:dff314b86bbb)
i pot i, ot`k i qremainsdifferentiable,gradi- ents from Eq. (10) propagate through the latent-conditioned low-level policy into the local encoder. The guidance ob-

## 93 PDF p. 4: Abstract (81049aa864c1c09b:p4:93:01807b189bd3)
jective jointly updatesπl

## 94 PDF p. 4: Abstract (81049aa864c1c09b:p4:94:488e24723feb)
i andφ loc

## 95 PDF p. 4: Abstract (81049aa864c1c09b:p4:95:5dc7eaf416bb)
i . The reference output is treated as fixed only within the matching objective, while the reference policy itself is optimized through Eq. (9). The complete PGLS training objective for each agent is LPGLS i “L team V `L h,i`L l,i

## 96 PDF p. 4: Abstract (81049aa864c1c09b:p4:96:380b5901e33a)
`λ ref Lref,i`λ PGrLPG,i.

## 97 PDF p. 4: Abstract (81049aa864c1c09b:p4:97:2471833ad37c)
(11)

## 98 PDF p. 4: Abstract (81049aa864c1c09b:p4:98:bbd8ba3fe79d)
whereλ ref “λ PG “1by default. The original low-level

## 99 PDF p. 4: Abstract (81049aa864c1c09b:p4:99:8986ad9621d0)
objectiveretainsthestop-gradientonthelocallatent,andall objectives are optimized jointly. Accordingly, the reference- guided formulation is designed to preserve action informa- tion that is predictable before compression while avoiding direct reliance on residual variation in each dataset action.

## 100 PDF p. 5: Abstract (81049aa864c1c09b:p5:100:7b3df2985715)
Action-Residual Filtering by Reference Guidance PGLS-Direct and PGLS use the same offline transitions and the same per-transition team-aware weighting, but differ in the target used to train the local latent representation. The direct objective in Eq. (8) uses the dataset action directly, whereastheguidanceobjectiveinEq.(10)usesthereference output,heldfixedwithinthematchingloss,learnedfromthe uncompressed local hindsight context by Eq. (9). We compare the scale-normalized single-transition gradi-

## 101 PDF p. 5: Abstract (81049aa864c1c09b:p5:101:4f7087ba23b2)
ents of Eqs. (8) and (10) with respect toθφloc

## 102 PDF p. 5: Abstract (81049aa864c1c09b:p5:102:5ca8a33cf389)
i under uniform sampling, with each team-aware weight held fixed. Denote these gradients bypgdir i and pgref i , respectively. The imple- mented guidance gradient is divided by2to match the KL- based gradient in Eq. (10). Theorem 1(Expected-Gradient Preservation and Ac- tion-Residual Filtering).Suppose the two Gaussian policies use the same fixed covariance, the reference mean realizes the population-optimal team-weighted conditional mean of at i givenpo t i, ot`k i q, and the relevant second moments are finite. At any common parameter state, ED “ pgdir i ‰ “E D “ pgref i ‰ .(12) In particular, define the gradient component that distin- guishes direct supervision from reference guidance as pgres i fi pgdir i ́pgref i .(13) Then pgdir i “ pgref i `pgres i ,E Drpgres i s“0.(14) Theorem 1 characterizes the optimization effect of ref- erence guidance, while the proof is given in the appendix. Under an ideal weighted reference, PGLS-Direct and PGLS havethesameexpectedscale-normalizedlocal-encodergra- dient.Referenceguidancefiltersoutthezero-meanweighted action-residual component while retaining the shared ex- pected gradient. Extension to Conditional-Flow Policies.For multimodal actiondistributions,PGLSreplacesGaussianmeanmatching with conditional vector-field matching. Givena0 i „Np0, Iq andu„Up0,1q, we construct the interpolationa u i “p1 ́ uqa0 i`ua t i. The guidance objective is LVFD,i“E ” ̄wl t ››vl

## 103 PDF p. 5: Abstract (81049aa864c1c09b:p5:103:1daa68fb1bb7)
θipau

## 104 PDF p. 5: Abstract (81049aa864c1c09b:p5:104:b3023547f561)
i , u, ot i, zt`k i q ́sg “ vraw

## 105 PDF p. 5: Abstract (81049aa864c1c09b:p5:105:25f809faecb7)
ηi pau

## 106 PDF p. 5: Abstract (81049aa864c1c09b:p5:106:93fe583c44b9)
i , u, ot i, ot`k i q ‰››2 2 ı . (15) Both fields retain their team-weighted flow-matching objec- tives, with the local encoder updated through both student flow matching and vector-field distillation. We refer to this extension as Flow-PGLS; the full formulation is provided in the appendix. Experiments Experimental Setup Tasks and Protocol.We evaluate PGLS on the two loco- motion suites of MangoBench (Wang et al. 2026): AntMaze and AntSoccer. In AntMaze, the eight actuated joints of a

## 107 PDF p. 5: Abstract (81049aa864c1c09b:p5:107:9d8d0e16ea86)
2×4 2×4d 4×2

## 108 PDF p. 5: Abstract (81049aa864c1c09b:p5:108:33d5cd0550d8)
AntMaze AntSoccer (a) Environment types Navigation Stitch Explore (b) Dataset types

## 109 PDF p. 5: Abstract (81049aa864c1c09b:p5:109:5e19078642b5)
Figure 2: AntMaze and AntSoccer environments, the three

## 110 PDF p. 5: Abstract (81049aa864c1c09b:p5:110:19cad6b9b231)
offlinedatasettypes,andthe2ˆ4,diagonal2ˆ4d,and4ˆ2 agent factorizations. single Ant are partitioned among cooperative agents. We consider three agent factorizations (2ˆ4, diagonal2ˆ4d, and4ˆ2). Across45configurations (33AntMaze and 12AntSoccer), we test the performance under long tra- jectories, compositional fragments, and broad noisy cov- erage. AntSoccer combines locomotion and ball naviga- tion in Arena and obstacle-rich Medium layouts; its Navi- gate and Stitch datasets are used to compare Gaussian and conditional-flow policies. All methods train for one million gradient steps. For each seed, we evaluate five goals with50 episodes per goal and report the mean and standard devia- tion over five seeds. Execution uses only local observations and goals. Tables 1 and 2 report selected configurations and aggregateresultsacrossall45configurations,withcomplete configuration-level results provided in the appendix. Baselines and Compared Variants.We compare against GCMBC, ICRL, IHIQL, GCOMIGA, and GCOMAR (Ghosh et al. 2021; Eysenbach et al. 2022; Park et al. 2023; Wangetal.2023;Panetal.2022).Thesebaselinescoverde- centralized behavior cloning, contrastive goal-conditioned learning, hierarchical policy learning, and centralized co- ordination. HIQL-CTDE is the hierarchical CTDE back- bone. PGLS-Direct trains the local latent with the team- weighted action objective, while PGLS adds the training- only behavioral reference. All methods use the same offline

## 111 PDF p. 5: Abstract (81049aa864c1c09b:p5:111:9e035a788a85)
datasets, training budget, and evaluation protocol, follow- ing the baseline-specific MangoBench settings (Wang et al. 2026). On AntSoccer, Flow-PGLS replaces the Gaussian low-level policy with a conditional flow policy.

## 112 PDF p. 6: Abstract (81049aa864c1c09b:p6:112:b480409b61ec)
Dataset Maze Agents IHIQL ICRL GCMBC GCOMIGA GCOMAR HIQL-CTDE PGLS-Direct PGLS Navigate

## 113 PDF p. 6: Abstract (81049aa864c1c09b:p6:113:eb2c897d8d6f)
Medium2ˆ494.6 ̆1.3 93.2 ̆2.1 24.7 ̆3.0 6.1 ̆0.9 6.8 ̆0.7 87.0 ̆2.495.8 ̆0.695.3 ̆2.5

## 114 PDF p. 6: Abstract (81049aa864c1c09b:p6:114:3e2a98667601)
Large2ˆ487.7 ̆1.9 82.8 ̆3.7 16.5 ̆2.6 2.3 ̆0.5 2.4 ̆0.3 51.7 ̆5.0 86.2 ̆1.289.3 ̆2.9

## 115 PDF p. 6: Abstract (81049aa864c1c09b:p6:115:db5bea376a0d)
Giant

## 116 PDF p. 6: Abstract (81049aa864c1c09b:p6:116:60ca0daa6d0e)
2ˆ452.3 ̆4.6 15.9 ̆2.9 0.0 ̆0.0 0.0 ̆0.0 0.0 ̆0.0 2.3 ̆1.2 44.6 ̆3.062.2 ̆2.7

## 117 PDF p. 6: Abstract (81049aa864c1c09b:p6:117:117057b8a819)
2ˆ4d53.8 ̆2.6 13.7 ̆5.8 0.0 ̆0.0 0.0 ̆0.0 0.3 ̆0.2 2.1 ̆0.9 42.0 ̆5.065.2 ̆2.8

## 118 PDF p. 6: Abstract (81049aa864c1c09b:p6:118:ebaca222cbd4)
4ˆ233.1 ̆4.6 6.1 ̆1.9 0.0 ̆0.0 0.0 ̆0.0 0.3 ̆0.2 0.3 ̆0.3 29.6 ̆4.543.0 ̆1.3

## 119 PDF p. 6: Abstract (81049aa864c1c09b:p6:119:716b8eb694dc)
Teleport2ˆ447.1 ̆1.650.6 ̆2.124.8 ̆3.1 10.3 ̆2.0 6.2 ̆1.1 20.6 ̆6.2 46.2 ̆2.8 43.6 ̆2.7

## 120 PDF p. 6: Abstract (81049aa864c1c09b:p6:120:acc870db91eb)
Stitch

## 121 PDF p. 6: Abstract (81049aa864c1c09b:p6:121:424891097df0)
Medium2ˆ494.1 ̆1.565.2 ̆3.6 44.1 ̆1.5 3.7 ̆1.0 19.6 ̆1.2 31.1 ̆7.9 93.0 ̆2.2 93.6 ̆1.3

## 122 PDF p. 6: Abstract (81049aa864c1c09b:p6:122:7d6f26bd00f7)
Large2ˆ479.8 ̆2.08.9 ̆1.7 0.8 ̆0.6 0.4 ̆0.4 5.2 ̆2.5 13.5 ̆3.5 61.0 ̆4.0 76.0 ̆6.6

## 123 PDF p. 6: Abstract (81049aa864c1c09b:p6:123:db5bea376a0d)
Giant

## 124 PDF p. 6: Abstract (81049aa864c1c09b:p6:124:cab41f834640)
2ˆ45.3 ̆3.4 0.0 ̆0.0 0.0 ̆0.0 0.0 ̆0.0 0.0 ̆0.0 0.0 ̆0.0 4.2 ̆1.021.8 ̆5.0

## 125 PDF p. 6: Abstract (81049aa864c1c09b:p6:125:deca7211421b)
2ˆ4d0.8 ̆0.7 0.0 ̆0.0 0.0 ̆0.0 0.0 ̆0.0 0.0 ̆0.0 0.0 ̆0.0 3.1 ̆1.819.8 ̆6.9

## 126 PDF p. 6: Abstract (81049aa864c1c09b:p6:126:f0ad8417339a)
4ˆ20.3 ̆0.2 0.0 ̆0.0 0.0 ̆0.0 0.0 ̆0.0 0.0 ̆0.0 0.0 ̆0.0 2.0 ̆1.28.7 ̆3.4

## 127 PDF p. 6: Abstract (81049aa864c1c09b:p6:127:ae8d04eea5e1)
Teleport2ˆ438.1 ̆1.733.1 ̆2.4 26.4 ̆3.7 10.9 ̆2.1 5.9 ̆2.8 19.7 ̆2.0 32.6 ̆3.9 33.8 ̆2.7

## 128 PDF p. 6: Abstract (81049aa864c1c09b:p6:128:3b73900b8d29)
Explore

## 129 PDF p. 6: Abstract (81049aa864c1c09b:p6:129:0898b71e4c52)
Medium2ˆ434.0 ̆6.5 1.4 ̆0.5 1.5 ̆0.6 2.0 ̆0.8 0.0 ̆0.0 14.9 ̆9.044.6 ̆7.6 44.6 ̆10.4

## 130 PDF p. 6: Abstract (81049aa864c1c09b:p6:130:cc4d0433157f)
Large2ˆ45.7 ̆2.0 0.0 ̆0.0 0.0 ̆0.0 0.5 ̆0.2 0.0 ̆0.0 1.0 ̆1.0 6.3 ̆2.29.6 ̆5.4

## 131 PDF p. 6: Abstract (81049aa864c1c09b:p6:131:93e35d0a4d88)
Teleport2ˆ435.9 ̆4.7 17.3 ̆7.4 2.7 ̆0.8 3.2 ̆1.5 0.0 ̆0.0 8.4 ̆6.748.2 ̆2.936.2 ̆6.0

## 132 PDF p. 6: Abstract (81049aa864c1c09b:p6:132:c7eb66bf86a6)
Average (15) 44.17 25.88 9.43 2.63 3.11 16.84 42.6349.51

## 133 PDF p. 6: Abstract (81049aa864c1c09b:p6:133:197acdcf447f)
Full Average (33) 50.51 32.05 13.03 3.79 4.19 22.28 50.1354.30

## 134 PDF p. 6: Abstract (81049aa864c1c09b:p6:134:c5c2f4a71ba8)
Table1:SuccessratesonMangoBenchAntMazesettings.Per-configurationresultsaremean ̆standarddeviation(%)overfive

## 135 PDF p. 6: Abstract (81049aa864c1c09b:p6:135:36c55e9a112b)
seeds. Average (15) covers the 15 listed configurations, while Full Average covers all 33 configurations in the appendix. Task IHIQL ICRL GCMBC GCOMIGA GCOMAR HIQL- CTDE PGLS- Direct PGLS Flow-PGLS- Direct Flow- PGLS

## 136 PDF p. 6: Abstract (81049aa864c1c09b:p6:136:d94aab4f68f1)
Arena-Navigate 39.3 ̆1.6 12.8 ̆2.5 2.7 ̆0.3 0.0 ̆0.0 0.0 ̆0.0 3.6 ̆1.8 31.8 ̆2.3 23.9 ̆3.1 40.2 ̆1.743.3 ̆1.1

## 137 PDF p. 6: Abstract (81049aa864c1c09b:p6:137:2356e3dbb5cf)
Arena-Stitch 7.5 ̆1.1 0.2 ̆0.2 13.8 ̆1.4 0.0 ̆0.0 0.0 ̆0.0 0.2 ̆0.2 11.0 ̆3.4 8.9 ̆2.1 11.9 ̆0.715.0 ̆4.4

## 138 PDF p. 6: Abstract (81049aa864c1c09b:p6:138:c55ea35077a0)
Medium-Navigate 6.2 ̆0.9 0.6 ̆0.4 2.7 ̆1.0 0.0 ̆0.0 0.0 ̆0.0 0.8 ̆0.4 7.9 ̆2.4 8.2 ̆1.810.1 ̆0.68.8 ̆1.0

## 139 PDF p. 6: Abstract (81049aa864c1c09b:p6:139:d21a22dd6369)
Medium-Stitch 2.0 ̆0.8 0.0 ̆0.0 1.8 ̆0.5 0.0 ̆0.0 0.0 ̆0.0 0.2 ̆0.2 5.0 ̆1.9 2.7 ̆0.5 5.2 ̆0.55.3 ̆1.4

## 140 PDF p. 6: Abstract (81049aa864c1c09b:p6:140:ec39fad1233f)
Average (4) 13.75 3.40 5.25 0.00 0.00 1.20 13.93 10.93 16.8518.10

## 141 PDF p. 6: Abstract (81049aa864c1c09b:p6:141:7cf065e369bd)
Full Average (12) 10.93 2.60 4.71 0.00 0.00 1.15 10.89 8.38 14.9715.16

## 142 PDF p. 6: Abstract (81049aa864c1c09b:p6:142:84d36a94d677)
Table 2: Success rates on AntSoccer with the2ˆ4factorization. Per-configuration results are mean ̆standard deviation (%)

## 143 PDF p. 6: Abstract (81049aa864c1c09b:p6:143:929d79eb9117)
overfiveseeds.Average(4)coversthefourlistedconfigurations,whileFullAveragecoversall12configurationsintheappendix. Results and Analysis

## 144 PDF p. 6: Abstract (81049aa864c1c09b:p6:144:7284f256ed8a)
OverallAntMazePerformance.Table1reportsAntMaze

## 145 PDF p. 6: Abstract (81049aa864c1c09b:p6:145:6c3e0b0b9382)
resultsforallGiantfactorizationsandthestandard2ˆ4fac- torization elsewhere, together with aggregate results across all33configurations in the appendix. Relative to the HIQL- CTDEbackbone,PGLS-DirectandPGLSraiseaveragesuc- cessfrom22.28%to50.13%and54.30%,respectively.This largerecoveryshowsthataction-guidedsupervisionisimpor- tant for learning the local latent subgoal. PGLS achieves the

## 146 PDF p. 6: Abstract (81049aa864c1c09b:p6:146:f102def37864)
highest overall average, with win/tie/loss counts of23{2{8

## 147 PDF p. 6: Abstract (81049aa864c1c09b:p6:147:126c8abd5e3d)
against PGLS-Direct and23{0{10against IHIQL.

## 148 PDF p. 6: Abstract (81049aa864c1c09b:p6:148:4c4e79006094)
The advantage of reference guidance is most apparent on thedifficultGianttasks,wherePGLSimprovesuponPGLS- Direct by15.87%on average across all six Navigate and Stitch configurations. For example, on Giant-Navigate with the4ˆ2factorization, PGLS reaches43.0%success, com- pared with29.6%for PGLS-Direct and0.3%for HIQL- CTDE. Similar gains appear under the other Giant factor- izations and on Giant-Stitch, where HIQL-CTDE largely failsbutPGLSretainsnontrivialperformance.PGLS-Direct remains stronger in eight of the33settings, including all three Explore-Teleport configurations, indicating that the benefit of reference guidance is task-dependent. Both vari- ants remain competitive on Medium and Large tasks, while IHIQL and ICRL show comparable results on several easier or Teleport tasks. Overall, the gains of PGLS concentrate where longer horizons and complex coordination require- ments place greater demands on the local subgoal represen- tation.

## 149 PDF p. 6: Abstract (81049aa864c1c09b:p6:149:baa6f6a8664a)
Mechanism Analysis.Figure 3 examines the two mech-

## 150 PDF p. 6: Abstract (81049aa864c1c09b:p6:150:53009e93761c)
anisms underlying PGLS: preserving behavior through lo- callatentcompressionandselectingrelevanthindsightsam- ples through team-aware weighting. Held-out negative log- likelihood (NLL; lower is better) exposes what compression removes: the latent-minus-raw gap is0.290and0.348for the two agents, or0.319overall. Using a shared raw-context predictor,theaction-meanMSEfallsfrom0.0133forHIQL- CTDEto0.0123forPGLS-Directand0.0118forPGLS,with

## 151 PDF p. 7: Abstract (81049aa864c1c09b:p7:151:4a8f41a74344)
1.5 2.0 Held-out NLL Agent 0 Agent 1 Overall Gap 0.290 Gap 0.348 Gap 0.319 HIQL-CTDE PGLS-Direct PGLS .002 .003 .005 .010 .020 .030Behavior error 0.0133 0.0123 0.0118

## 152 PDF p. 7: Abstract (81049aa864c1c09b:p7:152:961f3bab9916)
0.1 0.3 0.5 0.7 0.9 1.0

## 153 PDF p. 7: Abstract (81049aa864c1c09b:p7:153:8c7dafc9a25b)
0 20 40 60Success rate (%) (a) Compression Gap (b) Behavior Preservation (c) Transition Selection Training steps (M) Raw Latent Giant Nav. Large Explore Large Stitch Overall Team-aware Uniform Uniform (matched)

## 154 PDF p. 7: Abstract (81049aa864c1c09b:p7:154:8c31cb10e103)
Figure3:Mechanismanalysis.(a)Held-outactionpredictionbeforeandaftercompressionusingtheHIQL-CTDElocalencoder

## 155 PDF p. 7: Abstract (81049aa864c1c09b:p7:155:631cdfb7c5b3)
on AntMaze Giant-Navigate (2ˆ4). (b) Mean squared error (MSE) between the shared raw-context reference and latent- conditioned action means on Giant-Navigate, Large-Stitch, and Large-Explore; diamonds denote averages. (c) Team-advantage weighting against scale-matched and unit-weight controls on AntMaze Giant-Navigate (2ˆ4). Error bars and shading show standard deviations over five seeds. Overall in (a) pools all ten observations from the two agents. the same ordering on all three tasks. These results indicate that direct action supervision improves behavioral preserva- tion, while reference guidance further improves the behav- ioral match before and after compression. On Giant-Navigate, team-aware weighting reaches about 62%success,comparedwith47%forscale-matcheduniform weightingand41%forunitweighting.Theseresultssupport theroleofcentralizedadvantagesinprioritizinglocallyuse- ful hindsight experience. To examine whether adding supervision alone is suffi- cientforlocalrepresentationlearning,wecompareauxiliary local-valueandaction-predictionobjectives.OnGiant-Stitch (2ˆ4),auxiliarylocal-valuesupervisionachieves0.48%suc- cess, compared with4.2%for PGLS-Direct and21.8%for PGLS.OnGiant-Navigate(2ˆ4),auxiliaryactionprediction achieves31.2%,comparedwith44.6%forPGLS-Directand 62.2%for PGLS. These comparisons highlight the impor- tance of how supervision is coupled to local representation learning. We also assess behavioral alignment and subgoal exe-

## 156 PDF p. 7: Abstract (81049aa864c1c09b:p7:156:81fa30888133)
cutability. On Giant-Navigate, PGLS reduces the reference KL from0.211to0.165compared with PGLS-Direct. To evaluate subgoal executability independently of high-level prediction, we encode identical hindsight waypoints and ex- ecutethelow-levelpolicieswithfixedlatentsfor25environ- ment steps. Across five seeds, PGLS improves arrival rates from9.44%to32.48%on Giant-Navigate and from38.35% to52.40%on Large-Stitch.

## 157 PDF p. 7: Abstract (81049aa864c1c09b:p7:157:5cc34a9fc6e4)
Conditional-FlowExtension.Table2comparesGaussian

## 158 PDF p. 7: Abstract (81049aa864c1c09b:p7:158:cac6fd196d25)
and conditional-flow policies under direct and reference- guided supervision, with aggregate results across all12 AntSoccerconfigurations.ReplacingGaussianpolicieswith conditional flows raises average success from10.89%to 14.97%for PGLS-Direct and from8.38%to15.16%for PGLS. The benefit of reference guidance is concentrated on theArenalayouts,whereasFlow-PGLS-Directgenerallyper- forms better on Medium layouts. Both flow variants outper- formIHIQL,whosefull-benchmarkaverageis10.93%.With theoriginalstop-gradientretained,HIQL-CTDEwithaflow policy achieves only2.20%average success across the four standard2ˆ4settings, highlighting the importance of local representation supervision beyond policy expressiveness. Notably,improvedbehavioralpreservationdoesnotneces- sarily translate into better closed-loop execution. On Arena- Navigate,GaussianPGLSachieveslowerofflineactionMSE than PGLS-Direct (0.158vs.0.178), yet matched roll- outs reveal weaker post-contact ball transport. Similarly, on Explore-Teleport, both methods approach the portal, but PGLS enters it less frequently (75.94%vs.84.53%). Conclusion WehaveintroducedPGLS,connectingcentralizedteameval- uation with decentralized latent subgoal learning via team- aware weighting and a training-only raw-context reference. Experiments show clear gains over HIQL-CTDE, particu- larlyonchallengingGiantandStitchtasks.Mechanismanal- yses indicate complementary roles: reference guidance pre-

## 159 PDF p. 7: Abstract (81049aa864c1c09b:p7:159:ead170f2332b)
serves locally actionable behavior through hindsight com- pression, whereas weighting prioritizes transitions by team- level utility. Together, these findings support policy-guided behavioralpreservationasalinkbetweencentralizedtraining and decentralized hierarchical control.

## 160 PDF p. 8: Abstract (81049aa864c1c09b:p8:160:10de7525aff7)
Acknowledgments This work was supported in part by the National Key Re- search and Development Program of China under Grant 2024YFE0200600 and in part by the Zhejiang Provincial Major Science and Technology Program (Jianbing Project) under Grant 2026C01034.
