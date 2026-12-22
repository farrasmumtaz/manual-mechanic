# Deep Neural Network for Valve Fault Diagnosis Integrating Multivariate Time-Series Sensor Data

Authors: Eugene Jeong; Jung-Hwan Yang; Soo-Chul Lim
Source: https://doi.org/10.3390/act14020070
License: CC-BY-4.0
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (4db243e4e052a73d:p1:1:7d0f4069f137)
Abstract: Faults in valves that regulate fluid flow and pressure in industrial systems can significantly degrade system performance. In systems where multiple valves are used simultaneously, a single valve fault can reduce overall efficiency. Existing fault diagnosis methods struggle with the complexity of multivariate time-series data and unseen fault scenarios. To overcome these challenges, this study proposes a method based on a one- dimensional convolutional neural network (1D CNN) for diagnosing the location and severity of valve faults in a multi-valve system. An experimental setup was constructed

## 2 PDF p. 1: Abstract (4db243e4e052a73d:p1:2:37856499a0c9)
with 17 sensors, including 8 pressure sensors at the inlets and outlets of 4 valves, 4 flow

## 3 PDF p. 1: Abstract (4db243e4e052a73d:p1:3:a11c0ddf405d)
sensors, and 5 pressure sensors along the main pipe. Sensor data were collected to observe the sensor values corresponding to valve behavior, and foreign objects of varying sizes were inserted into the valves to simulate faults of different severities. These data were used to train and evaluate the proposed model. The proposed method achieved robust prediction accuracy (MAE: 0.0306, RMSE: 0.0629) compared to existing networks, performing on both trained and unseen fault severities. It identified the location of the faulty valve and quantified fault severity, demonstrating generalization capabilities. Keywords: valve fault diagnosis; machine learning; deep neural network; multivariate time-series data

## 4 PDF p. 1: 1. Introduction (4db243e4e052a73d:p1:4:d005cd16f024)
1. Introduction Valves regulate the flow and pressure of fluids in mechanical systems and are compo- nents utilized across various fields. Malfunctions in these components can significantly degrade system performance, reducing productivity and wasting resources. In large, com- plex systems where numerous valves are integrated into various devices and interact with each other, even a single valve malfunction can degrade the overall system’s perfor- mance [1–3]. In such scenarios, rapid and accurate fault diagnosis is crucial. However, the complex system structure and diverse operational environments make manual valve fault diagnosis highly challenging [4–9]. Automated fault diagnosis for components such as valves in mechanical systems is vital for maintaining system performance and predicting its remaining lifespan. This field has seen significant advancements, particularly through the application of artificial intelligence (AI) [ 10–12], with two main methodologies: model-based and data-driven approaches [13–17]. Model-based methods utilize mathematical models of input and output signals, en- abling fault diagnosis with small datasets [ 13,18]. For example, T Wang et al. proposed an adaptive robust fault-tolerant controller based on a dual-valve fault model system to address faults and nonlinearities in dual-valve hydraulic systems. This controller enables Actuators 2025, 14, 70 https://doi.org/10.3390/act14020070

## 5 PDF p. 2: 1. Introduction (4db243e4e052a73d:p2:5:2de72dbb8748)
effective and precise motion control through real-time fault detection and controller re- configuration [19]. X Jiang et al. utilized a fault diagnosis and analysis model based on extended Kalman filter banks to diagnose solenoid valve faults in electronically controlled air suspension systems [20]. H. Tian proposed a physical model-based approach to quantify the severity of stiction severity, a common fault in solenoid valves, using temporal features of solenoid coil driving current [21]. However, model-based methods have inherent limitations, such as requiring prior knowledge of the system’s physical model [22]. These methods often fail to fully capture parameter changes like diameter reduction or friction coefficient variation caused by pipe aging under real-world conditions. This discrepancy becomes more pronounced when experimental conditions differ from actual operating environments, leading to reduced diagnostic accuracy [23,24]. In contrast, data-driven methods leverage diverse experimental datasets to learn unique patterns, enabling more accurate fault diagnosis. These methods are particularly effective in addressing issues arising from complex system structures and long-term envi- ronmental changes [25]. As a result, they have been widely adopted for diagnosing faults in complex mechanical systems involving valves. For instance, D. Ma et al. utilized a support vector machine (SVM) to diagnose solenoid valve faults [26], while H. Cui et al. analyzed

## 6 PDF p. 2: 1. Introduction (4db243e4e052a73d:p2:6:8f16acb98cbf)
patterns to diagnose reciprocating valve faults using SVM [ 27]. Additionally, Xiao et al. applied convolutional neural networks to detect abnormal fault signals in reciprocating compressor valves [28]. FY Guo et al. proposed a transfer learning-based convolutional neu- ral network (TCNN) approach for fault diagnosis of reciprocating compressor valves [29]. However, data-driven approaches face inherent limitations. Their performance heavily depends on the availability of large and high-quantity datasets, which may be difficult or costly to obtain in real-world applications. Moreover, these methods often struggle to generalize to unseen fault scenarios, particularly when the pre-learned datasets do not cover the full range of potential fault conditions. Consequently, there is a pressing need to propose systems capable of flexible and accurate diagnostics for various fault scenarios in complex systems with multiple valves. Additionally, developing new fault diagnosis systems that perform well on unseen fault scenarios is essential [30]. This study aims to address the aforementioned challenges in complex structural sys- tems, particularly for valve fault diagnosis, by proposing a data-driven deep learning fault diagnosis network that can simultaneously identify fault location and severity. By pre- dicting system performance degradation, the proposed approach allows for more efficient and cost-effective system management, while considering the remaining lifespan [31–34].

## 7 PDF p. 2: 1. Introduction (4db243e4e052a73d:p2:7:0bb9ae68f398)
Notably, it enables flexible diagnostics even for unseen fault severities by adopting a fault severity prediction framework instead of simple classification. By predicting the fault severity for each of the four valves operating simultaneously in an experimental setup, this method quantitatively evaluates fault location and severity. Additionally, it estimates the fault severity for previously unseen severities. This enhances diagnostic reliability and provides a flexible and efficient diagnostic network capable of addressing varying fault severities. To this end, an experimental apparatus simulating a structural system with multiple valves was developed. Using experimental data, a method is proposed to diagnose faults in multi-valve systems. The specific goals of this study are as follows: • This study targets complex multi-valve systems by constructing experimental appara- tuses, collecting data, and proposing diagnostic methods for faults in systems with multiple interconnected valves, in contrast to traditional studies on single valves or simpler systems.

## 8 PDF p. 3: 1. Introduction (4db243e4e052a73d:p3:8:e2861683b403)
• The proposed method is designed to not only detect the presence of faults but also accurately identify the faulty valve and simultaneously assess fault severities. • This study aims to predict fault locations and fault severities, enabling flexible diag- nostics for fault locations and unseen fault severities.

## 9 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:9:ecb6c329e86d)
2. Experimental Setup and Dataset To collect the multivariate time-series data to serve as input for the proposed network.

## 10 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:10:2539762e64cf)
We constructed the experimental apparatus shown in Figure 1. The experimental setup

## 11 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:11:c1dbfb8b07f6)
consists of a water pump, 13 water pressure sensors, 4 flow sensors, 4 nozzles, a main valve, and 4 valves, each equipped with its own motor for control. The dataset used in

## 12 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:12:f2d9788bdddd)
the proposed network is collected through this system. Figure 2 shows the piping and

## 13 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:13:b22088297411)
instrumentation diagram (P&ID) of the experimental setup, indicating the locations of the pump, sensors, nozzles, and valves.

## 14 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:14:bdfcadde29e3)
Actuators 2025, 14, x FOR PEER REVIEW 3 of 17

## 15 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:15:673794eeb5a5)
multiple interconnected valves, in contrast to traditional studies on single valves or simpler systems. • The proposed method is designed to not only detect the presence of faults but also accurately identify the faulty valve and simultaneously assess fault severities. • This study aims to predict fault locations and fault severities, enabling flexible diag- nostics for fault locations and unseen fault severities.

## 16 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:16:ecb6c329e86d)
2. Experimental Setup and Dataset To collect the multivariate time-series data to serve as input for the proposed network.

## 17 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:17:2539762e64cf)
We constructed the experimental apparatus shown in Figure 1. The experimental setup

## 18 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:18:e1b0c075a275)
consists of a water pump, 13 water pressure sensors, 4 flow sensors, 4 nozzles, a main valve, and 4 valves, each equipped with its own motor for control. The dataset used in the

## 19 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:19:d9aaaff4b403)
proposed network is collected through this system. Figure 2 shows the piping and instru-

## 20 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:20:9da2ed3f5582)
mentation diagram (P&ID) of the experimental setup, indicating the locations of the pump, sensors, nozzles, and valves.

## 21 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:21:2d04cfb565db)
Figure 1. The overall flow of the multi-valve experimental setup includes a pump, 13 pressure sen-

## 22 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:22:2c30ac423b01)
sors, 4 flow sensors, 4 nozzles, 4 motors, 1 main valve, and 4 valves.

## 23 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:23:7deb7d26bb10)
Figure 2. The P&ID of the experimental setup used for dataset collection depicts the locations of the

## 24 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:24:bd03da7106e4)
pumps, valves, nozzles, and sensors in the system. In total, 4 valves were arranged in parallel to enable independent operation. A total of 13 water pressure sensors and 4 flow sensors were utilized.

## 25 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:25:594b431d3ca1)
Figure 1. The overall flow of the multi-valve experimental setup includes a pump, 13 pressure

## 26 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:26:6dfdd7cfbd01)
sensors, 4 flow sensors, 4 nozzles, 4 motors, 1 main valve, and 4 valves.

## 27 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:27:bdfcadde29e3)
Actuators 2025, 14, x FOR PEER REVIEW 3 of 17

## 28 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:28:673794eeb5a5)
multiple interconnected valves, in contrast to traditional studies on single valves or simpler systems. • The proposed method is designed to not only detect the presence of faults but also accurately identify the faulty valve and simultaneously assess fault severities. • This study aims to predict fault locations and fault severities, enabling flexible diag- nostics for fault locations and unseen fault severities.

## 29 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:29:ecb6c329e86d)
2. Experimental Setup and Dataset To collect the multivariate time-series data to serve as input for the proposed network.

## 30 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:30:2539762e64cf)
We constructed the experimental apparatus shown in Figure 1. The experimental setup

## 31 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:31:e1b0c075a275)
consists of a water pump, 13 water pressure sensors, 4 flow sensors, 4 nozzles, a main valve, and 4 valves, each equipped with its own motor for control. The dataset used in the

## 32 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:32:d9aaaff4b403)
proposed network is collected through this system. Figure 2 shows the piping and instru-

## 33 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:33:9da2ed3f5582)
mentation diagram (P&ID) of the experimental setup, indicating the locations of the pump, sensors, nozzles, and valves.

## 34 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:34:2d04cfb565db)
Figure 1. The overall flow of the multi-valve experimental setup includes a pump, 13 pressure sen-

## 35 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:35:2c30ac423b01)
sors, 4 flow sensors, 4 nozzles, 4 motors, 1 main valve, and 4 valves.

## 36 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:36:7deb7d26bb10)
Figure 2. The P&ID of the experimental setup used for dataset collection depicts the locations of the

## 37 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:37:bd03da7106e4)
pumps, valves, nozzles, and sensors in the system. In total, 4 valves were arranged in parallel to enable independent operation. A total of 13 water pressure sensors and 4 flow sensors were utilized.

## 38 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:38:7deb7d26bb10)
Figure 2. The P&ID of the experimental setup used for dataset collection depicts the locations of the

## 39 PDF p. 3: 2. Experimental Setup and Dataset (4db243e4e052a73d:p3:39:bd03da7106e4)
pumps, valves, nozzles, and sensors in the system. In total, 4 valves were arranged in parallel to enable independent operation. A total of 13 water pressure sensors and 4 flow sensors were utilized.

## 40 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:40:75476e34864f)
2.1. Experimental Setup We fabricated an experimental apparatus to emulate a mechanical system regulating

## 41 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:41:bd74bcd77b27)
water flow. Figure 1 shows the fabricated device, and Figure 2 presents its P&ID. The

## 42 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:42:10388c58a6cb)
designed experimental apparatus consists of a water pump (DCP-15000, Jebao, Zhongshan, China) to supply water from a tank to the main pipe, a main valve to regulate water flow in the main pipe, and 4 valves to adjust the water flow when supplied from the main pipe. Each valve is connected to a dedicated nozzle, resulting in a total of 4 nozzles. Water pressure sensors (SS207 series 30 psi 2 bar gauge) are installed at the inlets and outlets of all 4 valves to measure pressure variations during valve operations. To monitor the water flow and pressure supplied to each nozzle, 4 flow sensors (SEN0217, YM-401A) and 5 pressure sensors are distributed along the main pipe. In total, the system incorporates 13 pressure sensors and 4 flow sensors into the sampling data at 100 Hz. Water flows through the main pipe and is distributed to the inlets of the 4 valves arranged in parallel, with each valve independently supplying water to its respective nozzle. While this parallel configuration allows for independent valve control, a malfunction in one valve can affect the water pressure and flow in the entire system. For example, if foreign particles obstruct the first valve, less water is supplied to its outlet, resulting in lower outlet pressure and higher inlet pressure. This disruption propagates to the main pipe, leading to increased water pressure and reduced flow. The experimental setup is designed to observe these variations in water pressure and flow caused by valve operations

## 43 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:43:dcd11493953f)
and to collect datasets for training the proposed network. The operational valves in the system are equipped with motors (Dynamixel AX-18A, Seoul, Republic of Korea) that allow precise control of the opening and closing levels of the ball valves. The ball valves used have an opening range of 0◦ to 90◦, with an inlet and outlet diameter of 10 mm. The motor provides a resolution of approximately 0.3 ◦, enabling precise adjustment of the valve’s opening degree within the 0 ◦ to 90◦ range. When the valve is open (0◦), water Tflows through the outlet, and as the valve closes (approaching

## 44 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:44:a5bcf2cce6aa)
90◦), the water supply gradually decreases. Figure 3 illustrates the operation of a ball valve

## 45 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:45:3a058ce4250f)
controlled by the motor, showing three states: fully open, partially open, and fully closed. By attaching a motor to the top of the ball valve, this setup enables precise monitoring of the valve’s opening degree during experiments and allows for automated operation of the valve.

## 46 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:46:21094af51f49)
Actuators 2025, 14, x FOR PEER REVIEW 4 of 17

## 47 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:47:75476e34864f)
2.1. Experimental Setup We fabricated an experimental apparatus to emulate a mechanical system regulating

## 48 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:48:bd74bcd77b27)
water flow. Figure 1 shows the fabricated device, and Figure 2 presents its P&ID. The

## 49 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:49:13af21b49518)
designed experimental appara tus consists of a water pump (DCP-15000, Jebao, Zhongshan, China) to supply water from a tank to the main pipe, a main valve to regulate water flow in the main pipe, and 4 valves to adjust the water flow when supplied from the main pipe. Each valve is connected to a dedicated nozzle, resulting in a total of 4 noz- zles. Water pressure sensors (SS207 series 30 psi 2 bar gauge) are installed at the inlets and outlets of all 4 valves to measure pressure variations during valve operations. To monitor the water flow and pressure supplied to each nozzle, 4 flow sensors (SEN0217, YM-401A) and 5 pressure sensors are distributed along th e main pipe. In total, the system incorpo- rates 13 pressure sensors and 4 flow sensors into the sampling data at 100 Hz. Water flows through the main pipe and is distributed to the inlets of the 4 valves arranged in parallel, with each valve independently supplying water to its respective noz- zle. While this parallel configuration allows for independent valve control, a malfunction in one valve can a ffect the water pressure and flow in the entire system. For example, if foreign particles obstruct the first valve, less water is supplied to its outlet, resulting in lower outlet pressure and higher inlet pressu re. This disruption propagates to the main pipe, leading to increased water pressure and reduced flow. The experimental setup is

## 50 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:50:c9ef31322aba)
designed to observe these variat ions in water pressure and flow caused by valve opera- tions and to collect datasets for training the proposed network. The operational valves in the system are equipped with motors (Dynamixel AX-18A, Seoul, Republic of Korea) that allow precise control of the opening and closing levels of the ball valves. The ball valves used have an opening range of 0° to 90°, with an inlet and outlet diameter of 10 mm. The motor provides a resolution of approximately 0.3°, enabling precise adjustment of the valve’s opening deg ree within the 0° to 90° range. When the valve is open (0°), water T flows through the outlet, and as the valve closes (approaching

## 51 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:51:5606c140f8fe)
90°), the water supply gradually decreases. Figure 3 illustrates the operation of a ball valve

## 52 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:52:3a058ce4250f)
controlled by the motor, showing three states: fully open, partially open, and fully closed. By attaching a motor to the top of the ball valve, this setup enables precise monitoring of the valve’s opening degree during experiments and allows for automated operation of the valve.

## 53 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:53:ce53619ebbb0)
Figure 3. The images of the experimental setup used for automated valve operation depict the mo-

## 54 PDF p. 4: 2.1. Experimental Setup (4db243e4e052a73d:p4:54:7d923aab6e12)
tor-controlled ball valve in three different states: fully open (0°), partially open (45°), and fully closed (90°).

## 55 PDF p. 4: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p4:55:132578498200)
2.2. Determination of Fault Severity in Valves In general, one of the primary causes of valve fault is scale formation. Scale refers to the deposits that accumulate on the surfaces of pipes or equipment due to factors such as

## 56 PDF p. 4: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p4:56:53a92aae2656)
Figure 3. The images of the experimental setup used for automated valve operation depict the

## 57 PDF p. 4: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p4:57:abbfa83ea16f)
motor-controlled ball valve in three different states: fully open (0◦), partially open (45◦), and fully closed (90◦).

## 58 PDF p. 4: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p4:58:837421f85b05)
2.2. Determination of Fault Severity in Valves In general, one of the primary causes of valve fault is scale formation. Scale refers to the deposits that accumulate on the surfaces of pipes or equipment due to factors such as pressure conditions, acidity, or mechanical friction. Scaling can significantly impact both the operation of valves and the flow of fluids [35–37]. Changes in water pressure within a

## 59 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:59:30002c18c023)
pipe directly affect its condition. When scale deposits accumulate inside a pipe, they reduce the pipe’s internal diameter, leading to pressure variations within the pipe [38,39]. Valve faults were simulated by inserting foreign objects into the outlet tube to mimic scale formation. By varying the size of the foreign objects, different fault severities were implemented, enabling the reproduction of various fault levels. For a normal valve, water flows smoothly when the valve is open. However, in a faulty valve where the outlet is blocked by foreign objects, water flow is obstructed even when the valve remains open, resulting in a mismatch between the valve’s operation and the actual water flow. Through this approach, we simulated valve fault conditions. In this experiment, a significant pressure drop was observed at the valve outlet where a foreign object was inserted, resulting in an internal diameter of 3.0 mm. This was defined as the onset of fault, as pressure reduction in laminar flow due to the decrease in internal diameter was quantitatively analyzed using Equation (1) [40]:

## 60 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:60:21355edf3bb1)
∆p = 32μl

## 61 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:61:04738c8f7172)
D2 V (1)

## 62 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:62:3afd3d0d957b)
where μ is the dynamic viscosity coefficient and l is the length of the tube. D represents the

## 63 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:63:f3094ff831f4)
diameter of the tube, and V represents the velocity of the fluid. Additionally, a secondary fault point was defined at an internal diameter of 1.5 mm, which is the midpoint between the fully blocked tube (0.0 mm) and the initial fault point (3.0 mm). Thus, four fault scenarios were considered in this experiment, with internal diam-

## 64 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:64:fcbf6782d130)
eters of 7.0 mm (normal state), 3.0 mm (initial fault), 1.5 mm (secondary fault), and 0.0 mm

## 65 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:65:69abb06de9e7)
(complete fault). These were classified as 1, 2, 3, and 4, respectively. This classification was

## 66 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:66:c10c153d8b36)
normalized and rounded to represent fault stages on a scale from 0 to 1.

## 67 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:67:dab818b6e1f2)
Figure 4 visually shows the normal valves and the valves corresponding to each fault

## 68 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:68:e1b8754a1cef)
severity used in the experiment. Additionally, to test the fault diagnosis performance for fault severities not included during the training phase, a validation valve with an internal diameter of 2.25 mm (midway between 1.5 and 3.0 mm) was generated.

## 69 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:69:14a0c320817e)
Actuators 2025, 14, x FOR PEER REVIEW 5 of 17

## 70 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:70:9fa493110f05)
pressure conditions, acidity, or mechanical friction. Scaling can signi ficantly impact both the operation of valves and the flow of fluids [35–37]. Changes in water pressure within a pipe directly affect its condition. When scale deposit s accumulate inside a pipe, they re- duce the pipe’s internal diameter, leading to pressure variations within the pipe [38,39]. Valve faults were simulated by inserting foreign objects into the outlet tube to mimic scale formation. By varying the size of the foreign objects, di fferent fault severities were implemented, enabling the reproduction of various fault levels. For a normal valve, water flows smoothly when the valve is open. However, in a faulty valve where the outlet is blocked by foreign objects, water flow is obstructed even when the valve remains open, resulting in a mismatch between the valve’s operation and the actual water flow. Through this approach, we simulated valve fault conditions. In this experiment, a significant pressure drop was observed at the valve outlet where a foreign object was inserted, resulting in an internal diameter of 3.0 mm. This was defined as the onset of fault, as pressure reduction in laminar flow due to the decrease in internal diameter was quantitatively analyzed using Equation (1) [40]:

## 71 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:71:e2d0300e4c91)
∆p ൌ 32μl

## 72 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:72:2fb2022d280a)
Dଶ V (1)

## 73 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:73:678d5dba20bc)
where μ is the dynamic viscosity coe fficient and l is the length of the tube. D repre-

## 74 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:74:92129385537d)
sents the diameter of the tube, and V represents the velocity of the fluid. Additionally, a secondary fault point was defined at an internal diameter of 1.5 mm, which is the midpoint between the fully blocked tube (0.0 mm) and the initial fault point (3.0 mm). Thus, four fault scenarios were considered in this experiment, with internal di-

## 75 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:75:ee241153b15d)
ameters of 7.0 mm (normal state), 3.0 mm (initial fault), 1.5 mm (secondary fault), and 0.0

## 76 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:76:d4783fe47dd7)
mm (complete fault). These were classified as 1, 2, 3, and 4, respectively. This classification

## 77 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:77:cccebf1ad3ae)
was normalized and rounded to represent fault stages on a scale from 0 to 1.

## 78 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:78:dab818b6e1f2)
Figure 4 visually shows the normal valves and the valves corresponding to each fault

## 79 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:79:e1b8754a1cef)
severity used in the experiment. Additionally, to test the fault diagnosis performance for fault severities not included during the training phase, a validation valve with an internal diameter of 2.25 mm (midway between 1.5 and 3.0 mm) was generated.

## 80 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:80:4560672d0443)
Figure 4. Illustration of fault severity corresponding to the size of foreign substances inserted into

## 81 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:81:43581ac5b0a2)
the valve outlet tubes. In the experiment, fault severity was represented based on the size of foreign substances inserted into the tubes connected to the valve outlets: ( a) represents the normal valve state, while (b–e) represent various faulty states. Furthermore, to further validate the generalization performance of the proposed net- work, linear interpolation was applied between (a) and (b), (b) and (c), (c) and (d), and (d)

## 82 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:82:eaf445a77892)
and (e). Fault severities of 0.1, 0.2, 0.4, 0.6, 0.8, and 0.9 were assigned, and the interpolated

## 83 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:83:4f420d8f2795)
valves were included in the validation dataset (refer to Table 1).

## 84 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:84:4560672d0443)
Figure 4. Illustration of fault severity corresponding to the size of foreign substances inserted into

## 85 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:85:69fb670512b5)
the valve outlet tubes. In the experiment, fault severity was represented based on the size of foreign substances inserted into the tubes connected to the valve outlets: ( a) represents the normal valve state, while (b–e) represent various faulty states. Furthermore, to further validate the generalization performance of the proposed network, linear interpolation was applied between (a) and (b), (b) and (c), (c) and (d),

## 86 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:86:17d8a6773a84)
and (d) and (e). Fault severities of 0.1, 0.2, 0.4, 0.6, 0.8, and 0.9 were assigned, and the

## 87 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:87:2d9dc2accb29)
interpolated valves were included in the validation dataset (refer to Table 1).

## 88 PDF p. 5: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p5:88:5678ca95b41e)
In this manner, although linear interpolation was applied between each reference valve, the resulting relationship between fault severity and the valve’s internal diameter ultimately shows a nonlinear trend. This is because the pressure drop equation (Equation (1)) is not

## 89 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:89:3b8e5b812441)
linear with respect to the valve’s internal diameter. Table 1 provides an explanation of the

## 90 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:90:2db7d03fcfc0)
fault severity and the corresponding valve outlet diameter for each valve.

## 91 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:91:a75e2d25883c)
Table 1. Fault severity corresponding to the internal diameter of the valve.

## 92 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:92:cdfd5cb21b3d)
Fault Severity Internal Diameter (mm) 0.0 7.0 0.1 5.67 0.2 4.33 0.3 3.0 0.4 2.63 0.5 2.25 0.6 1.88 0.7 1.5 0.8 1.0 0.9 0.5 1.0 0.0

## 93 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:93:a66abf3c64ea)
Figure 5 presents examples of datasets obtained from the experiment, illustrating

## 94 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:94:694b6aa84d28)
changes in sensor values corresponding to the operation of valve 1. In the case of a normal valve, sensor values show a tendency to increase or decrease depending on the valve’s operation. However, when a foreign object is inserted into the outlet, causing the valve to become completely faulty, the outlet is entirely blocked regardless of the valve’s operation. Consequently, no significant changes in sensor values are observed. By analyzing the changes in sensor values when foreign substances are present in the valve outlet, it is possible to determine the fault severity and location of the valve.

## 95 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:95:403b0259ea30)
Actuators 2025, 14, x FOR PEER REVIEW 6 of 17

## 96 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:96:a75e2d25883c)
Table 1. Fault severity corresponding to the internal diameter of the valve.

## 97 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:97:96068a6df9cd)
Fault Severity Internal Diameter (mm) 0.0 7.0 0.1 5.67 0.2 4.33 0.3 3.0 0.4 2.63 0.5 2.25 0.6 1.88 0.7 1.5 0.8 1.0 0.9 0.5 1.0 0.0 In this manner, although linear interpolation was applied between each reference valve, the resulting relationship between faul t severity and the valve’s internal diameter ultimately shows a nonlinear trend. This is because the pressure drop equation (Equation

## 98 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:98:c672b465fbf8)
(1)) is not linear with respect to the valve’s internal diameter. Table 1 provides an expla-

## 99 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:99:916a82652954)
nation of the fault severity and the corresponding valve outlet diameter for each valve.

## 100 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:100:a66abf3c64ea)
Figure 5 presents examples of datasets obtained from the experiment, illustrating

## 101 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:101:5678fb2d5866)
changes in sensor values corresponding to the operation of valve 1. In the case of a normal valve, sensor values show a tendency to in crease or decrease depending on the valve’s operation. However, when a foreign object is inserted into the outlet, causing the valve to become completely faulty, the outlet is entirely blocked regardless of the valve’s operation. Consequently, no signi ficant changes in sensor values are observed. By analyzing the changes in sensor values when foreign substances are present in the valve outlet, it is pos- sible to determine the fault severity and location of the valve.

## 102 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:102:8e753ab5c8c2)
Figure 5. Examples of datasets collected through experiments. The sensor data corresponding to the

## 103 PDF p. 6: 2.2. Determination of Fault Severity in Valves (4db243e4e052a73d:p6:103:3f7d147d39d5)
operation of the normal valve and the faulty valve were compared.

## 104 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:104:45838a04da05)
2.3. Dataset In the experimental setup developed herein, the changes in water pressure and flow rate were recorded based on the opening and closing of the 4 valves. Data were collected to compare sensor readings from the multi-valve operating system under normal valve conditions with those under fault conditions. When collecting data, the motors attached to the valves were manipulated to operate in increments of approximately 6◦. To ensure clarity during training, data samples corresponding to fully open or fully closed valve states were excluded. The valve operation sequence began from an open state (23◦), proceeded to a closed state (64◦), and then returned to the open state (23◦). Such valve operations are divided into three categories: one valve operation, two valve operations, and three valve operations,

## 105 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:105:c41dfe21f803)
out of the four valves. Table 2 presents the valve numbers corresponding to the number of

## 106 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:106:ba70ffca1193)
operating valves, and data were collected for each scenario listed in Table 1.

## 107 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:107:f2ae7d4e1b52)
Table 2. Number of valve operation cases.

## 108 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:108:420eda3ce85b)
Number of Operating Valves Case (Valve Number)

## 109 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:109:da3c5e5be678)
1 4 cases: (1), (2), (3), and (4)

## 110 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:110:fe174432dd8f)
2 6 cases: (1, 2), (1, 3), (1, 4), (2, 3), (2, 4), and (3, 4)

## 111 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:111:8e12dcc03d1a)
3 4 cases: (1,2,3), (1,2,4), (1,3,4), and (2,3,4)

## 112 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:112:18795fd1cd0d)
For the non-operational valves, seven states were defined: 23◦, 29◦, 35◦, 41◦, 47◦, 53◦,

## 113 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:113:28e15df6a968)
and 59◦. Unlike the operating valves, non-operating valves do not undergo the process of opening and closing. Instead, they remain static at a defined angle throughout the

## 114 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:114:7eb76621eafc)
data collection process. Table 3 shows the dataset configuration used in the training and

## 115 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:115:ce385e63129e)
testing processes. Data collection was conducted following the aforementioned methods

## 116 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:116:114b1cff95ad)
and Table 3. During this process, it was assumed that only one of the four valves was in a

## 117 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:117:8de07a2476fc)
fault state.

## 118 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:118:b1249e7b57ae)
Table 3. Configuration of the dataset.

## 119 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:119:b70bc1e37b4a)
Fault Severity Number of Operating Valves Non-Operating Valve Angle

## 120 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:120:089771cc0ddc)
Training dataset 0.0, 0.3, 0.7, 1.0 1, 2, 3 23 ◦, 35◦, 41◦, 47◦, 59◦

## 121 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:121:4101d6d90644)
Testing dataset 0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6,

## 122 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:122:4a2a26f34e64)
0.7, 0.8, 0.9, 1.0 1, 2, 3 29 ◦, 53◦

## 123 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:123:823ae498caee)
To further ensure the distinctiveness of the training and testing datasets, the starting angle of the non-operating valve was intentionally set differently between the two datasets.

## 124 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:124:aad7f40ace75)
In the training dataset, the non-operating valve angles were limited to 23◦, 35◦, 41◦, 47◦,

## 125 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:125:eca58f68921c)
and 59◦, while in the testing dataset, the angles included 29◦ and 53◦. This distinction was implemented to evaluate the network’s ability to generalize to conditions not explicitly seen during training.

## 126 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:126:c54c7d2b5ff2)
Through this procedure, 1,345,000 training data samples and 1,697,400 testing data

## 127 PDF p. 7: 2.3. Dataset (4db243e4e052a73d:p7:127:c79d8278f227)
samples were obtained. These data samples were used as inputs for the network, with each sample consisting of motor rotation values representing the opening and closing states of the 4 valves and readings from 17 sensors. The data were collected at a frequency of 100 Hz, with each sample representing a 1 s sequence of collected data. Thus, each data sample has a shape of (100, 21).

## 128 PDF p. 8: 3. Methods (4db243e4e052a73d:p8:128:50e4f4cd7f3f)
3. Methods

## 129 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:129:5a33be16816d)
3.1. Training Model Based on 1D CNN The 1D CNN model exhibits excellent performance in handling one-dimensional data such as audio, text, and time-series data. When compared to other neural networks, the 1D CNN has demonstrated superior performance in classification and regression tasks [41–46]. Based on this 1D CNN model, a network was designed to predict valve fault locations

## 130 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:130:80650f160501)
and fault severities using sensor data and valve state data. Figure 6 and Table 4 provide a

## 131 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:131:63e52221a0bc)
detailed illustration of the proposed network’s structure.

## 132 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:132:e0b21096e5ae)
Actuators 2025, 14, x FOR PEER REVIEW 8 of 17

## 133 PDF p. 8: 3. Methods (4db243e4e052a73d:p8:133:50e4f4cd7f3f)
3. Methods

## 134 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:134:f2bfd44c5ae3)
3.1. Training Model Based on 1D CNN The 1D CNN model exhibits excellent performance in handling one-dimensional data such as audio, text, and time-series data. When compared to other neural networks, the 1D CNN has demonstrated superior performance in classification and regression tasks [41–46]. Based on this 1D CNN model, a ne twork was designed to predict valve fault lo-

## 135 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:135:ba64474f27d0)
cations and fault severities using sensor data and valve state data. Figure 6 and Table 4

## 136 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:136:93d17e93b1db)
provide a detailed illustration of the proposed network’s structure.

## 137 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:137:0362182b4b36)
Figure 6. The proposed architecture for diagnosing faul ts in a multi-valve system using multiple

## 138 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:138:1008a5b05524)
sensors consists of 4 one-dimensional convolutional blocks and 3 fully connected layers. The input

## 139 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:139:e264c1d3b9d4)
has a shape of T × 21, where T represents 100 samp les (1 s). The 21 dimensions consist of 13 water

## 140 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:140:5ad3aec9d8a4)
pressure sensor values, 4 water flow sensor values, and 4 valve state information.

## 141 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:141:87f41905f74c)
Table 4. Proposed network configuration.

## 142 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:142:e4f0418995f4)
Layer Name Layer Description Input 21 × 100 Sensor and motor (valve) angle values over 100 time steps Convolution 1, Pooling 1 Convolution filters 3, Stride 1, Padding 1, Number of filters 512, Batch normalization, ReLU, Max pooling 2, Strides 2 Convolution 2, Pooling 2 Convolution filters 3, Stride 1, Padding 1, Number of filters 1024, Batch normalization, ReLU, Max pooling 2, Strides 2 Convolution 3, Pooling 3 Convolution filters 3, Stride 1, Padding 1, Number of filters 2048, Batch normalization, ReLU, Max pooling 2, Strides 2 Convolution 4, Pooling 4 Convolution filters 3, Stride 1, Padding 1, Number of filters 4096, Batch normalization, ReLU, Average pooling 2, Strides 2 Fully Connected

## 143 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:143:0a03a5e04871)
Input = 24,576, Output = 2048.

## 144 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:144:57a713664fba)
Batch normalization, Tanh,

## 145 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:145:a8db324cbbbb)
Input = 2048, Output = 1024,

## 146 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:146:57a713664fba)
Batch normalization, Tanh,

## 147 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:147:9323d6fd7a2b)
Input = 1024, Output = 4,

## 148 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:148:395862c75dfd)
Batch normalization, ReLU

## 149 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:149:d0670027858f)
Figure 6. The proposed architecture for diagnosing faults in a multi-valve system using multiple

## 150 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:150:1008a5b05524)
sensors consists of 4 one-dimensional convolutional blocks and 3 fully connected layers. The input

## 151 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:151:100bfbd296a3)
has a shape of T × 21, where T represents 100 samples (1 s). The 21 dimensions consist of 13 water

## 152 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:152:5ad3aec9d8a4)
pressure sensor values, 4 water flow sensor values, and 4 valve state information.

## 153 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:153:87f41905f74c)
Table 4. Proposed network configuration.

## 154 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:154:e4f0418995f4)
Layer Name Layer Description Input 21 × 100 Sensor and motor (valve) angle values over 100 time steps Convolution 1, Pooling 1 Convolution filters 3, Stride 1, Padding 1, Number of filters 512, Batch normalization, ReLU, Max pooling 2, Strides 2 Convolution 2, Pooling 2 Convolution filters 3, Stride 1, Padding 1, Number of filters 1024, Batch normalization, ReLU, Max pooling 2, Strides 2 Convolution 3, Pooling 3 Convolution filters 3, Stride 1, Padding 1, Number of filters 2048, Batch normalization, ReLU, Max pooling 2, Strides 2 Convolution 4, Pooling 4 Convolution filters 3, Stride 1, Padding 1, Number of filters 4096, Batch normalization, ReLU, Average pooling 2, Strides 2 Fully Connected

## 155 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:155:0a03a5e04871)
Input = 24,576, Output = 2048.

## 156 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:156:57a713664fba)
Batch normalization, Tanh,

## 157 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:157:a8db324cbbbb)
Input = 2048, Output = 1024,

## 158 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:158:57a713664fba)
Batch normalization, Tanh,

## 159 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:159:9323d6fd7a2b)
Input = 1024, Output = 4,

## 160 PDF p. 8: 3.1. Training Model Based on 1D CNN (4db243e4e052a73d:p8:160:395862c75dfd)
Batch normalization, ReLU

## 161 PDF p. 9: 3.1.1. Composition of Input and Output Data (4db243e4e052a73d:p9:161:dc676eee5770)
3.1.1. Composition of Input and Output Data The input data consist of time-series data reflecting the state of the valve system and are defined as follows:

## 162 PDF p. 9: 3.1.1. Composition of Input and Output Data (4db243e4e052a73d:p9:162:90232b6d4e36)
X = {xi,t|i ∈ {1, 2, . . . ,N + M}, t ∈ {1, 2, . . . ,T}} (2)

## 163 PDF p. 9: 3.1.1. Composition of Input and Output Data (4db243e4e052a73d:p9:163:309f93432834)
where N represents the number of sensor values, which is 17, andM denotes the number of valve state values, which is 4. T indicates the sample length for each variable, which is 100. xi,t indicates the value of the i-th input (sensor or valve state value) at the t-th time step.

## 164 PDF p. 9: 3.1.1. Composition of Input and Output Data (4db243e4e052a73d:p9:164:4e2129a0ff52)
Therefore, the input data consist of a total of N + M = 21 variables, all processed as time-

## 165 PDF p. 9: 3.1.1. Composition of Input and Output Data (4db243e4e052a73d:p9:165:5f367adfb270)
series data collected at 100 Hz. Since sensor data were collected at 100 Hz, each variable contains 100 data points for every second. Combining the data points from all variables over a 1 s interval results in a single data sample comprising a total of 2100 data points. These data samples are randomly shuffled and directly used as inputs to the network without any additional preprocessing or filtering, effectively minimizing the time and cost associated with data preprocessing [47,48]. The input data are processed through the proposed network to generate outputs that simultaneously predict the fault location and fault severities of the valves. The output values are defined as follows:

## 166 PDF p. 9: 3.1.1. Composition of Input and Output Data (4db243e4e052a73d:p9:166:554efdac787c)
ˆY = { ˆy1, ˆy2, ˆy3, ˆy4} (3)

## 167 PDF p. 9: 3.1.1. Composition of Input and Output Data (4db243e4e052a73d:p9:167:9d25ba12e43c)
where ˆyi represents the fault severity of the i-th valve, defined as a value between 0 and 1, thereby simultaneously indicating the fault location and the fault severity of each valve.

## 168 PDF p. 9: 3.1.2. Network Composition (4db243e4e052a73d:p9:168:7471ddb6812f)
3.1.2. Network Composition The proposed network consists of four 1D convolution (1D Conv) blocks and three fully connected (FC) layers, designed to effectively learn the temporal features of the data

## 169 PDF p. 9: 3.1.2. Network Composition (4db243e4e052a73d:p9:169:ebdef344a20a)
for valve fault diagnosis. Each 1D Conv block has 512, 1024, 2048, and 4096 channels,

## 170 PDF p. 9: 3.1.2. Network Composition (4db243e4e052a73d:p9:170:700aa4984faf)
respectively, and extracts key features through each layer, followed by max pooling to reduce the data size [49,50]. The max pooling layer efficiently compressed the data while retaining important features and is defined as follows: sl

## 171 PDF p. 9: 3.1.2. Network Composition (4db243e4e052a73d:p9:171:4e1ccd172299)
k[j] = max

## 172 PDF p. 9: 3.1.2. Network Composition (4db243e4e052a73d:p9:172:fd58dc94609a)
n yl k[(j − 1)·ss + 1], . . . ,yl k[j·ss] o (4) where ss represents the size of the pooling window, and sl k[j] is the output value of the j-th pooling window. Before transitioning from the final 1D Conv block to the FC layers, average pooling is applied to summarize the average information of the entire dataset. The average pooling operation is defined as follows: sl

## 173 PDF p. 9: 3.1.2. Network Composition (4db243e4e052a73d:p9:173:c1818ffe7dfe)
k[j] = 1

## 174 PDF p. 9: 3.1.2. Network Composition (4db243e4e052a73d:p9:174:d654b8c176f1)
ss j·ss

## 175 PDF p. 9: 3.1.2. Network Composition (4db243e4e052a73d:p9:175:be27c7179a61)
∑

## 176 PDF p. 9: 3.1.2. Network Composition (4db243e4e052a73d:p9:176:0bf016b5e283)
m=(j−1)·ss+1

## 177 PDF p. 9: 3.1.2. Network Composition (4db243e4e052a73d:p9:177:c4efe2d8fb9c)
yl k[m] (5) where sl k[j] represents the average value of the j-th pooling window. These pooling opera- tions reduce the spatial size of the data while passing key features to subsequent layers without loss [51]. In each layer of the 1D CNN [52], weights wl−1 ik and bias bl k are learned based on the input data to extract features reflecting the state of the valve system. The k-th input value in the l-th layer is calculated as follows:

## 178 PDF p. 10: 3.1.2. Network Composition (4db243e4e052a73d:p10:178:525a6f3c9ded)
xl

## 179 PDF p. 10: 3.1.2. Network Composition (4db243e4e052a73d:p10:179:3c973741d547)
k = bl

## 180 PDF p. 10: 3.1.2. Network Composition (4db243e4e052a73d:p10:180:c770cd933b8e)
k + C(l−1)

## 181 PDF p. 10: 3.1.2. Network Composition (4db243e4e052a73d:p10:181:be27c7179a61)
∑

## 182 PDF p. 10: 3.1.2. Network Composition (4db243e4e052a73d:p10:182:3762bf925b6f)
i=1

## 183 PDF p. 10: 3.1.2. Network Composition (4db243e4e052a73d:p10:183:66f45fa468e7)
conv1D wl−1 ik , sl−1 i , P (6) where C(l−1) is the number of channels in the previous layer,P represents the zero-padding value, and conv1D denotes the 1D convolution operations. The intermediate output value is calculated by applying the activation function f (·) as follows: yl

## 184 PDF p. 10: 3.1.2. Network Composition (4db243e4e052a73d:p10:184:cea53f3b3885)
k = f

## 185 PDF p. 10: 3.1.2. Network Composition (4db243e4e052a73d:p10:185:f9ce9ade82ac)
xl k (7) This network learns the nonlinear relationships in valve system data through this feature extraction process, enabling accurate fault diagnosis and fault severity assessment.

## 186 PDF p. 10: 3.1.3. Training Process (4db243e4e052a73d:p10:186:d5bd92677e7c)
3.1.3. Training Process The proposed network uses mean squared error (MSE) as the loss function to enhance the accuracy of fault severity predictions. The loss function is defined as follows:

## 187 PDF p. 10: 3.1.3. Training Process (4db243e4e052a73d:p10:187:f90c2e2a30b6)
LMSE = 1

## 188 PDF p. 10: 3.1.3. Training Process (4db243e4e052a73d:p10:188:2d25d265420b)
n n

## 189 PDF p. 10: 3.1.3. Training Process (4db243e4e052a73d:p10:189:be27c7179a61)
∑

## 190 PDF p. 10: 3.1.3. Training Process (4db243e4e052a73d:p10:190:3762bf925b6f)
i=1

## 191 PDF p. 10: 3.1.3. Training Process (4db243e4e052a73d:p10:191:1e567c9dfea1)
(yi − ˆyi)2 (8) where n is the total number of training data samples,yi represents the actual fault severity of the valve, and ˆyi denotes the predicted fault severity of the valve. Through this loss function, the proposed network is trained to improve the accuracy of fault severity predictions for the valves. The deep learning approaches were trained using an Adam optimizer with a 0.0001 initial learning rate and with the MSE loss used as a loss function. Models were trained with batch sizes of 256 and up to 50 epochs on an RTX 3090 Ti GPU. The training time for this network was approximately 44 min per epoch, resulting in a total training time of approximately 37 h for 50 epochs. Additionally, the network’s average inference time is found to be 0.75 ms.

## 192 PDF p. 10: 3.2. Testing with Trained and Unseen Severities of Valve Faults (4db243e4e052a73d:p10:192:fa1be0a701de)
3.2. Testing with Trained and Unseen Severities of Valve Faults This section validates the performance of the trained 1D CNN model. The test data include not only the fault severities used during training but also the ‘unseen’ fault sever-

## 193 PDF p. 10: 3.2. Testing with Trained and Unseen Severities of Valve Faults (4db243e4e052a73d:p10:193:4b921ccca887)
ities of 0.1, 0.2, 0.4, 0.5, 0.6, 0.8, and 0.9, as shown in Figure 4 and Tables 1 and 3. This

## 194 PDF p. 10: 3.2. Testing with Trained and Unseen Severities of Valve Faults (4db243e4e052a73d:p10:194:458847150c19)
evaluation determines whether the trained network can successfully predict unseen fault severities in a multi-valve system. The results provide a critical indicator of whether the trained network demonstrates generalized performance in a multi-valve operating system.

## 195 PDF p. 10: 4. Experimental Results and Discussion (4db243e4e052a73d:p10:195:c0e82a96256e)
4. Experimental Results and Discussion To quantify the results of the analysis, the evaluation metrics of mean absolute error (MAE) and root mean squared error (RMSE) were utilized as follows:

## 196 PDF p. 10: 4. Experimental Results and Discussion (4db243e4e052a73d:p10:196:e852d6b73c8d)
MAE = 1

## 197 PDF p. 10: 4. Experimental Results and Discussion (4db243e4e052a73d:p10:197:2d25d265420b)
n n

## 198 PDF p. 10: 4. Experimental Results and Discussion (4db243e4e052a73d:p10:198:be27c7179a61)
∑

## 199 PDF p. 10: 4. Experimental Results and Discussion (4db243e4e052a73d:p10:199:3762bf925b6f)
i=1

## 200 PDF p. 10: 4. Experimental Results and Discussion (4db243e4e052a73d:p10:200:20f3142e4e05)
|yi − ˆyi| (9)

## 201 PDF p. 10: 4. Experimental Results and Discussion (4db243e4e052a73d:p10:201:c5289ecf8fac)
RMSE =

## 202 PDF p. 10: 4. Experimental Results and Discussion (4db243e4e052a73d:p10:202:33cbdba60044)
s 1 n n

## 203 PDF p. 10: 4. Experimental Results and Discussion (4db243e4e052a73d:p10:203:be27c7179a61)
∑

## 204 PDF p. 10: 4. Experimental Results and Discussion (4db243e4e052a73d:p10:204:3762bf925b6f)
i=1

## 205 PDF p. 10: 4. Experimental Results and Discussion (4db243e4e052a73d:p10:205:cf1f2b1bc476)
(yi − ˆyi)2 (10) The performance of the proposed method was evaluated by quantifying the difference between the predicted and ground truth fault severities. Additionally, since this involves

## 206 PDF p. 11: 4. Experimental Results and Discussion (4db243e4e052a73d:p11:206:76de6c5af9f7)
comparing the difference between the actual and predicted values, the smaller these values, the more accurate the predictions of the valve fault severities.

## 207 PDF p. 11: 4. Experimental Results and Discussion (4db243e4e052a73d:p11:207:ab11e077b146)
Table 5 represents the average MAE and RMSE that were calculated by summing up

## 208 PDF p. 11: 4. Experimental Results and Discussion (4db243e4e052a73d:p11:208:e8feba5b0e6d)
the individual MAE and RMSE values of the four valves and then taking the average. This refers to the difference between the actual fault severity of the valve and the predicted fault severity, where a smaller difference indicates a higher similarity between the predicted value and the ground truth value.

## 209 PDF p. 11: 4. Experimental Results and Discussion (4db243e4e052a73d:p11:209:f1b7c6ef8722)
Table 5. Comparison of results for fault severities included in the training dataset, ‘unseen’ fault

## 210 PDF p. 11: 4. Experimental Results and Discussion (4db243e4e052a73d:p11:210:80a0a849c3cc)
severities, and the whole dataset. MAE RMSE Whole case 0.0306 0.0629 Only severities used during training 0.0024 0.0059 Only severities used during testing 0.0467 0.0954 Using the proposed network, the fault severity for each valve is predicted, after which the MAE and RMSE are calculated by comparing the predicted values with the ground truth values for each valve. The four individual results are summed and averaged to present the overall result. The ‘Whole case’ row includes not only observed fault severities during training but also cases that were not observed or ‘unseen’ during training. The results show an MAE of 0.0306 and an RMSE of 0.0629. The ‘Only severities used during training’ row displays

## 211 PDF p. 11: 4. Experimental Results and Discussion (4db243e4e052a73d:p11:211:bc2cef2be1ff)
results for testing only the valve fault severities in Figure 4a,b,d,e that were trained as

## 212 PDF p. 11: 4. Experimental Results and Discussion (4db243e4e052a73d:p11:212:43756158fccc)
faults. These fault severities, included in the training data, exhibit the highest accuracy with an MAE of 0.0024 and an RMSE of 0.0059. The ‘Only severities used during testing’ row represents results when testing only ‘unseen’ fault severities that were not used during training. Although achieving lower accuracy than the trained fault severities, it still demonstrates significant results with an MAE of 0.0467 and an RMSE of 0.0954. These outcomes indicate that the proposed method effectively diagnoses valve faults, including those not encountered during the training process. This achievement is attributed to the construction of a valve fault diagnosis model that outputs a continuous fault severity ranging from 0 to 1, instead of identifying specific severities of valve faults. By utilizing fault severities rather than simple fault classification, this approach enables the characterization of the severity of each valve’s malfunction.

## 213 PDF p. 11: 4. Experimental Results and Discussion (4db243e4e052a73d:p11:213:84a713dc32d7)
Figure 7 illustrates a bar graph showing the mean and standard deviation of the

## 214 PDF p. 11: 4. Experimental Results and Discussion (4db243e4e052a73d:p11:214:303e696083e3)
differences between predicted and actual valve fault severities. The bar length represents the average value, with the average difference consistently below 0.040, indicating a high level of accuracy as the values were close to 0. The black error bars in this graph represent the standard deviation around the mean value. Since the results did not follow a Gaussian distribution, the standard deviation was computed based on the mean. The bars above the mean point indicate the standard deviation values beyond the mean, while the bars below the mean point represent the standard deviation values below the mean.

## 215 PDF p. 11: 4. Experimental Results and Discussion (4db243e4e052a73d:p11:215:6ee723274528)
As shown in Figure 7, among the four valves, valve 1 has the least error. This is due

## 216 PDF p. 11: 4. Experimental Results and Discussion (4db243e4e052a73d:p11:216:1f943c431cba)
to the experimental setup where water is supplied through a single main pipe using one pump. The operation of the valves at the front directly influences the pressure and flow of water supplied to the valves at the back. For instance, when valve 1 is closed, water does not flow through the nozzle, thus causing an overall increase in pressure within the pipe behind valve 1. Consequently, in situations where multiple valves are operating in a complex manner, the opening and closing of the valves leads to intricate changes

## 217 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:217:111e36ecdaa7)
in pressure and flow. This complexity introduces confusion, introducing challenges in accurately predicting fault severity for valves farther downstream. Furthermore, during the assembly of the experimental apparatus, the main pipe experienced diameter changes due to the connector used to attach the flow sensor. As the flow decreases toward the end of the main pipe, two fault severities of flow sensors were used considering their measurement range. Due to the flow sensor between valve 1 and valve 2, the flow sensor before valve 1 changes. At this time, the sudden change in the pipe’s diameter would have altered the water flow, causing confusion in accurately predicting the fault.

## 218 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:218:d7877c10277c)
Actuators 2025, 14, x FOR PEER REVIEW 11 of 17

## 219 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:219:bb06ef4abb0f)
fault severity, where a smaller di fference indicates a higher similarity between the pre- dicted value and the ground truth value.

## 220 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:220:da080aa94f39)
Table 5. Comparison of results for fault severities included in the trai ning dataset, ‘unseen’ fault

## 221 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:221:9f25408be3e0)
severities, and the whole dataset. MAE RMSE Whole case 0.0306 0.0629 Only severities used during training 0.0024 0.0059 Only severities used during testing 0.0467 0.0954 Using the proposed network, the fault seve rity for each valve is predicted, after which the MAE and RMSE are calculated by comparing the predicted values with the ground truth values for each valve. The four individual results are summed and averaged to present the overall result. The ‘Whole case’ row includes not only observed fault severities during training but also cases that were not observed or ‘unseen’ during training. The results show an MAE of 0.0306 and an RMSE of 0.0629. The ‘Only severities used during training’ row displays

## 222 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:222:bc2cef2be1ff)
results for testing only the valve fault severities in Figure 4a,b,d,e that were trained as

## 223 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:223:d8003a31ae7a)
faults. These fault severities, included in the training data, exhibit the highest accuracy with an MAE of 0.0024 and an RMSE of 0.0059. The ‘Only severities used during testing’ row represents results when testing only ‘unseen’ fault severities that were not used during training. Although achieving lower accuracy than the trained fault severities, it still demonstrates signi ficant results with an MAE of 0.0467 and an RMSE of 0.0954. These outcomes indicate that the proposed method effectively diagnoses valve faults, including those not encountered during the training process. This achievement is attributed to the construction of a valve fault diagnosis model that outputs a continuous fault severity ranging from 0 to 1, instead of identifying specific severities of valve faults. By utilizing fault severities rather than simple fault classification, this approach enables the characterization of the severity of each valve’s malfunction.

## 224 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:224:8f53c9b382e6)
Figure 7 illustrates a bar graph showing the mean and standard deviation of the dif-

## 225 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:225:e2f7ac3448d4)
ferences between predicted and actual valve fault severities. The bar length represents the average value, with the average difference consistently below 0.040, indicating a high level of accuracy as the values were close to 0. The black error bars in this graph represent the standard deviation around the mean value. Since the results did not follow a Gaussian distribution, the standard deviation was computed based on the mean. The bars above the mean point indicate the standard deviation values beyond the mean, while the bars below the mean point represent the standard deviation values below the mean.

## 226 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:226:cc700d9dfe18)
Figure 7. Bar graph of the mean difference between the predicted and actual fault severity and the

## 227 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:227:6363739a89b9)
standard deviation of these differences. The length of the bars represents the mean error, while the black error bars represent the standard deviation relative to the mean value. To demonstrate the superior performance of the proposed network (1D Conv blocks + FC layers) over other networks, we set FC layers, recurrent neural network (RNN), renowned for its excellent performance in time-series data analysis, and its more advanced model, long short-term memory (LSTM) [53], as comparison networks. Additionally, we also included the simple regression models, support vector machine (SVM), and random

## 228 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:228:42ab1cb40ed1)
forest (RF), in the comparison group. The results can be seen in Table 6. The comparison

## 229 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:229:804545192bfc)
results include not only the fault severities of valves used during the training but also those used only in the test process. The proposed network showed the best results with an MAE of 0.0306 and RMSE of 0.0629. The LSTM model showed the next best performance after the proposed network with an MAE of 0.0434 and an RMSE of 0.0909, while the RNN showed a performance of an MAE of 0.0807 and an RMSE of 0.1176. The FC layer showed the lowest result among the deep learning comparison groups with an MAE of 0.1171 and an RMSE of 0.2560. The SVM showed an MAE of 0.2447 and RMSE of 0.3550, and the RF showed results of MAE of 0.2145 and RMSE of 0.3877, indicating lower accuracy than the deep learning networks.

## 230 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:230:90a4a9eabd9e)
Table 6. Comparison of the MAE and RMSE of the proposed network and other networks in all test

## 231 PDF p. 12: 4. Experimental Results and Discussion (4db243e4e052a73d:p12:231:1517caa8aee5)
fault severities. MAE RMSE Proposed Network (1D Conv + FC) 0.0306 0.0629 LSTM 0.0434 0.0909 RNN 0.0807 0.1176 FC 0.1171 0.2560 SVM 0.2447 0.3550 RF 0.2145 0.3877

## 232 PDF p. 13: 4. Experimental Results and Discussion (4db243e4e052a73d:p13:232:8b532f708174)
Notably, the proposed model demonstrated superior fault diagnosis performance on data not used during training compared to most of the comparison networks. Despite being tested exclusively on untrained fault severities, the proposed model outperformed most of the comparison networks, which were tested on datasets including trained fault severities. These results indicate that the proposed model is capable of effectively diagnosing fault severities even under ‘unseen’ conditions.

## 233 PDF p. 13: 4. Experimental Results and Discussion (4db243e4e052a73d:p13:233:d5467c33e0a2)
Table 7 presents the results of various configurations of the input sensors for the

## 234 PDF p. 13: 4. Experimental Results and Discussion (4db243e4e052a73d:p13:234:5a3150f996a0)
proposed network. The configurations of the network input used for result comparison are as follows: • Proposed network input composition: This follows the input configuration introduced in the methods section. It consists of the motor rotation values representing the opening and closing amounts of 4 valves, 4 water pressure sensors located at the inlet of each valve, 4 water pressure sensors at the outlet of each valve, a total of 5 water pressure sensors in the main pipe, and a total of 4 flow sensors (a total of 21 input dimensions). • Input composition 1: It consists of 4 motor values representing the opening and closing amounts of each valve, 4 water pressure sensors at the inlet of each valve, and 4 water pressure sensors at the outlet of each valve (a total of 12 input dimensions). • Input composition 2: It consists of 4 motor values representing the opening and closing amounts of each valve, and only 4 water pressure sensor values at the inlet of each valve (a total of 8 input dimensions). • Input composition 3: It consists of 4 motor values representing the opening and closing amounts of each valve, 5 water pressure sensor values located in the main pipe,4 water pressure sensor values at the inlets of the valves, and 4 water pressure sensor values at the outlets of the valves (a total of 17 input dimensions). • Input composition 4: It consists of 4 motor values representing the opening and

## 235 PDF p. 13: 4. Experimental Results and Discussion (4db243e4e052a73d:p13:235:6eb79079e1b2)
closing amounts of each valve, 5 water pressure sensor values located in the main pipe, and only 4 water pressure sensor values at the outlet of each valve (a total of 13 input dimensions). • Input composition 5: It consists of 4 motor values indicating the opening and closing amounts of each valve, 5 water pressure sensor values, and 4 flow sensor values (a total of 13 input dimensions). • Input composition 6: It consists of 4 motor values representing the opening and closing amounts of each valve, and only 4 water pressure sensor values at the outlet of each valve (a total of 8 input dimensions). • Input composition 7: It consists of 4 motor values representing the opening and closing amounts of each valve, and only 4 flow sensor values (a total of 8 input dimensions). • Input composition 8: It consists of 4 motor values representing the opening and closing amounts of each valve, 5 water pressure sensor values located in the main pipe, and only 4 water pressure sensor values at the inlet of each valve (a total of 13 input dimensions). • Input composition 9: It consists of 4 motor values representing the opening and closing amounts of each valve, and only 5 water pressure sensor values located in the main pipe (a total of 9 input dimensions). As a result, the proposed network input configuration showed the highest accuracy. This is because, even though the four valves are arranged in parallel, a malfunction of one

## 236 PDF p. 13: 4. Experimental Results and Discussion (4db243e4e052a73d:p13:236:222906b12210)
valve affects the other valves as they sequentially receive water from a single main pipe.

## 237 PDF p. 14: 4. Experimental Results and Discussion (4db243e4e052a73d:p14:237:66073162988d)
Table 7. Comparison of the MAE and RMSE based on the number of input sensors for the

## 238 PDF p. 14: 4. Experimental Results and Discussion (4db243e4e052a73d:p14:238:82bb37bab627)
proposed network. MAE RMSE Proposed network input composition 0.0306 0.0629 Input composition 1 0.0329 0.0815 Input composition 2 0.0359 0.0899 Input composition 3 0.0380 0.1065 Input composition 4 0.0385 0.3077 Input composition 5 0.0442 0.1115 Input composition 6 0.0478 0.1224 Input composition 7 0.0579 0.1462 Input composition 8 0.0640 0.1333 Input composition 9 0.1288 0.3270

## 239 PDF p. 14: 5. Conclusions (4db243e4e052a73d:p14:239:26751b97c5b5)
5. Conclusions In this paper, we propose a method for diagnosing valve faults in a multi-valve system consisting of four valves. The system utilizes multivariate time-series data collected from various sensors, including pressure and flow sensors. The data were obtained from an experimental apparatus designed to emulate a multi-valve system where water is sprayed through the valves. The dataset includes state information of the 4 valves collected through 13 pressure sensors and 4 flow sensors. By using the collected data as input to the proposed network, we successfully determined the fault severity of each valve, enabling the identification of both the location and severities of valve faults. This study specifically introduces a deep learning network capable of simultaneously diagnosing the location and severity of valve faults, thereby enabling the prediction of valve performance degradation. The proposed network accounts for various fault severities likely to occur in real-world environments, making it a robust and effective diagnostic tool for valve faults. Consequently, this enables more efficient operation and management of complex mechanical systems. The proposed valve fault diagnosis algorithm performed better than traditional meth- ods, including LSTM, FC Layer, RNN, SVM, and RF, in diagnosing valve faults. Further- more, the proposed method successfully diagnosed fault severities unseen during the

## 240 PDF p. 14: 5. Conclusions (4db243e4e052a73d:p14:240:8bcedd48f882)
training phase, demonstrating its exceptional generalization ability in valve fault diagnosis. In future studies, we plan to develop a lightweight model for real-time valve state diagnosis. Additionally, we aim to design a network structure capable of diagnosing faults in multiple valves simultaneously within a multi-valve system. Currently, our study focuses on scenarios where a fault occurs in only one of the four valves. However, future research will address cases where multiple faults occur simultaneously across different valves, tackling the increased complexity and interdependence of such scenarios. Moreover, we are exploring strategies for collecting additional datasets to facilitate the application of the proposed method to larger industrial systems. This includes designing experimental setups that more accurately emulate real-world conditions and integrating sensor configurations tailored to diverse industrial environments. These efforts will ensure the scalability and robustness of the proposed approach in addressing the diagnostic needs of large-scale complex systems.

## 241 PDF p. 15: 5. Conclusions (4db243e4e052a73d:p15:241:67cdd88bee7e)
Author Contributions: E.J.: Conceptualization, Methodology , Software, Data Curation,Writing—Original Draft, and Writing—Review and Editing. J.-H.Y.: Methodology and Software. S.-C.L.: Conceptualiza- tion, Supervision, Writing—Review and Editing, Project Administration, and Funding Acquisition. All authors have read and agreed to the published version of the manuscript. Funding: This research was funded by the development of new products subject to purchase conditions (S3151141) funded by the Ministry of SMEs and Startups (MSS, Korea). Data Availability Statement: The data will be made available by the authors upon request. Acknowledgments: The authors sincerely thank Kang-Won Lee and Dong Han Lee for their continu- ous advice and support throughout this project. Conflicts of Interest: The authors declare no conflicts of interest.
