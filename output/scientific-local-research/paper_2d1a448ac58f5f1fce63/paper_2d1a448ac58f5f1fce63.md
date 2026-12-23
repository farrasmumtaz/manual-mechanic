# Degradation Identification of an EHA Piston Pump by Analysis of Load-Holding States

Authors: Yannick Duensing; Amos Merkel; Katharina Schmitz
Source: https://doi.org/10.3390/fluids9010014
License: CC-BY-4.0
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (c002bb8174f7675d:p1:1:7296e8d0fa13)
Abstract: In pursuit of advancing the development of more electric aircraft, the present research explores the forefront capabilities of electro-hydrostatic actuators (EHAs) as potential replacements for conventional hydraulic flight control systems. EHAs are currently used primarily as backup options due to their limited durability. As of now, the high dynamic axial piston pump is the main cause of the limited longevity of the EHA, due to strong tribological wear. The primary objective of this investigation is the identification of parameters and pump behavior to determine the current wear of the pump, as well as providing valuable insights into run-ins, temperature dependencies, and wear-related efficiency losses for future pump improvements. In the scope of this paper, the design of EHAs is explained in detail and the impact of challenging working conditions on the health status of the pump by comprehensive analysis of load-holding modes is examined. The experimental data for analysis is conducted on a longevity test bench with test profiles specifically designed to simulate real-world operational scenarios. Keywords: electro-hydrostatic actuators; EHA; condition monitoring; load-holding states; piston pump; wear; aircraft hydraulics; order spectrum analysis

## 2 PDF p. 1: 1. Introduction (c002bb8174f7675d:p1:2:dcd54cf71c1a)
1. Introduction Similar to the evolution of automotive steering, which transitioned from multiple interconnected hardware components to steer-by-wire systems, the aviation industry is currently exploring the advancement of decentralized actuation options for flight control systems. In the majority of present aircraft, a centralized hydraulic control system is utilized. This system involves the installation of multiple bulky, noisy, and heavy axial piston pumps

## 3 PDF p. 1: 1. Introduction (c002bb8174f7675d:p1:3:dfbaa6a934d3)
in the aircraft’s fuselage to ensure redundancy in case of a pump failure (see Figure 1).

## 4 PDF p. 1: 1. Introduction (c002bb8174f7675d:p1:4:2fce9a2b2278)
Similarly, redundant pipelines run from these pumps to actuators in ailerons, rudders, and elevators. While this architecture meets safety requirements, it also has drawbacks such as a heavy weight and complexity that require qualified maintenance personnel. Moreover, the use of flame-inhibiting, highly hazardous hydraulic oils increases the risk of physical harm to maintenance staff, but they are necessary to mitigate safety risks during operation. In aviation, valve-actuated pressure-constant hydraulic systems are favored for their excel- lent dynamic performance and robust characteristics [1]. These systems employ a variable delivery pump, which can provide the necessary pressure and volume flow for various operation modes, supplemented by accumulators to handle peak operational demands. Despite meeting all control requirements, pressure-constant hydraulic system architectures face the downside of inherent inefficiency [ 2]. Additionally, the necessity to maintain substantial power reserves in case of emergencies further exacerbates their inefficiency. Electro-hydrostatic actuators (EHAs) offer significant advantages over conventional flight control systems and are the preferred choice for aircraft applications due to their reduced likelihood of jamming, wearing, or overloading, in comparison to electro-mechanical actuators. Fluids 2024, 9, 14. https://doi.org/10.3390/fluids9010014 https://www.mdpi.com/journal/fluids

## 5 PDF p. 2: 1. Introduction (c002bb8174f7675d:p2:5:718cee5c0d52)
Figure 1. Conventional hydraulic flight control topology [3].

## 6 PDF p. 2: 1. Introduction (c002bb8174f7675d:p2:6:a1232685a845)
In the aforementioned design, each actuator is individually driven by a high-power- density permanent magnet synchronous motor, which is paired with a small fixed dis- placement bi-directional axial piston pump [ 4]. Although there are other configuration options available, such as a variable electric motor and variable pump setup, this specific design offers advantages like simplicity, reduced weight, lower energy consumption, and significantly less heat production. A comprehensive overview of the pros and cons of dif- ferent designs can be found in references [5–7]. The control unit receives control commands through electric signals and translates them into power inputs for the electric motor. The volume flow and pressure build-up are regulated by varying the rotational speed of the electric motor and hydraulic pump. To enable both the extension and retraction movements of the actuator while keeping the design and number of components in the EHA minimal, a bi-directional pump is employed. This eliminates the need for additional valves to control the fluid flow direction. However, pressure relief valves are incorporated to safeguard the hydraulic circuit against

## 7 PDF p. 2: 1. Introduction (c002bb8174f7675d:p2:7:c4f50a477cb1)
overload. The decentralized and encapsulated design (Figure 2) offers the advantage of

## 8 PDF p. 2: 1. Introduction (c002bb8174f7675d:p2:8:583803d12fc9)
allowing placement within the wings and brings specific benefits to the system. The independence of each EHA increases safety and redundancy by allowing two units to be located in close proximity within the wing and to work in parallel. EHAs require less power, leading to an overall improvement in the aircraft’s efficiency. Additionally, eliminating redundant centralized pumps, pipes, and filters reduces weight, which can lower fuel consumption or increase the aircraft’s load capacity, leading to a more effective utilization of fossil fuels. Compared to the conventional centralized hydraulic pump system, the likelihood of errors related to the distribution of pressurized oil in the hydraulic circuit due to human errors or component failures is significantly reduced by the deployment of isolated EHAs. This is because control signals are transferred through wires instead of additional hydraulic pipes, and the likelihood of a bus failure is 100 times lower than that of a hydraulic circuit failure [8]. Furthermore, the smaller size of EHAs results in a reduced volume of hazardous fluid, leading to cost savings and lowering the risk of fire and hydraulic leaks. Additionally, the possibility of harm to the maintenance personnel due to contact with the hazardous oil can be eliminated as the entire EHA can be dismounted and replaced without opening the hydraulic circuit. The current utilization of EHAs solely as

## 9 PDF p. 2: 1. Introduction (c002bb8174f7675d:p2:9:9ef3766a764b)
backup systems is primarily due to their limited lifespan when compared to traditional hydraulic control systems. The majority of EHA failures can be attributed to significant wear of hydraulic components.

## 10 PDF p. 3: 1. Introduction (c002bb8174f7675d:p3:10:b668468cff5a)
Figure 2. Comparison of installed aileron EHA (left) and conventional hydraulic actuator (right) [9].

## 11 PDF p. 3: 1. Introduction (c002bb8174f7675d:p3:11:31cb8d38c042)
In the scope of this paper, Section 2 presents related work and the state of the art. This includes operation conditions responsible for the wear occurrences and the different forms of tribological wear relevant to axial piston pumps. Section 3 introduces the test bench and gives a detailed look into the test profiles, which aim to represent real-world applications. Lastly, the results of the investigations are presented and insights gained from analyzing load-holding modes and their correlation to the degradation of the health status of the axial piston pump are discussed. This paper was originally published in the Proceedings of the 2022 IEEE Global Fluid Power Society PhD Symposium and is now extended with novel implementations and results.

## 12 PDF p. 3: 2. Related Work and State of the Art (c002bb8174f7675d:p3:12:175ca329c92a)
2. Related Work and State of the Art Before delving into details of different forms of possible tribological wear in axial piston pumps, it is helpful to first obtain an understanding of the wear causes. For this, in the next subsection, the general design of an axial piston pump is explained followed by the operating conditions of EHAs in aviation application.

## 13 PDF p. 3: 2.1. Pump Design (c002bb8174f7675d:p3:13:3d58dc175e17)
2.1. Pump Design To gain insight into the challenging operational conditions and reasons for wear

## 14 PDF p. 3: 2.1. Pump Design (c002bb8174f7675d:p3:14:3ae100d73679)
occurrences, it is helpful to examine the general design of an axial piston pump. In Figure 3,

## 15 PDF p. 3: 2.1. Pump Design (c002bb8174f7675d:p3:15:a1edf3619f2b)
a schematic representation of an axial piston pump is shown, comprising components such as the cylinder block, slipper, piston, swash plate, and valve plate. During operation, the swash plate and the valve plate remain stationary. The pistons perform a linear motion within the bores of the rotating cylinder block. Connected to the pistons, the slippers are pressed against the swash plate. These slippers play a crucial role in increasing the load capacity by distributing the load and creating a partial hydrostatic relief. In addition to the pressure forces within the cylinder chambers, a spring is installed between the axis and the cylinder block. This spring ensures constant pressure between the cylinder block and the valve plate, effectively minimizing internal leakage by maintaining a separation between the suction and high-pressure ports. The interaction between the mentioned components will be discussed in more detail in the wear subsection.

## 16 PDF p. 4: 2.1. Pump Design (c002bb8174f7675d:p4:16:b087dbfec17d)
Figure 3. Schematic of a fixed-angle axial piston pump. Adapted from [10].

## 17 PDF p. 4: 2.1. Pump Design (c002bb8174f7675d:p4:17:d7612e3ac0c3)
In the vast majority of axial piston pump designs, the pumps are constructed to run at constant speeds below a certain maximum and above the threshold of mixed friction. This ensures one ideal working point in which little to no wear is present. To vary the volume flow of the pump, the swash plate angle is adjustable. Increasing the angle results in greater piston travel in the cylinder block, and thus, larger displacement. At identical speeds, a higher displacement correlates to higher volume flow output; vice versa, de- creasing the swash plate angle causes a decrease in volume flow output. While this design has significant advantages in terms of longevity and robustness, the overall footprint of a variable displacement piston pump is larger due to the control actuator mechanism responsible for the angle alteration [11]. The design of the pumps used in EHAs aims for the smallest footprint possible to accommodate the lack of placement space and to save weight. Hence, a fixed displacement pump is selected. Here, the volume flow is altered by rotational speed changes. Since the technical challenges of varying the swash plate angle are easier than adjusting the rotational speed, high-performance E-motors are needed to reach similar hydraulic performance. This inherently presents another challenge. To meet space requirements, the motors need to be as small as possible as well. Yet, this contradicts the technological law that states that more torque requires larger rotor/stator

## 18 PDF p. 4: 2.1. Pump Design (c002bb8174f7675d:p4:18:b45f34c8ed84)
combinations. An alternative route is to increase the rotational speeds. To fulfill reaction responsiveness, this solution requires high acceleration capabilities. For this, the inertia, and thus mass, of the rotor, shaft, cylinder block, and pistons need to be minimal. Taking into account all these listed requirements results in miniature axial piston pumps of below 1 cm3 displacement and rotational speeds above 10,000 rpm. Additionally, the movement of the control surfaces by a hydraulic piston induces the need for a bi-directional operation of the pumps to minimize the number of hydraulic components.

## 19 PDF p. 4: 2.2. Operation Condition (c002bb8174f7675d:p4:19:8469aa46ce42)
2.2. Operation Condition The general flight of a cargo or passenger aircraft can be divided into three sections. During start and landing, the flight control actuators need to deploy high forces, thus high pressure levels are necessary. Similarly, high pressures combined with high flow rates are needed to handle turbulent conditions. However, these demanding conditions represent only a small portion of the entire air travel experience. During quasi-static flight states, the flight control system primarily operates under load-holding conditions, where the control surfaces experience minor position changes. For instance, in the case of an aileron during the cruise state, Shi et al. found that approximately 71% of all deflections of the aileron occurred within a range of 2% of the maximum deflection [12]. Further operational cycles and flight control behavior can be explored in greater detail in [13]. In the case of an EHA or an axial piston pump in general, load-holding states are not ideal as the rotational speeds are minimal to uphold the low actuator loads. The

## 20 PDF p. 5: 2.2. Operation Condition (c002bb8174f7675d:p5:20:09ae156c50e4)
occurring volume flow can be traced back to internal and external leakage. In this state, the hydrodynamic lubrication film between tribological contact surfaces diminishes. Combined with the still high forces on the components, the lubrication gap decreases to the point of solid friction of the contact pairings. The low volume flow due to the slow rotational speeds during load-holding adds a further disadvantage to the operation state as the minimal fluid flow within the EHA leads to a reduced cooling capacity. Commonly, the fluid flow aids in transporting of heat away from its source. During load holding, the restricted flow limits effective cooling. Furthermore, when the pump operates in a bi-directional manner, it encounters frequent zero-crossings, causing the relative rotational speed to drop to zero. Consequently, the lubrication film between components, such as the swash plate, slippers, cylinder block, and valve plate, reduces to the point of contact during these instances.

## 21 PDF p. 5: 2.3. Wear (c002bb8174f7675d:p5:21:447348594ab8)
2.3. Wear The operation conditions have a notable impact on various component surfaces within the EHA, leading to a reduction in the functionality of the pump. Among these effects, wear is particularly prevalent in EHA piston pumps. Overheating, oil contamination, and cavitation are also significant factors contributing to the deterioration of the pump. A comprehensive understanding of all the known influences on the EHA pump is provided in reference [14].

## 22 PDF p. 5: 2.3.1. Friction (c002bb8174f7675d:p5:22:2970812293ab)
2.3.1. Friction In general, the design of contact pairs within hydraulic systems aims to facilitate the presence of a lubrication film that prevents detrimental solid contact. However, in real-world applications, the occurrence of force and load spikes raises the probability of encountering mixed and solid friction. While intentional in the context of run-ins for axial piston pumps to eliminate manufacturing deviations, this phenomenon leads to the degradation of functional surfaces within contact pairs during normal operation.

## 23 PDF p. 5: 2.3.1. Friction (c002bb8174f7675d:p5:23:164aa642ab24)
In Figure 3, three major friction areas can be identified, resulting from the relative

## 24 PDF p. 5: 2.3.1. Friction (c002bb8174f7675d:p5:24:5664087d8beb)
rotational motion between the valve plate and cylinder block, as well as the slipper and swash plate. Additionally, the linear movement of the pistons within the cylinder block can also cause friction [15], although previous investigations at Liebherr Aerospace (LLI) have shown no significant wear in this area [16]. In contrast, the contact pairings between the slippers and swash display significant wear on the metallic sealing lands of the slipper due

## 25 PDF p. 5: 2.3.1. Friction (c002bb8174f7675d:p5:25:5ebc1be02eeb)
to solid friction (Figure 4). This wear can be a common cause of function loss in the EHA,

## 26 PDF p. 5: 2.3.1. Friction (c002bb8174f7675d:p5:26:980b30a95172)
as it impacts the performance and functionality of the system. While the surfaces between the cylinder block and valve plate may show some deterioration, no significant functional losses of the EHA have been traced back to this contact pairing. Further details on the linear movement of pistons within the cylinder block can be found in references [13,17,18], but it is not the primary focus of this paper. Instead, the main attention is directed towards understanding and addressing the issues related to the contact pairing of slippers and swash plate, which can have a significant impact on the overall performance and longevity of the EHA. The geometry design of the sealing lands is a critical factor for the proper functioning of the pump. A small amount of fluid flows through a bore in the slipper and piston, creating pressure between the slipper and swash plate. This pressure build-up enables the formation of a fluid film that separates the surfaces, drastically reducing wear. The outer lands in the slipper serve as controls to ensure a uniform fluid film on all sides and prevent

## 27 PDF p. 5: 2.3.1. Friction (c002bb8174f7675d:p5:27:fbd39a37f020)
tilting of the slipper. However, in the case of degradation (as shown in Figure 4b), the

## 28 PDF p. 5: 2.3.1. Friction (c002bb8174f7675d:p5:28:e6ad2363ee3d)
lands become worn down. As a result, a correct pressure field can no longer be maintained, leading to further wear and reduced efficiency of the pump.

## 29 PDF p. 6: 2.3.1. Friction (c002bb8174f7675d:p6:29:d0d79bc0ba33)
Figure 4. (a) Factory state and (b) worn down piston [13,16].

## 30 PDF p. 6: 2.3.2. Overheating (c002bb8174f7675d:p6:30:39a26870be5c)
2.3.2. Overheating The encapsulated design of EHAs poses a significant disadvantage concerning heat dissipation compared to conventional hydraulic control systems. In conventional systems, the fluid is used to transport heat away from its source, effectively dissipating it. However, in EHAs, the encapsulated architecture combined with the small oil volume restricts the cooling capabilities of the system. As a consequence, additional cooling surfaces need to be incorporated to mitigate the heat build-up. When the temperature increases, the viscosity of the fluid decreases, leading to reduced load-carrying capacities of the lubrication interfaces. This decrease in viscosity also contributes to higher levels of internal leakage and cavitation within the system [19–21]. Rising component temperatures can cause thermal deformations, altering the gap heights between various components. An increased gap height, in turn, can lead to increased leakage or friction, further impacting the overall performance and efficiency of the EHA system.

## 31 PDF p. 6: 2.3.3. Oil Contamination (c002bb8174f7675d:p6:31:aaad50b335fd)
2.3.3. Oil Contamination Component wear, improper installation and maintenance practices, or unsealed ports can introduce foreign particles into hydraulic circuits. Among these particles, metallic wear particles of varying sizes are particularly problematic as they can travel throughout the entire system and cause significant damage [22,23]. Filter elements play a crucial role in preventing damage caused by foreign particles, but it is important to note that they can only prevent damage from particles that actually pass through the filter. Prior to reaching the filter, particles can already lead to severe damage within the system. In general, smaller particles are typically less harmful than larger ones, but they can still cause issues. Larger particles can result in deep scratches on functional surfaces or block pressure relief bores in pistons and pressure relief valves.

## 32 PDF p. 6: 2.3.4. Cavitation (c002bb8174f7675d:p6:32:aaef5c663b5b)
2.3.4. Cavitation Cavitation refers to the phenomenon where gaseous or vaporous cavities are dynam- ically formed in a liquid due to rapid pressure drops [ 24]. The severity of the pressure drop determines the type of cavitation. When the pressure drops below the saturation level of the liquid, gaseous cavitation occurs, leading to the generation of air bubbles. If the pressure drops even further, the fluid itself starts to vaporize, resulting in the formation of vapor bubbles. However, since the difference between the saturation pressure and the vaporization pressure is significant, most instances of cavitation are associated with the formation of air bubbles [25]. Damage to hydraulic components can occur when these air bubbles travel to areas of high pressure within the system. At this point, the air bubbles

## 33 PDF p. 7: 2.3.4. Cavitation (c002bb8174f7675d:p7:33:72aec3138f6f)
collapse, generating pressure ripples strong enough to cause erosion and damage to the component surfaces. When considering high-speed axial piston pumps used in EHAs, with rotational speeds of up to 15,000 rpm and rapid acceleration phases, four distinct areas are susceptible to cavitation. These areas can be explained in the order of their occurrence during one rotation, starting with the overlay of the piston chamber of a fully retracted piston with the inlet. In this first area, the remaining oil in the chamber is still at the outlet pressure, which is higher than the inlet pressure. As a result, there is a short backflow of oil to the inlet, leading to a significant pressure drop [26]. The second area is encountered when the extracting piston draws oil into the chamber. Due to the extremely high speeds involved, a high flow rate is required to fill the void, causing another pronounced pressure drop at the inlet and creating conditions favorable for cavitation [24]. The third area is the overlay of the outlet and piston chamber. Initially, the pressure at the outlet is higher than in the piston chamber since the piston has not reached its fully retracted position. As a result, oil flows from the outlet into the chamber, creating a jet flow that causes a pressure drop at the outer edge of the chamber [27]. Finally, the high rotational speeds generate strong centrifugal forces within the chambers of the cylinder block. These forces push denser

## 34 PDF p. 7: 2.3.4. Cavitation (c002bb8174f7675d:p7:34:88116abe821f)
fluid to the outer regions while leaving lighter fluid in the center, resulting in a pressure gradient [27]. The phenomenon of cavitation in EHAs cannot be neglected due to their significantly higher rotational speeds compared to more common axial piston pumps used in mobile or industrial applications. Cavitation can negatively impact the efficiency of the pump, especially when operating at speeds close to the maximum limit. During high-speed rotation, the formation of air bubbles can hinder the delivery of oil into the chamber, leading to an underutilization of the compression volume and reduced volumetric efficiency [28]. This inefficiency can lead to energy losses and reduced overall performance of the EHA. Moreover, the collapsing of air bubbles generates noise and vibrations within the system, which can contribute to additional wear and damage to components. To protect against cavitation, EHAs are equipped with gas-charged accumulators that ensure a predefined minimal pressure on the inlet side. While the pressure drop at the inlet cannot be entirely prevented, by increasing the initial pressure level, the drops do not reach the threshold for gaseous formation.

## 35 PDF p. 7: 3. Materials and Methods (c002bb8174f7675d:p7:35:c0d3c9266125)
3. Materials and Methods To achieve durability requirements for front-line applications in modern aviation, the axial piston pump robustness needs to be improved. Liebherr Aerospace developed a test bench to test out different scenarios to identify harmful operation conditions and wear, as well as adjusted pump designs, materials, and working fluids. The test bench will be presented first, followed by test cycles representing real-world behavior developed at ifas.

## 36 PDF p. 7: 3.1. Test Bench (c002bb8174f7675d:p7:36:139a9849827a)
3.1. Test Bench

## 37 PDF p. 7: 3.1. Test Bench (c002bb8174f7675d:p7:37:58e8df1f2d88)
Figure 5 shows the test bench used for evaluating the axial piston pump’s performance

## 38 PDF p. 7: 3.1. Test Bench (c002bb8174f7675d:p7:38:85211ca0e36d)
and durability. The unit under testing (UUT), which is the bi-directional piston pump, is connected to a high dynamic electric motor through a magnetic clutch and shaft. This arrangement replicates the geometry of an EHA accurately. To simulate the applied load, a proportional pressure control valve is utilized. The pressurized oil can flow in either direction through mirrored pneumatic actuated ball valves and check valves before reaching

## 39 PDF p. 7: 3.1. Test Bench (c002bb8174f7675d:p7:39:6f4f103523b5)
the control valve. The flow of oil is then directed through a 5 μm filter before proceeding to

## 40 PDF p. 7: 3.1. Test Bench (c002bb8174f7675d:p7:40:471b61c0936f)
the current low-pressure side of the system. The test bench also includes a second drain filter and a gas-charged accumulator, and cooling channels. The cooling channels are located in the pump casing. An external control unit manages the electric motor, while multiple sensors monitor pressure, temperature, and volume flow during each test run. With this experimental setup, it is feasible to expose the pump to loads comparable to those of the front-line operation of an EHA.

## 41 PDF p. 8: 3.1. Test Bench (c002bb8174f7675d:p8:41:bc8c41739354)
Figure 5. Layout of the durability test bench.

## 42 PDF p. 8: 3.2. Test Cycles (c002bb8174f7675d:p8:42:67a40854b2bc)
3.2. Test Cycles

## 43 PDF p. 8: 3.2. Test Cycles (c002bb8174f7675d:p8:43:ff3e93ef4efb)
Based on the insights from an LLI test [16], ifas defined three test cycles (Figure 6) to

## 44 PDF p. 8: 3.2. Test Cycles (c002bb8174f7675d:p8:44:ba947c43baf4)
closely resemble real-world application conditions and evaluate the pump’s robustness under mixed friction, high speed, and acceleration scenarios. All three test cycles are performed consecutively, with predefined runtimes based on their occurrence frequency in real-world applications. Each test cycle comprises three speed profiles and three pressure stages, providing a comprehensive assessment of the pump’s performance under varying conditions. Before each test cycle, the oil is cooled down to 13 ◦C. Sensor signals are recorded at all times. Yet, only data of steady temperature levels are used for analysis. Data of the warming phases are not taken into account. After each completed test cycle, the test bench was disassembled, and the components of the pump were examined using 3D laser profilometry [29]. In total, mixed friction, high speed, and acceleration each were run three times. As previously mentioned, during the most common operation, the actuator experi- ences minimal movement and is primarily engaged in correcting small displacements in both positive and negative directions. To represent this behavior accurately, the mixed- friction profile is designed as a sine course around zero with low rotational speeds and load-holding states. In both the sine profile and load-holding states, the same effect of an undeveloped hydrodynamic compensation, leading to solid contact, is present. The high-speed profile is designed to simulate critical rotational speeds that can lead

## 45 PDF p. 8: 3.2. Test Cycles (c002bb8174f7675d:p8:45:c0f5090b0436)
to wear issues caused by unstable movements, such as tipping of the cylinder block and slippers. These unstable movements are attributed to the influence of centrifugal forces, which can result in larger gaps between contact pairs on one side and more solid contact on the opposite side [30]. Furthermore, higher speeds increase the likelihood of cavitation occurrences. Similar to the mixed-friction profile, the high-speed profile also uses a sine curve with high positive and negative rotational speeds above a minimal threshold. During

## 46 PDF p. 9: 3.2. Test Cycles (c002bb8174f7675d:p9:46:05bb55fc10c1)
the changes in direction in this profile, the load is lowered to a minimum to ensure that other factors do not have a significant impact. The acceleration profile is designed to replicate sudden changes in the control signal that can occur during turbulent conditions. This profile comprises short accelerations from above mixed friction to high speeds. Similar to the previous profiles, the load during changes in direction is kept to a minimum to isolate the effect of acceleration and assess its impact on the pump’s performance.

## 47 PDF p. 9: 3.2. Test Cycles (c002bb8174f7675d:p9:47:b5382dd9801f)
Figure 6. Test profiles.

## 48 PDF p. 9: 4. Results (c002bb8174f7675d:p9:48:62142059f88d)
4. Results

## 49 PDF p. 9: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p9:49:7e933da8d457)
4.1. Load-Holding States Analysis The main focus of this paper is to identify wear progression by analyzing the load- holding states of the pump. During load-holding states, the rotational speed of the pump decreases to a complete halt, and one of the pneumatic ball valves is closed depending on the rotation direction. The speed of the pump is then increased linearly until the pressure reaches a predefined level of 200 bar, at which point the second pneumatic ball valve closes

## 50 PDF p. 9: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p9:50:829ffaa2f42a)
to measure the leakage of the first valve. Figure 7 illustrates this process for four possible

## 51 PDF p. 9: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p9:51:0864431c2165)
schematic courses for different states of deterioration. In the top graph, the slow increase in rotational speed from zero is depicted. The bottom graph shows the simultaneous pressure build-up between the pump and the pneumatically actuated ball valve. The higher the pump’s wear the higher the speed ramp, and thus, the longer it takes for the pump to achieve the aimed for pressure level of 200 bar.

## 52 PDF p. 9: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p9:52:24a5f09738f2)
Figure 7. Schematic speed ramp (top) and pressure build up (bottom) of load-holding states in four

## 53 PDF p. 9: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p9:53:f4fe75645d0c)
stages of deterioration, from left (pump functional) to right (pump worn down).

## 54 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:54:41ccee1548d6)
The load-holding procedure is conducted after approximately 270 sine cycles have been completed. In total, over 3700 load-holding measurements were recorded. To present the findings in a consistent and organized manner, four measurement segments are selected

## 55 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:55:65b6e91c4c50)
(Figure 8). Each measurement segment comprises 60 load-holding recordings. These

## 56 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:56:c9721902d1a1)
recordings are carefully chosen to ensure consistency and reliability in the data. The outliers

## 57 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:57:9320b8440fc0)
in Figure 8 (e.g., cycles 800–900) represent faulty behaviors of the cooling which resulted

## 58 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:58:15d7fff78a9c)
in manual restarts of the test bench. The findings from each of these four measurement

## 59 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:59:f8cd90a83cf2)
segments are presented in Figure 9a,b, allowing for a clear and concise presentation of

## 60 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:60:84746815e0fc)
the results. At the beginning of the tests, the pump was in a factory-new condition and had only undergone run-in procedures specified by the manufacturer. The initial load-holding measurements show an increasing trend in the maximum rotational speed, reaching around

## 61 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:61:c7c7cac4db41)
95 rpm (Figure 8, Segment 1). However, as Segment 1 progresses, the maximum rotational

## 62 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:62:c74bf07b9341)
speed starts to decline continuously, eventually stabilizing at around 85 rpm. Throughout this segment, the fluid temperature remains constant at 48 ◦C, allowing for valuable observations. The decline in rotational speed offers initial insights into the pump’s behavior. The constant oil temperature and zero leakage over the ball valve suggest that the viscosity of the hydraulic fluid remains constant. Consequently, the differences observed in rotational speed can be attributed to material changes in the components of the pump. Lower rotational speeds required to achieve the same pressure build-up indicate a reduction in internal and external leakage, leading to an improvement in volumetric efficiency. This improvement is attributed to the reduction in manufacturing deviations in the pump’s functional interfaces.

## 63 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:63:78daf0c22be8)
Figure 8. Maximum rotational speeds for all load-holding states.

## 64 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:64:d08174720d27)
Figure 9. Maximal rotational speeds for each segment’s load-holding states at steady temperatures.

## 65 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:65:d2bca9186054)
The subfigures represent the four highlighted segments of Figure 8. Each blue point represents one

## 66 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:66:35b8429d3071)
load-holding measurement.

## 67 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:67:d54425bf736f)
Segment 3 of Figure 8 was chosen to illustrate the impact of temperature changes on

## 68 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:68:5b44ab714317)
the maximum rotational speeds required to reach the specified pressure level. In Figure 9b,

## 69 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:69:c01218c5ae77)
the measurements show rotational speeds of around 82 rpm at fluid temperatures just below

## 70 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:70:8a9e184f2ea8)
48 ◦C, while Figure 9c displays measurements taken at a temperature of 33 ◦C. To ensure

## 71 PDF p. 10: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p10:71:37cdfab6e27c)
the validity of the results, a comparison of the wear levels of the pump’s components before both segments was conducted using 3D profilometry. The analysis revealed negligible

## 72 PDF p. 11: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p11:72:bf5bdd49a180)
differences in wear, ruling out any impact on the pressure build-up due to changes in the pump’s functional interfaces. Therefore, the observed differences in maximum rotational speed can be attributed solely to viscosity changes in the hydraulic fluid caused by the temperature variations.

## 73 PDF p. 11: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p11:73:beaec002865b)
In Segment 4 of Figure 8, additional load-holding measurements were conducted

## 74 PDF p. 11: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p11:74:be3d3392eb69)
after high-speed and acceleration test runs, which represent 30% of all expected high- speed and acceleration instances during the pump’s lifespan. The mean temperature of these measurements is similar to the mean temperature of Segment 3 with 31 ◦C versus

## 75 PDF p. 11: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p11:75:146ae829d66d)
33 ◦C. To compare the findings of Segments 3 and 4, Figure 10 is used to demonstrate

## 76 PDF p. 11: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p11:76:5fa8d641e056)
the differences. Both figures present five courses of the rotational speed ramp and the simultaneous pressure build-up for Segments 3 and 4. It is observed that the pressure build-up in Segment 3 is significantly faster, requiring a shorter speed ramp to achieve the desired pressure limit of 200 bar. In contrast, the pressure build-up in Segment 4 is much slower, necessitating a higher speed ramp. To isolate the impact of wear and exclude other factors, such as viscosity and leakage, further investigations were conducted. Given that the temperatures in Segments 3 and 4 are similar, the viscosity can be assumed to be constant. Additionally, leakage tests of the ball valve and inspections of external oil flow measurements did not reveal significant increases in external leakage or leakages over the ball valves. Hence, the higher rotational speeds needed to achieve the threshold of 200 bar and the corresponding additional oil can be attributed to internal leakage, a clear indicator

## 77 PDF p. 11: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p11:77:af0e5f485373)
of a strongly deteriorated pump. For a more visible comparison, Figure 10 contrasts ten

## 78 PDF p. 11: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p11:78:50036f9788f0)
measurements of Segment 3 with ten measurements of Segment 4.

## 79 PDF p. 11: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p11:79:1cfac99849c7)
Figure 10. Speed ramp (top) and pressure build-up (bottom) of load-holding states: 10 measurements

## 80 PDF p. 11: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p11:80:ba8f8802fc7a)
of segment 3 and 10 measurements of segment 4.

## 81 PDF p. 11: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p11:81:0d690b0c4d79)
When analyzing Figure 10, a clear difference in the pressure build-up course is visible.

## 82 PDF p. 11: 4.1. Load-Holding States Analysis (c002bb8174f7675d:p11:82:f1d44936c746)
The pump in its deteriorated state takes about three times as long as in its functional state to achieve the threshold of 200 bar. Interestingly, strong fluctuations are also noticeable in the pressure signal. While the increased time for the pressure build-up can be linked to the overall wear of the pump, the fluctuations need to be further investigated. Three possible explanations for this phenomenon include:

## 83 PDF p. 12: 1. An increase in gap height between the cylinder block and valve plate; (c002bb8174f7675d:p12:83:46629808205f)
1. An increase in gap height between the cylinder block and valve plate;

## 84 PDF p. 12: 2. A shift in the changeover point; (c002bb8174f7675d:p12:84:3a7f32e1402b)
2. A shift in the changeover point;

## 85 PDF p. 12: 3. Blockage or leakage of one or more pistons. (c002bb8174f7675d:p12:85:36fb345efa20)
3. Blockage or leakage of one or more pistons. An increase in the gap height between the valve plate and cylinder block leads to a higher oil flow from the outlet to the inlet, which can result from wear between the contact pairs. Deviations from the mean pressure value can indicate a shift in the changeover point between the cylinder block and the valve plate. This shift, caused by increased gaps in the mounting part of the valve plate, causes the overlay of the chamber and outlet to occur earlier, leading to higher backflow. Similarly, the overlay of the chamber and inlet occurs earlier, resulting in additional backflow towards the low-pressure side [31]. A blockage or leakage due to a malfunctioning piston will similarly cause oil from the outlet to flow back into the piston chamber, and thus, momentarily result in a pressure drop as well as account for a backflow at the inlet combined with a pressure spike. As a result of these factors, the maximum potential of the pumps is not fully utilized and the efficiency is sub-optimal. To determine which of the aforementioned three possible causes is responsible for the pressure ripples, a closer examination of the trends in rotational speed, power, and pressure

## 86 PDF p. 12: 3. Blockage or leakage of one or more pistons. (c002bb8174f7675d:p12:86:8015df9009f5)
build-up is necessary. In Figure 11, two load-holding operations are compared in more

## 87 PDF p. 12: 3. Blockage or leakage of one or more pistons. (c002bb8174f7675d:p12:87:4d202278f93c)
detail. In the first load-holding range, the pump shows no signs of wear (measurement 1300), whereas in the second range, wear is evident (measurement 2300). Between these load-holding operations, the pump was disassembled multiple times, and the high-speed and acceleration profiles were run.

## 88 PDF p. 12: 3. Blockage or leakage of one or more pistons. (c002bb8174f7675d:p12:88:86dcca201972)
Figure 11. Comparison of speed, pressure, and power of load-holding measurement functional (1300)

## 89 PDF p. 12: 3. Blockage or leakage of one or more pistons. (c002bb8174f7675d:p12:89:f4e3f9283704)
and worn down pump (2300). To facilitate comparison, both measurements focused on the same rotational speed ranges. As seen in the upper-right section of the figure, the rotational speeds are closely matched, ensuring a constant and non-deviating test profile. The comparison of power in this range also exhibits a qualitatively similar trend. However, since the pressures at these rotational speeds are significantly higher in the unworn condition, higher torques are also expected, which can account for the discrepancies in power values. Therefore, only a qualitative, not a quantitative comparison is feasible. The lower-right graph in the figure illustrates the pressure build-up for both mea- surements. It is evident that the pressure at the pump outlet builds up more linearly and consistently in good condition. In contrast, the pressure build-up in the second measure-

## 90 PDF p. 13: 3. Blockage or leakage of one or more pistons. (c002bb8174f7675d:p13:90:5140c3761d6f)
ment (2300) is notably more inconsistent with significant fluctuations. By further analyzing the data, a pattern can be identified. After a momentary pressure build-up between 0.4 and 0.5 s, the pressure does not continue to rise but even slightly decreases from 0.5 to 1.3 s, which suggests a higher backflow from the pressure outlet. Internal leakage is not visible at that point as the pressure at the inlet does not increase substantially. Subsequently, the pressure rapidly builds up again. While the occurrence of a twisted valve plate is still a possibility, the level of pressure drops and increases contradicts this hypothesis. Additionally, for the present fluctuation in the pressure signal to be attributed to a twisted valve plate, the plate would need to rotate back periodically, which is unlikely since the rotation direction does not change over one load-holding test. In the case of the increased gap between the cylinder block and the valve plate at a high level, a continuous internal leakage would be the result. The pressure signal would show a similar overall pattern, but without the pressure drops and peaks. Although this cannot be ruled out, it does not explain the pressure variation. Therefore, the malfunction of one or more pistons is likely to be the root of the oscillating pressure and will be discussed in more detail in the following subsection.

## 91 PDF p. 13: 4.2. Pressure Ripple Investigation (c002bb8174f7675d:p13:91:94e197f9f2a0)
4.2. Pressure Ripple Investigation Deriving a conclusion about the pressure ripples visible in the signal in case of a dam- aged pump is not possible in the time domain. Therefore, a translation into the frequency

## 92 PDF p. 13: 4.2. Pressure Ripple Investigation (c002bb8174f7675d:p13:92:3d19e723298d)
domain is necessary. Figure 12 (top) displays the result of a fast Fourier transformation

## 93 PDF p. 13: 4.2. Pressure Ripple Investigation (c002bb8174f7675d:p13:93:5bbf161e1719)
(FFT) of both pressure build-ups 1300 and 2300. The fast Fourier transformation is an algorithm that allows for an efficient calculation of the discrete Fourier transformation (DFT) [32]. In the case of the pressure signal, it is used to decompose a digital signal into its frequency components for later analysis. Due to the increasing rotational speed of the pump, no clear separation between both frequency spectra is noticeable. Similarly,

## 94 PDF p. 13: 4.2. Pressure Ripple Investigation (c002bb8174f7675d:p13:94:5ddbe29ecd6d)
the calculation of the power spectral density via the Welch method (Figure 12, bottom)

## 95 PDF p. 13: 4.2. Pressure Ripple Investigation (c002bb8174f7675d:p13:95:e72284428254)
does not differentiate both conditions clearly. The method is a viable analysis technique, as it improves the accuracy of the FFT analysis by dividing the signal into overlapping segments. For each segment, individual FFTs are computed. By averaging the resulting FFTs, signal noise is reduced, which is known to be useful for signals with non-stationary characteristics [33].

## 96 PDF p. 13: 4.2. Pressure Ripple Investigation (c002bb8174f7675d:p13:96:b03cc473c2e5)
Figure 12. Fast Fourier transformation (top) and Welch’s spectral density estimation ( bottom) of

## 97 PDF p. 13: 4.2. Pressure Ripple Investigation (c002bb8174f7675d:p13:97:d72507268067)
load-holding states 1300 and 2300.

## 98 PDF p. 14: 4.2. Pressure Ripple Investigation (c002bb8174f7675d:p14:98:5b6f86fbeb9b)
Going one step further, order spectrum analysis offers the option to investigate the signal decoupled from varying rotational speeds. Order analysis involves the dynamic resampling of time data based on a rotational signal. This resampling, known as order tracking, converts time data into the angle domain, resulting in equally spaced samples relative to the machine’s rotational angle. Subsequently, the data are divided into FFT angle blocks, transformed into the order domain via FFT, and phase-aligned for averaging. Similar to the Welch method, this averaging helps to reduce random noise while preserving rotational characteristics, resulting in averaged complex order spectra as the output of

## 99 PDF p. 14: 4.2. Pressure Ripple Investigation (c002bb8174f7675d:p14:99:0a99cd4bd9f4)
the analysis. Figure 13 displays the order spectra for the same ten load-holding states

## 100 PDF p. 14: 4.2. Pressure Ripple Investigation (c002bb8174f7675d:p14:100:4987ae689fdc)
displayed in Figure 10. Again, there are five measurements each of the functional (top) and

## 101 PDF p. 14: 4.2. Pressure Ripple Investigation (c002bb8174f7675d:p14:101:72c8d038c181)
the deteriorated (bottom) pump. The order spectra enable an easy separation between good and damaged states. For the functional pump, no apparent peaks of any order are visible, whereas a peak at the first order in the damaged pumps is clearly detectable. This represents a fault in one of the seven pistons, which supports hypothesis three presented earlier. Still, since more peaks at order two and three are also recognizable, possible degradation of more than one piston is probable. Nonetheless, it was possible to derive a viable solution for the cause of the pressure fluctuation.

## 102 PDF p. 14: 4.2. Pressure Ripple Investigation (c002bb8174f7675d:p14:102:cb4913469f5f)
Figure 13. Order spectra of load-holding states for functional (top, runs 1300−1310) and worn pump

## 103 PDF p. 14: 4.2. Pressure Ripple Investigation (c002bb8174f7675d:p14:103:d99cf6bdacb0)
(bottom, runs 2300−2310).

## 104 PDF p. 14: 4.3. Progressive Deterioration (c002bb8174f7675d:p14:104:81664d1a63b5)
4.3. Progressive Deterioration Lastly, the continuous degradation of the pump after initial wear is worth mentioning. Analysis of the last 700 load-holding measurements after the high-speed and acceleration

## 105 PDF p. 14: 4.3. Progressive Deterioration (c002bb8174f7675d:p14:105:01616c8c2db3)
tests reveals a continuous incline in the rotational speed (Figure 14). This finding suggests

## 106 PDF p. 14: 4.3. Progressive Deterioration (c002bb8174f7675d:p14:106:8a998ee37269)
that the high-speed and acceleration tests not only cause harm to the pump interfaces, leading to increased internal leakage, but they also enable subsequent wear during mixed- friction operation. As a result, the deterioration of the pump is further accelerated. The observed continuous increase in rotational speed indicates that the wear and damage caused by the high-speed and acceleration tests have long-term effects on the pump’s performance during mixed-friction operation.

## 107 PDF p. 15: 4.3. Progressive Deterioration (c002bb8174f7675d:p15:107:7b65afe12233)
Figure 14. Visualization of pump degradation by continuously increasing maximum rpm of load-

## 108 PDF p. 15: 4.3. Progressive Deterioration (c002bb8174f7675d:p15:108:8ff22f10ede8)
holding states.

## 109 PDF p. 15: 5. Discussion (c002bb8174f7675d:p15:109:57ef84cb2415)
5. Discussion Overall, analyzing the load-holding states presents a straightforward possibility to detect the health status of the tested high dynamic piston pump developed for application in primary flight actuation. Through the analysis of load-holding states, valuable insights into run-in processes, temperature dependencies, and wear impacts were obtained. The measurements revealed an additional run-in process beyond the initial predefined run-ins, along with an increase in internal leakage associated with rising fluid temperatures. No- tably, after high rotational speed and acceleration tests, a significant increase in internal leakage and a decline in efficiency were detected. Subsequent load-holding tests also showed a continuous increase in internal leakage, indicating accelerated wear progression following initial wear occurrences. Lastly, unexpected fluctuation in the pressure signal during load-holding tests in a deteriorated state required a closer look to determine the root cause. Analysis of pressure signals in the frequency domain (FFT and Welch) resulted in no major additional information gain. Yet, order spectrum analysis provided the necessary information to identify the reason behind the increased pressure ripples. Due to a peak in the first order, a valid inference could be drawn regarding a malfunctioning piston. This would result in backflow at the high-pressure outlet as well as pressure spikes, which were

## 110 PDF p. 15: 5. Discussion (c002bb8174f7675d:p15:110:a52362c605da)
present at all pressure measurements after initial wear occurred. Still, other influences, like the presented twisted valve plate and an increased gap height between valve plate and piston barrel, cannot be neglected when explaining the pressure build-up in a deteriorated state. While these appearances do not cause fluctuations on the same scale as a malfunc- tioning piston, they do increase internal leakage and will result in slower pressure build-up, resulting in an overall decrease in efficiency. To ensure the reliability of the presented findings, the contact pairs were additionally analyzed visually. After each test, the pump was disassembled, and all contact surfaces were examined with a 3D laser profilometer. A detailed visual comparison of these chang- ing scratch patterns on the slipper sealing land post mixed-friction, high-velocity, and

## 111 PDF p. 15: 5. Discussion (c002bb8174f7675d:p15:111:32d0b267ac71)
acceleration cycles is illustrated in Figure 15. In cycles with low rotational speed, the slipper

## 112 PDF p. 15: 5. Discussion (c002bb8174f7675d:p15:112:4d9bfb7f0553)
surfaces become smooth, with minimal visible abrasions and some regions showing no marks. In contrast, in high-velocity and acceleration cycles, the situation alters markedly. The slipper surfaces exhibit a substantial increase in abrasions during high-velocity cycles, leaving no large unmarked areas. This pattern persists in acceleration cycles. Furthermore, during acceleration cycles, the slipper’s outer sealing land develops fine, distinct scratch patterns. Only four images are displayed since the patterns are reoccurring when equal test profiles are run. A more detailed investigation of the scratch patterns can be found in [5]. The conclusions drawn from this visual analysis confirm the ongoing run-in process of the pump. With each start of a new test cycle, the pump is presented with new speed and load characteristics, and thus, has to adapt to these conditions. In the case of the investigated pump, this adaptation results in changes in the surface of the piston slippers. While changes were visible after every test cycle, the changes in the behavior were only marginal. A substantial behavior change became apparent only after running the second high-speed and acceleration profiles. Hence, it can be concluded that the pump was still

## 113 PDF p. 16: 5. Discussion (c002bb8174f7675d:p16:113:5258b2e8eb67)
able to perform as designed until a threshold of surface degradation was reached. After surpassing this threshold, the pump’s functionality declined continuously, as discussed in Section 4.3.

## 114 PDF p. 16: 5. Discussion (c002bb8174f7675d:p16:114:a381069adbf1)
Figure 15. Visualization of pump degradation by 3D profilometry.

## 115 PDF p. 16: 5. Discussion (c002bb8174f7675d:p16:115:0d1b37117bda)
The ongoing tests will continue to investigate the wear progression by analyzing load-holding modes and 3D profilometric images. Additionally, an update to the test bench will facilitate high-frequency measurements of temperature, pressure, and vibration, enabling the development of wear-detection methods independent of specific test profiles via the use of methods of machine learning. The results presented in this paper play an essential role in the use of machine learning methods as they allow for a quantitative assessment of the health status of the tested pumps. This assessment is crucial as it enables the use of supervised learning, linking data from all profiles to specific health states. Finally, in addition to the aforementioned ongoing tests, a thermo-elasto-hydrodynamic lubrication (TEHL) simulation of the contact between the piston slipper and swash plate is being developed to further improve the robustness of the pump by modifying the slipper geometry. The initial simulation will be validated using the findings of this study and the 3D profilometric imagery. Author Contributions: Conceptualization, Y.D., A.M. and K.S.; methodology, Y.D.; software, Y.D.; validation, Y.D. and A.M.; formal analysis, Y.D.; investigation, Y.D.; resources, Y.D. and A.M.; data curation, Y.D. and A.M.; writing—original draft preparation, Y.D.; writing—review and editing, Y.D. and K.S.; visualization, Y.D.; supervision, K.S.; project administration, K.S. All authors have read and

## 116 PDF p. 16: 5. Discussion (c002bb8174f7675d:p16:116:ebcb97a565b3)
agreed to the published version of the manuscript. Funding: This research was funded by the German Federal Ministry for Economic Affairs and Climate Actions (BMWK) within the framework concept “LuFo VI” and supervised by the Programme Management Agency for Aviation Research at DLR (registered association, PT-LF). Institutional Review Board Statement: Not applicable. Informed Consent Statement: Not applicable. Data Availability Statement: The datasets generated during and/or analyzed during the current study are available from the corresponding author on reasonable request. Conflicts of Interest: The authors declare no conflicts of interest.
