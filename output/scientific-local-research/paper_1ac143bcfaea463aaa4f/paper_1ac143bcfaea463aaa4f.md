# Research on Cavitation Fault Diagnosis of Axial Piston Pumps Based on Rough Set Attribute Weighted Convolutional Neural Networks

Authors: Min Liu; Zhiqi Liu; Jinyuan Cui; Yigang Kong; Zhipeng Ma; Wenwen Jiang; Le Ma
Source: https://doi.org/10.3390/s25216769
License: CC-BY-4.0
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (41c2ae2de0b3d972:p1:1:590d9e364694)
Abstract Cavitation phenomenon in piston pumps not only causes vibration and noise but also leads to component damage. Conventional diagnostic methods suffer from low accuracy, while deep learning approaches lack interpretability. To address these limitations, this paper proposes an intelligent fault diagnosis method based on the rough set Attribute Weighted Convolutional Neural Network (RSAW-CNN). First, based on cavitation mechanisms and the mathematical model, the computational fluid dynamics model of the piston pump is established to simulate the failure condition. Subsequently, employing rough set theory, an original fault decision table is constructed, discretized, and subjected to attribute reduction. A weight matrix is generated according to the importance of each data channel in the classi- fication decision and embedded into the input layer of the Convolutional Neural Network (CNN) to enhance the influence of key features. Decision rules are also extracted to provide interpretable decision support for fault diagnosis. Experimental results demonstrate that the proposed RSAW-CNN method achieves an average diagnostic accuracy of over 99.2%. Compared to the backpropagation neural network, residual neural network, CNN, and the CNN with squeeze-and-excitation networks, its average accuracy has improved by 15.87%, 10.83%, 7.48%, and 5.40%. The proposed method not only exhibits high diagnostic accuracy but also offers strong interpretability and reliability.

## 2 PDF p. 1: Abstract (41c2ae2de0b3d972:p1:2:037de6f866b1)
Keywords: piston pump; cavitation fault; rough set theory; weight; interpretability

## 3 PDF p. 1: 1. Introduction (41c2ae2de0b3d972:p1:3:390bd10bdf2c)
1. Introduction Axial piston pumps serve as the power source of high-end equipment hydraulic sys- tems, delivering continuous and stable hydraulic power to actuators [1]. Once a malfunction in a piston pump can compromise the entire hydraulic system, leading to degraded equip- ment performance, reduced operational efficiency, and even complete system failure [2]. Among these failures, cavitation represents a particularly common and detrimental type of failure. Prolonged cavitation significantly shortens the service life of piston pump compo- nents, potentially causing critical failures such as damage to the valve plate or cracking of the cylinder block [3,4]. Such failures not only incur substantial repair costs but also result in production delays or safety incidents due to unexpected equipment downtime [5,6]. This underscores the significant value of cavitation fault diagnosis research. Sensors 2025, 25, 6769 https://doi.org/10.3390/s25216769

## 4 PDF p. 2: 1. Introduction (41c2ae2de0b3d972:p2:4:401865685ee0)
Since cavitation occurs internally within the pump, technicians cannot directly observe and make precise judgments about its occurrence based on visual inspection alone [ 7]. Furthermore, cavitation faults often manifest as weak characteristic signals with low dis- tinguishability, presenting considerable challenges for accurate diagnosis [8]. Traditional diagnostic approaches, including visual observation, pressure/flow signal analysis, and vibration signal analysis, have inherent limitations [9,10]. High-speed camera visualization allows direct observation of cavitation phenomena [11] but lacks sensitivity in capturing micro-cavitation and intermittent cavitation [12]. Quantitative assessment of cavitation through pressure and flow signal analysis is possible, yet it frequently misdiagnoses early subtle changes [ 13,14]. In contrast, vibration signal analysis is highly sensitive to the high-frequency shock responses induced by cavitation [15]. Nevertheless, the complexity of vibration sources necessitates specialized signal processing techniques to effectively distinguish cavitation from other mechanical faults [16,17]. Therefore, integrating multiple diagnostic methods is a promising approach to enhance both accuracy and reliability. The advancement of artificial intelligence has spurred the adoption of intelligent diagnostic methods [18]. Machine learning techniques (e.g., decision trees, support vector

## 5 PDF p. 2: 1. Introduction (41c2ae2de0b3d972:p2:5:66a938bee394)
machines, neural networks) [19] and multi-channel CNN models [20] have shown promise but suffer from data redundancy and poor interpretability [ 21]. Composite approaches integrating data preprocessing have addressed these issues to some extent: wavelet analysis combined with rough set rule generation and fuzzy classification [ 22], improved CNN variants [23,24], and transient flow measurement with enhanced transfer learning [25] have optimized feature extraction and reduced redundancy [26]. Collectively, these composite methods reduce data redundancy through preprocessing, and optimize feature extraction, leading to improved model performance and generalization capabilities [27,28]. In summary, composite fault diagnosis methods not only leverage the synergistic advantages of multiple techniques to improve diagnostic accuracy but also provide more intuitive insights, thereby strengthening operators trust and understanding of equipment condition [29,30]. Although deep learning models such as convolutional neural network (CNN) have demonstrated great potential in the field of fault diagnosis for axial piston pumps, they still face challenges, including low diagnostic efficiency, poor interpretability, and insufficient credibility. Deep learning models fail to identify the key input features causing faults, leading to a lack of targeting in subsequent maintenance work. Their “black- box” nature prevents users from directly participating in the decision-making process,

## 6 PDF p. 2: 1. Introduction (41c2ae2de0b3d972:p2:6:c7276d5d2ab4)
greatly reducing user trust and severely limiting their practical application value. To address these issues, there is an urgent practical demand for an intelligent diagnostic model with both high accuracy and strong interpretability. This paper proposes an intelligent fault diagnosis method based on a rough set attribute-weighted convolutional neural network (RSAW-CNN), enhancing the accuracy and interpretability of fault diagnosis. It provides a novel approach to improving the intelligence and reliability of axial piston pumps. Our contributions are as follows: (1) Proposal of a novel Rough Set-based Attribute Weighted Convolutional Neural Net- work (RSAW-CNN) model for fault diagnosis. This model achieves a deep integration of the knowledge discovery capability inherent in rough set theory and the deep learn- ing power of a one-dimensional convolutional neural network (1DCNN). Guided by the feature importance derived from rough set theory, the CNN learning process is enhanced, effectively improving both model convergence speed and diagnostic accuracy. Furthermore, the decision rules obtained through rough set theory augment the model’s fault diagnosis efficiency and interpretability. (2) Introduction of an innovative weighting mechanism for the 1DCNN. Based on rough set theory, an attribute weight matrix is generated to quantify the importance of each

## 7 PDF p. 3: 1. Introduction (41c2ae2de0b3d972:p3:7:62aaa87517f9)
input channel. This matrix is embedded into the input layer of the CNN, thereby incorporating derived prior knowledge at the initial stage of model learning. Guiding the CNN learning based on input feature importance directs the network focus towards identified critical attributes, enhancing the efficiency and targeted nature of feature learning. (3) Achievement of dual interpretability concerning both the diagnostic process and the underlying fault mechanism. Based on the physical mechanism and mathematical model of cavitation, an original fault decision table for cavitation faults is constructed. Following rough set-based discretization and attribute reduction, rules for cavitation faults are derived to serve as the decision basis. When physical parameters, such as piston pump outlet pressure and outlet flow rate, fall within specific threshold ranges, concrete cavitation fault states are deduced. This provides engineers with valuable, interpretable analysis concerning the fault mechanism, thereby enhancing the reliability and trustworthiness of the diagnostic system. The remainder of this paper is structured as follows: Section 2 introduces the cavitation failure mechanisms and mathematical models. Section 3 describes the computational fluid dynamics simulation analysis of the piston pump. Section 4 details the proposed methodology, incorporating rough set theory and convolutional neural networks. Section 5

## 8 PDF p. 3: 1. Introduction (41c2ae2de0b3d972:p3:8:7fe3d0ee5c29)
presents the RSAW-CNN fault diagnosis model and discusses the diagnostic results. Finally, Section 6 provides the conclusion of the study.

## 9 PDF p. 3: 2. Cavitation Failure Mechanisms and Mathematical Models (41c2ae2de0b3d972:p3:9:67277bc3d847)
2. Cavitation Failure Mechanisms and Mathematical Models

## 10 PDF p. 3: 2.1. Cavitation Failure Mechanisms (41c2ae2de0b3d972:p3:10:7c36859fba6d)
2.1. Cavitation Failure Mechanisms This study focuses on the swash plate type axial piston pump. The schematic diagram

## 11 PDF p. 3: 2.1. Cavitation Failure Mechanisms (41c2ae2de0b3d972:p3:11:4bf6b9b8dc10)
of the piston pump structure is shown in Figure 1. The key components include the

## 12 PDF p. 3: 2.1. Cavitation Failure Mechanisms (41c2ae2de0b3d972:p3:12:0ed26011f779)
drive shaft, bearings, valve plate, cylinder block, pistons, slippers, and swashplate. The piston pump acts as a power unit that converts mechanical energy into hydraulic energy. Mechanical power is transmitted to the cylinder block via shafts. The cylinder block, combined with the piston and sliding shoe assembly, converts oscillating motion into linear reciprocating motion. The reciprocating movement of each piston causes periodic volume changes in its respective piston chamber. This cycle draws in low-pressure fluid through the inlet port and expels high-pressure fluid through the outlet port. Each piston chamber communicates with ports on the valve plate, which are connected to the pump inlet and outlet, facilitating fluid intake and discharge. Valve plate High pressure Low pressure PistonSlipper Shaft Bearing Swash plate Cylinder block

## 13 PDF p. 3: 2.1. Cavitation Failure Mechanisms (41c2ae2de0b3d972:p3:13:b955d48308c0)
Figure 1. Schematic diagram of the piston pump structure.

## 14 PDF p. 4: 2.1. Cavitation Failure Mechanisms (41c2ae2de0b3d972:p4:14:bb1a7ad71632)
Figure 2 illustrates the complete process of cavitation inception, development, and

## 15 PDF p. 4: 2.1. Cavitation Failure Mechanisms (41c2ae2de0b3d972:p4:15:20905f3ff241)
collapse. During the suction process of the piston pump, the piston moves outward within its cylinder bore. As a result, the sealed volume of the suction chamber increases, creating a localized low-pressure region. If the pressure in this region drops below the saturated vapor pressure of the hydraulic oil, dissolved gases are released, forming bubbles. Simultaneously, partial vaporization of the oil may occur, producing vapor bubbles and initiating cavitation. As the piston moves back inward, the suction chamber volume decreases and the pressure increases. Under this high pressure, the bubbles implode violently, generating localized high-temperature, high-pressure micro-jets that impinge on critical components such as the piston, cylinder bore, and valve plate. This repeated impingement leads to material fatigue and erosion, directly impairing pump performance and service life.

## 16 PDF p. 4: 2.1. Cavitation Failure Mechanisms (41c2ae2de0b3d972:p4:16:3dae35606dee)
Figure 2. Process of cavitation formation, development, and collapse.

## 17 PDF p. 4: 2.1. Cavitation Failure Mechanisms (41c2ae2de0b3d972:p4:17:0c1691579b64)
Furthermore, cavitation induces pressure fluctuations in the hydraulic oil, resulting in noise and vibration. These effects accelerate component wear, compromise sealing integrity, and reduce the volumetric efficiency of the pump.

## 18 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:18:b3ece2ba1817)
2.2. Mathematical Models The hydraulic oil within the piston pump is a mixture composed of gas and liquid phases, and its behavior is governed by the following equilibrium equation.

## 19 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:19:50b604ccd782)
∂ρad

## 20 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:20:83b61be702f0)
∂t + ∇(ρadμav) = 0 (1)

## 21 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:21:6a9b682bf3b7)
where ρad is the average density of the gas–liquid two-phase flow,μav is the average velocity

## 22 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:22:f1f19f0228df)
of the gas–liquid two-phase flow. During operation, the oil in the gas–liquid two-phase flow experiences varying pres- sures at different locations. The pressure coefficient Cp(xi) is used to represent the pressure variation at a specific point in the oil.

## 23 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:23:f8b617e9b794)
Cp = 2(pi − p∞)/(ρpump V2

## 24 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:24:9daaec7b64d0)
pump ) (2) where pi is the pressure at a point in the fluid, p∞ is the reference pressure of the fluid,

## 25 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:25:666415395f8a)
ρpump is the density of the oil within the piston pump, Vpump is the flow velocity of the oil.

## 26 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:26:d8ebe8520775)
When pmin < p0 in the oil fluid, gas will separate out to form cavitation. Defin-

## 27 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:27:0cb07449a153)
ing pmin = p0 as the cavitation initiation state, the cavitation initiation coefficient is

## 28 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:28:89aeb1fb7436)
expressed as

## 29 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:29:36a8b480882f)
σ = 2(p∞ − p0)/(ρpump V2

## 30 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:30:421b8109485f)
pump ) (3)

## 31 PDF p. 4: 2.2. Mathematical Models (41c2ae2de0b3d972:p4:31:047e89976532)
where σ is the cavitation initiation coefficient, p0 is the saturated vapor pressure.

## 32 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:32:8da13a1fe45c)
Simultaneously, from a microscopic perspective of cavitation, the kinetic equation for bubble formation is introduced to model cavitation. The bubble radius can be described as dRb

## 33 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:33:3c7f560dda23)
dt = sgn(p0 − pi)

## 34 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:34:26e338d22052)
s 2(p0 − pi)

## 35 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:35:a52d562d5c64)
3ρpump

## 36 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:36:afb8dbd1012b)
(4) where Rb is the radius of the cavitation bubble. Considering the surface tension coefficient of bubbles, the bubble generation rate and compression ratio can be expressed as

## 37 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:37:c323516a3906)
Rgr = Cy(1 − fe) ρeρpump

## 38 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:38:f49ba738bbee)
σg

## 39 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:39:b17ddbae49fc)
s 2K(p0 − pi)

## 40 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:40:a52d562d5c64)
3ρpump

## 41 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:41:97ce6126f9ba)
(5)

## 42 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:42:a50aff21c6d3)
Rco = Cc fe

## 43 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:43:b4708769399a)
ρeρpump

## 44 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:44:f49ba738bbee)
σg

## 45 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:45:b17ddbae49fc)
s 2K(p0 − pi)

## 46 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:46:a52d562d5c64)
3ρpump

## 47 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:47:f8bfaa667f36)
(6) where Rgr is the bubble generation rate, Rco is the bubble compression ratio, fe is the gas

## 48 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:48:ef1364783d8d)
mass fraction, σg is the gas surface tension coefficient, K is the transfer coefficient, Cy and

## 49 PDF p. 5: 2.2. Mathematical Models (41c2ae2de0b3d972:p5:49:cb9aa75fe690)
Cc are constants.

## 50 PDF p. 5: 3. Simulation Analysis (41c2ae2de0b3d972:p5:50:7bee9013fbde)
3. Simulation Analysis

## 51 PDF p. 5: 3.1. Simulation Model (41c2ae2de0b3d972:p5:51:228ee99e88b0)
3.1. Simulation Model This study employs the computational fluid dynamics (CFD) method and utilizes the PumpLinx v4.6.0 simulation software to conduct simulation analysis on the system charac-

## 52 PDF p. 5: 3.1. Simulation Model (41c2ae2de0b3d972:p5:52:901a1905fe9a)
teristics of piston pumps under different cavitation levels. Figure 3 presents a schematic

## 53 PDF p. 5: 3.1. Simulation Model (41c2ae2de0b3d972:p5:53:1a1832cd5d6a)
diagram of the simulation analysis, which primarily consists of three steps. Firstly, the three-dimensional geometric model of the piston pump fluid domain is constructed using SolidWorks 2012 software, imported into the PumpLinx simulation platform, with inter- faces constructed to ensure geometric feature integrity, and the fluid domain is discretized using high-precision Cartesian hexahedral meshes to enhance subsequent simulation accu- racy. Subsequently, the necessary parameters for the simulation model are set, including the cavitation model, boundary conditions, parameters of the research object, and operating conditions. Finally, different cavitation levels are simulated by adjusting the inlet pressure. Meanwhile, the necessary data from the simulation analysis is collected and analyzed.

## 54 PDF p. 5: 3.1. Simulation Model (41c2ae2de0b3d972:p5:54:c479d8d710ab)
Table 1 lists the key structural parameters of the piston pump under investigation, which

## 55 PDF p. 5: 3.1. Simulation Model (41c2ae2de0b3d972:p5:55:8db2115e25f3)
mainly include displacement, rated pressure, peak pressure, maximum speed, number of pistons, and swash plate inclination angle.

## 56 PDF p. 5: 3.1. Simulation Model (41c2ae2de0b3d972:p5:56:d9d9f1b51c1a)
Figure 3. Schematic diagram of simulation analysis.

## 57 PDF p. 6: 3.1. Simulation Model (41c2ae2de0b3d972:p6:57:6e92a2602e37)
Table 1. Main parameters of the piston pump.

## 58 PDF p. 6: 3.1. Simulation Model (41c2ae2de0b3d972:p6:58:52ec34723d15)
Number Parameter Value Unit 1 Pump displacement 18 mL/r 2 Rated pressure 30 MPa 3 Peak pressure 32 MPa 4 Max. rotation speed 3900 rpm 5 Piston number 9 / 6 Swash plate inclination 7 ◦

## 59 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:59:61a1bec3b43e)
3.2. Simulation Result A significant negative correlation exists between the cavitation severity of the piston pump and its inlet pressure. When the hydraulic oil flows from the oil tank into the piston pump through the suction line, the pressure is highly prone to dropping below the vapor pressure of the oil. Conversely, if the inlet pressure of the piston pump is maintained at a relatively high level and consistently exceeds the oil vapor pressure, the release of dissolved gases from the oil is effectively inhibited, and cavitation can thus be suppressed

## 60 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:60:c12ec1ced311)
significantly. Figure 4 illustrates the four cavitation levels corresponding to different inlet

## 61 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:61:19a14699e222)
pressures of the piston pump. Specifically, by setting the piston pump inlet pressure to

## 62 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:62:3ac183bcc675)
0.4 MPa, 0.3 MPa, 0.2 MPa, and 0.1 MPa, respectively, the corresponding cavitation levels

## 63 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:63:2fca9375c983)
are defined as four states: normal operation, mild cavitation, moderate cavitation, and severe cavitation.

## 64 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:64:a96381983b90)
0.00 0.01 0.02 0.03 0.04 0.05 0.06 0.07

## 65 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:65:8d262b061ed1)
0.0 0.1 0.2 0.3 0.4 0.5 0.6 Time (s) Inlet Pressure (MPa) Severe Moderate Slight Normal

## 66 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:66:e7f1892269de)
Figure 4. Different cavitation levels corresponding to different inlet pressures.

## 67 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:67:caa6f34fdebb)
Based on the four cavitation states corresponding to different inlet pressures, the pressure and flow characteristics at the key positions of the piston pump are analyzed.

## 68 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:68:fe76f2994296)
Figure 5 presents the characteristic curves of the piston pump under various cavitation lev-

## 69 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:69:635283d64392)
els, including inlet flow rate, outlet pressure, outlet flow rate, and piston chamber pressure. As an axial piston pump is a positive-displacement hydraulic pump, all curves exhibit an overall periodic variation throughout its continuous oil suction and discharge cycles. In the normal cavitation state, only a small quantity of cavitation bubbles is generated, and these bubbles dissolve in the surrounding hydraulic fluid. With the gradual deteriora- tion of cavitation severity, the number of cavitation bubbles increases progressively—this is accompanied by increasingly significant fluctuations in pressure and flow rate at the

## 70 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:70:012039be5587)
key positions of the piston pump. Figure 5a illustrates the inlet flow rate. As shown in

## 71 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:71:4dbf967894fc)
Figure 5a,c, the flow fluctuations become more pronounced with intensifying cavitation.

## 72 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:72:9149cb51fafe)
Figure 5b shows the outlet pressure. Since the research object is a nine-piston axial piston

## 73 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:73:c277fce7c459)
pump, the pressure presents nine distinct peaks during one full rotation of the cylinder block. Notably, both the pressure and flow rate of the pistons display increasingly large

## 74 PDF p. 6: 3.2. Simulation Result (41c2ae2de0b3d972:p6:74:201e046735ea)
fluctuations with worsening cavitation. Figure 5c depicts the outlet flow rate. Consistent

## 75 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:75:a720ad036ef8)
with the structural characteristics of the nine-piston pump, the flow rate also forms nine

## 76 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:76:b056861c4ed3)
peaks per complete rotation of the cylinder block. Figure 5d presents the dynamic pressure

## 77 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:77:7578bba0115e)
of the piston chamber. When the piston pump operates in the oil discharge zone, the piston chamber pressure rises to the rated pressure of 30 MPa with a certain degree of fluctuation. When it operates in the oil suction zone, the pressure in the piston chamber drops to near atmospheric pressure. The variation trend of this curve clearly indicates that the piston pump alternates between the oil discharge and suction phases during operation. (a) (b) (c) (d)

## 78 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:78:a96381983b90)
0.00 0.01 0.02 0.03 0.04 0.05 0.06 0.07

## 79 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:79:11064f6cf514)
0.0 10.0 20.0 30.0 40.0 50.0 60.0 70.0 80.0 90.0 Time (s) Severe Moderate Slight Normal Inlet Flowrate (L/min)

## 80 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:80:0db3b0240202)
0.019 0.020 0.021 0.022 0.023

## 81 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:81:1b44b1bf3f07)
20.0 30.0 40.0

## 82 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:82:a96381983b90)
0.00 0.01 0.02 0.03 0.04 0.05 0.06 0.07

## 83 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:83:f32d1ff288f7)
29.0 29.5 30.0 30.5 31.0 31.5 32.0 Time (s) Severe Moderate Slight Normal Outlet Pressure (MPa)

## 84 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:84:e007a181902f)
0.0090 0.0095 0.0100 0.0105 0.0110

## 85 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:85:8c34cd7568ea)
29.9 30.0 30.0 30.1 30.1

## 86 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:86:a96381983b90)
0.00 0.01 0.02 0.03 0.04 0.05 0.06 0.07

## 87 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:87:da26d6f30507)
0.0 10.0 20.0 30.0 40.0 50.0 60.0 70.0 80.0 90.0 Time (s) Severe Moderate Slight Normal Outlet Flowrate (L/min)

## 88 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:88:d22ed896b4ef)
0.0045 0.0050 0.0055 0.0060 0.0065

## 89 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:89:129c6467286c)
20.0 30.0

## 90 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:90:a96381983b90)
0.00 0.01 0.02 0.03 0.04 0.05 0.06 0.07

## 91 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:91:396c550aa919)
0.0 10.0 20.0 30.0 40.0 50.0 60.0Inlet Flowrate (L/min) Severe Moderate Slight Normal Time (s)

## 92 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:92:91f30ef6eae2)
0.0110 0.0115 0.0120 0.0125

## 93 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:93:1a31923f0656)
29.0 29.5 30.0 30.5 31.0 31.5 32.0

## 94 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:94:f390e637fbe7)
Figure 5. Characteristic curves of the different cavitation levels: (a) inlet flow rate; (b) outlet pressure;

## 95 PDF p. 7: 3.2. Simulation Result (41c2ae2de0b3d972:p7:95:7510c5a792ae)
(c) outlet flow rate; and (d) piston chamber pressure.

## 96 PDF p. 7: 4. Rough Set Attribute Weighted Convolutional Neural Network (41c2ae2de0b3d972:p7:96:a1d763f7521c)
4. Rough Set Attribute Weighted Convolutional Neural Network

## 97 PDF p. 7: 4.1. Rough Set Theory (41c2ae2de0b3d972:p7:97:d3f7b1fe66eb)
4.1. Rough Set Theory The rough set theory, proposed by Polish mathematician Zdzisław Pawlak, is a mathe- matical framework for handling incomplete, imprecise, and vague data. Its core idea lies in describing unknown and ambiguous concepts using known and observable information. Without relying on prior knowledge external to the data, it excavates hidden patterns solely through the indiscernibility of data. The fundamental theories of rough sets are defined and described as follows [31,32].

## 98 PDF p. 7: 4.1. Rough Set Theory (41c2ae2de0b3d972:p7:98:659c33cb2e53)
The first definition is the knowledge representation system. ES = ( U, A, V, f )

## 99 PDF p. 7: 4.1. Rough Set Theory (41c2ae2de0b3d972:p7:99:8e4bf77a8e41)
knowledge representation system is composed of universe of discourse U, attribute set A, value domain V, and factor mapping relationship f. The mapping f : U × A → V assigns

## 100 PDF p. 7: 4.1. Rough Set Theory (41c2ae2de0b3d972:p7:100:1e074c54ef32)
values to all attributes within the system. For any a ∈ A and x ∈ U, then f (x, a) ∈ Va. If the

## 101 PDF p. 7: 4.1. Rough Set Theory (41c2ae2de0b3d972:p7:101:514cfe9f6d37)
A satisfies the conditions that A = C ∪ D and C ∩ D = ∅ where denotes the conditional

## 102 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:102:753c1f2b7502)
attribute set C and denotes the decision attribute set D then the system constituted by and is defined as a decision table [33]. The second definition is the indiscernibility relation. For B ⊆ A, the indistinguishable relationship IND(B) is described as follows:

## 103 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:103:fb34bca12da8)
I ND(B) =

## 104 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:104:82d6fa91b2f3)
n (x, y)

## 105 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:105:9a943745152e)
(x, y) ∈ U2, ∀b ∈ B(b(x) = b(y))

## 106 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:106:6186c8d17c53)
o (7)

## 107 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:107:1ede44e86593)
The IND(B) is an equivalence relation, satisfying I ND(B) = ∩

## 108 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:108:f5fd797ddc75)
b∈B

## 109 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:109:c01539cf0ae0)
I ND({b}).

## 110 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:110:9c65eca7c757)
The decision table are ES = (U, A, V, f ) and A = C ∪ D. The breakpoints in the do-

## 111 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:111:6fb0fc590ab3)
main Va are denoted as (a, c). Selecting a set of breakpoints {(a, c1a), (a, c2a), · · ·, (a, cka

## 112 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:112:9abd0865bbeb)
a)}

## 113 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:113:03ce06b098fb)
for [ha, la] within the domain Va defines the classification Pa.

## 114 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:114:bbf55a2f1e36)
Pa = {[ca

## 115 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:115:0e8d6f37201d)
0, ca 1), [ca 1, ca 2), · · ·, [cka a, cka+1

## 116 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:116:f1739065e10a)
a]} (8)

## 117 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:117:8cb53b9a9129)
ha = ca

## 118 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:118:3f70412abc76)
0 < ca 1 < ca 2 < L < cka a < cka+1

## 119 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:119:12f33d21f2a9)
a = la (9)

## 120 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:120:a46a52f46be8)
Va = [ca

## 121 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:121:cbf2df84a045)
0, ca 1) ∪ [ca 1, ca 2) ∪ · · · ∪[cka a, cka+1 a] (10)

## 122 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:122:d8ef561df876)
Arbitrary classification P = ∪

## 123 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:123:ee2db0ced557)
a∈R

## 124 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:124:3f9d4b4ba873)
Pa constitutes a new decision-making system.

## 125 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:125:1f657e8f4bb5)
ES =

## 126 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:126:883fbd965de3)
U, A, V P, f P (11)

## 127 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:127:133df4b69bc2)
f P(xa) = i ⇔ f (xa) ∈ [ci

## 128 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:128:4b95f581f2b2)
a, ci+1 a) (12) Divide the values of a conditional attribute into equidistant intervals based on specified parameters, disregarding the number of values within each interval. If the maximum and minimum values of a given attribute are xmax and xmin, respectively, and a parameter k

## 129 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:129:269c6cf29db3)
is specified such that the distance between intervals is δ = (xmax − xmin )/k, this can be

## 130 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:130:3fd3907a93a2)
expressed as xmin + iδ, i = 0, . . . ,k.

## 131 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:131:94404d096b98)
Attribute reduction: Ensures diagnostic capability remains unchanged while retaining critical knowledge and eliminating irrelevant information. Relative reduction: If H ⊆ J, the H is a K-reduction in J, and only if the H is a K-

## 132 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:132:bc10dde65679)
independent subfamily of J and pos ind(H)(K) = pos ind(J)(K). The K-reductions in J are

## 133 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:133:30bb76cd887a)
relative reductions.

## 134 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:134:0300403a0080)
In the ES = (U, A, V, f ), the importance of each attribute can be computed without

## 135 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:135:adaad2eaf439)
relying on prior knowledge based on rough set theory. ZC(D) represents the degree of dependence of attribute C on category D. When removing a specific attribute from the overall attribute set C, the change in ZC(D) can be used to evaluate the attribute importance.

## 136 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:136:1a1140fa6000)
The attribute importance βD(Ci) is defined as follows:

## 137 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:137:71b453cda4e5)
βD(Ci) = ZC(D) − ZC−Ci (D)

## 138 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:138:6fe5e6a3efc6)
ZC(D) = 1 − ZC−Ci (D)

## 139 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:139:808f38d498cd)
ZC(D) (13) where ZC(D) represents the dependency level of attribute C on category D, ZC−Ci (D)

## 140 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:140:f17444c14671)
represents the dependency level of category D after removing attribute C, a smaller βD(Ci)

## 141 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:141:7b09fb678c49)
value indicates that the attribute has a lesser impact on the entire system and a smaller influence on fault diagnosis, making it an unimportant attribute. Conversely, a larger

## 142 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:142:6bc2d0175055)
βD(Ci) value indicates an important attribute.

## 143 PDF p. 8: 4.1. Rough Set Theory (41c2ae2de0b3d972:p8:143:34240cf531ab)
The steps for calculating attribute weights primarily consist of the following four parts. (1) Determine the cavitation failure decision attribute D and the conditional attribute set C. (2) Establish a discretized decision table.

## 144 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:144:df1f914a4711)
(3) Calculate the values of ZC(D) and ZC−Ci (D), respectively, using the following expres- sions:

## 145 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:145:c6233bef427a)
ZC(D) = |POSC(D)|

## 146 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:146:7297e77a84e0)
|U| (14) where |POSC(D)| denotes the number of positive regions for attributeC regarding category D, and |U| denotes the number of domains.

## 147 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:147:b7c1ca40eaaf)
ZC−Ci (D) =

## 148 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:148:70f26dcf7dd6)
POSC−Ci (D) |U| (15) where POSC−Ci (D) denotes the number of positive regions in category D after removing attribute C. (4) Finally, calculate the weight for each conditional attribute as described below:

## 149 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:149:b117f13c63b6)
αi = βD(Ci)

## 150 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:150:1b16b1df538b)
n

## 151 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:151:be27c7179a61)
∑

## 152 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:152:034a69bf5d96)
i = 1

## 153 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:153:e4823abba69d)
βD(Ci)

## 154 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:154:70b05f2d2cc3)
(16) where n

## 155 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:155:be27c7179a61)
∑

## 156 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:156:034a69bf5d96)
i = 1

## 157 PDF p. 9: 4.1. Rough Set Theory (41c2ae2de0b3d972:p9:157:0e905043e314)
βD(Ci) represents the sum of all condition attribute weights.

## 158 PDF p. 9: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p9:158:12ed83b868e4)
4.2. Convolutional Neural Network A convolutional neural network (CNN), a typical feedforward neural network, features sparse connectivity and weight sharing. Sparse connectivity, through spatial topological structures, creates a non-fully connected relationship between adjacent layers, reducing the number of parameters for model training. Weight sharing mainly serves to prevent algorithmic overfitting. The CNNs have been widely applied in fields such as image recognition and fault diagnosis [34]. Depending on the type of input data, the CNN architectures can be categorized into 1D (one-dimensional), 2D (two-dimensional), and 3D (three-dimensional) models. Since the signals collected in this study, such as pressure and flow rate signals of the piston pump, are data-type signals, the 1D CNN is selected for fault diagnosis, with its network

## 159 PDF p. 9: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p9:159:cf2c954145a2)
structure illustrated in Figure 6. The 1D CNN architecture comprises an input layer,

## 160 PDF p. 9: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p9:160:6a3828599039)
convolutional layers, pooling layers, fully connected layers, and an output layer. During the early feature extraction phase of the CNN, convolutional layers and pooling layers are alternately utilized to extract features from the input data. Near the output layer, a conventional multi-layer neural network structure is employed. In the convolutional layer, the convolution kernel performs a convolution operation on the feature vectors output by the previous layer. A nonlinear activation function is then used to construct the output feature vectors. The output of each convolutional layer corresponds to the convolution results of multiple input features, and its mathematical model can be described as follows: x(l)

## 161 PDF p. 9: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p9:161:e14123b83545)
j = f

## 162 PDF p. 9: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p9:162:be27c7179a61)
∑

## 163 PDF p. 9: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p9:163:cd1e76302594)
d k(l) j,d ∗ x(l−1) d + b(l) j ! (17) where l denotes the number of network layers, j represents the number of channels, f is the activation function, k(l) j,d is the dth vector in the jth convolution kernel, and b(l) j is the network bias term.

## 164 PDF p. 10: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p10:164:803c161f29a7)
Filter stage Classification classSample Pooling layer Fully connected layer Softmax layer Convolutional layer Pooling layer Convolutional layer

## 165 PDF p. 10: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p10:165:5eda25af3b15)
Figure 6. Schematic diagram of the 1D CNN architecture.

## 166 PDF p. 10: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p10:166:5d9452643676)
The pooling layer maps data from the convolutional layer, typically employing a max pooling operator. This operator extracts local maxima from data features, thereby reducing the number of training parameters while enhancing feature robustness. The max pooling function can be described as T(l+1)

## 167 PDF p. 10: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p10:167:48cb79ea7ba2)
j = max

## 168 PDF p. 10: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p10:168:b6aa90ae7804)
(j−1)W+1≤t≤jW

## 169 PDF p. 10: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p10:169:80ee17287030)
n ml j(t) o (18) where ml j(t) is the jth feature vector in thelth pooling layer,t ranges over [(j − 1)W + 1, jW], W is the pooling width, T(l+1) j is the value of the l + 1th layer neuron. The output of the 1D CNN employs the Softmax classifier to address the fault classifi- cation problem. The function can be expressed as

## 170 PDF p. 10: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p10:170:38db9ff4c9d1)
O = f (bo + wo fv) (19)

## 171 PDF p. 10: 4.2. Convolutional Neural Network (41c2ae2de0b3d972:p10:171:3f472cdc088c)
where bo and wo represent the bias vector and weight matrix, respectively, and fv denotes the feature vector.

## 172 PDF p. 10: 5. Fault Diagnosis Process and Results (41c2ae2de0b3d972:p10:172:221eb474e115)
5. Fault Diagnosis Process and Results

## 173 PDF p. 10: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p10:173:96e3496acfe2)
5.1. Fault Diagnosis Model This paper puts forward an intelligent fault diagnosis method based on the rough

## 174 PDF p. 10: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p10:174:12fc60a3f2a5)
set attribute weighted convolutional neural network (RSAW-CNN). As shown in Figure 7,

## 175 PDF p. 10: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p10:175:c6b46f8ec494)
the workflow and architecture of this state recognition method are presented. The core architecture consists of the following components: data input layer, rough-set (RS)-based attribute weight assignment layer, convolutional layers, pooling layers, fully connected layers, result output layer, and RS-rule-based auxiliary decision-making layer. (1) Data input layer. A transient computational fluid dynamics (CFD) model of the axial piston pump is established. This CFD model is used to generate signals (e.g., flow rate and pressure) for the healthy axial piston pump; meanwhile, based on the cavitation mechanism of the piston pump, it simulates flow rate, pressure, and other signals under different cavitation levels. Both the healthy and cavitation fault signals are collected as the original dataset for subsequent processing.

## 176 PDF p. 11: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p11:176:c71ea000b6b6)
ReLU Conv1D BatchNorm Max pooling ReLU Conv1D BatchNorm GlobalAveragePooling ReLU Dense Dropout Channel Re-weighting Layer Based on RS Dynamic parameter adjustment Softmax (Results) ReLU Dense Dropout Explainable Diagnosis Based on RS rules Classification of Cavitation Failures

## 177 PDF p. 11: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p11:177:407fca313700)
Figure 7. Flowchart of the RSAW-CNN-based cavitation fault diagnosis model.

## 178 PDF p. 11: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p11:178:9369fb4e7856)
(2) Rough set attribute weighted layer. The input channel signals are preprocessed to identify condition attributes and de- cision attributes for plunger pump cavitation faults based on rough set theory, thereby establishing the original fault decision table. The table is then discretized to obtain a dis- cretized decision table. Attribute dependencies are calculated to determine channel weights, which are dynamically adjusted to highlight key channel information most relevant to cavitation faults. This process not only optimizes feature extraction but also significantly enhances the interpretability of the network model. (3) Convolutional layers. The convolutional layer module consists of two one-dimensional convolutional layers designed to extract local features from the input signal. The ReLU activation function is then applied to provide nonlinear transformation capabilities, enabling the model to learn more complex feature relationships. Concurrently, data normalization is employed to accelerate training convergence and improve the model’s overall stability. (4) Pooling layers. Max pooling and global average pooling are implemented. These operations reduce the number of parameters while preserving the most significant features, thereby enhancing the model’s anti-interference ability. (5) Fully connected layers. Two fully connected layers are employed. The first layer integrates the extracted local

## 179 PDF p. 11: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p11:179:c26b7bae4990)
features into a global representation, while the second layer functions as the classifier for cavitation faults. A Dropout layer is also incorporated to further prevent overfitting. (6) Result output layer and RS rule-based auxiliary decision-making layer. This layer outputs the classification results for cavitation faults. Based on rough set theory, we first construct the initial decision table for piston pump cavitation faults. Then, through data discretization, we obtain a discrete decision table. Next, we apply genetic algorithms for attribute reduction, extracting the minimal reduced attribute set and its corresponding decision rules. These rules are used to assist in cavitation fault diagnosis, effectively enhancing the stability, interpretability, and credibility of the RSAW-CNN model. This approach meets the industrial demand for trustworthy artificial intelligence models.

## 180 PDF p. 11: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p11:180:da39584f0cb5)
Table 2 presents the parameters of the fault diagnosis model. The configured model

## 181 PDF p. 11: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p11:181:72a7e518bae8)
parameters primarily include input shape, rough set attribute weighted layer, convolution layer, pooling layer, dense layer, Softmax layer, and optimizer.

## 182 PDF p. 12: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p12:182:efb69d931a0f)
Table 2. Parameters of the RSAW-CNN-based cavitation fault diagnosis model.

## 183 PDF p. 12: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p12:183:cf8662f52a0c)
Model 1D CNN Input shape (4800, 5)

## 184 PDF p. 12: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p12:184:e93e7d72f924)
Rough set attribute weighted layer Initial weight = [0.343707, 0.339648,

## 185 PDF p. 12: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p12:185:6aef86b561fa)
0.125846, 0.096075, 0.094724]

## 186 PDF p. 12: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p12:186:a6ea2a21de9c)
Convolution layer 1 Filters = 16, Kernel size = 3,

## 187 PDF p. 12: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p12:187:5a6dabb7885c)
Activation = ‘ReLU’

## 188 PDF p. 12: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p12:188:6b8db4b0bb42)
Max pooling layer Pool size = 2

## 189 PDF p. 12: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p12:189:ca5a341fe0b5)
Convolution layer 2 Filters = 32, Kernel size = 3,

## 190 PDF p. 12: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p12:190:5a6dabb7885c)
Activation = ‘ReLU’

## 191 PDF p. 12: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p12:191:919b4e6329c4)
Global average pooling Pool size = 2

## 192 PDF p. 12: 5.1. Fault Diagnosis Model (41c2ae2de0b3d972:p12:192:137eb3b970a3)
Dense layer 1 Dropout (0.3) + ReLU Dense layer 2 Dropout (0.2) + ReLU Softmax layer Classification of Cavitation Failures Optimizer Adam

## 193 PDF p. 12: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p12:193:af6bc577ec77)
5.2. Fault Diagnosis Process The piston pump operates at an outlet pressure of 30 MPa and a rotational speed of 1800 r/min. Cavitation of varying degrees is induced by adjusting the inlet pressure of the

## 194 PDF p. 12: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p12:194:9113dc765131)
piston pump. Specifically, inlet pressures of 0.4 MPa, 0.3 MPa, 0.2 MPa, and 0.1 MPa are set,

## 195 PDF p. 12: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p12:195:5086947be6f9)
which represent four cavitation levels: normal, no cavitation, mild cavitation, and severe cavitation. A total of 4800 datasets are collected across the four cavitation levels (one set corresponding to a 5 s continuous operation cycle of the piston pump), with 1200 sets per level to ensure balanced sample distribution. Among these, training samples constitute 80% of the total (3840 sets) for model training and parameter optimization, while test samples comprise the remaining 20% (960 sets) for independent validation of diagnostic

## 196 PDF p. 12: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p12:196:8d8c0723a18d)
performance, as shown in Table 3.

## 197 PDF p. 12: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p12:197:a9462ce4f7ca)
Table 3. Four cavitation levels and fault data.

## 198 PDF p. 12: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p12:198:a3fad847639b)
Inlet Pressure (MPa) Cavitation Rate (%) Cavitation Severity Total Samples Training Samples Test Samples

## 199 PDF p. 12: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p12:199:641adb0212c5)
0.4 MPa 0 Normal 1200 960 240

## 200 PDF p. 12: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p12:200:2ba737051d7b)
0.3 MPa 1.0% Mild 1200 960 240

## 201 PDF p. 12: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p12:201:fae55184aa1d)
0.2 MPa 2.0% Moderate 1200 960 240

## 202 PDF p. 12: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p12:202:d9e561242134)
0.1 MPa 8.0% Severe 1200 960 240

## 203 PDF p. 12: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p12:203:b4757a949b05)
This paper applies wavelet transform noise filtering to the acquired signals. The dbN wavelet family is selected for signal decomposition and reconstruction. The signal undergoes five-level decomposition and reconstruction using wavelet basis functions. The noise-reduced signals achieve a signal-to-noise ratio exceeding 30 dB, demonstrating effective noise reduction. Computing attribute weights and extracting rules based on rough set theory. Features are extracted based on the rough set theory. The domain U represents 4800 sample datasets. The conditional attributes C1–C5 are outlet pressure, outlet flow rate, inlet flow rate, piston chamber pressure, and piston chamber volume. The decision attribute D is categorized as normal, slight cavitation, moderate cavitation, and severe cavitation, labeled as classes 0, 1, 2, and 3, respectively. This constructs the decision table for cavitation faults, as shown in

## 204 PDF p. 12: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p12:204:070926343a4f)
Table 4.

## 205 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:205:d2c42af13967)
Table 4. Decision table for cavitation failures.

## 206 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:206:712d6f7ed5ea)
Samples C 1 C2 C3 C4 C5 D

## 207 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:207:f55e79e156a5)
1 30.000486 32.717197 28.460391 0.194822 0.001425 0

## 208 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:208:b598d52f1891)
2 29.998681 32.825382 29.805336 0.193485 0.001429 0

## 209 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:209:e777e6957c85)
. . . . . . . . . . . . . . . . . . . . .

## 210 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:210:d539a197af59)
601 29.997748 32.008094 29.603951 0.098347 0.001444 1

## 211 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:211:9576a02b9e78)
602 29.995564 31.560013 30.328955 0.080565 0.001451 1

## 212 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:212:e777e6957c85)
. . . . . . . . . . . . . . . . . . . . .

## 213 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:213:e9b2ea6f7c27)
4800 30.002306 30.606237 38.107013 0.042861 0.002342 3

## 214 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:214:09e45c91520e)
The core of rough set theory lies in indistinguishable relations and equivalence classes, requiring the discretization of continuous attributes. Signals such as the outlet pressure of the piston pump are continuous and must be discretized. After equidistant discretization of the decision table for piston pump cavitation faults, the resulting discrete cavitation table

## 215 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:215:7d4d03bfb08f)
is shown in Table 5.

## 216 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:216:6bd03b2a1550)
Table 5. Discrete cavitation table for piston pump.

## 217 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:217:712d6f7ed5ea)
Samples C 1 C2 C3 C4 C5 D

## 218 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:218:e5d16ec82345)
1 1 3 1 0 0 0

## 219 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:219:985c036e5629)
2 1 3 2 0 0 0

## 220 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:220:e777e6957c85)
. . . . . . . . . . . . . . . . . . . . .

## 221 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:221:026cd7f208d1)
601 1 3 1 0 0 1

## 222 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:222:4e9b88c4860b)
602 1 3 1 0 0 1

## 223 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:223:e777e6957c85)
. . . . . . . . . . . . . . . . . . . . .

## 224 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:224:b51de550ef85)
4800 1 3 3 0 1 3

## 225 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:225:c675f5627f32)
The attribute importance and weights for the five input channels (conditional at-

## 226 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:226:0ddff2b4f441)
tributes) are calculated according to Equation (16), as shown in Table 6.

## 227 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:227:a5b6e433437f)
Table 6. Rough set attribute weight table.

## 228 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:228:54262ecdeac5)
Condition Attribute Attribute Importance Weight Condition attribute 1 0.105833 0.343707 Condition attribute 2 0.104583 0.339648 Condition attribute 3 0.038750 0.125846 Condition attribute 4 0.029583 0.096075 Condition attribute 5 0.029167 0.094724 Compared to classical attribute reduction algorithms, the genetic algorithm is more suitable for handling large-scale and high-dimensional data, and it is less prone to becoming trapped in local optima, thereby having a higher probability of finding the global optimal reduction subset. Using attribute reduction based on the genetic algorithm, five reduced conditional attributes are obtained: outlet pressure, outlet flow rate, inlet flow rate, piston chamber pressure, and piston chamber volume. We have explicitly set the key parameters of the genetic algorithm. The population size is 335; the maximum number of iterations is 200; the crossover method adopts single-point crossover with a crossover probability of 0.8; the mutation method uses bit-flipping mutation with a mutation probability of 0.01. Meanwhile, we have clarified the core mechanism of the algorithm: each individual is encoded as a binary string, whose length is equal to the number of original conditional attributes. A bit value of 1 indicates that the corresponding attribute is selected into the reduced subset,

## 229 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:229:577178205c8f)
while 0 indicates elimination. The fitness function is defined as Fitness = 0.9 × classification

## 230 PDF p. 13: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p13:230:a821851a8f52)
accuracy + 0.1 × (1 − reduction rate). This function aims to balance classification accuracy

## 231 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:231:53ba8845f56f)
and the parsimony of the attribute set, where classification accuracy refers to the accuracy of the decision table composed of the subset obtained through rough set classification, and reduction rate is the ratio of the size of the reduced subset to the size of the original attribute set. The weight coefficient of 0.9 implies that we prioritize maintaining high classification performance. Retaining the reduced attributes and removing duplicate rows yields the

## 232 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:232:da79365b5b34)
minimal decision table presented in Table 7.

## 233 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:233:11e800d30ebf)
Table 7. Minimal decision table.

## 234 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:234:712d6f7ed5ea)
Samples C 1 C2 C3 C4 C5 D

## 235 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:235:e5d16ec82345)
1 1 3 1 0 0 0

## 236 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:236:985c036e5629)
2 1 3 2 0 0 0

## 237 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:237:e777e6957c85)
. . . . . . . . . . . . . . . . . . . . .

## 238 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:238:1ef23f8aa8c0)
65 1 3 1 0 0 1

## 239 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:239:4325061d96a1)
66 1 3 2 0 0 1

## 240 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:240:e777e6957c85)
. . . . . . . . . . . . . . . . . . . . .

## 241 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:241:9f7a854d8712)
335 1 2 1 0 1 3

## 242 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:242:399e0114c6d0)
The decision rules derived from rough sets are shown in Table 8. Each rule consists of

## 243 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:243:173af30fe2af)
conditional attributes (different monitoring features) and a decision attribute (cavitation fault type or severity), forming a conditional logic. For example, Rule 1 can be interpreted as follows: If the outlet pressure is in the range of 29.9701 MPa to 30.0237 MPa, the outlet

## 244 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:244:cfc449f3b4d4)
flow rate is in 30.4636 mL/r to 34.3511 mL/r, the inlet flow rate is in 24.2675 mL/r to 29.7890

## 245 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:245:dd43246636ac)
mL/r, the piston chamber pressure is in 0.0576 MPa to 7.7585 MPa, and the piston chamber volume is in 0.0019 L to 0.0024 L, then the decision result is normal. The Right-Hand Side Coverage is 0.016667, and the RHS Accuracy is 0.454545. These rules transform the implicit features of piston pump cavitation faults into interpretable quantitative interval logic. In practical decision-making support, they not only provide a method to quickly determine fault types based on parameter intervals but also quantify the reliability of each rule through coverage and accuracy indicators.

## 246 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:246:f136a4c5ec83)
Table 8. Decision rules.

## 247 PDF p. 14: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p14:247:1a8462a5e01d)
Number Rule Right-Hand Side Coverage Right-Hand Side Accuracy 1 If C1 ranges from 29.9701 to 30.0237, C2 ranges from 30.4636 to 34.3511, C3 ranges from 24.2675 to 29.7890, C4 ranges from 0.0576 to 7.7585 and C5 ranges from 0.0019 to 0.0024, then fault(0) 0.016667 0.454545 2 If C1 ranges from 29.9701 to 30.0237, C2 ranges from 30.4636 to 34.3511, C3 ranges from 24.2675 to 29.7890, C4 ranges from 0.0576 to 7.7585 and C5 ranges from 0.0019 to 0.0024, then fault(1). 0.02 0.545455 3 If C1 ranges from 29.9701 to 30.0237, C2 ranges from 30.4636 to 34.3511 C3 ranges from 18.7459 to 24.2675, C4 ranges from 0.0001 to 7.7585 and C5 ranges from 0.0019 to 0.0024, then fault(2). 0.011667 1.0 . . . . . . . . . 45 If C1 ranges from 29.9701 to 30.0237, C2 ranges from 18.8012 to 22.6887, C3 ranges from 18.7459 to 24.2675, C4 ranges from 23.3907 to 31.2067 and C5 ranges from 0.0014 to 0.0019, then fault(3). 0.01 1.0

## 248 PDF p. 15: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p15:248:a68074469575)
To mitigate the effects of random variations, ten trials are conducted to improve the reliability and accuracy of the results. The loss rate and accuracy of the RSAW-CNN

## 249 PDF p. 15: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p15:249:f65d34a746a8)
diagnostic method are presented in Figure 8.

## 250 PDF p. 15: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p15:250:8e5e42365a19)
(a) (b)

## 251 PDF p. 15: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p15:251:a6cc71c93cf1)
0 10 20 30 40 50 60−0.2

## 252 PDF p. 15: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p15:252:5c7f5223ad81)
0.0 0.2 0.4 0.6 0.8 1.0 1.2 1.4 1.6 RS-CNN Loss Epoch

## 253 PDF p. 15: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p15:253:8e7eab648a8b)
0 10 20 30 40 50 60

## 254 PDF p. 15: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p15:254:e609bd87a0ab)
Accuracy (%) Epoch RS-CNN 100 80 60 40 20

## 255 PDF p. 15: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p15:255:f4797d390b85)
Figure 8. Experimental results of the RSAW-CNN: (a) Loss; (b) Accuracy.

## 256 PDF p. 15: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p15:256:e425844541c8)
In Figure 8a, as the number of epochs increases, the loss rate gradually decreases and

## 257 PDF p. 15: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p15:257:228faa641821)
tends to be stable and finally stabilizes close to 0. This indicates that the prediction error of the model for the fault diagnosis task is continuously reduced, and the learning effect

## 258 PDF p. 15: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p15:258:6050d53008d6)
is good. From Figure 8b, it can be seen that the accuracy of the RSAW-CNN model rises

## 259 PDF p. 15: 5.2. Fault Diagnosis Process (41c2ae2de0b3d972:p15:259:eb671c5bea9b)
rapidly with the increase in epochs. After the number of epochs reaches a certain value (about 22), the accuracy gradually becomes stable and finally stabilizes at a high level close to 100%. This shows that the model can perform fault diagnosis very accurately and has high classification performance.

## 260 PDF p. 15: 5.3. Comparative Analysis (41c2ae2de0b3d972:p15:260:2746b5ce47f5)
5.3. Comparative Analysis To validate the effectiveness of the proposed RSAW-CNN model, a comparative analysis has been carried out with five diagnostic approaches: Backpropagation Neural Network (BPNN), Residual Neural Network (ResNet), conventional Convolutional Neural Network (CNN), CNN-SENet (a CNN incorporating a squeeze-and-excitation attention mechanism) [35], and the proposed RSAW-CNN model. To maintain consistency, the CNN architecture and input data remain identical for all models. The input data comprises five-channel cavitation fault signals collected from a piston pump, with 3840 samples used for training and 960 for testing. Each experiment has been repeated ten times, and the average of the results is considered as the final outcome.

## 261 PDF p. 15: 5.3. Comparative Analysis (41c2ae2de0b3d972:p15:261:ac3220224505)
Figure 9 illustrates the loss and accuracy curves of the five diagnostic methods. The

## 262 PDF p. 15: 5.3. Comparative Analysis (41c2ae2de0b3d972:p15:262:cf0236f0f06c)
loss values of all methods eventually approach zero, which indicates no overfitting occurs. Among them, the RSAW-CNN model demonstrates the best performance, showing higher stability and superior diagnostic accuracy compared to the other four methods. In the later training stages, the loss of the proposed RSAW-CNN model converges to a value close to zero (0.006). The accuracy reaches 100% by the 22nd epoch and remains stable afterwards. The CNN-SENet model exhibits the second-best performance, while the baseline CNN outperforms ResNet. The BPNN model displays the lowest performance among all the methods compared.

## 263 PDF p. 15: 5.3. Comparative Analysis (41c2ae2de0b3d972:p15:263:d0284f991017)
As shown in Figure 10, Figure 10a–e illustrate the diagnostic performance of five

## 264 PDF p. 15: 5.3. Comparative Analysis (41c2ae2de0b3d972:p15:264:6677c2b2ab28)
methods (BPNN, ResNet, CNN, CNN-SENet, and RSAW-CNN) for cavitation faults via confusion matrices. The vertical axis displays the model’s diagnostic results, while the horizontal axis shows the actual fault labels. The labels NM, SC, MC, and LC denote the following: NM for Normal Condition, SC for Slight Cavitation, MC for Moderate Cavita-

## 265 PDF p. 16: 5.3. Comparative Analysis (41c2ae2de0b3d972:p16:265:d2a54007ca5f)
tion, and LC for Severe Cavitation. The BPNN model struggles to accurately distinguish between Normal Condition and Slight Cavitation, as well as between Slight Cavitation and Moderate Cavitation. The ResNet and CNN models also fail to accurately differentiate between Normal Condition and Slight Cavitation, while CNN-SENet cannot precisely iden- tify Moderate and Severe Cavitation. The primary reasons are as follows: the BPNN model is prone to local optimization issues; the ResNet model suffers from low computational efficiency due to its complex parameters; and the pure CNN treats the importance of each channel as equivalent, failing to capture subtle differences in weak faults, thereby generat- ing diagnostic errors and resulting in inconsistent fault identification capabilities. As shown

## 266 PDF p. 16: 5.3. Comparative Analysis (41c2ae2de0b3d972:p16:266:597800e4928b)
in Figure 10e, compared to the other four methods, RSAW-CNN can accurately identify

## 267 PDF p. 16: 5.3. Comparative Analysis (41c2ae2de0b3d972:p16:267:64098e531264)
cavitation faults across all categories. The model demonstrates robust performance and high diagnostic accuracy, making it well-suited for piston pump cavitation fault diagnosis. (a) (b)

## 268 PDF p. 16: 5.3. Comparative Analysis (41c2ae2de0b3d972:p16:268:8e7eab648a8b)
0 10 20 30 40 50 60

## 269 PDF p. 16: 5.3. Comparative Analysis (41c2ae2de0b3d972:p16:269:2f11e1b06a69)
0.0 0.2 0.4 0.6 0.8 1.0 1.2 1.4

## 270 PDF p. 16: 1.6 BPNN (41c2ae2de0b3d972:p16:270:83f0940856c5)
1.6 BPNN ResNet CNN CNN-SENet RSAW-CNN Epoch Loss

## 271 PDF p. 16: 1.6 BPNN (41c2ae2de0b3d972:p16:271:8e7eab648a8b)
0 10 20 30 40 50 60

## 272 PDF p. 16: 1.6 BPNN (41c2ae2de0b3d972:p16:272:f1cb61771534)
BPNN ResNet CNN CNN-SENet RSAW-CNN 100 80 60 40 20 Accuracy (%) Epoch

## 273 PDF p. 16: 1.6 BPNN (41c2ae2de0b3d972:p16:273:cd66058836f1)
Figure 9. Comparison of test results for different diagnostic methods: (a) Loss; (b) Accuracy.

## 274 PDF p. 16: 1.6 BPNN (41c2ae2de0b3d972:p16:274:80b966b12a33)
(a) (b) (c) (d) (e)

## 275 PDF p. 16: 1.6 BPNN (41c2ae2de0b3d972:p16:275:bd37879b99b8)
Figure 10. Confusion matrix for five fault diagnosis methods: ( a) BPNN; ( b) ResNet; ( c) CNN;

## 276 PDF p. 16: 1.6 BPNN (41c2ae2de0b3d972:p16:276:39fa485b4fb9)
(d) CNN-SENet; (e) RSAW-CNN.

## 277 PDF p. 17: 1.6 BPNN (41c2ae2de0b3d972:p17:277:32d135d8a450)
The proposed RSAW-CNN method employs a rough set theory-weighted convolu- tional neural network diagnostic approach. It focuses more on critical information across multiple channels, allocates weights rationally, and utilizes rough set decision rules to assist diagnosis. This enables accurate identification of cavitation faults across various categories,

## 278 PDF p. 17: 1.6 BPNN (41c2ae2de0b3d972:p17:278:38124b9ba8e2)
enhancing the interpretability and reliability of fault diagnosis. Figure 11 shows the av-

## 279 PDF p. 17: 1.6 BPNN (41c2ae2de0b3d972:p17:279:b0725e8f54a6)
erage accuracy across ten trials on the dataset. The BPNN method achieves an average accuracy of 83.33%, the ResNet method reaches 88.37%, the CNN method attains 91.72%, and the CNN-SENet method achieves 93.80%. Comparative analysis with other methods demonstrates that the RSAW-CNN method exhibits significant advantages in performance metrics such as accuracy and training speed, with an average accuracy of 99.2%. Compared to the BPNN, ResNet, CNN, and CNN-SENet methods, its average accuracy has improved

## 280 PDF p. 17: 1.6 BPNN (41c2ae2de0b3d972:p17:280:1a73d09c8261)
by 15.87%, 10.83%, 7.48%, and 5.40%, respectively. This validates the proposed method’s

## 281 PDF p. 17: 1.6 BPNN (41c2ae2de0b3d972:p17:281:e1806a10a4aa)
significant advantages in diagnosing cavitation faults in piston pumps. 0 25 50 75 100 125 BPNN ResNet CNN CNN-SENet RSAW-CNN Frequency Accuracy (%) 10987654321

## 282 PDF p. 17: 1.6 BPNN (41c2ae2de0b3d972:p17:282:c2d4f5a2d57e)
83.33% 88.37% 91.72% 93.38% 99.20%

## 283 PDF p. 17: 1.6 BPNN (41c2ae2de0b3d972:p17:283:553176f8c3ea)
Figure 11. Average accuracy of three methods.

## 284 PDF p. 17: 6. Conclusions (41c2ae2de0b3d972:p17:284:d0ff32992e3d)
6. Conclusions The proposed rough set attribute weighted convolutional neural network (RSAW- CNN) model does not rely on prior knowledge. It assigns weights to each channel sensor based on conditional attribute weights, enabling the model to focus on important condi- tional attributes and enhance classification performance. The model learns classification rules from data, embodying them as weights, thereby improving model interpretability and credibility. Through multiple experiments, the RSAW-CNN fault diagnosis model demonstrated high accuracy for piston pump cavitation diagnosis, achieving an average accuracy of 99.2% with stable convergence. Compared to the BPNN, ResNet, CNN, and

## 285 PDF p. 17: 6. Conclusions (41c2ae2de0b3d972:p17:285:a0cb49336870)
CNN-SENet, its average accuracy has improved by 15.87%, 10.83%, 7.48%, and 5.40%,

## 286 PDF p. 17: 6. Conclusions (41c2ae2de0b3d972:p17:286:442b11c1a7a5)
exhibiting higher accuracy and greater stability. The RSAW-CNN fault diagnosis method employs rough set theory to extract rules for auxiliary diagnosis. While ensuring high accuracy, it significantly enhances the reliability and credibility of the diagnostic process, aligning with industry demands for trustworthy AI. This fully demonstrates the method’s application value in future industrial equipment health management, driving axial piston pump fault diagnosis toward smarter, more reliable, and more efficient solutions. Author Contributions: Conceptualization, M.L. and Z.L.; methodology, M.L.; software, J.C.; valida- tion, M.L., Z.L. and W.J.; formal analysis, Z.M.; investigation, L.M.; resources, Z.L.; data curation, M.L.; writing—original draft preparation, M.L.; writing—review and editing, Z.L.; visualization, J.C.; supervision, Z.M.; project administration, Y.K.; funding acquisition, Z.L. All authors have read and agreed to the published version of the manuscript.

## 287 PDF p. 18: 6. Conclusions (41c2ae2de0b3d972:p18:287:c739963d567b)
Funding: This research was funded by Shanxi Province Major Science and Technology Special Projects Program: Open Bidding for Talents (202401150102004), Shanxi Provincial Key R&D Program Project (202202100401021), Provincial Graduate Education Innovation Program Project (2024KY630) and Scientific and Technological Innovation Programs of Higher Education Institutions in Shanxi (2023L444). Institutional Review Board Statement: Not applicable. Informed Consent Statement: Not applicable. Data Availability Statement: The original contributions presented in the study are included in the article, further inquiries can be directed to the corresponding author. Conflicts of Interest: The authors declare no conflicts of interest. Abbreviations The following abbreviations are used in this manuscript: CFD Computational Fluid Dynamics CNN Convolutional Neural Networks 1D CNN One-dimensional Convolutional Neural Networks CNN-SENet Convolutional Neural Networks Squeeze-and-Excitation Networks LC Severe Cavitation MC Moderate Cavitation NM Normal State RSAW-CNN Rough Set Attribute Weighted Convolutional Neural Network SC Slight Cavitation
