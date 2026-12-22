# A reduced-order physical digital twin of an HTST pasteurization pilot plant for industrial maintenance and control training: experimental identification and fault detection with automatic shutdown

Authors: Álvar-Ginés Legaz-Aparicio
Source: https://manualmechanic.invalid/local-source/b82412310a1bfe2ecdb128ba91c78ed953c84b6d25c2a4ba401b3fc9d955107a
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (b82412310a1bfe2e:p1:1:617653a1cd9b)
Abstract This article presents a methodology for developing digital twins based on reduced-order physical models and applies it to the Armfield PCT23 high-temperature short-time (HTST) pasteurization pilot plant, used in industrial maintenance and control training. The plant was upgraded with an in-house data acquisition and control system, operated from a web interface. A model based on energy balances was formulated and its coefficients were fitted with tests on the real plant, using only the standard instrumentation. The fitted model runs in real time alongside the plant as a digital twin: at every instant it compares what is measured with what is expected, detects faults and shuts the plant down, and makes it possible to analyse how the plant deviates from its expected behaviour in different operating scenarios. It reproduced the calibration tests with a root-mean-square error of 0.44 to 1.90◦Cand a 70 min validation test, at other speeds and powers, with 0.25 to 0.26◦C, in both cases without false alarms at the adopted threshold. On a virtual plant it detected the faults of the heater and of the product pump in 147 and 5 s. The methodology is potentially transferable to other plants with limited instrumentation, and in training faults can be studied on the virtual plant without risk. Keywords:digital twin, HTST pasteurization, lumped-parameter model, system identification, industrial maintenance and control training, model-based fault detection

## 2 PDF p. 1: 1. Introduction (b82412310a1bfe2e:p1:2:203ebd664a29)
1. Introduction A digital twin is a virtual representation of a physical system connected to it by a data flow, so that the model follows the state of the system during its operation (Grieves and Vickers, 2017; Wright and Davidson, 2020). Kritzinger et al. (2018) distinguish three levels according to how automated that flow is: thedigital modeldoes not exchange data automatically with the system; thedigital shadowreceives them but does not act on it; and thedigital twinexchanges them in both directions and can act on it. Although the concept is general, digital twins originated in the aerospace and defence sector, to predict the structural life of aircraft from their sensor data (Glaessgen and Stargel, 2012; Tuegel et al., 2011), and they are also used throughout the life cycle of ships (Mauro and Kana, 2023; Madusanka et al., 2023). In recent years they have spread to industry (Tao et al., 2019; Fuller et al., 2020; Rasheed et al., 2020): in the process industry, for monitoring, optimization and maintenance (Perno et al., 2022; Errandonea et al., 2020), and in the food industry, as an evolution of process models (Verboven et al., 2020). Within the food industry, high-temperature short-time (HTST) pasteurization with plate heat exchangers, the subject of this work, has numerous dynamic models, but they are oriented towards ∗Corresponding author. Email address:alvargines.legaz@murciaeduca.es(Álvar-Ginés Legaz-Aparicio) arXiv:2612.07605v1 [eess.SY] 4 Dec 2026

## 3 PDF p. 2: 1. Introduction (b82412310a1bfe2e:p2:3:b55a174cb8dd)
control (Ibarrola et al., 1998, 2002; Negiz et al., 1996; Khadir and Ringwood, 2003; Morison, 2005),

## 4 PDF p. 2: 1. Introduction (b82412310a1bfe2e:p2:4:eef7b370b4c1)
including some on the PCT23 itself (Rosich and Ocampo-Martinez, 2015; Karimi Pour et al., 2017), or towards simulation of the pasteurizer and its heat exchangers (Gutierrez et al., 2014; Georgiadis and Macchietto, 2000; Mathisen et al., 1994; Michel and Kugi, 2013). Monitoring, when it has been addressed, has been statistical, data-based and without a physical model (Negiz et al., 1998). Monitoring with a physical model is based on comparing the plant measurements with the model predictions: their difference, the residual, is evaluated with amplitude and persistence criteria (Isermann, 2006; Venkatasubramanian et al., 2003; Gertler, 1998). The main difficulty is to distinguish the deviations due to the limitations of the model from those caused by a fault (Chen and Patton, 1999), which requires identifying the parameters with plant measurements, validating them with data independent of those used in the fit (Ljung, 1999) and analysing their identifiability (Walter and Pronzato, 1997; Brun et al., 2001; Raue et al., 2009). Pilot plants are a suitable environment for addressing these problems, because they reproduce industrial processes at a reduced scale and, combined with simulators and digital twins, they also make it possible to study abnormal situations in teaching without compromising the installation (Liljaniemi and Paavilainen, 2020; Heradio et al., 2016; Gomes and Bogosyan, 2009). Dynamic

## 5 PDF p. 2: 1. Introduction (b82412310a1bfe2e:p2:5:71a250725b3e)
models calibrated with measurements from a real installation also serve as benchmark platforms for comparing process control strategies (Rodríguez-Miranda et al., 2026). In this context, the present work proposes a methodology for developing a digital twin based on a reduced- order physical model, which integrates data acquisition, parameter identification, simulation and real-time monitoring with the original instrumentation of the plant. The methodology is applied to the PCT23 pilot plant of the CIFP Politécnico de Cartagena, used in the Higher Technician programmes in Industrial Chemistry and in Electronic Maintenance; its steps do not depend on this process and are potentially transferable to other industrial processes with limited instrumentation.

## 6 PDF p. 2: 1. Introduction (b82412310a1bfe2e:p2:6:60b3cf297a99)
Section 2 describes the plant and its upgrade; Section 3, the model; Sections 4 and 5, the

## 7 PDF p. 2: 1. Introduction (b82412310a1bfe2e:p2:7:1c8ec2e45d64)
tests and the parameter fit; Section 6, the digital twin, fault detection and its validation; and Sections 7 and 8, the discussion and the conclusions.

## 8 PDF p. 2: 2. Experimental platform and digital twin architecture (b82412310a1bfe2e:p2:8:83c553dc198f)
2. Experimental platform and digital twin architecture Beforeformulatingthemodel, it isworth describingtheplantitrepresentsand theenvironment in which it runs. This section presents the instrumentation of the PCT23, the control that operates it and the architecture through which the model is connected to it at the integration levels of Kritzinger et al. (2018).

## 9 PDF p. 2: 2.1. Plant and instrumentation (b82412310a1bfe2e:p2:9:e30f1a8964f6)
2.1. Plant and instrumentation In the upgraded PCT23, the original control module has been replaced by an in-house acquisition board. The plant has a plate heat exchanger with three countercurrent sections (heating, regeneration and cooling), a holding tube and a water heating unit with an electrical

## 10 PDF p. 2: 2.1. Plant and instrumentation (b82412310a1bfe2e:p2:10:3863a116e9de)
heater (Table 1). The product pump N1 draws the product from tank A or B (solenoid valve

## 11 PDF p. 2: 2.1. Plant and instrumentation (b82412310a1bfe2e:p2:11:6eee9f472c3f)
SOL2) and pumps it through the cold side of the regeneration section and through the heating section, to which pump N2 supplies hot water in a closed loop from the unit. After the holding tube, SOL1 determines the destination: indiversionthe product returns to the tank; inforward flow(production) it passes through the hot side of the regeneration section and leaves through the cooling section, which is cooled with mains water when SOL3 is open. The probes measure the temperature at the holding tube outlet (T1), in the heating unit (T2), at the product outlet (T3) and at the product outlet of the heating section (T4). Probe T5 does not follow the product:

## 12 PDF p. 2: 2.1. Plant and instrumentation (b82412310a1bfe2e:p2:12:91cc6236cb22)
it remained between 19 and 23◦Cin E0 and between 18 and 27◦Cin E1 and E2, with the

## 13 PDF p. 2: 2.1. Plant and instrumentation (b82412310a1bfe2e:p2:13:4d79f006a88c)
product above 50◦C, so it is not in the product path and is not used in this work.

## 14 PDF p. 3: 2.1. Plant and instrumentation (b82412310a1bfe2e:p3:14:89d268c10c70)
Table 1: Instrumentation and actuators of the upgraded PCT23 involved in the model and in the detector.

## 15 PDF p. 3: 2.1. Plant and instrumentation (b82412310a1bfe2e:p3:15:1493dde124f8)
Element Characteristics

## 16 PDF p. 3: 2.1. Plant and instrumentation (b82412310a1bfe2e:p3:16:77bbb53273b8)
T1–T5 0–1.5 V probes for 0–150 ◦C, 10-bit converter (resolution of 0.32◦C)

## 17 PDF p. 3: 2.1. Plant and instrumentation (b82412310a1bfe2e:p3:17:46d21aeb5fc0)
F1 Product flowmeter, 0–1500 ml/min; the reading of 4.41 ml/min with the pump stopped is subtracted N1, N2 Product (peristaltic) and hot-water pumps; speed by PWM between 50 and 100 %

## 18 PDF p. 3: 2.1. Plant and instrumentation (b82412310a1bfe2e:p3:18:bbdb8d46a879)
Heater 2 kW nominal (1.52 kW measured; Table 3); power by burst firing of mains cycles

## 19 PDF p. 3: 2.1. Plant and instrumentation (b82412310a1bfe2e:p3:19:e7b1423ee729)
in 1 s windows; the command expires after 15 s if not renewed SOL1, SOL2, SOL3 Diversion or forward flow; tank A or B; cooling water Protections Heating unit thermostat (opens at 70◦C), levels, T2 out of range, emergency stop and safe state, in the gateway Communication MQTT on a local network; measurements every second The input/output board is controlled by a Raspberry Pi that acts as a gateway and executes the protections, so that they are applied regardless of the origin of the commands. The gateway communicates with a server via MQTT, a protocol standardized as ISO/IEC 20922 (ISO/IEC, 2016) and common in Industry 4.0 (Profanter et al., 2019); this type of upgrade with open communications is a low-cost way of incorporating existing equipment into cyber-physical systems (Lins and Oliveira, 2020). The operator operates the plant from a web SCADA (Fig. 1).

## 20 PDF p. 3: 2.1. Plant and instrumentation (b82412310a1bfe2e:p3:20:8acf36f368db)
Figure 1: Mimic diagram of the PCT23 SCADA with the plant running: instant of test E2 with N1 at 75 %, N2

## 21 PDF p. 3: 2.1. Plant and instrumentation (b82412310a1bfe2e:p3:21:a93f2ac2ef4d)
at 100 % and the heater on at 75 %, with the product in diversion. Hot water is drawn in orange and the product in green; each probe’s reading appears next to it. The pumps, the solenoid valves and the heater are operated by clicking on them in the diagram itself, with the speed and power controls on the left.

## 22 PDF p. 3: 2.2. Control (b82412310a1bfe2e:p3:22:5cec34ff41df)
2.2. Control Control runs on the server. In manual mode the operator controls the heater, the pumps and the solenoid valves from the mimic diagram. In automatic mode, T1 is regulated with an on–off control with hysteresish on T1 or T2, or with a cascade in which a PI loop computes the T2 setpoint (saturated between 27◦Cand a ceiling T2,max, 60◦Cby default, below the thermostat) and an inner on–off loop tracks it. The product switches to forward flow when T1 reaches its setpoint and returns to diversion when it fallsh below it; SOL3 follows SOL1. Any anomaly of the gateway or of the communication disables the control and leaves the heater off, the product in diversion and SOL3 closed.

## 23 PDF p. 4: 2.3. Twin architecture and integration levels (b82412310a1bfe2e:p4:23:f2980eedefff)
2.3. Twin architecture and integration levels The server acts as a bridge between the browser and the MQTT broker (Fig. 2). On the same mimic diagram there are four screens: theoperationscreen, without a model; thesimulator, a digital model in the sense of Kritzinger et al. (2018) which in the current version uses the design model prior to identification; thedigital shadow, which, after a synchronization stage (Section 6.3), integrates the identified model with the same commands and the same flow rate as the plant, shows the expected value next to each measurement together with the predicted times of the phases, and generates alarms; and thedigital twin, identical, but in which an alarm shuts the plant down (Section 6.3). In industrial maintenance and control training, the four screens allow a progressive use: operating the plant on the operation screen, rehearsing the sequence of manoeuvres on the simulator before performing it on the plant, comparing each measurement with its expected value on the digital shadow, and seeing on the twin how an alarm shuts the plant down. Offline, faults can also be reproduced on the virtual plant (Section 6.4) without damaging the equipment. This is the intended use; its effect on learning has not been evaluated (Section 7). PCT23 plant Sensors T1–T5, F1 levels thermostat Actuators N1, N2, heater SOL1–SOL5 Gateway In-house I/O board (replaces the original control module) Raspberry Pi protections and safe state Server MQTT broker

## 24 PDF p. 4: 2.3. Twin architecture and integration levels (b82412310a1bfe2e:p4:24:2f272eb57a48)
Web server and API serves pages and model Automatic control on–off, cascade Browser Operation (/pct23) no model Digital model simulator, no plant Digital shadow (/sombra) model and detector: warns Digital twin (/gemelo) model and detector: stops measurements commands MQTT 1 s HTTP SSE shutdown command (HTTP) via MQTT to the gateway

## 25 PDF p. 4: 2.3. Twin architecture and integration levels (b82412310a1bfe2e:p4:25:d6564c06e100)
Figure 2: Implemented architecture. The gateway reads and operates the plant and communicates via MQTT

## 26 PDF p. 4: 2.3. Twin architecture and integration levels (b82412310a1bfe2e:p4:26:a5f042fcfa20)
with the server, which runs the control and serves the pages and the model code. The model and the detector run in the browser. The dashed line is the automatic shutdown of the twin: a command from the browser to the server, which the server publishes via MQTT for the gateway. The browser integrates the model in 0.5 s steps with the real time elapsed between measure- ments. Since the shutdown command originates in the browser, monitoring only exists while the twin screen is open: the twin is an operator aid and not a safety function, which is still guaranteed by the gateway protections and the thermostat. Moving it to the server is future work (Section 7).

## 27 PDF p. 4: 3. Mathematical model (b82412310a1bfe2e:p4:27:481749d2c563)
3. Mathematical model The mathematical model that describes the operation of the plant of Section 2 is of reduced order: built directly with lumped-parameter balances, with 22 temperatures instead of the continuous profiles of each item of equipment. The balance of a generic control volume is set up first and then applied to the heating unit, to the sections of the plate heat exchanger, to the holding tube and to the feed tank; the equations are then gathered into a global formulation and, finally, their numerical integration is described. The model was built from the lumped-parameter formulations described in the literature for plate heat exchangers and thermal equipment (Bergman et al., 2011; Seborg et al., 2016; Mathisen et al., 1994; Michel and Kugi, 2013). Its structure and its equations were refined iteratively with several artificial intelligence agents (Claude Opus 5.5, by Anthropic), following

## 28 PDF p. 5: 3. Mathematical model (b82412310a1bfe2e:p5:28:31000625a852)
the test, fit and model-improvement cycle described in Section 4.1. The resulting decisions, such as the two-zone heating unit or the discretization of the sections into cells, are justified with the data in Section 5.2.

## 29 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:29:d70e8aa68465)
3.1. Assumptions and balance of a control volume The plant is decomposed into control volumes connected by streams and by exchange surfaces.

## 30 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:30:7a75e77af717)
Water with constantρcp = 4.18Jml −1K−1, perfect mixing, absence of phase changes and

## 31 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:31:12bb51da6e97)
solids at the temperature of the fluid they contain are assumed, so that the effective capacity is

## 32 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:32:7e525b30bb2e)
Ci =ρVicp +Cd,i, as in the lumped capacitance assumption (Bergman et al., 2011, secs. 5.1–5.3).

## 33 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:33:21b5f986a5c3)
The first law for a fixed volume filled with liquid (Bergman et al., 2011, sec. 1.3.1), (Seborg et al., 2016, ch. 2), with losses according to Newton’s law, gives Ci dTi

## 34 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:34:72e421dcfd5a)
dt =P i +

## 35 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:35:be27c7179a61)
∑

## 36 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:36:4c8de42b3bbc)
k∈Ii

## 37 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:37:8305430b259b)
̇mkcp(Tk−T i) +

## 38 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:38:be27c7179a61)
∑

## 39 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:39:876b9ec9c03a)
j∈Ni

## 40 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:40:94e641af623d)
(UA) ij(Tj−T i)−G i(Ti−T a),(1) where Pi is the power supplied (W),Ii the incoming streams, with mass flow rate ̇mk and temperature Tk,Ni the volumes with which it exchanges heat with conductance(UA)ij (W/K) (Bergman et al., 2011, sec. 11.2) andGi the loss conductance (W/K). The fluid leaves at the temperature of the volume, and the equation is also valid without circulation, with the plant

## 41 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:41:0ce15d0f2b9d)
stopped. For a flow rateq in ml/min, ̇mcp =ρcpq/60. Since there is no ambient probe,Ta is set

## 42 PDF p. 5: 3.1. Assumptions and balance of a control volume (b82412310a1bfe2e:p5:42:becbab496535)
in each test to the mean of T1–T4 with the plant at rest at the start: 20.24◦Cin E0, 19.48◦C on the day of E1 and E2, 18.72◦Con that of E3 and 20.3◦Con that of V.

## 43 PDF p. 5: 3.2. Heating unit (b82412310a1bfe2e:p5:43:cea5f053ad23)
3.2. Heating unit Two facts from the preliminary test E0 are incompatible with a single-volume unit: T4 exceeded T2 by up to 12◦C, which would be impossible if the water entered the section at T2,

## 44 PDF p. 5: 3.2. Heating unit (b82412310a1bfe2e:p5:44:b93e35ea7742)
and with the heater off (t≥ 452s) and the pumps stopped (t≥ 900s), T2 rose from 44.2 to

## 45 PDF p. 5: 3.2. Heating unit (b82412310a1bfe2e:p5:45:d5c2d74fa7f4)
46.5◦Cuntil t = 1634s. Both indicate water hotter than T2 next to the heater, so the unit is

## 46 PDF p. 5: 3.2. Heating unit (b82412310a1bfe2e:p5:46:d094f50863a0)
divided into the heater zone (c), from which N2 draws, and the T2 probe zone (w), to which the loop returns: Cc dTc

## 47 PDF p. 5: 3.2. Heating unit (b82412310a1bfe2e:p5:47:0e9ae8e6c884)
dt =ηP eluR + ̇mhcp(Tw−T c) +K cw(Tw−T c)− 1

## 48 PDF p. 5: 3.2. Heating unit (b82412310a1bfe2e:p5:48:c9137a836f03)
2Ghu(Tc−T a),(2) Cw dTw

## 49 PDF p. 5: 3.2. Heating unit (b82412310a1bfe2e:p5:49:b1456818b489)
dt = ̇mhcp(Th,N−T w) +K cw(Tc−T w)− 1

## 50 PDF p. 5: 3.2. Heating unit (b82412310a1bfe2e:p5:50:1bcf39349e6e)
2Ghu(Tw−T a),(3)

## 51 PDF p. 5: 3.2. Heating unit (b82412310a1bfe2e:p5:51:f1c8a563043b)
with Pel the electrical power of the heater at 100 %,uR∈ [0, 1]the applied fraction, η = 1

## 52 PDF p. 5: 3.2. Heating unit (b82412310a1bfe2e:p5:52:2bb603d6e420)
(immersed heater),Th,N the water at the outlet of the heating section,Kcw the conductance between zones (natural convection, also active with the pumps stopped) andGhu the losses, split

## 53 PDF p. 5: 3.2. Heating unit (b82412310a1bfe2e:p5:53:3b2e2bf2576c)
between the zones. The hot-water flow rate is ̇mh =ρq N2n2, withn2 the relative speed of N2

## 54 PDF p. 5: 3.2. Heating unit (b82412310a1bfe2e:p5:54:0774a52f0c74)
and qN2 its maximum flow rate, which is identified. T2 measuresTw. Section 5.2 compares this model with the single-zone one.

## 55 PDF p. 5: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p5:55:ce57209410d7)
3.3. Plate heat exchanger sections With a single volume per stream, the effectiveness of a section with equal flow rates cannot exceed 0.5. Each stream is therefore divided intoN cells traversed in opposite directions, so that cellkof streamafaces cellN+ 1−kof streamb: Ca N dTa,k

## 56 PDF p. 5: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p5:56:fb72ddff0029)
dt = ̇macp(Ta,k−1−T a,k) +UA

## 57 PDF p. 5: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p5:57:2d3752f41f42)
N (Tb,N+1−k−T a,k)− Gx N (Ta,k−T a),(4) Cb N dTb,k

## 58 PDF p. 5: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p5:58:f727676c19d5)
dt = ̇mbcp(Tb,k−1−T b,k) +UA

## 59 PDF p. 5: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p5:59:27e8649b9dab)
N (Ta,N+1−k−T b,k)− Gx N (Tb,k−T a),(5)

## 60 PDF p. 6: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p6:60:528f653b001b)
with Ta,0 and Tb,0 the inlet temperatures, Ca and Cb the capacities of each side, UA the conductance of the section andGx the losses of each side, equal on the four sides of heating and regeneration. The conductances are assumed to be independent of the flow rate, an assumption that was checked with the flow-rate steps of E1 (Section 5.2). At steady state, without losses and with equal flow rates,

## 61 PDF p. 6: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p6:61:56e2707aab65)
εN = NTU

## 62 PDF p. 6: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p6:62:16c7a5eff0cb)
1 + NTU (1 + 1/N),NTU = UA

## 63 PDF p. 6: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p6:63:59ab762d4921)
̇mcp ,(6) which is the effectiveness of the ideal countercurrent exchanger,NTU/(1 +NTU)(Bergman et al.,

## 64 PDF p. 6: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p6:64:c6942df2bc1f)
2011, sec. 11.4), with1/UA ef = 1/UA + 1/(N ̇mcp), bounded byN/(N + 1). The numerical

## 65 PDF p. 6: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p6:65:c91e0d83defd)
integrator reproduces it with an error smaller than10−12 forN between 1 and 64.N = 4is used

## 66 PDF p. 6: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p6:66:ffaeb5bdc88c)
(maximum effectiveness 0.8; Section 5.2). In theheatingsection, the water (h, capacityCh) enters atTc and returns to zonew, and the product (p,C 4) comes from the cold side of the regeneration section. Probe T4 is at the outlet of the section, in the pipe and outside the plates, so it measures a pipe segment of its own (s4): Cs4 dTs4

## 67 PDF p. 6: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p6:67:b63d97c07c26)
dt = ̇mpcp(Tp,N−T s4) +K s4(Tp,N−T s4)−G s4(Ts4−T a),(7)

## 68 PDF p. 6: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p6:68:b2bc59a5c21a)
which, without product flow, only receives heat by conduction (Ks4) and loses it to the ambient (Gs4). Without this segment, T4 was the last product cell, which with N1 stopped and N2 running reaches the hot-water temperature: in E1 the T4 error reached 20◦C. In theregeneration section, the cold side (r, Cr) receives the product from the tank atTA, and the hot side (g, Cg) receives the product from the holding tube only in forward flow; in diversion it has no flow but keeps exchanging heat. Thecoolingsection with SOL3 closed is a volume with losses: C3 dT3

## 69 PDF p. 6: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p6:69:3ca1d8378c9b)
dt =s 1 ̇mpcp(Tg,N−T 3) +K 3(Tg,N−T 3)−G 3(T3−T a),(8)

## 70 PDF p. 6: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p6:70:9102748edea4)
with s1 = 1in forward flow and 0 in diversion; T3 measuresT3. The conduction termK3 links

## 71 PDF p. 6: 3.3. Plate heat exchanger sections (b82412310a1bfe2e:p6:71:7eb683ed30eb)
the probe with the end of the hot side of the regeneration section: in diversion the product is stationary and T3 follows the pipe, whereas without itT3 could only tend to the ambient temperature. With SOL3 open, the section would have the structure of(4)–(5) with mains water as the cold stream, a case that has not been tested and is not included in the model of this article.

## 72 PDF p. 6: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p6:72:011af8103c84)
3.4. Holding tube, feed tank and flow rates The holding tube and the feed tank are C1 dT1

## 73 PDF p. 6: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p6:73:0ac0c2c39ed6)
dt = ̇mpcp(Ts4−T 1)−G 1(T1−T a),(9)

## 74 PDF p. 6: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p6:74:b64769fd260f)
CA(t)dTA

## 75 PDF p. 6: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p6:75:b73c00438712)
dt = (1−s 1) ̇mpcp(T1−T A) +δs 1 ̇mpcp(T3−T A),

## 76 PDF p. 6: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p6:76:a8668666f4cf)
CA(t) =C ref

## 77 PDF p. 6: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p6:77:8805d6186d45)
A VA(t) V ref A , dVA

## 78 PDF p. 6: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p6:78:398b1f244231)
dt =−(1−δ)s 1qF1,

## 79 PDF p. 6: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p6:79:c5f95224520f)
(10) with T1 measuringT1. Perfect mixing in the tube does not reproduce the delay of plug flow; if needed, the tube can be divided into cells. The tank has no losses (a loss conductance to the ambient, tested in the calibration, ended at its lower bound) and in diversion it receives the product from the holding tube. In forward flow, the product leaves through the cooling section:

## 80 PDF p. 6: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p6:80:a3a699af1975)
if it returns to the tank itself (δ = 1), it does so atT3 and the volume does not change; if it

## 81 PDF p. 6: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p6:81:63eb4c4b893a)
is collected outside (δ = 0), the tank empties at the F1 flow rate. Its capacity is proportional

## 82 PDF p. 6: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p6:82:05bb4ffdc30d)
to the water volume,VA, withCref A the fitted capacity for the reference volumeV ref

## 83 PDF p. 6: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p6:83:c8140f67ec70)
A = 4060ml

## 84 PDF p. 6: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p6:84:dab530ce2eac)
(Table 3); the initial volume of each test is measured from the tank level. In diversion, the volume

## 85 PDF p. 7: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p7:85:65c971c156c2)
is constant and the model coincides with the fixed-capacity one. The destination of the forward flow and the initial level are entered in the SCADA and stored in the log.

## 86 PDF p. 7: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p7:86:d3d7c8ccb9ac)
The product flow rate is taken from the F1 measurement, ̇mp =ρq F1, and the hot-water

## 87 PDF p. 7: 3.4. Holding tube, feed tank and flow rates (b82412310a1bfe2e:p7:87:764921283e1f)
flow rate is assumed to be proportional to the N2 speed, which avoids a hydraulic model. The detector also needs an expected flow rate,ˆqF1 (n1), which is taken from the flow-rate–speed curve of N1 measured cold in test M1 (Section 4.3), linearly interpolated between the three measured points.

## 88 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:88:04cb9304dc27)
3.5. Global formulation

## 89 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:89:0870c3e0b9eb)
With N = 4, the state vector x = (Tc,T w,T h,1..N,T p,1..N,T s4,T 1,T r,1..N,T g,1..N,T 3,T A)∈

## 90 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:90:5f4616e27f93)
R4N+6 has 22 components (Table 2), and the tank volume,VA, only changes with the measured

## 91 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:91:58df65aabf70)
flow rate. The inputs areuR, n2 and s1, and the measured inputs,qF1 and Ta; n1 only gives the expected flow rate for the detector,s3 only determines whether T3 is monitored, and SOL2 plays no part, because a single tank is modelled. The 21 coefficients are

## 92 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:92:45e4c41979fe)
θ=

## 93 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:93:e52465956f81)
( Cc,C w,K cw,q N2,G hu,C h,C 4,UA cal,G x,C s4,K s4,G s4,

## 94 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:94:4b25636cd5f2)
C1,G 1,C r,C g,UA reg,C 3,K 3,G 3,C ref

## 95 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:95:e0e55ba4c44a)
A ) , (11) of which the T4 probe segment (Cs4, Ks4, Gs4) and K3 were added during the calibration

## 96 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:96:d627ef8e4d6a)
(Section 4.1): the preliminary fit to E0 uses the other 17, withT4 =Tp,N and K3 = 0. η = 1is

## 97 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:97:087e597e9eea)
taken andPel is fixed: 2 kW nameplate in the preliminary fit and 1.52 kW measured directly in

## 98 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:98:45ed129af5aa)
the final calibration (Table 3 and Section 5.1). Equations (2)–(10) form the system

## 99 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:99:5b08c1fc0330)
̇x=A(q F1,n 2,s 1;θ)x+b P (θ)u R +b a(θ)T a, ˆy=Hx=

## 100 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:100:69eaa4f2b2fc)
( T1, Tw, T3, Ts4 ) ,(12) linear in the temperatures, withA affine in the transport terms and a structure that switches withs 1: a switched linear parameter-varying system.

## 101 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:101:9008a733ce96)
Table 2: Model states, input to each volume, probe that measures it and initialization with the plant at rest

## 102 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:102:6f028eb60aee)
(s1 = 1in forward flow; T1–T4, measured at that instant).

## 103 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:103:03dfe88b9847)
State Volume Eq. Receives Probe Initial

## 104 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:104:1404971c4c1a)
Tc heater zone (2) ̇m h fromT w;ηP eluR – T2

## 105 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:105:c58ae274b888)
Tw T2 zone (3) ̇m h fromT h,N T2 T2

## 106 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:106:9cbf6aeef4da)
Th,k heating, water (4) ̇m h;T h,0 =T c – T2

## 107 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:107:d8aee0094a7c)
Tp,k heating, product (5) ̇m p;T p,0 =T r,N – T4

## 108 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:108:6ce37dd6a525)
Ts4 T4 probe segment (7) ̇m p fromT p,N T4 T4 T1 holding tube (9) ̇m p fromT s4 T1 T1

## 109 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:109:292a31155719)
Tr,k regeneration, cold side (4) ̇m p;T r,0 =T A – T4

## 110 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:110:4baa808000ab)
Tg,k regeneration, hot side (5)s 1 ̇mp;T g,0 =T 1 – T3

## 111 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:111:c5b2339afb1f)
T3 cooling (SOL3 closed) (8)s 1 ̇mp fromT g,N T3 T3

## 112 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:112:e7c4b3bcfe9f)
TA feed tank (10)(1−s 1) ̇mp fromT 1;δs 1 ̇mp fromT 3 –T a

## 113 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:113:58e16362b689)
Adding all the equations, the internal exchanges cancel out and the global balance remains, d dt

## 114 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:114:be27c7179a61)
∑

## 115 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:115:de7d1b721a1e)
i

## 116 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:116:0cdf780373b4)
CiTi =ηP eluR−

## 117 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:117:be27c7179a61)
∑

## 118 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:118:1e131a02333e)
i Gi(Ti−T a)−s 1 ̇mpcp (T3−T A),(13) which serves to check the integrator. The simplest initialization, in which each volume without a

## 119 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:119:07228f138c7e)
probe takes the value of the nearest probe (Table 2), is only exact with the plant at thermal rest;

## 120 PDF p. 7: 3.5. Global formulation (b82412310a1bfe2e:p7:120:b8c07f114fad)
with the plant hot, the initial state is estimated with the synchronization stage of Section 6.3.

## 121 PDF p. 8: 3.6. Numerical integration (b82412310a1bfe2e:p8:121:eb2a5d490de6)
3.6. Numerical integration

## 122 PDF p. 8: 3.6. Numerical integration (b82412310a1bfe2e:p8:122:735546431bc6)
The model is integrated with∆t = 0.5s by a semi-implicit scheme that sweeps the volumes

## 123 PDF p. 8: 3.6. Numerical integration (b82412310a1bfe2e:p8:123:dff6cd8a6aac)
in the order of the flow, implicit in each volume and explicit in its neighbours, with their latest computed value (a Gauss–Seidel-type sweep): T n+1

## 124 PDF p. 8: 3.6. Numerical integration (b82412310a1bfe2e:p8:124:eaef66f2e97b)
i = CiT n

## 125 PDF p. 8: 3.6. Numerical integration (b82412310a1bfe2e:p8:125:50660f30c144)
i + ∆t (

## 126 PDF p. 8: 3.6. Numerical integration (b82412310a1bfe2e:p8:126:b2fc67554f6d)
Pi +∑

## 127 PDF p. 8: 3.6. Numerical integration (b82412310a1bfe2e:p8:127:5be5bd1d16cd)
jgijT∗ j )

## 128 PDF p. 8: 3.6. Numerical integration (b82412310a1bfe2e:p8:128:ba26e06e838b)
Ci + ∆t∑

## 129 PDF p. 8: 3.6. Numerical integration (b82412310a1bfe2e:p8:129:4b6912322756)
jgij ,(14) where gij groups the terms ̇mcp, UA, Kcw and G. Each update is a weighted average with positive weights, so the scheme is stable and does not oscillate even if some cells have time constants smaller than the step. It does not conserve energy exactly: in E0, the maximum imbalance was 0.39 % of the energy supplied.

## 130 PDF p. 8: 4. Tests (b82412310a1bfe2e:p8:130:d7baf9c10e5c)
4. Tests The model of the previous section contains 21 coefficients that cannot be computed from the plant documentation, because they lump fluid and metal capacities, conductances and effective losses: they have to be identified with measurements. This section describes the tests carried out on the plant, the measurements of the heater power and of the product flow rate, and the criteria, set in advance, by which the logs and the validation are judged.

## 131 PDF p. 8: 4.1. Iterative test, fit and model-improvement cycle (b82412310a1bfe2e:p8:131:a05d92aec617)
4.1. Iterative test, fit and model-improvement cycle The model, the tests and the fit were not developed one after the other, but in a repeating cycle (Fig. 3). Starting from the current model, an artificial intelligence agent designs the test that should determine the worst-resolved coefficients and runs it on the plant through the SCADA: an automated sequence sends the commands over the network and logs the measurements every second, always under the gateway protections. With the log, the agent fits the coefficients and compares the simulated temperatures with the measured ones, segment by segment. If the error is concentrated in one segment or a coefficient ends at a bound, it proposes a change in the model structure or a new test, and the cycle starts again; when the fit is acceptable, the model moves to the digital twin. The author reviews and approves each change and supervises the tests on the plant. This cycle produced, among other decisions, the division of the heating unit into two zones, after E0; the regulation of T2 in E1, after the thermostat trip; the pipe segment of probe T4, after E1; the conduction between probe T3 and the regeneration section, after E3; and test E3, with forward flow, when the fit with E1 and E2, both in diversion, left at a bound the coefficients of the hot side of the regeneration section and of the cooling section, through which the product only flows in forward flow.

## 132 PDF p. 8: 4.2. Tests performed (b82412310a1bfe2e:p8:132:afa708d91cd8)
4.2. Tests performed

## 133 PDF p. 8: 4.2. Tests performed (b82412310a1bfe2e:p8:133:a573a7338fa4)
The identification relies on the tests of Table 4. The first, the preliminary test E0, started

## 134 PDF p. 8: 4.2. Tests performed (b82412310a1bfe2e:p8:134:07204afdac9c)
from the plant at rest at ambient temperature, with about 2–2.5 L of water in tank A according to the operator and SOL3 closed. At 3 s the heater was switched on at 100 %, N1 at 75 % (247 ml/min mean flow rate) and N2 at 100 %, with the product in diversion; at 423 s the product switched to forward flow, at 452 s the heater was switched off and at 900 s the pumps were stopped, with the product in diversion and free cooling until 2325 s. The log, recorded with the SCADA from the browser, contains 1753 instants in 2325 s: 24.6 % of the seconds are missing, in gaps of 1 to 3 s evenly distributed. For simulation, the inputs are brought onto a 1 s grid by holding the last row; the four switchings fall on instants with a measurement. The quantization noise is about 0.09◦CRMS. E0 served to choose the model structure and showed which coefficients it could not determine.

## 135 PDF p. 8: 4.2. Tests performed (b82412310a1bfe2e:p8:135:9445aff26f43)
For the final calibration, the prior plant data of Table 3 were first measured directly, not

## 136 PDF p. 8: 4.2. Tests performed (b82412310a1bfe2e:p8:136:bf2a600d88db)
through tests; they reduce the dimension of the problem and break the scale invariance: the

## 137 PDF p. 9: 1. Physical model (b82412310a1bfe2e:p9:137:dc5973835ac4)
1. Physical model equations and coefficients of the current version

## 138 PDF p. 9: 2. Test design (b82412310a1bfe2e:p9:138:7626b41b3f2b)
2. Test design which coefficients it must determine

## 139 PDF p. 9: 3. Test on the plant (b82412310a1bfe2e:p9:139:3913ab44f44f)
3. Test on the plant automated sequence via the SCADA, networked

## 140 PDF p. 9: 4. Log (b82412310a1bfe2e:p9:140:ef4b8b3f74ac)
4. Log commands and measurements every second

## 141 PDF p. 9: 5. Fit (b82412310a1bfe2e:p9:141:8d222d8ef109)
5. Fit output error, multistart

## 142 PDF p. 9: 6. Comparison (b82412310a1bfe2e:p9:142:b988c21731a8)
6. Comparison error by segment, coefficients at a bound Plant PCT23 gateway with protections AI agents: propose, run and analyse each step the author reviews and approves each change and supervises the tests commands measurements model change or new test criteria met Digital twin and validation with an independent test

## 143 PDF p. 9: 6. Comparison (b82412310a1bfe2e:p9:143:acadaee8596a)
Figure 3: Iterative cycle with which the model, the tests and the fit were developed. The artificial intelligence

## 144 PDF p. 9: 6. Comparison (b82412310a1bfe2e:p9:144:eb01ff5847e7)
agents carry out each step, including the tests, which are launched on the plant through the SCADA; the author reviews and approves each change. The dashed line is the iteration: a change in the model or a new test when the fit does not meet the criteria. water volumes of the heating unit and of the feed tank and the electrical power of the heater at

## 145 PDF p. 9: 6. Comparison (b82412310a1bfe2e:p9:145:8862bb0330ee)
100, 75 and 50 % (it cannot be operated at 25 %).

## 146 PDF p. 9: 6. Comparison (b82412310a1bfe2e:p9:146:e272e4971d61)
The calibration comprises four tests. The first, M1, measures the F1 flow rate cold with N1 at 100, 75 and 50 %. Then, with the product in diversion, E1 was performed, from rest, with steps in the N1 speed, and E2, immediately afterwards and with the plant still hot, with steps in the heater power. A first attempt at E1 was interrupted because the unit thermostat tripped

## 147 PDF p. 9: 6. Comparison (b82412310a1bfe2e:p9:147:a582bd473883)
with T2= 50.3◦Cwhile heating with N1 stopped, which led to regulating T2 between 45 and

## 148 PDF p. 9: 6. Comparison (b82412310a1bfe2e:p9:148:d2161af198e4)
49◦Cand to limiting T2 toT2,max = 52◦C. In E2, which started hot, this ceiling kept the heater

## 149 PDF p. 9: 6. Comparison (b82412310a1bfe2e:p9:149:815d767985ce)
cut off throughout the 50 % step and during 44 and 56 % of the 100 and 75 % steps. In E1

## 150 PDF p. 9: 6. Comparison (b82412310a1bfe2e:p9:150:eb950ed2d28b)
and E2 the product was always in diversion, so the hot side of the regeneration section and the cooling section received no flow and their coefficients remained at the bounds. For this reason E3 covers forward flow: from rest, with T2 regulated between 45 and 49◦C, it heats in diversion

## 151 PDF p. 9: 6. Comparison (b82412310a1bfe2e:p9:151:9c67e9ec7a67)
with N1 at 75 % until T1 reaches 40◦C, continues in diversion with N1 at 50, 100 and 75 %

## 152 PDF p. 9: 6. Comparison (b82412310a1bfe2e:p9:152:2c16b4e2c3c3)
and ends with three 45 s forward-flow pulses separated by 3 min of diversion. The forward-flow product was collected outside, in a graduated cylinder, and the level of tank B was measured before and after (Section 4.3). A planned E3 with heater power steps from rest (E3P) is ready in the automated sequence, but has not been run. Validation test V, which is used neither in the fit nor in the choice of the detector threshold, is described in Section 6.4. The calibration tests were run with an automated sequence with

## 153 PDF p. 9: 6. Comparison (b82412310a1bfe2e:p9:153:95d3167d70ed)
its safety measures (pumps at 50 % minimum and heater cut off with T2≥T 2,max), the heater

## 154 PDF p. 9: 6. Comparison (b82412310a1bfe2e:p9:154:068df02f6219)
command actually applied was logged as a model input and each test ended with 10 min of N2 circulation without heating and 15 min of free cooling. They were logged from the server, independently of the browser: the log of E1 and E2 contains 99.76 % of the seconds and no gap longer than 2 s, within the criteria of Section 4.4. That of E3 contains 97.57 % of the seconds and does not meet them: 86 s are missing, all during heating in diversion, between minutes 1 and 3.5, with a 21 s gap. The continuous server log has the same gaps, so it was the server that stopped providing readings; the heater and the pumps remained on before and after, and the rest of E3, including the forward-flow pulses, is complete. For simulation, the inputs in the gaps are held as in E0.

## 155 PDF p. 9: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p9:155:8fb73ed5161a)
4.3. Heater power and product flow rate The two inputs measured separately constrain the calibration. The measured power was

## 156 PDF p. 9: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p9:156:2ca2480042b2)
1.52 kW at 100 %, 24 % less than the nameplate value. At 75 and 50 % the clamp meter does

## 157 PDF p. 9: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p9:157:39e785d9fb13)
not give a valid reading with whole-cycle bursts, but the percentage of cycles on was checked

## 158 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:158:a0b9b20479b9)
Table 3: Prior plant data, measured directly before the tests.

## 159 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:159:34b0c98de2ec)
Item Value Use in the fit Water volume of the heating unit 2740 ml Lower bound ofC c +C w Tanks A and B, cylindrical∅150×290mm 17.7 ml per mm of level; 5.1 L full Water in the feed tank at the start of E1 4060 ml 230 mm of level;V ref A and bounds ofCA Water in tank B at the start and at the end of E3

## 160 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:160:3b7d9948accc)
3887 and 2032 ml 220 and 115 mm; initial VA of E3 and F1

## 161 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:161:dd6652b2dc09)
balance Electrical power of the heater at 100 % (6.6 A at 230 V) 1520 W FixedP el Bursts at 75 and 50 %: percentage of cycles on Correct Power proportional to the command (1140 and 760 W)

## 162 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:162:84951e47ab9a)
Table 4: Preliminary test, calibration tests and validation test. N2 at 100 % and SOL3 closed in all of them, with

## 163 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:163:e6dab8139b0a)
the heater cut off if T2≥ 52 ◦C(in E0, T2 did not reach 52◦C); product in diversion except in E0, from 423 to

## 164 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:164:834130f6243c)
900 s, and in the three forward-flow pulses of E3. In E1, T2 is regulated between 45 and 49◦Cwith an on–off loop (in the first attempt, regulating T2 between 53 and 57◦C, the thermostat, which opens at 70◦C, tripped with T2

## 165 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:165:50e4a30c4b45)
= 50.3 ◦C: the heater zone was about 20◦Chotter than T2; Section 3.2).

## 166 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:166:f1a5fb33b5fa)
Test Content Coefficients or purpose E0 Preliminary, from rest, with tank A (2–2.5 L): heater at 100 % and N1 at 75 %; forward flow at 423 s, heater off at 452 s and pumps stopped at 900 s; free cooling Model structure; preliminary fit M1 Cold: F1 flow rate with N1 at 100, 75 and 50 % (3 min each) CurveˆqF1 (n1)

## 167 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:167:622b0d92f39a)
E1 Heating with N1 stopped until T2= 45 ◦C; N1 at 75,

## 168 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:168:722459d6fa66)
50, 100, 60 and 90 % (6 min each); free cooling

## 169 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:169:56b24f7c4d6a)
UA cal, C4, C1/G1, UA reg, CA; qN2 and split of the unit E2 Following E1, hot: N1 at 75 %, heater at 100, 50 and 75 % (10 min each); free cooling Power versus losses:Cc, Cw, Kcw, Ghu, Gx E3 Another day, from rest, with T2 regulated between 45 and 49◦C: diversion with N1 at 75 % until T1

## 170 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:170:685cd43e6252)
= 40 ◦C; N1 at 50, 100 and 75 % (6, 6 and 3 min);

## 171 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:171:ca37b2cb8975)
three 45 s forward-flow pulses, collected outside, separated by 3 min of diversion; free cooling Hot side of the regeneration section and cooling: Cg, UA reg, C3, G3; emptying of the tank V N1 at 65 % with the heater at 75 % (30 min) and N1 at 85 % with the heater at 50 % (25 min); cooling with the heater off and the pumps running (15 min)

## 172 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:172:8edec115855f)
Validation: RMSE≤ 1.5 ◦Cand |bias|≤

## 173 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:173:f14c5d728b14)
1 ◦Cin T1, T2 and T4; no false alarms

## 174 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:174:78544217bdad)
to match the command, so the power is taken as proportional to it (Table 3). In M1, F1 gave

## 175 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:175:3fc67b2274ed)
646, 495 and 267 ml/min with N1 at 100, 75 and 50 % (mean of the last 60 s of each step, with

## 176 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:176:99c9f1975be2)
standard deviations of 4 to 5 ml/min). The curve does not pass through the origin: a straight line through the origin leaves a root-mean-square error of 32 ml/min, and one with an intercept, 7.57n1− 99ml/min, of 18 ml/min. For this reason the expected flow rate is linearly interpolated between the three points; since the pumps never go below 50 %, no extrapolation is needed. The N1 flow rate, however, is not reproducible. At 100 % the flow rate did not settle: it rose

## 177 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:177:56edd26d3638)
by 46 ml/min (7 %) during the step, compared with 11 and 3 ml/min at 75 and 50 %. The

## 178 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:178:0925c786a1c1)
curve does not repeat from one day to another either: in E0, with tank A, N1 at 75 % gave 247 ml/min, half that in M1, and E0 yields the straight line of the version of the twin prior to the calibration (336 ml/min at 100 %). Nor does it hold within the same day: with tank B, N1

## 179 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:179:32b117d29944)
at 75 % gave 701 ml/min at the beginning of E1 and 902 ml/min in E2, and N1 at 60 % reached

## 180 PDF p. 10: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p10:180:6d7c80c3c5da)
855 ml/min, more than at 75 % an hour earlier; the flow rate of the peristaltic pump increases with the product temperature and with the operating time. This is why the model takes the product flow rate from F1 rather than from the N1 speed, and why the flow alarm only acts

## 181 PDF p. 11: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p11:181:d81d839ee43c)
below half of the expected value. E3 also makes it possible to check F1 with a volume balance. In the three forward-flow pulses,

## 182 PDF p. 11: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p11:182:033d37580428)
F1 read on average 819, 819 and 817 ml/min, which add up to 1841 ml; the level of tank B fell

## 183 PDF p. 11: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p11:183:2cbdd9800548)
from 220 to 115 mm, 1855 ml, 0.8 % more, within the level reading error (±1–2 mm,±35ml).

## 184 PDF p. 11: 4.3. Heater power and product flow rate (b82412310a1bfe2e:p11:184:f089e6ed7138)
F1 therefore measures correctly with the product at 45–50◦Cand about 820 ml/min. In the graduated cylinder 1661 ml were collected; the remaining 194 ml (10.5 %) stayed in the hot side of the regeneration section, the cooling section and the outlet hose, which fill up in forward flow and do not drain on returning to diversion.

## 185 PDF p. 11: 4.4. Quality and validation criteria (b82412310a1bfe2e:p11:185:f2b8e51341a1)
4.4. Quality and validation criteria The criteria were set before running M1, E1, E2, E3 and V (E0, logged from the browser, is earlier and does not meet them). Each log had to contain at least 99.5 % of the seconds and no gap longer than 3 s. The metrics, per probe and phase, are RMSE, MAE, bias, maximum error (also excluding the 60 s after each switching) and the longest run above the threshold. The calibration would be considered closed when no free coefficient ended at a bound, the correlations were below 0.95 and the interval half-widths were below 50 %; otherwise, it would be reparameterized (for example, the regeneration section by its effectiveness). The validation

## 186 PDF p. 11: 4.4. Quality and validation criteria (b82412310a1bfe2e:p11:186:773718b66867)
criteria are given in Table 4.

## 187 PDF p. 11: 5. Model fitting (b82412310a1bfe2e:p11:187:815682ddd3df)
5. Model fitting The model coefficients are fitted with the tests above. This section describes the method and presents the coefficients obtained and the error with which the model reproduces the measurements.

## 188 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:188:c58dd3d64827)
5.1. Fitting method An output-error fit is used (Ljung, 1999): model(12) is integrated from rest with the logged inputs (with the F1 flow rate filtered by a 15 s moving average) and without correction by the measured temperatures, as in its use in parallel with the plant. The coefficients minimize

## 189 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:189:4d9e2a95abc2)
J(θ) = 1

## 190 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:190:e97bae699020)
4M

## 191 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:191:4d9c5b69cdf5)
M∑

## 192 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:192:a8de8aa13b07)
m=1

## 193 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:193:744af26aa11d)
4∑

## 194 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:194:b2783091a3e9)
j=1

## 195 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:195:32ebb1abcc1c)
(

## 196 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:196:61b32433bd35)
ˆyj(tm;θ)−y j(tm)

## 197 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:197:c2958d59f157)
)2 (◦C2),θ∈Θ,(15)

## 198 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:198:9590c9495e2a)
with M the instants with a measurement in the test (1753 in E0) and the probes T1–T4 equally weighted. The Nelder–Mead simplex (Nelder and Mead, 1965) is used, which requires

## 199 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:199:13fc862023a8)
no derivatives and tolerates the switchings, onlnθ i and with projection onto the boundsΘof

## 200 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:200:c5728ee219a2)
Table 5. Each fit chains ten runs of 3000 iterations from the best point of the previous one.

## 201 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:201:d00a0f0271c0)
To check the uniqueness of the minimum, 22 fits were launched: from the design values, from

## 202 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:202:66dbdd9d6ca3)
the first minimum obtained and from 20 uniform random points inlnθ within 10–90 % of each

## 203 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:203:f9ae8a08b5e4)
interval.

## 204 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:204:61fde8ee423f)
In the fit to E0, the power is fixed at its nameplate value,Pel = 2kW, for a structural

## 205 PDF p. 11: 5.1. Fitting method (b82412310a1bfe2e:p11:205:c28367b916d0)
reason: if the power, the capacities, the conductances andqN2 are scaled by the same factor, the equations only change in the product transport terms, which are measured. With a single flow rate in the test, the power is almost indistinguishable from that common scale: a fit with free power took it to 2.37 kW withJonly 3 % lower and six coefficients at their bounds. The final identification minimizes the mean of(15) over the dynamic calibration tests, with the same multistart procedure. E0 is not included: it is a preliminary test, with another tank, another water volume and half the flow rate for the same N1 speed (Section 4.3), and it served to choose the model structure. E2 started 1 s after E1 ended, with the plant hot. If it is simulated separately, the six unmeasured temperatures at its initial instant must be estimated together with the coefficients, and in the fit with E1 and E2 several of these temperatures ended at their bounds. For this reason E1 and E2 are simulated as a single continuous log, E1+E2, of 7081 s,

## 206 PDF p. 12: 5.1. Fitting method (b82412310a1bfe2e:p12:206:bcb58a75fb17)
integrated from rest, without free initial states. The mean is taken over E1+E2 and E3, with the same weight for each; both are integrated from rest and with their initial tank volume, 4060 and 3887 ml, and in E3 the tank empties during the forward-flow pulses according to(10). In this identification, the power is fixed at the measured value, 1.52 kW, and the N1 flow-rate–speed curve at that of M1; the measured volumes boundCc +Cw and CA. With the measured power and several flow rates and powers, the scale invariance that in E0 forced it to be fixed disappears. A total of 23 fits of the 21 coefficients and of a tank loss conductance,GA, were launched: from the provisional fit with E1 and E2, from two minima of a previous fit withoutK3 or GA and

## 207 PDF p. 12: 5.1. Fitting method (b82412310a1bfe2e:p12:207:8a1b17313ffd)
from 20 random points, with the bounds of Table 5, wider than in E0 forC4, Cr and CA, which

## 208 PDF p. 12: 5.1. Fitting method (b82412310a1bfe2e:p12:208:05c897f37ce1)
ended at them, and forCh.

## 209 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:209:eda27a4ca6e3)
5.2. Results The preliminary fit to E0 reproduces the four temperatures with an RMSE of 0.90, 0.60, 0.45 and 1.14◦Cin T1–T4, compared with 6–10◦Cfor the design model of the simulator. The overall bias is almost zero, and the largest errors, of 4.3 to 4.5◦C, appear just before the pumps are stopped, because perfect mixing does not reproduce the transport delay of the pipes. Column

## 210 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:210:ce18a58c4fbe)
“Preliminary (E0)” of Table 5 lists its coefficients.

## 211 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:211:72cc0ea23c4f)
Table 5: Model coefficients (N = 4). Preliminary (E0): preliminary fit ( Pel = 2kW fixed, J = 0.668 ◦C2,

## 212 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:212:0de3bba18575)
without the T4 probe segment orK3). Final (E1+E2+E3): joint fit of the calibration (Pel = 1.52kW measured,

## 213 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:213:642111510faa)
J = 1.497 ◦C2); these are the coefficients used by the twin.Θ: search bounds of the calibration (in E0,Ch and C4

## 214 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:214:bc9d11d39d11)
up to 5000,Cr from 50 andCA between 500 and 20900 J/K); those ofC ref

## 215 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:215:9b08efa8c5ab)
A are 0.5 and 1.2 times the capacity of the water in the tank (4060 ml). CI: 95 % interval of the calibration, linearized and corrected for autocorrelation (Newey–West, 300 s). L↑and L↓: coefficient at the upper or lower bound, without interval.

## 216 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:216:df2b84704259)
Coefficient ElementΘ

## 217 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:217:8558b69e2ee5)
Preliminary (E0) Final (E1+E2+E3) 95 % CI (final)

## 218 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:218:cdffaf3e8d04)
Cc (J/K) heater zone 300–40000 957145971680–12590

## 219 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:219:f8a5341777b1)
Cw (J/K) T2 zone 300–40000 320566694890–9090

## 220 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:220:956906e59f0e)
Kcw (W/K) exchange between zones 0.01–200 9.430.01L↓

## 221 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:221:5372917c8275)
qN2 (ml/min) N2 flow rate at 100 % 30–3000 283865474–1578

## 222 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:222:5d8710492430)
Ghu (W/K) unit losses 0.01–30 1.492.051.38–3.07

## 223 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:223:b1fac4a706cd)
Ch (J/K) heating, water side 50–20000 3761497undetermined

## 224 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:224:ee2e21452744)
C4 (J/K) heating, product side 50–20000 5000L↑98085870–16400

## 225 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:225:9f9494d4e51d)
UA cal (W/K) heating 1–500 23274.146.5–118

## 226 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:226:ad48819f8c70)
Gx (W/K) losses per section side 0.01–20 3.641.030.78–1.36

## 227 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:227:bb7989ef231b)
Cs4 (J/K) T4 probe segment 20–5000 –52.130.5–89.0

## 228 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:228:56108f6cc20d)
Ks4 (W/K) T4 probe segment 0.01–50 –0.0490.026–0.091

## 229 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:229:275ca4cade4f)
Gs4 (W/K) T4 probe segment 0.01–20 –0.0500.029–0.088

## 230 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:230:90b04f6205e1)
C1 (J/K) holding tube 50–5000 680647520–805

## 231 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:231:82d49756691f)
G1 (W/K) holding tube 0.01–20 0.7360.6740.540–0.842

## 232 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:232:cbf858052c0a)
Cr (J/K) regeneration, cold side 10–5000 50L↓10L↓ Cg (J/K) regeneration, hot side 50–5000 50L↓5000L↑

## 233 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:233:642345eb34f9)
UA reg (W/K) regeneration 1–500 39.87.955.71–11.1

## 234 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:234:c2ded5672530)
C3 (J/K) cooling without cold water 50–10000 1957390214–709

## 235 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:235:2980b7e4b963)
K3 (W/K) T3 probe and regeneration 0.001–20 –0.0860.047–0.158

## 236 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:236:314cb645cc08)
G3 (W/K) cooling without cold water 0.01–30 1.900.5220.272–1.00

## 237 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:237:2c61cd334303)
C ref

## 238 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:238:7bf81e6b99ca)
A (J/K) feed tank 8485–20365 20900L↑102108100–12860

## 239 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:239:54c983342ba6)
Two results of the E0 study constrain the use of the model. The first is the structure: a

## 240 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:240:a8eaf4eed6be)
single-volume heating unit does not reproduce the test (J = 5.77◦C2 compared with 0.668), and

## 241 PDF p. 12: 5.2. Results (b82412310a1bfe2e:p12:241:ad55bb7e4266)
with a single cell per side the plate sections are limited by the discretization. The second is that the problem is multimodal: of 22 starts, several end in minima that are almost equally good at the outputs, but with different internal states; one of them requires 179◦Cnext to the heater,

## 242 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:242:65cada84231f)
compared with 78◦Cfor the adopted minimum, so a good fit at the outputs does not guarantee physical internal states. The practical identifiability of the coefficients was analysed at the adopted minimum, with the normalized sensitivities of each probe to each coefficient and with the correlations of the linearized covariance (Brun et al., 2001). Since the residuals are low-frequency model error and not noise, the test is equivalent to about 42 independent observations, and the intervals were

## 243 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:243:9eded5fbf976)
corrected for their autocorrelation: the uncertainty factors go from 1.03–1.17 to 1.16–4.5.Cr

## 244 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:244:5800377cf6a8)
and Cg do not influence any probe andCA only influences T3, so their values at a bound are not estimates. The hot-water flow rateqN2 is correlated withCc, Cw and Ghu (0.92 to 0.95), and in the pairsC1–G1 and C3–G3 the test fixes the time constant more than each coefficient.

## 245 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:245:a332ad8a1f4e)
The collinearity index of the 13 free coefficients is 34, above the reference of 10–15 (Brun et al.,

## 246 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:246:ed3c44ffbed0)
2001): E0 does not allow all of them to be estimated at once, which motivated the measured prior data and tests M1, E1, E2 and E3. The joint identification with the three dynamic calibration tests, E1, E2 and E3, ended with

## 247 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:247:c6988d92e430)
J = 1.497◦C2, reached with the same coefficients by 6 of the 23 starts, three of them random;

## 248 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:248:e44f4c6dfae3)
the others ended between 1.51 and 3.55◦C2 (column “Final” of Table 5). With these coefficients,

## 249 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:249:449a06ba566e)
the fit gives an RMSE of 0.39 to 1.90◦Cin E1+E2 and of 0.75 to 1.36◦Cin E3 (replayed as

## 250 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:250:9dff1e30a8c3)
in online operation, with the unfiltered flow rate and E2 after synchronization, 0.44 to 1.90◦C; Section 6.4); Fig. 4 shows E3, the test that covers all the sections. E3 was decisive for the

## 251 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:251:5978529f3e76)
regeneration and cooling sections. WithoutK3, the best fit stayed atJ = 2.424◦C2 and, with

## 252 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:252:c0bbdd9e93dd)
T3 stationary in diversion, left in E1+E2 a bias of−2.2◦Cin T3, which withK3 falls to+0.1◦C (RMSE from 2.50 to 0.39◦C); C3 and G3, which in the provisional fit with E1 and E2 ended at their bounds, no longer end at them, although only their time constant is determined. The tank loss conductance,G A, ended at its lower bound, so the tank is kept without losses. 20 30 40 50 60 70 Temperature (°C)

## 253 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:253:7a2d94de82fd)
N1 75 % 50 % 100 % 75 % N1 off N2 off

## 254 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:254:9778f8ef7eee)
forward flow T1 T2 T3 T4 measured simulated

## 255 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:255:9eca25a36bde)
0 10 20 30 40 50

## 256 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:256:a527cfc55404)
Time (min) −5 0 5 Residual ̂T − T (°C)

## 257 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:257:4f7a8cf0ad8c)
Figure 4: E3 simulated with the calibrated model (column “Final” of Table 5): measured (solid) and simulated

## 258 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:258:4d19ed2c2cf3)
(dashed) temperatures, and residuals ˆT−T with the±4.5 ◦Cband of the threshold adopted by the detector

## 259 PDF p. 13: 5.2. Results (b82412310a1bfe2e:p13:259:52031d69cfa4)
(Section 6.2). The model is integrated from rest with the logged inputs, without correction by the measurements. The vertical lines mark the N1 steps and the stopping of the pumps, and the grey bands the three forward-flow pulses.

## 260 PDF p. 14: 5.2. Results (b82412310a1bfe2e:p14:260:5816c2bad004)
The closure criteria of Section 4.4 were not fully met. Three coefficients end at a bound:Kcw and Cr at the lower one, because the hot-water flow already carries the heat between the zones and the cold side of the regeneration section hardly needs capacity, andCg at the upper one.

## 261 PDF p. 14: 5.2. Results (b82412310a1bfe2e:p14:261:2a379806e1b3)
With its bound widened to 20000 J/K, the fit falls toJ = 1.410◦C2 with Cg = 8510J/K, but

## 262 PDF p. 14: 5.2. Results (b82412310a1bfe2e:p14:262:5b96df138626)
Cref A moves to its lower bound, half the capacity of the water in the tank,UA reg almost doubles and, replayed as in online operation, E2 after synchronization gives an error of 3.1◦Cin T2 and false alarms with the adopted threshold (Section 6.4). A 6 % improvement inJ that moves the bound from one coefficient to another and worsens online use does not pay off, and the minimum with Cg at its bound is kept. As in E0, the pairsC1–G1 and C3–G3 and the T4 probe segment only fix their time constants (correlations of 0.97 to 1.00),Ch remains undetermined and the

## 263 PDF p. 14: 5.2. Results (b82412310a1bfe2e:p14:263:bb0493a11a36)
collinearity index of the 18 free coefficients isγ = 32.5, similar to that of E0 (34) and above

## 264 PDF p. 14: 5.2. Results (b82412310a1bfe2e:p14:264:82bbc36841a9)
10–15. The rest of the corrected intervals have factors of 1.24 to 2.7, compared with 1.16–4.5

## 265 PDF p. 14: 5.2. Results (b82412310a1bfe2e:p14:265:c06349f25e6b)
in E0. In the flow-rate steps of E1, with 600 to 910 ml/min, the biases of T1 and T4 in the

## 266 PDF p. 14: 5.2. Results (b82412310a1bfe2e:p14:266:ad58a8881855)
last 3 min of each step lie between−0.24and+1 .14◦Cwith no trend with the flow rate, so no

## 267 PDF p. 14: 5.2. Results (b82412310a1bfe2e:p14:267:e0b3dfb92ceb)
dependence of the conductances on it is observed. These coefficients are the ones used by the twin and the detector in the validation.

## 268 PDF p. 14: 6. Digital twin (b82412310a1bfe2e:p14:268:cc766881ed2e)
6. Digital twin The digital twin is built with the fitted model: the model runs in parallel with the plant, and the difference between what the plant measures and what the model expects is the basis of fault detection. This section shows the twin screen, explains how the alarms are triggered, how the model is synchronized with the plant and how it acts, and presents the results of its evaluation.

## 269 PDF p. 14: 6.1. Twin view (b82412310a1bfe2e:p14:269:9948919d2dfa)
6.1. Twin view Fig. 5 shows the twin screen during a test. Next to each measurement appears the value the model expects, so that the operator sees at every instant how far the plant departs from its expected behaviour. When the deviation triggers an alarm, the screen indicates the affected signal and the probable cause.

## 270 PDF p. 14: 6.2. Alarm triggering (b82412310a1bfe2e:p14:270:9949b0b252c6)
6.2. Alarm triggering Since the model is not corrected with the measurements, the residuals are

## 271 PDF p. 14: 6.2. Alarm triggering (b82412310a1bfe2e:p14:271:d55aacb245c7)
rj(t) =y j(t)−ˆyj(t), j= 1,...,4, r F (t) =q F1 (t)−ˆqF1 (t).(16)

## 272 PDF p. 14: 6.2. Alarm triggering (b82412310a1bfe2e:p14:272:e8ffaf1ed5f5)
An alarm is activated when its condition holds without interruption for a persistence time:

## 273 PDF p. 14: 6.2. Alarm triggering (b82412310a1bfe2e:p14:273:2b5de13eaf6d)
cj(t) :|r j(t)|>δ,persistence timet p,(17)

## 274 PDF p. 14: 6.2. Alarm triggering (b82412310a1bfe2e:p14:274:1cd3cdbbe7da)
cF (t) :n 1(t)>0∧ˆq F1 (t)≥q min ∧q F1 (t)<αˆq F1 (t),persistence timet F,(18)

## 275 PDF p. 14: 6.2. Alarm triggering (b82412310a1bfe2e:p14:275:960f02d57ed8)
with δ = 4.5◦C, tp = 45s, α = 0.5, qmin = 50ml/min and tF = 5s, evaluated with each

## 276 PDF p. 14: 6.2. Alarm triggering (b82412310a1bfe2e:p14:276:01585d0ede5f)
measurement (approximately every second). T3 is not monitored with SOL3 open. The flow alarm is labelled FLOW; that of a probe, HEATING if it is T2 or T4, the heater is on and

## 277 PDF p. 14: 6.2. Alarm triggering (b82412310a1bfe2e:p14:277:d42b97e89c0b)
rj <−δ , and TEMPERATURE otherwise, with the label re-evaluated while the alarm remains

## 278 PDF p. 14: 6.2. Alarm triggering (b82412310a1bfe2e:p14:278:8007f958e6c6)
active. A parallel model is used for simplicity and because its residuals have a direct physical meaning. An observer, common in residual generation (Chen and Patton, 1999), would correct the model drift and the initialization error, at the cost of attenuating slow faults; here the initialization error is resolved with the synchronization stage (Section 6.3), and the model error, which accumulates without correction, is covered by the threshold. In the terminology of Isermann (2006), the system performsdetectionand anisolationlimited to the affected signal, but not an unambiguous diagnosis: HEATING is compatible with a failed heater or with a lack of hot-water flow, and

## 279 PDF p. 15: 6.2. Alarm triggering (b82412310a1bfe2e:p15:279:2a6b67a1df71)
Figure 5: Digital twin screen during the replay of test E2 (heater at 75 %, N1 at 75 %), 35 s after the end of

## 280 PDF p. 15: 6.2. Alarm triggering (b82412310a1bfe2e:p15:280:b3f190e03009)
synchronization. Next to each measurement, the value expected by the calibrated model appears in italics: T1

## 281 PDF p. 15: 6.2. Alarm triggering (b82412310a1bfe2e:p15:281:5f099604d166)
and T4 deviate by 0.7 and 0.8◦C, T3 by 0.4◦Cand T2 by 2.5◦C, below the 4.5◦Cthreshold. The expected flow

## 282 PDF p. 15: 6.2. Alarm triggering (b82412310a1bfe2e:p15:282:77932b93cece)
rate with N1 at 75 % is that of the M1 curve (495 ml/min), whereas F1 measures 894 ml/min: the pump flow rate is not reproducible (Section 4.3), which is why the model uses the measured one. Hot water in orange and product in green; the mimic diagram is common to the four screens. FLOW with a failed pump, a blocked circuit or an empty tank. The detector does not distinguish a process fault from a probe fault, and since F1 is both a model input and a monitored signal, a flowmeter fault would look like a pump fault; for the same reason, a flow-rate reduction that

## 283 PDF p. 15: 6.2. Alarm triggering (b82412310a1bfe2e:p15:283:e5138df9cb9a)
does not fall belowαˆqF1 produces no temperature residuals.

## 284 PDF p. 15: 6.3. Synchronization with the plant and actuation (b82412310a1bfe2e:p15:284:28db7ef87429)
6.3. Synchronization with the plant and actuation Copying the probes into the volumes without a probe is only correct with the plant at rest. If the twin is connected with the plant hot, the heater zone, the tank and the regeneration section start with errors that take minutes to disappear and that the detector takes for faults

## 285 PDF p. 15: 6.3. Synchronization with the plant and actuation (b82412310a1bfe2e:p15:285:b0fac84e37d5)
(Section 6.4). The twin therefore starts with a synchronization stage of durationW = 300s,

## 286 PDF p. 15: 6.3. Synchronization with the plant and actuation (b82412310a1bfe2e:p15:286:db44b143db87)
during which it logs commands and measurements without monitoring. At its end, it sets the volumes with a probe to their measurements at the initial instantt0 and estimates the rest,

## 287 PDF p. 15: 6.3. Synchronization with the plant and actuation (b82412310a1bfe2e:p15:287:bf97b98bc957)
grouped in z = (Tc,T h,T p,T r,T g,T A), one temperature per volume or per section side, with the

## 288 PDF p. 15: 6.3. Synchronization with the plant and actuation (b82412310a1bfe2e:p15:288:c0de647033f2)
same output-error criterion as the identification:

## 289 PDF p. 15: 6.3. Synchronization with the plant and actuation (b82412310a1bfe2e:p15:289:1b61373d0832)
ˆz= arg min

## 290 PDF p. 15: 6.3. Synchronization with the plant and actuation (b82412310a1bfe2e:p15:290:0dc6266b0a8c)
z∈Z

## 291 PDF p. 15: 6.3. Synchronization with the plant and actuation (b82412310a1bfe2e:p15:291:be27c7179a61)
∑

## 292 PDF p. 15: 6.3. Synchronization with the plant and actuation (b82412310a1bfe2e:p15:292:6bb7583acd80)
tm∈[t0, t0+W]

## 293 PDF p. 15: 6.3. Synchronization with the plant and actuation (b82412310a1bfe2e:p15:293:be27c7179a61)
∑

## 294 PDF p. 15: 6.3. Synchronization with the plant and actuation (b82412310a1bfe2e:p15:294:b026f13b7041)
j ( ˆyj(tm;z)−y j(tm) )2,(19) with the coefficients fixed andZ bounded betweenTa− 2◦Cand 40◦Cabove the hottest probe, and the tank belowmax(T1,T4 )+2◦C. The six-variable problem is solved with the Nelder–Mead simplex in less than one second; the model is re-simulated fromˆz up to the current instant and from there it runs in parallel, with the detector active. It is an estimation of the initial state over a data window, which only uses the measurements during synchronization, so it does not reduce the subsequent sensitivity to faults. The stage is repeated when the screen is connected, at the operator’s request, after the reset and after a data outage of more than 10 s. Its price is a 5 min window without monitoring, in which a fault starting then would be absorbed into the estimated state. During this window, the digital shadow shows provisional expected values, those of the model initialized by copying the probes, without alarms, so that the operator can see how far this initialization deviates; the twin screen shows no expected values until the stage ends.

## 295 PDF p. 16: 6.3. Synchronization with the plant and actuation (b82412310a1bfe2e:p16:295:b12f266a3a96)
In the digital shadow the alarms are only informative. In the twin, the first alarm disables the control and commands the heater, the pumps and the solenoid valves to switch off, with the product in diversion. The shutdown is logged with its instant and its cause and is latched by an interlock: the screen rejects start commands and repeats the shutdown every 2 s if another client switches an output on. Only the operator reset releases the interlock; it switches nothing on and synchronizes the model with the plant again. With this two-way flow the system corresponds to the digital twin level (Kritzinger et al., 2018), although the actuation is limited to a shutdown and the model is only updated with the measurements at start-up or resynchronization (Wright and Davidson, 2020).

## 296 PDF p. 16: 6.4. Results (b82412310a1bfe2e:p16:296:0efce72a8c6a)
6.4. Results

## 297 PDF p. 16: 6.4. Results (b82412310a1bfe2e:p16:297:82e99b6ee482)
The threshold and the persistence time were first chosen with the residuals of E0 (δ= 3◦C,

## 298 PDF p. 16: 6.4. Results (b82412310a1bfe2e:p16:298:bb7805bd9a09)
tp = 30s) and revised with those of the joint calibration, before evaluating V. To estimate the

## 299 PDF p. 16: 6.4. Results (b82412310a1bfe2e:p16:299:161f15c7114c)
detection delay before damaging the plant, the faults are reproduced on avirtual plant: the identified model itself, with the fault and Gaussian measurement noise (0.2◦Cand 5 ml/min), against the detector, which receives the nominal commands. Two faults are simulated with the commands of E3, which, like E0, starts from rest and heats with N1 at 75 % (E0, with another tank and half the flow rate, is no longer compatible with the expected flow rate from M1): the heater stops heating at 150 s and N1 stops at 600 s, although they are still commanded. Since plant and model share structure and coefficients, the model error is zero: these tests check the logic and give the order of magnitude of the delay, but do not validate the detector against real faults. A single noise realization is used, and the simulation logs the alarm instant without applying the shutdown. On the real plant, the detector was evaluated in fault-free operation: the logs of E1, E2 and E3 were replayed with the calibrated coefficients and the frozen thresholds, and the false alarms were counted, with a 95 % bound of3/T per hour if there are none inT hours. Afterwards, with the thresholds already frozen, validation test V was replayed in the same way. No faults have been induced on the real plant; faults are studied only on the virtual plant.

## 300 PDF p. 16: 6.4. Results (b82412310a1bfe2e:p16:300:b31828fca90e)
Replaying E0 with the twin code, the E0 coefficients and the initial threshold (δ = 3◦C,

## 301 PDF p. 16: 6.4. Results (b82412310a1bfe2e:p16:301:6be7f044174b)
tp = 30s), there were no alarms, and the longest run above the threshold lasted 6 s. Connected

## 302 PDF p. 16: 6.4. Results (b82412310a1bfe2e:p16:302:171443271464)
with the plant already hot at eight instants of E0, the twin gave false alarms in seven if initialized by copying the probes, and in none with the synchronization stage. In the heater fault (Fig. 6a), the T4 deviation exceeded−4.5◦C102 s after the fault and the HEATING alarm was activated 147 s after the fault, at 297 s into the test (107 s after the fault with the initial threshold), followed by TEMPERATURE in T1 and HEATING in T2. The delay is due to the inertia of the hot-water circuit of the model (about 11.8 kJ/K). In the N1 fault (Fig. 6b), the FLOW alarm was activated 5 s after the fault, exactly the required persistence time. The temperatures do not deviate at first, because the model receives the measured flow rate, but 569 s after the fault T4 is 4.5◦Cbelow the model: with N1 stopped, the F1 noise, of a few ml/min, enters the model as flow rate and keeps the T4 probe segment, of small capacity, hot, whereas in the virtual plant it cools down. On the real plant it would be advisable to zero the flow rate below a minimum. There were no alarms before the faults or with the fault-free virtual plant. Because of the circularity already mentioned, on the real plant the model error, which in the calibration reaches 9.9◦Cat the switchings and leaves biases of up to 1.3◦C, would add to the deviation caused by the fault and could speed up or delay detection; measuring this effect requires inducing faults on the plant, which is left as future work. An N2 fault has not been

## 303 PDF p. 16: 6.4. Results (b82412310a1bfe2e:p16:303:10b48abfb8af)
simulated. Replayed with the twin as in online operation, the calibration tests give an RMSE of 0.44

## 304 PDF p. 16: 6.4. Results (b82412310a1bfe2e:p16:304:2ce25324ca5f)
to 1.90◦Cand biases of up to 1.34◦C(Table 6), but with the initial threshold,δ = 3◦Cand

## 305 PDF p. 16: 6.4. Results (b82412310a1bfe2e:p16:305:f8bb6587dbd4)
tp = 30s, the detector gave false alarms in all three, 12 episodes in 2.9 h of monitoring. Ten

## 306 PDF p. 16: 6.4. Results (b82412310a1bfe2e:p16:306:855cfb903879)
are from T2: in E1 and E2, T2 stays below the model, by up to 5.1◦Cduring heating with N1

## 307 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:307:489435cd847c)
0 2 4 6 8 10 12

## 308 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:308:d08e7c800bd1)
time (min) 30 40 50temperature (°C) fault alarm (a) heater fault T4 measured T2 measured T1 measured

## 309 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:309:8c845e754df6)
8 9 10 11 12

## 310 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:310:5e9d9fb083fa)
time (min) 0 200 400 600flow rate (ml/min) fault alarm (b) N1 pump fault F1 measured F1 expected (c) (d)

## 311 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:311:a8f9ae8ed0c4)
Figure 6: Fault tests on the virtual plant with the commands of E3. (a) Heater fault at 150 s and (b) N1 fault at

## 312 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:312:86750eb91828)
600 s: solid line, the virtual plant, and dashed line, the expected value; the dotted line marks the fault instant and the red one, the alarm. (c) and (d) Heating zone of the digital shadow mimic diagram shortly after each alarm, 227 s and 15 s after the fault: the expected value appears next to each measurement; the signals in alarm, boxed, are T1, T2 and T4 in the heater fault and F1 in the N1 fault.

## 313 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:313:1fba5ebb074e)
Table 6: Error of the twin in the calibration and validation tests replayed as in online operation (unfiltered F1 flow

## 314 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:314:d48a49100695)
rate): RMSE per probe, maximum error and largest biasˆT−T ( ◦C), and false alarm episodes of the detector

## 315 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:315:7a45fbc2f635)
with the initial threshold (δ = 3 ◦C, tp = 30s) and with the adopted one (δ = 4.5 ◦C, tp = 45s). E1, E3 and V

## 316 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:316:583ecf4a0db2)
start from rest; E2 starts with the plant hot and is evaluated after the 300 s synchronization stage. Test Use T1 T2T3T4 Max. Max. bias False alarms

## 317 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:317:197935a84428)
E1 Calibration 1.16 1.900.441.18 9.9+1.34(T2) 5 (T2) / 0

## 318 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:318:af2e0ead7edc)
E2 Calibration 1.42 1.751.031.22 4.5+1.14(T2) 4 (T2) / 0

## 319 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:319:66224af8a3fa)
E3 Calibration 1.02 1.311.360.75 6.8−0.72(T2) 3 (T2, T3) / 0

## 320 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:320:fd66169da847)
V Validation 0.26 0.260.250.26 1.0−0.07(T1) 0 / 0

## 321 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:321:849048487b5a)
stopped, and while the heater switches to keep T2 below its ceiling (regulation between 45 and 49◦Cin E1, cut-off at 52◦Cin E2), and in E3, with the same regulation as in E1, it stays 3.8◦C above. The other two, in E3, are from T3, which during the forward-flow pulses and just after them rises up to 6.8◦Cabove the model: perfect mixing attenuates the front of hot product that

## 322 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:322:2b917a8ae9a7)
reaches the cooling section. A sweep ofδ between 3 and 6◦Cand of tp between 30 and 120 s

## 323 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:323:53f53a92f99e)
with these residuals and with the virtual plant shows the trade-off: withδ = 4◦Cand tp = 45s

## 324 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:324:cbdfad295f41)
one false alarm remains in E1, and withδ = 4.5◦Cand tp = 45s there are none and the heater

## 325 PDF p. 17: 6.4. Results (b82412310a1bfe2e:p17:325:cc782ad9d4eb)
fault is detected in 147 s, compared with 107 s with the initial threshold; withtp = 60s it would

## 326 PDF p. 18: 6.4. Results (b82412310a1bfe2e:p18:326:a09747b78522)
be 162 s.δ = 4.5◦Cand tp = 45s were adopted and frozen for V. With them, E1, E2 and E3

## 327 PDF p. 18: 6.4. Results (b82412310a1bfe2e:p18:327:753fd8f1bede)
give no false alarms. E2 still gives them if the twin is initialized by copying the probes, at 48 s, which confirms with the calibrated model the need for the synchronization stage. 20 30 40 50T emperature (°C) V1 V2 V3 T1 T2 T3 T4 T5

## 328 PDF p. 18: 6.4. Results (b82412310a1bfe2e:p18:328:4952a59cf29d)
0 10 20 30 40 50 60 70

## 329 PDF p. 18: 6.4. Results (b82412310a1bfe2e:p18:329:f46c88aeb672)
Time (min) 400 500F1 (ml/min)

## 330 PDF p. 18: 6.4. Results (b82412310a1bfe2e:p18:330:185b2d312dbf)
Figure 7: Measurements from validation test V on the pilot plant. V1: N1 at 65 % and heater power setpoint at

## 331 PDF p. 18: 6.4. Results (b82412310a1bfe2e:p18:331:ad0bbbd7a555)
75 %. V2: N1 at 85 % and heater power setpoint at 50 %. V3: heater off with circulation. The vertical lines mark phase changes. The upper panel shows the measured temperatures and the lower panel shows the product flow rate measured by F1.

## 332 PDF p. 18: 6.4. Results (b82412310a1bfe2e:p18:332:4c0a01326565)
Test V (Table 4 and Fig. 7) started from rest, with 3990 ml in the tank, at N1 speeds and

## 333 PDF p. 18: 6.4. Results (b82412310a1bfe2e:p18:333:780e28524471)
heater powers different from those of the calibration, and lasted 70 min: 4200 consecutive seconds were logged, with no gaps. Throughout the test, the product circulated in diversion, with SOL3 closed and both pumps running, and the heater was cut off when T2 reached its limit in V1 and V2. Replayed with the twin as in online operation, with the calibrated coefficients and the frozen thresholds, V gives an RMSE of 0.25 to 0.26◦C, a largest bias of−0.07◦Cin T1 and a maximum

## 334 PDF p. 18: 6.4. Results (b82412310a1bfe2e:p18:334:65b2bcc09dcc)
error of 1.0◦C(Table 6). It therefore meets the validation criteria set in advance for T1, T2 and

## 335 PDF p. 18: 6.4. Results (b82412310a1bfe2e:p18:335:7630def0e9d3)
T4, and gave no false alarms in 1.17 h of monitoring, either with the adopted threshold or with the initial one. The error is smaller than in the calibration tests because V does not include the situations where the model error concentrates: heating with N1 stopped and the forward-flow steps.

## 336 PDF p. 18: 7. Discussion (b82412310a1bfe2e:p18:336:f23028151c29)
7. Discussion Compared with the published HTST models, oriented towards predictive control (Ibarrola et al., 2002; Khadir and Ringwood, 2003; Rosich and Ocampo-Martinez, 2015; Karimi Pour et al., 2017) or detailed simulation (Gutierrez et al., 2014), this model is deliberately reduced (22 states, 21 coefficients, of the order of a microsecond per second of plant operation), which allows it to run in parallel with the plant and to be simulated forward to predict the phases. Its structure is not arbitrary: the comparison with a single zone and the discretization study show which elements E0

## 337 PDF p. 18: 7. Discussion (b82412310a1bfe2e:p18:337:c33954599e6d)
requires (two zones,N≥ 2) and which it cannot discriminate. As in Karimi Pour et al. (2017),

## 338 PDF p. 18: 7. Discussion (b82412310a1bfe2e:p18:338:585f79967a44)
the standard instrumentation leaves relevant states unmeasured; here the model estimates them in open loop, and the contrast between the two minima (179 versus 78◦Cwith almost equal fits)

## 339 PDF p. 19: 7. Discussion (b82412310a1bfe2e:p19:339:b13fcb868342)
shows that these estimates are not reliable as long as the hot-water loop is not determined. This is a general warning for twins that present estimated internal variables: a good fit at the outputs does not guarantee physical internal states. Compared with statistical sensor monitoring (Negiz et al., 1998), the detector uses residuals with physical meaning and interpretable labels, at the cost of depending on the model error, which forces thresholds of 4.5◦Cand limits the sensitivity to partial faults: a loss of 20 % of the power (about 300 W of the 1.52 kW measured) on the capacity of the hot-water circuit (11.8 kJ/K with the calibrated coefficients) produces a drift of 0.025◦C/s, of the order of 3 min to accumulate 4.5◦C, an estimate that has not been checked on the real plant. The limitations are specific. The structure was chosen with a single test and the problem is multimodal; after the joint calibration,Kcw, Cr and Cg remain at a bound,Ch remains undetermined, and of the pairsC1–G1, C3–G3 and of the T4 probe segment only the time constants are determined. The remaining model error, above all in T2 while the heater switches and in T3 during the forward-flow pulses, gave false alarms with the 3◦Cthreshold chosen with E0 and forced it to be raised to 4.5◦C, at the cost of detecting faults later: there will always be operating situations that a reduced-order model does not reproduce within the threshold. The

## 340 PDF p. 19: 7. Discussion (b82412310a1bfe2e:p19:340:aec4cbd46502)
model does not include the cooling section with mains water, so the twin does not monitor T3 with SOL3 open, the usual case in automatic production. The ambient temperature is constant, and the synchronization stage leaves 5 min without monitoring and has been evaluated with E0 and E2. Validation covers one 70 min test with the product continuously in diversion and no mains water in the cooling section, which does not include heating with N1 stopped or forward flow, where the model error concentrates: its RMSE, 0.25 to 0.26◦C, should not be taken as the error to expect in any operation. Fault tests were conducted on the virtual plant. The actuation depends on the screen being open; moving the model, the detector and the interlock to the server would also make it possible to log the residuals continuously. Finally, the effect of the platform on learning has not been evaluated, for which virtual and remote laboratories (Heradio et al., 2016; Gomes and Bogosyan, 2009) and digital twins in engineering education (Liljaniemi and Paavilainen, 2020) offer a framework.

## 341 PDF p. 19: 8. Conclusions (b82412310a1bfe2e:p19:341:99f2b426215d)
8. Conclusions A digital twin of the Armfield PCT23 HTST pilot plant has been developed, based on a reduced-order physical model with 22 states and 21 effective coefficients, with a two-zone heating unit, countercurrent discretized plate sections and a switched topology, which runs in parallel with the plant at negligible cost and with an energy error below 0.4 %. With the preliminary test, the best minimum found reproduces the measurements with an RMSE of 0.45 to 1.14◦C, but the problem is multimodal and ill-conditioned: several sets of coefficients explain the measurements almost equally well but differ in the unmeasured states, and a single-volume unit does not reproduce the test. The joint calibration with three dynamic tests, the measured curve of the product pump and the prior plant data reproduces the three tests, replayed as in online operation, with an RMSE of 0.44 to 1.90◦Cand fixes the behaviour of the regeneration and cooling sections, although it does not meet all the closure criteria: three coefficients remain at a bound and the collinearity index stays at 32.5. In the 70 min validation test, with two speed and heater power combinations different from those of the calibration and a cooling stage with circulation, the twin gave an RMSE of 0.25 to 0.26◦Cand met the criteria set in advance. The coefficients are effective parameters of the reduced-order model, not measured physical properties.

## 342 PDF p. 19: 8. Conclusions (b82412310a1bfe2e:p19:342:f95b123e6310)
The residuals make it possible to detect temperature, heating and flow deviations and, at the twin level, to shut the plant down with an interlock. A synchronization stage that estimates the unmeasured state makes it possible to connect the twin with the plant hot: without it there were false alarms in seven out of eight connections with the plant hot, and with it in none. On the virtual plant, total faults of the heater and of N1 were detected in 147 and 5 s. On the real plant, the 3◦Cthreshold chosen with E0 gave 12 false alarm episodes in 2.9 h of the calibration

## 343 PDF p. 20: 8. Conclusions (b82412310a1bfe2e:p20:343:27c9cbae3195)
tests, and the adopted one, 4.5◦Cfor 45 s, none, either there or in the validation test. The fault tests on the real plant, the cooling section with mains water and the execution of the model, the detector and the interlock on the server remain to be done. The methodology followed does not depend on pasteurization: upgrading the data acquisition, formulating a reduced-order physical model, fitting it with tests designed according to what each one can determine and monitoring the plant with the model residuals. It is therefore potentially transferable to other thermal processes with limited instrumentation, although in this work it has only been applied to the PCT23. Data and code availability The logs of tests E0, M1, E1, E2, E3 and V are archived in Zenodo together with this article, with a permanent DOI identifier and a document that describes their columns and the conditions of each test. The code of the model and of the detector and the identification and analysis scripts are available from the author upon request. CRediT authorship contribution statement Álvar-Ginés Legaz-Aparicio:conceptualization, methodology, software, validation, formal analysis, investigation, data curation, writing – original draft, writing – review and editing, visualization. Declaration of competing interest The author declares that they have no competing financial interests or personal relationships that could have influenced the work reported in this article. Funding

## 344 PDF p. 20: 8. Conclusions (b82412310a1bfe2e:p20:344:b41e4569f80d)
This research did not receive any specific grant from funding agencies in the public, commercial or not-for-profit sectors. Declaration of generative AI and AI-assisted technologies in the manuscript prepa- ration process During the preparation of this work, the author used artificial intelligence agents (Claude Opus 5.5, by Anthropic) in the model fitting process described in Section 4.1: designing and launching the tests on the plant through the SCADA, fitting the coefficients, comparing the simulations with the measurements and proposing changes in the model structure. The author also used them as support in the development of the code and in the writing of the manuscript, and to translate it into English and review the English text. After using them, the author reviewed and edited the content as needed and takes full responsibility for the content of the publication.
