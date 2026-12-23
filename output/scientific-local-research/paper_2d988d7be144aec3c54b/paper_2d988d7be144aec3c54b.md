# Joint Optimization of Preventive Maintenance and Spare Parts Ordering Considering Imperfect Detection

Authors: Yuanchang He; Zhenhua Gao
Source: https://doi.org/10.3390/systems11090445
License: CC-BY-4.0
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (da34a387eaaeb42e:p1:1:62f0681cdd30)
Abstract: The optimization of preventive maintenance and spare part ordering strategies for modern production equipment is of utmost importance, given its substantial influence on the reliability of equipment systems. Furthermore, the optimization problem discussed here has a direct impact on the reduction of maintenance expenses, thus making it a significant area of research. The optimization of preventive maintenance and spare parts ordering techniques for contemporary industrial equipment, which is a massive and complex system, faces substantial obstacles notwithstanding prior research efforts in the subject. Prior studies have typically assumed a fixed lead time for spare parts ordering, often leading to discrepancies with actual practice. When faced with a critical component failure, such as rolling bearings, it is not advisable for the decision maker to strictly adhere to the ordering strategy. Therefore, this paper presents a novel approach to the maintenance management method, which optimizes preventive maintenance and spare parts ordering strategies using a dynamic early warning period model based on different equipment states. The model incorporates two maintenance approaches, namely normal ordering and emergency ordering, and the equipment will adopt the corresponding maintenance method according to its state. Furthermore, the model takes imperfect detection of equipment states into account since equipment monitoring is not always accurate.

## 2 PDF p. 1: Abstract (da34a387eaaeb42e:p1:2:34e26d05b399)
Numerical experiments were conducted using rolling bearings, which are a crucial component in typical mechanical equipment, as a case study. The findings indicate that the improved model exhibits a unit time cost of 1.3021, whereas the original model has a unit time cost of 1.3611. Consequently, the new model effectively reduces the maintenance cost. This new method can better resolve the coordination challenge between preventive maintenance and spare parts ordering for equipment, the enhancing of equipment system reliability, and reduce maintenance expenses. In summary, the text presents a significant contribution in the form of a proposed preventive maintenance model that offers increased flexibility, aiming to effectively reduce maintenance costs. Keywords: preventive maintenance; spare parts; emergency ordering; imperfect detection; delay-time model

## 3 PDF p. 1: 1. Introduction (da34a387eaaeb42e:p1:3:452e18ecb369)
1. Introduction In modern manufacturing systems, equipment experiences a continuous decline as a result of numerous internal and external factors. If timely maintenance of the equip- ment is not carried out prior to its failure, it will inevitably result in substantial financial losses and pose safety hazards. Preventive maintenance is a widely used and more flexible maintenance method than corrective maintenance, especially in the face of increasingly complex, sophisticated, and integrated production equipment [1,2]. Different types of pre- ventive maintenance, such as time-based [3], condition-based [4–6], or reliability-centered maintenance [7,8], can be implemented depending on specific needs and problems. Com- pared to other maintenance methods, preventive maintenance offers many advantages, such as enhanced equipment uptime, decreased maintenance expenses, and heightened Systems 2023, 11, 445. https://doi.org/10.3390/systems11090445 https://www.mdpi.com/journal/systems

## 4 PDF p. 2: 1. Introduction (da34a387eaaeb42e:p2:4:2d7b55758258)
safety. High reliability and safety are essential for maintaining production efficiency, cost- effectiveness, and long-term business sustainability. This paper aims to address these challenges by developing an innovative and efficient joint preventive maintenance and spare parts ordering strategy. The development of maintenance operations generates a need for replacement compo- nents, consequently impacting the advancement of maintenance [9,10]. Thus, equipment maintenance presents a comprehensive decision-making problem that requires clear coordi- nation between preventive maintenance strategies and spare parts inventory management. Relevant scholars have conducted research on the joint decision-making of preventive maintenance and spare parts. This research can be categorized into three distinct research directions. The first direction focuses on optimizing maintenance decisions and the initial configuration of repairable spare parts [ 11]. The second direction is concerned with the optimization of maintenance plans and non-repairable spare part ordering strategies [12,13]. The last direction examines imperfect maintenance under the joint decision of maintenance and spare parts [ 14]. In this paper, we assume that spare parts are non-repairable and address the joint decision-making problem of equipment maintenance and spare parts ordering based on delay time theory. Specifically, our study aims to analyze a delay

## 5 PDF p. 2: 1. Introduction (da34a387eaaeb42e:p2:5:1d7ef1192f63)
time model for equipment maintenance and spare parts ordering in order to optimize joint decisions. The delay time model categorizes the process of equipment deterioration into three distinct states, normal, defective, and failure, with the elapsed time from defect to failure being called the delay time [ 15,16]. This model has been extensively studied in many academic works, including Christer and Redmond [17,18], as well as Bark and Christer [19]. Wang reviewed the research progress of the delayed time maintenance model from 1999 to 2012 [20], providing a comprehensive summary of the work done in this area which includes important achievements and limitations. In recent years, there has been significant progress in the development and expansion of the delay time model [21]. These advancements have led to the discovery of novel applications in various contexts. During equipment operation, the system states can be detected, and preventive main- tenance measures can be taken based on the current defect state. However, many current studies have focused on the premise of perfect detection, where the actual state of the system can be accurately identified. In reality, detection in complex environments will inevitably produce errors, such as human error and equipment detection error, which can result in inaccurate detection results or imperfect detection [ 22]. Imperfect detection is a common phenomenon that affects the reliability of equipment maintenance decisions.

## 6 PDF p. 2: 1. Introduction (da34a387eaaeb42e:p2:6:72e9f97d1256)
The impact of imperfect detection on maintenance decision-making has been extensively studied by scholars who have proposed various models and methods to solve this problem. For example, some scholars have developed Bayesian approaches to estimate system failure probabilities using imperfect detection data [23,24], while others have proposed fuzzy logic- based techniques to account for uncertainty and imprecision in detection processes [25]. Therefore, in order to enhance the efficacy of maintenance strategies, it is crucial to take into account the presence of imperfect detection in equipment maintenance and spare parts ordering strategies. Detection errors can be categorized into two distinct types: false positive detection errors and false negative detection errors [ 26–28]. False-positive detection errors occur when the test result erroneously indicates a fault state, despite the true state of the system being normal. Conversely, false-negative detection errors manifest when the test outcome indicates normalcy, despite the actual state of the system being a fault state. Imperfect detec- tion plays a crucial role in influencing decisions related to equipment maintenance. Scholars have conducted relevant studies considering imperfect detection, such as Liu et al. [29], who investigated the track maintenance optimization model under false negatives in rail- way quality control system detection. Furthermore, recent studies have shown that a

## 7 PDF p. 2: 1. Introduction (da34a387eaaeb42e:p2:7:d249fe72d361)
two-phase inspection strategy can reduce maintenance costs [30–32] although most existing strategies for two-phase detection assume perfect detection. In this paper, we propose a

## 8 PDF p. 3: 1. Introduction (da34a387eaaeb42e:p3:8:2b25463aee0a)
two-phase detection strategy to optimize maintenance decisions for an imperfect detection system undergoing three degradation states. Our approach aims to improve the efficiency and stability of the system by accounting for the effects of imperfect detection. Specifically, our study makes a significant contribution by applying a two-phase inspection strategy to optimize maintenance decisions, thus providing a more effective and realistic solution to the problem of joint decision-making between equipment maintenance and spare parts ordering in the presence of imperfect detection. In addition, most studies on the joint decision-making of preventive maintenance and spare parts ordering assume a fixed lead time for ordering [ 33,34], but in practice, more flexible ordering strategies are often adopted when spare parts need to be ordered. For instance, when equipment failure occurs and results in significant economic losses, faster shipping methods may be used, even if this incurs additional transportation costs. To address these practical concerns, we propose an emergency ordering operation on top of the fixed lead time assumption. Specifically, a normal order is placed when equipment is detected to be in a defective state and when spare parts are not available, an emergency order is placed when equipment fails. By incorporating this particular feature into the spare part ordering strategy, manufacturers can enhance their ability to promptly and

## 9 PDF p. 3: 1. Introduction (da34a387eaaeb42e:p3:9:66f08dea077d)
efficiently address equipment failures, thereby minimizing potential financial setbacks. Compared to other research, our approach offers a more effective and innovative solution to the problem of joint decision-making between equipment maintenance and spare part ordering. Furthermore, this study addresses some of the gaps in the existing literature and contributes to a better understanding of the challenges faced by manufacturers in practice. This paper introduces a comprehensive decision optimization problem that employs a two-phase inspection strategy and spare parts ordering, taking into consideration the presence of imperfect detection. Specifically, we consider false-negative detection as the primary form of imperfection, and once the equipment is detected to be in a defective state, preventive replacement is conducted based on the current stock of spare parts. Our goal is to determine the optimal duration of the phase I and phase II testing cycle, spare parts ordering time, and emergency ordering lead time, assuming an unlimited time domain in order to minimize the cost per unit time. By incorporating the emergency ordering lead time as a decision variable, we can respond more effectively to unexpected equipment failures, reducing the risk of economic losses. To demonstrate the advantages of our proposed model, we compare it with the fixed lead time detection model. Our approach offers a more rigorous and logical solution to the joint decision-making problem of

## 10 PDF p. 3: 1. Introduction (da34a387eaaeb42e:p3:10:4fb94d47428d)
equipment maintenance and spare parts ordering, highlighting the benefits of incorporating an imperfect detection mechanism and flexible ordering strategy. The article is organized as follows. Section 2 presents a detailed description of preven- tive maintenance issues that take into account imperfect detection and spare parts ordering. In Section 3, we adopt the renewal reward theorem to construct a joint optimization model for two-phase detection and spare parts ordering. The goal of this model is to minimize the expected cost per unit time of equipment. In Section 4, a case analysis is presented, where the proposed model is solved using the particle swarm optimization algorithm. The ob- tained results are then compared with those of the fixed lead time model. Finally, Section 5 presents our conclusions and outlines several future research directions. The contribution of this paper is to propose a new model that is more flexible than the traditional model and can effectively reduce maintenance costs.

## 11 PDF p. 3: 2. Problem Description (da34a387eaaeb42e:p3:11:53198c2de1f7)
2. Problem Description The degradation of the equipment from the new state to the failure state goes through the normal operation phase and then the defect phase, which are independent of each other and follow a certain distribution. A two-phase detection strategy is adopted for the detection of equipment: the first phase of detection is performed at time T, and then the equipment is detected every regular interval t. The detection is imperfect, according to the probability of false negative events, and spare parts are ordered at a discrete moment.

## 12 PDF p. 4: 2. Problem Description (da34a387eaaeb42e:p4:12:8867c501214b)
Corresponding maintenance measures are taken according to the recognition states of the equipment at this moment and the spare parts inventory states when the equipment is

## 13 PDF p. 4: 2. Problem Description (da34a387eaaeb42e:p4:13:000b10de3358)
maintained, as shown in Figure 1.

## 14 PDF p. 4: 2. Problem Description (da34a387eaaeb42e:p4:14:3d38112ecc62)
Systems 2023, 11, x FOR PEER REVIEW 4 of 18

## 15 PDF p. 4: 2. Problem Description (da34a387eaaeb42e:p4:15:246de613dbd9)
the probability of false negative events, and spare parts are ordered at a discrete moment. Corresponding maintenance measures are taken according to the recognition states of the equipment at this moment and the spare part s inventory states when the equipment is

## 16 PDF p. 4: 2. Problem Description (da34a387eaaeb42e:p4:16:000b10de3358)
maintained, as shown in Figure 1.

## 17 PDF p. 4: 2. Problem Description (da34a387eaaeb42e:p4:17:cf368e4bdcc7)
Figure 1. Equipment detection process.

## 18 PDF p. 4: 2.1. Maintenance Model Assumptions (da34a387eaaeb42e:p4:18:ec91f20cb4df)
2.1. Maintenance Model Assumptions

## 19 PDF p. 4: 1. The equipment is a single component system and is not repairable. (da34a387eaaeb42e:p4:19:2d39b8363eaa)
1. The equipment is a single component system and is not repairable.

## 20 PDF p. 4: 2. There is only one failure mode of the equipment, and the time domain is infinite. (da34a387eaaeb42e:p4:20:5f95cf03f73c)
2. There is only one failure mode of the equipment, and the time domain is infinite.

## 21 PDF p. 4: 3. A two-phase inspection strategy is adopted, the first stage is executed at the T mo- (da34a387eaaeb42e:p4:21:4799a08798ad)
3. A two-phase inspection strategy is adopted, the first stage is executed at the T mo- ment, and then the equipment is tested in cycles t (t < T), and the cost of each test is Cௗ. The detection consumption time is much smaller than the detection cycle and is negligible.

## 22 PDF p. 4: 4. The detection is imperfect, and a false negative event occurs according to the proba- (da34a387eaaeb42e:p4:22:98a6207dc111)
4. The detection is imperfect, and a false negative event occurs according to the proba- bility of detection, that is, the equipment is actually in a defective state, and the de- tection is judged by probability p ( 0<p<1 ) that the equipment is in a normal state.

## 23 PDF p. 4: 5. When a defective condition is detected, a preventive maintenance is carried out at (da34a387eaaeb42e:p4:23:e2cdec5289fd)
5. When a defective condition is detected, a preventive maintenance is carried out at cost C௣ . Equipment failure will automatically shut down, at this time the fault maintenance is carried out at the cost C௙.

## 24 PDF p. 4: 5. When a defective condition is detected, a preventive maintenance is carried out at (da34a387eaaeb42e:p4:24:b3d939c16f91)
6. A delayed ordering strategy is adopted, i.e., spare parts are ordered at the ε (ε > 0)

## 25 PDF p. 4: 5. When a defective condition is detected, a preventive maintenance is carried out at (da34a387eaaeb42e:p4:25:bfd9742a931d)
moment, with a lead time of L for normal orders and L௦ for urgent orders, and an order quantity of 1. There may be 3 different states of spare parts when the equipment is maintenanced: a spare parts state of 0 indicates that the spare parts have not been ordered; A spare part states of 1 indicates that it has been ordered and has not yet entered the inventory; A states of 2 for a spare part indicates that the part is currently being stored and is available in inventory.

## 26 PDF p. 4: 7. The penalty cost per unit time of waiting for spare parts for preventive and faulty (da34a387eaaeb42e:p4:26:aa521c8349ec)
7. The penalty cost per unit time of waiting for spare parts for preventive and faulty maintenance of equipment is C௪ ௉ and C௪ ௙ , and C௪ ௉ < C௪ ௙ , respectively. The unit of time holding cost of spare parts in inventory is C௛. The cost of equipment renewal C௣ or C௙ includes the cost of ordering spare parts, own costs, and maintenance per- sonnel.

## 27 PDF p. 4: 2.2. Symbol Description (da34a387eaaeb42e:p4:27:836b5ed809ef)
2.2. Symbol Description

## 28 PDF p. 4: 2.2. Symbol Description (da34a387eaaeb42e:p4:28:a496022f947b)
The symbols and meanings used in the model of this paper are shown in Table 1. And

## 29 PDF p. 4: 2.2. Symbol Description (da34a387eaaeb42e:p4:29:85814c8f538a)
Table 2 shows the model parameters

## 30 PDF p. 4: 2.2. Symbol Description (da34a387eaaeb42e:p4:30:cf368e4bdcc7)
Figure 1. Equipment detection process.

## 31 PDF p. 4: 2.1. Maintenance Model Assumptions (da34a387eaaeb42e:p4:31:ec91f20cb4df)
2.1. Maintenance Model Assumptions

## 32 PDF p. 4: 1. The equipment is a single component system and is not repairable. (da34a387eaaeb42e:p4:32:2d39b8363eaa)
1. The equipment is a single component system and is not repairable.

## 33 PDF p. 4: 2. There is only one failure mode of the equipment, and the time domain is infinite. (da34a387eaaeb42e:p4:33:5f95cf03f73c)
2. There is only one failure mode of the equipment, and the time domain is infinite.

## 34 PDF p. 4: 3. A two-phase inspection strategy is adopted, the first stage is executed at theT moment, (da34a387eaaeb42e:p4:34:81725830e400)
3. A two-phase inspection strategy is adopted, the first stage is executed at theT moment, and then the equipment is tested in cyclest (t < T), and the cost of each test isCd. The detection consumption time is much smaller than the detection cycle and is negligible.

## 35 PDF p. 4: 4. The detection is imperfect, and a false negative event occurs according to the probabil- (da34a387eaaeb42e:p4:35:826bd8aa856b)
4. The detection is imperfect, and a false negative event occurs according to the probabil- ity of detection, that is, the equipment is actually in a defective state, and the detection is judged by probability p (0 < p < 1) that the equipment is in a normal state.

## 36 PDF p. 4: 5. When a defective condition is detected, a preventive maintenance is carried out at cost (da34a387eaaeb42e:p4:36:f248a8e6f748)
5. When a defective condition is detected, a preventive maintenance is carried out at cost Cp. Equipment failure will automatically shut down, at this time the fault maintenance is carried out at the cost C f .

## 37 PDF p. 4: 5. When a defective condition is detected, a preventive maintenance is carried out at cost (da34a387eaaeb42e:p4:37:b3d939c16f91)
6. A delayed ordering strategy is adopted, i.e., spare parts are ordered at the ε (ε > 0)

## 38 PDF p. 4: 5. When a defective condition is detected, a preventive maintenance is carried out at cost (da34a387eaaeb42e:p4:38:13abdc3a17a4)
moment, with a lead time of L for normal orders and Ls for urgent orders, and an order quantity of 1. There may be 3 different states of spare parts when the equipment is maintenanced: a spare parts state of 0 indicates that the spare parts have not been ordered; A spare part states of 1 indicates that it has been ordered and has not yet entered the inventory; A states of 2 for a spare part indicates that the part is currently being stored and is available in inventory.

## 39 PDF p. 4: 7. The penalty cost per unit time of waiting for spare parts for preventive and faulty (da34a387eaaeb42e:p4:39:de8ebd4f2a32)
7. The penalty cost per unit time of waiting for spare parts for preventive and faulty maintenance of equipment is CP w and C f w, and CP w < C f w, respectively. The unit of time holding cost of spare parts in inventory is Ch. The cost of equipment renewal Cp or C f includes the cost of ordering spare parts, own costs, and maintenance personnel.

## 40 PDF p. 4: 2.2. Symbol Description (da34a387eaaeb42e:p4:40:836b5ed809ef)
2.2. Symbol Description

## 41 PDF p. 4: 2.2. Symbol Description (da34a387eaaeb42e:p4:41:a496022f947b)
The symbols and meanings used in the model of this paper are shown in Table 1. And

## 42 PDF p. 4: 2.2. Symbol Description (da34a387eaaeb42e:p4:42:85814c8f538a)
Table 2 shows the model parameters

## 43 PDF p. 5: 2.2. Symbol Description (da34a387eaaeb42e:p5:43:e724cab2e6e9)
Table 1. The meanings of variables and sets.

## 44 PDF p. 5: 2.2. Symbol Description (da34a387eaaeb42e:p5:44:598a545e965a)
Symbol Meaning X The random duration of the normal working phase of the equipment Y The random duration of the equipment defect phase fX(x) Probability density function during the normal operation phase of the equipment fY(y) Probability density function of the equipment defect stage T Phase 1 detection time t Phase 2 detection cycle

## 45 PDF p. 5: 2.2. Symbol Description (da34a387eaaeb42e:p5:45:d692244b6624)
ε Spare parts ordering time

## 46 PDF p. 5: 2.2. Symbol Description (da34a387eaaeb42e:p5:46:9c1441838591)
TR Equipment maintenance moment Tf The random time at which the failure occurred p The probability of a false-negative event Cd Average cost per inspection

## 47 PDF p. 5: 2.2. Symbol Description (da34a387eaaeb42e:p5:47:8b9d4e1a5d63)
Cρ The average cost incurred by preventive maintenance

## 48 PDF p. 5: 2.2. Symbol Description (da34a387eaaeb42e:p5:48:ba83ef964772)
C f The average cost of a failed maintenance Ch Inventory holding cost per unit of time CPw Preventive maintenance penalty cost per unit time C f w Failure maintenance penalty cost per unit time L Lead time for normal orders Ls Lead time for urgent orders

## 49 PDF p. 5: 2.2. Symbol Description (da34a387eaaeb42e:p5:49:38bf8de8a1d7)
EC(T, t, ε, Ls) Maintenance cycle expected cost

## 50 PDF p. 5: 2.2. Symbol Description (da34a387eaaeb42e:p5:50:f9a72b238a93)
EL(T, t, ε, Ls) The expected length of the maintenance cycle

## 51 PDF p. 5: 2.2. Symbol Description (da34a387eaaeb42e:p5:51:0147882dedf8)
Table 2. Model parameters.

## 52 PDF p. 5: 2.2. Symbol Description (da34a387eaaeb42e:p5:52:788fa64333b7)
Cd Cp Cf Ch Cp w Cf w L p

## 53 PDF p. 5: 2.2. Symbol Description (da34a387eaaeb42e:p5:53:a0ce5565becc)
1 10 24 0.8 1.2 2.5 7 0.4

## 54 PDF p. 5: 3. Maintenance Cost Models (da34a387eaaeb42e:p5:54:dd5b3a32acb8)
3. Maintenance Cost Models The optimization model proposed in this paper aims to determine the optimal first

## 55 PDF p. 5: 3. Maintenance Cost Models (da34a387eaaeb42e:p5:55:bf6744e6f08a)
stage detection time T, the second stage detection cycle t, spare parts order time ε, and

## 56 PDF p. 5: 3. Maintenance Cost Models (da34a387eaaeb42e:p5:56:e396d1f82f33)
emergency order lead time Ls as the goal, so as to achieve the minimum expected cost per unit time. Determine all possible scenarios based on how the equipment is maintenanced at the time of the implementation of the detection strategy and the state of the spare parts, and then obtain the probability of occurrence, expected cost, and expected length of each maintenance event, and then obtain the total expected cost and expected length.

## 57 PDF p. 5: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p5:57:8f0e44a9a899)
3.1. Renewal Scenarios 1 and 2 The first type of maintenance process is when T + kt detects that the equipment is in a defective state and the spare parts state is 0 or 1.

## 58 PDF p. 5: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p5:58:42a17a6e375c)
When the states of spare parts is 0, at this time ε = T + kt, a normal order should be

## 59 PDF p. 5: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p5:59:8187ca6d357e)
made immediately, then wait for the delivery time TR = T + kt + L, and then maintenance

## 60 PDF p. 5: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p5:60:913b045e2199)
the equipment. When the spare parts state is1, at this time ε≤ T + kt < ε + L, waiting

## 61 PDF p. 5: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p5:61:051080774f89)
for the delivery time is TR = ε + L before performing maintenance on the equipment.

## 62 PDF p. 5: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p5:62:a0b63e01487b)
Considering that false negative events may occur during the detection process, it is divided into two situations according to the moment of the equipment defect point: one is that the

## 63 PDF p. 5: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p5:63:cae6350f77b1)
defect occurs within [0, T], and the defect is detected at the time of T + kt, when k = 0, it

## 64 PDF p. 5: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p5:64:25426f90d071)
means that no false negative event has occurred, and when k⁄= 0, k false negative events

## 65 PDF p. 5: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p5:65:b04147ca534f)
have occurred. Second, the defect occurs in [T + (i− 1)t, T + it], and a total of (k-i) false

## 66 PDF p. 5: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p5:66:571c4b0a7784)
negative events occur, which are represented by Figure 2a,b. In addition, CaseE 1 indicates

## 67 PDF p. 5: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p5:67:c5d83b4b6a40)
that the equipment is in a defective state at the TR moment, and CaseE 2 indicates that the equipment is in a faulty state at this time, and so the fault maintenance is carried out at the TR moment.

## 68 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:68:c9e00eba7406)
Systems 2023, 11, x FOR PEER REVIEW 6 of 18

## 69 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:69:47976bf001f4)
that the equipment is in a faulty state at this time, and so the fault maintenance is carried out at the Tோ moment. (a) ( b)

## 70 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:70:ecbbbcd101a8)
Figure 2. (a,b) T+k t identi fies equipment defects at all times and the spare parts state is 0 or 1.

## 71 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:71:d4059460591b)
As shown in the CaseEଵ in Figure 2a,b, the probabilit y of a piece of equipment hav-

## 72 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:72:b94455f556dc)
ing a preventive maintenance at Tோ moment is as follows: Pଵ,௔

## 73 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:73:01d31b531009)
ாభ (Tோ) =න න p ௞(1−p )f௑

## 74 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:74:e8691050caea)
ஶ ்ೃషೣ ் ଴ (x)f௒(y)dydx (1) Pଵ,௕

## 75 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:75:20a1f694d8d1)
ாభ (Tோ) =෍ න න p ௞ି௜ (1−p )

## 76 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:76:07bb9fc2dd50)
ஶ ்ೃି௫ ்ା௜௧ ்ା(௜ିଵ)௧ ௞ ௜ୀଵ f௑(x)f௒(y)dydx (2)

## 77 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:77:6158efc21733)
As shown in the CaseEଶ in Figure 2a,b, the probabilit y of a piece of equipment fail-

## 78 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:78:caf0fe044cc4)
ing to maintenance at Tோ moment is: Pଵ,௔

## 79 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:79:c2342a271ecb)
ாమ (Tோ) =න න p ௞(1 − p)f௑(x)f௒(y)dydx

## 80 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:80:5a0175533291)
்ೃି௫ ்ା௞௧ି௫ ் ଴ (3) Pଵ,௕

## 81 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:81:2c146835cb95)
ாమ (Tோ) =෍ න න p ௞ି௜ (1−p )f௑(x)f௒

## 82 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:82:c6a48e38030c)
்ೃି௫ ்ା௞௧ି௫ ்ା௜௧ ்ା(௜ିଵ)௧ ௞ ௜ୀଵ (y)dydx (4) Combined with the probability of preventive renewal in Equations (1) and (2), the

## 83 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:83:bf17f033f6de)
expected cost of preventive maintenance at the Tோ moment ECଵ(T, t, ε, L௦) and the ex-

## 84 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:84:b694b34d1cd3)
pected length ELଵ(T, t, ε, L௦) are:

## 85 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:85:1cd2fff7d84b)
ECଵ(T, t, ε, L௦) =෍ ൣ(k+1 )Cௗ +C ௣ + (Tோ −T−k t)C௪

## 86 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:86:80234ebc3181)
௣ ൧∙P ଵ,௔ ாభ (Tோ) ஶ ௞ୀ଴ +෍ ൣ(k+1 )Cௗ +C ௣ + (Tோ −T−k t)C௪ ௣ ൧∙ ஶ ௞ୀଵ Pଵ,௕ ாభ (Tோ) (5)

## 87 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:87:6d66a7476a8d)
ELଵ(T, t, ε, L௦) =෍ [Tோ] ∙Pଵ,௔

## 88 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:88:2eff836f5761)
ாభ (Tோ) +෍ [Tோ] ∙ ஶ ௞ୀଵ ஶ ௞ୀ଴ Pଵ,௕ ாభ (Tோ) (6) Combined with the probability of failure maintenance in Equations (3) and (4), the

## 89 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:89:95f4049f0c41)
expected cost of failure maintenance of the equipment at the Tோ time ECଶ(T, t, ε, L௦) and

## 90 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:90:88219d1e889f)
the expected length ELଶ(T, t, ε, L௦) are:

## 91 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:91:6d37f3b2fc88)
Figure 2. (a,b) T + kt identifies equipment defects at all times and the spare parts state is 0 or 1.

## 92 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:92:e07795e6c02b)
As shown in the CaseE 1 in Figure 2a,b, the probability of a piece of equipment having

## 93 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:93:d7919bfdb59a)
a preventive maintenance at TR moment is as follows: PE1

## 94 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:94:fed636ac182b)
1,a(TR) =

## 95 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:95:ebe2afc2e146)
∫ T

## 96 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:96:5feceb66ffc8)
0

## 97 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:97:eddc17b89de9)
∫ ∞

## 98 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:98:3698ebaf564a)
TR−x pk(1− p) fX(x) fY(y)dydx (1) PE1

## 99 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:99:25e2e7e84ccf)
1,b(TR) =

## 100 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:100:8254c329a928)
k

## 101 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:101:be27c7179a61)
∑

## 102 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:102:3762bf925b6f)
i=1

## 103 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:103:d0acc94ba39e)
∫ T+it

## 104 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:104:9946f425781a)
T+(i−1)t

## 105 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:105:eddc17b89de9)
∫ ∞

## 106 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:106:a8739c19efb9)
TR−x pk−i(1− p) fX(x) fY(y)dydx (2)

## 107 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:107:c88ff3fd34a7)
As shown in the CaseE 2 in Figure 2a,b, the probability of a piece of equipment failing

## 108 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:108:7b894a049dbc)
to maintenance at TR moment is: PE2

## 109 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:109:fed636ac182b)
1,a(TR) =

## 110 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:110:ebe2afc2e146)
∫ T

## 111 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:111:5feceb66ffc8)
0

## 112 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:112:1b84b3007760)
∫ TR−x

## 113 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:113:b731b474172f)
T+kt−x pk(1− p) fX(x) fY(y)dydx (3) PE2

## 114 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:114:25e2e7e84ccf)
1,b(TR) =

## 115 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:115:8254c329a928)
k

## 116 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:116:be27c7179a61)
∑

## 117 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:117:3762bf925b6f)
i=1

## 118 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:118:d0acc94ba39e)
∫ T+it

## 119 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:119:9946f425781a)
T+(i−1)t

## 120 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:120:1b84b3007760)
∫ TR−x

## 121 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:121:588d47e82b03)
T+kt−x pk−i(1− p) fX(x) fY(y)dydx (4) Combined with the probability of preventive renewal in Equations (1) and (2), the

## 122 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:122:76c108bc7e9c)
expected cost of preventive maintenance at the TR moment EC1(T, t, ε, Ls) and the expected

## 123 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:123:a2aa010117db)
length EL1(T, t, ε, Ls) are:

## 124 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:124:722535da34ce)
EC1(T, t, ε, Ls) =

## 125 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:125:78d9ce976067)
∞

## 126 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:126:be27c7179a61)
∑

## 127 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:127:34c14001ab1c)
k=0

## 128 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:128:ab01e7d867e8)
[ (k + 1)Cd + Cp + (TR− T− kt)Cp w ] ·PE1 1,a(TR) + ∞

## 129 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:129:be27c7179a61)
∑

## 130 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:130:9b19467654ae)
k=1

## 131 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:131:9ebadf3691f8)
[ (k + 1)Cd + Cp + (TR− T− kt)Cp w ] ·PE1 1,b(TR) (5)

## 132 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:132:787f59246d80)
EL1(T, t, ε, Ls) =

## 133 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:133:78d9ce976067)
∞

## 134 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:134:be27c7179a61)
∑

## 135 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:135:34c14001ab1c)
k=0

## 136 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:136:1250aaa097c6)
[TR]·PE1 1,a(TR) + ∞

## 137 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:137:be27c7179a61)
∑

## 138 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:138:9b19467654ae)
k=1

## 139 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:139:234477600bec)
[TR]·PE1 1,b(TR) (6) Combined with the probability of failure maintenance in Equations (3) and (4), the

## 140 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:140:3d0e3f728455)
expected cost of failure maintenance of the equipment at the TR time EC2(T, t, ε, Ls) and

## 141 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:141:55b1e6eb0c2b)
the expected length EL2(T, t, ε, Ls) are:

## 142 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:142:5ef5ee63e2b9)
EC2(T, t, ε, Ls) =

## 143 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:143:78d9ce976067)
∞

## 144 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:144:be27c7179a61)
∑

## 145 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:145:34c14001ab1c)
k=0

## 146 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:146:6571fa32e47b)
[ (k + 1)Cd + C f + ( Tf− T− kt ) Cp w + ( TR− Tf ) C f w ] ·PE1 1,a(TR) + ∞

## 147 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:147:be27c7179a61)
∑

## 148 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:148:9b19467654ae)
k=1

## 149 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:149:7fd318d74c42)
[ (k + 1)Cd + C f + ( Tf− T− kt ) Cp w + ( TR− Tf ) C f w ] ·PE1 1,b(TR) (7)

## 150 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:150:8a7b13a09f47)
EL2(T, t, ε, Ls) =

## 151 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:151:78d9ce976067)
∞

## 152 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:152:be27c7179a61)
∑

## 153 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:153:34c14001ab1c)
k=0

## 154 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:154:55824c66bb3b)
[TR]·PE2 1,a(TR) + ∞

## 155 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:155:be27c7179a61)
∑

## 156 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:156:9b19467654ae)
k=1

## 157 PDF p. 6: 3.1. Renewal Scenarios 1 and 2 (da34a387eaaeb42e:p6:157:78b0104770ec)
[TR]·PE2 1,b(TR) (8)

## 158 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:158:8d5fd6dacc07)
3.2. Renewal Scenario 3 The third type of maintenance process is T + kt detection at all times to identify the equipment as defective and spare parts as two. There are two cases depending on the

## 159 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:159:102ddfa98172)
moment the defect is happen, as show in Figure 3. And since the spare parts state is 2,

## 160 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:160:cb67dd49bd09)
preventive maintenance is taken immediately at the T + kt moment.

## 161 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:161:4bfdea753b38)
Systems 2023, 11, x FOR PEER REVIEW 7 of 18

## 162 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:162:eeda09e0070e)
ECଶ(T, t, ε, L௦) =෍ ൣ(k+1 )Cௗ +C௙ +൫ T௙ −T−k t ൯ C௪

## 163 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:163:442b595e6b45)
௣ +൫ Tோ −T௙൯C௪ ௙൧∙P ଵ,௔ ாభ (Tோ) ஶ ௞ୀ଴ +෍ ൣ(k+1 )Cௗ +C௙ +൫ T௙ −T−k t ൯ C௪ ௣ +൫ Tோ −T௙൯C௪ ௙൧∙ ஶ ௞ୀଵ Pଵ,௕ ாభ (Tோ) (7)

## 164 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:164:fd21c5f0be48)
ELଶ(T, t, ε, L௦) =෍ [Tோ] ∙Pଵ,௔

## 165 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:165:4f7ee7318046)
ாమ (Tோ) +෍ [Tோ] ∙ ஶ ௞ୀଵ ஶ ௞ୀ଴ Pଵ,௕ ாమ (Tோ) (8)

## 166 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:166:76ccf7474649)
3.2. Renewal Scenario 3 The third type of maintenance process is T+k t detection at all times to identify the equipment as defective and spare parts as two. There are two cases depending on the moment the defect is happen, as show in Figu re 3. And since the spare parts state is 2, preventive maintenance is taken immediately at the T+k t moment.

## 167 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:167:e70eaa104bf0)
Figure 3. T+k t identifies equipment defects at all times and the spare part states 2.

## 168 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:168:1b0fe2281dda)
As shown in Figure 3 Case Eଵ and Case Eଶ, the probability of preventive mainte-

## 169 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:169:1d92dac37ede)
nance of the equipment at the time of T+k t is: Pଶ

## 170 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:170:0f63024cab5e)
ாభ (Tோ) =න න p ௞(1 − p)f௑(x)f௒(y)dydx

## 171 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:171:a02dd744f433)
ஶ ்ା௞௧ି௫ ் ଴ (9) Pଶ

## 172 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:172:6cc322adefd1)
ாమ (Tோ) =෍ න න p ௞ି௜ (1 − p)f௑(x)f௒(y)dydx

## 173 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:173:50ffddaec297)
ஶ ்ା௞௧ି௫ ்ା௜௧ ்ା(௜ିଵ)௧ ௞ ௜ୀଵ (10)

## 174 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:174:b8f7f31cb224)
According to Equations (9) and (10), the expected cost ECଷ(T, t, ε, L௦) and expected

## 175 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:175:70f632f46b8c)
length ELଷ(T, t, ε, L௦) of the equipment at the T+k t moment is obtained as follows:

## 176 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:176:bfb6ec84da57)
ECଷ(T, t, ε, L௦) =෍ [(k+1 )Cௗ +C ௣ +( T+k t−ε−L ) C௛]

## 177 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:177:5ecfabcbedbd)
ஶ ௞ୀ଴ ∙Pଶ ாభ (Tோ)

## 178 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:178:50e876402e97)
+෍ ൣ(k+1 )Cௗ +C ௣ + (T+k t−ε−L )C௛൧∙P ଶ

## 179 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:179:eec45a3969e3)
ாమ (Tோ) ஶ ௞ୀଵ (11)

## 180 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:180:f41f762c1350)
ELଷ(T, t, ε, L௦) =෍ (T+k t) ∙Pଶ

## 181 PDF p. 7: 3.2. Renewal Scenario 3 (da34a387eaaeb42e:p7:181:49915a736a2e)
ாభ ஶ ௞ୀ଴ (Tோ) +෍ ( T+k t )∙Pଶ ாమ (Tோ) ஶ ௞ୀଵ (12)

## 182 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:182:0233868fdb82)
3.3. Renewal Scenario 4 The fourth type of equipment maintenance scenario is when the equipment fails and

## 183 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:183:e548bc73cede)
stops at the T௙ moment and the spare parts state is zero. Figure 4a CaseEଵ indicates that

## 184 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:184:6badacb48410)
the equipment defect occurred before the first inspection time, because the spare part state

## 185 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:185:cfe65da304d0)
was zero at this time, so the equipment failure time meets T௙ <m i n ( T , ε ). A CaseEଶ of

## 186 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:186:6011ce05efa8)
Figure 3. T + kt identifies equipment defects at all times and the spare part states 2.

## 187 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:187:52d92fa6439b)
As shown in Figure 3 Case E1 and Case E2, the probability of preventive maintenance

## 188 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:188:9cf0eab859ac)
of the equipment at the time of T + kt is: PE1

## 189 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:189:81b1c3c63f59)
2 (TR) =

## 190 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:190:ebe2afc2e146)
∫ T

## 191 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:191:5feceb66ffc8)
0

## 192 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:192:eddc17b89de9)
∫ ∞

## 193 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:193:269189da68f2)
T+kt−x pk(1− p) fX(x) fY(y)dydx (9) PE2

## 194 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:194:81b1c3c63f59)
2 (TR) =

## 195 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:195:8254c329a928)
k

## 196 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:196:be27c7179a61)
∑

## 197 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:197:3762bf925b6f)
i=1

## 198 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:198:d0acc94ba39e)
∫ T+it

## 199 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:199:9946f425781a)
T+(i−1)t

## 200 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:200:eddc17b89de9)
∫ ∞

## 201 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:201:c37f3f29cd0c)
T+kt−x pk−i(1− p) fX(x) fY(y)dydx (10)

## 202 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:202:bab8fc4a3f96)
According to Equations (9) and (10), the expected cost EC3(T, t, ε, Ls) and expected

## 203 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:203:728579753480)
length EL3(T, t, ε, Ls) of the equipment at the T + kt moment is obtained as follows:

## 204 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:204:a5bce065183b)
EC3(T, t, ε, Ls) =

## 205 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:205:78d9ce976067)
∞

## 206 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:206:be27c7179a61)
∑

## 207 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:207:34c14001ab1c)
k=0

## 208 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:208:245843abef9e)
[

## 209 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:209:37939132820a)
(k + 1)Cd + Cp + (T + kt− ε− L)Ch

## 210 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:210:a8e307d1032f)
] ·PE1 2 (TR) + ∞

## 211 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:211:be27c7179a61)
∑

## 212 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:212:9b19467654ae)
k=1

## 213 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:213:245843abef9e)
[

## 214 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:214:37939132820a)
(k + 1)Cd + Cp + (T + kt− ε− L)Ch

## 215 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:215:ba73f2f2a557)
] ·PE2 2 (TR) (11)

## 216 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:216:1f6d3eef2825)
EL3(T, t, ε, Ls) =

## 217 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:217:78d9ce976067)
∞

## 218 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:218:be27c7179a61)
∑

## 219 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:219:34c14001ab1c)
k=0

## 220 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:220:b8985efd817c)
(T + kt)·PE1 2 (TR) + ∞

## 221 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:221:be27c7179a61)
∑

## 222 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:222:9b19467654ae)
k=1

## 223 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:223:402676961723)
(T + kt)·PE2 2 (TR) (12)

## 224 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:224:6a54178515a1)
3.3. Renewal Scenario 4 The fourth type of equipment maintenance scenario is when the equipment fails

## 225 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:225:81e5ac34ed8c)
and stops at the Tf moment and the spare parts state is zero. Figure 4a CaseE 1 indicates

## 226 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:226:8ddb7ccfbad7)
that the equipment defect occurred before the first inspection time, because the spare

## 227 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:227:7d52e989846f)
part state was zero at this time, so the equipment failure time meets Tf < min(T, ε). A

## 228 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:228:1b735424972d)
CaseE 2 of Figure 4a indicates that the equipment failed before the defect was detected,

## 229 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:229:27b9ea5b5014)
meeting Tf < min(T + kt, ε). Figure 4b indicates that the defective moment of the equip-

## 230 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:230:2005f79066ff)
ment is [T + (k− 1)t, min(T + kt, t)], and since the spare part states is zero, it satisfies

## 231 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:231:7761db91f101)
Tf < min(T + kt, ε). Figure 4c indicates that the defective moment of the equipment is

## 232 PDF p. 7: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p7:232:3f596aaa8965)
[T + (i− 1)t, T + it], which also satisfies Tf < min(T + kt, ε).

## 233 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:233:fb2c72dddeaa)
Systems 2023, 11, x FOR PEER REVIEW 8 of 18

## 234 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:234:5834d9413f1d)
Figure 4a indicates that the equipment failed before the defect was detected, meeting T௙ <

## 235 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:235:b3183f30bd75)
min (T + kt, ε). Figure 4b indicates that the defective moment of the equipment is [T +

## 236 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:236:cde47e9e9dff)
(k − 1)t, min(T + kt, t)], and since the spare part states is zero, it satis fies T௙ <m i n ( T+

## 237 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:237:9f07c13ad36e)
kt, ε). Figure 4c indicates that the defective moment of the equipment is [T + (i − 1)t, T +

## 238 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:238:4dcb05f00e21)
it], which also satisfies T௙ <m i n ( T+k t , ε ).

## 239 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:239:8c1d81d0450e)
(a) ( b) (c)

## 240 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:240:9d9837698b5b)
Figure 4. (a–c) The equipment fails at the T௙ moment and the spare parts state is 0. A detailed ex-

## 241 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:241:255fb13df704)
planation of these figures is given above.

## 242 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:242:f90ac0f7263c)
As shown in Figure 4a–c, the probability of the maintenance failure of the equipment

## 243 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:243:ccadbbd66ad1)
in various different situations is as follows: Pଷ,௔

## 244 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:244:f77f80f8ec83)
ாభ (Tோ) =න න f௑(x)f௒(y)dydx

## 245 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:245:cd4bab4cd661)
௠௜௡(்,ఌ)ି௫ ଴ ௠௜௡ (்,ఌ) ଴ (13) Pଷ,௔

## 246 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:246:f0bdcbdfd82e)
ாమ (Tோ) =න න p ௞f௑(x)f௒(y)dydx

## 247 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:247:fe007c3e09c7)
௠௜௡(்ା௞௧,ఌ)ି௫ ்ା(௞ିଵ)௧ି௫ ் ଴ (14)

## 248 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:248:d0398a0524de)
Pଷ,௕(Tோ) =න න f௑(x)f௒(y)dydx

## 249 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:249:4c5517c5fd82)
௠௜௡(்ା௞௧,ఌ)ି௫ ଴ ௠௜௡ (்ା௞௧,ఌ) ்ା(௞ିଵ)௧ (15)

## 250 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:250:035410b142a1)
Pଷ,௖(Tோ) =෍ න න p ௞ି௜ f௑(x)f௒(y)dydx

## 251 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:251:ed9516b51cd6)
௠௜௡(்ା௞௧,ఌ)ି௫ ்ା(௞ିଵ)௧ି௫ ்ା௜௧ ்ା(௜ିଵ)௧ ௞ିଵ ௜ୀଵ (16) According to Equations (13)–(16), the expected cost of the equipment under mainte-

## 252 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:252:24428ab23032)
nance scenario 4 ECସ(T, t, ε, L௦) and the expected length ELସ(T, t, ε, L௦):

## 253 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:253:d3ca41b63092)
ECସ(T, t, ε, L௦) =൫ C௙ +L ௦C௪

## 254 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:254:ec58b7808607)
௙൯∙P ଷ,௔ ாభ (Tோ) +෍ ൫ k Cௗ +C௙ +L ௦C௪ ௙൯∙ ஶ ௞ୀଵ ൣPଷ,௔ ாమ (Tோ) +Pଷ,௕ ாభ (Tோ)൧ +෍ ( k Cௗ +C௙ +L ௦C௪ ௙)∙P ଷ,௖ ாభ (Tோ) ஶ ௞ୀଶ (17)

## 255 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:255:1fc0a0038bbc)
ELସ(T, t, ε, L௦) =൫ T௙ +L ௦൯∙P ଷ,௔

## 256 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:256:9a6230baa855)
ாభ (Tோ) +෍ ൫ T௙ +L ௦൯∙ൣ Pଷ,௔ ாమ (Tோ) +Pଷ,௕ ாభ (Tோ)൧ ஶ ௞ୀଵ +෍ ( T௙ +L ௦)∙ ஶ ௞ୀଶ Pଷ,௖ ாభ (Tோ) (18)

## 257 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:257:f4e1f7a6ec95)
Figure 4. (a–c) The equipment fails at the Tf moment and the spare parts state is 0. A detailed

## 258 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:258:3f2e1bb4ead3)
explanation of these figures is given above.

## 259 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:259:f90ac0f7263c)
As shown in Figure 4a–c, the probability of the maintenance failure of the equipment

## 260 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:260:2b1bbd28f394)
in various different situations is as follows: PE1

## 261 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:261:4a37768f702e)
3,a(TR) =

## 262 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:262:546e0b0e3feb)
∫ min(T,ε)

## 263 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:263:5feceb66ffc8)
0

## 264 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:264:ebcad2c96f5d)
∫ min(T,ε)−x

## 265 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:265:900f2ed65a0a)
0 fX(x) fY(y)dydx (13) PE2

## 266 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:266:4a37768f702e)
3,a(TR) =

## 267 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:267:ebe2afc2e146)
∫ T

## 268 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:268:5feceb66ffc8)
0

## 269 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:269:2008b307f8a5)
∫ min(T+kt,ε)−x

## 270 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:270:7859c784d011)
T+(k−1)t−x pk fX(x) fY(y)dydx (14)

## 271 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:271:e29d4285d5f6)
P3,b(TR) =

## 272 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:272:9aa30b052220)
∫ min(T+kt,ε)

## 273 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:273:b71b3f9ebf81)
T+(k−1)t

## 274 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:274:2008b307f8a5)
∫ min(T+kt,ε)−x

## 275 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:275:ccda5786c501)
0 fX(x) fY(y)dydx (15)

## 276 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:276:fb5224aa61b1)
P3,c(TR) =

## 277 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:277:55252e44027b)
k−1

## 278 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:278:be27c7179a61)
∑

## 279 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:279:3762bf925b6f)
i=1

## 280 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:280:d0acc94ba39e)
∫ T+it

## 281 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:281:9946f425781a)
T+(i−1)t

## 282 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:282:2008b307f8a5)
∫ min(T+kt,ε)−x

## 283 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:283:ba6c4c5807bc)
T+(k−1)t−x pk−i fX(x) fY(y)dydx (16) According to Equations (13)–(16), the expected cost of the equipment under mainte-

## 284 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:284:9850b6da9296)
nance scenario 4 EC4(T, t, ε, Ls) and the expected length EL4(T, t, ε, Ls):

## 285 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:285:d584017fa5da)
EC4(T, t, ε, Ls) =

## 286 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:286:d410b9e574a3)
( C f + LsC f w ) ·PE1 3,a(TR) + ∞

## 287 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:287:be27c7179a61)
∑

## 288 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:288:9b19467654ae)
k=1

## 289 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:289:0a83264345a1)
( kCd + C f + LsC f w ) · [ PE2 3,a(TR) + PE1 3,b(TR) ] + ∞

## 290 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:290:be27c7179a61)
∑

## 291 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:291:4e5347e07e38)
k=2

## 292 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:292:2248946a4f9a)
( kCd + C f + LsC f w ) ·PE1 3,c(TR) (17)

## 293 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:293:2a36036f4f76)
EL4(T, t, ε, Ls) =

## 294 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:294:bae88b6d597d)
( Tf + Ls ) ·PE1 3,a(TR) + ∞

## 295 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:295:be27c7179a61)
∑

## 296 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:296:9b19467654ae)
k=1

## 297 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:297:7ccd692e0275)
( Tf + Ls ) · [ PE2 3,a(TR) + PE1 3,b(TR) ] + ∞

## 298 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:298:be27c7179a61)
∑

## 299 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:299:4e5347e07e38)
k=2

## 300 PDF p. 8: 3.3. Renewal Scenario 4 (da34a387eaaeb42e:p8:300:485976f4cdb9)
( Tf + Ls ) ·PE1 3,c(TR) (18)

## 301 PDF p. 8: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p8:301:2c0fec1619f4)
3.4. Renewal Scenario 5 The fifth maintenance scenario is when the equipment fails and stops at the Tf

## 302 PDF p. 8: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p8:302:7d10149fe0c7)
moment and the spare parts state is one, at which point the ε < Tf < ε + Ls is es-

## 303 PDF p. 8: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p8:303:dded3f549c32)
tablished. According to the time of equipment defect and the fault occurrence inter- val, it can be divided into five situations, if the equipment fails within [0, T], there is

## 304 PDF p. 8: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p8:304:3e8c4bcc7907)
ε < Tf < min(T, ε + Ls), as shown in Figure 5a; If the fault occurs in [T + (k− 1)t, T + kt],

## 305 PDF p. 8: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p8:305:b5ccf8038b6b)
then there is T + (k− 1)t < Tf < min(T + kt, ε + Ls), as shown in Figure 5b.

## 306 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:306:37d832dc7a37)
Systems 2023, 11, x FOR PEER REVIEW 9 of 18

## 307 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:307:bc2850650589)
3.4. Renewal Scenario 5 The fifth maintenance scenario is when the equipment fails and stops at the T௙ mo-

## 308 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:308:d9cada8ef9d8)
ment and the spare parts state is one, at which point the ε<T ௙ <ε+L ௦ is established.

## 309 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:309:1c3d8fdeb5e4)
According to the time of equipment defect and the fault occurrence interval, it can be di-

## 310 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:310:60c0bfb53f82)
vided into five situations, if the equipment fails within [0, T], there is ε<T ௙ <m i n ( T , ε+

## 311 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:311:5524db74f55d)
L௦), as shown in Figure 5a; If the fault occurs in [T + (k − 1)t, T + kt], then there is T+

## 312 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:312:72fafdeb46f0)
(k−1 )t<T ௙ <m i n ( T+k t , ε+L௦), as shown in Figure 5b.

## 313 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:313:fe97bdf70fe2)
(a) ( b)

## 314 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:314:c3cd30d9fa5a)
Figure 5. (a,b) The equipment fails at the T௙ moment and the spare parts state is 1.

## 315 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:315:7bb6f881fa61)
Figure 5a considers two cases where the equipment fails within [0, T] and the fault

## 316 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:316:5f74a3a4ec19)
maintenance is performed at the ε+L ௦ moment, and their failure maintenan probabili-

## 317 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:317:1e2e23b42b0c)
ties are: Pସ,௔

## 318 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:318:f77f80f8ec83)
ாభ (Tோ) =න න f௑(x)f௒(y)dydx

## 319 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:319:42b5aecebbac)
௠௜௡(்,ఌା௅ೞ)ି௫ ఌି௫ ఌ ଴ (19) Pସ,௔

## 320 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:320:5f1508595728)
ாమ (Tோ) =න න f௑(x)f௒(y)dydx

## 321 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:321:92c2083076e4)
௠௜௡(்,ఌା௅ೞ)ି௫ ଴ ௠௜௡ (்,ఌା௅ೞ) ఌ (20)

## 322 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:322:5f93856f844d)
Figure 5b considers three cases where the equipment fails in [T +(k−1 )t, T + kt],

## 323 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:323:d130a4ae1463)
and the fault maintenance is performed at the ε+L ௦ moment. Their failure maintenance

## 324 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:324:371efdb3b3b7)
probabilities are: Pସ,௕

## 325 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:325:fe84d92637d0)
ாభ (Tோ) =න න p ௞f௑(x)f௒(y)dydx

## 326 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:326:50f4f838b6d5)
௠௜௡(்ା௞௧,ఌା௅ೞ)ି௫ ்ା(௞ିଵ)௧ି௫ ் ଴ (21) Pସ,௕

## 327 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:327:5f1508595728)
ாమ (Tோ) =න න f௑(x)f௒(y)dydx

## 328 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:328:5f23855ba556)
௠௜௡(்ା௞௧,ఌା௅ೞ)ି௫ ଴ ௠௜௡ (்ା௞௧,ఌା௅ೞ) ்ା(௞ିଵ)௧ (22) Pସ,௕

## 329 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:329:9dc0d498936e)
ாయ (Tோ) =෍ න න p ௞ି௜ f௑(x)f௒(y)dydx

## 330 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:330:bddad8c83225)
௠௜௡(்ା௞௧,ఌା௅ೞ)ି௫ ்ା(௞ିଵ)௧ି௫ ்ା௜௧ ்ା(௜ିଵ)௧ ௞ିଵ ௜ୀଵ (23) According to Equations (19)–(23), the expected cost of the equipment in maintenance

## 331 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:331:f7e741d79387)
scenario 5 ECହ(T, t, ε, L௦) and the expected length ELହ(T, t, ε, L௦) are as follows:

## 332 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:332:f3d7d49537c8)
ECହ(T, t, ε, L௦) =ൣ C௙ +൫ ε+L௦ −T௙൯C௪

## 333 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:333:779a48cc07f9)
௙൧∙ൣ Pସ,௔ ாభ (Tோ) +Pସ,௔ ாమ (Tோ)൧

## 334 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:334:a50bb3710025)
+෍ ൣ k Cௗ +C௙ +൫ ε+L௦ −T௙൯C௪

## 335 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:335:57ac003a882b)
௙൧ ஶ ௞ୀଵ ∙ൣ Pସ,௕ ாభ (Tோ) +Pସ,௕ ாమ (Tோ)൧

## 336 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:336:cbd0eed3480e)
+෍ [ k Cௗ +C௙ +൫ ε+L௦ −T௙൯C௪

## 337 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:337:8f33142bc97d)
௙]∙ ஶ ௞ୀଶ Pସ,௕ ாయ (Tோ) (24)

## 338 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:338:7004ab46c1ac)
Figure 5. (a,b) The equipment fails at the Tf moment and the spare parts state is 1.

## 339 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:339:ef52be079e8e)
Figure 5a considers two cases where the equipment fails within[0, T] and the fault main-

## 340 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:340:96af9b1dbd6e)
tenance is performed at the ε + Ls moment, and their failure maintenan probabilities are:

## 341 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:341:a4ab447ed0b5)
PE1

## 342 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:342:401276408277)
4,a(TR) =

## 343 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:343:cad05305e529)
∫ ε

## 344 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:344:5feceb66ffc8)
0

## 345 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:345:6d1380879658)
∫ min(T,ε+Ls)−x

## 346 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:346:4692b4b39c1e)
ε−x

## 347 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:347:7aac14a08d61)
fX(x) fY(y)dydx (19) PE2

## 348 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:348:401276408277)
4,a(TR) =

## 349 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:349:fc9f61f0e901)
∫ min(T,ε+Ls)

## 350 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:350:0f072b4daf81)
ε

## 351 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:351:6d1380879658)
∫ min(T,ε+Ls)−x

## 352 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:352:2c0015928ec0)
0 fX(x) fY(y)dydx (20)

## 353 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:353:cc7e1c09e14d)
Figure 5b considers three cases where the equipment fails in [T + (k− 1)t, T + kt],

## 354 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:354:8d1f5b179fd9)
and the fault maintenance is performed at the ε + Ls moment. Their failure maintenance

## 355 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:355:24113a1a4dae)
probabilities are: PE1

## 356 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:356:5e2800e382f3)
4,b(TR) =

## 357 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:357:ebe2afc2e146)
∫ T

## 358 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:358:5feceb66ffc8)
0

## 359 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:359:886818fe3941)
∫ min(T+kt,ε+Ls)−x

## 360 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:360:88f610c1cf45)
T+(k−1)t−x pk fX(x) fY(y)dydx (21) PE2

## 361 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:361:5e2800e382f3)
4,b(TR) =

## 362 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:362:fd443b097b1b)
∫ min(T+kt,ε+Ls)

## 363 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:363:b71b3f9ebf81)
T+(k−1)t

## 364 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:364:886818fe3941)
∫ min(T+kt,ε+Ls)−x

## 365 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:365:f103062f0fa7)
0 fX(x) fY(y)dydx (22) PE3

## 366 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:366:5e2800e382f3)
4,b(TR) =

## 367 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:367:55252e44027b)
k−1

## 368 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:368:be27c7179a61)
∑

## 369 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:369:3762bf925b6f)
i=1

## 370 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:370:d0acc94ba39e)
∫ T+it

## 371 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:371:9946f425781a)
T+(i−1)t

## 372 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:372:886818fe3941)
∫ min(T+kt,ε+Ls)−x

## 373 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:373:bc82f9af8c8a)
T+(k−1)t−x pk−i fX(x) fY(y)dydx (23) According to Equations (19)–(23), the expected cost of the equipment in maintenance

## 374 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:374:fe5547748bfd)
scenario 5 EC5(T, t, ε, Ls) and the expected length EL5(T, t, ε, Ls) are as follows:

## 375 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:375:27a3d7342106)
EC5(T, t, ε, Ls) =

## 376 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:376:682fd834802c)
[ C f + (

## 377 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:377:2b8cb9209260)
ε + Ls− Tf

## 378 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:378:7f65491a6d20)
) C f w ] · [ PE1 4,a(TR) + PE2 4,a(TR) ] + ∞

## 379 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:379:be27c7179a61)
∑

## 380 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:380:9b19467654ae)
k=1

## 381 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:381:71dc727cdd01)
[ kCd + C f + (

## 382 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:382:2b8cb9209260)
ε + Ls− Tf

## 383 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:383:a6900665f8b0)
) C f w ] · [ PE1 4,b(TR) + PE2 4,b(TR) ] + ∞

## 384 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:384:be27c7179a61)
∑

## 385 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:385:4e5347e07e38)
k=2

## 386 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:386:71dc727cdd01)
[ kCd + C f + (

## 387 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:387:2b8cb9209260)
ε + Ls− Tf

## 388 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:388:bad0dff24c45)
) C f w ] ·PE3 4,b(TR) (24)

## 389 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:389:2c99009bd720)
EL5(T, t, ε, Ls) =

## 390 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:390:78d9ce976067)
∞

## 391 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:391:be27c7179a61)
∑

## 392 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:392:9b19467654ae)
k=1

## 393 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:393:da9cc5ca93c6)
(ε + Ls)·

## 394 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:394:a41ef7c427ad)
[ PE1 4,b(TR) + PE2 4,b(TR) ] + ∞

## 395 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:395:be27c7179a61)
∑

## 396 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:396:4e5347e07e38)
k=2

## 397 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:397:32a524da90bf)
(ε + Ls)·PE3

## 398 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:398:1af555861e1e)
4,b(TR)

## 399 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:399:3aab729f79d4)
+(ε + Ls)·

## 400 PDF p. 9: 3.4. Renewal Scenario 5 (da34a387eaaeb42e:p9:400:c4518b25a984)
[ PE1 4,a(TR) + PE2 4,a(TR) ] (25)

## 401 PDF p. 9: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p9:401:0fbc705b57a0)
3.5. Renewal Scenario 6 The sixth maintenance scenario is when the equipment fails at the Tf time and the spare parts state is 2, indicating that the spare parts are in stock before the failure, and the

## 402 PDF p. 9: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p9:402:c6c49bd0ef60)
lead time is L, meeting the ε + L≤ Tf . Depending on the range in which the equipment

## 403 PDF p. 9: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p9:403:3ff0e6b59979)
failure occurs, consider the following situations as shown in Figure 6.

## 404 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:404:2cd7182aa80a)
Systems 2023, 11, x FOR PEER REVIEW 10 of 18

## 405 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:405:f336efaef74f)
ELହ(T, t, ε, L௦) =෍ (ε+L ௦) ∙ൣ Pସ,௕

## 406 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:406:ffcd47c2794c)
ாభ (Tோ) +Pସ,௕

## 407 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:407:e9305c809bd3)
ாమ (Tோ)൧+෍ (ε+L ௦) ∙

## 408 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:408:2c88c4bf909b)
ஶ ௞ୀଶ ஶ ௞ୀଵ Pସ,௕ ாయ (Tோ)

## 409 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:409:38cf21170a7d)
+ (ε+L ௦) ∙ൣ Pସ,௔

## 410 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:410:edebb3748d74)
ாభ (Tோ) +Pସ,௔ ாమ (Tோ)൧ (25)

## 411 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:411:a91d2d38bd97)
3.5. Renewal Scenario 6 The sixth maintenance scenario is when the equipment fails at the T௙ time and the spare parts state is 2, indicating that the spare parts are in stock before the failure, and the

## 412 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:412:0785b816b5a2)
lead time is L, meeting the ε+L≤T ௙. Depending on the range in which the equipment

## 413 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:413:3ff0e6b59979)
failure occurs, consider the following situations as shown in Figure 6.

## 414 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:414:a709bc982fa3)
(a) ( b) (c) ( d)

## 415 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:415:a02b149e7794)
Figure 6. (a–d) The equipment fails at the T௙ moment and the spare parts state is 2. A detailed ex-

## 416 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:416:20421d4f5100)
planation of these figures is given below.

## 417 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:417:859f2e2a5bf8)
Figure 6a considers that the eq uipment failure occurs within [0, T], and is divided

## 418 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:418:b7fbcfde1d8e)
into two cases according to the relationship between the time of equipment defect and the

## 419 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:419:92b645d33c8c)
size of ε+L . Their maintenance probability is calculated as follows:

## 420 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:420:db59d207a736)
Pହ,௔

## 421 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:421:f77f80f8ec83)
ாభ (Tோ) =න න f௑(x)f௒(y)dydx

## 422 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:422:b5cd22a1f1d1)
்ି௫ ఌା௅ି௫ ఌା௅ ଴ (26) Pହ,௔

## 423 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:423:5f1508595728)
ாమ (Tோ) =න න f௑(x)f௒(y)dydx

## 424 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:424:a9003034dbf7)
்ି௫ ఌା௅ି௫ ் ఌା௅ (27)

## 425 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:425:7f5774cc0bd2)
Figure 6b considers that the equipment failure occurs in[T +(k−1 )t, T + kt], which

## 426 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:426:e1f04ff68ea6)
is divided into three situations according to the di fferent defect moments of the equip- ment. Their maintenance probability is as follows: Pହ,௕

## 427 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:427:fe84d92637d0)
ாభ (Tோ) =න න p ௞f௑(x)f௒(y)dydx

## 428 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:428:8746b47b5aee)
்ା௞௧ି௫ ்ା(௞ିଵ)௧ି௫ ் ଴ (28) Pହ,௕

## 429 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:429:5f1508595728)
ாమ (Tோ) =න න f௑(x)f௒(y)dydx

## 430 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:430:b628182a32c0)
்ା௞௧ି௫ ଴ ்ା௞௧ ்ା(௞ିଵ)௧ (29) Pହ,௕

## 431 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:431:9dc0d498936e)
ாయ (Tோ) =෍ න න p ௞ି௜ f௑(x)f௒(y)dydx

## 432 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:432:9a01d8eda829)
்ା௞௧ି௫ ்ା(௞ିଵ)௧ି௫ ்ା௜௧ ்ା(௜ିଵ)௧ ௞ିଵ ௜ୀଵ (30)

## 433 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:433:4d072ae5d7bc)
Figure 6. (a–d) The equipment fails at the Tf moment and the spare parts state is 2. A detailed

## 434 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:434:bd59daf6e4db)
explanation of these figures is given below.

## 435 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:435:0f1a423249e5)
Figure 6a considers that the equipment failure occurs within [0, T], and is divided into

## 436 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:436:037c66754f79)
two cases according to the relationship between the time of equipment defect and the size

## 437 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:437:ff24bf70198b)
of ε + L. Their maintenance probability is calculated as follows:

## 438 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:438:a4ab447ed0b5)
PE1

## 439 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:439:3347d7410a12)
5,a(TR) =

## 440 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:440:75f75ad1e917)
∫ ε+L

## 441 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:441:5feceb66ffc8)
0

## 442 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:442:6638e294f251)
∫ T−x

## 443 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:443:a3ffe45e8562)
ε+L−x

## 444 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:444:05261de0358a)
fX(x) fY(y)dydx (26) PE2

## 445 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:445:3347d7410a12)
5,a(TR) =

## 446 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:446:ebe2afc2e146)
∫ T

## 447 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:447:75cc8f0b95dc)
ε+L

## 448 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:448:6638e294f251)
∫ T−x

## 449 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:449:a3ffe45e8562)
ε+L−x

## 450 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:450:4d7b5f5fb267)
fX(x) fY(y)dydx (27)

## 451 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:451:cc840b308254)
Figure 6b considers that the equipment failure occurs in [T + (k− 1)t, T + kt], which

## 452 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:452:52682c275112)
is divided into three situations according to the different defect moments of the equipment. Their maintenance probability is as follows: PE1

## 453 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:453:ece65b660d10)
5,b(TR) =

## 454 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:454:ebe2afc2e146)
∫ T

## 455 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:455:5feceb66ffc8)
0

## 456 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:456:3f6b4ee0e990)
∫ T+kt−x

## 457 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:457:f1e8912fcfe5)
T+(k−1)t−x pk fX(x) fY(y)dydx (28) PE2

## 458 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:458:ece65b660d10)
5,b(TR) =

## 459 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:459:f4d60e06819e)
∫ T+kt

## 460 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:460:b71b3f9ebf81)
T+(k−1)t

## 461 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:461:3f6b4ee0e990)
∫ T+kt−x

## 462 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:462:4bb93c2b67ca)
0 fX(x) fY(y)dydx (29) PE3

## 463 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:463:ece65b660d10)
5,b(TR) =

## 464 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:464:55252e44027b)
k−1

## 465 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:465:be27c7179a61)
∑

## 466 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:466:3762bf925b6f)
i=1

## 467 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:467:d0acc94ba39e)
∫ T+it

## 468 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:468:9946f425781a)
T+(i−1)t

## 469 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:469:3f6b4ee0e990)
∫ T+kt−x

## 470 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:470:3842d7c995d7)
T+(k−1)t−x pk−i fX(x) fY(y)dydx (30)

## 471 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:471:bd95c2fa1a4f)
Figure 6c considers that the equipment failure occurs in [T + (k− 1)t, ε + L]. It is

## 472 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:472:78d41e180a7d)
divided into two situations according to the different defect moments of the equipment. Their maintenance probability is as follows: PE1

## 473 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:473:c028599f2df1)
5,c(TR) =

## 474 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:474:ebe2afc2e146)
∫ T

## 475 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:475:5feceb66ffc8)
0

## 476 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:476:3f6b4ee0e990)
∫ T+kt−x

## 477 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:477:a3ffe45e8562)
ε+L−x

## 478 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:478:652d99b1d864)
pk fX(x) fY(y)dydx (31) PE2

## 479 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:479:c028599f2df1)
5,c(TR) =

## 480 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:480:75f75ad1e917)
∫ ε+L

## 481 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:481:b71b3f9ebf81)
T+(k−1)t

## 482 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:482:3f6b4ee0e990)
∫ T+kt−x

## 483 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:483:a3ffe45e8562)
ε+L−x

## 484 PDF p. 10: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p10:484:16f019cac3ce)
fX(x) fY(y)dydx (32)

## 485 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:485:34766b231385)
Figure 6d considers that the equipment failure occurs in [ε + L, T + kt], which is

## 486 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:486:c4f0bf321f4e)
didvided into two situations according to the different defect moments of the equipment. Their maintenance probability is as follows: PE3

## 487 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:487:aa77425240e6)
5,d(TR) =

## 488 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:488:f4d60e06819e)
∫ T+kt

## 489 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:489:75cc8f0b95dc)
ε+L

## 490 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:490:3f6b4ee0e990)
∫ T+kt−x

## 491 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:491:e76fcd63145e)
0 fX(x) fY(y)dydx (33) PE4

## 492 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:492:aa77425240e6)
5,d(TR) =

## 493 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:493:55252e44027b)
k−1

## 494 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:494:be27c7179a61)
∑

## 495 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:495:3762bf925b6f)
i=1

## 496 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:496:d0acc94ba39e)
∫ T+it

## 497 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:497:9946f425781a)
T+(i−1)t

## 498 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:498:3f6b4ee0e990)
∫ T+kt−x

## 499 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:499:a3ffe45e8562)
ε+L−x

## 500 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:500:c9cc3669e476)
pk−i fX(x) fY(y)dydx (34)

## 501 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:501:7f67eb36be7c)
According to Equations (26)–(34), the expected cost of updating scenario 6EC6(T, t, ε, Ls)

## 502 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:502:2811b4162002)
and the expected lengthEL6(T, t, ε, Ls) are:

## 503 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:503:6dff851833b5)
EC6(T, t, ε, Ls) =

## 504 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:504:682fd834802c)
[ C f + (

## 505 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:505:f03a5b5e2108)
Tf− ε− L

## 506 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:506:681a4ced1207)
) Ch ] · [ PE1 5,a(TR) + PE2 5,a(TR) ] + ∞

## 507 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:507:be27c7179a61)
∑

## 508 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:508:9b19467654ae)
k=1

## 509 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:509:71dc727cdd01)
[ kCd + C f + (

## 510 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:510:f03a5b5e2108)
Tf− ε− L

## 511 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:511:8ecc0b32f784)
) Ch ] · [ PE1 5,b(TR) + PE2 5,b(TR) + PE1 5,c(TR) + PE2 5,c(TR) + PE3 5,d(TR) ] + ∞

## 512 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:512:be27c7179a61)
∑

## 513 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:513:4e5347e07e38)
k=2

## 514 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:514:71dc727cdd01)
[ kCd + C f + (

## 515 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:515:f03a5b5e2108)
Tf− ε− L

## 516 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:516:806869baffa8)
) Ch ] · [ PE3 5,d(TR) + PE4 5,d(TR) ] (35)

## 517 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:517:5cd186ac686e)
EL6(T, t, ε, Ls) = Tf·

## 518 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:518:9d504517d713)
[ PE1 5,a(TR) + PE2 5,a(TR) ] + ∞

## 519 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:519:be27c7179a61)
∑

## 520 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:520:9b19467654ae)
k=1

## 521 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:521:612ab4fc3783)
Tf· [ PE1 5,b(TR) + PE2 5,b(TR) + PE1 5,c(TR) + PE2 5,c(TR) + PE3 5,d(TR) ] + ∞

## 522 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:522:be27c7179a61)
∑

## 523 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:523:9b19467654ae)
k=1

## 524 PDF p. 11: 3.5. Renewal Scenario 6 (da34a387eaaeb42e:p11:524:1926a2607682)
Tf· [ PE3 5,b(TR) + PE4 5,d(TR) ] (36)

## 525 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:525:5739ecfb2093)
3.6. Joint Decision Model According to the expected cost and expected length of the equipment in all cases, a two-phase inspection and spare parts ordering strategy joint decision model with the

## 526 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:526:b261f66b9887)
minimum expected cost C(T, t, ε, Ls) per unit time is constructed as follows:

## 527 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:527:50ea77664281)
C(T, t, ε, Ls) = EC(T, t, ε, Ls)

## 528 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:528:1b00c5f1cb79)
EL(T, t, ε, Ls) = ∑6

## 529 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:529:97d64465d19a)
k=1 ECk(T, t, ε, Ls)

## 530 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:530:db39778cc489)
∑6

## 531 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:531:fec6ca4331da)
k=1 EL k(T, t, ε, Ls)

## 532 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:532:4b2ddc6ccc4d)
(37) Due to the wide application of the Weibull distribution in the field of reliability analysis, this paper uses the Weibull distribution method to describe the degradation process of equipment during a normal operation and defect phase. The probability density funtion of the Weibull distribution is as follows:

## 533 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:533:a03128e41210)
f (x, λ, k) = k

## 534 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:534:6bb5604cb68c)
λ

## 535 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:535:6c2903974d6e)
( x

## 536 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:536:6bb5604cb68c)
λ

## 537 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:537:5e23e4b0a1b3)
)k−1 e−( x

## 538 PDF p. 11: 3.6. Joint Decision Model (da34a387eaaeb42e:p11:538:ba9d5eafc742)
λ )k x≥ 0 (38)

## 539 PDF p. 11: 4. Numerical Examples (da34a387eaaeb42e:p11:539:b8fee70d7612)
4. Numerical Examples A large number of critical single components are found in industrial production equipment, such as small motors, battery packs, rolling bearings, etc. This article uses rolling bearings as an example to verify the validity of this model in industrial production.

## 540 PDF p. 11: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p11:540:a53d78fcd11a)
4.1. Model Solving Using Particle Swarm Optimization Algorithm First, we give a description of the nature of this optimization problem. As can be seen from the model, this is a nonlinear optimization problem. Specifically, it is an integer programming problem with four decision variables. The methods to solve such problem are not unique, there are currently common heuristic algorithms and some gradient descent algorithms, and NLopt also offers a range of nonlinear optimization algorithms. In this paper, the particle swarm optimization algorithm is used to solve the joint decision-making model, and the pseudocode for model solving is given. Here is a brief introduction to the particle swarm optimization algorithm and the selection of parameters in the algorithm is described in detail. The particle swarm optimization algorithm is a heuristic algorithm, proposed by American scholars Eberhart and Kennedy in 1995, which

## 541 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:541:5abc7ca6d38b)
continuously maintains the individual suboptimal solution by simulating the process of bird foraging in nature. It is worth noting that particles are limited by position and speed during iteration. The reason for implementing a position limit is that the decision variables in this model have a value range from zero to infinity. Taking into account the practical context, the four decision variables in this paper—the first stage detection time T, the

## 542 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:542:476a4cf5540d)
second stage detection time t, spare parts ordering time ε, and the urgent order lead time

## 543 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:543:09df1a12eda5)
Ls are all constrained to positive integers.

## 544 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:544:2a0925f9886b)
In Table 3 the symbol N is used to indicate the particle swarm size. Smaller population

## 545 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:545:faa08223fca6)
size is easy to fall into local optimum and larger scales can improve convergence but increase the amount of calculation. Since the objective function is a bit complex, 100 is enough here. There are a total of four decision variables in the model, so here the particle dimension D is set to four. If the number of iterations K is too small, the solution will be unstable, too large will be very time-consuming, there is no need, here K is set to 200. c1 and c2 are called learning factors, and it is acceptable to choose numbers between 0–4, and in general, c1 and c2 take the same number (not mandatory). Wmax and Wmin are called inertial weights, and the value of W is linearly reduced with the increase in the number of iterations, so that the algorithm has strong global convergence ability in the early stage and strong local convergence ability in the later stage. Any number between 0.4–2 is acceptable. Vmax and Vmin are the speed limits of particles, there are no specific requirements, and Vmax is generally set to the absolute value of Vmin.

## 546 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:546:bff17e72c2dc)
Table 3. Parameters related to PSO.

## 547 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:547:6a6a79ba2d22)
N D K c 1 c2 Wmax Wmin Vmax Vmin

## 548 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:548:51c3044797a9)
100 4 200 1.5 1.5 0.8 0.4 4 −4

## 549 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:549:4b6b313dbf39)
A description of the parameter in Equation (38): whereλ is the scale parameter and k is

## 550 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:550:57889dba3f3d)
the shape parameter. The normal stage and defect stage parameters of the equipment are set

## 551 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:551:8880d510f3f1)
to: λ1 = 17.24, k1 = 1.47; λ2 = 6.25, k2 = 1.14. The other parameters in the model are shown

## 552 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:552:360afaf00127)
in Table 2, where the time parameter unit is days, and the cost parameter unit is 10,000.

## 553 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:553:f464d97496ad)
Here, we need to pay attention when giving the parameters of the Weibull distribution:

## 554 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:554:554c59eb7d1f)
since the random variable x in the probability density function represents time, andλ in the

## 555 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:555:19309fd6bbb7)
Weibull distribution is the proportional parameter, the larger the proportional parameter, the curve of the probability density function will be shifted to the right. That is, that it has the characteristics of a right-biased distribution. The defect phase of the equipment occurs after the normal phase, and when the equipment runs for a considerable period of time (without failure), the probability density corresponding to the normal phase should

## 556 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:556:bf76bf16e5c6)
be greater than the probability density of the defect stage. This requires λ1 > λ2 to be

## 557 PDF p. 12: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p12:557:b445d0c11844)
established, and this model describes the degradation process of the equipment, so the shape parameter k satisfies k > 1. When actually using this model, it is necessary to select appropriate parameter values according to the different application scenarios. Algorithm 1 shows the process of the PSO algorithm.

## 558 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:558:e2ee5885d14d)
Algorithm 1. Joint decision model algorithm process. Step 1: Initialization process FOR each particle i FOR each dimension d Initialize the position xid and velocity vid randomly of each particle i; Plug in the initial solution to Formula (37) to obtain the personal best position pbest id of each particle

## 559 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:559:c756d7e4f676)
Initialize the population’s best position valuegbest = min(pbest id)

## 560 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:560:df9bf123cd18)
END FOR END FOR Step 2: Iterative optimization process.

## 561 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:561:7abcec365aa8)
Iteration K = 1

## 562 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:562:8397431db158)
DO FOR each particle i Calculate fitness value personal best position and value

## 563 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:563:ed1ba36d216f)
IF objective function C(T, t, ε, Ls) for each xid < pbest id

## 564 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:564:1f8359da944d)
pbest id = C(T, t, ε, Ls) for each xid

## 565 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:565:de093685498a)
pbest id = xid

## 566 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:566:fac6f55d1265)
END IF END FOR Choose the particle having the best fitness value as the pid gbest FOR each particle i FOR each dimension d Calculate the dynamic inertia weight value.

## 567 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:567:30bea8bef80c)
w = Wmax − (Wmax− Wmin )∗ i/K;

## 568 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:568:4caea8680bb5)
Maintenance position and velocity values.

## 569 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:569:95ad10b3b5f8)
vid = w∗ vid + c1∗ rand∗ (pbest id− xid) + c2∗ rand∗

## 570 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:570:33525ea0049e)
( pid gbest− xid ) ;

## 571 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:571:ab0bb68bb208)
xid = xid + vid;

## 572 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:572:76d46c3cbd3f)
Boundary condition handling. i f (vid > Vmax )|| (vid < Vmin )

## 573 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:573:15215ca3c049)
vid = rand ∗ (Vmax− Vmin ) + Vmin ;

## 574 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:574:2fcbadf81bd2)
END FOR END FOR % Use gb to record the historical global best solution.

## 575 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:575:3c7ed0d1fb6d)
gb = pid

## 576 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:576:c9c4e8fdf3c9)
gbest ;

## 577 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:577:c7486589e764)
K = K + 1

## 578 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:578:98e3e843bdeb)
%When the number of iterations reaches K, the iteration process ends. The best solution obtained

## 579 PDF p. 13: 4.1. Model Solving Using Particle Swarm Optimization Algorithm (da34a387eaaeb42e:p13:579:e155dd319dab)
in each iteration will be obtained, and the largest gb is the global best solution: C(T∗, t∗, ε∗, L∗s )

## 580 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:580:98d779fc5cc6)
4.2. Sensitivity Analysis

## 581 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:581:14f3cb369abb)
According to the model parameters in Table 2, the algorithm parameters in Table 3

## 582 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:582:5173f27d83e4)
and the equipment degradation process distribution parameters, the PSO algorithm is used to solve the model, and the suboptimal solution is as follows. The detection time

## 583 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:583:fe91d89fc0d2)
of the first stage, T∗ = 22, t∗ = 5, ε∗ = 14, L∗

## 584 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:584:2e46b7baae63)
s = 4, and the minimum unit time cost is

## 585 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:585:e14f3b32e96a)
C(T∗, t∗, ε∗, L∗

## 586 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:586:76cf8ce12f9a)
s ) = 1.3021 under the optimal combination strategy. Then, the decision vari-

## 587 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:587:15c1f870f422)
ables are set to be optimized in the model Ls fixed value, that is, Ls = L, indicating that

## 588 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:588:2f8f09c8c6d8)
the model adopts a fixed lead time, and the suboptimal solution can be obtained by using

## 589 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:589:6aa59b2f9d7d)
the PSO algorithm again, T∗ = 20, t∗ = 3, ε∗ = 13, and the minimum unit time cost is

## 590 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:590:dadfd0a0b6ed)
C(T∗, t∗, ε∗) = 1.3611. From 1.3021 < 1.3611. The detection strategy proposed in this paper

## 591 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:591:11d31f379a81)
is better than the detection strategy with a fixed lead time. Since the objective function contains four decision variables in order to explore the change of the minimum unit time cost with any decision variable, it is necessary to fix any three of the decision variables, and plot the change curve of the minimum unit time cost C with the first stage detection time T,

## 592 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:592:c267952c16cb)
the second stage detection cycle t, spare parts order time ε, and emergency order lead time

## 593 PDF p. 13: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p13:593:085e4a1efb32)
Ls, as shown in Figure 7

## 594 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:594:9d85d12e5cee)
Systems 2023, 11, x FOR PEER REVIEW 14 of 18

## 595 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:595:7d5863c917db)
contains four decision variables in order to explore the change of the minimum unit time cost with any decision variable, it is necessary to fix any three of the decision variables, and plot the change curve of the minimum unit time cost C with the first stage detection

## 596 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:596:fb1e40bc8eb1)
time T, the second stage detection cycle t, spare parts order time ε, and emergency order

## 597 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:597:dd03493c683d)
lead time L௦, as shown in Figure 7

## 598 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:598:a709bc982fa3)
(a) ( b) (c) ( d)

## 599 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:599:87a74e72d34c)
Figure 7. (a) Curve of expected cost per unit time as a function of the second phase detection cycle;

## 600 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:600:3f35be009df9)
(b) A curve of expected cost per unit time as a function of the first stage detection time; (c) A curve of expected cost per unit time as a result of when spare parts are ordered; (d) The curve of expected cost per unit time as a result of the lead time for urgent orders.

## 601 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:601:5412fab7a572)
As shown in Figure 7a, C decreases first and then increases with the increase in the

## 602 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:602:23358f84405e)
first stage detection time T, which is also intuitively predicted. Because the first stage of testing time T is very small, the number of times the equipment needs to be tested will obviously increase, the required testing cost will be very large. When T gradually in- creases, the number of times the equipment needs to be tested will naturally decrease, here the detection refers to the equipment from the beginning of work to the first detection of defects (or failure shutdown) during the inspection. However, when T increases to a critical value, C does not decrease anymore, because when T is very large, it is very likely that the equipment will enter a defect state and fail before the first detection, and this result is discussed in more detail here. The first case is that the equipment enters the defect state before T but does not fail due to the influence of imperfect detection. A false negative event occurs at the T moment, so the increase in T leads to a decrease in the probability of the equipment being detected as a defect, which in turn leads to an increase in the cost of fault maintenance, which is manifested as an increase in C. The second case is that the

## 603 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:603:87a74e72d34c)
Figure 7. (a) Curve of expected cost per unit time as a function of the second phase detection cycle;

## 604 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:604:1405b2057805)
(b) A curve of expected cost per unit time as a function of the first stage detection time; ( c) A curve of expected cost per unit time as a result of when spare parts are ordered; (d) The curve of expected cost per unit time as a result of the lead time for urgent orders.

## 605 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:605:5412fab7a572)
As shown in Figure 7a, C decreases first and then increases with the increase in the

## 606 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:606:a9c43793446d)
first stage detection time T, which is also intuitively predicted. Because the first stage of testing time T is very small, the number of times the equipment needs to be tested will obviously increase, the required testing cost will be very large. When T gradually increases, the number of times the equipment needs to be tested will naturally decrease, here the detection refers to the equipment from the beginning of work to the first detection of defects (or failure shutdown) during the inspection. However, when T increases to a critical value, C does not decrease anymore, because when T is very large, it is very likely that the equipment will enter a defect state and fail before the first detection, and this result is discussed in more detail here. The first case is that the equipment enters the defect state before T but does not fail due to the influence of imperfect detection. A false negative event occurs at the T moment, so the increase in T leads to a decrease in the probability of the equipment being detected as a defect, which in turn leads to an increase in the cost of fault maintenance, which is manifested as an increase inC. The second case is that the equipment fails before T, which obviously leads to an increase in the cost of failure maintenance, which also manifests itself as an increase in C.

## 607 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:607:1caf76c01f14)
As shown in Figure 7b, C decreases and then increases with the increase in the second

## 608 PDF p. 14: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p14:608:7073faec0cec)
stage detection cycle t, which is similar to the explanation of C with the increase in the first stage detection time T first decreases and then increases, when T takes a smaller value, the

## 609 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:609:6d011e6d275a)
equipment required for testing costs will increase, when exceeding a certain critical value, because the detection is not perfect, the equipment may fail in the process of waiting for the next test, resulting in a larger fault maintenance cost, manifested as the increase in C.

## 610 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:610:cac647b28107)
Figure 7c shows that C first decreases and then increases with the increase in spare

## 611 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:611:a88d1794a1b7)
parts ordering time ε which is well explained because the spare parts ordering time ε

## 612 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:612:55fb704589e2)
represents premature holding of spare parts, which will lead to an increase in the cost

## 613 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:613:4a4844ad78a7)
of ownership. If ε is too large, it means that the equipment has failed to order spare

## 614 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:614:4b9f6da2fe9c)
parts, which obviously increases the penalty cost of waiting for spare parts. Especially for expensive spare parts and equipment susceptible to environmental influences, the choice

## 615 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:615:6df12a716e27)
of ordering time ε the impact on C will be more obvious.

## 616 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:616:431c0a839dce)
Figure 7d shows that C decreases first and then increases with the increase in the

## 617 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:617:47abb282b146)
emergency order lead time Ls, this change is intuitive and a detailed explanation is given

## 618 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:618:080326aae3c5)
below. From Ce = k(L− Ls), it can be seen that the additional cost of emergency ordering

## 619 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:619:42f94b5a5b6f)
is linearly related to Ce Ls, and the Ce decreases as the Ls increases, which explains the first

## 620 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:620:e543ef5d7e1d)
half of Figure 6d: Consider an extreme case, when the Ls is infinitely close to zero, the Ce at

## 621 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:621:93cd4b2f692a)
this time will be large, which means that there is a huge cost to make an emergency order at this time. Of course this does not happen in reality because spare part orders always take a certain amount of time to reach inventory. As the Ls increases, the additional costs required Ce decrease. However, when the Ls increases to a critical value, although the Ce will decrease. The expected cost C per unit time will not decrease again but gradually increase because when the Ls is larger (Ls < L), the equipment still has to wait for a long time for spare parts to arrive, that is, the maintenance failure penalty cost is not reduced by much when the emergency order is taken, and an additional cost is to be borne by it, so C does not decrease but instead increases. The change of C with Ls also shows the rationality of increasing the emergency ordering scheme and that setting the optimal Ls value can make the model more flexible and in line with the actual situation.

## 622 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:622:ee1dc868613a)
Table 4 shows the suboptimal solution and optimal value of the model when the

## 623 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:623:3d294b0ce5a9)
probability of a false negative event occurrence p takes different values while keeping other parameters unchanged. It can be seen from the table that with the increase in p, the suboptimal solution of the first stage of the detection cycle T∗ and the spare parts ordering

## 624 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:624:3c9c6e85e941)
time ε∗ gradually increases because the increase in p increases the number of false negative

## 625 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:625:a40ba0090c7a)
events, resulting in an increase in testing costs. Decision-makers will reduce the cost of testing by increasing the first stage of detection time and increase the spare parts ordering time to reduce the cost of ownership, thereby reducing the expected cost per unit time.

## 626 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:626:2aa0713286d9)
Table 4. The suboptimal solution and optimal value under different values of p.

## 627 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:627:1947b67c7857)
p Fixed Lead Time Detection Strategy Consider Detection Strategies for Urgent Orders

## 628 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:628:0f0864eac654)
T* t* ε* C

## 629 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:629:32ebb1abcc1c)
(

## 630 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:630:cecd1ffbc705)
T*,t*,ε*

## 631 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:631:ba5ec51d07a4)
)

## 632 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:632:b916faafaf17)
T* t* ε* L*s C

## 633 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:633:32ebb1abcc1c)
(

## 634 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:634:9082cc186c6d)
T*,t*,ε*,L*s

## 635 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:635:ba5ec51d07a4)
)

## 636 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:636:b1a48b71c1e6)
0 17 4 10 1.2996 19 3 11 6 1.2685

## 637 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:637:dbd7d17aaefe)
0.2 18 3 11 1.3302 20 3 13 4 1.2897

## 638 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:638:714586ea7903)
0.4 20 3 13 1.3611 22 5 14 4 1.3021

## 639 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:639:549c726bce3a)
0.6 23 3 16 1.3957 25 4 17 5 1.3554

## 640 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:640:20511c5cfc15)
0.8 29 4 22 1.4290 28 6 25 4 1.3970

## 641 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:641:b343b83e048e)
Table 5 shows the sensitivity analysis results of each cost parameter in the model that

## 642 PDF p. 15: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p15:642:74f892446125)
increases by 30% when it is unchanged. It can be seen that when the detection cost Cd and the preventive maintenance cost Cp increase, in order to obtain the minimum detection cost per unit time, the first stage detection time will increase and the detection cycle will decrease accordingly. When the cost of fault maintenance C f increases with C f w, the occurrence of faults can be reduced by increasing the detection frequency, so as to obtain the minimum cost; The increase in the Ch of holding costs has led decision makers to increase the time it takes to order spare parts to reduce the cost of holding spare parts in inventory. The lead time for emergency orders is only affected by C f w, because there are only two situations

## 643 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:643:c1d76d1aa43d)
that trigger urgent orders. One is when the equipment is detected to be defective and the spare parts state is zero, and the other is when the equipment fails, and the spare parts state is zero. The purpose of the increased emergency ordering strategy is to reduce the penalty cost of spare parts in both cases. In the first case, although the Cp w increases, the L∗ s does not change. One of the reasons is that the spare parts are already in stock when the defect is detected, and naturally there is no corresponding Cp w, and the second reason is that Cp w is a small value relative to C f w, so it has no effect on L∗ s . In the second case, as the C f w increases, the L∗ s needs to be reduced to reduce the penalty cost in the event of a failed maintenance. Finally, it can be observed that the expected cost per unit time is not sensitive to Cp w, because the cost of holding spare parts is Ch < Cp w, so the optimal decision is more inclined to hold spare parts before the equipment detects a defect, which is similar to the explanation of the effect of Cp w on L∗ s . In summary, the optimal decision of equipment maintenance and spare parts ordering is affected by the combination of various parameters, so it is necessary to consider the joint optimization of preventive maintenance decisions for imperfect detection and spare parts ordering.

## 644 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:644:8aa488f6d37f)
Table 5. Cost parameter sensitivity analysis results.

## 645 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:645:bf21c6f383c9)
Parameter Consider Detection Strategies for Urgent Orders

## 646 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:646:b916faafaf17)
T* t* ε* L*s C

## 647 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:647:32ebb1abcc1c)
(

## 648 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:648:9082cc186c6d)
T*,t*,ε*,L*s

## 649 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:649:ba5ec51d07a4)
)

## 650 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:650:52ff34590786)
Cd 1.3 23 5 15 4 1.3158 + 1.05%

## 651 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:651:c051a7441124)
Cp 13 25 6 16 4 1.3349 + 2.52%

## 652 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:652:1e5be881fe84)
C f 31.2 20 4 14 4 1.4297 + 9.8%

## 653 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:653:53ec9e140787)
Ch 1.04 25 5 17 4 1.3185 + 1.26%

## 654 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:654:aff3b3ceb8fc)
Cp

## 655 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:655:8dc0ece29ecd)
w 1.56 22 5 13 4 1.3044 + 0.1%

## 656 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:656:1c74e7d99c73)
C f

## 657 PDF p. 16: 4.2. Sensitivity Analysis (da34a387eaaeb42e:p16:657:3e681d2b34fa)
w 25.75 19 4 11 3 1.3461 + 3.38%

## 658 PDF p. 16: 5. Conclusions (da34a387eaaeb42e:p16:658:0b3c0cbcda8f)
5. Conclusions This paper proposes a new joint decision-making model for equipment maintenance and spare parts ordering that is more realistic and effective in dealing with the uncertain- ties of delivery time and the effects of imperfect detection. By integrating a two-phase inspection methodology and an emergency ordering mechanism, our proposed model offers a heightened level of adaptability and responsiveness in order to optimize decisions regarding preventive maintenance and reduce costs over a given time period. Under the condition of keeping the parameters fixed, the maintenance cost per time obtained by the proposed model is 1.3021, compared to 1.3611 in the original model. By comparison, the improved model can effectively reduce maintenance costs. Our findings emphasize the importance of considering the practical issues encountered in actual production, such as unexpected equipment failures and uncertain delivery times. In future research, we will consider extending the single component system model to systems with several identical components and adding constraints on related resources, such as the availability of spare parts. In general, our approach presents a promising solution for manufacturers seeking to enhance their equipment maintenance strategies and minimize operational expenses. Author Contributions: Methodology, Y.H.; software, Y.H.; validation, Y.H. and Z.G.; formal analysis,

## 659 PDF p. 16: 5. Conclusions (da34a387eaaeb42e:p16:659:1bb08ba7b119)
Y.H.; writing—original draft preparation, Y.H.; All authors have read and agreed to the published version of the manuscript. Funding: This research was funded by the Science Research Project of Anhui Higher Education Institutes (No. 2022AH040050). Data Availability Statement: Not applicable. Conflicts of Interest: The authors declare no conflict of interest.
