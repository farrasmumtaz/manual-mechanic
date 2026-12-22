# A Sensor Data-Based Approach for the Definition of Condition Taxonomies for a Hydraulic Pump

Authors: Carlos Gil Buiges; Caroline König
Source: https://doi.org/10.3390/ecsa-7-08223
License: CC-BY-4.0
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (141e68a0506c23d5:p1:1:92166041fe83)
Abstract: Condition monitoring (CM) is an important application in industry for detecting machine failures in an incipient stage. Based on sensor data, computational intelligence methods provide efficient solutions for the analysis of high dimensional process data with the ability to detect and predict complex condition states. IOT gateways are affordable devices with the ability to implement data ingestion and data analytics tasks on an edge device providing the possibility to implement condition monitoring in real-time on the device. In this work, we present an experimental bench for the sensorization of a hydraulic installation based on IoT gateways in order to detect several blocking states in a hydraulic pump and to avoid the cavitation problem. The experiments of 15 different blocking conditions yield a novel dataset with process sensor information for the described problem. The dataset is analyzed from a data quality point of view to find a meaningful categorization of fault conditions, which are feasible concerning implementation in a condition monitoring system. We use an exploratory data analysis approach, which is based on principal component analysis, provides data visualization of the different blocking conditions of the experiment, and allows us to decide on a proper fault categorization by detecting clearly separated data groups. Keywords: condition monitoring; hydraulic pump; IoT gateway; node-red; fault taxonomies

## 2 PDF p. 1: 1. Introduction (141e68a0506c23d5:p1:2:167c665a279f)
1. Introduction Nowadays, industry is facing a transition to a new paradigm where the collection and process of data are taking a significant role in the improvement of technology. An important application of computational intelligence methods in industry is condition monitoring. Those methods analyze sensor data, which reflect the physical condition of the machine and predict the state of a subsystem [1] or failure conditions in an early stage. The integration of computational intelligence applications with machines postulate several technical challenges. First the need to develop machine learning models for effective and secure detection from process and sensor data and second its integration with the device for real-time detection [2]. Machine learning is a data-driven approach, therefore being the data quality paramount. From a machine learning point of view, the design of the condition monitoring system should be studied carefully in order to decide on relevant sensor information and a proper categorization of fault conditions for which the machine learning model will be trained. In order to build a reliable condition monitoring system it is important to recollect information from representative states of the working condition of the machine. This is not always possible, because machine manufacturers are not always willing to run their machines until failure, therefore being data of Eng. Proc. 2020, 2, 82; doi:10.3390/ecsa-7-08223 www.mdpi.com/journal/engproc

## 3 PDF p. 2: 1. Introduction (141e68a0506c23d5:p2:3:15c1fcb5af38)
normal working conditions much more abundant than data for failure conditions and degradation states [3]. The present research focuses on the detection of blockages in hydraulic circuits. The main reason why blockages have an important impact on the health of a hydraulic system stands on its non-desired effects on pumps. With a little research about the main reasons for the substitution of rotors in pumps, we can find cavitation as one of the most exhausting phenomena produced inside pumps. Moreover, it also can lead to other defects as bearing and rotor faults, which are related, among others, with undesired vibrations and thermal and dynamic stress [4]. The relation between flow blockages and cavitation resides in the pressure drop produced when the section of a pipe is reduced [ 5]. This is because cavitation is produced when the pressure and temperature of a fluid reach the boiling point during a short period of time. Then, there are three ways of producing cavitation: raising the temperature of a fluid, decreasing its pressure, or combining both. The physical principles that govern cavitation are that when the pressure of the fluid is low enough, it evaporates locally producing a bubble that travels through the pump until it reaches a higher-pressure point.Then, the gas is turned back to liquid in such a way that the bubble implodes, generating a shockwave that exhausts the closest

## 4 PDF p. 2: 1. Introduction (141e68a0506c23d5:p2:4:8849da61224f)
obstacles. Long exposure to cavitation can produce severe damage in the inner part of the pumps. To achieve a reliable blockage detection, there are two challenges to face : (1) the implementation of sensors that allow us to know the state of the circuit, (2) and the ingestion and analysis of the data in real-time and as close as possible to the installation. This last concept is often referred to as edge computing, which is, processing the data on-site [6]. In this study, a closed-loop hydraulic system has been built using different types of process sensors to capture information about the different performing working states. These states regard to blockages artificially induced in the inlet and outlet pipes of the pump. The collected process data was analyzed from a data analytical point of view to find substantial differences between a non-blockage and a blockage state. The objective is to design a condition monitoring for the pump, therefore an exploratory data analysis on the sensor data is carried out to assess data quality. Ultimately, this document limits to explain the test bench installation, the sensor data integration approach, signal transformations and the exploratory data analysis. As a result, a sensor data set for the described experiments is released. The machine learning model for condition monitoring will be tackled in ongoing research. The remaining part of the article is structured as follows. A material

## 5 PDF p. 2: 1. Introduction (141e68a0506c23d5:p2:5:ba10868d6756)
section (Section 2) with a description of the hydraulic circuit, the data ingestion system from sensors and the description of the conducted experiments. Section 3 explains the exploratory data analysis on the fault categories followed by the conclusions of the research.

## 6 PDF p. 2: 2. Materials (141e68a0506c23d5:p2:6:9a351ac3922e)
2. Materials

## 7 PDF p. 2: 2.1. Experimental Bench (141e68a0506c23d5:p2:7:f2454d73111d)
2.1. Experimental Bench The experimental bench of the hydraulic system is composed by a pump, a water tank,

## 8 PDF p. 2: 2.1. Experimental Bench (141e68a0506c23d5:p2:8:744e4495bfe7)
sensors, actuators and the pipes (Figure 1). It has been implemented in a closed-loop topology. In this

## 9 PDF p. 2: 2.1. Experimental Bench (141e68a0506c23d5:p2:9:0760e7f242a9)
circuit, we can differentiate two parts, the inlet side, and the outlet side. These parts are defined by the position of the pump. In the inlet side of the circuit, there is the flow rate sensor (F1). Next to it, there is the inlet valve (FCV1), which has been placed to simulate flow blockages. For the outlet side, there is the pressure sensor (P2) and the outlet valve (FCV1) with the same goal as the inlet valve. Beside pressure and flow control, there are three more signals monitored: firstly, the vibrations of the pump cage (ACC); secondly, the temperature of the pump cage (NTC); and thirdly, the current consumption of the pump (PC). The temperature transducer has been placed to control the condition of the pump during the tests to prevent possible overheating. Despite this, the temperature has not been considered in the data set because its behaviour doesn’t depend on the current test, but also on the previous ones and on the amount of time that the pump has been turned on. The hydraulic pump is a self-priming centrifugal pump (Model Einhell GC-GP6538).

## 10 PDF p. 3: 2.1. Experimental Bench (141e68a0506c23d5:p3:10:a8a0f7621d48)
Figure 1. Image and schematic representation of the test bench.

## 11 PDF p. 3: 2.1. Experimental Bench (141e68a0506c23d5:p3:11:abb44d30be47)
Regarding the sensors, Table 1 shows details about the sensor model, the measured magnitudes

## 12 PDF p. 3: 2.1. Experimental Bench (141e68a0506c23d5:p3:12:5146462221e0)
and the abbreviation (sensor tag) used in this document.

## 13 PDF p. 3: 2.1. Experimental Bench (141e68a0506c23d5:p3:13:21d894f0a9ec)
Table 1. Description of sensors.

## 14 PDF p. 3: 2.1. Experimental Bench (141e68a0506c23d5:p3:14:c3ca95c9789d)
Sensor Tag Model Range Measured Variable Unit

## 15 PDF p. 3: 2.1. Experimental Bench (141e68a0506c23d5:p3:15:54d66b7dacde)
P2 Walfront 1PC G3/8 0–2 BAR 0–2 bar Outlet pressure bar

## 16 PDF p. 3: 2.1. Experimental Bench (141e68a0506c23d5:p3:16:d6393155c02d)
F1 FS300A 1–60L/Min Flow rate L/s A1 ADXL335 L/s One axe vibration % NTC1 MF52B NTC 200 ◦C Pump cage temperature ◦C PC1 SZT 15-CH-10 0–10A Pump power consumption A

## 17 PDF p. 3: 2.2. Data Ingestion (141e68a0506c23d5:p3:17:74fb1c71a29a)
2.2. Data Ingestion The process sensor data was registered in an IoT 4.0 system, which includes a PLC S7 1200 and an IoT2040 gateway, both Siemens devices. The PLC is responsible for translating the analogic signals from the sensors to digital information and communicate it via the modbus protocol to the IOT gateway. On the other hand, the IOT2040 gateway processes and stores the data. In this study, the IOT2040 gateway was configured for data ingestion and signal transformation via the Node-RED utility. The sampling frequency of the data was configured according to the variability of the measurements using two different sampling frequencies: for pressure, flow rate and temperature, the frequency of sampling has been 4 Hz; for the current consumption and vibration, the sampling rate has been 20 Hz. In the first group, the frequency is lower since these three magnitudes are more stable. Instead, current consumption and vibration are signals with more relevant harmonics that can reflect patterns related to the behaviour of the pump. The Node-RED implementation is responsible for (1) data collection and transformation, (2) data storage and (3) data visualization. The first process (data collection and transformation) comprises the collection of the data coming from the PLC through a preset modbus Node-RED block and the calculation of the transformed signals —mean, standard deviation and the root mean square (RMS)—

## 18 PDF p. 3: 2.2. Data Ingestion (141e68a0506c23d5:p3:18:a6f6b9e6f24d)
in real-time (Figure 2).

## 19 PDF p. 3: 2.2. Data Ingestion (141e68a0506c23d5:p3:19:f4c57ba16903)
Figure 2. Node-RED data integration.

## 20 PDF p. 4: 2.3. Experiments (141e68a0506c23d5:p4:20:cea44d8bb4cf)
2.3. Experiments There have been conducted 16 experiments on the test bench to take measurements under different levels of blockage. The experiments consist of setting three different blockage levels (20%, 50% and 80%) for both valves in the circuit and test different combinations of blockage of the inlet and outlet valve.

## 21 PDF p. 4: 2.3. Experiments (141e68a0506c23d5:p4:21:a06f1a48d4fe)
Table 2 shows the corresponding blockage conditions of the inlet and outlet valve for each experiment.

## 22 PDF p. 4: 2.3. Experiments (141e68a0506c23d5:p4:22:5134a725c014)
Experiments NO1 and NO2 correspond to normal working conditions of the circuit without blockage. Experiments IV1–IV3 correspond to blocking solely at the inlet valve, while experiments OV1–OV3 represent different degree of blocking in the outlet valve. Experiments IO correspond to simultaneous blockage at the inlet and outlet valve with different levels of blockage ranging from 20% to 80%.

## 23 PDF p. 4: 2.3. Experiments (141e68a0506c23d5:p4:23:fb6825502f01)
Table 2. Tested scenarios.

## 24 PDF p. 4: 2.3. Experiments (141e68a0506c23d5:p4:24:af3ee55b5483)
Outlet Valve

## 25 PDF p. 4: 2.3. Experiments (141e68a0506c23d5:p4:25:585e12af7ff7)
0% 20% 50% 80%

## 26 PDF p. 4: 2.3. Experiments (141e68a0506c23d5:p4:26:85ade3e9af6e)
Inlet valve 0% NO1/NO2 OV1 OV2 OV3 20% IV1 IO11 IO12 IO13 50% IV2 IO21 IO22 IO23 80% IV3 IO31 IO32 IO33 Except for the normal condition experiments, every experiment was conducted in the following

## 27 PDF p. 4: 2.3. Experiments (141e68a0506c23d5:p4:27:81a802a42214)
three phases: (1) normal operation for 1 min, (2) operation with blockage for 3 min and (3) normal

## 28 PDF p. 4: 2.3. Experiments (141e68a0506c23d5:p4:28:229aedbda2e5)
operation again for 1 min. Figure 3 shows the measurements of the 4 sensors (acceleration, flow rate,

## 29 PDF p. 4: 2.3. Experiments (141e68a0506c23d5:p4:29:93fa51d71adf)
power consumption and pressure) throughout the different phases of the experiments. For each experiment the mean, root mean square (RMS) and standard deviation is shown for the respective sensor signals after standardization. The different experimental phases can be identified in the registered data as the moment of transition between normal and abnormal (or blockage) state is known.

## 30 PDF p. 4: 2.3. Experiments (141e68a0506c23d5:p4:30:96685eadf8b7)
Figure 3. Sensor signals for normal state (NO1), inlet valve blockage (IV3), outlet valve blockage (OV3)

## 31 PDF p. 4: 2.3. Experiments (141e68a0506c23d5:p4:31:fc28dce14f46)
experiments. Mean, root mean square (RMS) and standard deviation metrics are shown from left to right. A visual comparison of the measurement of the different experiments reveals some of the effects of blockage. With inlet valve blockage (IV3 experiment) the power consumption of the pump and

## 32 PDF p. 5: 2.3. Experiments (141e68a0506c23d5:p5:32:4216a5312287)
the pressure drops during the abnormal state. Blockage in the outlet valve (OV3 experiment) has the opposite effect and increases the power consumption and pressure. Non-obvious relationships between sensor measurements should be analyzed with statistical methods.

## 33 PDF p. 5: 3. Exploratory Data Analysis (141e68a0506c23d5:p5:33:e8bd7f7f5630)
3. Exploratory Data Analysis This section presents the results of an exploratory data analysis of the sensor data to gain further insights about the data quality and separability among the different blockage states of the pump. Exploratory data analysis finds a wide application as a first investigation on data to reveal patterns and derive useful knowledge about the data under study. Statistical validations and graphical visualizations are common tools for data exploration [7]. The aim of the conducted experiments is the construction of a condition monitoring system for the pump and the recognition different blockage or failure states. Therefore, it is important to evaluate in an initial phase whether the information captured from sensors establish representative categories of the machine’s state. For this analysis we visualize the sensor data in a lower dimensional space. The original data set comprises 12 attributes—three transformations (mean, RMS and standard deviation) for each of the 4 sensor signals. In the following, the results of dimensionality reduction with Principal Component Analysis (PCA) on the data set is shown. This mathematical method generates new reference axes (principal components) in the directions with greatest variance [8]. The objective of PCA, then, is to diminish the number of dimensions with the smallest loss of information possible.

## 34 PDF p. 5: 3. Exploratory Data Analysis (141e68a0506c23d5:p5:34:0cfaaa9827ce)
Figure 4 shows the visualization of the sensor data set after PCA transformation in three

## 35 PDF p. 5: 3. Exploratory Data Analysis (141e68a0506c23d5:p5:35:7a739af56dc5)
dimensions. Apparently, the PCA visualization of all 16 conditions does not show a clear separation of states. In consequence, we decide to compare data separability between selected states of the system, i.e., the normal state and different levels of blockage. We establish the categories of soft blockage, medium blockage and hard blockage considering a level of 20%, 50% and 80% of blockage in the valves in each category. We also consider the case of progressive degree of blockage in both valves in the diagonal category. The category labeled as extreme considers blockage at 80% in either the inlet or

## 36 PDF p. 5: 3. Exploratory Data Analysis (141e68a0506c23d5:p5:36:2d7d3fa1c2f3)
the outlet valve (IV3 or OV3) or both of them (IO33). Table 3 gives an overview of the blockage states

## 37 PDF p. 5: 3. Exploratory Data Analysis (141e68a0506c23d5:p5:37:cb72dba9acc1)
involved in each category.

## 38 PDF p. 5: 3. Exploratory Data Analysis (141e68a0506c23d5:p5:38:1052ad6dbb32)
Table 3. Taxonomies of condition states.

## 39 PDF p. 5: 3. Exploratory Data Analysis (141e68a0506c23d5:p5:39:7ba19f01e286)
Level Id States Level Id States Soft block S1 NO1 IO11 Hard block H1 NO1 IO33 S2 NO1 IV1 OV1 H2 NO1 OV3 IV3 Medium block M1 NO1 IO22 Diagonal D NO1 IO11 IO22 IO33 M2 NO1 IV2 OV2 Extremes E NO1 IO33 IV3 OV3

## 40 PDF p. 5: 3. Exploratory Data Analysis (141e68a0506c23d5:p5:40:7914c8896f88)
Figure 4 shows the PCA visualization of each of the blockage categories. The states of the soft

## 41 PDF p. 5: 3. Exploratory Data Analysis (141e68a0506c23d5:p5:41:7282dba5c965)
blockage category show some overlapping and are less clearly separated from the normal state than the medium or hard blockage states. With increasing level of blockage the groups appear more clearly separated in the PCA plot. Although medium blockage category already reveals differences, this separation is clear with the hard blockage and extreme blockage states, both categories representing differences of 80% of blockage. Interestingly, the progressive blockage in both valves (represented in the diagonal group) reveals overlapping between states. We interpret that the states of simultaneous blockage in both valves may be more difficult to detect due to underlying similarities in the sensor data.

## 42 PDF p. 6: 3. Exploratory Data Analysis (141e68a0506c23d5:p6:42:edd3d80a521b)
Figure 4. Principal Component Analysis (PCA) visualization of the state groupings.

## 43 PDF p. 6: 4. Conclusions (141e68a0506c23d5:p6:43:1447c33baa7d)
4. Conclusions The experiments on the test bench provided a new data set of sensor information for the investigation of different blockage states in hydraulic circuits. The exploratory analysis of the data set identified the blocking states with a substantial differences to the non-blockage state. This study is a preliminary step in the construction of a condition monitoring system for pumps. The design of the machine learning system will be carried out in ongoing research and relies on the identification of relevant blockage states carried out in this study. Author Contributions: conceptualization, C.K. and C.G.B.; methodology, C.K.; software, C.G.B.; validation,formal analysis and investigation: C.G.B. and C.K.; resources and data curation: C.G.B.; writing—review and editing, C.K. and C.G.B.; visualization, C.G.B. and C.K; supervision, C.K. All authors have read and agreed to the published version of the manuscript. Conflicts of Interest: The authors declare no conflict of interest.
