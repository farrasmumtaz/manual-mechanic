# Hybrid Explainable AI Framework for Predictive Maintenance of Aeration Systems in Wastewater Treatment Plants

Authors: Daniel Voipan; Andreea Elena Voipan; Marian Barbu
Source: https://doi.org/10.3390/w17172636
License: CC-BY-4.0
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (a36d2a94046e43a3:p1:1:373a2afd9d13)
Abstract Aeration systems are among the most energy-intensive components of wastewater treat- ment plants (WWTPs), consuming up to 75% of total electricity while being prone to performance degradation caused by diffuser fouling and pressure losses. Traditional main- tenance strategies are largely reactive or preventive, leading to inefficient interventions, higher operational costs, and limited fault anticipation. This study addresses the need for an advanced predictive maintenance framework capable of early detection and differenti- ation of multiple aeration system faults. Using the Benchmark Simulation Model No. 2 (BSM2), two representative degradation scenarios—acute airflow pressure loss and chronic diffuser fouling—were simulated to generate a labeled dataset. A hybrid machine learning approach was developed, combining Random Forest-based feature selection with Long Short-Term Memory (LSTM) neural networks for temporal, multi-label fault classification. To enhance interpretability and operator trust, SHapley Additive exPlanations (SHAP) were applied to quantify feature contributions and provide transparent model predictions. The results show that the proposed framework achieves over 94% detection accuracy and provides early warnings compared to static threshold-based methods. The integration of explainable AI ensures actionable insights for maintenance planning. This approach supports more energy-efficient, reliable, and sustainable operation of WWTP aeration

## 2 PDF p. 1: Abstract (a36d2a94046e43a3:p1:2:859af4e84ba4)
systems and offers a benchmark methodology for future predictive maintenance research. Keywords: predictive maintenance; aeration systems; wastewater treatment; LSTM; explainable AI; SHAP

## 3 PDF p. 1: 1. Introduction (a36d2a94046e43a3:p1:3:80d6a89558e9)
1. Introduction Wastewater treatment plants (WWTPs) are important infrastructures that protect both ecosystems and public health of citizens through the processes of removing organic pollutants, nutrients and pathogens from municipal and industrial effluents. Biological treatment, especially through the activated sludge process, remains the basis of modern wastewater management [ 1]. In this process, aeration becomes vital by providing the necessary oxygen for microbial degradation of organic matter and allowing the biological removal of nitrogen through nitrification and denitrification. Due to its high energy consumption, aeration reaches approximately 40–75% of the total electricity consumption of WWTPs [2,3], making it a main target for ongoing research in the field of operational optimization for cost reduction [4]. Water 2025, 17, 2636 https://doi.org/10.3390/w17172636

## 4 PDF p. 2: 1. Introduction (a36d2a94046e43a3:p2:4:30d69c05d329)
Aeration performance can progressively deteriorate due to factors such as mechanical wear, diffuser fouling, or imbalances in airflow distribution. These degradations not only compromise oxygen transfer efficiency (OTE) but also increase energy consumption and destabilize biological treatment processes [5]. In addition to operational costs, inefficient aeration can also lead to environmental consequences such as higher greenhouse gas emissions due to blower energy consumption, and also lower effluent quality (EQ) due to oxygen-limited microbial processes [6–8]. Early detection and mitigation of these defects remain challenging, as degradation signals are often nonlinear and dynamic, and direct monitoring of diffuser performance is not always feasible or financially viable in full- scale plants. Analyzing traditional maintenance strategies in WWTPs reveals that they have been predominantly reactive, involving repairs after the immediate occurrence of failures, rather than preventive, with scheduled checks and interventions at fixed intervals [9]. Although preventive maintenance could reduce downtime in the event of unexpected problems, it can also lead to excessive maintenance, which may encompass premature replacement of components and suboptimal allocation of resources. It has in fact emerged as a promising alternative, using real-time sensor data, process knowledge and machine learning (ML)

## 5 PDF p. 2: 1. Introduction (a36d2a94046e43a3:p2:5:a5520e65debd)
models to predict failures before critical functional problems occur [10]. However, most predictive maintenance efforts in the water sector have focused on mechanical equipment such as pumps and blowers, with limited attention to aeration diffusers, which are particu- larly susceptible to various degradation modes, becoming energy-intensive in scenarios such as fouling and pressure loss [9,10]. Therefore, several technical challenges limit the implementation of predictive main- tenance for aeration systems. First, treatment plants operate under extremely dynamic influent conditions, introducing a continuous variability that complicates the detection of abnormal conditions [11]. Second, available sensor measurements, such as dissolved oxy- gen (DO) or airflow rates (Qair), provide only indirect indications of the diffuser condition, making early detection of incipient defects difficult [12]. Third, degradation processes can exhibit both acute behaviors such as sudden pressure drops due to valve blockage, and chronic patterns represented by scenarios such as gradual fouling caused by biofilm accu- mulation, ultimately requiring predictive models capable of distinguishing the dynamics of multiple failures, not just a few [13,14]. Ultimately, for operational and regulatory accep- tance in real treatment plants, data-driven solutions must deliver explainable predictions to plant operators, enabling them to understand and trust the automated maintenance recommendations [15].

## 6 PDF p. 2: 1. Introduction (a36d2a94046e43a3:p2:6:1453aad37788)
The rapid digital transformation of WWTPs, supported by Supervisory Control and Data Acquisition (SCADA) systems, Industrial Internet of Things (IIoT) sensors, and advanced analytics, offers new opportunities for data-driven maintenance [ 16,17]. ML and deep learning (DL) techniques have shown promise in capturing complex process dynamics, detecting anomalies, and forecasting equipment failures [10]. Ensemble methods, such as Random Forests (RF), provide robust classification capabilities and valuable feature importance scores, enabling the selection of informative process variables and reducing data dimensionality. Meanwhile, Long Short-Term Memory (LSTM) neural networks (NNs), a type of recurrent architecture, excel at modeling temporal dependencies in multivariate time-series data, making them well-suited for detecting both abrupt and progressive degradation events [18]. Despite these advances, existing research in the field of predictive maintenance of aera- tion has limitations. Many studies develop separate models for individual failures without providing a unified framework for detecting multiple failures [19]. The interpretability of the models remains insufficiently explored, with most high-performance algorithms operat-

## 7 PDF p. 3: 1. Introduction (a36d2a94046e43a3:p3:7:46a6ebafd66c)
ing as black boxes, limiting user confidence and ultimately the adoption of these models by regulations in force [20]. Furthermore, few studies validate predictive maintenance models in standardized reference environments, which obstructs reproducibility and comparisons between studies [21]. To address these gaps, this study proposes a hybrid predictive maintenance frame- work specifically designed for aeration systems in WWTPs. Using Benchmark Simulation Model No. 2 (BSM2), two representative degradation scenarios—acute pressure loss and chronic diffuser fouling—are simulated to generate a comprehensive and labeled dataset. The framework combines RF-based feature selection to identify the most relevant process variables involved in the analysis of aeration systems, LSTM NNs for temporal detection of multiple failures, and Explainable Artificial Intelligence (XAI) techniques, particularly SHapley Additive exPlanations (SHAP), to provide transparent and interpretable predic- tions beyond the black box. Extensive experimental evaluations demonstrate that the proposed model achieves high detection accuracy, effectively distinguishes between differ- ent degradation dynamics, and provides interpretable results that can improve operator decision-making. By developing explainable predictive maintenance strategies based on relevant data, this work contributes to more energy-efficient and reliable WWTPs opera-

## 8 PDF p. 3: 1. Introduction (a36d2a94046e43a3:p3:8:6b09a284014a)
tions, while promoting sustainable infrastructure management and a potential practical guide for implementing these findings.

## 9 PDF p. 3: 2. Theoretical Background and Related Work (a36d2a94046e43a3:p3:9:91b5c1aeadd9)
2. Theoretical Background and Related Work

## 10 PDF p. 3: 2.1. Aeration Systems and Common Faults (a36d2a94046e43a3:p3:10:d26131e208d7)
2.1. Aeration Systems and Common Faults Failures in aeration systems rarely manifest as abrupt breakdowns. More commonly, they evolve silently over extended periods, gradually eroding system performance. For example, diffuser fouling develops as biofilms, mineral deposits, or suspended solids slowly accumulate on the diffuser membranes [22]. This buildup progressively reduces OTE, forcing blowers to work harder to maintain DO levels, which in turn drives up energy consumption [23]. Similarly, localized pressure drops often start with minor valve blockages or small leaks in the air distribution network [24]. These seemingly insignificant issues can cause uneven airflow distribution across diffusers, leading to pockets of under- aerated zones in the biological reactors [ 25]. Left unaddressed, such imbalances impair nitrification and denitrification processes, ultimately compromising EQ. One of the main challenges is that these degradations are subtle and nonlinear: early signals are often masked by normal fluctuations in influent load, temperature changes, or sensor noise. Operators typically only notice the problem once performance has deterio- rated enough to trigger alarms or affect compliance with environmental regulations. At that stage, interventions are reactive and often involve emergency repairs or premature component replacement—both costly and disruptive [9,10]. Understanding how these faults develop and interact with plant operations is neces-

## 11 PDF p. 3: 2.1. Aeration Systems and Common Faults (a36d2a94046e43a3:p3:11:dd9a4daacbc2)
sary for designing predictive maintenance strategies capable of detecting incipient degra- dation long before it causes significant operational or environmental impacts. The most frequently observed faults in aeration systems can be grouped into four main categories. Each has distinct root causes and operational consequences, but diffuser fouling

## 12 PDF p. 3: 2.1. Aeration Systems and Common Faults (a36d2a94046e43a3:p3:12:6a0150d6721b)
and pressure loss stand out as the most prevalent and energy-intensive issues. Table 1

## 13 PDF p. 3: 2.1. Aeration Systems and Common Faults (a36d2a94046e43a3:p3:13:e28f47649cf2)
summarizes these fault types, linking them to their common causes and the way they affect process efficiency.

## 14 PDF p. 4: 2.1. Aeration Systems and Common Faults (a36d2a94046e43a3:p4:14:ea935396891c)
Table 1. Common aeration system faults, causes, and operational impacts.

## 15 PDF p. 4: 2.1. Aeration Systems and Common Faults (a36d2a94046e43a3:p4:15:a69d74f06a23)
Fault Type Common Causes Operational Impact Pressure loss [13,14,24] Partial valve blockages; pipeline leaks; uneven airflow Reduced airflow delivery; low DO levels; impaired nitrification Diffuser fouling [13,22–24] Biofilm accumulation; mineral scaling; suspended solids deposits Gradual loss of OTE; increased blower energy demand Mechanical water [11,15,25] Aging or physical damage of blowers, valves, and diffusers Airflow imbalances; increased noise; overall aeration inefficiency Sensor/control failures [12,15,17] Malfunctioning DO sensors or actuators Suboptimal aeration control; indirect deterioration of effluent quality Among these categories, diffuser fouling and pressure loss have the greatest impact on energy usage and operational reliability. Research indicates that timely detection and targeted interventions can reduce aeration energy costs by up to 20% and extend diffuser lifespan by several years [ 26,27]. However, identifying these faults in their early stages remains challenging due to the dynamic nature of wastewater processes and the lack of direct monitoring tools for diffuser conditions.

## 16 PDF p. 4: 2.2. Predictive Maintenance in Wastewater Treatment (a36d2a94046e43a3:p4:16:767a309d6119)
2.2. Predictive Maintenance in Wastewater Treatment Maintenance in WWTPs has traditionally been reactive or preventive—operators ei- ther repair equipment after it fails or replace components based on fixed schedules [ 9]. While these strategies can prevent catastrophic breakdowns, they are inherently ineffi- cient: unexpected faults disrupt operations, and scheduled maintenance often results in unnecessary interventions and inflated costs. Predictive maintenance offers a different path. Instead of waiting for failures or replacing parts prematurely, it uses real-time sensor data, process simulations, and ML models to detect early signs of degradation and schedule interventions only when they are

## 17 PDF p. 4: 2.2. Predictive Maintenance in Wastewater Treatment (a36d2a94046e43a3:p4:17:b1a409c51577)
truly needed. Table 2 compares the key characteristics of these maintenance approaches.

## 18 PDF p. 4: 2.2. Predictive Maintenance in Wastewater Treatment (a36d2a94046e43a3:p4:18:9ad07bf4afc5)
Table 2. Comparison of traditional and predictive maintenance strategies in WWTPs.

## 19 PDF p. 4: 2.2. Predictive Maintenance in Wastewater Treatment (a36d2a94046e43a3:p4:19:7669b2b9ba89)
Strategy Description Advantages Limitations Reactive [9,19] Repairs only after equipment failure Simple implementation; no upfront monitoring costs High unplanned downtime; environmental compliance risks Preventive [9,21] Scheduled inspections and replacements Reduced catastrophic failures; predictable maintenance Over-maintenance; higher operational costs Predictive [10,17,20] Uses sensors and models to forecast degradation Optimized scheduling; early fault detection; energy savings [26] Requires monitoring infrastructure and advanced data-driven models

## 20 PDF p. 5: 2.2. Predictive Maintenance in Wastewater Treatment (a36d2a94046e43a3:p5:20:9ebd954be2bc)
Shifting from reactive or preventive approaches to predictive maintenance represents more than just a technological upgrade—it changes how operators think about reliability. Predictive strategies continuously adapt to actual equipment conditions rather than relying on static schedules. For aeration systems, this means detecting fouling or pressure losses before they significantly affect OTE, allowing maintenance teams to intervene early, reduce downtime, and avoid unnecessary energy waste [28]. Current Applications in WWTPs and Research Gaps Recent research has shown promising results for predictive maintenance in various components of WWTPs. For example, vibration and electrical current monitoring have been used to detect bearing wear in pumps and motors [29,30], while data-driven diagnostics have identified mechanical imbalances in blowers and compressors [29,31]. Instrumentation and control systems have benefited from predictive sensor calibration and actuator fault detection [32,33]. While efforts to predict aeration system failures are under development, they remain less advanced. Studies have estimated diffuser fouling rates by analyzing DO patterns and Qair distribution [14], laying the foundation for more sophisticated models. However, most current approaches still rely on static thresholds or simple statistical methods that fail to capture the nonlinear and time-dependent degradation observed in real-world operations [12,20].

## 21 PDF p. 5: 2.2. Predictive Maintenance in Wastewater Treatment (a36d2a94046e43a3:p5:21:3c92e8229da2)
Although these studies mark significant progress toward predictive maintenance in WWTPs, they also highlight the absence of comprehensive and unified solutions for managing concurrent faults and complex temporal dynamics. Section 2.5 details these research gaps and introduces our proposed framework.

## 22 PDF p. 5: 2.3. Machine Learning and Deep Learning Applications (a36d2a94046e43a3:p5:22:d73976f5323e)
2.3. Machine Learning and Deep Learning Applications With the increasing availability of high-frequency sensor data and modern SCADA systems, WWTPs are entering a new era of digital process monitoring. These technologies enable continuous tracking of a wide range of process variables and the detection of subtle patterns that were previously invisible to operators. Traditional fault detection techniques—manual thresholds or basic statistical analyses— struggle to keep pace with the highly nonlinear and dynamic behavior of biological treat- ment processes [ 21]. As a result, many early-warning opportunities are missed, and maintenance remains reactive rather than proactive. ML methods, such as decision trees and ensemble techniques, have begun to fill this gap. They can process multivariate data streams and detect anomalies with much greater sensitivity than conventional approaches. However, most of these models focus on static snapshots of the process. They are less effective when degradation occurs over time, as in the case of gradual fouling of diffusers, or when sudden failures such as pressure drops need to be distinguished from normal fluctuations. DL approaches address this challenge by modeling temporal dynamics directly. Re- current Neural Networks (RNNs), and particularly LSTM architectures, are well suited for learning patterns from time-series data, capturing both short-term events and long-

## 23 PDF p. 5: 2.3. Machine Learning and Deep Learning Applications (a36d2a94046e43a3:p5:23:d4e68f79dde5)
term degradation trends. When combined with feature selection methods such as RF, these models create a hybrid solution that balances predictive accuracy, robustness, and computational efficiency [34]. This interconnection is especially relevant for predictive maintenance in aeration systems, where datasets are high-dimensional, process dynamics are time-dependent, and reliable early detection of failures can significantly reduce energy costs and improve operational stability.

## 24 PDF p. 6: 2.3.1. Random Forest (RF) for Feature Selection (a36d2a94046e43a3:p6:24:14711780b8fc)
2.3.1. Random Forest (RF) for Feature Selection RF has become a practical choice for handling the complexity of WWTP datasets because instead of relying on a single decision tree, RF builds an ensemble of trees, each trained on a slightly different subset of the data. At every split, it considers only a random selection of features, which reduces overfitting and improves robustness. The final predic- tion is obtained through majority voting across all trees, making RF particularly effective in noisy, high-dimensional environments like aeration systems [35]. What makes RF especially valuable for predictive maintenance is not just its classification power, but its ability to highlight which variables matter most. As the model trains, it quantifies the contribution of each feature by measuring how much it decreases classification uncertainty across the ensemble. This produces a ranked list of feature importance scores that allows engineers and data scientists to focus on the variables that truly influence system’s health [35]. In our approach, we use RF as a preprocessing step to reduce data dimensionality before training the more computationally demanding LSTM network. By filtering out redundant or weakly informative variables, we make temporal modeling more efficient while preserving predictive accuracy [36].

## 25 PDF p. 6: 2.3.1. Random Forest (RF) for Feature Selection (a36d2a94046e43a3:p6:25:f85ceb22c9ef)
Figure 1 illustrates this dual role of RF:

## 26 PDF p. 6: 2.3.1. Random Forest (RF) for Feature Selection (a36d2a94046e43a3:p6:26:6fa16e0f0685)
• Figure 1a shows the ensemble working as a classifier, combining multiple decision

## 27 PDF p. 6: 2.3.1. Random Forest (RF) for Feature Selection (a36d2a94046e43a3:p6:27:6eec22202e77)
trees into a final decision (healthy vs. faulty).

## 28 PDF p. 6: 2.3.1. Random Forest (RF) for Feature Selection (a36d2a94046e43a3:p6:28:0e4132a4a998)
• Figure 1b depicts how RF evaluates and ranks feature importance, providing the founda-

## 29 PDF p. 6: 2.3.1. Random Forest (RF) for Feature Selection (a36d2a94046e43a3:p6:29:42def591970a)
tion for selecting the most relevant inputs for our LSTM-based temporal fault detection.

## 30 PDF p. 6: 2.3.1. Random Forest (RF) for Feature Selection (a36d2a94046e43a3:p6:30:aec932ec2dd4)
Figure 1. Conceptual architecture of the RF model used in this study: ( a) ensemble-based classifi-

## 31 PDF p. 6: 2.3.1. Random Forest (RF) for Feature Selection (a36d2a94046e43a3:p6:31:d33d416af01b)
cation of system states; ( b) feature importance analysis guiding variable selection for subsequent LSTM modeling.

## 32 PDF p. 6: 2.3.2. Long Short-Term Memory (LSTM) Networks (a36d2a94046e43a3:p6:32:214aa149a218)
2.3.2. Long Short-Term Memory (LSTM) Networks While many ML models can detect faults based on static snapshots of process data, aeration system degradations often develop gradually and require temporal context to be recognized early. This is where LSTM networks have become essential in our study. LSTMs are a variant of RNNs designed specifically to handle long sequences of data without losing important information. Traditional RNNs tend to forget earlier signals due to vanishing or exploding gradients during training, which limits their ability to model long-term dependencies. LSTMs solve this by introducing memory cells equipped with

## 33 PDF p. 6: 2.3.2. Long Short-Term Memory (LSTM) Networks (a36d2a94046e43a3:p6:33:8727dc1d8758)
gating mechanisms that decide (Figure 2):

## 34 PDF p. 6: 2.3.2. Long Short-Term Memory (LSTM) Networks (a36d2a94046e43a3:p6:34:c4d3203918ec)
• What new information to store (input gate). • What to discard as irrelevant noise (forget gate). • What to reveal as output for the next layer (output gate) [37].

## 35 PDF p. 7: 2.3.2. Long Short-Term Memory (LSTM) Networks (a36d2a94046e43a3:p7:35:eb3718ea4082)
This architecture allows LSTMs to maintain a running memory of relevant process dy- namics, making them particularly effective for WWTP applications where fouling, pressure loss, and other faults can evolve slowly over hours or even days [38]. In our framework, the LSTM network uses sequences of selected process variables (identified by RF) and processes them through a chain of interconnected memory cells. At each timestep, the network updates its internal state, learning to distinguish between nor- mal fluctuations and patterns that signal emerging faults. The final output layer translates this temporal understanding into probabilities for each fault type, enabling early detection and timely maintenance interventions.

## 36 PDF p. 7: 2.3.2. Long Short-Term Memory (LSTM) Networks (a36d2a94046e43a3:p7:36:9906750cde61)
Figure 2. Structure of the LSTM network used for time-series fault detection: sequential memory

## 37 PDF p. 7: 2.3.2. Long Short-Term Memory (LSTM) Networks (a36d2a94046e43a3:p7:37:c8b0f517ff69)
cells with gating mechanisms feed into a dense output layer for binary or multi-label classification of pressure loss and diffuser fouling faults.

## 38 PDF p. 7: 2.4. Explainable AI in Environmental Engineering (a36d2a94046e43a3:p7:38:6738665a1bc9)
2.4. Explainable AI in Environmental Engineering As predictive maintenance frameworks in WWTPs grow more sophisticated, a re- curring challenge has emerged: most high-performing models are difficult to interpret. Deep neural networks (DNNs), in particular, often act as black boxes, providing accurate predictions without clear reasoning. In safety-critical operations such as WWTP , this lack of transparency can be a significant barrier. Operators need to understand why a fault is predicted before making costly maintenance decisions [20,39]. XAI offers a way to bridge this gap by tracing the logic behind model decisions and showing how different process variables contribute to a predicted fault.

## 39 PDF p. 7: 2.4.1. SHapley Additive exPlanations (SHAP) (a36d2a94046e43a3:p7:39:8032411e332c)
2.4.1. SHapley Additive exPlanations (SHAP) Among the various XAI approaches, SHAP has become a practical tool for interpreting ML models in environmental engineering [40]. Based on cooperative game theory, SHAP

## 40 PDF p. 8: 2.4.1. SHapley Additive exPlanations (SHAP) (a36d2a94046e43a3:p8:40:9b342aaa61fc)
calculates how much each input variable pushes a model’s prediction toward a fault or a healthy state. This results in feature-importance values that are not only globally consistent but also specific to each individual prediction [41].

## 41 PDF p. 8: 2.4.1. SHapley Additive exPlanations (SHAP) (a36d2a94046e43a3:p8:41:32c183e6c22d)
For a given feature i, the SHAP value φi quantifies its contribution to the difference

## 42 PDF p. 8: 2.4.1. SHapley Additive exPlanations (SHAP) (a36d2a94046e43a3:p8:42:85136aeb1cfa)
between the model’s prediction for a specific instance and the average prediction over the entire dataset (baseline). The SHAP value is defined as [40] (p. 3):

## 43 PDF p. 8: 2.4.1. SHapley Additive exPlanations (SHAP) (a36d2a94046e43a3:p8:43:738cf27880b5)
φi = ∑S⊆F\{i}

## 44 PDF p. 8: 2.4.1. SHapley Additive exPlanations (SHAP) (a36d2a94046e43a3:p8:44:08c47f208dc6)
|S|!(|F| − |S| − 1)!

## 45 PDF p. 8: 2.4.1. SHapley Additive exPlanations (SHAP) (a36d2a94046e43a3:p8:45:cd05717a421a)
|F|! [ f (S ∪ {i}) − f (S)] (1)

## 46 PDF p. 8: 2.4.1. SHapley Additive exPlanations (SHAP) (a36d2a94046e43a3:p8:46:76f43ba3a382)
where F is the full set of features, S is a subset of features excluding i, and f (S) is the model’s output using only the features in subset S. This formula fairly distributes the prediction difference among all features by evaluat- ing their contributions across every possible subset of variables. Importantly, SHAP guarantees the following properties:

## 47 PDF p. 8: 1. Additivity: The sum of all SHAP values equals the deviation of the prediction from (a36d2a94046e43a3:p8:47:89d147b03712)
1. Additivity: The sum of all SHAP values equals the deviation of the prediction from the baseline [40]:

## 48 PDF p. 8: 1. Additivity: The sum of all SHAP values equals the deviation of the prediction from (a36d2a94046e43a3:p8:48:fec145e894dd)
f (x) − E[ f (X)] = ∑

## 49 PDF p. 8: 1. Additivity: The sum of all SHAP values equals the deviation of the prediction from (a36d2a94046e43a3:p8:49:08f271887ce9)
M

## 50 PDF p. 8: 1. Additivity: The sum of all SHAP values equals the deviation of the prediction from (a36d2a94046e43a3:p8:50:d8f040ae4056)
i=1 φi (2)

## 51 PDF p. 8: 2. Consistency: Each feature’s importance is contextualized within all possible feature (a36d2a94046e43a3:p8:51:330d2b749d6b)
2. Consistency: Each feature’s importance is contextualized within all possible feature interactions, ensuring a consistent and unbiased explanation.

## 52 PDF p. 8: 2.4.2. Interpreting SHAP Plots (a36d2a94046e43a3:p8:52:63125066a1ae)
2.4.2. Interpreting SHAP Plots The SHAP framework produces intuitive visualizations that clarify how input features col-

## 53 PDF p. 8: 2.4.2. Interpreting SHAP Plots (a36d2a94046e43a3:p8:53:bc35bb821995)
lectively lead to a given model prediction. Figure 3 illustrates a SHAP waterfall plot explaining

## 54 PDF p. 8: 2.4.2. Interpreting SHAP Plots (a36d2a94046e43a3:p8:54:415c53ca3786)
a single prediction step by step. Starting from the baseline model outputE[f(X)]= 0.43, each

## 55 PDF p. 8: 2.4.2. Interpreting SHAP Plots (a36d2a94046e43a3:p8:55:e9c901f9e29b)
feature’s contribution is sequentially added (red, increasing fault likelihood) or subtracted (blue,

## 56 PDF p. 8: 2.4.2. Interpreting SHAP Plots (a36d2a94046e43a3:p8:56:85bd81888214)
decreasing fault likelihood) until the final outputf(x) = 0.76 is reached.

## 57 PDF p. 8: 2.4.2. Interpreting SHAP Plots (a36d2a94046e43a3:p8:57:10d07f7012e1)
Figure 3. SHAP waterfall plot for a WWTP fault prediction. Positive contributions (red) increase the

## 58 PDF p. 8: 2.4.2. Interpreting SHAP Plots (a36d2a94046e43a3:p8:58:4c593f6e5874)
likelihood of predicting a fault, while negative contributions (blue) shift the output toward a healthy system state. Starting from the baseline value E[f(X)], the contributions are applied sequentially to reach the final model prediction f(x). This representation helps to identify which variables, at specific time steps, most strongly influence the model’s output. For sequential models such as LSTM networks,

## 59 PDF p. 9: 2.4.2. Interpreting SHAP Plots (a36d2a94046e43a3:p9:59:a151607e4952)
SHAP can also capture temporal dynamics, attributing importance not only to specific variables but also to their historical values [42,43]. This interpretability is particularly valuable in WWTP operations, as it enables opera- tors to trace which variables and historical conditions most strongly drive fault predictions. Such insights support informed maintenance scheduling, process adjustments, and overall system reliability, fostering greater confidence in deploying AI-driven predictive mainte- nance solutions.

## 60 PDF p. 9: 2.5. Summary of Research Gaps and Study Contribution (a36d2a94046e43a3:p9:60:4a7bf6cb41bc)
2.5. Summary of Research Gaps and Study Contribution

## 61 PDF p. 9: 2.5.1. Identified Research Gaps (a36d2a94046e43a3:p9:61:f71bc6226197)
2.5.1. Identified Research Gaps Although predictive maintenance has advanced significantly in recent years, several critical research gaps remain unaddressed in the context of aeration systems within WWTPs. A primary limitation is the scarcity of real-world datasets containing labeled fault events. Equipment failures are relatively rare and complex, leading many studies to rely on isolated scenarios or synthetic data that may not fully represent operational conditions [44]. Another significant challenge is the inability of many existing approaches to detect multiple faults simultaneously. Separate models are typically developed for each degrada- tion mode, which complicates deployment and limits their effectiveness when different faults overlap or occur concurrently. Furthermore, traditional predictive maintenance models often lack temporal modeling capabilities. By relying primarily on instantaneous sensor measurements or manually engineered features, these models struggle to capture long-term degradation dynamics, particularly in the case of chronic diffuser fouling. Lastly, there is a notable gap in benchmarked, reproducible validation. Few predictive maintenance frameworks have been systematically tested using standardized simulation platforms such as the BSM2, making it difficult to compare results across studies and validate proposed methodologies under controlled, repeatable conditions [45].

## 62 PDF p. 9: 2.5.2. Contributions of This Study (a36d2a94046e43a3:p9:62:6ddbd03438f6)
2.5.2. Contributions of This Study This study addresses these research gaps by introducing a hybrid, explainable predic- tive maintenance framework for aeration systems, with the following novel contributions:

## 63 PDF p. 9: 1. Comprehensive fault scenarios: Development of a labeled dataset using BSM2, simu- (a36d2a94046e43a3:p9:63:596da0339862)
1. Comprehensive fault scenarios: Development of a labeled dataset using BSM2, simu- lating both acute pressure loss and chronic diffuser fouling—two of the most prevalent and impactful aeration system faults.

## 64 PDF p. 9: 2. Hybrid modeling approach: Integration of RF-based feature selection and LSTM NNs (a36d2a94046e43a3:p9:64:7fedb04156b4)
2. Hybrid modeling approach: Integration of RF-based feature selection and LSTM NNs to capture both variable importance and temporal degradation patterns.

## 65 PDF p. 9: 3. Unified multi-label classification: A single model capable of detecting multiple fault (a36d2a94046e43a3:p9:65:1e4ff6a7f956)
3. Unified multi-label classification: A single model capable of detecting multiple fault types simultaneously, improving scalability and efficiency compared to independent binary classifiers.

## 66 PDF p. 9: 4. XAI integration: Use of SHAP to provide both global and local interpretability, en- (a36d2a94046e43a3:p9:66:120e58558cd1)
4. XAI integration: Use of SHAP to provide both global and local interpretability, en- abling operators to understand and trust model predictions while supporting action- able maintenance decisions. In summary, this study advances the field by combining data-driven temporal mod- eling, feature selection, and XAI within a unified predictive maintenance framework, enhancing both fault detection accuracy and operational transparency.

## 67 PDF p. 9: 3. Materials and Methods (a36d2a94046e43a3:p9:67:fe46959e752a)
3. Materials and Methods

## 68 PDF p. 9: 3.1. Benchmark Simulation Model No. 2 (BSM2) (a36d2a94046e43a3:p9:68:8b145ffc3da8)
3.1. Benchmark Simulation Model No. 2 (BSM2) To develop and test our predictive maintenance framework, we used the BSM2 as a controlled environment for generating representative process data. Developed by the

## 69 PDF p. 10: 3.1. Benchmark Simulation Model No. 2 (BSM2) (a36d2a94046e43a3:p10:69:eb3991ccfe2b)
International Water Association (IWA), BSM2 is widely recognized as the reference platform for evaluating process control, optimization strategies, and fault detection methods in biological WWTPs [46]. BSM2 captures the full complexity of a municipal WWTP operating under biological nutrient removal (BNR) processes. It models interconnected biological reactors, secondary clarifiers, recirculation streams, sensors, and actuators, reflecting the dynamics and vari- ability seen in real plants [47]. Detailed biochemical models describe carbon, nitrogen, and phosphorus removal, while disturbance models inject realistic influent fluctuations. This makes BSM2 particularly suitable for studying long-term operational behavior and testing advanced maintenance strategies under reproducible conditions [48]. Within the network of aerated and anoxic reactors, Reactor 5 was selected as the target tank for simulating aeration system degradation. This choice was made because Reactor 5 plays a critical role in maintaining DO levels for nitrification, directly influencing overall nitrogen removal efficiency [2,7].

## 70 PDF p. 10: 3.2. Degradation Scenarios (a36d2a94046e43a3:p10:70:f7e9e68a2cec)
3.2. Degradation Scenarios To mimic real operational challenges and capture different degradation dynamics, we

## 71 PDF p. 10: 3.2. Degradation Scenarios (a36d2a94046e43a3:p10:71:afa8586e3c6f)
introduced two common fault scenarios (Figure 4) by adjusting the local oxygen transfer

## 72 PDF p. 10: 3.2. Degradation Scenarios (a36d2a94046e43a3:p10:72:b9b7f089f298)
coefficient (KLa) in Reactor 5: • Acute pressure loss, representing sudden restrictions in airflow, • Chronic diffuser fouling, capturing progressive loss of aeration efficiency. From these simulations, we collected high-frequency measurements of KLa, Qair, DO, nitrate/nitrite concentrations (SNO), and other relevant variables. By modeling both types, the dataset ensured a comprehensive evaluation of the predictive maintenance framework under diverse operational conditions.

## 73 PDF p. 10: 3.2. Degradation Scenarios (a36d2a94046e43a3:p10:73:b59ace6c7b4c)
Figure 4. Simulated aeration system degradation scenarios: ( a) Pressure loss fault with sudden

## 74 PDF p. 10: 3.2. Degradation Scenarios (a36d2a94046e43a3:p10:74:db75f9f5b360)
stepwise decrease in KLa; (b) Diffuser fouling fault with gradual KLa degradation due to biofilm and clogging.

## 75 PDF p. 10: 3.2.1. Pressure Loss (a36d2a94046e43a3:p10:75:60a5fb958c2f)
3.2.1. Pressure Loss Pressure loss faults are typically caused by partial valve blockages, leaks, or uneven airflow distribution. This fault was simulated as a stepwise decrease in KLa, introduced at 30% of the simulation timeline. The scenario was characterized by the following: • A sudden reduction of 30–50% from the nominal KLa value, persisting until the end of the simulation; • An immediate drop in DO concentrations inside the reactor and at the outlet (SOout); • A noticeable decrease in estimated Qair; • Temporary disturbances in nitrification efficiency, increasing SNOout.

## 76 PDF p. 11: 3.2.1. Pressure Loss (a36d2a94046e43a3:p11:76:3a4c794b758d)
This setup models acute degradation, as observed in Figure 4a, where operational

## 77 PDF p. 11: 3.2.1. Pressure Loss (a36d2a94046e43a3:p11:77:730c2ab1b9d1)
conditions deteriorate rapidly and can compromise treatment performance if not de- tected promptly.

## 78 PDF p. 11: 3.2.2. Fouling (a36d2a94046e43a3:p11:78:ebe95421bc63)
3.2.2. Fouling Diffuser fouling occurs gradually due to biofilm accumulation, mineral scaling, or particulate clogging, reducing oxygen transfer efficiency over time. The fault was simulated as a progressive decrease in KLa, beginning at 10% of the simulation period. Key characteristics included: • A linear or sigmoidal degradation profile with a 5–10% reduction per 24 h, reaching up to a 40% decrease from nominal; • A slow but steady decline in DO concentration; • Increased Qair demand to compensate for oxygen transfer losses; • Altered effluent SNOout levels, reflecting reduced biological treatment performance.

## 79 PDF p. 11: 3.2.2. Fouling (a36d2a94046e43a3:p11:79:5afa66692591)
Figure 4b represents chronic degradation, which is more difficult to detect early with

## 80 PDF p. 11: 3.2.2. Fouling (a36d2a94046e43a3:p11:80:542658f31d43)
conventional maintenance strategies. The magnitudes and temporal profiles used to manipulate KLa were calibrated to align with full-scale observations. The 30–50% step decrease for acute pressure loss replicates partial valve blockages reported to immediately reduce blower airflow by 25–45% [23]. For

## 81 PDF p. 11: 3.2.2. Fouling (a36d2a94046e43a3:p11:81:83e1543ca09c)
fouling, a gradual 5–10% daily decline in KLa (cumulative 35–40% loss over 7–10 days)

## 82 PDF p. 11: 3.2.2. Fouling (a36d2a94046e43a3:p11:82:166ed4d63233)
reflects the biofilm and mineral scaling processes documented in long-term diffuser au- dits [13]. In both cases, the simulated impacts on effluent DO and SNO closely matched field measurements, confirming that the chosen parameterizations realistically reproduce degradation trajectories observed in WWTP operations.

## 83 PDF p. 11: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p11:83:925f6d4f2ba6)
3.3. Soft Sensor and Label Generation The accurate generation of fault labels is also an important step for supervised learning in predictive maintenance applications. Manual labeling is impractical in large-scale WWTPs due to the continuous nature of operations and the difficulty of visually identifying early-stage degradation. To overcome this limitation, we designed a soft sensor as a virtual estimator of Qair, that automatically infers the health state of the aeration system based on measurable process variables. This approach enables scalable and reproducible labeling of simulated data without human intervention. The soft sensor primarily uses the local KLa, a fundamental parameter describing the efficiency of gas transfer between the aeration diffusers and the liquid phase. As diffusers degrade through fouling or when pressure loss occurs, the effective KLa decreases significantly, making it a strong indicator of diffuser health. The normalized OTE is computed as:

## 84 PDF p. 11: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p11:84:f428e0abd0fd)
KLa,norm (t) = KLa(t) − KLa,min

## 85 PDF p. 11: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p11:85:ed3decff4d2f)
KLa,nominal − KLa,min

## 86 PDF p. 11: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p11:86:60ebc63b9502)
, 0 ≤ KLa,norm (t) ≤ 1 (3)

## 87 PDF p. 11: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p11:87:d26c29027771)
This normalized value is then used to estimate the expected Qair:

## 88 PDF p. 11: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p11:88:06363538a019)
ˆQair(t) =Qair,nominal ·KLa,norm (t) (4)

## 89 PDF p. 11: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p11:89:c5dac6d161f0)
To account for operational variability, a baseline Qair is calculated from the first 96 timesteps of each simulation, representing healthy operating conditions:

## 90 PDF p. 11: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p11:90:9f078ed2f297)
Qair = 1

## 91 PDF p. 11: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p11:91:0b5738a3c452)
96∑

## 92 PDF p. 11: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p11:92:35d8a879e1c1)
t=1

## 93 PDF p. 11: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p11:93:8bfd3933778d)
ˆQair (t) (5)

## 94 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:94:eec08b92d5d4)
The health indicator rair(t) is then derived as:

## 95 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:95:ccbd6c13a323)
rair (t) =

## 96 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:96:671fc4f6e5cd)
ˆQair (t) Qair (6) Binary fault labels are assigned according to scenario-specific thresholds: • Pressure loss fault:

## 97 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:97:ed53e09811aa)
label PL (t) =

## 98 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:98:260ce207c291)
( 1, i f r air (t) < 0.95 0, otherwise (7) • Fouling fault:

## 99 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:99:4ad39870c001)
label F(t) =

## 100 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:100:1303bb55cb0c)
( 1, i f r air (t) < 0.91 0, otherwise (8) Earlier conceptual designs explored a weighted combination of KLa and dissolved oxygen

## 101 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:101:c1e70acfc641)
SOout with scenario-specific weights (α, β):

## 102 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:102:5a1459278191)
ˆQair (t) =α KLa(t)

## 103 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:103:d17396bf4d23)
KLa,nom

## 104 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:104:80be5134c1af)
+ β SOout (t)

## 105 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:105:11835f212ce2)
SOout, nom

## 106 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:106:8445e2f98c56)
, α + β = 1 (9)

## 107 PDF p. 12: 3.3. Soft Sensor and Label Generation (a36d2a94046e43a3:p12:107:05699a6933ac)
However, empirical analyses demonstrated that relying solely on the KLa-based estimation was sufficient for accurate detection of both fault scenarios while simplifying implementation. Consequently, the final labeling approach omits SOout, maintaining high sensitivity and computational efficiency. The thresholds of 0.95 for pressure loss and 0.91 for fouling were selected based on em- pirical observations from preliminary simulations. Pressure loss faults cause more abrupt and immediate drops in airflow delivery; thus, a higher threshold ensures early detection of sudden malfunctions. In contrast, diffuser fouling progresses gradually, allowing for a lower detection threshold to avoid premature fault labeling during minor, short-term fluctuations in aeration efficiency. These values were validated to balance sensitivity and robustness, minimizing false positives while reliably identifying true degradation events. This automated soft sensor labeling method provides thousands of accurately labeled samples without manual intervention, thus forming a solid base for the proposed predictive maintenance framework.

## 108 PDF p. 12: 3.4. Data Preparation and Feature Selection (a36d2a94046e43a3:p12:108:5282ed691a4f)
3.4. Data Preparation and Feature Selection To ensure the robustness and accuracy of the predictive models, several preprocessing steps were applied to the dataset generated by the BSM2 simulations. The raw dataset contained multivariate time-series data with 11 process variables recorded every 15 min, yielding 96 samples per day. Over the full simulation period of 609 days, this resulted in approximately 58,464 measurements per variable. To allow the system to reach steady-state conditions, the first two weeks (1344 samples) were discarded, resulting in a final dataset of approximately 57,120 time points per variable [49].

## 109 PDF p. 12: 3.4.1. Data Filtering and Balancing (a36d2a94046e43a3:p12:109:25bd97b41fda)
3.4.1. Data Filtering and Balancing Invalid sensor readings, missing values, or inconsistent measurements were removed to guarantee data quality. Given the natural imbalance between healthy and faulty states during operation, a stratified balancing strategy was applied. This ensured that the dataset contained a proportional number of samples from both classes (healthy and faulty), pre- venting classifiers from becoming biased toward the majority (healthy) state.

## 110 PDF p. 13: 3.4.2. Sliding Window Segmentation (a36d2a94046e43a3:p13:110:24455e3a801a)
3.4.2. Sliding Window Segmentation Due to the temporal evolution of diffuser degradation, the dataset was segmented into overlapping sequences to capture time dependencies. Each sample Xt, consisted of consecutive timesteps:

## 111 PDF p. 13: 3.4.2. Sliding Window Segmentation (a36d2a94046e43a3:p13:111:5ebc824b1a30)
Xt = [xt−19, . . . ,xt], yt = label (t + h) (10)

## 112 PDF p. 13: 3.4.2. Sliding Window Segmentation (a36d2a94046e43a3:p13:112:81b2d4a2d82c)
where yt represents the predicted fault stateh steps ahead. Two different prediction horizons were tested:

## 113 PDF p. 13: 3.4.2. Sliding Window Segmentation (a36d2a94046e43a3:p13:113:68c3ee7189b1)
• Short-term horizon: h = 5 timesteps (~75 min), aimed at capturing rapid and acute

## 114 PDF p. 13: 3.4.2. Sliding Window Segmentation (a36d2a94046e43a3:p13:114:903c7f96f034)
faults such as sudden pressure losses.

## 115 PDF p. 13: 3.4.2. Sliding Window Segmentation (a36d2a94046e43a3:p13:115:8d657c993d4f)
• Long-term horizon: h = 12–16 timesteps (~3–4 h), intended to improve early detection

## 116 PDF p. 13: 3.4.2. Sliding Window Segmentation (a36d2a94046e43a3:p13:116:0d8aa3a12a0d)
of chronic degradation patterns like diffuser fouling; A 75% overlap between consecutive windows was applied to increase the number of samples and preserve temporal continuity. After evaluating both horizons, the short-term horizon was selected as the primary configuration for the presented results, as it provided a good trade-off between early fault detection and model reliability. Future studies could further optimize longer horizons for chronic fouling scenarios [50].

## 117 PDF p. 13: 3.4.2. Sliding Window Segmentation (a36d2a94046e43a3:p13:117:5de9081c492f)
We evaluated window lengths of 10 and 20 timesteps and overlaps of 50%, 75%, and

## 118 PDF p. 13: 3.4.2. Sliding Window Segmentation (a36d2a94046e43a3:p13:118:0b907f0dfabc)
90%. Results showed that 20-step windows with 75% overlap achieved the best trade-off,

## 119 PDF p. 13: 3.4.2. Sliding Window Segmentation (a36d2a94046e43a3:p13:119:95805f732997)
with overall accuracy 0.94, macro F1 = 0.92, and mean lead-time of ~32 min. Shorter

## 120 PDF p. 13: 3.4.2. Sliding Window Segmentation (a36d2a94046e43a3:p13:120:f6c72d2dc059)
windows (10 steps) increased false positives, reducing precision by ~3 percentage points

## 121 PDF p. 13: 3.4.2. Sliding Window Segmentation (a36d2a94046e43a3:p13:121:5dfec296ec71)
(macro F1 = 0.88). Longer horizons (>20 steps) delayed fouling detection and reduced recall

## 122 PDF p. 13: 3.4.2. Sliding Window Segmentation (a36d2a94046e43a3:p13:122:8cce4bc9161c)
to 0.86. Regarding overlap, 50% overlap decreased recall by ~4 percentage points, while 90% overlap slightly improved accuracy (+0.5%) but increased inference time by 60%. Thus, 20 steps with 75% overlap was retained as the optimal configuration.

## 123 PDF p. 13: 3.4.3. Feature Selection Using RF (a36d2a94046e43a3:p13:123:477b9d48d5c3)
3.4.3. Feature Selection Using RF To reduce dimensionality and improve interpretability, RF classifiers were employed

## 124 PDF p. 13: 3.4.3. Feature Selection Using RF (a36d2a94046e43a3:p13:124:cec755c9b0cd)
to rank the importance of the 11 available process variables (Table 3). These variables were

## 125 PDF p. 13: 3.4.3. Feature Selection Using RF (a36d2a94046e43a3:p13:125:22097df6f522)
preselected based on a thorough literature review and domain expertise from wastewater process engineers, ensuring that only parameters with a known influence on aeration system performance and diffuser degradation mechanisms were included.

## 126 PDF p. 13: 3.4.3. Feature Selection Using RF (a36d2a94046e43a3:p13:126:08741ee73059)
Table 3. List of process variables used in the RF analysis.

## 127 PDF p. 13: 3.4.3. Feature Selection Using RF (a36d2a94046e43a3:p13:127:36c6fba352e3)
Abbreviation Full Description Unit TSSin Total Suspended Solids—Influent mg/L TEMPin Influent Temperature ◦C SOout Dissolved Oxygen—Effluent mg/L SOin Dissolved Oxygen—Influent mg/L SNOout Nitrate/Nitrite—Effluent mgN/L SNOin Nitrate/Nitrite—Influent mgN/L SNHin Ammonium—Influent mgN/L QPin Influent Phosphorus Flow Rate m3/d Qair Estimated Airflow Rate m3/h KLa Local Oxygen Transfer Coefficient 1/h COD Chemical Oxygen Demand mg/L Separate RF models were trained for each degradation scenario (pressure loss and fouling), using 70% of the data for training and 30% for validation. The models achieved

## 128 PDF p. 14: 3.4.3. Feature Selection Using RF (a36d2a94046e43a3:p14:128:19b7866aa069)
high accuracy (>90%), and the feature importance was quantified based on the mean decrease in impurity across all trees. As described in Section 4.1, the most influential variables were: • Pressure loss: Qair, KLa, SNOout, TEMPin, and SOout. • Fouling: Qair,SOout, SNOout, KLa, TEMPin, and SNHin. Variables with an importance score above 0.07 were retained, resulting in a final subset of six features: Qair, KLa, SOout, SNOout, TEMPin, SNHin. This step effectively reduced redundancy while preserving predictive power and enhancing model explainability.

## 129 PDF p. 14: 3.4.4. Normalization (a36d2a94046e43a3:p14:129:1a4f45305b7e)
3.4.4. Normalization To ensure consistent scaling across different sensors and process variables, all selected features were standardized using z-score normalization:

## 130 PDF p. 14: 3.4.4. Normalization (a36d2a94046e43a3:p14:130:c003145efe87)
x′ = x − μtrain

## 131 PDF p. 14: 3.4.4. Normalization (a36d2a94046e43a3:p14:131:e4462ea2cda0)
σtrain

## 132 PDF p. 14: 3.4.4. Normalization (a36d2a94046e43a3:p14:132:2471833ad37c)
(11)

## 133 PDF p. 14: 3.4.4. Normalization (a36d2a94046e43a3:p14:133:1a3fb08cda7f)
where μtrain and σtrain were computed exclusively from the training dataset to avoid data

## 134 PDF p. 14: 3.4.4. Normalization (a36d2a94046e43a3:p14:134:acb3af57a3bb)
leakage. This transformation improved numerical stability and convergence during model training [18,51]. The final preprocessed dataset thus consisted of normalized, multivariate time-series segments with corresponding fault labels. These processed sequences were subsequently used as inputs for developing and validating the LSTM-based binary and multi-label classifiers.

## 135 PDF p. 14: 3.5. Machine Learning Models (a36d2a94046e43a3:p14:135:ddbee5791baf)
3.5. Machine Learning Models Two modeling strategies were developed to evaluate predictive fault detection capa- bilities in aeration systems: (1) independent binary classifiers dedicated to each fault type, and (2) a unified multi-label classifier capable of detecting both faults simultaneously. In both strategies, LSTM networks were employed due to their ability to capture temporal dependencies and nonlinear degradation patterns inherent in WWTPs.

## 136 PDF p. 14: 3.5.1. Binary Classification Models (a36d2a94046e43a3:p14:136:5d0065287004)
3.5.1. Binary Classification Models For the first strategy, two LSTM-based models were trained independently to detect each fault type: one for pressure loss and another for fouling. This approach allows each model to specialize in recognizing the unique temporal signatures of its respective fault, potentially improving detection accuracy for individual fault modes. Each binary classifier was designed with the following architecture: • A single LSTM layer with 20 hidden units to capture temporal dependencies. • A fully connected dense layer with ReLU activation and L2 regularization to reduce overfitting and improve generalization. • A SoftMax output layer for binary classification, providing probability of healthy vs. faulty states. Models were trained using the Adam optimizer with a learning rate of 1 × 10−3, a batch size of 128, and a maximum of 200 epochs. Early stopping with a patience of 20 epochs was implemented to prevent overfitting.

## 137 PDF p. 14: 3.5.2. Multi-Label Classification Model (a36d2a94046e43a3:p14:137:6d2356809173)
3.5.2. Multi-Label Classification Model In addition to the independent binary classifiers, a single LSTM-based model was developed to detect both pressure loss and fouling simultaneously. The output layer con- tained two Sigmoid neurons, each representing the probability of a specific fault type. This design enabled the model to predict concurrent faults without requiring separate models.

## 138 PDF p. 15: 3.5.2. Multi-Label Classification Model (a36d2a94046e43a3:p15:138:adb01680f8fc)
Binary cross-entropy loss was used to accommodate independent fault probabilities, and optimal detection thresholds for each fault were determined using precision-recall curves to maximize the macro F1-score. The core architecture mirrored that of the binary models, utilizing a shared LSTM layer to equally learn temporal patterns relevant to both faults.

## 139 PDF p. 15: 3.5.3. Hybrid Approach: RF and LSTM (a36d2a94046e43a3:p15:139:5787f3709668)
3.5.3. Hybrid Approach: RF and LSTM While LSTM networks serve as the primary predictive models, the RF algorithm was integrated into the framework for two purposes:

## 140 PDF p. 15: 1. Feature ranking: Identifying and selecting the most relevant process variables, reduc- (a36d2a94046e43a3:p15:140:e54be0ae3d09)
1. Feature ranking: Identifying and selecting the most relevant process variables, reduc- ing input dimensionality while preserving predictive information.

## 141 PDF p. 15: 2. Baseline classification: Serving as a non-temporal reference model to benchmark (a36d2a94046e43a3:p15:141:9b99727b8b98)
2. Baseline classification: Serving as a non-temporal reference model to benchmark LSTM performance and assessing the added value of temporal modeling. This hybrid RF + LSTM framework leverages the interpretability of RF and the sequence learning capabilities of LSTMs, ensuring both robust predictions and model explainability .

## 142 PDF p. 15: 3.5.4. Training and Validation (a36d2a94046e43a3:p15:142:8e2f9f561ad1)
3.5.4. Training and Validation To ensure rigorous model evaluation and generalizability, the following procedure was used: • The dataset was partitioned into 70% training, 15% validation, and 15% test sets. • A 5-fold cross-validation strategy was applied on the training set to tune hyperparam- eters and assess robustness [10]. • Multiple performance metrics were computed, including Accuracy, Precision, Recall, F1-score, Jaccard Index, and Hamming Loss, providing a comprehensive evaluation of fault detection performance [20,52].

## 143 PDF p. 15: 3.5.4. Training and Validation (a36d2a94046e43a3:p15:143:f9d133f28734)
Table 4 summarizes the key configurations and differences between the devel-

## 144 PDF p. 15: 3.5.4. Training and Validation (a36d2a94046e43a3:p15:144:c07fe731d8bf)
oped models.

## 145 PDF p. 15: 3.5.4. Training and Validation (a36d2a94046e43a3:p15:145:a7e8ddd31987)
Table 4. Model configurations and training strategies for pressure loss and fouling detection.

## 146 PDF p. 15: 3.5.4. Training and Validation (a36d2a94046e43a3:p15:146:c23c13266ee0)
Model Output Layer Loss Function Time Steps Faults Detected Training Strategy Binary— pressure loss SoftMax 1 (2 neurons) Cross-entropy 20 Pressure loss only Independent training Binary—fouling SoftMax (2 neurons) Cross-entropy 20 Fouling only Independent training Multi-label SoftMax (2 neurons) Binary cross-entropy 20 Pressure loss + fouling Shared architecture, multi-label Random Forest baseline N/A Gini impurity 2 100 trees Pressure loss + fouling Feature selection + classification Notes: 1 refers to a function that transforms raw model outputs into probability distributions over the predicted classes. In binary classification, this is equivalent to applying the function to two output neurons representing the “healthy” and “faulty” states; 2 is a criterion used in decision trees to measure how often a randomly chosen element would be incorrectly classified if it were randomly labeled according to the distribution of labels in a node. Lower Gini values indicate better splits, contributing to more accurate and efficient classification.

## 147 PDF p. 15: 3.6. Explainable AI with SHAP (a36d2a94046e43a3:p15:147:60ad39a0f6ab)
3.6. Explainable AI with SHAP To enhance model transparency and support practical deployment in WWT opera- tions, model interpretability was achieved using the SHAP framework. SHAP assigns contribution scores to each input feature, quantifying its influence on model predictions

## 148 PDF p. 16: 3.6. Explainable AI with SHAP (a36d2a94046e43a3:p16:148:68405cbc1d25)
based on cooperative game theory. The analysis focused on the trained multi-label LSTM model, with SHAP applied as follows:

## 149 PDF p. 16: 1. Implementation: The DeepExplainer module [ 53] from the SHAP library was em- (a36d2a94046e43a3:p16:149:174847923c3c)
1. Implementation: The DeepExplainer module [ 53] from the SHAP library was em- ployed to compute feature attributions for the LSTM model. A representative subset of consecutive time steps was sampled for each fault scenario—pressure loss and fouling—to ensure coverage of both acute and chronic degradation dynamics. SHAP values were then calculated for all input features and their temporal lags, allowing the framework to capture both variable importance and temporal influence.

## 150 PDF p. 16: 2. Visualization and interpretation: For visualization, summary plots were used to (a36d2a94046e43a3:p16:150:845bf5ac902f)
2. Visualization and interpretation: For visualization, summary plots were used to provide a global perspective, ranking features based on their average contribution to model outputs across multiple predictions. In addition, waterfall plots offered local interpretability, illustrating how individual feature contributions cumulatively shifted the baseline prediction E[ f (X)] toward the final prediction f (x) for a specific input sequence. This interpretability analysis yielded: • Global insights, highlighting the most influential features for each fault type. • Local reasoning, explaining why particular sequences were classified as faulty. By combining these perspectives, the SHAP framework increased trust and operational usability of the predictive maintenance approach, supporting informed decision-making for aeration system maintenance.

## 151 PDF p. 16: 3.7. Experimental Setup and Evaluation Metrics (a36d2a94046e43a3:p16:151:da04eb5c4a30)
3.7. Experimental Setup and Evaluation Metrics All simulations, data processing, and model training were executed on a high- performance workstation equipped with: • Hardware: Intel i9 CPU, 64 GB RAM, NVIDIA GTX GPU • Software: MATLAB R2024 for process simulation and Python 3.12 with TensorFlow 2.18 for model implementation To comprehensively evaluate predictive fault detection models, multiple performance

## 152 PDF p. 16: 3.7. Experimental Setup and Evaluation Metrics (a36d2a94046e43a3:p16:152:ab0fa72bbb7c)
metrics were employed (summarized in Table 5). These metrics assess not only overall

## 153 PDF p. 16: 3.7. Experimental Setup and Evaluation Metrics (a36d2a94046e43a3:p16:153:f39195ce43dd)
accuracy but also model robustness in multi-label classification scenarios and its ability to correctly detect rare fault events.

## 154 PDF p. 16: 3.7. Experimental Setup and Evaluation Metrics (a36d2a94046e43a3:p16:154:d34e63ba6969)
Table 5. Evaluation metrics used for assessing binary and multi-label classification performance.

## 155 PDF p. 16: 3.7. Experimental Setup and Evaluation Metrics (a36d2a94046e43a3:p16:155:8416c9001d71)
Metric Interpretation Formula Accuracy Fraction of correctly predicted labels out of all predictions. TP+TN TP+TM +FP+FN Precision Proportion of positive predictions that are correct. TP TP+FP Recall Ability to detect actual faults (sensitivity). TP TP+FN Macro F1-score Balanced measure of detection performance across multiple labels. 2 × Precision +Recall Precision +Recall (averaged across classes) Jaccard Index Similarity measure between predicted and true labels. TP TP+FP+FN Hamming Loss Fraction of incorrectly predicted labels (false positives/negatives). 1 nL n

## 156 PDF p. 16: 3.7. Experimental Setup and Evaluation Metrics (a36d2a94046e43a3:p16:156:be27c7179a61)
∑

## 157 PDF p. 16: 3.7. Experimental Setup and Evaluation Metrics (a36d2a94046e43a3:p16:157:3762bf925b6f)
i=1

## 158 PDF p. 16: 3.7. Experimental Setup and Evaluation Metrics (a36d2a94046e43a3:p16:158:72dfcfb0c470)
L

## 159 PDF p. 16: 3.7. Experimental Setup and Evaluation Metrics (a36d2a94046e43a3:p16:159:be27c7179a61)
∑

## 160 PDF p. 16: 3.7. Experimental Setup and Evaluation Metrics (a36d2a94046e43a3:p16:160:b2783091a3e9)
j=1

## 161 PDF p. 16: 3.7. Experimental Setup and Evaluation Metrics (a36d2a94046e43a3:p16:161:1c9a7a62a7d9)
yij ̸= ˆyij

## 162 PDF p. 17: 3.7. Experimental Setup and Evaluation Metrics (a36d2a94046e43a3:p17:162:2585f93a06f2)
Binary and multi-label LSTM models were compared based on these metrics to eval- uate trade-offs between specialized fault detection and unified predictive maintenance approaches. This multi-metric evaluation ensured that model performance was rigorously assessed in terms of accuracy, sensitivity, interpretability, and computational efficiency [52].

## 163 PDF p. 17: 4. Results (a36d2a94046e43a3:p17:163:62142059f88d)
4. Results

## 164 PDF p. 17: 4.1. Feature Importance Analysis (a36d2a94046e43a3:p17:164:2a295e5e71f6)
4.1. Feature Importance Analysis As detailed in Section 3.4.3, RF classifiers were used to rank the importance of the

## 165 PDF p. 17: 4.1. Feature Importance Analysis (a36d2a94046e43a3:p17:165:e63c6541f2aa)
11 process variables (Table 3) for detecting diffuser degradation. Figure 5 summarizes the

## 166 PDF p. 17: 4.1. Feature Importance Analysis (a36d2a94046e43a3:p17:166:e360b4ed5dd5)
feature importance scores for both degradation scenarios.

## 167 PDF p. 17: 4.1. Feature Importance Analysis (a36d2a94046e43a3:p17:167:7ed1ca74990e)
Figure 5. Feature importance rankings from RF classification for aeration system faults: (a) pressure

## 168 PDF p. 17: 4.1. Feature Importance Analysis (a36d2a94046e43a3:p17:168:dfd27d41b4b3)
loss scenario; (b) fouling scenario. For pressure loss, the estimated Qair and KLa emerged as the most dominant pre- dictors. This is expected because a sudden drop in pressure directly reduces delivered Qair, which in turn lowers KLa. SNOout and TEMPin also notably contributed, because decreased aeration efficiency impacts SNO rates and TEMPin modulates oxygen solubility and transfer dynamics. For fouling, the top contributors were Qair, SOout, and SNOout. Fouling gradually reduces diffuser permeability, leading to lower oxygen transfer and consequently lower SO in the effluent. The importance of KLa, TEMPin, and SNHin suggests that fouling alters oxygen demand and nitrification efficiency, making SNHin and TEMPin relevant indicators of long-term diffuser health. Overall, these findings confirm that aeration-related variables (Qair and KLa) are primary indicators of both fault types, while SNO concentrations and SNH capture the downstream biological effects of impaired aeration. By selecting these top six features (im- portance score > 0.07)—Qair, KLa, SOout, SNOout, TEMPin, and SNHin—dimensionality was reduced without compromising the model’s ability to capture key physical and bio- chemical degradation mechanisms [35].

## 169 PDF p. 17: 4.2. Binary Classification Results (a36d2a94046e43a3:p17:169:d74c30c8f42e)
4.2. Binary Classification Results Two independent binary LSTM classifiers were trained on the top six features identi- fied via RF analysis for pressure loss and fouling, and validated on a separate test dataset representing unseen operational conditions. Performance results were:

## 170 PDF p. 17: 4.2. Binary Classification Results (a36d2a94046e43a3:p17:170:6d796799662b)
• Pressure loss classifier: accuracy = 0.95, precision = 0.93, recall = 0.92, F1-score = 0.93.

## 171 PDF p. 17: 4.2. Binary Classification Results (a36d2a94046e43a3:p17:171:2bf470fbdb4a)
• Fouling classifier: accuracy = 0.94, precision = 0.91, recall = 0.90, F1-score = 0.91.

## 172 PDF p. 18: 4.2. Binary Classification Results (a36d2a94046e43a3:p18:172:d465cbe37268)
These scores confirm reliable detection with a low false-alarm rate. Confusion ma-

## 173 PDF p. 18: 4.2. Binary Classification Results (a36d2a94046e43a3:p18:173:0c991d4bedcf)
trices (Figure 6) show a well-balanced distribution of true positives and true negatives in

## 174 PDF p. 18: 4.2. Binary Classification Results (a36d2a94046e43a3:p18:174:9be1a3b458a7)
both scenarios.

## 175 PDF p. 18: 4.2. Binary Classification Results (a36d2a94046e43a3:p18:175:6c8f10af28db)
Figure 6. Confusion matrices for the binary LSTM classifiers: (a) Pressure loss detection; (b) Foul-

## 176 PDF p. 18: 4.2. Binary Classification Results (a36d2a94046e43a3:p18:176:331531cf036a)
ing detection.

## 177 PDF p. 18: 4.2.1. Temporal Detection Capability (a36d2a94046e43a3:p18:177:f8c071e61628)
4.2.1. Temporal Detection Capability Beyond aggregated metrics, temporal predictions reveal the models’ ability to issue positive fault predictions well before full degradation occurs. In the pressure loss scenario, the classifier’s predicted fault probability exceeded the decision threshold (0.5) 5–6 timesteps (~30–40 min) before the maximum drop in Qair, while maintaining high confidence levels (>90%). In a real plant deployment, such early predictions would trigger an alarm in the SCADA monitoring interface, enabling operators to adjust valve settings or initiate mainte- nance before process stability is compromised [54]. In the fouling scenario, which develops more gradually , the classifier identified abnormal patterns in SOout and SNOout concentrations hours before a conventional threshold-based system would trigger an alert. These early positive predictions allow for preventive diffuser cleaning or replacement, avoiding long-term energy penalties and EQ deterioration.

## 178 PDF p. 18: 4.2.2. Robustness and Operational Significance (a36d2a94046e43a3:p18:178:39dddbf9b73c)
4.2.2. Robustness and Operational Significance The binary LSTM models maintained detection accuracy above 90% across multiple disturbance scenarios—including variations in influent flow, SNH loads, and seasonal temperature swings from BSM2—demonstrating robustness to normal process variability. This resilience, combined with the observed predictive lead times, positions these models as practical tools for WWTP operators: • Acute faults (pressure loss) can be intercepted before triggering sudden aeration system failures. • Chronic faults (fouling) can be detected early enough to optimize cleaning schedules and avoid efficiency losses. Such integration of predictive maintenance could substantially reduce energy waste, extend diffuser lifespan, and improve EQ.

## 179 PDF p. 18: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p18:179:2dabb979f493)
4.3. Multi-Label Classification Performance In addition to the independent binary models, a unified multi-label LSTM classifier was developed to detect both pressure loss and fouling faults within a single predictive framework. This design offers a complete monitoring solution, reducing computational overhead and enabling the concurrent identification of degradation events, which can often occur simultaneously in real WWTP operations.

## 180 PDF p. 19: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p19:180:7b6b155d28c8)
The multi-label model achieved robust performance on the test dataset, with a macro

## 181 PDF p. 19: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p19:181:1301f954ab13)
F1-score of 0.92, a Jaccard Index of 0.62, and a Hamming loss of 0.046 (Figure 7). These

## 182 PDF p. 19: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p19:182:3c8db5972f51)
results indicate that the classifier effectively balanced the detection of both fault types while minimizing missed detections and false alarms.

## 183 PDF p. 19: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p19:183:e5174ad16d1c)
Figure 7. Performance metrics of the multi-label classifier: (a) Macro Jaccard score and (b) Hamming

## 184 PDF p. 19: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p19:184:538d6d6a5a77)
loss, demonstrating the balance between accuracy and classification errors.

## 185 PDF p. 19: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p19:185:886f508fe8fb)
The confusion matrices in Figure 8 show strong discriminative capability for both scenarios.

## 186 PDF p. 19: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p19:186:b2f036ce9591)
Figure 8. Confusion matrices for the multi-label classifier: ( a) Detection of pressure loss fault;

## 187 PDF p. 19: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p19:187:1e77056c7a38)
(b) Detection of diffuser fouling fault. Unlike binary classifiers that output a single decision boundary, the multi-label ap- proach predicts independent probabilities for each fault type. Decision thresholds were

## 188 PDF p. 19: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p19:188:b50c4c4379c5)
optimized using precision–recall analysis in Figure 9a to maximize the macro F1-score and

## 189 PDF p. 19: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p19:189:04d231ddaebb)
maintain sensitivity to rare or overlapping events. The training process showed stable convergence without overfitting, with MSE for both training and validation sets steadily

## 190 PDF p. 19: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p19:190:d15112590dae)
decreasing and stabilizing at low values, as observed in Figure 9b.

## 191 PDF p. 19: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p19:191:3b119637f0ab)
From an operational perspective, the key advantage of the multi-label design lies in its ability to detect overlapping faults, such as partial diffuser fouling combined with localized pressure drops. Temporal analysis confirmed that the classifier could reliably identify such concurrent events. Deploying a single multi-label model, therefore, could simplify SCADA integration, reduce resource usage, and improve the scalability of predictive maintenance solutions for real-time aeration system monitoring.

## 192 PDF p. 20: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p20:192:5d76ac77af13)
Figure 9. Performance evaluation of the multi-label LSTM classifier: (a) Precision–recall curves for

## 193 PDF p. 20: 4.3. Multi-Label Classification Performance (a36d2a94046e43a3:p20:193:f28b72b8ae3e)
pressure loss and fouling detection, with average precision (AP) scores; (b) Training and validation MSE evolution over 30 epochs, showing stable convergence without overfitting.

## 194 PDF p. 20: 4.4. Model Explainability and SHAP Analysis (a36d2a94046e43a3:p20:194:d4fa3e65bd70)
4.4. Model Explainability and SHAP Analysis

## 195 PDF p. 20: 4.4.1. Global Interpretability (a36d2a94046e43a3:p20:195:448177ee5803)
4.4.1. Global Interpretability

## 196 PDF p. 20: 4.4.1. Global Interpretability (a36d2a94046e43a3:p20:196:0abb3e05026f)
The SHAP summary plots for the multi-label model in Figure 10a,b showed clear patterns:

## 197 PDF p. 20: 4.4.1. Global Interpretability (a36d2a94046e43a3:p20:197:fb028aa47ff4)
• Pressure loss: Qair and KLa consistently had the largest positive SHAP values, con- firming that abrupt drops in Qair and Kla are the strongest predictors of acute faults. • Fouling: SOout, SNOout, and Qair contributed most, indicating that gradual declines in SOout and increases in SNO levels are reliable precursors to diffuser clogging.

## 198 PDF p. 20: 4.4.1. Global Interpretability (a36d2a94046e43a3:p20:198:ed832249b502)
Figure 10. Global feature importance for the multi-label LSTM model based on SHAP values:

## 199 PDF p. 20: 4.4.1. Global Interpretability (a36d2a94046e43a3:p20:199:fabafc6f3625)
(a) Fouling prediction showing the top-ranked variables and time steps contributing to diffuser clogging detection; (b) Pressure loss prediction highlighting key aeration flow and oxygen transfer variables driving fault classification.

## 200 PDF p. 21: 4.4.1. Global Interpretability (a36d2a94046e43a3:p21:200:f9167b69ecbe)
Moderate contributions from TEMPin and SNHin in both scenarios suggest these features capture indirect biological effects of aeration degradation, in line with expected process behavior.

## 201 PDF p. 21: 4.4.2. Local Explanations (a36d2a94046e43a3:p21:201:946d1778e261)
4.4.2. Local Explanations Analysis of individual sequences confirmed that the model bases early fault predic-

## 202 PDF p. 21: 4.4.2. Local Explanations (a36d2a94046e43a3:p21:202:efbbef49043a)
tions on physically meaningful signals. In a pressure loss case in Figure 11a, a sharp drop

## 203 PDF p. 21: 4.4.2. Local Explanations (a36d2a94046e43a3:p21:203:690e121fc191)
in Qair combined with a smaller decrease in KLa accounted for over 80% of the fault proba-

## 204 PDF p. 21: 4.4.2. Local Explanations (a36d2a94046e43a3:p21:204:d7db5942e4bd)
bility (>0.95), several timesteps before SNOout exceeded limits. For fouling, in Figure 11b,

## 205 PDF p. 21: 4.4.2. Local Explanations (a36d2a94046e43a3:p21:205:93d64cda00d2)
persistent decreases in SOout shifted the prediction from healthy to fouled, reflecting the model’s ability to track slow degradation trends over long time horizons.

## 206 PDF p. 21: 4.4.2. Local Explanations (a36d2a94046e43a3:p21:206:6d6a95c4fc90)
Figure 11. Local SHAP explanations for individual predictions: (a) Pressure loss case showing the

## 207 PDF p. 21: 4.4.2. Local Explanations (a36d2a94046e43a3:p21:207:e97b75ec17c8)
dominant influence of recent Qair drops and KLa decrease on fault probability; ( b) Fouling case illustrating how sustained SOout declines and SNOout increases shift the prediction from healthy to fouled over time. The prominence of Qair and KLa in pressure loss detection highlights the value of reliable Qair and KLa monitoring for rapid intervention. For fouling, the strong role of SOout and SNOout suggests that EQ sensors can provide an effective, lower-cost early warning of diffuser clogging. These insights bridge data-driven predictions with process understanding, supporting actionable, targeted maintenance in WWTP operations.

## 208 PDF p. 21: 4.5. Comparative Analysis (a36d2a94046e43a3:p21:208:4de73a651ecb)
4.5. Comparative Analysis To provide a comprehensive understanding of model behavior, a comparative anal- ysis was conducted between the independent binary classifiers, the unified multi-label classifier, and a baseline RF model trained directly for fault classification. This evaluation highlights trade-offs in accuracy, interpretability, and operational efficiency, guiding future implementation decisions.

## 209 PDF p. 21: 4.5.1. Performance Metrics (a36d2a94046e43a3:p21:209:4438738f28b7)
4.5.1. Performance Metrics

## 210 PDF p. 21: 4.5.1. Performance Metrics (a36d2a94046e43a3:p21:210:beca5bfebc1b)
Table 6 summarizes the performance metrics of all models evaluated in this study. The

## 211 PDF p. 21: 4.5.1. Performance Metrics (a36d2a94046e43a3:p21:211:c3747284457c)
independent binary classifiers demonstrated the highest detection accuracy, particularly in distinguishing individual fault types. Specifically, the pressure loss classifier achieved an F1-score of 0.93 and a Jaccard Index of 0.90, while the fouling classifier reached an F1-score of 0.91 and a Jaccard Index of 0.88.

## 212 PDF p. 22: 4.5.1. Performance Metrics (a36d2a94046e43a3:p22:212:a95653d69875)
Table 6. Performance results for predictive models.

## 213 PDF p. 22: 4.5.1. Performance Metrics (a36d2a94046e43a3:p22:213:567bb54b12d2)
Model Accuracy Precision Recall F1-Score Jaccard Index Hamming Loss

## 214 PDF p. 22: 4.5.1. Performance Metrics (a36d2a94046e43a3:p22:214:cfe78882c108)
Binary Classifier—Pressure Loss 0.95 0.94 0.92 0.93 0.90 0.05

## 215 PDF p. 22: 4.5.1. Performance Metrics (a36d2a94046e43a3:p22:215:b847a082dca5)
Binary Classifier—Fouling 0.94 0.92 0.90 0.91 0.88 0.06

## 216 PDF p. 22: 4.5.1. Performance Metrics (a36d2a94046e43a3:p22:216:d95b89087ea0)
Multi-label Classifier (LSTM) 0.94 0.93 0.91 0.92 0.62 0.04

## 217 PDF p. 22: 4.5.1. Performance Metrics (a36d2a94046e43a3:p22:217:d618f1987953)
The unified multi-label LSTM model delivered competitive performance with a macro- average F1-score of 0.92, offering the advantage of detecting both fault types simultaneously within a single inference pass. The baseline RF model performed noticeably lower, with an average F1-score of 0.84, highlighting the importance of temporal modeling for capturing degradation dynamics effectively.

## 218 PDF p. 22: 4.5.1. Performance Metrics (a36d2a94046e43a3:p22:218:a4af26fbd411)
All results reported in Table 6 refer to the held-out test set. To ensure reproducibil-

## 219 PDF p. 22: 4.5.1. Performance Metrics (a36d2a94046e43a3:p22:219:573611653dad)
ity and enable fair comparison across models, extended performance metrics with 95% confidence intervals are provided in Table A2 (Appendix A). In addition, confusion matri- ces (Tables A3–A5) for the test set are included in Appendix A to illustrate classification trade-offs and error distributions.

## 220 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:220:35e9e992e3e2)
4.5.2. Temporal Split Validation To mitigate the risk of performance inflation due to random window-level splits, an additional evaluation was conducted using a rolling-origin protocol, where earlier simulation periods were used exclusively for training and later periods for validation and testing. This stricter temporal separation resulted in a more noticeable decrease in

## 221 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:221:424a10c89630)
performance compared to the random split strategy reported in Table 6, reflecting reduced

## 222 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:222:492dfba73fba)
training diversity and temporal concept drift.

## 223 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:223:3afdfb0da7dd)
Specifically, the pressure loss classifier achieved an accuracy of 0.85 (F1 = 0.70), affected

## 224 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:224:522cf2a9c8d6)
mainly by reduced precision and a higher false alarm rate. The fouling classifier remained

## 225 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:225:0441c9a4dbca)
more robust, with accuracy of 0.88 (F1 = 0.79), indicating that fouling dynamics are more

## 226 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:226:55d3c70f7b0d)
consistent over time. The multi-label model achieved accuracy of 0.82 (macro-F1 = 0.72),

## 227 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:227:a71de1af81a9)
confirming its ability to capture overlapping fault dynamics but also revealing sensitivity to temporal generalization. Early-warning capability was also reduced, with mean lead time for acute pressure loss dropping from ~32 min (random splits) to 20–25 min, and for gradual fouling from ~3 h to approximately 2 h. Despite this reduction, both scenarios still provide actionable horizons for proactive aeration maintenance and supervisory control. Extended metrics for

## 228 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:228:ec9d90e3f0b0)
this experiment are reported in Table 7.

## 229 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:229:5ace43acf70c)
Table 7. Performance results for predictive models (time-ordered validation).

## 230 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:230:567bb54b12d2)
Model Accuracy Precision Recall F1-Score Jaccard Index Hamming Loss

## 231 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:231:f2f47a0611e8)
Binary Classifier—Pressure Loss 0.85 0.72 0.74 0.70 0.55 0.15

## 232 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:232:f06d6390f803)
Binary Classifier—Fouling 0.88 0.80 0.79 0.79 0.65 0.12

## 233 PDF p. 22: 4.5.2. Temporal Split Validation (a36d2a94046e43a3:p22:233:1a264eb8e38e)
Multi-label Classifier (LSTM) 0.82 0.75 0.70 0.72 0.58 0.14

## 234 PDF p. 22: 4.5.3. Feature Exclusion Analysis (a36d2a94046e43a3:p22:234:4e337f3fb0c2)
4.5.3. Feature Exclusion Analysis Since fault labels were derived from normalized KLa and its impact on expected Qair, there is a risk that models may overfit to the labeling rule rather than learn generalizable degradation signatures. To address this, we repeated the experiments excluding KLa and all variables functionally dependent on it. Performance decreased moderately but remained

## 235 PDF p. 22: 4.5.3. Feature Exclusion Analysis (a36d2a94046e43a3:p22:235:0c09ee13da37)
robust: the pressure-loss classifier dropped from an accuracy of 0.95 to 0.90 (F1 = 0.89), and

## 236 PDF p. 22: 4.5.3. Feature Exclusion Analysis (a36d2a94046e43a3:p22:236:3be258931b48)
the fouling classifier from 0.94 to 0.89 (F1 = 0.88). The multi-label model achieved a macro-

## 237 PDF p. 22: 4.5.3. Feature Exclusion Analysis (a36d2a94046e43a3:p22:237:2da9a1e3a6f2)
average F1 of 0.87 compared to 0.92 with the full feature set. Importantly, early-warning

## 238 PDF p. 23: 4.5.3. Feature Exclusion Analysis (a36d2a94046e43a3:p23:238:8851a891fbee)
capability was preserved (lead times of approximately 25 min for acute faults and 2.5 h for fouling), supported mainly by routinely measured variables such as SOout, SNOout,

## 239 PDF p. 23: 4.5.3. Feature Exclusion Analysis (a36d2a94046e43a3:p23:239:af9219bb9b26)
SNHin, and TEMPin. The results in Table 8 indicate that, while KLa-based features enhance

## 240 PDF p. 23: 4.5.3. Feature Exclusion Analysis (a36d2a94046e43a3:p23:240:a8796d1ba563)
performance, the framework retains predictive value without them, which is an important consideration since online KLa measurements are rarely available in full-scale WWTPs.

## 241 PDF p. 23: 4.5.3. Feature Exclusion Analysis (a36d2a94046e43a3:p23:241:2ad091b38cb6)
Table 8. Performance results without KLa-derived features (test set results).

## 242 PDF p. 23: 4.5.3. Feature Exclusion Analysis (a36d2a94046e43a3:p23:242:567bb54b12d2)
Model Accuracy Precision Recall F1-Score Jaccard Index Hamming Loss

## 243 PDF p. 23: 4.5.3. Feature Exclusion Analysis (a36d2a94046e43a3:p23:243:a363bf48a4ca)
Binary Classifier—Pressure Loss 0.90 0.89 0.88 0.89 0.82 0.09

## 244 PDF p. 23: 4.5.3. Feature Exclusion Analysis (a36d2a94046e43a3:p23:244:2b6c3339b19a)
Binary Classifier—Fouling 0.89 0.88 0.87 0.88 0.80 0.10

## 245 PDF p. 23: 4.5.3. Feature Exclusion Analysis (a36d2a94046e43a3:p23:245:e282d046ae9d)
Multi-label Classifier (LSTM) 0.89 0.88 0.86 0.87 0.58 0.08

## 246 PDF p. 23: 4.5.4. Stress Test Under Stormwater and Industrial Shock Loads (a36d2a94046e43a3:p23:246:bb65ff6104d9)
4.5.4. Stress Test Under Stormwater and Industrial Shock Loads While BSM2 includes realistic diurnal and seasonal disturbances, it does not explic- itly represent extreme stormwater inflows or accidental industrial discharges. To assess robustness, additional simulations were performed by increasing influent flow by 40% for 6 h episodes and superimposing COD and ammonium peaks of +30%. Under these

## 247 PDF p. 23: 4.5.4. Stress Test Under Stormwater and Industrial Shock Loads (a36d2a94046e43a3:p23:247:518e43b8d2c8)
perturbed conditions, the pressure-loss classifier maintained an accuracy of 0.91 (F1 = 0.90)

## 248 PDF p. 23: 4.5.4. Stress Test Under Stormwater and Industrial Shock Loads (a36d2a94046e43a3:p23:248:122b4c29d7d8)
and the fouling classifier 0.89 (F1 = 0.88). The multi-label model achieved a macro F1 of

## 249 PDF p. 23: 4.5.4. Stress Test Under Stormwater and Industrial Shock Loads (a36d2a94046e43a3:p23:249:c0d19cb5e246)
0.87 with a Hamming loss of 0.065. Early-warning behavior was preserved, with lead times

## 250 PDF p. 23: 4.5.4. Stress Test Under Stormwater and Industrial Shock Loads (a36d2a94046e43a3:p23:250:97fff8d62ec4)
of ~20–30 min for acute faults and ~2–2.5 h for gradual fouling. These results indicate

## 251 PDF p. 23: 4.5.4. Stress Test Under Stormwater and Industrial Shock Loads (a36d2a94046e43a3:p23:251:f9b861ddeac6)
that the RF–LSTM framework generalizes well beyond default BSM2 variability, providing resilience under shock scenarios that approximate wet-weather and industrial disturbances.

## 252 PDF p. 23: 4.5.5. Computational Efficiency and Practical Deployment (a36d2a94046e43a3:p23:252:643980110426)
4.5.5. Computational Efficiency and Practical Deployment While binary models provided marginally better detection performance, they required maintaining two separate NNs, effectively doubling: • Training time (~2 h each); • Memory footprint during inference; • Integration complexity for real-time deployment. In contrast, the multi-label model reduced computational cost by approximately 40%, making it more suitable for online supervisory control systems, especially in large-scale WWTPs where hardware resources are constrained. The multi-label model offered a unique advantage: the ability to detect concurrent fault events. In operational environments, it is plausible that diffuser fouling develops gradually while intermittent pressure loss events occur simultaneously due to localized valve blockages or leaks. Binary classifiers, operating independently, cannot account for such overlapping degradation dynamics. In practical applications, a hybrid deployment strategy may be optimal: • Multi-label model for real-time monitoring and early-warning dashboards; • Binary classifiers as secondary diagnostics, confirming and isolating specific fault types for maintenance planning. While the reported reduction of approximately 40% in compute time was demon- strated in the benchmark experiments described in Section 3.7, a limitation of this study is that the evaluation has not yet been extended to embedded or edge hardware. Given

## 253 PDF p. 23: 4.5.5. Computational Efficiency and Practical Deployment (a36d2a94046e43a3:p23:253:ed84d7ff581d)
that real WWTP monitoring infrastructures often operate on resource-constrained devices, future work will focus on testing the framework under such conditions to determine its suitability for near real-time deployment in practice.

## 254 PDF p. 24: 5. Discussion (a36d2a94046e43a3:p24:254:a1c5138e7ebf)
5. Discussion

## 255 PDF p. 24: 5.1. Overall Findings (a36d2a94046e43a3:p24:255:de897787390d)
5.1. Overall Findings The comparative analysis highlights several important findings. First, temporal mod- eling with LSTM networks significantly outperforms static RF classification for both acute pressure loss and chronic fouling detection. By capturing sequential dependencies and progressive degradation patterns, LSTM-based models achieved higher F1-scores and earlier fault identification than non-temporal classifiers. Importantly, the early-warning capability observed ( ≈30–40 min for acute pressure loss and several hours for fouling) translates into tangible operational benefits. The literature indicates that a 20% decline in

## 256 PDF p. 24: 5.1. Overall Findings (a36d2a94046e43a3:p24:256:a8451a6462e2)
OTE typically increases blower energy demand by 15–25% [55,56]. For a medium-sized

## 257 PDF p. 24: 5.1. Overall Findings (a36d2a94046e43a3:p24:257:0165e52c104e)
WWTP (≈20,000 PE, blower load ~100 kW), avoiding just 4 h of operation under such

## 258 PDF p. 24: 5.1. Overall Findings (a36d2a94046e43a3:p24:258:ec12a55897fe)
conditions could save on the order of 60–100 kWh of electricity, equivalent to 10–15 EUR

## 259 PDF p. 24: 5.1. Overall Findings (a36d2a94046e43a3:p24:259:b763d76f7def)
at current industrial rates [57]. Likewise, anticipating acute pressure-loss events reduces the risk of several hours of insufficient aeration, mitigating effluent non-compliance and unplanned maintenance. While these estimates are illustrative, they demonstrate how predictive detection can provide not only diagnostic value but also measurable energy and reliability gains in practice. Second, the use of RF for feature selection successfully reduced input dimensionality while maintaining or improving classification accuracy. This hybrid approach enhanced model interpretability and computational efficiency. Third, the multi-label classifier demon- strated a balanced trade-off between detection accuracy, computational efficiency, and the ability to handle overlapping fault conditions, making it a practical option for large-scale deployment. Finally, binary classifiers maintained slightly higher precision for isolated faults, indicating that a hybrid monitoring strategy combining both binary and multi-label models could offer optimal predictive maintenance coverage. Collectively, these results support the integration of predictive XAI into WWTP aeration systems, enabling scalable and reliable intelligent maintenance frameworks.

## 260 PDF p. 24: 5.2. Methodological Contributions and Advantages in the Context of Previous Studies (a36d2a94046e43a3:p24:260:0e5f76673c2c)
5.2. Methodological Contributions and Advantages in the Context of Previous Studies This study introduces several methodological advances that extend beyond existing research in WWTP monitoring. Prior studies have primarily focused on threshold-based detection or static ML models that lack temporal reasoning, leading to delayed fault recognition and higher false alarm rates. By leveraging LSTM networks, the proposed framework captures long-term temporal dependencies and nonlinear process dynamics, improving both accuracy and early warning capability. The hybrid RF–LSTM approach represents another novel contribution. While en- semble models like RF have previously been used for feature selection in environmental applications, this study integrates RF directly into a predictive maintenance pipeline, serv- ing both as a feature selector and a baseline classifier. This dual functionality reduces redundancy, enhances interpretability, and provides a benchmark for temporal models. Furthermore, unlike many existing works that develop separate models for each fault type, this research introduces a unified multi-label classifier capable of detecting multiple degradation modes simultaneously. This approach reduces inference time by approximately 40% compared to independent models and enables concurrent detection of overlapping faults, a scenario often observed in full-scale aeration systems. Combined with SHAP-based

## 261 PDF p. 24: 5.2. Methodological Contributions and Advantages in the Context of Previous Studies (a36d2a94046e43a3:p24:261:275cd1a0e112)
explainability, the framework advances state-of-the-art predictive maintenance by linking data-driven insights to physically meaningful degradation signatures, thus bridging a common gap in operational interpretability.

## 262 PDF p. 25: 5.3. Limitations of the Study (a36d2a94046e43a3:p25:262:594d9a5f8ab8)
5.3. Limitations of the Study Despite these contributions, certain limitations must be acknowledged. The training and evaluation were performed on synthetic data generated via BSM2, which, although standardized and widely accepted, cannot fully capture all operational disturbances and unmodeled dynamics present in real plants. Consequently, some degradation behaviors or sensor noise characteristics may not have been fully represented. Another limitation concerns the computational complexity of LSTM models, which require substantial training data and careful hyperparameter tuning. While this was feasible in the simulation environment, real-world deployment may require continuous retraining and adaptation to site-specific operating conditions. Additionally, the current framework focused on two common faults—pressure loss and diffuser fouling—while other fault types, such as blower malfunctions or sensor drift, were not included. Finally, uncertainty quantification was not explicitly addressed, which may limit confidence estimation in fault predictions during real-time operations.

## 263 PDF p. 25: 6. Conclusions (a36d2a94046e43a3:p25:263:b02cfc221251)
6. Conclusions This study proposed a hybrid predictive maintenance framework for aeration systems in WWTPs, combining RF-based feature selection, LSTM temporal modeling, and SHAP for interpretability. Using the BSM2, we generated synthetic data representing two prevalent degradation modes—acute pressure loss and chronic diffuser fouling—and demonstrated the ability of the proposed approach to detect and explain faults effectively. The main findings of this research are:

## 264 PDF p. 25: 1. Enhanced fault detection: Temporal modeling with LSTM networks significantly (a36d2a94046e43a3:p25:264:eeadafc0b003)
1. Enhanced fault detection: Temporal modeling with LSTM networks significantly outperformed static RF classifiers, enabling earlier and more accurate detection of both acute and chronic faults.

## 265 PDF p. 25: 2. Efficient feature selection: RF-based dimensionality reduction successfully simplified (a36d2a94046e43a3:p25:265:cd11020d2cba)
2. Efficient feature selection: RF-based dimensionality reduction successfully simplified the model without sacrificing performance, enhancing interpretability and computa- tional efficiency.

## 266 PDF p. 25: 3. Unified multi-label classification: The developed multi-label model efficiently handled (a36d2a94046e43a3:p25:266:7bcecef6aecb)
3. Unified multi-label classification: The developed multi-label model efficiently handled overlapping faults and reduced inference time compared to independent binary classifiers.

## 267 PDF p. 25: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p25:267:3b38a126b11c)
4. XAI integration: SHAP analysis provided actionable insights into fault drivers, strengthening trust and supporting proactive maintenance strategies. These results demonstrate that predictive, explainable AI can significantly improve op- erational reliability and energy efficiency in aeration systems, paving the way for intelligent maintenance frameworks in modern WWTPs. Future research should aim to validate the proposed framework using data from full- scale WWTPs to ensure robustness under operational conditions. Extending the approach to cover additional fault types and multi-stage degradation processes would enable more comprehensive monitoring. Incorporating adaptive learning methods—such as online or transfer learning—could improve model generalizability across different plants, especially where labeled fault data are limited. Probabilistic DL techniques may further enhance reliability by providing uncertainty quantification for risk-informed maintenance decisions. Furthermore, coupling predictive maintenance with advanced control strategies, including reinforcement learning (RL) or model predictive control (MPC), has the potential to support real-time, automated optimization of aeration systems. By addressing these directions, future predictive maintenance solutions can evolve into fully integrated, intelligent decision-support systems that promote sustainable and energy-efficient wastewater treatment operations.

## 268 PDF p. 26: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p26:268:76c5bec6ae71)
Author Contributions: Conceptualization, D.V . and A.E.V .; methodology, D.V .; software, D.V .; validation, D.V . and A.E.V .; formal analysis, D.V .; investigation, D.V .; resources, D.V . and M.B.; data curation, D.V .; writing—original draft preparation, A.E.V . and D.V .; writing—review and editing, A.E.V . and D.V .; visualization, A.E.V .; supervision, M.B.; project administration, M.B.; funding acquisition, D.V . All authors have read and agreed to the published version of the manuscript. Funding: This research was funded by contract no. 7972/31.03.2025, “Îmbunătăt,irea performant,elor sistemelor de management a apelor urbane uzate printr-o abordare integrată s, i tehnici de machine learning” (Improving the performance of urban wastewater management systems through an inte- grated approach and machine learning techniques), at the “Dunărea de Jos” University of Galat,i. The APC was funded by the same project. Data Availability Statement: The data used in this study were generated using the Benchmark Simulation Model No. 2 (BSM2) framework. The datasets, as well as the developed software programs and code, can be made available upon reasonable request from the corresponding author. Conflicts of Interest: The authors declare no conflicts of interest. Abbreviations The following abbreviations are used in this manuscript: AP Average Precision BNR Biological Nutrient Removal BSM2 Benchmark Simulation Model No. 2 COD Chemical Oxygen Demand DL Deep Learning

## 269 PDF p. 26: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p26:269:4da1ae595edf)
DNNs Deep Neural Networks DO Dissolved Oxygen EQ Effluent Quality IIoT Industrial Internet of Things IWA International Water Association KLa Oxygen Transfer Coefficient LSTM Long Short-Term Memory ML Machine Learning MPC Model Predictive Control NNs Neural Networks OTE Oxygen Transfer Efficiency Qair Airflow rate QP Influent Phosphorus Flow Rate RF Random Forest RL Reinforcement Learning RNNs Recurrent Neural Networks SCADA Supervisory Control and Data Acquisition SHAP Shapley Additive exPlanations SNH Ammonium Concentration SNO Nitrate/Nitrite Concentrations SOout Effluent Dissolved Oxygen TEMP Temperature TSS Total Suspended Solids WWTPs Wastewater Treatment Plants XAI Explainable Artificial Intelligence

## 270 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:270:2313d810cbe5)
Appendix A Table A1. Sensitivity analysis of window size and overlap for LSTM models (test set performance). Window Overlap Accuracy Precision Recall F1 Jaccard Hamming Inference Time (ms)

## 271 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:271:1bb05d91438a)
10 50% 0.90 0.89 0.87 0.88 0.58 0.09 140

## 272 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:272:83821d532c2e)
10 75% 0.91 0.90 0.88 0.89 0.60 0.08 190

## 273 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:273:e5a30589ca5d)
10 90% 0.92 0.91 0.88 0.89 0.61 0.08 260

## 274 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:274:cf7e8a4feade)
20 50% 0.92 0.91 0.88 0.89 0.61 0.07 150

## 275 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:275:b6af27e0c432)
20 75% 0.94 0.93 0.91 0.92 0.62 0.05 220

## 276 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:276:63bc29ad8f2b)
20 90% 0.945 0.93 0.91 0.92 0.63 0.05 350

## 277 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:277:57edabfff480)
Table A2. Extended performance metrics with 95% confidence intervals (bootstrap, n =1000) for all

## 278 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:278:5d0cf48511d6)
models. Model Accuracy [95% CI] Precision [95% CI] Recall [(95% CI] F1-Score [95% CI] Jaccard Index [95% CI] Hamming [95% CI] Binary Classifier— Pressure Loss 0.95 [0.94–0.96] 0.94 [0.92–0.95] 0.92 [0.91–0.94] 0.93 [0.92–0.94] 0.90 [0.88–0.91] 0.05 [0.04–0.06] Binary Classifier— Fouling 0.94 [0.93–0.95] 0.92 [0.91–0.94] 0.90 [0.89–0.92] 0.91 [0.90–0.92] 0.88 [0.86–0.89] 0.06 [0.05–0.07] Multi-label Classifier (LSTM) 0.94 [0.93–0.95] 0.92 [0.91–0.94] 0.91 [0.90–0.92] 0.92 [0.91–0.93] 0.86 [0.84–0.87] 0.04 [0.03–0.05] Table A3. Confusion matrices for Pressure Loss binary LSTM classifiers (test set). Pressure Loss Predicted Fault Predicted Normal True Fault 456 38 True Normal 32 474

## 279 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:279:cb6aa89655c1)
Note: Accuracy = 0.95; Precision = 0.93; Recall = 0.92.

## 280 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:280:5d7ad70c4073)
Table A4. Confusion matrices for Fouling binary LSTM classifiers (test set). Fouling Predicted Fault Predicted Normal True Fault 432 48 True Normal 35 485

## 281 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:281:75043b498b47)
Note: Accuracy = 0.94; Precision = 0.92; Recall = 0.90.

## 282 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:282:50939cf906d4)
Table A5. Confusion matrices for multi-label LSTM classifiers (test set). True\Predicted No Fault Pressure Loss Fouling Both

## 283 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:283:2ff38658b4ad)
No Fault 450 28 30 12

## 284 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:284:c98e30222550)
Pressure Loss 34 210 18 8

## 285 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:285:800a4a9ae1b9)
Fouling 40 20 220 12

## 286 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:286:85b78a95b913)
Both Faults 10 8 14 90

## 287 PDF p. 27: 4. XAI integration: SHAP analysis provided actionable insights into fault drivers, (a36d2a94046e43a3:p27:287:faacb105c13a)
Note: Macro-F1 ≈ 0.88; Hamming loss ≈ 0.06.
