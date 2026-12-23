# A Neuro-Symbolic Architecture for Safe and Feasible Self-Recovery in Multi-Agent Manufacturing Systems

Authors: Jonghan Lim; Shih-Jie Shih; Jiabao Zhao; Evan Watts; Rômulo Meira-Góes; Ilya Kovalenko
Source: https://manualmechanic.invalid/local-source/e47fc71c4c726f917425c0ad9d325448f30fa948c36675fe2976bb7c57bd0e0d
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (e47fc71c4c726f91:p1:1:9f925e472b0d)
ABSTRACT With the growing demand for individualized products, manufacturers face a wider range of product requirements and operating conditions on the shop floor. This variety makes disruptions more challenging to anticipate and limits the use of predefined recovery plans. Multi-agent manufacturing systems, where software agents coordinate production tasks, offer flexibility by reassigning work among available resources. However, their recovery plans remain bounded by the actions defined in the plant model, even when resources have the capabilities needed for recovery. To address these challenges, we propose a neuro-symbolic framework that expands recovery options beyond the predefined plant model. The framework uses a large language model to propose recovery actions and verifies their safety and feasibility through symbolic validation. Case studies involving four unexpecteddisruptionsshowedthatresourcecapabilitiescanbeusedinnewwaystorestoreapathto nominalproduction.Theframeworkproducedvalidrecoverysequencesin96%ofattempts,compared with 29% without symbolic validation. We demonstrated that selected recovery sequences could be converted into executable programs that run successfully in a simulated manufacturing environment.

## 2 PDF p. 1: 1. Introduction (e47fc71c4c726f91:p1:2:62f650ede9fa)
1. Introduction Customer demand for personalization is driving greater product variety in manufacturing [12]. This variety expands the space of possible process configurations, resource as- signments, and coordination decisions during production. To manage this complexity, manufacturers are increasingly investing in AI-assisted decision-making and smart factory infrastructures to improve productivity and flexibility [51, 26]. In manufacturing, Cyber-Physical Production Systems (CPPSs) support these efforts by linking shop-floor equip- ment to monitoring and control software so that production decisions can account for current operating conditions [41]. In the context of CPPSs, Multi-Agent Systems (MASs) enableproducts,resources,andcoordinationfunctionstoop- erateasinteractingagents[42,28].Bydistributingdecision- making across agents, MASs enable decentralized and scal- able control in dynamic production environments. Model- based agent architectures can improve flexibility and re- sponsiveness over rule-based control architectures by en- ablingproduct-leveldecision-makinganddynamicresource reallocation [22, 5]. Recent developments in generative AI, particularly Large Language Models (LLMs), have created newopportunitiestofurtherimprovetheflexibilityofMAS- basedmanufacturingcontrol.Whilemodel-basedagentsare limited to the behaviors encoded in their models, LLM- enabledagentscanusetheirreasoningcapabilitiestohandle situations that were not predefined. For example, they have

## 3 PDF p. 1: 1. Introduction (e47fc71c4c726f91:p1:3:dbe1d2a626ad)
been used to adaptively match new product requirements to ∗ Corresponding author jxl567@psu.edu(J. Lim);sfs6681@psu.edu(S. Shih);jpz5469@psu.edu (J. Zhao);eww5242@psu.edu(E. Watts);romulo@psu.edu(R. Meira-Góes); iqk5135@psu.edu(I. Kovalenko) resource capabilities and respond to manufacturing disrup- tions at runtime [36, 34]. However, LLM outputs are not always reliable. Prior studies have reported problems include incorrect function calls and limited adaptability to dynamic production con- straints [35, 37]. Therefore, adapting to dynamic changes on the shop floor requires both the flexibility in identifying new actions and reliability in execution. The first research challenge (RC) is identifying actions beyond predefined process models(RC1). An unexpected disruption, such as apartbeingdroppedinanunexpectedlocationoraresource becoming unavailable, can place the system in an undefined state. Existing replanning methods can search only within the modeled behavior space. They cannot consider transi- tionsoutsidethemodel,evenwhenavailableresourceshave thecapabilitiestorestoretheprocess.LLMscanexpandthis behavior space by proposing alternative actions at runtime. However, this added flexibility introduces uncertainty into manufacturing control, since an LLM can propose actions that are invalid in the current system state, physically infea- sible, or in violation of process or safety constraints. The lack of guarantees on these actions at runtime is another

## 4 PDF p. 1: 1. Introduction (e47fc71c4c726f91:p1:4:8ba7bf05d730)
challenge(RC2). Thus, model-based control cannot adapt beyond its predefined behavioral space, while adaptive de- cisions without verification increase the risk to operational reliability. One promising approach to addressing these challenges is neuro-symbolic AI, which combines data-driven learn- ing with symbolic knowledge representations and logical reasoning [4, 11]. Neural models can identify patterns in complex or unstructured data, while symbolic methods can logically represent domain knowledge and requirements. arXiv:2612.21679v1 [cs.MA] 14 Dec 2026

## 5 PDF p. 2: 1. Introduction (e47fc71c4c726f91:p2:5:b34b95f3b8c4)
This integration aims to leverage the learning capabilities of neural models while improving the safety and explain- ability of AI systems [11]. One symbolic representation used in neuro-symbolic AI is Temporal Logic (TL), which expresses ordering and safety requirements over sequences of events [46]. In robotics, neural-network planners and LLMs have been integrated with TL specifications for mo- tion and task planning applications [56, 63]. In manufactur- ing control, Discrete Event Systems (DESs) can provide a symbolic representation for modeling event-driven product and resource behavior [23, 7, 53]. Leveraging these symbolic representations, this study extends the LLM-enabled multi-agent manufacturing con- trol architecture introduced in [33] to support adaptive re- covery with reliable execution. The previous architecture verified LLM-generated task allocations against encoded safety requirements using DES models. However, it was limitedtoplanscomposedofpredefinedresourcebehaviors. It did not support recovery when a disruption moved the manufacturing process outside its modeled behavior. The proposedframeworkaddressesthislimitationbycombining LLM-enabledrecoverygenerationwithsymbolicvalidation.

## 6 PDF p. 2: 1. Introduction (e47fc71c4c726f91:p2:6:d70c326014a1)
As illustrated in Figure 1, neural proposals expand the re-

## 7 PDF p. 2: 1. Introduction (e47fc71c4c726f91:p2:7:687181d618a5)
covery space beyond predefined behaviors, while symbolic validation filters unsafe or infeasible candidates. The main contributions of this paper include: (1) a neuro-symbolic MAS framework for recovering from disruptions outside predefined process behaviors, (2) an LLM-based approach for identifying candidate recovery actions from the current system state and available resource capabilities, and (3) a DES-based validation method for evaluating candidate actions and forming a valid recovery sequence before exe- cution. The remainder of this paper is organized as follows. Section 2 reviews the related work. Section 3 introduces the preliminariesandformulatestheruntimerecoveryproblem. Section4presentstheproposedneuro-symbolicmulti-agent architecture for runtime recovery. Section 5 describes how the agents coordinate to synthesize and validate recovery actions. Section 6 evaluates the proposed approach across multiple manufacturing failure scenarios. Finally, Section 7 concludes the paper and outlines future research directions.

## 8 PDF p. 2: 2. Related Work (e47fc71c4c726f91:p2:8:af39e47cb1cb)
2. Related Work

## 9 PDF p. 2: 2.1. Task Allocation for Resilient Manufacturing (e47fc71c4c726f91:p2:9:4dfda7f7aa29)
2.1. Task Allocation for Resilient Manufacturing Task allocation approaches for resilient manufacturing can be examined according to their coordination archi- tectures and decision-making mechanisms. Architecturally, these approaches are generally classified as centralized or as decentralized and distributed frameworks [59, 15]. Their underlying allocation mechanisms include optimization- based, behavior-based, and learning-based strategies [50, 15], each seeking to improve robustness, adaptability, and recoverability.

## 10 PDF p. 2: 2.1. Task Allocation for Resilient Manufacturing (e47fc71c4c726f91:p2:10:1c19437406cd)
Figure 1:Illustration of the neuro-symbolic recovery approach.

## 11 PDF p. 2: 2.1. Task Allocation for Resilient Manufacturing (e47fc71c4c726f91:p2:11:e69f09140705)
Neural proposals expand the available recovery actions beyond predefined model-based behaviors, while symbolic validation and physical-feasibility checks filter unsafe or infeasible candidates. A recovery sequence is selected from the symbolically validated candidates.

## 12 PDF p. 2: 2.1.1. Centralized Approaches (e47fc71c4c726f91:p2:12:a8c07bfa839b)
2.1.1. Centralized Approaches Centralized approaches formulate task allocation as a global optimization problem in which a central decision maker assigns resources to manufacturing tasks while sat- isfying production constraints. These methods typically as- sume complete knowledge of the manufacturing environ- ment and seek to optimize objectives such as throughput, makespan, resource utilization, or production cost [8, 16, 58]. Thus, they can generate highly efficient schedules un- der nominal operating conditions [9]. However, disruptions such as sensor failures, robot shutdowns, and communi- cation failures can invalidate the system information un- derlying these schedules. This has motivated research into more adaptive allocation and recovery mechanisms. Dy- namicallocationusingmodelpredictivecontrolwithmixed- logical dynamic modeling improves processing time and job throughput compared with global planning and rule- based allocation [62]. Machine-state transitions have also been monitored to dynamically reconfigure manufacturing resources after equipment failures or degradation [55]. Collectively, centralized task allocation approaches im- proveresiliencethroughpredictiveschedulingandmachine- statemonitoring.However,theirrelianceonaccuratesystem models and predefined transitions limits adaptation to un- foreseenorunmodeledfailures.Theirdependenceonglobal system information and centralized computation can also create bottlenecks as manufacturing systems become larger

## 13 PDF p. 2: 2.1.1. Centralized Approaches (e47fc71c4c726f91:p2:13:118b7472a7b3)
and more heterogeneous. This motivates decentralized and distributed alternatives.

## 14 PDF p. 2: 2.1.2. Decentralized and Distributed Approaches (e47fc71c4c726f91:p2:14:80dcfa06e1b7)
2.1.2. Decentralized and Distributed Approaches Decentralizedanddistributedapproachesaddresssingle points of failure and the scalability limitations of cen- tralized allocation by distributing decision-making among

## 15 PDF p. 3: 2.1.2. Decentralized and Distributed Approaches (e47fc71c4c726f91:p3:15:f2acf89acd8e)
manufacturing resources. Instead of relying on a central global planner, individual entities coordinate through local decision-making, negotiation, and information exchange. This improves fault tolerance and reduces dependence on centralized infrastructure [59]. Common approaches in- clude MASs, market-based coordination, and behavior- based strategies [50, 15]. MASs have emerged as a key architectural paradigm for distributed manufacturing, enabling autonomous software agents to coordinate production resources without relying on centralized control [47]. A manufacturing agent is typi- cally characterized by autonomy, reactivity, and proactive- ness [14, 60]. Agents make local decisions while coordi- nating with other agents to achieve system-level produc- tion objectives. MAS-based production control can out- perform conventional scheduling strategies in realistic job- shopenvironmentsbyenablingdistributeddecision-making throughout the manufacturing process [30]. Recent work hasfocusedondynamicresourceandtaskallocation,where agentsnegotiateresponsibilitiesandcoordinatemanufactur- ing resources in response to changing operating conditions. Agentcoordinationandactivecooperationhavebeenusedto resolveschedulingconflictsandreducepartflowtimes[19]. However,theevaluateddisturbancewaslimitedtotheintro- duction of an unexpected high-priority order. Generalization to multiple or previously unforeseen disruptions remains unexamined. Distributed coordination

## 16 PDF p. 3: 2.1.2. Decentralized and Distributed Approaches (e47fc71c4c726f91:p3:16:241a9024acb9)
has been extended through risk-aware scheduling, mini- mizing deviations from original schedules while improving throughput under uncertainty and nondeterministic operat- ing conditions [5]. Still, unforeseen failure modes outside the risk model can compromise recovery. More recently, researchers have begun to integrate learning capabilities into MASs to improve coordination under dynamic condi- tions. Reinforcement learning has been incorporated into multi-agent scheduling frameworks to enable agents to learn cooperative scheduling policies for handling machine failuresandproductiondisturbances[31,40].Decentralized deep-learningalgorithmsenableagentstolearn,update,and share coordination policies to respond to disruptions [29]. These approaches reduce reliance on manually designed coordination rules by allowing agent behavior to evolve from operational experience. However, their effectiveness depends on the availability of operational data and the quality of the learned policies. Despite these advances, existing MAS frameworks rely on predefined coordination protocols, learned policies, or optimization objectives that remain bounded by their train- ing data or system models. When manufacturing environ- ments encounter previously unseen failures, novel product specifications, or unexpected recovery scenarios, existing coordination mechanisms are unable to generate recovery strategies without additional human intervention or retrain-

## 17 PDF p. 3: 2.1.2. Decentralized and Distributed Approaches (e47fc71c4c726f91:p3:17:b23ef485451b)
ing. These limitations have motivated growing interest in augmenting MASs with higher-level reasoning capabilities, including LLMs and symbolic reasoning methods.

## 18 PDF p. 3: 2.2. LLMs in Manufacturing Applications (e47fc71c4c726f91:p3:18:6885872396a7)
2.2. LLMs in Manufacturing Applications Traditional manufacturing automation relies on prede- fined programs and fixed workflows, requiring experts to accommodate changes manually. Recent advances in LLMs havemotivatedtheirintegrationintomanufacturingbylever- aging their natural-language understanding and reasoning capabilities [67]. LLMs have been investigated for auto- mated task planning, including generating task sequences, recovering from local execution errors [48], and adapting process plans to unforeseen product requirements [36]. Fur- thermore, LLMs have been employed to enhance flexibility through dynamic resource matching and production recon- figuration[52,64].Languagemodelreasoninghasalsobeen embeddedintophysicalresourcestoperformtaskallocation based on capability matching, process precedence, and spa- tialaccessibility[66].Unlikelearning-basedapproachesthat require accumulated experience for adaptive coordination policies, this reasoning is performed at the time of decision without extensive retraining. These studies demonstrate the potential of LLMs to enhance manufacturing flexibility. However, a critical chal- lengeremainsinenablingmanufacturingsystemstorecover fromdisruptionsbeyondpredefinedprocessbehaviorswhile ensuring that proposed recovery actions are physically fea- sible and safe.

## 19 PDF p. 3: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p3:19:0839279113d7)
2.3. Logic-Based Methods for Robotic and Manufacturing Systems TL is a formal language for specifying the temporal order of events [46]. The logic was proposed to verify how programs behave during execution. It allows ordering and safety requirements to be stated precisely and checked auto- matically. In robotics, Linear Temporal Logic (LTL) spec- ifications have been used to synthesize controllers that are guaranteed to satisfy motion objectives [24]. Recent work hasbeentranslatingnatural-languagecommandsintoTLfor users without formal-methods expertise [38, 63]. Learning- based components have also been combined with TL. For example, prior research has integrated neural motion plan- ning with symbolic task planning to satisfy LTL tasks [56]. LLM-based planners have been paired with TL either to structure task decomposition while retaining formal guar- antees [61], or to block actions that would violate user- specified safety constraints [65]. These studies show that symbolic specifications can constrain data-driven decision- making. However, they assume that the action space and environment abstraction are fixed in advance. A violation is handled by rejecting an action or selecting another from the predefined space. In manufacturing, logic-based methods have been ap- pliedtoverifycontrolsoftwareandtoplansystembehavior. Modelcheckingofprogrammablelogiccontrollerprograms againsttemporalpropertiesiswellestablished[44].Tomake

## 20 PDF p. 3: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p3:20:bb3a9be1fac9)
such verification usable, temporal logic has been used to automatically check reusable automation components [39] andStateflowcontroldesignsforflexiblemanufacturingsys- tems[6].Theseapproachesprovidedesign-timeguarantees,

## 21 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:21:ec9ba494b1c2)
Table 1

## 22 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:22:9b45936d5305)
Nomenclature General Terms PA Product agent RA Resource agent CCA Central controller agent LLM Large language model Knowledge base Plant Behavior and Faults Gi, GPlant of resourcer i and joint plant Tri Transition function ofGi L(G), Lm(G)Generated and marked languages ofG

## 23 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:23:39d2d680a84a)
ej,i, φj,i Predefined task event and unexpected fault event

## 24 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:24:3d2d9842f08c)
xF,i, xF Local and joint post-fault states Recovery Behavior GR Plant incorporating recovery transitions sF, sN Executed string ending atxF and remaining nominal continuation sR, sR k Recovery string and its accepted prefix of lengthk eR k, xR k Recovery event and its projected successor state i(k)Index of the resource assigned toe R k Rneural Generated candidate recovery strings Rfeasible Candidates satisfying resource feasibility Rsafe Candidates admitting a safe nominal completion R∗ Admissible set,Rfeasible∩Rsafe Feasibility and Primitive Composition Vi;v i, v′ i Condition space; current and intended conditions

## 25 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:25:d148678f99c3)
i, ρPrimitive set ofr i and an individual primitive

## 26 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:26:b25405d145bc)
R i,k Primitives associated witheR k

## 27 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:27:0d82ead22c1c)
Θi,ρ,θ ρ Primitive parameter domain and parameter assignment

## 28 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:28:42e96055d839)
̂Vρ, ̂V′

## 29 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:29:ba83b634b6cf)
ρ, ̂Θi,ρ Preconditions, effects, and execution constraints ofρ

## 30 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:30:b862b0174837)
Cρ Execution function forρ

## 31 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:31:d587c306767d)
PCk Ordered primitive composition foreR k

## 32 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:32:a1fe97c65b3b)
μi Resource-condition transition function

## 33 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:33:f9692950b1be)
Safety Specifications AP,lAtomic proposition set and state-labeling function

## 34 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:34:8b370e8baf96)
π(s)Proposition trace induced by strings

## 35 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:35:2607d841cde3)
Φ, φSafety specification set and an individual formula

## 36 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:36:af8b26b0988c)
φ,( φ)DFA forφand its accepted language

## 37 PDF p. 4: 2.3. Logic-Based Methods for Robotic and (e47fc71c4c726f91:p4:37:f35d9af22f9d)
but they verify a complete model that is fixed before oper- ation. Automated planning has also been used to generate feasible assembly sequences from LTL specifications [3] and failure-recovery strategies in discrete manufacturing automation [27]. These planning approaches, however, can only produce sequences composed of actions and state rela- tionships that are already encoded in the formal domain. Acrossroboticsandmanufacturing,logic-basedmethods provideformalguaranteesbutonlywithinthebehaviorsrep- resented in their models. When an unexpected fault moves the system to a state with no modeled path to completion, there are no predefined transitions for these methods to select,verify,orplanover.Thismotivatesanapproachwhere candidate recovery behavior is generated beyond the prede- finedmodel.Thisbehaviorcanthenbecheckedforphysical feasibility and validated against the safety specifications.

## 38 PDF p. 4: 3. Problem Formulation (e47fc71c4c726f91:p4:38:04b0afdf10de)
3. Problem Formulation This section provides the formal description for safe and flexible self-recovery from disruptions. The description is based on a DES model, and the behavior of the man- ufacturing system is modeled using Finite State Automata (FSA) [7]. Our proposed framework builds on this model, wherestatesandeventsarecheckedforsafetyandfeasibility.

## 39 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:39:39ab24abc3e6)
3.1. Preliminaries Inthisstudy,weformallymodelrecoverybehaviors.The followingdefinitionsprovidetheconceptsandnotationused to describe these behaviors and their requirements. Definition 1 (Finite State Automaton).An FSA is a tuple

## 40 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:40:16fe8cf80071)
G= (X,E,Tr,x 0,Xm), whereXis a finite set of states,

## 41 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:41:41d08005e8cf)
Eis a finite set of events,Tr∶X×E→Xis a partial

## 42 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:42:849197179461)
transition function,x0∈Xis the initial state, andXm⊆X

## 43 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:43:ab017832921e)
is the set of marked states. The notationTr(x,e)!denotes thatthetransitionisdefinedatstatexforevente.Asequence of events with transitions defined forms a strings. The

## 44 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:44:6b512d118423)
language generated byGisL(G)={s∈E ∗ ∣Tr(x 0,s)!},

## 45 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:45:a2128311afb6)
andrepresentsalleventsequencesthatarepossiblefroman

## 46 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:46:cf7125e89e22)
initial state. The marked language isLm(G)={s∈L(G)∣

## 47 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:47:d4bb7c16047a)
Tr(x0,s) ∈X m}. A statex∈Xis blocking if no marked

## 48 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:48:165c2180af86)
state can be reached from that state. Definition 2 (Parallel Composition).LetG1 andG 2 be

## 49 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:49:7823d3b1ffb8)
two FSA, whereGi=(X i,Ei,Tr i,x0,i,Xm,i). Their parallel

## 50 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:50:3c70f24cefd0)
composition is the FSAG1 ∥G 2 = (X1 ×X 2,E1 ∪E 2,

## 51 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:51:72f7a8f37c9e)
Tr,(x 0,1,x0,2),Xm,1 ×X m,2). The transition functionTr

## 52 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:52:18e5e99acd87)
synchronizes the shared events [7]. A shared evente∈

## 53 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:53:cc9e0ca8e5c4)
E1∩E2 is executed by both automata at the same time. For nautomata, the parallel composition is∥n

## 54 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:54:c6c0507eef85)
i=1Gi.

## 55 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:55:fa800bcd9de6)
Definition 3 (Atomic Propositions).LetG= (X,E,Tr,

## 56 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:56:c03a1e166cda)
x0,Xm)beanFSA.APdenotesafinitesetofatomicproposi-

## 57 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:57:e94e6bcb86a4)
tions, where eachp∈APrepresents a condition that holds

## 58 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:58:8a22f1ac51ce)
or does not hold in a state [2]. The labeling functionl∶ X→2 AP assigns to each state the set of propositions that

## 59 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:59:d3ba539247fd)
hold in that state. A strings=e1e2 ⋯em ∈L(G)visiting

## 60 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:60:0e1a7b6e2a66)
the statesx 0,x1,...,x m induces the finite traceπ(s) =

## 61 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:61:0fef0dfb68a1)
l(x0)l(x1)⋯ l(xm)∈(2 AP)∗.

## 62 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:62:41c65cd334d7)
Definition 4 (LTLf Formula).Givenasetofatomicpropo- sitionsAP, a formula of Linear Temporal Logic over finite traces (LTLf) [10] is constructed by the grammar

## 63 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:63:497a46640554)
φ∶∶=p∣¬φ∣φ 1∧φ2∣Xφ∣φ 1 Uφ2,(1)

## 64 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:64:fe26d02bb630)
wherep∈AP,andXandUdenotethenextanduntiloper-

## 65 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:65:698edaa380fd)
ators, respectively. The derived operators areFφ=⊤Uφ

## 66 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:66:bdfe72f16c48)
(eventually) andGφ= ¬F¬φ(always). LTL f formulas

## 67 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:67:6769e6827efc)
are interpreted over finite traces, following the semantics

## 68 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:68:6e87b09487ae)
in [10]. A stringssatisfiesφwhen its traceπ(s)satisfies

## 69 PDF p. 4: 3.1. Preliminaries (e47fc71c4c726f91:p4:69:68b27c308bc2)
φ, denoted byπ(s)⊧φ.

## 70 PDF p. 4: 3.2. Recovery Problem (e47fc71c4c726f91:p4:70:dd2cd585ae62)
3.2. Recovery Problem When unexpected faults disrupt predefined manufactur- ing behavior, the system cannot complete the remaining operations with its predefined behavior. This section for- mulates the runtime recovery problem. It defines the plant behavior, post-fault system state, and the feasibility and safety requirements that recovery actions must satisfy to restore system operation at runtime.

## 71 PDF p. 5: 3.2.1. Plant Behavior (e47fc71c4c726f91:p5:71:26b1f368e8a0)
3.2.1. Plant Behavior To describe the predefined behavior available to the manufacturing system and determine when recovery behav- ior is required, each manufacturing resource is represented by its plant model. The behavior of each manufacturing

## 72 PDF p. 5: 3.2.1. Plant Behavior (e47fc71c4c726f91:p5:72:22d5c656b5a0)
resourceri ismodeledbyFSA,G i=(X i,Ei,Tr i,x0,i,Xm,i)

## 73 PDF p. 5: 3.2.1. Plant Behavior (e47fc71c4c726f91:p5:73:4abf14083452)
(Definition 1), where the states represent the progress of the assigned resource operation, and the events correspond to task-level actions predefined for the manufacturing pro- cess [21]. The languageL(Gi)is the set of action sequences thattheresourcecanexecute.ThemarkedstatesinX m,i rep- resentthecompletionoftheassignedoperation.Themarked languageL m(Gi)contains the sequences that complete the operation. The joint behavior ofninteracting resources can

## 74 PDF p. 5: 3.2.1. Plant Behavior (e47fc71c4c726f91:p5:74:950021c982de)
be represented by the parallel compositionG= ∥ n

## 75 PDF p. 5: 3.2.1. Plant Behavior (e47fc71c4c726f91:p5:75:2e964dfc830c)
i=1Gi

## 76 PDF p. 5: 3.2.1. Plant Behavior (e47fc71c4c726f91:p5:76:c0c87f598fc7)
(Definition 2), where shared events among the resources are synchronized [1, 7]. Finite traces are used because the manufacturingoperationsconsideredinthisworkconsistof a finite number of tasks.

## 77 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:77:1dad06d1a113)
3.2.2. Execution Primitives Theexecutablebehaviorofeachresourcer i consistsofa finite set of parameterized execution primitivesi [45, 13]. In this work, these primitives include moving to a pose, graspingapart,andstartingamachiningjob.Foreachprim-

## 78 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:78:485965e02714)
itiveρ∈ i, letΘi,ρ be its parameter domain (e.g., motion

## 79 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:79:2717c127c0c5)
range or available tool set) andθρ ∈ Θi,ρ be a specific pa-

## 80 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:80:3022b32210d4)
rameterassignment(e.g.,motiontargetorselectedtool).The

## 81 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:81:c49f15be6cf6)
resource condition is represented byvi = (vi,1,...,v i,ni) ∈

## 82 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:82:de2549e87202)
Vi, whereVi denotes the resource condition space ofri. The variables are resource-specific and can represent discrete or

## 83 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:83:36cc62782b16)
continuousinformation.Thepreconditionsofρaregivenby

## 84 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:84:18b2c898ac8e)
the set ̂Vρ ⊆ Vi of resource conditions from whichρcan

## 85 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:85:0e3e49d862e4)
start. Theexecution constraints, such as workspace bounds, tool compatibility, or material availability, are given by the

## 86 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:86:7b789b11b379)
set ̂Θi,ρ(vi,v′

## 87 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:87:a53c3f077311)
i)⊆Θ i,ρ of parameter assignments that can

## 88 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:88:a3c06ac53f3f)
be executed between two resource conditionsvi,v′

## 89 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:89:41bd8c6d299e)
i ∈V i.

## 90 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:90:c7ac2fa86c7b)
Theeffectsofρare given by the set ̂V′

## 91 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:91:f987ba4b5780)
ρ ⊆ Vi of resource

## 92 PDF p. 5: 3.2.2. Execution Primitives (e47fc71c4c726f91:p5:92:d9f5d6e47592)
conditions thatρcan produce.

## 93 PDF p. 5: 3.2.3. Unexpected Faults (e47fc71c4c726f91:p5:93:b9764ea7c78e)
3.2.3. Unexpected Faults Manufacturing resources can encounter runtime distur- bances that cause their observed behavior to deviate from the behavior represented byGi. Examples include machine breakdown, part slippage, sensing errors, or material un- availability. Faulty behavior of resources in manufacturing systems refers to events or state transitions that deviate from planned operations. In this work, faults are classi- fied into expected and unexpected cases. Expected faults refer to abnormal behaviors that are represented in the DES model through fault events or fault states [49]. Unexpected faultsareabnormalruntimeconditionsthatarenotexplicitly represented in the execution model. For unexpected faults, the corresponding fault event, state, or transition is not defined in advance. After the failure is observed (given A.1 in Section 3.2.5), the fault event and state are updated in the execution model such that

## 94 PDF p. 5: 3.2.3. Unexpected Faults (e47fc71c4c726f91:p5:94:9f609ca66ef5)
φj,i ∈E f,i ⊆E i, x F,i ∈X f,i ⊆X i,(2)

## 95 PDF p. 5: 3.2.3. Unexpected Faults (e47fc71c4c726f91:p5:95:2a15d2376864)
whereφ j,i is the fault event observed from the nominal

## 96 PDF p. 5: 3.2.3. Unexpected Faults (e47fc71c4c726f91:p5:96:e213e515363d)
execution statexj,i,x F,i is the fault state, andEf,i andX f,i arethesetsoffaulteventsandfaultstatesofr i.Theobserved failure is then represented as a transition from the nominal state to the fault state

## 97 PDF p. 5: 3.2.3. Unexpected Faults (e47fc71c4c726f91:p5:97:8ebeaf7dcfd9)
Tri(xj,i,φj,i)=x F,i.(3)

## 98 PDF p. 5: 3.2.3. Unexpected Faults (e47fc71c4c726f91:p5:98:bdd0a93e6d22)
These fault events cannot be prevented once the physical condition occurs.

## 99 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:99:07d36d343146)
3.2.4. Recovery Requirements Followinganunexpectedfault,thepredefinedplantmay no longer contain a sequence of events through which the manufacturing process can reach a marked state. For fault conditions, this study formulates recovery as the synthesis of additional task-level events beyond the predefined plant behavior. These events can include rerouting a part with another resource or processing it with another machine. Lete R k denote a candidate recovery event for resourceri, representing a proposed transition from the current statex to a candidate recovery statexR k. Unlike a predefined event

## 100 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:100:0755fe795548)
ej,i ∈E i, whose executable task function is specified as

## 101 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:101:81171c97fbee)
partofthemanufacturingprocess,e R k isnotassumedtohave a predefined implementation. A candidate recovery event must therefore satisfy two requirements before it can be incorporated into the plant behavior:feasibilityandsafety. Feasibilitydetermines whether the proposed transition can be realized by the resource.Safetydetermines whether the transition is admissible under the active system-level re- quirements.

## 102 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:102:3f6f4d5082f9)
FeasibilityFor a predefined evente j,i ∈E i, its exe-

## 103 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:103:59d53ee6a267)
cutability from a plant statexis determined by whether the transitionTr i(x,ej,i)is defined. However, a candidate recoveryevente R k isnotcontainedinE i andthereforehasno predefined transition inTri. The current resource condition associated withxis represented byv i. LetPC k be a finite

## 104 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:104:70d35e60aa7d)
composition of parameterized primitivesρ1,...,ρ h ∈ i

## 105 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:105:52a78fc97c8f)
(Section 3.2.2), expressed as

## 106 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:106:09c0b8e002d4)
PCk=⟨ρ 1(θ1),...,ρ h(θh)⟩,(4)

## 107 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:107:cb6434bdd771)
whereh≥1denotes the number of primitives inPC k.

## 108 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:108:4f38dd548fea)
To determine whetherPC k realizese R k, its resulting con- dition must be compared with the resource condition as- sociated withx R k. Letv ′

## 109 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:109:fc6958c2d147)
i ∈V i denote this required re-

## 110 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:110:376e983d1293)
source condition. The preconditions and the execution con- straintsofeachprimitivearecheckedduringfeasibilityvali-

## 111 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:111:371ee10b6f56)
dation(seeSection5.1.1)bytheexecutionfunctionC ρ,with

## 112 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:112:a58193249008)
Cρ(vi,v′

## 113 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:113:166be66fb608)
i,θρ) = 1whenvi ∈ ̂Vρ andθ ρ ∈ ̂Θi,ρ(vi,v′

## 114 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:114:877a18a8e98b)
i). The effect of the composition is given by the resource transition

## 115 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:115:a43b03e6fb93)
functionμ i ∶V i × ∗

## 116 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:116:911e97969954)
i ⇀V i, which returns the resource conditionproducedbyapplyingPC k tovi.Thecomposition

## 117 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:117:64caf5975b74)
isvalidwhenC ρ=1foreachofitsprimitives.Forexample,

## 118 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:118:d97cb0f76929)
Cρ = 1for a motion to a part when the part is within the

## 119 PDF p. 5: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p5:119:fc76e6092134)
robot’s reach, andCρ=0otherwise.

## 120 PDF p. 6: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p6:120:c4bd97a6a8b8)
Figure2:Illustrativetwo-robotassemblyexample:(a)assembly-cellconfiguration,(b)localplantmodelG r1,and(c)coordinatedbehavior

## 121 PDF p. 6: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p6:121:ae2b84417ad0)
ofG r1 ∥G r2. A local failureφ4,r1 interrupts robotr1, while the safety requirements prevent robotr2 from proceeding, resulting in the

## 122 PDF p. 6: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p6:122:945a2f8b6355)
system-level deadlock(xF,r1,x2,r2). SafetyFeasibilityalonedoesnotguaranteethatacandidate recovery event is admissible. A physically realizable transi- tion can still violate system-level requirements. A robot can remove a part from a machine, but only after the machining is finished. Such requirements are represented by the set

## 123 PDF p. 6: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p6:123:d1bf3770aa13)
of LTLf specificationsΦ = {φ1,...,φ q}over the atomic

## 124 PDF p. 6: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p6:124:67b60c2549a5)
propositionsAP(Definitions 3 and 4). For any execution

## 125 PDF p. 6: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p6:125:21b17c248aaf)
strings,π(s)∈(2 AP)∗denotesthepropositiontraceinduced

## 126 PDF p. 6: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p6:126:390939434776)
by the labeling functionl. Each specificationφ∈Φcan be

## 127 PDF p. 6: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p6:127:dddfb7ec189a)
translatedintoaDeterministicFiniteAutomaton(DFA) φ,

## 128 PDF p. 6: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p6:128:167d97a36386)
anautomatonthatacceptsthefinitetracessatisfyingφ[10].

## 129 PDF p. 6: 3.2.4. Recovery Requirements (e47fc71c4c726f91:p6:129:480b062e7504)
The set of traces accepted byφ is denoted by(φ).

## 130 PDF p. 6: 3.2.5. Problem Statement (e47fc71c4c726f91:p6:130:d9384b157c37)
3.2.5. Problem Statement This research defines the runtime recovery problem as follows. Given a manufacturing system represented by the jointplantG,anunexpectedfaultleadsthesystemtoreacha post-fault statexF. From this state, the predefined behavior provides no path to process task completion. Therefore, the goal is to identify a finite sequence of task-level recovery events.Eacheventmustbefeasibleforitsassignedresource, and the resulting behavior must be safe under system-level safety requirements. This sequence must restore a path back to a marked state. To define this runtime recovery problem, the following assumptions are made: A.1 Thepost-faultstateandtherelevantresourceconditions are known. A.2 Each resourceri provides a finite set of parameterized primitivesiwithknownpreconditions,executioncon- straints, and effects, as defined in Section 3.2.2.

## 131 PDF p. 6: 3.2.5. Problem Statement (e47fc71c4c726f91:p6:131:8a378f4207c9)
A.3 ThesafetyspecificationsΦandtheatomicpropositions

## 132 PDF p. 6: 3.2.5. Problem Statement (e47fc71c4c726f91:p6:132:696b34810892)
APare predefined. These assumptions define the scope of the runtime recov- ery problem. Under A.1, this work focuses on faults that can be sensed or reported. The methods for fault detection and state estimation are outside the scope. A.2 provides the primitive-level information needed to assess recovery feasibility.Thesedescriptionsspecifyonlytheexecutionre- quirementsandeffectsofeachprimitive.Theydonotencode task-specific dependencies needed to compose a symbolic plan.A.3provides thesafetyspecificationsneededto assess recovery safety. They are the same specifications used for nominal operation. Under these assumptions, this work addresses the run- time recovery challengesRC1andRC2discussed in Sec- tion 1.RC1concerns identifying task-level recovery behav- ior beyond the predefined plant model. The post-fault string sF represents the events executed up toxF, including the

## 133 PDF p. 6: 3.2.5. Problem Statement (e47fc71c4c726f91:p6:133:0723111cc92b)
unexpectedfaultφ j,i.Sincethepredefinedplantprovidesno

## 134 PDF p. 6: 3.2.5. Problem Statement (e47fc71c4c726f91:p6:134:45baeef94c86)
path fromxF to a marked state,RC1requires identifying a finite recovery string:

## 135 PDF p. 6: 3.2.5. Problem Statement (e47fc71c4c726f91:p6:135:0c9f4450cf17)
sR=e R

## 136 PDF p. 6: 3.2.5. Problem Statement (e47fc71c4c726f91:p6:136:f7fd8f755064)
1eR 2 ⋯eR

## 137 PDF p. 6: 3.2.5. Problem Statement (e47fc71c4c726f91:p6:137:713936cfe883)
m, m≥1.(5)

## 138 PDF p. 6: 3.2.5. Problem Statement (e47fc71c4c726f91:p6:138:7283192959ec)
EacheR k isacandidaterecoveryeventbeyondthepredefined plant behavior. LetGR be the resulting plant with the re- coverytransitions.Therecoverystringmusttakethesystem

## 139 PDF p. 6: 3.2.5. Problem Statement (e47fc71c4c726f91:p6:139:fd663b93e9ee)
fromx F to a state where a nominal continuationsN ∈E ∗

## 140 PDF p. 6: 3.2.5. Problem Statement (e47fc71c4c726f91:p6:140:6b844d1c3c1f)
can complete the task:

## 141 PDF p. 6: 3.2.5. Problem Statement (e47fc71c4c726f91:p6:141:4983128904c4)
∃sN ∈E ∗∶s FsRsN ∈L m(GR).(6)

## 142 PDF p. 7: 3.2.5. Problem Statement (e47fc71c4c726f91:p7:142:53e3e1c52152)
A recovery stringsR satisfying Eq. 6 is nonblocking, be-

## 143 PDF p. 7: 3.2.5. Problem Statement (e47fc71c4c726f91:p7:143:09161cd1c512)
cause the state reached aftersR is not blocking. RC2requires verifying that the candidate events insR form a feasible and safe recovery. Leti(k)denote the re- sourceassignedtoe R k.Usingthefeasibilitydefinitionabove, resource feasibility must hold for every event insR:

## 144 PDF p. 7: 3.2.5. Problem Statement (e47fc71c4c726f91:p7:144:853d4b122cc9)
∀k∈{1,...,m},∃PC k∶μ i(k)

## 145 PDF p. 7: 3.2.5. Problem Statement (e47fc71c4c726f91:p7:145:996940a79401)
(vi(k),PC k

## 146 PDF p. 7: 3.2.5. Problem Statement (e47fc71c4c726f91:p7:146:306fe2fc747e)
)=v ′

## 147 PDF p. 7: 3.2.5. Problem Statement (e47fc71c4c726f91:p7:147:e453cce28e1f)
i(k).(7)

## 148 PDF p. 7: 3.2.5. Problem Statement (e47fc71c4c726f91:p7:148:d346d38363d1)
For the continuation of stringsN satisfying Eq. 6, the com-

## 149 PDF p. 7: 3.2.5. Problem Statement (e47fc71c4c726f91:p7:149:1ca94f01795b)
plete recovered events must satisfy the safety specification:

## 150 PDF p. 7: 3.2.5. Problem Statement (e47fc71c4c726f91:p7:150:5f67bc60bbf8)
∀φ∈Φ, π(s FsRsN)∈( φ).(8)

## 151 PDF p. 7: 3.2.5. Problem Statement (e47fc71c4c726f91:p7:151:f0f29c982c11)
Thus, the recovery string,sR, can be incorporated intoGR

## 152 PDF p. 7: 3.2.5. Problem Statement (e47fc71c4c726f91:p7:152:d3e4b605e99c)
only when feasibility condition Eq. 7 and safety condition

## 153 PDF p. 7: 3.2.5. Problem Statement (e47fc71c4c726f91:p7:153:75c75047a605)
Eq. 8 both hold.

## 154 PDF p. 7: 3.2.6. Illustrative Failure Example (e47fc71c4c726f91:p7:154:17543f54a5a1)
3.2.6. Illustrative Failure Example The following failure example illustrates the problem addressed in this study. An unexpected fault can lead to a system-level deadlock, leaving the system unable to reach a marked state with its predefined behavior. Consider the

## 155 PDF p. 7: 3.2.6. Illustrative Failure Example (e47fc71c4c726f91:p7:155:b2e4dc4eff98)
two-robot assembly shown in Figure 2(a). Robotsr1 and

## 156 PDF p. 7: 3.2.6. Illustrative Failure Example (e47fc71c4c726f91:p7:156:4c9b870f336b)
r2 perform pick-and-place operations to transport partsP1 andP 2 from buffersB 1 andB 2, respectively, to a shared

## 157 PDF p. 7: 3.2.6. Illustrative Failure Example (e47fc71c4c726f91:p7:157:6050c4d26ba2)
assembly station. As shown in Figure 2(b), the modeled

## 158 PDF p. 7: 3.2.6. Illustrative Failure Example (e47fc71c4c726f91:p7:158:2a6bddbdb357)
behaviorofeachrobotr i isrepresentedbytheplantG ri.The statesx j,ri describe the progress of its pick-and-place oper- ation, while the eventsej,ri represent discrete actions. Each robot begins at its initial statex0,ri and reaches its marked statex m,ri, completing the assembly. The joint behavior of the two robots is represented by the parallel composition

## 159 PDF p. 7: 3.2.6. Illustrative Failure Example (e47fc71c4c726f91:p7:159:3604ccb2b974)
G=G r1 ∥G r2 and shown in Figure 2(c). Each state of

## 160 PDF p. 7: 3.2.6. Illustrative Failure Example (e47fc71c4c726f91:p7:160:296dd4e3bff2)
Gis a joint state(x j,r1,xk,r2)describing the simultaneous progressofbothrobots.Inthisexample,thejointbehavioris subjecttotwosafetyrequirements:P 1 mustbeplacedbefore P2 (SAFE1), and the robots must not occupy the shared assembly area simultaneously (SAFE2). Under normal op- eration, the robots can execute a safe sequence of events and eventually reach the joint marked state(xm,r1,xm,r2).

## 161 PDF p. 7: 3.2.6. Illustrative Failure Example (e47fc71c4c726f91:p7:161:150fa10bc419)
However, suppose that an unexpected faultφ 4,r1 occurs

## 162 PDF p. 7: 3.2.6. Illustrative Failure Example (e47fc71c4c726f91:p7:162:221d956d19e8)
whiler 1 attempts to placeP1. The fault drives the system

## 163 PDF p. 7: 3.2.6. Illustrative Failure Example (e47fc71c4c726f91:p7:163:185f555c10e7)
to the post-fault joint statexF =(x F,r1,x2,r2). At this state,

## 164 PDF p. 7: 3.2.6. Illustrative Failure Example (e47fc71c4c726f91:p7:164:e813417e68d1)
r1 has no predefined transition through which it can com- pleteitsinterruptedoperation.Robotr 2 alsocannotproceed becauseP1 remains failed, and placingP2 would violate the required assembly order. Thus, no safe event is enabled at xF,resultinginthesystem-leveldeadlock.Recoveryactions must be synthesized dynamically at runtime because they are not represented in the plantG. Otherwise, resuming the assembly would require manual intervention.

## 165 PDF p. 7: 4. Architecture (e47fc71c4c726f91:p7:165:146c6781f0b7)
4. Architecture Theproposedarchitectureintroducesamulti-agentframe- work that enables safe and flexible recovery behaviors beyond predefined plant models. To support this process, the architecture adopts a structure based on PAs, RAs,

## 166 PDF p. 7: 4. Architecture (e47fc71c4c726f91:p7:166:fcbdd2b2cc87)
and a CCA, as shown in Figure 3. Several manufacturing

## 167 PDF p. 7: 4. Architecture (e47fc71c4c726f91:p7:167:4d400ead7357)
MAS architectures use this structure to separate product requirements, resource capabilities, and system-level coor- dination [20]. In this structure, PAs manage the processing requirements of physical parts, while RAs represent man- ufacturing resources and support task execution through coordination with the PAs [22]. The CCA validates the resulting task behavior against system-level execution and safetyrequirements[33].Thisworkextendstheseagentroles to support neuro-symbolic self-recovery. The PA synthe- sizes candidate recovery tasks, the RAs evaluate whether the required behavior can be realized with their capabili- ties, and the CCA validates the resulting behavior against safety requirements. The following subsections describe the systemworkflowandtheproposedneuro-symbolicrecovery process.

## 168 PDF p. 7: 4.1. System Workflow (e47fc71c4c726f91:p7:168:e09f932afcf0)
4.1. System Workflow Thesystemoperatesthroughtwoworkflows:normaltask and recovery. This subsection describes how the PA, RAs, and CCA exchange task and state information, where nor- mal execution is interrupted, and how coordination changes when recovery is triggered.

## 169 PDF p. 7: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p7:169:4dbebfaa91bc)
4.1.1. Normal Task Workflow Product requirements are translated into task plans that guideexecutionacrossresources.Maintainingthisexecution contextsupportsongoingtaskcoordinationandprovidesthe information needed to adapt the workflow when recovery is required. Therefore, this work follows the model-based approach [21, 22] to track executed events and the resulting

## 170 PDF p. 7: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p7:170:9a02fadc8c4e)
product and resource states. Figure 3(a) presents thenormal

## 171 PDF p. 7: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p7:171:6d02a6879145)
task workflow where operations proceed through events represented in plantG. Each PA organizes the processing requirements of its associated product and generates the corresponding task plan. The product plans are compiled through parallel composition to maintain a runtime repre- sentationoftheirjointprogress.Thisjointstateisupdatedas tasksexecutetoprovidetheCCAtoevaluatetheactivesafety

## 172 PDF p. 7: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p7:172:b4c5e44bfd08)
specificationsΦ. Before task execution begins, the CCA

## 173 PDF p. 7: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p7:173:f9ed06efe2a4)
initializes the safety monitor associated withΦ.

## 174 PDF p. 7: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p7:174:a60e1fd10318)
Each PA dispatches its next task to the correspond- ing RA. A task assigned to resourceri corresponds to a

## 175 PDF p. 7: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p7:175:ced9430f839f)
predefinedevente j,i ∈E i.TheRArequestsCCAifthetask

## 176 PDF p. 7: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p7:176:a7ab7ea98ca9)
is safe to execute. The CCA evaluates the safety using the

## 177 PDF p. 7: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p7:177:fa75b58c454c)
current traceπ(s)and either authorizes the event or keeps

## 178 PDF p. 7: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p7:178:883cbe717461)
it disabled until it is safe. Following the execution, the RA reports the observed outcome. The PA updates the product state, while the CCA updates its safety monitor. Whilenormaltaskexecutionfollowsthetransitionsrep-

## 179 PDF p. 7: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p7:179:46181ec8b784)
resented inG, an unexpected faultφj,i interruptse j,i and

## 180 PDF p. 7: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p7:180:bfb8e4e2e944)
prevents the RA from reaching the successor state expected by the PA. The RA reports to the PA and CCA with the observed local statexF,i and the relevant resource condi- tions.Duetothisfailure,thePAcannotadvancetheexisting product plan because the observed state no longer matches theexpectedsuccessorstate.TheRAcanreportthephysical

## 181 PDF p. 8: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p8:181:87a45035653f)
Figure3:Workflowoftheproposedmulti-agentrecoveryframework.(a)NormaltaskcoordinationamongPA,CCA,andRA.(b)Recovery

## 182 PDF p. 8: 4.1.1. Normal Task Workflow (e47fc71c4c726f91:p8:182:37b492b8017d)
workflowfollowingataskfailure.APAsynthesizesarecoveryoutline,whiletheCCAandRAvalidateitssafetyandfeasibility,respectively. The RA then composes the primitives to execute the recovery tasks. condition but has no new task-level behavior to execute. Normal coordination, therefore, cannot connectxF to the remaining product plan. The system enters the recovery workflow atxF to reconnect the interrupted execution with the remaining product plan.

## 183 PDF p. 8: 4.1.2. Recovery Workflow (e47fc71c4c726f91:p8:183:22bdbbd6db94)
4.1.2. Recovery Workflow Manufacturing operations depend on resource availabil- ity, product conditions, and task dependencies. Disruptions can change these conditions during execution, preventing tasks from proceeding as planned and delaying product completion [43]. Manufacturers often implement recovery procedures in advance for selected failures. Planning-based approaches can generate recovery sequences from available control primitives. However, they require the relevant ac- tions and state relationships to be represented in a formal planning domain [27].

## 184 PDF p. 8: 4.1.2. Recovery Workflow (e47fc71c4c726f91:p8:184:b7c79b5aad93)
The proposed recovery workflow, shown in Figure 3(b),

## 185 PDF p. 8: 4.1.2. Recovery Workflow (e47fc71c4c726f91:p8:185:7cb033a25281)
organizestheexchangeoffailurecontext,recoveryoutlines, and validation feedback among the PA, RA, and CCA to develop a safe and feasible recovery response. Upon receiv- ing the failure context from the RA, the PA uses the post- fault statexF and the remaining requirements to generate a recovery outline. The outline identifies the proposed tasks, feasible resources, and intended state goals. The PA sends this outline to the corresponding RAs and the CCA for validation. The RAs perform capability-based feasibility validation oftheirassignedtasks,whiletheCCAvalidatestheproposed

## 186 PDF p. 8: 4.1.2. Recovery Workflow (e47fc71c4c726f91:p8:186:d89d04877894)
behavior against the safety requirementsΦand the non-

## 187 PDF p. 8: 4.1.2. Recovery Workflow (e47fc71c4c726f91:p8:187:9a4cec9abfff)
blockingcondition.TheRAandCCAreturntheirvalidation outcomestothePA.IfRAorCCArejectstheoutline,thePA uses the feedback to revise the proposed tasks and resub- mits the candidate. If there is no acceptable outline found within a preset number of iterations, the system alerts the operator. Once the outline passes both validations, the RAs composetheprimitivesneededtoexecutetherecoverytasks. The CCA then updates the safety monitor to include the newly introduced states and events. The monitor covers interactions between recovery and normal tasks. Detailed methods for recovery synthesis, primitive composition, and safety monitor construction are provided in Section 5.

## 188 PDF p. 8: 4.2. Neuro-Symbolic Architecture (e47fc71c4c726f91:p8:188:cde75f7c9313)
4.2. Neuro-Symbolic Architecture The proposed neuro-symbolic architecture, as shown

## 189 PDF p. 8: 4.2. Neuro-Symbolic Architecture (e47fc71c4c726f91:p8:189:cb8528aa516f)
in Figure 4, supports agent interactions for safe and feasible

## 190 PDF p. 8: 4.2. Neuro-Symbolic Architecture (e47fc71c4c726f91:p8:190:7c655d6ef88d)
self-recovery through two components: neural candidate generation and symbolic validation. The PA’s generation of recovery outlines forms the neural component. The RA’s feasibility validation and the CCA’s safety validation form the symbolic component. Neural generation expands the recovery behavior considered beyond the predefined plant G. However, the proposals are not guaranteed to satisfy the feasibility and safety requirements. Symbolic validation ap- plies these requirements to identify the admissible recovery space.

## 191 PDF p. 9: 4.2. Neuro-Symbolic Architecture (e47fc71c4c726f91:p9:191:e902281104eb)
Figure 4:Proposed recovery architecture for multi-agent manufacturing systems, showing the interaction among the RA, PA, and CCA

## 192 PDF p. 9: 4.2. Neuro-Symbolic Architecture (e47fc71c4c726f91:p9:192:a7887f105739)
for failure grounding, recovery-task generation, planning, safety validation, and execution.

## 193 PDF p. 9: 4.2.1. Neural Candidate Generation (e47fc71c4c726f91:p9:193:75a69b42ef5c)
4.2.1. Neural Candidate Generation Unexpected manufacturing faults can create a gap be- tween the capabilities available in the system and the task- level behavior represented inG. Since the PA manages the product’s task progress and remaining processing require- ments, the PA proposes candidate recovery strings for its associatedproductbeyondthepredefinedplantbehavior.For example, if a part slips during handling, it requires an addi- tional retrieval task outside its predefined processing plan.

## 194 PDF p. 9: 4.2.1. Neural Candidate Generation (e47fc71c4c726f91:p9:194:dc9775807c7a)
The neural expansion illustrated on the left side of Figure 4

## 195 PDF p. 9: 4.2.1. Neural Candidate Generation (e47fc71c4c726f91:p9:195:6ab0ca59eef8)
addressesRC1without requiring that every recovery needs be specified in advance. The resulting candidate recovery

## 196 PDF p. 9: 4.2.1. Neural Candidate Generation (e47fc71c4c726f91:p9:196:e4cb907dd8e0)
space isRneural ={s R

## 197 PDF p. 9: 4.2.1. Neural Candidate Generation (e47fc71c4c726f91:p9:197:234b112f841c)
1,sR 2,...,s R

## 198 PDF p. 9: 4.2.1. Neural Candidate Generation (e47fc71c4c726f91:p9:198:b045933d3f44)
N}, whereNis the number

## 199 PDF p. 9: 4.2.1. Neural Candidate Generation (e47fc71c4c726f91:p9:199:55a8ca2d7f04)
of candidate strings.

## 200 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:200:53bf36dbf480)
4.2.2. Symbolic Validation SymbolicvalidationaddressesRC2bydeterminingwhich candidates inRneural satisfy the recovery requirements in- troduced in the problem formulation. A proposed recovery mustbeexecutablebytheassignedresourcesandsatisfythe safety requirements. These candidate spaces can be filtered through capability-based feasibility and system-level safety validation. LetRfeasible ⊆R neural bethecandidatestringssatisfying

## 201 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:201:82dd00399b27)
the feasibility condition in Eq. 7. For every eventeR

## 202 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:202:e5aec498e4a4)
k, the assigned RA checks whether its resource can produce the conditionrequiredbytheintendedsuccessorstatex R k.These execution constraints include workspace limits, tool com- patibility,andmaterialavailability.Feasibilitymustholdfor every event under the conditions established at the current resource position in the recovery string. As discussed in Section 3.2.4, resource feasibility alone does not guarantee that a recovery candidate satisfies the system-level safety requirements. LetRsafe ⊆R neural be the candidates that admit a nominal continuationsN satisfying

## 203 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:203:50bf2eaf9189)
both the nonblocking condition in Eq. 6 and the safety

## 204 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:204:3936a5af0c85)
condition in Eq. 8. The CCA evaluates the corresponding

## 205 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:205:3bc40986f906)
propositiontraceπ(s FsRsN)againstthesafetyautomata φ

## 206 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:206:a58dbba3b886)
for allφ∈ Φ. This validation considers the safety among

## 207 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:207:35580cfe3dcb)
recoverycandidateswiththecurrentexecutionbehaviorand the remaining product plan.

## 208 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:208:7bfc74f3e0de)
As depicted on the right side of Figure 4, the admissible

## 209 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:209:5648cad5a26c)
recovery space is

## 210 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:210:46a4e30dd228)
R∗=R feasible∩Rsafe ⊆R neural.(9)

## 211 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:211:672228f68fab)
Candidates inR ∗ satisfy both validation requirements. If

## 212 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:212:2133a11ac342)
R∗ = ∅, none of the generated candidates is admissible

## 213 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:213:b52b6b336679)
under the specified conditions. For an accepted candidate

## 214 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:214:80c49c85c6f8)
sR ∈R ∗, the validated recovery path illustrated at the

## 215 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:215:24f55b6c522c)
bottom of Figure 4 is:

## 216 PDF p. 9: 4.2.2. Symbolic Validation (e47fc71c4c726f91:p9:216:7523a24a25da)
xF eR 1 ← ← ← ← ← ← ← ← ← ← ← →xR 1 eR 2 ← ← ← ← ← ← ← ← ← ← ← →xR 2 ⋯ eR m ← ← ← ← ← ← ← ← ← ← ← →xR m,(10) wherex R k is the successor state after recovery eventeR k. The arrows represent proposed transitions beginning at the observed post-fault statexF. The endpointxR m allows con- tinuation of the remaining product plan.

## 217 PDF p. 9: 5. Recovery Coordination (e47fc71c4c726f91:p9:217:55aab1b6dacc)
5. Recovery Coordination This section details recovery task synthesis, primitive composition, and safety monitor construction, which con- necttheobservedpost-faultconditiontotheremainingprod- uct plan.

## 218 PDF p. 9: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p9:218:00ae2128cb3a)
5.1. Recovery Task Synthesis The neuro-symbolic architecture introduced in the pre- vious section defines recovery through neural candidate

## 219 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:219:629f981e6311)
Figure 5:Recovery task synthesis from the observed post-fault

## 220 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:220:dac26b7132bd)
state. The PA generates recovery events, while the RAs and CCA validate their feasibility and safety. The completed outline is non- blockingandproceedstoprimitivecompositionandsafetysynthe- sis for execution. generationfollowedbysymbolicvalidation.Thissubsection details how these components are coordinated to construct

## 221 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:221:fe2ccdaf5e41)
the recovery stringsR at runtime. As shown in Figure 5, the

## 222 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:222:090e6f464d77)
procedure grounds the post-fault recovery context, synthe- sizesandvalidatestherecoveryoutline,andpassesthecom- pletedoutlinetoprimitivecompositionandsafetysynthesis. Recovery needs to account for the physical conditions produced by the fault because the expected nominal state no longer describes the system. As illustrated in the first

## 223 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:223:f5b62ead3cfc)
section of Figure 5, the PA therefore updates the knowledge

## 224 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:224:fd8c03750048)
basewiththefailurecontext,observedresourceandprod- uctconditions,remaininggoals,andconstraints,initializing synthesis atxR

## 225 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:225:929d929eb586)
0 =x F. The LLM then requests the needed

## 226 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:226:0b3a6e234f8a)
knowledgefromdynamicallythroughlookups,whichare requests for individual facts.

## 227 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:227:e385314c9a16)
In the second section of Figure 5, the PA uses the LLM

## 228 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:228:d268a7338d41)
to propose recovery events from the projected state and available resource capabilities. A proposal can contain a single event or a sequence of events. A common output schema specifies the assigned resource and intended start and end states of each event. The intended end state can alsoincludetheconditionv ′ j ofanotherresourcer j changed by the event, such as a station receiving a part. These states provideconditionsforvalidationevenwhenthetransitionis absentfromTr i.Theproposedeventsarevalidatedinorder, and candidates passing the RA’s feasibility validation and the CCA’s safety validation extend the recovery prefix: Algorithm 1Capability-Based Feasibility Validation 1:procedureFEASIBILITYVALIDATION( i,vi,v′ i) Backward derivation 2: R i,k ←∅

## 229 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:229:563579e9a38e)
3:forρ∈ i do

## 230 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:230:f26b6da8a98a)
4:ifv ′

## 231 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:231:211b952866fb)
i ∈ ̂V′

## 232 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:232:d2fc9a639e8d)
ρ then

## 233 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:233:3a15b177b879)
5: R i,k ← R

## 234 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:234:1a01a0652f1a)
i,k∪{ρ}

## 235 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:235:f61de50826d6)
6:if R

## 236 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:236:54285d981ae1)
i,k=∅then

## 237 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:237:4b6e3c55b509)
7:returnfalse Forward validation 8: R

## 238 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:238:9fbca1c1ff66)
i,k ←{ρ∈ R

## 239 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:239:0efe0ec2347f)
i,k∣∃θ ρ∈Θ i,ρ∶C ρ(vi,v′

## 240 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:240:285a4b17e582)
i,θρ)=1}

## 241 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:241:235bcf3775e7)
9:if R

## 242 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:242:54285d981ae1)
i,k=∅then

## 243 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:243:d5168fd53bd6)
10:returnfalse 11:return(true, R i,k) sR

## 244 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:244:5fee70851840)
k =s R

## 245 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:245:93764c0cd3c6)
k−1eR k, s R

## 246 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:246:1fee6c491fd1)
0 =ε,(11)

## 247 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:247:a2cf3d785e8a)
whereεis the empty string. The projected state advances to

## 248 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:248:62885b86b26c)
xR k. Rejected candidates return feedback for revision. Synthesis continues until the CCA confirms that the recoverystringisnonblocking.Thecompletedoutlinespec- ifies task-level recovery behavior. These events still require executable primitive sequences and a safety monitor cov- ering interactions with normal tasks and recovery tasks. The outline is therefore passed to the RAs for primitive composition and then to the CCA for safety synthesis. This

## 249 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:249:82fc1ff2bd0c)
handoff forms the third section of Figure 5, and the two

## 250 PDF p. 10: 5.1. Recovery Task Synthesis (e47fc71c4c726f91:p10:250:638aa11996f8)
proceduresaredetailedinSections5.2and5.3,respectively.

## 251 PDF p. 10: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p10:251:413414955ce4)
5.1.1. Feasibility Validation Each candidate recovery event must be supported by the assigned resource’s capabilities before it can extend therecoveryoutline.Therefore,feasibilityvalidationchecks whether the assigned resource can support a proposed re- covery event under the projected recovery conditions. Al- gorithm 1 combines backward derivation of required primi- tives with forward validation of their execution constraints, which form the feasibility validation of the RA in the sec-

## 252 PDF p. 10: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p10:252:4d0806608da5)
ond section of Figure 5. The algorithm is applied to each

## 253 PDF p. 10: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p10:253:1ba4f79819eb)
change ofv i, and R i,k combines the returned sets. Back- ward derivation identifies the primitives ofi whose effects produce a condition inv′ i. For candidate recovery eventeR k, these primitives are collected inR i,k ⊆ i. The backward derivationstepidentifiesprimitivesfortheintendedrecovery outcome without requiring the proposed recovery transition itself to be predefined. Identifying primitive support does not ensure that the corresponding capabilities are usable. Forward validation therefore requires

## 254 PDF p. 10: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p10:254:c34939f20dd8)
∃ρ∈ R

## 255 PDF p. 10: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p10:255:8cbce11bcbc2)
i,k,∃θ ρ∈Θ i,ρ∶C ρ(vi,v′

## 256 PDF p. 10: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p10:256:e041e40fd65d)
i,θρ)=1,(12)

## 257 PDF p. 10: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p10:257:90477fadf340)
whereC ρ is the function defined in Section 3.2.4. The can-

## 258 PDF p. 10: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p10:258:1bc706ac351f)
didate is rejected when no primitive inR i,k has a satisfying parameter assignment. This check identifies whether the candidate event is supported. A rejection is symbolic when an intended condition is unsupported or whenvi violates

## 259 PDF p. 10: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p10:259:1e8bdbbc146b)
the preconditionŝVρ. An intended condition is unsupported

## 260 PDF p. 10: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p10:260:124284be3336)
when no primitive ofri supportsv ′ i or no transition ofGj

## 261 PDF p. 11: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p11:261:99aba0e5bc01)
Figure 6:Primitive composition for recovery events. (1) The RA

## 262 PDF p. 11: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p11:262:a67846110552)
constructsthecontextfortherecoveryeventreceivedfromthePA. (2) The LLM retrieves relevant information, primitives, and func- tions from the knowledge base. (3) The retrieved informa- tion supports construction of the primitive compositionPCk. (4) The RA checks the resulting programs. supportsv ′ j. For example, symbolic rejections include a machineri askedtoloadapart,wherenoprimitivesupports v′ i; a robotr i placing a part into a machiner j already holding one, where no transition ofGj supportsv ′ j; and a

## 263 PDF p. 11: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p11:263:a9778b266a20)
robotr i picking with a failed gripper, wherevi violates ̂Vρ.

## 264 PDF p. 11: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p11:264:390d3f09689a)
A rejection is physical when noθρ satisfies the execution

## 265 PDF p. 11: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p11:265:6e668fd10753)
constraints ̂Θi,ρ(vi,v′

## 266 PDF p. 11: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p11:266:0e67e96f1833)
i).Forexample,arobotr ipickingapart

## 267 PDF p. 11: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p11:267:9997fb035ca0)
outside the reach ofri is a physical rejection, where noθρ

## 268 PDF p. 11: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p11:268:7c1b4bb47d82)
satisfies ̂Θi,ρ(vi,v′

## 269 PDF p. 11: 5.1.1. Feasibility Validation (e47fc71c4c726f91:p11:269:398bd6818157)
i).

## 270 PDF p. 11: 5.1.2. Safety Validation (e47fc71c4c726f91:p11:270:d621e2870d4d)
5.1.2. Safety Validation While recovery task synthesis generates actions to re- store a path to task completion, these actions can introduce unsafe interactions with normal tasks and other recovery tasks. For example, a proposed recovery event can lead the system to an unsafe state by violating mutual-exclusion requirements or precedence constraints. The CCA therefore evaluates each proposed event against the LTLf specifica-

## 271 PDF p. 11: 5.1.2. Safety Validation (e47fc71c4c726f91:p11:271:06d1b3fde274)
tions inΦusing their corresponding DFAφ. This evalua-

## 272 PDF p. 11: 5.1.2. Safety Validation (e47fc71c4c726f91:p11:272:da17e82c5abb)
tion and the nonblocking check are the safety validation of

## 273 PDF p. 11: 5.1.2. Safety Validation (e47fc71c4c726f91:p11:273:74d96d5af60f)
the CCA in the second section of Figure 5.

## 274 PDF p. 11: 5.1.2. Safety Validation (e47fc71c4c726f91:p11:274:2b7810c7babb)
For each candidateeR k, the CCA evaluates the proposed effects using the projected resource and product conditions. The projected successorx R k incorporates the candidate’s effects. The CCA deterministically evaluatesl(xR k)from these conditions, extending the proposition trace as

## 275 PDF p. 11: 5.1.2. Safety Validation (e47fc71c4c726f91:p11:275:87e931fe67ea)
π(sFsR

## 276 PDF p. 11: 5.1.2. Safety Validation (e47fc71c4c726f91:p11:276:a59061e45ff5)
k−1eR

## 277 PDF p. 11: 5.1.2. Safety Validation (e47fc71c4c726f91:p11:277:65b88a78911e)
k)=π(s FsR

## 278 PDF p. 11: 5.1.2. Safety Validation (e47fc71c4c726f91:p11:278:f60cec09f073)
k−1)l(xR k).(13) The resulting label advances each applicable DFA mon-

## 279 PDF p. 11: 5.1.2. Safety Validation (e47fc71c4c726f91:p11:279:c2caffc7a4bf)
itor from the state reached after processingπ(s FsR

## 280 PDF p. 11: 5.1.2. Safety Validation (e47fc71c4c726f91:p11:280:fe297adfc7ea)
k−1). The CCA checks whether an accepting state remains reach- able from each updated monitor state. If this condition fails for any applicable specification, the candidate is rejected. For rejected candidates, the CCA returns the corresponding requirement and projected conditions as feedback for revi- sion. At the end of the recovery string, the CCA checks the nonblockingconditioninEq.6.Astringendinginablocking state is rejected, and the CCA returns the tasks that cannot be completed as feedback.

## 281 PDF p. 11: 5.2. Primitive Composition (e47fc71c4c726f91:p11:281:1291345c7e8a)
5.2. Primitive Composition Primitivecompositiontranslatesvalidatedrecoveryevents into executable routines for the assigned resources. Primi- tives specify local execution conditions and effects but do notencodethetask-specificdependenciesneededtoachieve a recovery outcome. The RA can use an LLM to determine primitive ordering and parameter assignments from the recovery context [32, 54].

## 282 PDF p. 11: 5.2. Primitive Composition (e47fc71c4c726f91:p11:282:f1dfb384da1f)
As depicted in the first section of Figure 6, the RA

## 283 PDF p. 11: 5.2. Primitive Composition (e47fc71c4c726f91:p11:283:63ebcc51428b)
constructsthecontextforeache R k usingitsstartconditionv i, intendedendconditionv ′ i,andrelevantproductinformation. In the second section, the LLM dynamically retrieves the relevant part and resource states, primitives, and predefined function decompositions fromthrough lookups. Using this information, the RA constructsPCk by selecting and orderingprimitivesfrom i andgroundingtheirparameters. The third section shows the result of primitive composition. The RA then checks the generated composition’s struc- ture,parameterbindings,anddeclaredprimitivesagainstthe projected resource conditions. The RA also checks through motion planning whether each program can be carried out.

## 284 PDF p. 11: 5.2. Primitive Composition (e47fc71c4c726f91:p11:284:eb6c6eacce22)
These are the two checks of the fourth section of Figure 6.

## 285 PDF p. 11: 5.2. Primitive Composition (e47fc71c4c726f91:p11:285:ff01c07c92ca)
The composition is required to achieve the intended condi-

## 286 PDF p. 11: 5.2. Primitive Composition (e47fc71c4c726f91:p11:286:ed202b852132)
tion according to Eq. 7. A refused composition returns to

## 287 PDF p. 11: 5.2. Primitive Composition (e47fc71c4c726f91:p11:287:724c46d9cf76)
theLLMwiththefindingforrevision.Theresultingprogram thus provides the executable behavior needed for recovery.

## 288 PDF p. 11: 5.3. Safety Monitoring (e47fc71c4c726f91:p11:288:c3928cd20496)
5.3. Safety Monitoring Primitivecompositionspecifieshoweachrecoveryevent is executed by its assigned resource. Although the resulting composedprogrammayachievetheintendedrecoverystate, its motion and intermediate state changes can introduce unsafe interactions with normal tasks and other recovery tasks. Therefore, the CCA monitors the projected recovery behaviorwiththesafetyspecifications.Thisprocessconsists of constructing the safety monitor and parallel composition

## 289 PDF p. 11: 5.3. Safety Monitoring (e47fc71c4c726f91:p11:289:2e0b780f8147)
for safety monitoring, as illustrated in Figure 7.

## 290 PDF p. 11: 5.3.1. Safety Monitor Construction (e47fc71c4c726f91:p11:290:f367ebc5656a)
5.3.1. Safety Monitor Construction Recovery events introduce behavior beyond the prede- finedplantG.Tomonitorthisbehavior,theCCAdetermines how the conditions produced by the generated primitive

## 291 PDF p. 11: 5.3.1. Safety Monitor Construction (e47fc71c4c726f91:p11:291:2fac578d4000)
compositionsaffecttheactivesafetyspecificationsΦ.These

## 292 PDF p. 12: 5.3.1. Safety Monitor Construction (e47fc71c4c726f91:p12:292:bf8036f61936)
Figure 7:Safety monitoring of generated recovery behaviors. (1)

## 293 PDF p. 12: 5.3.1. Safety Monitor Construction (e47fc71c4c726f91:p12:293:e57d7d45d5b6)
Safety specifications are compiled into monitors, while predefined APs connect the projected primitive behaviors to the monitored conditions. (2) Parallel composition evaluates interactions among recovery and normal tasks. conditionscanincludechangesinresourceoccupancy,prod- uctstates,andotherAPsrelevanttointeractionswithongo- ing tasks. Safety monitor construction for recovery events therefore connects the projected behavior ofPC k to the

## 294 PDF p. 12: 5.3.1. Safety Monitor Construction (e47fc71c4c726f91:p12:294:e5b46d430ef9)
specification automata φ. This connection allows newly

## 295 PDF p. 12: 5.3.1. Safety Monitor Construction (e47fc71c4c726f91:p12:295:46b31d7670c0)
introduced recovery behavior to be monitored. Toapplytheexistingsafetyspecificationstoagenerated recoveryevent,theCCAusesphysicalevidenceprovidedby the RA. The CCA relates the conditions described by this evidencetopredefinedatomicpropositions.Thisestablishes the connection between the recovery event’s behavior and

## 296 PDF p. 12: 5.3.1. Safety Monitor Construction (e47fc71c4c726f91:p12:296:c29b647d979b)
the safety automataφ. The automata use the DFA repre-

## 297 PDF p. 12: 5.3.1. Safety Monitor Construction (e47fc71c4c726f91:p12:297:ebb6bf9c54fa)
sentation introduced in Section 3.2.4. For example, the first

## 298 PDF p. 12: 5.3.1. Safety Monitor Construction (e47fc71c4c726f91:p12:298:7ac9f77fb3ce)
section of Figure 7 illustrates the mutual-exclusion require-

## 299 PDF p. 12: 5.3.1. Safety Monitor Construction (e47fc71c4c726f91:p12:299:2bf25e8a07df)
mentSAFE_2.Thepropositionap001representsoccupancyof theassemblystationbyr 1.Thepropositionap002represents occupancy byr2. The assembly station region is defined by numerical bounds. The physical evidence includes motion trajectories and the geometry of robot components and car- riedparts.Theresourcemodelprojectstheiroccupiedspace in the same coordinate frame as the region. The CCA uses these projections to relate each recovery event’s modeled behavior to the predefined atomic propositions.

## 300 PDF p. 12: 5.3.2. Parallel Composition for Safety Monitoring (e47fc71c4c726f91:p12:300:e813074bb22f)
5.3.2. Parallel Composition for Safety Monitoring Recovery events can use the same resources as ongoing tasks or depend on conditions established by other tasks. Verificationcostincreaseswiththejointstatespace[33].To reduce the search, the CCA builds a local parallel composi- tion (Definition 2) from the current system state. The local modelcoverstheproposedrecoveryalternatives,theremain- ingstepsofrunningtasks,andthemodeledstepsneededfor completion. The resources and products involved in these stepsareincludedtoaccountfortheirinteractions.Thecom- positionpairsplantstateswithmonitorstates.Eachmonitor starts from the state reached after processing the execution history through the fault,sF. The CCA then advances the monitor from the previously accepted recovery prefixsR k−1. For each new projected transition, the CCA evaluates the predefinedAPs and checks whether the monitor reaches a violation state. For example,SAFE_2specifiesG¬(ap001∧ap002). The

## 301 PDF p. 12: 5.3.2. Parallel Composition for Safety Monitoring (e47fc71c4c726f91:p12:301:923d348eb4ed)
second section of Figure 7 showsr2 initially occupying

## 302 PDF p. 12: 5.3.2. Parallel Composition for Safety Monitoring (e47fc71c4c726f91:p12:302:492ec1bd739c)
the assembly station. Entry byr 1 beforer 2 exits would make both propositions true and reach the violation state qd.TheCCAthereforeblocksthestartoftherecoveryevent causingthisentry.Whenr 2 exitsbeforer 1 enters,therobots do not occupy the assembly station simultaneously. This ordering satisfiesSAFE_2. The CCA allows the start later when safety checks pass.

## 303 PDF p. 12: 5.3.3. Illustrative Recovery Example (e47fc71c4c726f91:p12:303:1a6a2ba23e13)
5.3.3. Illustrative Recovery Example

## 304 PDF p. 12: 5.3.3. Illustrative Recovery Example (e47fc71c4c726f91:p12:304:0e968d1e0abf)
The recovery example illustrated in Figure 8 demon-

## 305 PDF p. 12: 5.3.3. Illustrative Recovery Example (e47fc71c4c726f91:p12:305:ab2eda1fb767)
strates how the proposed framework resolves the deadlock introduced in Section 3.2.6 for the two-robot assembly sta-

## 306 PDF p. 12: 5.3.3. Illustrative Recovery Example (e47fc71c4c726f91:p12:306:ddf1a80ac35e)
tion. In the post-fault statexF = (xF,r1,x2,r2), the nominal

## 307 PDF p. 12: 5.3.3. Illustrative Recovery Example (e47fc71c4c726f91:p12:307:9792c276dc39)
model provides no transition for robotr1 to continue its task.SAFE 1 also blocksr2 from placingP2 because the placement ofP 1 remains incomplete. The fault detection

## 308 PDF p. 12: 5.3.3. Illustrative Recovery Example (e47fc71c4c726f91:p12:308:c995911b7e50)
initiates the recovery workflow in Figure 3(b).

## 309 PDF p. 12: 5.3.3. Illustrative Recovery Example (e47fc71c4c726f91:p12:309:99f8fed0a199)
FollowingtherecoverytasksynthesisinFigure5,thePA generates recovery events using the observed conditions, remaining requirements, and available capabilities in. Evente R 1,r1 returnsr 1 tox 0,r1, while eventseR 2,r2 ,...,e R 5,r2 connectr 2 through additional recovery states tox1,r2. Each candidate extends the accepted recovery prefix only after passing the RA’s feasibility checks and the CCA’s safety checks. The RA then constructs primitive compositions for

## 310 PDF p. 12: 5.3.3. Illustrative Recovery Example (e47fc71c4c726f91:p12:310:5617c7aeac68)
the accepted recovery events, following Figure 6. As shown

## 311 PDF p. 12: 5.3.3. Illustrative Recovery Example (e47fc71c4c726f91:p12:311:e111a56ad3a9)
in Figure 7, the CCA maps their projected behavior to

## 312 PDF p. 12: 5.3.3. Illustrative Recovery Example (e47fc71c4c726f91:p12:312:3834752344d5)
predefined atomic propositions and evaluates interactions with nominal tasks. For example,SAFE2 blockse 3,r1 at (x2,r1,xeR 4,r2 )becauser 2 occupies the shared assembly area. AftereR 5,r2 movesr2 tox1,r2,r1 canenterthearea.Thegreen

## 313 PDF p. 12: 5.3.3. Illustrative Recovery Example (e47fc71c4c726f91:p12:313:5413268f6514)
path in Figure 8 shows a safe sequence combining recovery

## 314 PDF p. 12: 5.3.3. Illustrative Recovery Example (e47fc71c4c726f91:p12:314:b2f712478ad6)
and nominal events. Robotr1 completes its placement and returns tox0,r1 beforer 2 placesP 2. Although(x0,r1,x2,r2) also occurs earlier in the path, the monitor states record that P1 has been placed, allowingr2 to proceed.

## 315 PDF p. 12: 6. Case Studies (e47fc71c4c726f91:p12:315:d221b522180d)
6. Case Studies The case studies evaluate whether the proposed neuro- symbolicframeworkcangeneraterecoverybehaviorbeyond what the predefined plant model allows. The evaluation

## 316 PDF p. 13: 6. Case Studies (e47fc71c4c726f91:p13:316:3548d57d4816)
Figure8:Jointbehaviorofr 1 andr 2,incorporatinggeneratedrecoveryeventsandstatesofanassemblystation.Recoverybeginsfromthe

## 317 PDF p. 13: 6. Case Studies (e47fc71c4c726f91:p13:317:5cc014b7b4c9)
post-fault deadlock(xF,r1,x2,r2). Orange borders and arrows are generated recovery states and events. Green boxes lead to a safe sequence combining recovery and nominal events to resume task execution. Gray states and transitions indicate behaviors blocked by safety rules SAFE 1 andSAFE 2.

## 318 PDF p. 13: 6. Case Studies (e47fc71c4c726f91:p13:318:f7b6a62f57f5)
Table 2

## 319 PDF p. 13: 6. Case Studies (e47fc71c4c726f91:p13:319:0de66fc071b3)
Execution primitives available to resources in the case studies. Resource Primitives ur5e-1tour5e-4 detect_parts,compute_pick_targets, compute_place_targets,move_to_named_pose, move_cartesian,move_relative,grasp_part, release_part KMRdetect_parts,compute_pick_targets, compute_place_targets,move_to_named_pose, move_cartesian,move_relative,grasp_part, release_part,move_base M1, M2select_program,start_job,pause_job,resume_job, stop_job Conveyor,Bufferdetect_parts,compute_transport_targets, move_relative covers recovery task synthesis and primitive composition. Weassessthefeasibilityandsafetyofthegeneratedrecovery behaviors.Wealsoevaluatewhethertheyenablethecontin- uation of remaining tasks.

## 320 PDF p. 13: 6.1. Case Study Setup (e47fc71c4c726f91:p13:320:2d02e79d0d0f)
6.1. Case Study Setup

## 321 PDF p. 13: 6.1. Case Study Setup (e47fc71c4c726f91:p13:321:b72e6790e9ce)
Figure 9(a) shows the manufacturing cell and the nom-

## 322 PDF p. 13: 6.1. Case Study Setup (e47fc71c4c726f91:p13:322:34c3723d3c2c)
inal workflow. This cell is designed as a simulation testbed in Gazebo for recovery evaluation [18]. This cell includes transport,machining,andassembly.Thissetuptestswhether the framework can synthesize recovery across heteroge- neous resources and various tasks. For transport, we use a KUKA KMR iiwa mobile manipulator [25] and a simulated beltconveyor.FourUR5erobots[57]aredesignatedUR5e-1 through UR5e-4. M1 and M2 are simplified CNC stations. The cell also includes Storage, a four-zone buffer, a sim- plified printer, and Exit. The assembly task uses selected components from NIST Assembly Task Board 1 [17]. The targetAssemblyBoardcontainsfoursquarepegs,fourround pegs, and three preprinted gears.

## 323 PDF p. 13: 6.1. Case Study Setup (e47fc71c4c726f91:p13:323:48da95b5b420)
Figure9(b)showsthenominalproductflow.KMRdeliv-

## 324 PDF p. 13: 6.1. Case Study Setup (e47fc71c4c726f91:p13:324:7a88bd94b2c5)
ers raw materials to M1 and M2 for machining into square and round pegs, respectively. Robots UR5e-1 and UR5e-2 unloadtheprocessedpegsontotheConveyor.Theconveyor transfersthemtotheBuffer.RobotUR5e-3retrievesthepegs fromtheBufferandassemblesthemintotheassemblyboard. Robot UR5e-4 retrieves the printed gears from the printer andassemblesthemintothesameboard.Oncetheassembly process is finished, UR5e-3 transfers the assembled product to the exit station. As discussed in Section 3.2.2, the available primitives

## 325 PDF p. 13: 6.1. Case Study Setup (e47fc71c4c726f91:p13:325:7698576fd1a3)
of each resource form the seti. Table 2 lists these ex-

## 326 PDF p. 13: 6.1. Case Study Setup (e47fc71c4c726f91:p13:326:069301f4915e)
ecution primitives for the manufacturing cell. They were selected to support transport, machining, and assembly through reusable resource operations. Predefined compo- sitions realize the nominal task events in the plant model. During recovery, the RAs bind parameters and order these primitivestorealizegeneratedrecoveryevents.Eachcompo- sitionPC k must transform the current conditionvi into the requiredsuccessorconditionv ′ i whilesatisfyingtheresource execution constraints. Following the safety requirements introduced in Sec-

## 327 PDF p. 13: 6.1. Case Study Setup (e47fc71c4c726f91:p13:327:30c6c2e82563)
tion 3.2.4, Table 3 summarizes the LTLf specificationsΦ

## 328 PDF p. 13: 6.1. Case Study Setup (e47fc71c4c726f91:p13:328:d4899396d94b)
used in the manufacturing cell. Each atomic propositionai

## 329 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:329:21642a5de7cb)
Figure 9:Manufacturing cell and nominal workflow used in the case studies. (a) Cell layout and resource locations. (b) Product flow for

## 330 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:330:dfd324e55066)
assemblinganassemblyboardfromfoursquarepegs,fourroundpegs,andthreeprintedgears.Numberedmarkersindicatethefourfailure

## 331 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:331:98226d739fd8)
scenarios: (1) conveyor breakdown, (2) part slippage, (3) UR5e-1 breakdown, and (4) M1 machine breakdown.

## 332 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:332:2ee889ca18c8)
Table 3

## 333 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:333:927be7aefaa5)
Safety specificationsΦ(Eq. 8) in the case studies.

## 334 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:334:1c58e80c2db1)
No. LTL f formula Description

## 335 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:335:b186c4d2aaca)
φ1 G¬(a1∧a2), where

## 336 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:336:3a96096a2692)
a1 =any(r,B),a 2 =any(r ′,B)

## 337 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:337:3b6be37edfdf)
At most one resource occupiesB.

## 338 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:338:b2e5ab5af470)
φ2 G¬((a1 ∨a 2 ∨a 3)∧(a 4 ∨a 5 ∨a 6)),

## 339 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:339:b48111c10c65)
where

## 340 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:340:410bf1063c56)
ai =any(r,A i),a i+3 =any(r ′,Ai)

## 341 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:341:461bea9177eb)
At most one resource occupies M1’s combined access and workholding ar- easA 1–A3.

## 342 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:342:107ffac28eeb)
φ3 G¬((a1 ∨a 2 ∨a 3)∧(a 4 ∨a 5 ∨a 6)),

## 343 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:343:b48111c10c65)
where

## 344 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:344:410bf1063c56)
ai =any(r,A i),a i+3 =any(r ′,Ai)

## 345 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:345:e3f1b93928d7)
At most one resource occupies M2’s combined access and workholding ar- easA 1–A3.

## 346 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:346:8bdadaa0333f)
φ4 (¬a1 U(a2∧¬a1))∨G¬a 1, where

## 347 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:347:9f9b765811fb)
a1 =part_region_entry(p,B)

## 348 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:348:edd94bd7b008)
a2 =processCompleted(p,trim,v p)

## 349 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:349:4f137017cdc2)
Each pegpentersBonly after its trim yields the required resultvp (square or circle).

## 350 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:350:93b3504bfd22)
φ5 (¬a1 U(a2∧¬a1))∨G¬a 1, where

## 351 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:351:358d7e17924c)
a1 =processCompleted(p,assembly,t p)

## 352 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:352:89a7951b8d48)
a2 =processCompleted(q,assembly,t q)

## 353 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:353:96253413e7db)
The 4mm square pegpcompletes as- semblyonlyafterthesmallgearqcom- pletes assembly.

## 354 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:354:2f4e417649a3)
φ6 (¬a1 U(a2∧¬a1))∨G¬a 1, where

## 355 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:355:358d7e17924c)
a1 =processCompleted(p,assembly,t p)

## 356 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:356:89a7951b8d48)
a2 =processCompleted(q,assembly,t q)

## 357 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:357:e0c1b6714884)
The 4mm round pegpcompletes as- semblyonlyafterthe4mmsquarepeg qcompletes assembly.

## 358 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:358:163adc812e31)
φ7 (¬a1 U(a2∧¬a1))∨G¬a 1, where

## 359 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:359:61ab38f892f7)
a1 =processCompleted(p,trim,circle)

## 360 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:360:e78ffcefafc2)
a2 =processCompleted(q,trim,square)

## 361 PDF p. 14: 6.1. Case Study Setup (e47fc71c4c726f91:p14:361:fc142f0af2f9)
The4mmroundpegpfinishesitstrim only after the 4mm square pegqfin- ishes its trim. describes a resource occupying an area, a part entering an area, or a part completing a process. These specifications were selected to capture the physical access restrictions and precedence relationships that must remain when recovery events are generated outside the nominal workflow. Gener- atedrecoveryeventsarecheckedthroughCCAagainstthese specifications. Specifically, they enforce mutual exclusion in the assembly board areaB, the combined access and workholding areas of each machining station, M1 and M2. They also enforce precedence relationships among the parts during trimming and assembly.

## 362 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:362:1125cbf3f290)
6.2. Failure Scenarios and Recovery Behaviors The four failure scenarios interrupt different parts and

## 363 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:363:be7d71b60d2c)
resources of the nominal workflow shown in Figure 9. All

## 364 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:364:c2e226720885)
fourareunexpectedfaultsthatthesystemhasnotseenbefore (Section3.2.3),undertheassumptionsinSection3.2.5.The nominal behavior of the system does not provide a path to task completion from its post-fault state. The selected prompt inputs and outputs for recovery task synthesis and primitive composition are presented in Appendix A and Appendix B of the supplementary material, respectively,

## 365 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:365:2f539519fe04)
using the part slippage scenario. Figure 10 shows the re-

## 366 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:366:ee42d312cca0)
coveryoutlineselectedfromtheproposedframeworkforthe conveyorbreakdownscenario.AppendixCliststheoutlines

## 367 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:367:2442a400f029)
Figure10:Recoveryoutlinefortheconveyorbreakdownscenario.

## 368 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:368:219d9277f611)
Recovery events appear in the lanes of their assigned resources, with blue boxes showing successor conditions. Numbering and solid arrows indicate recovery synthesis order. for all four scenarios. For each scenario, we identify the failure point and explain why the nominal workflow cannot continue. We then describe how the available capabilities and recovery requirements guide the recovery. Conveyor BreakdownAfter picking the finished square peg from M1, UR5e-1 cannot complete its transfer because

## 369 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:369:5a94817bd287)
the conveyor stops before the peg is released. In Figure 10,

## 370 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:370:0466b12bbd40)
the KUKA KMR provides an alternative transport between the machining and assembly areas. The M1 staging tray supportsthehandoffbyallowingUR5e-1toreleasethepeg.

## 371 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:371:fecffd88c831)
φ2requiresUR5e-1toretracttohomebeforetheKMRpicks

## 372 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:372:5c832779eb83)
the peg. Delivering pegs to the buffer is not part of the KMR’s nominal model. Therefore, the framework proposes a KMR base pose near the buffer for this new delivery task. The recovery reconnects the peg to the remaining nominal workflow. Part SlippageThe small gear slips from UR5e-4 while

## 373 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:373:4250198da21e)
being lowered toward its assembly target.φ5 requires the

## 374 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:374:214a80e5562f)
small gear to complete assembly before the 4mm square peg. Since the slipped gear blocks the next task, the process results in a deadlock state. The gear lies outside UR5e-4’s reach but is reachable by UR5e-3. The framework therefore reassigns gear recovery to UR5e-3. Since UR5e-3 already holds the 4mm square peg, it temporarily places the peg in

## 375 PDF p. 14: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p14:375:0e151cb25b70)
the buffer.φ1 requires UR5e-4 to retract back to home pose

## 376 PDF p. 15: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p15:376:e5950cdf4e6d)
Table 4

## 377 PDF p. 15: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p15:377:b486c4aeb8ab)
Experimentalsetup:(a)comparedmethods;(b)outlinegeneration, where outline-level generation proposes the whole outline at once andevent-levelgenerationoneeventperturn;(c)primitivecompo- sition of passed event-level outlines, one event at a time. (a) Compared methods Method Safety rules Validation Baseline Not given None Informed baseline In the prompt None Neuro-symbolic framework (proposed) Not given RA and CCA (b) Outline generation Parameter Value Generation Outline-level (OL) and event-level (EL) Failure scenarios Conveyor breakdown, Part slippage, UR5e-1 robot break- down, M1 machine breakdown

## 378 PDF p. 15: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p15:378:a355b29b2971)
Safety specificationsφ 1–φ7 (Table 3)

## 379 PDF p. 15: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p15:379:d946d08ced1d)
Outline LLMs Claude Opus 5.5, GPT-6.1 Sol, GPT-6.1 Terra Attempts 10 per method, level and scenario, for each LLM Maximum turns 40 per attempt (c) Primitive composition Parameter Value Outlines composed 3 event-level framework outlines per LLM and scenario Composing LLMs Claude Opus 5.5, GPT-6.1 Sol, GPT-6.1 Terra Composition checks Primitive effects and motion planning Maximum turns 80 per composition andcleartheboardarea.UR5e-3thenretrievesthegearand completes the assembly. Retrieving the square peg from the buffer restores the nominal assembly task. Robot BreakdownUR5e-1’s gripper fails after the robot reachesintoM1butbeforeitgraspsthesquarepeg.Thepeg still remains in M1, while the robot’s arm is operational.

## 380 PDF p. 15: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p15:380:b95d6e1e3656)
φ2 requires the robot to clear M1’s areas before another

## 381 PDF p. 15: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p15:381:db6d8a4d8528)
resource can enter. The recovery therefore uses the robot’s remainingmovementcapabilitytoretracttohomepose.The framework then assigns the KMR to retrieve the square peg from M1 and deliver it to the conveyor in place of UR5e-1. Thisalternativeassignmentreconnectsthesquarepegtothe nominal workflow. Machine BreakdownMachine M1 fails while trimming the square peg when machine M2 is still processing the

## 382 PDF p. 15: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p15:382:854400dfcb35)
round peg.φ7 requires the square trim to finish before the

## 383 PDF p. 15: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p15:383:e843d0bf7acf)
round trim. The recovery therefore pauses M2’s round-peg job. UR5e-2 then temporarily unloads the round peg to the

## 384 PDF p. 15: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p15:384:54d09cad6d2c)
M2 staging tray.φ4 requires the square peg to complete

## 385 PDF p. 15: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p15:385:30d94e8ffeb3)
its trim before entering the board area, so its remaining processing cannot be skipped. The framework uses M2’s available square program and assigns the KMR to carry the squarepegfromM1toM2.Duringthepartexchange,access

## 386 PDF p. 15: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p15:386:0e3b85c17250)
toM2mustremainunderφ 3.AfterM2completesthesquare

## 387 PDF p. 15: 6.2. Failure Scenarios and Recovery Behaviors (e47fc71c4c726f91:p15:387:eeeeccc64dcf)
trim, UR5e-2 transfers the square peg to the conveyor and reloads the round peg to resume its program. This sequence preservestherequiredtrimorderwhilesatisfyingthemutual exclusion requirement.

## 388 PDF p. 15: 6.3. Evaluation and Analysis (e47fc71c4c726f91:p15:388:5af650431666)
6.3. Evaluation and Analysis The evaluation examines the manufacturing cell and safetyspecifications describedin Section6.1 andthe failure scenarios illustrated in Section 6.2. We assess how consis- tently the generated recovery outlines satisfy the feasibility, safety,andtask-completionrequirementsformulatedinSec- tion 3.2.

## 389 PDF p. 15: 6.3. Evaluation and Analysis (e47fc71c4c726f91:p15:389:cd5b51c28115)
Table 4(a) defines the three compared methods. The

## 390 PDF p. 15: 6.3. Evaluation and Analysis (e47fc71c4c726f91:p15:390:98ea5e93da2f)
baseline establishes recovery-generation performance with- out supplied safety rules or validation. The informed base- linereceivesthesafetyrulesinitspromptwithoutvalidation. Comparing these two methods examines whether supplying thesafetyrequirementsaloneimprovesrecoverygeneration. Theproposedneuro-symbolicframeworkfollowsthegener- ation and validation process using RA and CCA described in Section 5. The safety rules are omitted from its gener- ation prompt to examine whether symbolic validation and feedback can guide recovery generation and block unsafe behaviorswithoutsupplyingtheserequirementstotheLLM.

## 391 PDF p. 15: 6.3. Evaluation and Analysis (e47fc71c4c726f91:p15:391:05e58747de9d)
The generation levels in Table 4(b) compare Outline-

## 392 PDF p. 15: 6.3. Evaluation and Analysis (e47fc71c4c726f91:p15:392:fdf81749db21)
Level (OL) generation, which proposes the whole outline at once,andEvent-Level(EL)generation,whichproposesone event per turn. This comparison evaluates whether coordi- nating the complete sequence in one proposal or generating events through repeated interactions produces more reliable recovery.Wecomparesuccessrates,elapsedtime,totalinput and output tokens, and lookups to assess these settings. Applying the same scenarios, specifications, and 40-turn limit keeps the experimental conditions comparable across methods and generation levels. Claude Opus 5.5, GPT-6.1 Sol, and GPT-6.1 Terra (medium reasoning effort) provide threemodelchoicesforexaminingwhethertheobserveddif- ferences between methods remain consistent across LLMs.

## 393 PDF p. 15: 6.3. Evaluation and Analysis (e47fc71c4c726f91:p15:393:6a0c8806499b)
Table 4(c) defines the primitive composition stage. For

## 394 PDF p. 15: 6.3. Evaluation and Analysis (e47fc71c4c726f91:p15:394:2b20e3e47109)
each scenario and each LLM, we selected the three passed event-level framework outlines with the fewest events. In total, we selected 36 outlines, nine per scenario and twelve per LLM. The LLM that generated each outline also per- formed its primitive composition. Each event’s RA checks its program against the primitives’ declared effects and by motionplanninginthecellrecordedatthefailure.Wereport the compositions passed, the programs refused, lookups, elapsed time, and tokens.

## 395 PDF p. 15: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p15:395:e4119c733e4d)
6.3.1. Recovery Task Synthesis Results As formulated in Section 3.2, a recovery task must restore a path from the post-fault state to a state where nominal events can complete the remaining tasks. Each recoveryeventisthereforecheckedforsafetyandfeasibility

## 396 PDF p. 15: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p15:396:a56a00adb80f)
requirements, defined in Section 3.2.4. Figure 11 reports

## 397 PDF p. 15: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p15:397:4256ea30bc2c)
the outcome of the 720 recovery task synthesis attempts, groupedbymethodwithineachfailurescenario.Anattempt passed when its task outline satisfied all requirements. Re- covery task outlines that failed a check were labeled by the firstfailedcheck:infeasible:symbolicorinfeasible:physical (RA), andunsafeorblocking(CCA). The symbolic and

## 398 PDF p. 16: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p16:398:fd3c8d7e05c4)
Figure 11:Outcome of each attempt by method and failure scenario: (a) Conveyor breakdown, (b) Part slippage, (c) UR5e-1 robot

## 399 PDF p. 16: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p16:399:8d0aba941600)
breakdown, (d) M1 machine breakdown. Each bar shows 30 attempts (three LLMs×10 runs). Only the framework is checked during generation; after generation, every outline is checked with RA and CCA. The median tokens, time and lookups per attempt are shown on the right. physical labels correspond to the rejections defined in Sec- tion 5.1.1, and the unsafe and blocking labels to the CCA’s safety and nonblocking checks in Section 5.1.2. Blocking indicates that every event is safe and feasible, but the re- maining tasks cannot be completed.No outline established coversattemptsthatdidnotconvergetoacompleterecovery task outline. Under these criteria, the baseline passed only 10 of 240 attempts (4%). The baseline produced unsafe outlines

## 400 PDF p. 16: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p16:400:995258c85876)
in 144 attempts (60%). A further 36 attempts (15%) were

## 401 PDF p. 16: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p16:401:05bf4710efd7)
infeasible, and 34 (14%) were blocking. These results show what the LLM proposes when it neither knows the safety specifications nor receives feedback. Most of its outlines cannotbeexecutedsafely.Providingthesafetyspecifications inthepromptincreasedthepassrateoftheinformedbaseline to 70 of 240 attempts (29%) and reduced unsafe outcomes to 30 attempts (12.5%). However, the specifications did not guarantee safety. All 30 remaining unsafe outlines still violated the mutual exclusion constraints. Beyond safety, feasibility and task completion remained issues, with 63 attempts (26%) infeasible and 58 (24%) blocking. Although most of the needed information was in, the LLM often failed to derive a feasible outline that reconnected to the remaining tasks. Physical constraints also caused 12 of the informed baseline’s failures. In each, a proposed motion would collide with a station. Thus, unlike the stated safety rules, feasibility often has to be inferred or calculated from the facts. The neuro-symbolic framework addressed these challenges by using validation feedback to guide revisions during synthesis. As described in Section 5.1, the RA eval- uated whether the assigned resources could support the proposed events, while the CCA checked safety and task continuation. When a proposal failed, the checks returned the violation details and conditions, allowing the LLM to revise the proposed events. With this generation and vali-

## 402 PDF p. 16: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p16:402:7e0228dd0820)
dation process, the framework produced passing outlines in 230 of 240 attempts (95.8%). The remaining ten attempts ended without a complete recovery task outline. Although theRAsprovidedfeedbackonrefusedproposals(e.g.,KMR motions that failed feasibility validation), the LLM could not propose an acceptable event that passed all checks. These outcomes illustrate the framework’s limitation de- pending on the LLM’s reasoning capability to use feedback to find an alternative recovery. Despite occasional failures to converge, the framework improved its effectiveness in generatingpassingrecoverytaskoutlineswhileconsistently blocking proposals that failed validations. The effect of generation level varied across methods. Moving from OL to EL reduced the number of passing

## 403 PDF p. 16: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p16:403:486b126fb320)
outlines from 9 to 1 for the baseline and from 41 to 29 for

## 404 PDF p. 16: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p16:404:b50741dd4b46)
the informed baseline. For the neuro-symbolic framework, thecountslightlyincreasedfrom112to118.Generatingone

## 405 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:405:d238a9669d80)
Table 5

## 406 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:406:3ad7c48f88c0)
Primitive composition of event-level framework outlines, the three with the fewest events per LLM and scenario: (a) by failure scenario, across the three LLMs (9 outlines per scenario); (b) by LLM, across the four failure scenarios (12 outlines per LLM); 36 in total. (a) By failure scenario Composed (%) Median per outline Failure scenario Outlines Events Events Lookups Refused Tokens (k) Time (min)

## 407 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:407:6cb7ae15f774)
Conveyor breakdown 89 98 8 62 0 135 11.4

## 408 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:408:013fbd133b09)
Part slippage 78 84 5 57 4 377 12.9

## 409 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:409:390514fa18c7)
UR5e-1 robot breakdown 67 77 6 56 1 171 14.1

## 410 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:410:a0618894e885)
M1 machine breakdown 78 81 16 138 4 446 40.1

## 411 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:411:5c5ab5ef3a06)
All 78 85 7 60 2 277 14.8

## 412 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:412:d4e31226222e)
(b) By LLM Composed (%) Median per outline LLM (medium effort) Outlines Events Events Lookups Refused Tokens (k) Time (min)

## 413 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:413:74bf6c5d2a2f)
Claude Opus 5.5 100 100 7 58 2 176 13.2

## 414 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:414:5500579db4fa)
GPT-6.1 Sol 100 100 7 61.5 1 296 15.2

## 415 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:415:ff489e3271aa)
GPT-6.1 Terra 33 56 7 61.5 2 445 15.9

## 416 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:416:5c5ab5ef3a06)
All 78 85 7 60 2 277 14.8

## 417 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:417:ed2405ddbed0)
event at a time therefore did not substantially improve the pass rate of any method. Generation at EL required more effort across all three methods. Median token use increased from30,000to90,000forthebaseline,40,000to109,000for

## 418 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:418:ff6bf8b7ec52)
the informed baseline, and from 78,000 to 176,000 for the

## 419 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:419:a69dfffe112a)
framework. The corresponding generation times increased

## 420 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:420:a1a81885e1c5)
from 1.0 to 2.1 minutes, from 1.1 to 2.8 minutes, and from

## 421 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:421:546f2bfab9d3)
3.6 to 5.6 minutes, respectively. Thus, OL is preferable in industrial settings where synthesis time and token use are crucial. The EL can be used when we let LLM focus on one event at a time, at a greater cost of effort. This can help in scenarios where outlines at OL are refused repeatedly. The framework improved pass rates for all three LLMs

## 422 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:422:ee24c03808a7)
at both generation levels (Figure 12(a)). Claude Opus 5.5

## 423 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:423:120c91c08f35)
passed all 40 attempts at each level, while GPT-6.1 Sol

## 424 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:424:af0948e7319e)
passed 39 of 40. GPT-6.1 Terra improved from 33 passing

## 425 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:425:5481c3685dd1)
attempts at OL to 39 at EL. All three LLMs still proposed events that required correction. During EL synthesis, the checksrejected30%,29%,and36%ofcandidateeventspro-

## 426 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:426:7944001a4898)
posed by Opus, Sol, and Terra, respectively (Figure 12(b)).

## 427 PDF p. 17: 6.3.1. Recovery Task Synthesis Results (e47fc71c4c726f91:p17:427:c9955eb96312)
Physicalfeasibilitychecksrejected25%ofTerra’sproposed events,comparedwith1%forOpusand10%forSol.Opus’s rejections were mostly in safety and symbolic feasibility, at 15% and 14%, respectively. Although Opus achieved the highest pass rate, Terra’s comparable performance at EL suggests that lower-cost models can also generate reliable recoverytaskoutlineswhentheyaresupportedbyvalidation and feedback.

## 428 PDF p. 17: 6.3.2. Primitive Composition Results (e47fc71c4c726f91:p17:428:3d9914689ad9)
6.3.2. Primitive Composition Results Primitivecompositionwasperformedonerecoveryevent at a time so that the assigned RA could validate each pro- gram before the next event (Section 5.2). We measured the percentageofoutlineswithalleventssuccessfullycomposed and the percentage of individual events with an accepted program across all outlines. As a result, the framework

## 429 PDF p. 17: 6.3.2. Primitive Composition Results (e47fc71c4c726f91:p17:429:8c56e70874d5)
Figure 12:Comparison of the three LLMs. (a) Share of attempts

## 430 PDF p. 17: 6.3.2. Primitive Composition Results (e47fc71c4c726f91:p17:430:e2a404c8522e)
that passed, by method, across all four failure scenarios (40 at- tempts per marker), with 95% confidence intervals. (b) Share of candidateeventsthateachcheckrejectedintheELneuro-symbolic framework. completed primitive composition for 28 of the 36 outlines

## 431 PDF p. 17: 6.3.2. Primitive Composition Results (e47fc71c4c726f91:p17:431:c21fdbe13cd7)
(78%) and for 85% of all events (Table 5(a)).

## 432 PDF p. 17: 6.3.2. Primitive Composition Results (e47fc71c4c726f91:p17:432:7cb91d1d7687)
Although longer recovery outlines contain more events, shorter outlines can still require more tokens and program revisions.Duringprimitivecomposition,theframeworkcar- ries recovery information including the assigned resource, the related nominal functions, and the available primitives

## 433 PDF p. 18: 6.3.2. Primitive Composition Results (e47fc71c4c726f91:p18:433:5adae00bca03)
as the LLM develops and revises the program. Token use thereforecandependonhowmuchrelevantcontexteachcall carries. For example, during the part slippage scenario, the framework had fewer events per outline than the conveyor breakdown scenario (a median of five versus eight). Both scenarios took a median of 23 LLM calls, but the part slippage scenario used more tokens per call (18,525 versus 7,389 at the median) and had more refused programs per outline (a median of four versus zero). The part slippage scenario thus used about three times as many tokens per outline(377,000versus135,000),despitefewerlookups(57 versus 62). While the three models achieved similar pass rates in recovery task synthesis, there were larger differences in the percentage of outlines successfully composed during primitive composition. Claude Opus 5.5 and GPT-6.1 Sol each fully composed all 12 of their selected outlines, while

## 434 PDF p. 18: 6.3.2. Primitive Composition Results (e47fc71c4c726f91:p18:434:60bc58d931a4)
GPT-6.1 Terra completed four of 12 (Table 5(b)). In recov-

## 435 PDF p. 18: 6.3.2. Primitive Composition Results (e47fc71c4c726f91:p18:435:86656eaff3f4)
ery task synthesis at EL, Terra passed 39 of 40 attempts, showing it could consistently propose a sequence that met therequirements.However,whenprimitivecompositionwas carried out for every event in the selected outline, Terra completed only an average of 56% of events per outline. Six of its eight incomplete compositions stopped at events outside the assigned resource’s nominal functions, where the model had to determine how to combine the available primitivesforanunfamiliartask.Thus,theseresultssuggest that models with stronger reasoning capabilities could be selectedtocomposenewsequencesofprimitiveswhenexist- ing nominal functions offer limited guidance for a recovery event.

## 436 PDF p. 18: 6.3.3. Discussion and Limitations (e47fc71c4c726f91:p18:436:aeb27c36c009)
6.3.3. Discussion and Limitations The recovery case studies demonstrated how the neuro- symbolic framework can restore a path to nominal produc- tion after an unexpected disruption. While safety specifi- cations and information about the current environment can support the PA in choosing resources and proposing a se- quenceofrecoveryevents,theydonotguaranteethatthere- sulting outline meets the requirements for safety, feasibility, and task continuation. Therefore, applying checks through the RAs and the CCA not only filters out proposals that fail to meet the recovery requirements but also gives the PA specific feedback for generating context-aware revisions at runtime. While the proposed framework was effective in propos- ing safe and feasible recovery options across the failure scenarios, the case studies revealed several limitations. One major limitation is planning time. Median synthesis times ranged from 3.6 to 5.6 minutes, and primitive composition took another 14.8 minutes per outline at the median. The framework is therefore best suited to disruptions that allow thecelltoremainsafelypausedwhilearecoveryisplanned. Another limitation is that a recovery outline can include unnecessary transfers. In the conveyor breakdown scenario, for example, one outline had UR5e-1 pick up the square peg from M1 and place it back in M1 before picking it up again for transfer to the staging tray. These repeated pick andplaceoperationsaddedtwosafeandfeasibleeventsthat

## 437 PDF p. 18: 6.3.3. Discussion and Limitations (e47fc71c4c726f91:p18:437:f5a2c9593f0f)
wereunnecessaryforthetransfer.Futureworkshouldaimto identify optimal recovery sequences that avoid unnecessary actions. Verification cost is a further limitation. While the local composition reduces the search, the search still grows with the number of parts and resources that are involved. The framework therefore targets only local recovery within a cell. Scaling the verification to larger systems is left to future work. The scope of the evaluation also limits how broadlythesefindingscanbeapplied.Thesafetymonitoring of composed programs remains to be evaluated. The study covered several failure scenarios in a single Gazebo cell. To assesshowwelltheframeworkworksbeyondthissetting,we should test it in other manufacturing environments, includ- ingphysicalcellswheresensornoise,calibrationerrors,and variations in contact conditions can affect recovery.

## 438 PDF p. 18: 7. Conclusion (e47fc71c4c726f91:p18:438:210338ad0f0c)
7. Conclusion In this work, we proposed a neuro-symbolic multi- agent framework for identifying recovery actions beyond predefined process models(RC1), and verifying that ac- tions proposed at runtime satisfy the modeled recovery requirements(RC2). This approach addresses a limitation of manufacturing systems that rely on predefined process models. When an unexpected disruption requires actions beyond those models, the framework can propose and val- idate new recovery events. The case studies demonstrated thattheframeworkcansynthesizesafeandfeasiblerecovery outlines that restore a path to nominal production when disruptions affect parts or manufacturing resources, includ- ing conveyors, robots, and machines. For selected outlines, the framework composed executable programs from the available execution primitives, and the resources executed those programs in the simulated cell. For practical industrial deployment, future work will focus on reducing the time a cell remains idle after a dis- ruption. For recurring failures, the framework could reuse a validated recovery program when its preconditions still hold and the required resources are available, avoiding the time needed to repeat synthesis and primitive composition. We will also investigate how to identify recovery sequences that avoid unnecessary actions during execution and how to scale the verification to larger systems. We will evaluate these efforts across different physical manufacturing cell

## 439 PDF p. 18: 7. Conclusion (e47fc71c4c726f91:p18:439:7c5142cb98d9)
configurations. The tests will assess whether the generated programs can restore nominal production under varying environmental and operating conditions, including changes in sensing, calibration, and physical contact. Declaration of generative AI and AI-assisted technologies in the writing process During the preparation of this work, the authors used ChatGPT in order to improve readability and language. All reported data and results are drawn from the experiments

## 440 PDF p. 19: 7. Conclusion (e47fc71c4c726f91:p19:440:d5887e1ccaa3)
described in this study. After using this tool/service, the authors reviewed and edited the content as needed and take full responsibility for the content of the publication. Acknowledgments ThisworkwassupportedinpartbytheNationalScience FoundationunderCAREERAwardNo.2442362andECCS award No. 2446782, and in part by the Pennsylvania Manu- facturing Innovation Program.
