# A Human–AI Collaborative Framework for Additive Manufacturing Modeling and Decision-Making

Authors: Alexios Papacharalampopoulos; Panagis Foteinopoulos; Olga Maria Karagianni; Panagiotis Stavropoulos
Source: https://doi.org/10.3390/pr13123877
License: CC-BY-4.0
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (26a40d566374e22b:p1:1:c4265e93135d)
Abstract Even though Additive Manufacturing (AM) has become a critical enabler of manufacturing in various industries, its full potential in terms of process quality and productivity has not been achieved yet. The recent developments in Artificial Intelligence (AI) can help toward this goal, especially through Human–AI Collaboration (HAIC). However, existing approaches are focused on certain aspects of the problem, without comprehensively tackling the issue. This study proposes a holistic and AM-specific HAIC framework that combines the different components of human expertise, explainable AI, simulation-based forecasting, and variable-based process control into an integrated decision-making structure. The key findings include the identification of the most important variables that should be utilized, including their classification through the input of experts in terms of importance (utilizing the presented M-S metric), controllability, and the most suitable agent (human, AI, both) to effectively control each variable. Finally, the concept of the framework for effective HAIC in AM is analyzed, including the operational sequence of sensing, AI analysis, human evaluation, decision implementation, and feedback loops. Two complementary case studies are presented; the first provides a conceptual example, and the second one develops a quantitative scenario that allows the comparison of three decision pathways—AI-only, Human-only, and HAIC.

## 2 PDF p. 1: Abstract (26a40d566374e22b:p1:2:7681381296be)
Keywords: Additive Manufacturing; modeling; Human–AI Collaboration; process optimization; AI

## 3 PDF p. 1: 1. Introduction (26a40d566374e22b:p1:3:41ad50385ad6)
1. Introduction Additive Manufacturing (AM)—more commonly known as 3D printing—is a dis- ruptive technology used for manufacturing parts that involves the sequential addition of material layers and the fusing of those layers according to a digital 3D model [1]. AM builds an object from the ground up, while traditional subtractive processes remove material from a solid block. This method provides advantages such as improved material efficiency, reduced waste, and allows for complex geometries, which would be expensive, difficult, or impossible to make when using traditional manufacturing [ 2]. Over the past decade, AM has transitioned from a prototyping technology to a viable solution for end-use prod- ucts in several diverse industry sectors, including aerospace, automotive, biomedical, and tooling. There are many reasons AM is becoming more compelling within the current man- ufacturing landscape: demand for agility and speed in developing products; lightweight, Processes 2025, 13, 3877 https://doi.org/10.3390/pr13123877

## 4 PDF p. 2: 1. Introduction (26a40d566374e22b:p2:4:903b62ebcbc9)
high-performance products; shifts to decentralized, on-demand manufacturing, which provide increased resilience [3,4]. Despite its promising advantages, AM presents a range of complexities and techni- cal challenges that must be addressed for its wider industrial adoption [ 5]. One major area is the process optimization towards improved quality and productivity, which in- volves fine-tuning a multitude of parameters—such as laser power, scan speed, layer thickness, and material properties—to ensure part quality, consistency, and performance. In particular, the interdependencies among these parameters make it difficult to establish standardized settings across different machines, materials, or geometries [ 6]. Previous experience (trial-and-error and experimental-empirical optimization), as well as various software tools, including simulations, have been developed to help the engineers tackle this important issue. Furthermore, in recent years, the application of AI in Additive Manufacturing (AM) has steadily increased to facilitate the replication of human reasoning aspects, such as pat- tern recognition, decision-making under uncertainty, and adaptive learning from data [7]. While this trend may lead to improved efficiency and consistency in operations, it would also raise issues regarding transparency, accountability, and the removal of the context- driven judgment that is typically provided by humans [8]. This highlights the important

## 5 PDF p. 2: 1. Introduction (26a40d566374e22b:p2:5:74968db34b04)
principle of designing an AI system, not as an autonomous decision-maker, but to play a supportive and enhancing role in human decision-making, particularly in high-risk or uncertain environments [9]. This also applies to manufacturing-related applications, as they are complex and multi-layered in nature [10]. Thus, by incorporating expert knowledge such as materials behavior, heuristics, safety restrictions, etc., into an AI framework, the system not only becomes more accurate but also more transparent and explainable to engineers and operators, simultaneously increasing its trustworthiness. The resulting inte- grated system can enforce domain-specific constraints, prevent unreasonable AI outputs, and incorporate AI recommendations into practical applications for the shop floor [4]. Similarly, the integration of AI into AM does not fully replace the need for human intervention, particularly in decision-making scenarios that involve complex trade-offs, contextual understanding, or domain-specific expertise [ 11]. This was the drive for the creation of Human-AI Collaboration (HAIC) schemes. HAIC applications have the po- tential to improve efficiency, accuracy, and innovation by combining the complementary advantages of human expertise and AI. While AI systems excel at processing large amounts of data, recognizing patterns, and performing repetitive tasks with high speed and accuracy, human experts offer creativity, problem-solving, and insights that AI cannot replicate [12].

## 6 PDF p. 2: 1. Introduction (26a40d566374e22b:p2:6:718996e93b05)
In the context of optimized design and simulation in AM, collaborative approaches leveraging HAIC can have a transformative impact, utilizing topology optimization and generative design [ 13,14]. These tools can efficiently explore design alternatives that satisfy specified requirements and design performance goals, without being labor-intensive, leading to higher speed and accuracy in decision-making that is systematically aligned with productivity goals and constraints in the real world [15]. Accordingly, HAIC for AM, leveraging modeling and control, can offer a more intel- ligent, flexible, and sustainable manufacturing environment to ultimately pave the way for high-performance next-generation manufacturing systems to meet essential industrial conditions and productivity adaptability gains. Although several general frameworks exist for evaluating human–AI collaboration and for designing human-centered explainable AI [16,17], the literature reveals a shortage of domain-specific frameworks tailored to AM modeling and decision-making. Existing HAIC applications tend to be domain-agnostic and focus on evaluation metrics or interaction modes rather than on AM-specific constraints, Key Performance Indicators (KPIs), and process parameters such as material batch variabil-

## 7 PDF p. 3: 1. Introduction (26a40d566374e22b:p3:7:c7c1aeb24229)
ity, machine-level physics, and safety/regulatory requirements. Some conceptual studies discuss human–machine collaboration in AM propose architectural building blocks [7,15], but few deliver operational, hybrid rule/data pipelines or controlled human-in-the-loop frameworks that include AM-specific production-level KPIs and process parameters. Some works approach this [18], yet even these are limited in scope (focusing largely on moni- toring or modeling sub-tasks rather than full decision pipelines under shock, and often in controlled or lab settings). Recent studies tackle important aspects of the topic; however, not holistically. More specifically, works on human-centered AM for Industry 5.0 emphasize the operator well- being, transparent interfaces, and resilience [ 15]. Current studies on explainable AI for in-process defect detection and quality monitoring show that the use of explainable AI techniques can, to a certain extent, benefit the understanding and diagnostic capabilities of operators in AM. However, these techniques are mainly used for detection and post hoc explanations rather than integrated decision-making during the process [19]. Experimental studies also show that explainable results, to a large extent, improve human task perfor- mance and alignment with AI suggestions, which means that transparency is useful for human–AI cooperation in industrial settings [20]. Moreover, reviews of human-in-the-loop

## 8 PDF p. 3: 1. Introduction (26a40d566374e22b:p3:8:6712142c0542)
(HITL) and human-centered smart-manufacturing approaches document the increase in use cases, such as design co-creation, monitoring, and supervisory interfaces, but at the same time, pointed out the lack of standardized operational frameworks that incorporate explainability, human role definitions, and production-level KPI control [21]. Addition- ally, regarding earlier HITL approaches, human operators reactively respond to process anomalies without systematic role allocation [22], requiring ad hoc human intervention and post-build quality assessment methods [23]. Finally, existing HAIC approaches using digital twins to integrate physics-based models with sensor data for fault detection lack explicit human-AI role allocations and systematic variable prioritization [7,24]. More details on how the proposed framework differs from earlier HAIC or HITL approaches can be

## 9 PDF p. 3: 1. Introduction (26a40d566374e22b:p3:9:ad8c1a7d0608)
found in Table 1.

## 10 PDF p. 3: 1. Introduction (26a40d566374e22b:p3:10:30912236a4c6)
Table 1. Comparison highlighting the contributions of the proposed framework to earlier HAIC or

## 11 PDF p. 3: 1. Introduction (26a40d566374e22b:p3:11:deba2d5840fd)
HITL approaches [7,15,19,21–24].

## 12 PDF p. 3: 1. Introduction (26a40d566374e22b:p3:12:10f2f6696893)
Aspect Traditional HITL Existing HAIC Current Study Role Definition Ad hoc, reactive Implicit boundaries Explicit matrix (AI-dominant, Human-dominant, Shared) Variable Prioritization No systematic ranking Sensitivity-based M-S metric (importance and consensus) KPI Control Post-build monitoring Real-time prediction Dual control: Parameters and KPIs utilizing simulations and surrogate models Model Updates Manual tuning Unclear scope Selective (localized) vs. Global (systematic) As per the above, currently, there is no holistic, AM-specific HAIC framework that brings together the different components of human expertise, explainable AI, simulation- based forecasting, and KPI-based process control into an integrated decision-making struc- ture. Current approaches focus on single problems (for instance, defect detection or design co-creation), pay attention to user interfaces without providing any operational control logic, or base their whole operation on AI predictions without formally integrating the human constraints, responsibilities, or traceable decision pathways. The absence of a holistic human–AI decision pipeline—in particular one which is based on AM physics, measurable KPIs, and Industry 5.0 guidelines of human-centricity and resilience—stands as

## 13 PDF p. 4: 1. Introduction (26a40d566374e22b:p4:13:ed81fc158888)
an important literature gap. Additionally, most existing research on HAIC in manufactur- ing focuses on high-level supervisory tasks or ergonomic interfaces, with limited attention to the joint decision-making mechanisms needed for AM process control. Likewise, AM studies that incorporate AI seldom integrate human expertise in a structured manner, instead treating human adjustments as ad hoc overrides. As a result, there remains a gap in understanding how human knowledge and AI predictions can be combined systematically to support decisions such as scan strategy selection, control parameter adjustment, or anomaly handling. This gap limits the practical adoption of collaborative AI in AM and motivates the present study, which proposes a standardized evaluation protocol and set of variables for human–AI collaboration in modeling and control for AM, addressing the current lack of agreed metrics. More specifically, this paper addresses this gap by proposing a holis- tic, structured HAIC framework tailored to AM process modeling and decision-making. The framework integrates (i) AI-derived thermal and geometric indicators; (ii) human constraints related to manufacturability, part geometry, and operator experience; (iii) an interaction mechanism for iterative refinement of decisions. Using two case studies, involv- ing multi-criteria evaluation of infill and scan strategy options, the paper demonstrates

## 14 PDF p. 4: 1. Introduction (26a40d566374e22b:p4:14:c9787fe9c11f)
how AI-only, human-only, and HAIC-based decisions differ, and highlights the advantages of hybrid intelligence in balancing performance with robustness. The key contributions of this work are as follows: • A formal HAIC framework for AM, specifying roles, information flows, and decision points between human experts and AI agents. • A multi-criteria decision structure that integrates thermal indices, namely Stress For- mation Tendency Index (SFTI), geometric sensitivity (e.g., wall thickness), and build- time considerations. • A simulation-based case study that compares human-only, AI-only, and HAIC deci- sions, illustrating how hybrid collaboration improves decision robustness. • A scalable interaction model that supports multi-user involvement and aligns with Industry 5.0 principles of human-centricity, explainability, and resilience. This structured approach provides a foundation for implementing practical human–AI collaboration in AM and offers a reproducible pathway for future experimental validation.

## 15 PDF p. 4: 2. Method (26a40d566374e22b:p4:15:3803e7dae55c)
2. Method The proposed methodology consists of the following steps: • Step 1: Selection of the relevant variables (controllable process parameters and mea- surable KPIs) to be used in the investigation. • Step 2: Classification of the variables with respect to importance. • Step 3: Classification of the variables regarding their controllability and who is best- suited to control each one (human, AI, or both). • Step 4: Formation of a framework for HAIC on AM modeling, monitoring, and control, based on the outcomes of the previous steps. To this end, initially, the variables to be used are identified based on an extensive literature review on the topic—Step 1. Then, the classification of the variables follows, based on three criteria, namely, importance (Step 2), as well as ease of control, and who is best-suited to control each variable (human, AI, or hybrid approach)—Step 3. To ensure a successful classification in terms of importance, questionnaires were created, and answers from specialists in the field were used for the sorting of the variables in terms of importance, controllability, and control responsibility (Steps 2 and 3). An HAIC framework is then suggested on how these variables can be elaborated by both agents (human and AI) for

## 16 PDF p. 5: 2. Method (26a40d566374e22b:p5:16:4e63cffd7fa3)
modeling, monitoring, and control of AM processes (Step 4). Finally, two case studies are presented, showcasing the benefits of the application of the developed framework, followed by a discussion and conclusions. The idea and the steps followed in this study are

## 17 PDF p. 5: 2. Method (26a40d566374e22b:p5:17:8f63c43069c8)
also illustrated in Figure 1.

## 18 PDF p. 5: 2. Method (26a40d566374e22b:p5:18:7f160c099fe9)
Figure 1. Schematic depiction of the steps followed for the creation of the proposed HAIC Framework

## 19 PDF p. 5: 2. Method (26a40d566374e22b:p5:19:979a257c447d)
on modeling, monitoring, and control of AM processes. Although this work proposes a comprehensive HAIC framework for decision support and control in Additive Manufacturing, several limitations should be acknowledged. First, the study is primarily conceptual and methodological; it defines the structure, decision hierarchy, KPI prioritization, and simulation integration required for safe and efficient HAIC operation, but does not implement or experimentally validate the full system. As such, it cannot capture the variability of AM machines in real life, sensor noise, or the dynamics of operator— AI interaction. Additionally, although the framework describes which parameters should be under the control of humans, AI, or shared authority, the efficiency of these assignments might vary according to the industry environment, operator skill level, and organizational limitations. Moreover, the suggested merging of physics- based and data-driven models is based on the existence of accurate simulations and reliable real-time sensing, which might not always be the case in production settings.

## 20 PDF p. 5: 2.1. Step 1: Selection of the Variables for the Investigation (26a40d566374e22b:p5:20:28112dea38e7)
2.1. Step 1: Selection of the Variables for the Investigation In AM, physics-based modeling serves as a foundational tool for understanding and predicting the complex physical phenomena that occur during the fabrication process. By simulating the interactions between thermal, mechanical, and material behaviors at various scales, such models offer critical insights into the underlying factors that influence the quality and reliability of the final product. Through these simulations, it becomes possible to identify, quantify, and monitor specific process parameters that have a direct impact on important KPIs, like dimensional accuracy, material properties, surface integrity, and structural performance [22]. These parameters can be extracted from the model outputs and used to evaluate and optimize process outcomes. The variables (KPIs and process

## 21 PDF p. 5: 2.1. Step 1: Selection of the Variables for the Investigation (26a40d566374e22b:p5:21:a17de2c1eebb)
parameters) that appear in Table 2, derived from physics-based modeling, form a data-

## 22 PDF p. 5: 2.1. Step 1: Selection of the Variables for the Investigation (26a40d566374e22b:p5:22:3c005af96707)
driven foundation for process control and quality assurance in AM, enabling informed decision-making and continuous improvement within both manual and automated produc- tion environments. An extensive literature review has led to this selection and classification. More details on the different variables can be found in Appendix A.

## 23 PDF p. 5: 2.1. Step 1: Selection of the Variables for the Investigation (26a40d566374e22b:p5:23:96c9ef9a15e2)
Table 2. Variables utilized in the investigation for an effective HAIC for decision-making in AM,

## 24 PDF p. 5: 2.1. Step 1: Selection of the Variables for the Investigation (26a40d566374e22b:p5:24:a3c31ea3fea9)
including control and the use of simulations. Variable Group Variable Name Short Description Thermal-related Cooling rate The rate at which a part is cooled down during its manufacturing. Critical for microstructural evolution, including grain size and morphology, as well as phase changes, which directly affect the mechanical properties of the end part [25–28].

## 25 PDF p. 6: 2.1. Step 1: Selection of the Variables for the Investigation (26a40d566374e22b:p6:25:8684d17a02f6)
Table 2. Cont.

## 26 PDF p. 6: 2.1. Step 1: Selection of the Variables for the Investigation (26a40d566374e22b:p6:26:1e1021dc10aa)
Variable Group Variable Name Short Description Thermal-related Melt pool dynamics The size and shape of the melt pool are crucial for the microstructure of the final part. Stability in dynamics minimizes defects such as porosity and improves surface roughness [29–32]. Penetration depth The depth that the melt pool reaches due to the heat offered by the heat source. Critical for ensuring successful bonding between consecutive layers [33]. Residual stresses The uneven heating and cooling that occur during the manufacturing of parts in AM lead to the development of thermal stresses, leading to deformations and even cracks [34]. Temperature distribution Uneven temperature distribution causes thermal stresses, leading to warping and potentially cracks [35–37]. Thermal deformations and warping Deviation from the intended geometry due to uneven heating and cooling [1]. Thermal gradients A measure of how uneven the thermal field is, which is linked to important defects [38–40]. Material-related Feedstock material properties The properties and quality of raw materials largely affect process stability, part quality, and potential defects [41]. Material phase change Phase changes in thermal-based AM—solid (raw material) to liquid (melt pool) to solid (consolidated part)—play a major role in grain structure; linked to important defects [42,43]. Powder bed density (PBF) Uniformity of powder layer distribution contributes to avoiding voids and other defects [44,45]. Operational and

## 27 PDF p. 6: 2.1. Step 1: Selection of the Variables for the Investigation (26a40d566374e22b:p6:27:b325080a7fa0)
environment-related Ambient temperature and humidity effects The ambient environment of the AM system significantly influences process stability and raw material characteristics [46,47]. Energy efficiency High energy consumption raises operation costs, and if energy density is not properly controlled, defects will also occur [48]. Energy input (laser/beam power) Consistent energy density plays a major role in a large number of quality-related characteristics [49]. Gas flow dynamics The flow of shielding gas is important for removing by-products of the process and ensuring stability [50]. Layer thickness Layer thickness affects both the quality of the part and the total build time required [1]. Overlap The deliberate overlap of adjacent scan tracks or hatch lines ensures uninterrupted fusion and a uniform density [51]. Process repeatability Consistency in achieving the same results across different builds of the same part [52]. Scanning speed Scanning speed dictates how fast the energy source moves during deposition (or across the powder bed), affecting the stability of the melt pool and directly influencing its dynamics [49]. Working distance deviation Working distance refers to the distance between the focusing optics and the surface of the powder bed or part [53]. Interlayer dwell time Interlayer Dwell Time (IDT) is defined as the time pause between the depositions of successive layers, which plays a crucial role in heat control, directly

## 28 PDF p. 6: 2.1. Step 1: Selection of the Variables for the Investigation (26a40d566374e22b:p6:28:d478d18cca09)
affecting the cooling between successive layers and consequently the melt pool geometry [54].

## 29 PDF p. 7: 2.1. Step 1: Selection of the Variables for the Investigation (26a40d566374e22b:p7:29:8684d17a02f6)
Table 2. Cont.

## 30 PDF p. 7: 2.1. Step 1: Selection of the Variables for the Investigation (26a40d566374e22b:p7:30:4dc1d22e7060)
Variable Group Variable Name Short Description Defect-related Dimensional accuracy Dimensional accuracy measures how well the printed component matches its intended CAD geometry [55,56]. Microstructure Microstructure includes grain size, orientation, and phase composition in the fabricated material; crucial for determining important mechanical properties [57]. Porosity Presence of voids or unfilled spaces in the printed part. Surface roughness Surface roughness is indicative of the outer surface quality and texture of a component [58].

## 31 PDF p. 7: 2.2. Steps 2&3: Classification (26a40d566374e22b:p7:31:9833ed43d0cd)
2.2. Steps 2&3: Classification This section presents the results of an expert-driven assessment of the presented vari- ables (process parameters and KPIs) relevant to AM processes. The assessment focuses on two critical dimensions: the importance of monitoring each variable and the degree to which each one can currently be measured and controlled using existing technologies. By collecting and synthesizing responses from experienced professionals in the field, this section provides insight into which variables are considered most vital for process optimiza- tion and quality assurance. The consolidated results capture a multidimensional view of the current maturity levels associated with the monitoring and control of various variables. In the first survey, five participants with practical and theoretical experience in the operation and quality monitoring of AM have been asked to rank each one of the identified

## 32 PDF p. 7: 2.2. Steps 2&3: Classification (26a40d566374e22b:p7:32:f69b8f402405)
variables of Table 2 using a three-point Likert scale to indicate their opinion on how

## 33 PDF p. 7: 2.2. Steps 2&3: Classification (26a40d566374e22b:p7:33:8eae9b095b20)
important they think the control and understanding of each of the following is for the

## 34 PDF p. 7: 2.2. Steps 2&3: Classification (26a40d566374e22b:p7:34:9abab262fdef)
success and reliability of AM processes. The scale is defined as follows: 1 = Not So

## 35 PDF p. 7: 2.2. Steps 2&3: Classification (26a40d566374e22b:p7:35:91104983ba34)
Important, 2 = Moderately Important, 3 = Extremely Important. Responses were collected

## 36 PDF p. 7: 2.2. Steps 2&3: Classification (26a40d566374e22b:p7:36:56d3d3cb32ac)
from these individuals and were used to analyze overall trends with the help of statistical measures, as described hereafter. In the second survey, the same participants were asked two follow-up questions. The first one was “To what extent can each variable be directly controlled or influenced during

## 37 PDF p. 7: 2.2. Steps 2&3: Classification (26a40d566374e22b:p7:37:4aed47ebc7c2)
the manufacturing process?”, in the following scale: 1 = Not controllable at all, 2 = Control-

## 38 PDF p. 7: 2.2. Steps 2&3: Classification (26a40d566374e22b:p7:38:6ad9a7de7947)
lable with major difficulty, 3 = Moderately controllable, 4 = Easily controllable, 5 = Very

## 39 PDF p. 7: 2.2. Steps 2&3: Classification (26a40d566374e22b:p7:39:06479913ea49)
easily controllable. The second question was as follows: “Who should primarily act upon each variable?”. The participants were asked to take into account different criteria, such as sampling frequency, sensitivity, volume of information, and measurability/uncertainty.

## 40 PDF p. 7: 2.2. Steps 2&3: Classification (26a40d566374e22b:p7:40:1073be415fa3)
The scale, this time, has been 1 = Human, 2 = AI, 3 = Both. The previously described actions

## 41 PDF p. 7: 2.2. Steps 2&3: Classification (26a40d566374e22b:p7:41:7a620dce6011)
for Steps 2 and 3 are also illustrated in Figure 2.

## 42 PDF p. 7: 2.2. Steps 2&3: Classification (26a40d566374e22b:p7:42:d484acf4324a)
Figure 2. Actions taken during Steps 2 and 3 of the presented method.

## 43 PDF p. 8: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p8:43:a6e22e4b8f72)
2.2.1. Step 2: Classification of Variables Regarding Importance In order to classify and weigh the different variables (process parameters and KPIs), the M-S metric is introduced. The M–S metric is used to evaluate and prioritize a variable by combining two statistical properties derived from expert questionnaire data: • Mean value (M): Reflects the average importance rating of a variable. • Standard deviation (S): Reflects the consensus or agreement among experts. This metric helps identify which variables are both highly important and widely agreed upon, versus those with more disagreement or lower priority. The M–S metric is not just a simple descriptive ranking—it imitates a conservative estimate or confidence bound. Specifically, it acts as a distribution-based metric, which rewards variables with both high importance and high consensus, penalizes variables that are controversial or uncertain, even if they seem important on average, and aligns with engineering risk principles: trust what is both important and well-understood [59]. The mean value across the participants and the respective standard deviation have been utilized to this end (per question). Instead of using the mean value (M) of each question across all participants, the M–S metric is utilized to classify the variables according to their importance, thus penalizing M by using the standard deviation. This decision has been based on the fact that in the literature,

## 44 PDF p. 8: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p8:44:f39093acf167)
the mean–variance utility framework expresses utility as the expected (mean) value of an outcome minus a penalty for risk, typically proportional to the standard deviation or variance [60]. The most common form of this expression is as follows:

## 45 PDF p. 8: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p8:45:4b67543808a0)
Utility = Mean − (Risk Aversion Coefficient × Variance or Standard Deviation). (1)

## 46 PDF p. 8: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p8:46:4c4edcd88b1d)
In the current case, the Risk Aversion Coefficient was arbitrarily set equal to 1. This approach is widely used in finance and economics to model risk-averse behavior, where higher variability (risk) reduces utility, even if the mean is unchanged [ 61]. The results regarding the classification of the different variables in terms of importance, as per the

## 47 PDF p. 8: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p8:47:57d964e5fdab)
M-S metric, based on the replies of specialists in the field, can be seen in Table 3. Also, a

## 48 PDF p. 8: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p8:48:6a9387ef322c)
color code has been used to more easily visualize the results, using yellow for the variables of highest importance (highest M-S), while importance is decreasing through green, blue, gray, and finally orange for the variables of the lowest importance.

## 49 PDF p. 8: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p8:49:9fa4574e3837)
Table 3. Importance of the different variables: Mean value (M), Standard deviation (S), and the

## 50 PDF p. 8: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p8:50:e9ebd741bfee)
M-S metric. Color code: classification of importance based on the M-S value: yellow for the highest importance; importance decreasing through green, blue, gray, and finally orange for the variables of the lowest importance. Variable M S M-S Cooling rate 4 0 4 Process repeatability 4 0 4 Feedstock material properties 3 0 3 Working distance deviation 3 0 3 Overlap 3 0 3 Penetration depth 3 0 3 Interlayer dwell time 3 0 3 Temperature distribution 2.75 0.5 2.25 Thermal gradients 2.75 0.5 2.25 Residual stresses 2.75 0.5 2.25 Thermal distortion and warping 2.75 0.5 2.25 Energy input (laser/beam power) 2.75 0.5 2.25

## 51 PDF p. 9: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p9:51:d50bc03811bf)
Table 3. Cont.

## 52 PDF p. 9: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p9:52:c5ac6f13dc84)
Variable M S M-S Scanning speed 2.75 0.5 2.25 Ambient temperature and humidity effects 2 0 2 Melt pool dynamics 2.5 0.577 1.923 Powder bed density 2.5 0.577 1.923 Material phase change 2.5 0.577 1.923 Porosity 2.5 0.577 1.923 Dimensional accuracy 2.5 0.577 1.923 Microstructure 2.5 1 1.5 Layer thickness 2.25 0.957 1.293 Gas flow dynamics 1.75 0.5 1.25 Surface roughness 2 1.155 0.845 Energy efficiency 1.25 0.5 0.75 In terms of a sensitivity analysis, the changes due to the risk aversion coefficient k can

## 53 PDF p. 9: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p9:53:98d2dbf15b7d)
be seen in Table 4. Only the variables that changed importance group are depicted; the rest

## 54 PDF p. 9: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p9:54:ff739f595a55)
of the variables remained in the same group.

## 55 PDF p. 9: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p9:55:25b3420fa8c0)
Table 4. Sensitivity Analysis of the variables of Table 3 in terms of the M-S metric.

## 56 PDF p. 9: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p9:56:ea83cdd8dd9e)
Variable k = 0.5 k = 1.5

## 57 PDF p. 9: 2.2.1. Step 2: Classification of Variables Regarding Importance (26a40d566374e22b:p9:57:be126c81fc96)
Layer thickness Remains in the same group Moves to a group of lower importance (1 step) Gas flow dynamics Remains in the same group Moves to a group of lower importance (1 step) Surface Roughness Moves to a group of higher importance (1 step) Remains in the same group

## 58 PDF p. 9: 2.2.2. Step 3: Classification of Variables Regarding Ease of Control and Best-Suited (26a40d566374e22b:p9:58:81648f157c98)
2.2.2. Step 3: Classification of Variables Regarding Ease of Control and Best-Suited Responsible for Their Control Based on the analysis of responses from the initial questionnaire, four distinct groups of variables were identified and classified according to the perceived importance of under- standing and controlling each variable within the AM process. Building on this classifica- tion, a second questionnaire was developed to further investigate the controllability of these variables. Specifically, the follow-up survey aimed to evaluate how easily each variable can be managed in practice and to determine whether human intervention, machine automa- tion, or a hybrid approach is most suitable for its effective control. The collected responses

## 59 PDF p. 9: 2.2.2. Step 3: Classification of Variables Regarding Ease of Control and Best-Suited (26a40d566374e22b:p9:59:e6e768664275)
were analyzed and synthesized, leading to the creation of Table 5. More specifically, the

## 60 PDF p. 9: 2.2.2. Step 3: Classification of Variables Regarding Ease of Control and Best-Suited (26a40d566374e22b:p9:60:4c98f9176e54)
ease to control each variable is quantified (comparatively) in the “control” column, and the controlling approach can be seen in the “who” column (“H” for human intervention, “AI” for artificial intelligence, and “HA” for hybrid approach). To manage interdependencies among thermal variables, the framework follows the principle of “control what is controllable, estimate the rest.” More specifically, primary process parameters (e.g., laser power, scan speed, Interlayer Dwell Time) are directly con- trolled, while estimating interdependent derived quantities (e.g., cooling rate and thermal gradients) through sensor-Reduced Order Model (ROM) coexistence. This approach avoids multicollinearity issues by adjusting controllable inputs and monitoring their coupled effects through validated models, rather than attempting direct independent control of physically interdependent variables.

## 61 PDF p. 10: 2.2.2. Step 3: Classification of Variables Regarding Ease of Control and Best-Suited (26a40d566374e22b:p10:61:709bba617163)
Table 5. “Control” column: To what extent can a variable be directly controlled or influenced during

## 62 PDF p. 10: 2.2.2. Step 3: Classification of Variables Regarding Ease of Control and Best-Suited (26a40d566374e22b:p10:62:885a7d07bf6e)
the manufacturing process? (1—Not controllable in real-life scenarios; 2—There is major difficulty to control effectively; 3—It is moderately difficult to control effectively; 4—Easy to control effectively; 5—Very easy to control effectively). “Who” column: Who is better suited to primarily act upon for each variable (human, AI, or both)? (“H” for human intervention; “AI” for artificial intelligence; and “HA” for hybrid approach). Variable Control Who Energy input (laser/beam power) 5.00 H Scanning speed 3.75 HA Working distance deviation 2.92 AI Interlayer dwell time 2.75 AI Cooling rate 2.50 AI Process repeatability 2.29 AI Ambient temperature and humidity effects 2.21 H Layer thickness 2.21 H Dimensional accuracy 2.18 AI Residual stresses 2.00 HA Melt pool dynamics 2.00 HA Penetration depth 1.92 H Temperature distribution 1.92 AI Thermal distortion and warping 1.92 HA Porosity 1.92 HA Surface roughness 1.92 HA Gas flow dynamics 1.79 HA Overlap 1.77 HA Powder bed density 1.75 HA Microstructure 1.75 H Feedstock material properties 1.59 H Material phase change 1.25 H Energy efficiency 1.25 AI Thermal gradients 1.18 H Variables assigned to AI-dominant control leverage the coexistence of sensors with ROMs. For example, cooling rates are derived by combining real-time temperature mea- surements from thermal imaging sensors with ROM-based gradient calculations, while thermal gradients are computed from sensor data using ROM post-processing. This sensor–

## 63 PDF p. 10: 2.2.2. Step 3: Classification of Variables Regarding Ease of Control and Best-Suited (26a40d566374e22b:p10:63:653f1683de51)
ROM synergy enables rapid automated adjustment of parameters (e.g., Interlayer dwell time, scanning patterns) without requiring dedicated sensors for each derived variable, while maintaining physical accuracy through validated ROM predictions.

## 64 PDF p. 10: 3. Extraction of Framework (26a40d566374e22b:p10:64:a8b96c3f87a9)
3. Extraction of Framework Based on the already defined variables, the idea behind this framework is to utilize the strong points of humans and AI, simultaneously minimizing the weaknesses of both. Thus, humans are providing important input in terms of interpretation, prediction, calibration, ethics, and logical trade-offs. AI is utilized for its capability to quickly process and analyze the big data input of the process, and through trained surrogate models, offer decisions and suggestions. More specifically, the proposed HAIC framework can be broken down into five stages, which communicate through feedback loops. In Stage 1, the use of physics-based models (e.g., melt pool, thermal gradients, stress propagation) takes place, which are embedded with expert rules (e.g., from standards, heuristics). AI augments this through the use of surrogate models (e.g., Artificial Neural Network, Gaussian Process), which help in com- putational time and cost reduction, facilitating the use of models by addressing their most

## 65 PDF p. 11: 3. Extraction of Framework (26a40d566374e22b:p11:65:8cdcf6f1fa05)
important pain point—computational time and cost. Thus, AI will facilitate predictions through a digital twin, utilizing historical data for the creation of the required surrogate models that will be used to feed the digital twin. In this stage, the primary purpose is knowledge generation: raw physics, expert rules, and historical data are transformed into predictive models. The information flow is therefore one-directional, from physics and data toward surrogate models, producing structured predictions that feed into later stages. In Stage 2, the role of humans and AI in controlling each variable is defined, prioritizing which variables are most critical to monitor and respond to in real time, based on the results of Tables 3 and 5. Some process parameters are not controllable to the desired extent in real-time due to machine constraints. Others, while they are easier to control, ensuring effective control (optimal values that will lead to improvement in important variables) requires multi-criteria optimization, which is a multi-factor and complicated problem. This stage defines the structure of collaboration: information created in Stage 1 is translated into decision responsibilities, establishing which parameters flow to human oversight, which to AI automation, and which require shared control. Stage 3 comprises monitoring and signal processing. Specifically, sensors track real- time data on key variables, while AI performs anomaly detection and predictive modeling.

## 66 PDF p. 11: 3. Extraction of Framework (26a40d566374e22b:p11:66:5e0bfc35f82a)
Human intervention ensures the meaningful interpretation of the contextual meaning of signals, as well as overriding any interpretation that is misread by the AI. For example, if AI flags porosity rise, then through human intervention, this can be classified as non-critical, if it can be tackled later on through already-planned post-processing, thus not interrupting the process, which would lead to a failed part and increased costs. This stage transforms continuous sensor streams into actionable insights. The information flow here moves from the physical production environment to both AI and humans, generating interpreted events and alerts that feed into the decision engine in Stage 4. The collaborative decision engine forms Stage 4. The idea in this Stage is that AI suggests changes to process parameters (e.g., scanning speed, power). Humans are present in this stage in order to assess the impact on function, cost, certification, and can accept, modify, or override the AI recommendations. The final, collaborative, and human-approved decisions are logged towards future model improvement. Thus, the advantages of both AI (fast calculation and pattern recognition through handling and analysis of big data, as well as initial decision suggestion), and humans (expertise, actual experience, capability to understand complex problems and approve a decision based on analyzed and properly presented data) are combined, simultaneously minimizing the weaknesses of both (AI:

## 67 PDF p. 11: 3. Extraction of Framework (26a40d566374e22b:p11:67:cd74451906c4)
susceptible to mistakes, ethical issues; humans: slow in assessing large amount of data, costly). This stage is where information flows converge: AI produces recommended actions, humans validate or adapt them, and finalized decisions are output to the AM machine. It acts as the central integration point linking upstream analysis to downstream control. Finally, in Stage 5, human-guided model refinement, the humans will act upon the blind spots of the model, and also offer their support in edge cases, which will be marked as such by the AI. Moreover, human approval will be necessary (at least until the AI is sufficiently trained) in all decisions in order to improve the capabilities of the AI and to override any potentially incorrect decisions and predictions, as well as for ethical reasons. Through this process, the AI will be constantly retrained, adjusting the weighting on the different parameters, as well as refining the boundaries of its simulations, continuously improving through each iteration. However, model updates in Stage 5 are selective: only surrogate models affected by specific human overrides or observed deviations are refined, while well-performing models remain unchanged. This targeted approach ensures stability and avoids unnecessary model churn. For example, an operator rejects AI’s scan vector plan, annotating “Causes heat build-up in support-free zone”. This will be fed into the

## 68 PDF p. 12: 3. Extraction of Framework (26a40d566374e22b:p12:68:0b10ff6cb9d6)
model, improving its predictions and decisions for future iterations. The Stages of the

## 69 PDF p. 12: 3. Extraction of Framework (26a40d566374e22b:p12:69:b1a7b0f42c74)
proposed framework can also be seen in Figure 3. In this stage, the information flow is

## 70 PDF p. 12: 3. Extraction of Framework (26a40d566374e22b:p12:70:d73391c0927a)
reversed: finalized human-approved decisions and contextual annotations are sent back to update models, refine thresholds, and reshape surrogate behavior. Thus, Stage 5 closes the loop by transforming human reasoning and operational outcomes into improved future predictions in Stage 1. It has to be acknowledged that it is possible for uncertainty to propagate from simulation predictions (Stage 1) through monitoring thresholds (Stage 2) and sensor measurements (Stage 3) to ultimately influence decision confidence (Stage 4). A comprehensive treatment of uncertainty quantification and propagation represents an important direction for future framework enhancements, particularly for safety-critical applications where decision confidence bounds are essential.

## 71 PDF p. 12: 3. Extraction of Framework (26a40d566374e22b:p12:71:79732a50eff8)
Figure 3. Schematic representation of the stages of the proposed HAIC framework for modeling,

## 72 PDF p. 12: 3. Extraction of Framework (26a40d566374e22b:p12:72:43b35180304c)
monitoring, and control of AM processes. It has to be pointed out that every stage of the framework has feedback. More specifically: • Model → Monitoring: Model error recalibrates monitoring thresholds. • Monitoring → Decision: Decision outcomes influence future AI recommendations. • Decision → Model: Human corrections refine AI understanding and models.

## 73 PDF p. 12: 3. Extraction of Framework (26a40d566374e22b:p12:73:c68f540cec0b)
To complement the conceptual framework of Figure 3, a detailed data-flow diagram

## 74 PDF p. 12: 3. Extraction of Framework (26a40d566374e22b:p12:74:3d4b2588cdd4)
is introduced in Figure 4. This illustration presents the operational sequence of sensing,

## 75 PDF p. 12: 3. Extraction of Framework (26a40d566374e22b:p12:75:29c750304fb1)
AI analysis, human evaluation, and decision implementation, together with the feedback mechanisms that enable continuous model refinement during AM processing.

## 76 PDF p. 12: 3. Extraction of Framework (26a40d566374e22b:p12:76:a6b0796f2eec)
Figure 4. Data-flow diagram illustrating the operational sequence of sensing, AI analysis, human

## 77 PDF p. 12: 3. Extraction of Framework (26a40d566374e22b:p12:77:df01c5b03e59)
evaluation, and decision implementation, including feedback mechanisms.

## 78 PDF p. 12: 4. Case Studies (26a40d566374e22b:p12:78:46318e6c98d6)
4. Case Studies Two complementary case studies–examples are presented in which the proposed framework is applied. The first one is a theoretical example, aiming to clarify the idea behind the proposed framework. The second case study builds upon the first, demon-

## 79 PDF p. 13: 4. Case Studies (26a40d566374e22b:p13:79:457acc2408ea)
strating the practical operation of the HAIC framework, using reproducible data using simulation-derived metrics.

## 80 PDF p. 13: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p13:80:be76f2315c09)
4.1. Case Study I: Illustration of the Collaboration Between Human and AI An example is presented in which the actions in different stages of the proposed framework are showcased, including interactions between the stages, as well as the col- laboration between humans and AI. In this example case, the goal is to minimize residual stress, porosity, and surface roughness while maintaining dimensional accuracy throughout the build. The part is a thin-walled aerospace bracket made from Ti-6Al-4V , manufac- tured using the Powder Bed Fusion process, with an estimated build time of 18 h. The constraints—requirements include the following (these thresholds align with aerospace- grade Ti-6Al-4V standards reported in the literature [62–64]): • Residual stress must stay below 200 MPa. • Porosity should be lower than 1.0%.

## 81 PDF p. 13: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p13:81:30331ea498b2)
• Surface roughness (Ra) must stay below 8 μm.

## 82 PDF p. 13: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p13:82:5a750d46da9a)
• Dimensional deviation should not exceed ±0.05 mm.

## 83 PDF p. 13: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p13:83:c51974bedd9c)
During pre-build model development ( Stage 1), the physics-based model predicts increased local thermal gradients during the manufacturing of layer 273 of 1500, leading to a possible accumulation of residual stress and the formation of subsurface porosity in the overhang area. Additionally, the simulation indicates that the same region is prone to excessive melt pool widening, which could increase surface roughness and cause minor dimensional deviations. The human expert analyzes the graphical outputs and identifies that long, unsupported spans and excessive scan vector overlap are responsible for these risks. The human therefore embeds two corrective rules into the AI’s scanning strategy: “Avoid scan vector alignment along long unsupported spans” and “Reduce overlap ratio to 25% in overhang regions.” These adjustments enhance the AI’s decision-making in selecting optimized scanning patterns for stress and surface control. Regarding Stage 2, Variable matrix activation, the key variables activated for real-time monitoring can be seen

## 84 PDF p. 13: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p13:84:be237a63639b)
in Table 6.

## 85 PDF p. 13: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p13:85:174037203083)
Table 6. HAIC framework Stage 2: Variable matrix activation, and key variables activated for

## 86 PDF p. 13: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p13:86:c093ea5d6747)
real-time monitoring. Variable Control Threshold

## 87 PDF p. 13: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p13:87:596bca168f2a)
Residual Stress Shared ≤200 MPa

## 88 PDF p. 13: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p13:88:bf4773332ff0)
Porosity Shared ≤1.0%

## 89 PDF p. 13: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p13:89:b0a5225e438f)
Surface roughness (Ra) Shared ≤8 μm

## 90 PDF p. 13: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p13:90:f51b54f41dc0)
Dimensional Accuracy AI ±0.05 mm

## 91 PDF p. 13: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p13:91:a286619ba886)
In the third Stage of the proposed HAIC framework, real-time monitoring (during build), the sensors report: • High risk of residual stress (over 250 MPa) on the next 20 layers. • Melt pool width is increasing beyond nominal limits in thin-wall areas. • Porosity indicators (acoustic emissions) rising above baseline. • Dimensional deviation trending toward 0.06 mm in local regions. Based on the inputs of the third Stage, the fourth HAIC Stage, and AI Analysis, the AI flags the following: • High risk of residual stress exceeding 230 MPa in the next 20 layers. • Increasing porosity due to unstable melt pool behavior.

## 92 PDF p. 13: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p13:92:2736eb3204ae)
• Surface roughness predicted to exceed 9 μm from over-melting.

## 93 PDF p. 14: 4.1. Case Study I: Illustration of the Collaboration Between Human and AI (26a40d566374e22b:p14:93:4734624ba4ec)
• Minor dimensional deviation beyond tolerance limits. The recommendation of the AI model, based on those flags, is “Rotate scan vectors by 45◦, reduce scan speed by 10%, and lower laser power by 8% to stabilize melt pool dimensions, promote consistent cooling, and reduce pore formation.” Thus, in the fifth Stage of the HAIC framework, Collaborative Decision-Making, the human takes the following actions:

## 94 PDF p. 14: 1. Reviews the digital twin simulation: (26a40d566374e22b:p14:94:de7a334b4674)
1. Reviews the digital twin simulation: • Residual stress decreases from 230 MPa to 185 MPa. • Predicted porosity drops from 1.4% to 0.6%.

## 95 PDF p. 14: 1. Reviews the digital twin simulation: (26a40d566374e22b:p14:95:4a7b0f4e78dd)
• Surface roughness improves from 9.1 μm to 7.7 μm.

## 96 PDF p. 14: 1. Reviews the digital twin simulation: (26a40d566374e22b:p14:96:110cb1a98f66)
• Dimensional deviation improves from 0.06 mm to 0.045 mm. • Estimated build time increases by 72 min.

## 97 PDF p. 14: 2. Notes: (26a40d566374e22b:p14:97:13c4b10ebc9a)
2. Notes: • The reduced scan speed could slightly affect process throughput. • Further lowering laser power may risk incomplete fusion in dense sections. Based on these insights, the human accepts the AI’s scan vector rotation and partial speed reduction but overrides the laser power adjustment, setting it to−5% instead of −8% to preserve adequate melt penetration and ensure density uniformity. Then, following up on the described human input, the AI updates the parameters for the next layers of the part manufacturing process and returns as validating feedback that the updated porosity recovers to 0.7%, the residual stress prediction drops to 190 MPa, the

## 98 PDF p. 14: 2. Notes: (26a40d566374e22b:p14:98:a3a5bcf8ec1d)
surface roughness to 7.8 μm, and the dimensional deviation to 0.043 mm. The updated

## 99 PDF p. 14: 2. Notes: (26a40d566374e22b:p14:99:085b2c9d1bff)
outcome of the AI model, incorporating human adjustments, ready for the final human

## 100 PDF p. 14: 2. Notes: (26a40d566374e22b:p14:100:7cce7326376f)
validation, can be seen in Table 7.

## 101 PDF p. 14: 2. Notes: (26a40d566374e22b:p14:101:4a9e67c970a4)
Table 7. Outcome of the adjusted HAIC AM plan.

## 102 PDF p. 14: 2. Notes: (26a40d566374e22b:p14:102:40c8c6f5ba93)
Variable Initial Post-Adjustment Threshold

## 103 PDF p. 14: 2. Notes: (26a40d566374e22b:p14:103:3a028b567587)
Residual Stress 230 MPa 190 MPa ≤200 MPa

## 104 PDF p. 14: 2. Notes: (26a40d566374e22b:p14:104:0d6fb7624f3a)
Porosity 1.4% 0.7% ≥1.0%

## 105 PDF p. 14: 2. Notes: (26a40d566374e22b:p14:105:adbd09b6050b)
Surface Roughness (Ra) 9.1 μm 7.8 μm ≤8 μm

## 106 PDF p. 14: 2. Notes: (26a40d566374e22b:p14:106:1d145ef88634)
Dimensional Accuracy 0.06 mm 0.043 mm ±0.05 mm

## 107 PDF p. 14: 2. Notes: (26a40d566374e22b:p14:107:757ed879161f)
The observed trade-off reflects the established relationship between scanning speed, energy density, and part quality in LPBF processes. Reduced scanning speeds increase volumetric energy density, improving melt pool stability and reducing porosity and residual stresses, at the cost of increased build time [65,66]. The HAIC framework navigates this Pareto frontier by balancing productivity and quality objectives. Once validated by the human, the AI logs the aforementioned human override and feedback (“Human adjusted laser power reduction to maintain melt density”), and the system updates its internal decision weights for future builds with similar geometries, thus refining its model. Summarizing the sequence of the events described in the above example: • The AI provided early-stage forecasts identifying multiple interlinked risks (stress, porosity, roughness, dimensional drift). • The human refined the AI’s recommendations to balance competing objectives, pre- serving density while reducing stress and roughness. • The collaborative model led to a solution that optimized mechanical integrity, geomet- ric precision, and surface quality simultaneously. • The feedback loop enhanced the AI’s adaptive learning and domain-specific reasoning for subsequent builds.

## 108 PDF p. 15: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p15:108:3e6631cdfb2b)
4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information The purpose of the second case study is to demonstrate how the proposed human–AI collaboration framework shapes decision outcomes when applied to a simplified but repro- ducible thermal-performance evaluation in Laser Powder Bed Fusion (LPBF). Whereas the first case study provides a conceptual example, this second study develops a quantitative scenario that allows the comparison of three decision pathways—AI-only, Human-only, and HAIC—thereby illustrating how human judgment and AI-based prediction interact within the proposed workflow [67]. To construct the evaluation landscape, a thermal-performance metric has been em- ployed, inspired by the Stress Formation Tendency Index (SFTI) introduced in [26]. SFTI offers a proxy for the non-uniformity of thermal fields during LPBF and correlates strongly with the formation of residual stress and part distortion. In the present study, the SFTI values were not computed through a full thermo-mechanical model but were instead ap- proximated from published SFTI diagrams, digitized from the published diagram using a coordinate-extraction approach. Then, they were interpolated utilizing piecewise linear interpolation; however, cubic splines also have good performance and can be used to obtain a smooth, continuous performance surface. All analyses and figures were produced in

## 109 PDF p. 15: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p15:109:ab9d28781526)
R [68] using the tidyverse suite of packages [ 69] and knitr [70]. These values were then normalized to produce a comparative scale in the approximate range 0.95–1.20, where lower values indicate more favorable (uniform) thermal behavior. This approach allows the creation of a transparent, reproducible dataset that maintains physical relevance while avoiding the computational burden of a high-fidelity simulation. Four widely used infill patterns—Rectilinear, Honeycomb, Concentric, andGyroid—were evaluated across four representative parts. The normalized thermal index landscape for

## 110 PDF p. 15: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p15:110:7b459e9094bc)
all pattern–part combinations is shown in Figure 5. These values serve as the basis for

## 111 PDF p. 15: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p15:111:7ea9121cda4e)
examining how different decision-making approaches lead to different outcomes.

## 112 PDF p. 15: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p15:112:202b8061d000)
Figure 5. Normalized thermal metric for eight infills across four parts. All thermal index values are

## 113 PDF p. 15: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p15:113:bff58ba82ee3)
normalized to the range 0.95–1.20, where lower values correspond to more uniform thermal fields (lower residual stress potential). Using this thermal landscape, three decision scenarios were constructed. In the AI-only scenario, infill patterns were selected purely by minimizing the thermal index, reflecting a

## 114 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:114:af8e6916e198)
fully model-driven decision logic. In the Human-only scenario, choices were guided by common operator heuristics—such as ease of scanning, familiarity with path shape, or assumptions about AM machine performance—rather than thermal optimality [71]. The HAIC scenario represents a hybrid process wherein the AI proposes thermally favorable patterns, while human agents introduce constraints related to wall thickness, geometric risk, manufacturability, and safety. Pattern selection thus emerges from the negotiation between AI predictions and human contextual judgment. The selected patterns and their corresponding thermal indices for each part are sum-

## 115 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:115:e012beaa4d0b)
marized in Table 8. The aggregated performance across scenarios is presented in Figure 6.

## 116 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:116:f7b10db3c914)
As expected, the AI-only configuration yields the lowest thermal-risk values, whereas the Human-only scenario occasionally selects strategies associated with higher risk. The HAIC scenario consistently achieves intermediate yet robust performance: it avoids the higher- risk human choices while retaining human influence when required for safety, geometry, or operational suitability. This illustrates how the hybrid approach prevents both model

## 117 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:117:196d168be93a)
overreach and human bias from dominating the decision. Table 8 summarizes the infill

## 118 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:118:d39da84f456a)
choice and associated performance value for each decision-making strategy. The thermal-

## 119 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:119:c59f4a2fd53e)
performance values in Table 8 correspond to the normalized SFTI-derived index associated

## 120 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:120:e7ca4151170f)
with the infill pattern selected by each strategy for each part. Each value represents the thermal behavior of that specific pattern–part combination; no averaging across parts or

## 121 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:121:00ba87ec200c)
repetitions is performed in the table. Additionally, Figure 6 reports the mean normalized

## 122 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:122:455bcdc0a2a3)
thermal index for each decision strategy, obtained by averaging the four pattern–part thermal values selected under the AI-only, HAIC, and Human-only modes. This provides a single aggregated measure that allows direct comparison of overall decision quality.

## 123 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:123:830b16256427)
Table 8. Infill pattern choice and associated performance value for each decision-making strategy.

## 124 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:124:63730eda1d7a)
Part Pattern-AI-Only Pattern-HAIC Pattern-Human-Only Value-AI-Only Value-HAIC Value-Human-Only

## 125 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:125:4f10cc69ae65)
Part 1 Rectilinear Honeycomb Rectilinear 0.97 1.00 0.97

## 126 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:126:77c3d3253f6e)
Part 2 Honeycomb Concentric Gyroid 0.96 1.00 1.20

## 127 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:127:77783df154a2)
Part 3 Honeycomb Honeycomb Rectilinear 0.97 0.97 0.99

## 128 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:128:5cacb984156f)
Part 4 Honeycomb Rectilinear Concentric 0.96 0.97 1.00

## 129 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:129:866982dd6ac3)
Figure 6. Mean normalized thermal index for the AI-only, HAIC, and Human-only decision-making

## 130 PDF p. 16: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p16:130:a29032751621)
strategies (modes).

## 131 PDF p. 17: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p17:131:17c813f7f778)
Extension to Multi-Human HAIC Scenarios Although the present case study illustrates a two-human workflow (Operator and Engineer), the same HAIC architecture naturally extends to scenarios involving multiple human experts, which is common in industrial AM planning and certification processes. To

## 132 PDF p. 17: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p17:132:f5a110020905)
clearly distinguish the three decision modes evaluated in Case Study II, Figure 7 presents a

## 133 PDF p. 17: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p17:133:b40adc65c007)
simplified sequence diagram illustrating the information flow in the AI-only, Human-only, and HAIC scenarios. The diagram summarizes how each mode acquires inputs and selects an infill pattern, highlighting the structural differences between model-driven, experience-

## 134 PDF p. 17: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p17:134:079b64aba1a5)
driven, and hybrid decision pathways. The existing sequence diagram (Figure 7) already

## 135 PDF p. 17: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p17:135:80cd1bda5e00)
shows distinct human roles contributing constraints and approvals across the three phases.

## 136 PDF p. 17: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p17:136:0b38f43df6d9)
The diagram of Figure 8 showcases the interaction pattern wherein additional stakeholders

## 137 PDF p. 17: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p17:137:e966c54b7c44)
like quality engineers, production schedulers, safety supervisors, or design reviewers are involved in the Negotiation and Decision phases of a multi-human context scenario.

## 138 PDF p. 17: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p17:138:f22ede55b7fc)
Figure 7. Sequence diagram illustrating the information flow in the AI-only, Human-only, and

## 139 PDF p. 17: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p17:139:b75f0cd7f455)
HAIC scenarios. Each human agent contributes domain-specific constraints or preferences. For exam- ple, a quality engineer may impose tolerance requirements; a safety specialist may provide machine-specific thermal restrictions; and a production planner may define build-time windows or resource availability. These inputs enter the workflow analogously to the

## 140 PDF p. 17: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p17:140:2366121f4e70)
“operational constraints” and “geometric constraints” shown in Figure 8. The optimiza-

## 141 PDF p. 17: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p17:141:e0a04f5aed55)
tion module (AI2 of Figure 8) aggregates these inputs and re-optimizes the candidate set,

## 142 PDF p. 17: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p17:142:6871711a1ded)
enabling flexible integration of multiple human viewpoints without altering the underly- ing architecture.

## 143 PDF p. 18: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p18:143:47180e8bd5b9)
Figure 8. Multi-human sequence diagram, extending the approach presented in Figure 7.

## 144 PDF p. 18: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p18:144:51fbaf62eb30)
In the Decision phase, multi-human approval is customizable in accordance with the company’s regulations; for instance, it could be achieved through joint sign-off, majority voting, or hierarchical approval. This maintains accountability and is in line with the Industry 5.0 principles of transparency and human-centered oversight. The system’s ability to maintain traceability, by keeping track of the different constraints each individual human agent contributed, is a significant feature of the process that allows the proposed HAIC framework to scale from a two-person interaction to a distributed team, without altering the

## 145 PDF p. 18: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p18:145:62d075b383fe)
flow of Figure 8. The resulting structure offers robustness, improved situational awareness,

## 146 PDF p. 18: 4.2. Case Study II: Showcasing the Different Scenarios and the Exchange of Information (26a40d566374e22b:p18:146:3ac0dfe0576c)
and enhanced safety when coordinating complex AM builds.

## 147 PDF p. 18: 5. Discussion (26a40d566374e22b:p18:147:f70c41bf1972)
5. Discussion Using a multi-stage architecture, the framework supports decision-making at multiple levels, encompassing physics-based modeling and the definition of KPIs and process parameters to real-time control and adaptive modeling. In the presented example, it was demonstrated that the framework enabled collaborative decision-making that improved production process quality, repeatability, and reduced the residual stresses, while also providing a high degree of human oversight throughout the entire production process. It has to be highlighted that the relationship between human reasoning and machine learning capabilities is essential to advancing AM to higher levels of autonomy without sacrificing interpretability or compromising safety.

## 148 PDF p. 19: 5.1. Framework Scalability (26a40d566374e22b:p19:148:9d269e01364b)
5.1. Framework Scalability The proposed HAIC framework, although developed around a single-machine case study, is inherently extensible to multi-machine and multi-operator manufacturing ecosys- tems. In large-scale AM environments, multiple machines may operate simultaneously, each with distinct process characteristics, material properties, and operational constraints. To scale the framework to such distributed systems, a centralized coordination stage needs to be added to collate KPIs across machines, while enabling autonomy at the unit level. A hierarchical or federated-learning architecture may be most appropriate, in which each AM machine acts as a semi-autonomous agent, operating a local version of the HAIC model, while a supervisory AI is responsible for the coordination of optimizations across machines (e.g., workload balancing, sharing learned models, and coordinating decisions based on global objectives such as the overall throughput, quality, and energy efficiency). This multi-agent extension will also enable knowledge transfer between machines; for example, lessons learned from one build (such as parameter corrections or anomaly classifications) can be transferred to others, thereby improving the speed of collective learning. Likewise, if more than one human operator is involved, standardization of interaction protocols and interface designs to ensure consistency and traceability of decisions, avoiding conflicts between interventions, is required.

## 149 PDF p. 19: 5.1. Framework Scalability (26a40d566374e22b:p19:149:27f5e05ba51c)
Importantly, such scalability is not merely a structural extension; it fundamentally shifts the behavior of the HAIC system. Distributed decision-making introduces emergent phenomena—such as cross-machine interference, variable operator strategies, and uneven data quality—that require new coordination mechanisms and robustness safeguards. More specifically, this highlights that the framework’s scalability hinges less on computational capacity and more on harmonizing heterogeneous human and AM machine behaviors across a networked production environment. In this way, scalability will shift HAIC from a single-system optimization framework to a collaborative distributed intelligence network, supporting adaptive decision-making across interconnected production lines.

## 150 PDF p. 19: 5.2. Human Factors in HAIC (26a40d566374e22b:p19:150:f7a16f343e90)
5.2. Human Factors in HAIC Since the proposed method focuses on human expertise, addressing human factors and cognitive ergonomics is vital for its successful implementation. In practice, operators are faced with complex data streams, sensor feedback, and AI-generated recommendations, and are frequently under time pressures and varying levels of situational awareness. As a result, the interface design for decision-support software should aim for a minimal cognitive load, with high interpretability and situational understanding. The usability and reliability of the system can be further enhanced by incorporating principles from cognitive ergonomics and human–computer interaction (HCI), such as visual analytics dashboards presenting dynamic visualizations of KPIs, thus supporting the operators’ intuitive assessments. Similarly, AI recommendations should provide ex- plainable context (e.g., indicate which parameters were most significant to the decision) to maintain transparency and trust. Towards further enhancing human-centricity, it is sug- gested to include adaptive user models, which will adjust the presentation of information to operators based on their expertise or role (e.g., Engineer, Technician, Supervisor), thus better supporting decision relevance and operational efficiency. Such an addition will help to reduce the possibility of overwhelming the users with data, but allow them to remain

## 151 PDF p. 19: 5.2. Human Factors in HAIC (26a40d566374e22b:p19:151:48979bef0452)
active and informed participants in the optimization process. Integrating principles of ergonomics and cognition into the HAIC framework design enables not only technological efficacy but psychological sustainability for human–AI collaboration, supporting long-term human engagement and trust in autonomous systems.

## 152 PDF p. 20: 5.2. Human Factors in HAIC (26a40d566374e22b:p20:152:67ae69c6f81a)
The analysis reveals that human factors are not just secondary design preferences but rather the main determinants of the system’s performance. If humans misinterpret, mistrust, or inconsistently follow AI recommendations, then the system may be techni- cally optimal but operationally ineffective. Hence, HAIC success is based on harmoniz- ing AI behavior with human cognitive limitations, organizational practices, and safety expectations—an insight that illustrates why human-centric design is structurally necessary for reliable deployment.

## 153 PDF p. 20: 5.3. Application Context and Implications (26a40d566374e22b:p20:153:0bb1254083bc)
5.3. Application Context and Implications The case studies presented earlier illustrate how human–AI collaboration can opti- mize complex process trade-offs—balancing residual stress reduction, process repeatability, and energy efficiency. Extending this scenario to a scaled environment demonstrates the framework’s adaptability: an AI model trained on one machine’s data could inform param- eter adjustments across multiple systems processing similar alloys, while human experts validate these cross-machine inferences to ensure consistency. At the same time, ergonomic design principles could guide how such recommendations are communicated—using clear visual cues, alerts, and justification layers that support rapid yet informed human approval. This demonstrates that the framework’s limitations are not defined by the example details but rather uncovered commonalities: AI generates predictive insight with high frequency while humans give contextual judgment, constraint prioritization, and operational risk awareness. The implication is that the utilization of HAIC as per the proposed framework not only enhances system resilience but also empowers AM workflow to absorb distur- bances and reduce variance more efficiently than either human- or AI-powered strategy alone. This supportive interaction will characterize HAIC application in AM based on the proposed framework, allowing intelligent, operator-aware production systems to exist and

## 154 PDF p. 20: 5.3. Application Context and Implications (26a40d566374e22b:p20:154:98df33d31f97)
work together rather than just being an upgraded control method. In this context, scalability and the human factor considerations are complementary en- ablers. Scalability ensures that the framework can function effectively at an industrial scale, while the human factor ensures that human intervention remains meaningful, interpretable, and safe. Both considerations bolster the framework’s promise for use as the technological foundation for next-generation human-aware Additive Manufacturing technology.

## 155 PDF p. 20: 5.4. Industry 5.0 Adherence (26a40d566374e22b:p20:155:1b6e93a08380)
5.4. Industry 5.0 Adherence The HAIC framework that has been presented aligns with the core aims of Industry 5.0, namely human-centricity, resilience, sustainability, and well-coordinated interactions between humans and AI, since it places humans at the center of the decision loop, ensuring control of decisions, ethical oversight, and the welfare of operators. More specifically, studies focusing on Industry 5.0 point out the significance of designing technologies that promote human roles instead of replacing them, simultaneously adhering to the socio- ethical impacts like fairness and workers’ acceptance [72,73]. The suggested framework aligns with these principles by (a) clearly defining control authority among KPIs (human-dominant, shared, AI-dominant), (b) requiring human vali- dation checkpoints and traceable override logs to maintain accountability, and (c) utilizing interpretable physics-informed models and rule-based expert knowledge to create trans- parency and trust. These design decisions correspond directly to the priorities of Industry 5.0—securing meaningful human work, allowing resilient responses to disturbances in processes, and installing ethical traceability in production decisions [15]. Finally, by drawing on examples of human-centered AM and HITL manufacturing case studies, the proposed framework situates itself among recent efforts to operationalize

## 156 PDF p. 21: 5.4. Industry 5.0 Adherence (26a40d566374e22b:p21:156:6e2d4715a9b0)
HAIC in factory settings while addressing the literature’s observed gap for domain-specific HAIC pipelines in AM [12,74].

## 157 PDF p. 21: 5.5. Ethical Considerations (26a40d566374e22b:p21:157:e50bed925868)
5.5. Ethical Considerations Although the focus of this work is the creation of a framework for the effective human- AI collaboration in AM towards effective decision-making and control utilizing modeling, ethical and safety considerations are integral to its practical deployment [75]. Therefore, it must be pointed out that embedding accountability is vital, which can be accomplished through the pairing of all AI-generated recommendations with human validation check- points and clearly logging of human override actions. This way, a traceable decision-making process is guaranteed, in which every modification—whether it was made by a human or AI—is stored along with the reasoning that led to it, thus allowing complete post-build accountability and explainability [76]. Additionally, to achieve transparency, the integration of rules and the outputs of physics-informed models should be interpretable, so that the operators can understand the reasons behind the AI flagging certain issues (e.g., porosity risk or dimensional deviation) and how its recommendations correspond with the con- straints of the process. Moreover, implementations based on the proposed framework must ensure that the system’s decision traceability supports compliance with industrial safety and regulatory requirements in AM, where manufacturing decisions must be reproducible, justified, and certifiable. By integrating these mechanisms, the implementations based on

## 158 PDF p. 21: 5.5. Ethical Considerations (26a40d566374e22b:p21:158:c5fb203b6144)
the proposed framework will promote safe, controlled, and ethically aligned adoption of AI-assisted decision-support within production-grade AM environments.

## 159 PDF p. 21: 6. Conclusions and Future Outlook (26a40d566374e22b:p21:159:7f88042244f0)
6. Conclusions and Future Outlook This work introduced a holistic framework for HAIC, towards improved decision- making and optimization in AM, utilizing monitoring and control. The proposed frame- work suggests a way to successfully integrate human knowledge with machine learning capabilities, thus bridging the gap between data-centric automation and domain-specific expertise and contextual understanding. The results and key findings of this study can be classified into three categories. The first is the identification of the most important variables (process parameters and KPIs) that should be used for an effective HAIC towards critical decision-making for the control of thermal-based AM, including the utilization of simulation. To achieve this, an extensive literature review took place. The second category of results comprises the classification of the identified variables in terms of the following: (i) importance, (ii) controllability during the AM process, and (iii) whether AI, human, or both are more suitable to effectively control and make any necessary changes during the process. To obtain those results, two questionnaires were created and answered by specialists in the field. Finally, the concept of a framework for effective HAIC in AM is presented, based on the identified variables, as well as the defined roles. Critical points are highlighted, which are crucial for the successful implementation of a practical HAIC for decision-making in AM, based on the presented

## 160 PDF p. 21: 6. Conclusions and Future Outlook (26a40d566374e22b:p21:160:6335a0493c87)
theoretical framework. More specifically, KPIs not only provide metrics for performance but also offer communication interfaces between human and AI agents, ensuring that all decisions are made using process-relevant and quantifiable indicators. Moreover, the use of a layered feedback structure offers many advantages, as it supports continuous learning—allowing the AI to refine its predictive capabilities based on human feedback and process outcomes. This adaptive loop transforms static process control into a living, co-evolving system capable of responding to complex manufacturing dynamics. Future work will include the development of an implemented prototype of an HAIC system based on the presented framework, including controlled experiments on vari-

## 161 PDF p. 22: 6. Conclusions and Future Outlook (26a40d566374e22b:p22:161:db5b8af279b5)
ous AM platforms, measuring operator workload and trust, and analyzing the effect of collaborative decision-making on the quality, stability, and efficiency of the process quantita- tively. Moreover, a comprehensive treatment of uncertainty quantification and propagation represents an important direction for future framework enhancements, particularly for safety-critical applications where decision confidence bounds are essential. Additionally, future research should focus on scaling and generalizing the HAIC framework to multi- machine, multi-material, and multi-operator settings, as well as integrating cross-domain data fusion from supply chain and maintenance systems. Experimental validation under industrial conditions will be essential to quantify performance improvements in quality, efficiency, and cost. In parallel, attention should be given to human-centered interface design and explainable AI mechanisms to ensure that collaborative decision-making re- mains intuitive and trustworthy. The continued evolution of such frameworks will help establish a new paradigm in intelligent manufacturing—where humans and AI act not as separate entities but as integrated partners, jointly optimizing processes with adaptability, transparency, and resilience. Author Contributions: Conceptualization, P .S. and A.P .; methodology, A.P . and P .F.; formal analysis, O.M.K.; investigation, A.P . and P .S.; writing—original draft preparation, A.P ., P .F. and O.M.K.;

## 162 PDF p. 22: 6. Conclusions and Future Outlook (26a40d566374e22b:p22:162:f03e82424473)
writing—review and editing, P .S. All authors have read and agreed to the published version of the manuscript. Funding: This research received no external funding. Data Availability Statement: The original contributions presented in this study are included in the article. Further inquiries can be directed to the corresponding author. Acknowledgments: All system architecture diagrams were generated using PlantUML (https:// plantuml.com, accessed on 20 November 2025), a free and open-source UML diagram generator. Conflicts of Interest: The authors declare no conflicts of interest. Abbreviations AI Artificial Intelligence AM Additive Manufacturing CFD Computational Fluid Dynamics HAIC Human–AI Collaboration HCI Human–Computer Interaction HITL Human-in-the-Loop IDT Interlayer Dwell Time KPIs Key Performance Indicators LPBF Laser Powder Bed Fusion M Mean value PBF Powder Bed Fusion ROM Reduced Order Model S Standard deviation SFTI Stress Formation Tendency Index Appendix A More details are presented regarding the variables (KPIs and process parameters) that are suggested as the most important ones for an HAIC regarding decision-making in AM, including control and the use of simulations. The variables are categorized in groups and analyzed one by one.

## 163 PDF p. 23: 6. Conclusions and Future Outlook (26a40d566374e22b:p23:163:5baddd1b38c8)
Thermal-related Most of the AM technologies utilize a thermal-based process mechanism for the bond- ing of new layers. As such, the thermal phenomena that take place, like the temperature distribution, cooling rate, and thermal gradients, significantly impact the quality of the final product [26]. These factors influence the microstructure, mechanical properties, and potential defects in AM parts. • Cooling rate: The cooling rate is a highly important factor directly affecting mi- crostructure and mechanical properties. The real-time monitoring of cooling rates during Additive Manufacturing (AM) is paramount for establishing dynamic con- trol of microstructural evolution, including grain size, grain morphology, and phase changes, which directly affect the mechanical properties of the end part (like hardness, tensile strength, and fatigue resistance). Understanding and controlling cooling rates is therefore essential not only for achieving the desired microstructural characteristics but also for ensuring the overall dimensional accuracy and long-term performance of AM-produced parts. The integration of such monitoring capabilities into an AM system allows for effective real-time adjustments of process parameters, ensuring consistency, repeatability, and performance, which is especially valuable for complex geometries and critical applications. Additionally, such measures can lead to reduced post-processing requirements, which are time-consuming and costly [25–28].

## 164 PDF p. 23: 6. Conclusions and Future Outlook (26a40d566374e22b:p23:164:7047ae446b30)
• Melt pool dynamics: The size and shape of the melt pool are crucial for determining the microstructure of the final part. Variations in laser power and scanning speed affect the dimensions of the melt pool, as well as the dynamics of the molten material [29,30]. Instabilities in melt pool dynamics can lead to the formation of defects such as spatter particles, which affect the powder bed characteristics and result in increased surface roughness and porosity [31,32]. • Penetration depth: The depth that the melt pool reaches due to the heat offered by the heat source. Correct penetration depth is critical for ensuring successful bonding between consecutive layers. Insufficient penetration depth can lead to poor interlayer bonding and the formation of defects connected with a lack of fusion. Excessive penetration depth can lead to keyhole formation and melt pool instability, also leading to the formation of pores [33]. Thus, selecting process parameters that lead to sufficient penetration depth is very important. However, since penetration depth cannot be directly measured during the process, it has to be correlated with the values of other measurable parameters (like maximum temperature and melt pool dimensions in the xy-plane) through simulations and trained models. • Residual stresses: The uneven heating and cooling that take place during the manu- facturing of parts in AM lead to the development of thermal stresses. This is the cause

## 165 PDF p. 23: 6. Conclusions and Future Outlook (26a40d566374e22b:p23:165:cb0caeb9f400)
for the development of thermal deformations and warping, and according to their magnitude, they can lead to deformations or cracks [ 34]. Ensuring a more uniform thermal field and controlled cooling can help to reduce the magnitude of residual stresses, thus improving part quality and lowering post-processing needs. • Temperature distribution: Uneven temperature distribution can lead to defects such as warping and thermal stress-induced cracking. Steep thermal gradients during printing are a primary cause of these issues, affecting the overall part quality [ 35]. Accurate prediction and control of temperature distribution are crucial for improving process consistency and part quality. Advanced modeling techniques, such as graph theory-based approaches, have been developed to predict temperature distribution more efficiently than traditional numerical methods [36]. However, progress is being made in numerical simulations, paving the way for practical, part-scale, multi-layered simulations, which encapsulate the complicated physics and process mechanisms

## 166 PDF p. 24: 6. Conclusions and Future Outlook (26a40d566374e22b:p24:166:fd030e7b4dc8)
in detail, while maintaining computational costs and time requirements relatively low [37]. • Thermal deformations and warping: Deviation from the intended geometry due to uneven heating and cooling. This phenomenon is connected to the creation of residual stresses and appears along with them. The cause of both phenomena is the non-uniformity of the thermal field, both in the build direction (z-axis) and in-plane (xy-plane). In Powder Bed Fusion (PBF), excessive deformations can also lead to recoater crashes during the spreading of a new powder layer [1]. • Thermal gradients: Since many microstructural features are highly sensitive to thermal gradients and solidification kinetics, the ability to capture these gradients allows for more precise tailoring of material properties to meet specific application requirements. Extreme gradients can cause warping and cracking. High thermal gradients are a major source of thermal stress, leading to residual stress, part distortion, and potential crack initiation and growth [38]. The thermal gradients are influenced by process parameters such as laser power and scan speed, as well as scanning strategy [26]. For example, increasing laser power can increase local thermal gradients, while scan speed has varying effects during heating and cooling phases [39]. Managing thermal gradients is essential for maintaining uniform microstructure and mechanical properties across the part [40]. Material-related

## 167 PDF p. 24: 6. Conclusions and Future Outlook (26a40d566374e22b:p24:167:3d0401c857f8)
The consistency and purity of the raw materials are crucial in order to ensure proper absorption and predictable execution of the process mechanism, minimizing defects. • Feedstock material properties : The properties of raw materials (e.g., particle size distribution, morphology, purity, and flowability) largely determine process stability as well as part quality. Variation in those properties can cause the powder to spread unevenly, inconsistent melting, and, in general, negatively impact mechanical per- formance. Non-spherical particle shapes result in a low packing density, leading to porosity. For metallic raw materials, oxidative and moisture (for non-metallic materials as well) contamination could lead to oxidation or weak bonding. Furthermore, the material properties also affect energy absorption and, hence, melt pool dynamics and defect generation [41]. • Material phase change: Accurate prediction of phase changes during heating and cooling can lead to the desired material properties. The phase transformation during the Additive Manufacturing process is influenced by the melt pool dynamics and can be controlled by adjusting process parameters like beam power and scanning speed. This control is essential for managing grain structure and minimizing defects [42,43]. • Powder bed density (PBF): Uniformity of powder layer distribution contributes to avoiding voids and defects. Lower powder bed density can increase porosity and

## 168 PDF p. 24: 6. Conclusions and Future Outlook (26a40d566374e22b:p24:168:0a95cb2399e3)
surface roughness due to unfavorable powder arrangements, which decrease process stability and shrink the process window for producing dense parts [ 44,45]. The powder bed compaction density also affects the thermal conductivity and temperature distribution in the melt pool, impacting the density and surface quality of the final parts [45]. Operational and environment-related In this category, parameters that are directly adjustable in an AM machine (e.g., laser power, scanning speed) are analyzed, as well as environmental parameters defined by the area in which the AM machine is operating. • Ambient temperature and humidity effects: The ambient environment of the AM system can have a significant influence on process stability and material characteristics.

## 169 PDF p. 25: 6. Conclusions and Future Outlook (26a40d566374e22b:p25:169:c688321e4250)
Environments of high humidity can lead to oxidation and moisture absorption in raw materials (powders, filaments, and others), which leads to porosity and spat- ter formation [ 46]. Controlled environments, such as an inert gas environment or climate-controlled chambers, are typically utilized to ensure high-quality parts. The monitoring and control of atmospheric conditions is, therefore, key to ensuring consis- tent quality in industrial AM applications [47]. • Energy efficiency: Energy efficiency is how effectively input energy (laser, electron beam, or thermal) is converted to useful work. High energy consumption raises operation costs, and if energy density is not properly controlled, defects will also occur. Energy efficiency can be optimized by adjusting process parameters, namely beam power, scan speed, and hatch spacing; selecting values that ensure the desired trade-off between productivity, energy consumption, as well as quality and other aspects (e.g., creating the desired microstructure required for a specific application). It can be further improved by integrating adaptive control of the aforementioned process parameters. Improving energy efficiency also helps to meet sustainability targets during advanced manufacturing [48]. • Energy input (laser/beam power): Consistent energy density (calibrating power for different scanning speeds) plays a major role in a large number of quality-related

## 170 PDF p. 25: 6. Conclusions and Future Outlook (26a40d566374e22b:p25:170:5fd483ff6717)
parameters (melt pool dimensions, uniform melting, layer bonding, microstructure, porosity, surface roughness, and others) [49]. It should vary based on the material, layer thickness, scanning speed, and specific requirements for certain surfaces of a component, and as such, its careful control in real-time is necessary. • Gas flow dynamics: The flow of shielding gas is important for removing by-products of the process (e.g., spatter, fumes, and condensate) from the melt pool vicinity. If the gas flow is uneven or turbulent, it can cause unwanted powder displacement, air oxidation, or allow contaminants into the melt pool, deteriorating finish and part density. Hence, the direction, velocity, and uniformity of the gas flow must be optimized and controlled to accommodate contaminant-free processing conditions. Often, computational fluid dynamics (CFD) simulations are used to find suitable flow paths with minimal turbulence. The established gas flow conditions of the shielding gas have a direct effect on improved consistency, repeatability, and part quality [50]. • Layer thickness: Layer thickness affects both the quality of the part and the total build time required. Smaller layer thickness leads to more detailed parts, minimizing the “staircase effect”. On the other hand, thicker layers lead to reduced printing times. Adaptive slicing techniques can combine the advantages of both, using smaller layer

## 171 PDF p. 25: 6. Conclusions and Future Outlook (26a40d566374e22b:p25:171:58ccbc450e04)
thickness when needed (e.g., existence of details along the z-axis, including curves and slopes), and increasing the layer thickness for layers that will not affect the final surface quality and geometric accuracy of the end part (e.g., vertical walls with no slopes) [1]. • Overlap: The deliberate overlap of adjacent scan tracks or hatch lines ensures uninter- rupted fusion and a uniform density. Insufficient overlap can lead to a lack of fusion and reduced mechanical properties, as well as pore formation. Excessive overlap can produce overheating and higher residual stress. The amount of overlap selected is con- nected with other important process and material parameters, like scanning strategy, beam diameter, and the thermal conductivity of the material. Optimized and properly controlled overlap leads to a good balance between surface quality, structural integrity, and productivity [51]. Adaptive scanning algorithms and real-time monitoring and control systems can dynamically adjust overlap to ensure it will be consistent across complex geometries [1].

## 172 PDF p. 26: 6. Conclusions and Future Outlook (26a40d566374e22b:p26:172:63cee0d8d1a3)
• Process repeatability: Consistency in achieving the same results across different builds of the same part. Process repeatability refers to the ability of a system to con- sistently produce parts with uniform quality and performance across multiple builds under identical processing conditions. This characteristic is critical for industrial AM adoption, especially in sectors such as aerospace, biomedical, and automotive, where component reliability and certification are paramount. Achieving high repeatability requires precise control of key process parameters—such as laser power, scan speed, layer thickness, and environmental conditions—as well as robust material and sensor calibration. Inconsistent results can result from machine variability, material hetero- geneity, or thermal history variations, which can affect microstructure, mechanical properties, and dimensional accuracy. As a result, process repeatability is not only a measure of manufacturing robustness but also a prerequisite for quality assurance and standardization [52]. • Scanning speed: Scanning speed dictates how fast the energy source moves during deposition (or across the powder bed), affecting the stability of the melt pool and directly influencing its dynamics. Together with beam power, it determines energy density, which has a critical role in many quality-related characteristics connected to overheating or insufficient energy provision (keyhole formation, balling effects,

## 173 PDF p. 26: 6. Conclusions and Future Outlook (26a40d566374e22b:p26:173:9dc211f9e54d)
etc.) [49]. Additionally, it is directly connected with productivity, and its optimization is crucial for balancing build rate and quality. Adaptive scanning strategies can be used to maintain consistent energy density across varying geometries and build conditions, as well in order to meet specific requirements for different parts of a component (e.g., downskin and upskin surfaces). • Working distance deviation: Working distance refers to the distance between the focusing optics and the surface of the powder bed or part. A change in the working distance means that the spot size on the powder bed and energy density delivered to the powder material will change, which leads to inconsistent melt pool characteristics, such as uneven penetration or poor surface finish. The working distance can be difficult to maintain consistently, especially while the part height is changing through the build process. Therefore, an automated z-axis calibration or closed-loop focus control system is required to maintain a consistent working distance. Careful management of working distance results in consistently stable energy output, melt characteristics, and dimensional accuracy [53]. • Interlayer dwell time: Interlayer Dwell Time(IDT) is defined as a time pause between the depositions of successive layers, which plays a crucial role in heat control, directly affecting the cooling between successive layers and consequently the melt pool area

## 174 PDF p. 26: 6. Conclusions and Future Outlook (26a40d566374e22b:p26:174:6ff5d3907a16)
geometry. Low IDT can lead to heat accumulation and ultimately to deformation of the part geometry, whereas higher IDT values have a negative impact on productivity and can also deteriorate interlayer bonding and mechanical properties. As such, the value of IDT must be selected in order to ensure melt pool stability, as well as contribute to the desired cooling rate. Different IDT values can be selected for each layer (adaptive IDT), utilizing real-time monitoring and advanced control strategies [54]. Defect-related The parameters in this category represent measurable quality-related characteristics of the final parts, and as such are directly connected with different types of defects. In general, there are collective terms that include more than one metric. • Dimensional accuracy: Dimensional accuracy measures how well the printed com- ponent matches its intended CAD geometry. Deviations are the result of thermal distortion, residual stress, errors in machine calibration, or powder spreading inconsis- tencies. High accuracy is of utmost importance in aerospace, biomedical, and tooling

## 175 PDF p. 27: 6. Conclusions and Future Outlook (26a40d566374e22b:p27:175:03bd90880b56)
applications due to the importance of tight tolerances for performance and fit. Process simulation and real-time correction processes can predict and mitigate dimensional errors from a printed part during the printing process. Post-processing, such as ma- chining and stress relief, can further improve accuracy, at the expense of increased cost [55,56]. • Microstructure: Microstructure involves grain size, orientation, and phase composi- tion in the fabricated material that control mechanical properties, including strength, ductility, and fatigue life. In AM, there are high solidification rates and cyclic reheating, which lead to complex, non-equilibrium microstructures. Controllable parameters such as cooling rate, laser power, and scanning strategy can influence grain morphol- ogy and texture towards specific performance goals. Understanding these relation- ships, as well as ensuring their effective monitoring and real-time control, allows for optimized microstructure, as well as reduced needs for costly and time-consuming post-processing [57]. • Porosity: Presence of voids or unfilled spaces in the printed part. This includes keyhole-induced porosity, which is influenced by the melt pool’s front wall angle and laser energy density [30]. • Surface roughness : Surface roughness is indicative of outer surface quality and texture of a component, which can impact functionality and aesthetics. In AM, surface

## 176 PDF p. 27: 6. Conclusions and Future Outlook (26a40d566374e22b:p27:176:f6ae495d8ecd)
roughness is affected by partially melted particles or overheating, the stair-stepping effect between layers, or splatter deposits. Increased surface roughness can lead to reductions in fatigue strength, difficulty in meeting assembly tolerances, and increased post-processing needs. The resulting surface finish is dependent on selected process parameters, including layer thickness, laser power, scanning speed, scan strategy, overlap, and others. Utilizing optimized recoating systems, control of atmospheric conditions, and careful selection of process parameters can lead to smoother surfaces while also decreasing downstream post-processing requirements [58].
