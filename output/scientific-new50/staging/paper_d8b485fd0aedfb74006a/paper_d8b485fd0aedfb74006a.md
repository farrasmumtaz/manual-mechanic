# When Does Model Space Strip Nuisance Information? A Feasibility Theory and Closed-Form Mechanisms for Fault Diagnosis

Authors: Ao Chen; Zi Zhang; Pengpeng Chen
Source: https://manualmechanic.invalid/local-source/e1382c9601d0c93f33087a3c14446d8f5432c2fdf94cc20f394e7a7fde5830fa
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (e1382c9601d0c93f:p1:1:9867f778a6fc)
Abstract The parameters of a dynamical model fitted to each segment of a machine’s vibration signal form a representation of that segment, but one that encodes the operating condition and the individual unit far more than an incipient fault. When can this model space strip the nuisance without task labels? We answer with a feasibility theory whose two quantities need onlyhealthydataandcandidatefaultdisplacements:thecom- ponenttransverseto the orbit that healthy data traces across operating conditions, setting the detection law, and the an- gularseparationbetweenfaultclasses,diagnosingdirectional typing.Afaultlandingontheorbit,thetheoryshows,isindis- tinguishable from an unseen operating condition unless that condition is measured. It also proves a floor: no procedure calibrates a new unit’s expected false-alarm rate more tightly than the units seen allow, no matter the window count. Each feasibleregimegetsaclosed-formmechanism,nofaultlabels required. Across four bearing and motor benchmarks under leakage-free protocols, the model-space representation im- proves on the same geometry applied to signal features, ties the strongest classical and learned baselines in our compari- sonatafractionofthelearnedmethods’cost,andwarnsearly where naive thresholds break down. Where the theory marks a regime infeasible, the method fails as predicted. Code—https://github.com/Alexs57/ModelSpace-Nuisance Introduction Consider the standard recipe of model-space learning: slice

## 2 PDF p. 1: Abstract (e1382c9601d0c93f:p1:2:38be7ee5133a)
avibrationsignalintosegments,fitasmalldynamicalmodel to each, and treat the fitted parameters as the representation ofthesegment(Chenetal.2014;RodanandTiňo2011).The recipe is attractive because it is closed-form and label-free, anditfailsinacharacteristicway:theparametersencodethe dynamics faithfully, but the dynamics are dominated by the operating condition (speed, load) and by unit-to-unit differ- ences rather than by the incipient fault of interest. A genera- tivefitspendsitscapacityonthelargestsourcesofvariance, and the fault is rarely among them. Thestandardresponseabandonstheunsupervisedsetting: given fault labels, invariant features can be learned discrim- inatively, and a large literature does so with adversarial and ∗Corresponding author. disentanglingobjectives(Ganinetal.2016;Guoetal.2025; Hua, Shi, and Dumond 2025). We pursue the question that label supervision sidesteps. Can thestructureof a model classseparatetask-relevantfromnuisanceinformationonits own, and when is that even possible? The literature offers nosharpanswer:featuredisentanglementassumesthelabels away, Koopman models study single systems, leaving unit and condition variation out of scope (Takeishi, Kawahara, and Yairi 2017; Lee et al. 2024), and identifiability theory (Khemakhemetal.2020;vonKügelgenetal.2021)recovers latent coordinates rather than deciding label-free feasibility. Our claim is that feasibility is charted by two geometric diagnostics,bothreadablefromhealthydataandacandidate

## 3 PDF p. 1: Abstract (e1382c9601d0c93f:p1:3:2bc44b8047ce)
fault displacement. Healthy segments recorded across oper- ating conditions trace an orbit in model space, and healthy dataalonefixesthatstructure:theorbit,thenuisancemetric, and the population null law, though never a new unit’s re- alized offset (Prop. A.7). A fault’s whitened displacement transverseto the orbit measures the signal that survives condition-blind deployment: Prop. 1 turns it into an AU- ROC law, and Prop. 2 shows that a displacement landing on the healthy family is provably undetectable unless the condition is measured. The angular separation between dif- ferent classes’ displacement directions diagnoses how much direction-only class information survives; when those direc- tionscollapse,adisplacementcarriesnoclasssignalbeyond severity-tracking magnitude, so ours instead recovers typing fromthemeasuredspeedthroughbearingphysics.Thesedi- agnostics, computed before any detector ran (from displace- ments constructed in advance on synthetic systems, and as a post-hoc audit of held-out damage on the benchmarks), matched which sub-tasks succeeded and which did not. This paper contributes: •A feasibility theorythat predicts which sub-tasks are possible before any detector runs, from two quantities computed from healthy data and a fault displacement (a candidate model before deployment, or held-out dam- age as a post-hoc audit), with a provably infeasible cell (Fig. 1). Its detection law restates classical results; its

## 4 PDF p. 1: Abstract (e1382c9601d0c93f:p1:4:7519096cd3a1)
calibration result does not: a minimax lower bound pric- ing a new unit’s false-alarm calibration in units seen, not windows collected, with a rate-matching upper bound. arXiv:2612.06701v2 [cs.LG] 8 Dec 2026

## 5 PDF p. 2: Abstract (e1382c9601d0c93f:p2:5:7d6b4303eb6c)
Figure1:(a)Eachsignalwindowbecomesapointinmodelspace.Healthyoperationtracesanorbitasspeedandloadvary,and

## 6 PDF p. 2: Abstract (e1382c9601d0c93f:p2:6:a20ebd99b20e)
units scatter around it (together, the nuisance). A displacement landing on the orbit mimics an unseen condition; a transverse one leaves the orbit and is detectable; a measured condition pins the reference. (b) The feasibility map. All four cells share one detectiontarget,poweraveragedoverarandomnewunit;thebracketmarkscalibrationofanewunit’sexpectedfalse-alarmrate (Prop.3).SyntheticR4anchorstheon-orbitcolumn,Paderbornthetransversecolumn,themotorrigthecondition-interpolation boundary, and XJTU-SY the calibration bracket. •Two closed-form mechanismsthat need no fault labels, one per feasible regime: orbit-local whitened residuals fordetection,andphysics-anchoredorder-domainscoring against known anchors (using bearing geometry and a measured speed) for selective typing (Algs. 1, 2). •Empirical validationon four bearing and motor bench- marks under leakage-free protocols, each pinning a map region, with failures reported alongside confirmations. Related Work Representing each signal segment by a fitted model, and learning in the resulting space of models, comes out of cog- nitive fault diagnosis (Chen et al. 2014; Rodan and Tiňo 2011),withsupervisedmetric(Chenetal.2015),continuous- time (Zhou et al. 2026), and anomaly-detection and fault- diagnosis (Chen, Zhou, and Chen 2025; Zhou et al. 2025) variants. That work gives us the representation but is silent on which of its coordinates carry the fault and which carry the operating condition, the question we take up.

## 7 PDF p. 2: Abstract (e1382c9601d0c93f:p2:7:4d709c66dd4e)
Thedominantroutetocondition-invariantdiagnosislearns invariant features discriminatively, with causal, disentan- gled, or adversarial objectives (Guo et al. 2025; Xie et al. 2025; Hua, Shi, and Dumond 2025; Wang et al. 2026) and prototype-orcontrastiveopen-settraining(Pengetal.2023; Chen et al. 2026a; Sun, Xia, and Zhou 2026). That line of work needs fault labels or a fixed list of fault classes, and ourdiagnosticssaywhythisisnotincidental:ineveryunsu- pervised representation we test, the displacement directions of distinct fault classes are nearly collinear, so the labels re- solve what the geometry cannot. Two healthy-only lines are closest. Invariant anomaly detection regularizes a detector toward invariance across training environments using nor- maldataonly(Carvalhoetal.2023),anddatanormalization in structural health monitoring strips environmental and op- erationalvariationfromdamage-sensitivefeaturesofasingle monitored structure by subspace projection or cointegration (Sohn 2007; Cross, Worden, and Chen 2011). Our orbit is built in closed form across the units and conditions of a whole population, and we ask the prior question both lines take for granted, of whether a label-free quotient, a statistic thatcancelsconditionandunit,existsatall(Props.1,2,A.7). Thetheoryborrowsitsvocabularyfromidentifiabilitybut invertstheaim.iVAE(Khemakhemetal.2020)andcontent– style theory (von Kügelgen et al. 2021) recover latent coor-

## 8 PDF p. 2: Abstract (e1382c9601d0c93f:p2:8:1be40c3aecba)
dinates under generative assumptions; we ask only that a decision statisticbe invariant, not that coordinates be recov- ered (Reizinger et al. 2025), and the closed-form statistic needs none of the permutation alignment that comparing retrained networks demands (Ainsworth, Hayase, and Srini- vasa 2023). The same closed-form stance separates us from Koopman fault detection (Takeishi, Kawahara, and Yairi 2017; Bakhtiaridoust, Yadegar, and Meskin 2023; Lee et al. 2024),whichmodelssinglesystemsandsodoesnotmeetthe unitandconditionvariationthatmakestheopen-worldprob- lemhard.Thephysicalanchorsourtypingrestson(envelope analysis and bearing characteristic frequencies) are them- selves classical (Randall and Antoni 2011; Antoni 2006); whatweaddisthepaired-sidebandrobustnessdeviceandan account of when such anchoring is necessary at all. The Feasibility Map

## 9 PDF p. 2: Abstract (e1382c9601d0c93f:p2:9:5f03c201aad5)
A fixed closed-form mapφtakes a signal segmenty1:L to

## 10 PDF p. 2: Abstract (e1382c9601d0c93f:p2:10:747e6b2fc95e)
θ∈R d;wecallitachartbecauseitisacoordinatemapinto

## 11 PDF p. 2: Abstract (e1382c9601d0c93f:p2:11:99f111d4e7e7)
model space, fixed once and never trained. Thecarrierhalf solves ridge AR(p),

## 12 PDF p. 2: Abstract (e1382c9601d0c93f:p2:12:784e0a9c6c9e)
ˆa= arg min

## 13 PDF p. 2: Abstract (e1382c9601d0c93f:p2:13:851e770ccb14)
a X t yt − Pp

## 14 PDF p. 2: Abstract (e1382c9601d0c93f:p2:14:e07b55d5065c)
k=1 akyt−k

## 15 PDF p. 2: Abstract (e1382c9601d0c93f:p2:15:d4735e3a265e)
2

## 16 PDF p. 2: Abstract (e1382c9601d0c93f:p2:16:1feaae5e3577)
+λL∥a∥ 2,

## 17 PDF p. 2: Abstract (e1382c9601d0c93f:p2:17:aeb93218e6ef)
on the raw signal withp=24andλ >0. Theenvelope

## 18 PDF p. 2: Abstract (e1382c9601d0c93f:p2:18:d3c51c06fcd8)
half applies the same estimator (p=16) to the decimated

## 19 PDF p. 2: Abstract (e1382c9601d0c93f:p2:19:1ff371a282b9)
Hilbert envelope of the excited resonance band. The chartθ

## 20 PDF p. 2: Abstract (e1382c9601d0c93f:p2:20:299239711088)
concatenates both coefficient vectors with log-scale terms,

## 21 PDF p. 2: Abstract (e1382c9601d0c93f:p2:21:e4ae5fdc89b8)
givingd= 45. Both fits are unique convex minimizers and

## 22 PDF p. 2: Abstract (e1382c9601d0c93f:p2:22:82cd7fa2a75d)
involve no training, initialization, or labels. The geometry

## 23 PDF p. 2: Abstract (e1382c9601d0c93f:p2:23:62cd2e707981)
does not depend on the particular coordinates ofφ, and the

## 24 PDF p. 3: Abstract (e1382c9601d0c93f:p3:24:7c53885ff9d3)
construction accepts any chart: the experiments also run an augmented chart appending a competing detector’s quantile features. These coordinates respond to three factors at once, which we model as

## 25 PDF p. 3: Abstract (e1382c9601d0c93f:p3:25:d5c2637f3a80)
θ=m(h, c, u) +η,(1)

## 26 PDF p. 3: Abstract (e1382c9601d0c93f:p3:26:6decf68537ab)
withhealthstateh∈ {0}∪F(0healthy),operatingcondition

## 27 PDF p. 3: Abstract (e1382c9601d0c93f:p3:27:ccb942f9cfb6)
c∈ C,physicalunitu∈ U,andestimationnoiseη,cov(η) =

## 28 PDF p. 3: Abstract (e1382c9601d0c93f:p3:28:c0235a8ee616)
Σn. Healthy nuisance decomposes asm(0, c, u) =μ0 +

## 29 PDF p. 3: Abstract (e1382c9601d0c93f:p3:29:c6c9220df28e)
δc +δ u, where the unit offsetδu has covarianceΣ U; the

## 30 PDF p. 3: Abstract (e1382c9601d0c93f:p3:30:6f5fd13db3a7)
condition centroidsareμ c =μ 0 +δ c, and the span of their

## 31 PDF p. 3: Abstract (e1382c9601d0c93f:p3:31:df82bc2cb4f6)
differences(dimensionatmost|C| −1)isthecondition-orbit

## 32 PDF p. 3: Abstract (e1382c9601d0c93f:p3:32:29b0e2f1a69d)
spanV, withr= dimV. A fault displaces the chart by

## 33 PDF p. 3: Abstract (e1382c9601d0c93f:p3:33:bdc401806157)
df (c, u) =m(f, c, u)−m(0, c, u). We take the nuisance

## 34 PDF p. 3: Abstract (e1382c9601d0c93f:p3:34:844778b208cb)
δu +ηto be Gaussian and a fault to be a deterministic mean

## 35 PDF p. 3: Abstract (e1382c9601d0c93f:p3:35:c15438e5b4bc)
shift under that noise (formal assumptions in the appendix). What is observed differs sharply across the three factors. Theconditioncisoftencheaplymeasured(tachometer,load cell). Anewunit, by contrast, arrives uncalibrated, with

## 36 PDF p. 3: Abstract (e1382c9601d0c93f:p3:36:e32422ce1bd7)
its offsetδ u unobserved, and no fault labels are available.

## 37 PDF p. 3: Abstract (e1382c9601d0c93f:p3:37:5de27324ca7d)
“Label-free” means exactly this: healthy training data carry conditionlabelsandunitidentities,thedetectorreadsneither theconditionnorthespeedattesttime,andameasuredcon- dition is used only for typing (with bearing geometry) and for faults that mimic a condition change (Prop. 2). A label-free decision must therefore discount that unob-

## 38 PDF p. 3: Abstract (e1382c9601d0c93f:p3:38:3ba425818663)
servedvariationbygeometry.LetW= ˆΣ−1/2 betheinvari-

## 39 PDF p. 3: Abstract (e1382c9601d0c93f:p3:39:8f00bd2baad5)
ancemetric,where ˆΣisthepooledwithin-condition,across-

## 40 PDF p. 3: Abstract (e1382c9601d0c93f:p3:40:0cfc872646c4)
unithealthy covariance, so that ˆΣ≈Σ U + Σn (Remark 1

## 41 PDF p. 3: Abstract (e1382c9601d0c93f:p3:41:20cd60da43e9)
explainswhythisscopeistherightone).Foradisplacement d,definetheinside-fractionandthetransversenoncentrality

## 42 PDF p. 3: Abstract (e1382c9601d0c93f:p3:42:f33dc3913f9f)
ρ(d) = ∥PW VW d∥

## 43 PDF p. 3: Abstract (e1382c9601d0c93f:p3:43:83e4fe9ac033)
∥W d∥ , λ ⊥(d) =∥W d∥2

## 44 PDF p. 3: Abstract (e1382c9601d0c93f:p3:44:32aa48330a76)
1−ρ(d) 2

## 45 PDF p. 3: Abstract (e1382c9601d0c93f:p3:45:248ad3aa51c8)
, (2) whereP W Vprojects onto the whitened orbit span. Here

## 46 PDF p. 3: Abstract (e1382c9601d0c93f:p3:46:091b261cff9f)
ρis the fraction of a displacement lying inside the orbit

## 47 PDF p. 3: Abstract (e1382c9601d0c93f:p3:47:753a191630b2)
span, andλ ⊥ is its squared transverse component in noise

## 48 PDF p. 3: Abstract (e1382c9601d0c93f:p3:48:7602067d3014)
units. Transverse detection power will be a function ofλ⊥

## 49 PDF p. 3: Abstract (e1382c9601d0c93f:p3:49:8bdbcbf870af)
(Prop.1);typinginformation,oftheanglesbetweentheW d f ofdifferentfaultclasses.Evaluatingeitherneedsnodetector and no training labels, but it does need a displacement to test:acandidatefaultmodelbeforedeployment,ordamaged data for a post-hoc audit. Healthy data alone identifies the orbit, the metric, and the population null law, but not the coordinates of any particular fault. Transversality and observability organize this geometry into a map (Fig. 1) for one detection target: power averaged over a randomly drawn new unit, with the level holding at everyunobservedconditionwhosecentroidliesintheorbit’s affine span. Transverse noncentrality governs a detectability law (Prop. 1); a displacement landing on the healthy family is provably blind unless the condition is measured (Prop. 2); and calibrating a new unit is priced in units, not windows (Prop. 3). The map is one characterization, though not in

## 50 PDF p. 3: Abstract (e1382c9601d0c93f:p3:50:968c2fd63380)
general an iff:λ⊥ >0suffices for detection, and a fault law

## 51 PDF p. 3: Abstract (e1382c9601d0c93f:p3:51:585c5f71c86b)
matching a healthy one makes it impossible. For Gaussian mean shifts the two meet when such centroids fill the orbit’s affinespan,theworstcasethetargetguardsagainst;faultsthat Algorithm 1Open-world detection (healthy data only) Require:healthywindowsoverconditions;newwindowy ∗

## 52 PDF p. 3: Abstract (e1382c9601d0c93f:p3:52:621fcb8846a3)
1:fit the chartθ i per window (closed-form ridge AR+

## 53 PDF p. 3: Abstract (e1382c9601d0c93f:p3:53:99f3c66ec84f)
envelope AR)

## 54 PDF p. 3: Abstract (e1382c9601d0c93f:p3:54:df5fe0d3b130)
2:standardize on healthy data; estimate ˆΣas the pooled

## 55 PDF p. 3: Abstract (e1382c9601d0c93f:p3:55:5384ad53541b)
within-condition, across-unitLedoit–Wolf covariance;

## 56 PDF p. 3: Abstract (e1382c9601d0c93f:p3:56:9c52077918f4)
W← ˆΣ−1/2

## 57 PDF p. 3: Abstract (e1382c9601d0c93f:p3:57:72c5d18cbcaf)
3:computeconditioncentroidsμ c onthestandardizeddata

## 58 PDF p. 3: Abstract (e1382c9601d0c93f:p3:58:95518c9cc136)
4:scores(y ∗)←min c ∥W(θ ∗ −μ c)∥

## 59 PDF p. 3: Abstract (e1382c9601d0c93f:p3:59:a07cb01715f0)
5:threshold by nested leave-one-unit calibration (conser- vative; see the audit) also alter the noise law can fall between them. Each section pairs a governing result (formal version and proof in the appendix)withthemechanismitpermitsanditsbenchmarks. The Transverse Cell: Detection A fault is detectable when its whitened displacement points awayfromthehealthyorbit,andtheAUROCisaclosed-form function of how far. Proposition 1(Transverse detectability; formal ver- sion Prop. A.2).For a purely transverse displacement

## 60 PDF p. 3: Abstract (e1382c9601d0c93f:p3:60:b53bc095fa30)
(PW VW d= 0), the known-condition whitened residual

## 61 PDF p. 3: Abstract (e1382c9601d0c93f:p3:61:08499696c7fb)
norm-square isχ2

## 62 PDF p. 3: Abstract (e1382c9601d0c93f:p3:62:3d2468ccf661)
d underH 0 and noncentralχ2

## 63 PDF p. 3: Abstract (e1382c9601d0c93f:p3:63:0880426675e6)
d(λ⊥)under

## 64 PDF p. 3: Abstract (e1382c9601d0c93f:p3:64:41b32ddaaa1c)
the fault. HenceAUROC =h d(λ⊥)withh d strictly in-

## 65 PDF p. 3: Abstract (e1382c9601d0c93f:p3:65:817d472770aa)
creasing andh d(λ)≈Φ

## 66 PDF p. 3: Abstract (e1382c9601d0c93f:p3:66:634660a97605)
λ/(2

## 67 PDF p. 3: Abstract (e1382c9601d0c93f:p3:67:4ba002bdd74e)
√

## 68 PDF p. 3: Abstract (e1382c9601d0c93f:p3:68:e31728d7be37)
d+λ)

## 69 PDF p. 3: Abstract (e1382c9601d0c93f:p3:69:6f17c0d98a2f)
; a heterogeneous

## 70 PDF p. 3: Abstract (e1382c9601d0c93f:p3:70:13d1026658a9)
population averageshd over itsλ⊥’s.

## 71 PDF p. 3: Abstract (e1382c9601d0c93f:p3:71:b1aae97b4aab)
This is the feasibility diagnostic in quantitative form.

## 72 PDF p. 3: Abstract (e1382c9601d0c93f:p3:72:65ca3c55744d)
Synthetic mechanisms succeed at√λ⊥ ≈3.7noise units

## 73 PDF p. 3: Abstract (e1382c9601d0c93f:p3:73:568a36215fd8)
and fail at0.3(Table 1), and the transverse displace-

## 74 PDF p. 3: Abstract (e1382c9601d0c93f:p3:74:e266d87cadee)
ments of Paderborn real damage span10–66, which is why detection is feasible there. A displacement need not be purely transverse. Projecting out the orbit span gives

## 75 PDF p. 3: Abstract (e1382c9601d0c93f:p3:75:53373c9364bd)
q(θ) =∥(I−P W V)W(θ−μ c)∥2,identicalforeveryadmis-

## 76 PDF p. 3: Abstract (e1382c9601d0c93f:p3:76:c6f7041414ea)
siblec, which isχ 2

## 77 PDF p. 3: Abstract (e1382c9601d0c93f:p3:77:e7ccf20eb38e)
d−r underH 0 and noncentralχ 2

## 78 PDF p. 3: Abstract (e1382c9601d0c93f:p3:78:63bbad6e49d1)
d−r(λ⊥)

## 79 PDF p. 3: Abstract (e1382c9601d0c93f:p3:79:35878590fc64)
under any mean-shift fault, whateverρ(Cor. A.1). The de-

## 80 PDF p. 3: Abstract (e1382c9601d0c93f:p3:80:ee3d665ad94b)
ployed scores(θ) = min c ∥W(θ−μ c)∥satisfiess 2 =

## 81 PDF p. 3: Abstract (e1382c9601d0c93f:p3:81:fe0a592dec80)
q+ min c ∥PW VW(θ−μ c)∥2, so a longitudinal component

## 82 PDF p. 3: Abstract (e1382c9601d0c93f:p3:82:6f77eecd98f5)
orawrongnearestcentroidcanonlyraiseit.Theselawshold forpopulationgeometry;thedeployedthresholdiscalibrated empirically (calibration section). Remark1(Whiteningscope;formalversionProp.A.1).The invariance metric must whiten by every nuisance the deci- sion should ignore. Pooling the healthy covariancewithin

## 83 PDF p. 3: Abstract (e1382c9601d0c93f:p3:83:c597debb7736)
conditions but across unitsestimatesΣtot = ΣU + Σn, the

## 84 PDF p. 3: Abstract (e1382c9601d0c93f:p3:84:b9673763be7f)
optimal scope under a diffuse fault prior; pooling within

## 85 PDF p. 3: Abstract (e1382c9601d0c93f:p3:85:a626c19f17fc)
(condition, unit) cells instead treats the unit offsetδu as sig-

## 86 PDF p. 3: Abstract (e1382c9601d0c93f:p3:86:49bdf29e352e)
nal. The ablation matches this prediction: the wrong scope

## 87 PDF p. 3: Abstract (e1382c9601d0c93f:p3:87:696458c0675e)
costs0.969→0.929(Table 3).

## 88 PDF p. 3: Abstract (e1382c9601d0c93f:p3:88:d7d513f19feb)
Remark 2(Distance to orbit; formal version Prop. A.3). The statisticsis invariant to which condition attains the minimum, so detection never needs the condition correctly assigned, thoughreportingit does (Prop. A.3). Algorithm 1 turns the residual statistic into a procedure on healthy data alone. Whitening byW, pooled within con-

## 89 PDF p. 3: Abstract (e1382c9601d0c93f:p3:89:da286fca5528)
dition and across units, folds down both the unit offsetδu

## 90 PDF p. 4: Abstract (e1382c9601d0c93f:p4:90:1bfd26d76b1e)
and the estimation noise, the two sources the decision must ignore (Remark 1); subtracting the nearest condition cen-

## 91 PDF p. 4: Abstract (e1382c9601d0c93f:p4:91:84174286459a)
troid removesδ c, and the minimum over conditions makes

## 92 PDF p. 4: Abstract (e1382c9601d0c93f:p4:92:5d73582ca39f)
the score thedistance to the orbitasa set, so a windowneed notbeassigneditstruecondition(Remark2).Theestimated quantities are centroids, scales, and one covariance, with no iterativetrainingandnofaultlabel.Underpopulationgeom-

## 93 PDF p. 4: Abstract (e1382c9601d0c93f:p4:93:b5a5472311de)
etry the minimum is stochastically smaller thanχ2

## 94 PDF p. 4: Abstract (e1382c9601d0c93f:p4:94:6cbb86f74617)
d, but the observed heavy tail lives between units rather than within them, so the threshold is a unit-level cross-conformal quan- tile (Alg. 1’s nested calibration), holding out whole units. Remark 3(Gauge invariance; formal version Prop. A.6). With the unshrunk empirical covariance,s(·)is pointwise invariant under any invertible affine reparametrization ap- pliedtoallwindows,theclosed-formsenseinwhichtherep- resentation is refit-stable; separately trained networks need nontrivial permutation alignment before their parameters can even be compared (Ainsworth, Hayase, and Srinivasa 2023). The deployed Ledoit–Wolf estimate (Ledoit and Wolf 2004) can change under a general affine reparametrization, by an amount bounded in Prop. A.6. Throughout, we fit the chart per window in closed form, fitthegeometryonhealthydataonly,andevaluatebyleaving out whole units or conditions, so that windows from a held- out unit never enter training and our mechanisms see no fault labels. Baselines train on the same healthy data, and condition labels are granted to per-condition variants. Every quantitative prediction below was logged before its run, and failures are reported alongside confirmations.1 Synthetic.Where ground truth is known, the diagnostic must predict feasibility in advance. We drive a second-order resonator through four regimes that control how fault and condition act on the dynamics. InR1they touch disjoint parts: condition drives excitation color and gain, while the

## 95 PDF p. 4: Abstract (e1382c9601d0c93f:p4:95:c8dbfb13af1e)
fault drives damping.R2is bearing-like partial entangle- ment, where speed scales both the resonance and an impact rate. InR3the fault shifts the same frequency that speed scales,withintheconditionspread.R4isaghost-speedfault moving exactly along the healthy condition curve, the infea-

## 96 PDF p. 4: Abstract (e1382c9601d0c93f:p4:96:cfd763a6021b)
sible regime we return to with Prop. 2. Table 1 compares

## 97 PDF p. 4: Abstract (e1382c9601d0c93f:p4:97:27204b741629)
three estimators on the same chart:raw(standardized coef- ficients),thequotient(whitened,orbitspanprojectedout,so itseesnoconditionattesttime),andtheconditionalresidual (whitened, centered on the measured condition’s centroid). Paderborn.Paderborn (Lessmeier et al. 2016) pins the transverse-and-detectable cell with real damage, real unit- to-unit variability, and a genuine condition shift, while the conditionisleftunobservedattesttime.Thebenchmarkhas 32 bearings×4 operating conditions (1500/900rpm, two torques, two radial forces)×20 records at 64kHz; we use the hard, real-damage subset: 6 healthy, 5 outer-race, and 6 inner-race units with accelerated-lifetime damage. Windows

## 98 PDF p. 4: Abstract (e1382c9601d0c93f:p4:98:41078ae33787)
are0.256s (untuned;0.064–1.024s gives0.941–0.975, ap-

## 99 PDF p. 4: Abstract (e1382c9601d0c93f:p4:99:a0067a1c61b4)
1Predictions are recorded in the experiment-script headers, and a ledger links each prediction to its outcome, failures included; scripts, ledger, and code are released at the code link. Apart from two experiments added during review, the predictions and their recorded outcomes match the submitted code supplement.

## 100 PDF p. 4: Abstract (e1382c9601d0c93f:p4:100:97b3cc9fb43f)
Regime raw quotient conditionalρ

## 101 PDF p. 4: Abstract (e1382c9601d0c93f:p4:101:bb4fc22b2daf)
R1 orthogonal0.006 0.840 0.945 0.77

## 102 PDF p. 4: Abstract (e1382c9601d0c93f:p4:102:a0046321f6c8)
R2 bearing-like0.864 0.910 0.974 0.84

## 103 PDF p. 4: Abstract (e1382c9601d0c93f:p4:103:22ef53d8d487)
R3 range-overlap0.547 0.971 1.000 0.78

## 104 PDF p. 4: Abstract (e1382c9601d0c93f:p4:104:b85c400dcbee)
R4 on-orbit ghost0.024 0.0030.838 0.99

## 105 PDF p. 4: Abstract (e1382c9601d0c93f:p4:105:c2c39676f747)
Table 1: Synthetic feasibility experiment (AR chart; fault-

## 106 PDF p. 4: Abstract (e1382c9601d0c93f:p4:106:646ff81602a5)
clusteringNMIonheld-outwindows;ρ=worst-classinside-

## 107 PDF p. 4: Abstract (e1382c9601d0c93f:p4:107:bbc5c07b86a0)
fraction).Thequotientrestoresclusteringwhereverdisplace- ment is transverse, and range overlap alone does not prevent recovery(R3);theon-orbitR4defeatseverycondition-blind

## 108 PDF p. 4: Abstract (e1382c9601d0c93f:p4:108:d585f31321cf)
estimator, the diagnostic flags it in advance (ρ= 0.99), and

## 109 PDF p. 4: Abstract (e1382c9601d0c93f:p4:109:d4f187b1afa2)
measuringcrestores fault clustering (Prop. 2). pendix,WindowLength),80per(unit,condition)cell.Wefit the geometry on healthy units only and evaluate leave-one- healthy-unit-out (LOO; 6 rotations,1,600training windows each). Baselines train on the same healthy data, with condition labelsgrantedtoper-conditionvariants.Thestrongestclassi- calfamilyinourcomparisonisW1amplitude:meanabsolute deviation of 64 amplitude quantiles from the per-condition healthy mean; its 16kHz-decimated variant emerged from ourownsweeponthesefoldsandisincludedasthestronger baseline.Fivefurtherclassicaldetectors(appendix,FullDe- tection Baseline Table) and anaive model space(our chart with Euclidean distance to the global healthy mean, no met- ric and no orbit) complete the classical side. Six one-class deep detectors run as official implementations via DeepOD at default settings (Ruff et al. 2018; Bergman and Hoshen 2020; Qiu et al. 2021; Shenkar and Wolf 2022; Xu et al. 2023b,a), and our own oracle-tuned re-implementations (†, configuration selected bytestAUROC) plus USAD (Audib- ert et al. 2020) bracket them (0.878† vs.0.695official Deep SVDD), so the comparison favors neither side. Chronos-T5 (Ansarietal.2024),a2024foundationmodel,runszero-shot; the comparison with it pits domain feature engineering plus simple geometry against generic pretrained embeddings. A plain autoencoder reaches0.964and its domain-adversarial, condition-invariant version0.962, ties with the dynamics

## 110 PDF p. 4: Abstract (e1382c9601d0c93f:p4:110:d9e5976fd43a)
chart,whileasweptfoundation-modelfamilystaysfarlower on this decimated input (appendix,Foundation Models).

## 111 PDF p. 4: Abstract (e1382c9601d0c93f:p4:111:70ac36dba63b)
The dynamics chart reaches0.969±0.031(Table 2), a

## 112 PDF p. 4: Abstract (e1382c9601d0c93f:p4:112:c4ccc9cec8ef)
statistical tie with the strongest classical baseline we could construct: the 16kHz amplitude-quantile detector scores

## 113 PDF p. 4: Abstract (e1382c9601d0c93f:p4:113:5716b458b4db)
0.971±0.009, with ours ahead in only 4 of 6 paired ro-

## 114 PDF p. 4: Abstract (e1382c9601d0c93f:p4:114:0061422e36d7)
tations (mean−0.002). The errors are complementary: the quantiledetectorissteadieronthetwoheavy-tailedunitsthe calibration audit flags, and ours is better elsewhere. The same-geometry comparison isolates the mechanism. Because the geometry does not depend on the chart’s co- ordinates, the same pipeline can be run on a signal chart at identicalgeometry;themodel-spacechartbeatsitby+0.070 inallsixrotations,andtheenvelopehalfaddsasmallbutuni-

## 115 PDF p. 4: Abstract (e1382c9601d0c93f:p4:115:25f978522769)
form+0.014(Table3,bottom).Thissame-geometrymargin,

## 116 PDF p. 4: Abstract (e1382c9601d0c93f:p4:116:17241066a5f7)
not an absolute score, is the model-space claim. The pipeline runs on any chart, so the baseline’s own

## 117 PDF p. 5: Abstract (e1382c9601d0c93f:p5:117:28b884e19ab9)
Method (healthy-only training) LOO AUROC

## 118 PDF p. 5: Abstract (e1382c9601d0c93f:p5:118:350c36c515d3)
Ours: augmented chart+metric+orbit0.992±0.007

## 119 PDF p. 5: Abstract (e1382c9601d0c93f:p5:119:8930681ed353)
W1 amplitude, per-cond, 16kHz0.971±0.009

## 120 PDF p. 5: Abstract (e1382c9601d0c93f:p5:120:0c998bb11569)
Ours: dynamics chart+metric+orbit0.969±0.031

## 121 PDF p. 5: Abstract (e1382c9601d0c93f:p5:121:695940ff8504)
W1 amplitude, per-cond, 64kHz0.957±0.032

## 122 PDF p. 5: Abstract (e1382c9601d0c93f:p5:122:5f76687e7e9b)
Chronos-T5+kNN, per-cond (2024)0.940±0.044

## 123 PDF p. 5: Abstract (e1382c9601d0c93f:p5:123:2217bf0a6d55)
Naive model space0.934±0.018

## 124 PDF p. 5: Abstract (e1382c9601d0c93f:p5:124:1fbed3cb95c4)
SLAD (ICML’23, official)0.903±0.122

## 125 PDF p. 5: Abstract (e1382c9601d0c93f:p5:125:2f193995d327)
Deep SVDD, per-cond† 0.901±0.089

## 126 PDF p. 5: Abstract (e1382c9601d0c93f:p5:126:8794a36430c1)
Table 2: Open-world detection of real damage, leave-one-

## 127 PDF p. 5: Abstract (e1382c9601d0c93f:p5:127:760847f069c6)
healthy-unit-out(mean±sdover6rotations);representative

## 128 PDF p. 5: Abstract (e1382c9601d0c93f:p5:128:c749c0ac93b6)
subset, full table in the appendix. The augmented chart adds the quantile features of the strongest classical baseline (cho- sen on these folds, so exploratory; see text) and wins all six pairedrotations(+0.021mean);thedynamics-onlychartties thatbaseline(aheadin4of6,meandifference−0.002)with complementary errors (see text). The model-space claim is thesame-geometrymarginofTable3,notanabsolutescore.

## 129 PDF p. 5: Abstract (e1382c9601d0c93f:p5:129:bf24801449da)
“Official” = author-maintained package at default settings;†

## 130 PDF p. 5: Abstract (e1382c9601d0c93f:p5:130:fd2f7a1b2402)
=ourre-implementation,augmentedandgrid-tuned,selected

## 131 PDF p. 5: Abstract (e1382c9601d0c93f:p5:131:cea689f22021)
by test AUROC (an oracle bound favoring the baseline). features can serve as added coordinates. Concatenating the

## 132 PDF p. 5: Abstract (e1382c9601d0c93f:p5:132:d933f568a0eb)
64 quantiles onto the chart (d=109) yields0.992±0.007,

## 133 PDF p. 5: Abstract (e1382c9601d0c93f:p5:133:c4d84bebb024)
ahead of the quantile baseline in six of six paired rotations (+0.021)andofeitherparentinatleastfive;becausethesix folds share training units, this is consistency, not indepen- dentsignificance.Theblockandits16kHzdecimationwere chosen after the baseline tied our chart on these same folds, so we treat0.992as exploratory; the dynamics chart was fixed before any Paderborn run, and the 64kHz block gives

## 134 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:134:de443c62980a)
0.991. An exactly affine-equivariant variant (Tyler scatter) costs0.006, because the heavy tails it targets arise from the held-out unit’s own offset (appendix,Feature Provenance). A design-space audit on the same chart evaluates the

## 135 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:135:785e3eef9efe)
classical alternatives (Table 3, middle). A nearest-centroid

## 136 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:136:985fff2ce8f5)
statistic with per-condition metrics attains the best AUROC

## 137 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:137:3b002b27d61f)
(0.997±0.003, without test-time condition labels) but a

## 138 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:138:3cda6a6d1e59)
worse nested operating point (0.011/0.908), so the pre- registeredoperating-pointrulekeepsthepooledversion.The contribution here is the analysis that chooses among these variants, more than the detector it selects. No learned baseline surpasses the chart. The 2024 foun- dation model (Chronos with per-condition kNN) reaches 0.940, barely above the naive model-space distance (0.934), which uses no metric and no orbit; the best official deep de- tector (SLAD) reaches0.903and oracle-tuned, augmented, condition-aware Deep SVDD0.901, both below it, a pattern consistent with the evaluated deep one-class detectors being dominated by the unit shift our whitening absorbs. Feeding our band-limited envelope to the CNN or to Chronos low-

## 139 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:139:e19f27be2c62)
ers their scores (0.787vs.0.878;0.69vs.0.94), so domain

## 140 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:140:93f67c58481b)
knowledge useful to a closed-form chart does not automati- cally help a learned model. Performance scales with healthy units, not labels. From

## 141 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:141:8bd452e43154)
k= 2to5the augmented chart climbs0.961→0.977→

## 142 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:142:4eb1f5f1624a)
0.987→0.992(dynamics-only0.844→0.969), and the

## 143 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:143:b32b25111503)
Variant (LOO) AUROC paired augmented chart0.992—

## 144 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:144:bc37ca6200a6)
dynamics chart only0.969 +0.023, 5/6

## 145 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:145:1e060ef11a4d)
amplitude block only0.967 +0.025, 6/6

## 146 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:146:ae137b026ddc)
Tyler scatter, augmented0.986 +0.006, 6/6

## 147 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:147:081a29ff1f27)
classical corners, same chart (full set in appendix) per-cond metric+nn0.997— global Mahalanobis0.982 dynamics chart,W(cond), orbit-local0.969—

## 148 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:148:210b33b58e5c)
signal chart, same geometry0.899 +0.070, 6/6

## 149 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:149:a780bb1eadba)
carrier chart only0.955 +0.014, 6/6

## 150 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:150:88c567512b41)
no whitening0.936 W(cond×unit)0.929

## 151 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:151:b1d52d13e66a)
Table3:Componentattributionandsame-chartdesign-space

## 152 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:152:073e7ee219be)
audit (paired = margin of the block’s first row, with win

## 153 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:153:42a0e797183d)
count). Top: the augmented chart needs both parents; Tyler costs0.006.Middle:classicalalternativesonthesamechart; theper-condition-metricvarianthasthebestAUROC(0.997) but, under the pre-registered operating-point rule that de- cides adoption, a worse deployable operating point than the

## 154 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:154:eaa71c850ef0)
augmented chart (FPR/TPR0.011/0.908vs.0.000/0.921).

## 155 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:155:67481ef3659e)
Bottom:withinthedynamicschart,thesame-geometrymar- gin over the signal chart (+0.070, 6/6) is the model-space claim; the chart is the largest factor and the whitening scope behaves as Remark 1 predicts. spread across rotations shrinks as well. At equal accuracy the closed-form pipeline is cheaper, on one CPU under the identical protocol: fitting the ge- ometry takes0.034s per rotation (0.010s dynamics-only) and extracting the chart3.5ms per window (about5.6s for1,600training windows), against54.5s of training for SLAD,40.1s for Deep SVDD, and117.8ms per window for Chronos, with∼1.3×10 4 state floats against46M pa- rameters; end to end, the gap to the deep detectors is about anorderofmagnitude.With100trainingwindowsitalready reaches0.983(0.949dynamics-only),aboveeverybaseline’s full-data score, though it shares this sample efficiency with the moment-statistic family. The pipeline has no seeds (Re- mark 3), whereas the deep alternatives swung by0.103. Un- deradditivenoisetherankinginverts,withamplitudenowthe most robust family and the dynamics chart degrading fastest (appendix,Noise Stress Test). The case for the method thus rests on the combination of accuracy, typing, diagnostics, calibration, and cost. CWRU.The CWRU rig has one machine, so it isolates thecondition-orbithalfofthemechanism(fourmotorloads; 12kHz drive-end data; healthy training time-disjoint from evaluation). Detection saturates: AUROC1.000for all three EDM fault locations, condition NMI0.005. The three-class

## 156 PDF p. 5: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p5:156:c6d99d911cb1)
typing on this rig is reported with the on-orbit cell below. Motor.A public three-phase induction-motor benchmark (Chen et al. 2026b) closes two gaps the bearing rigs leave: every prior fault is a rolling-element defect, and the quo- tient is never tested against a held-out operating condition. It records vibration and stator currents of a healthy machine

## 157 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:157:908169230a46)
andinducedelectricalandmechanicalfaultsonafilled2×3 load-speedgrid.Weholdoutonecondition,fitthechartand quotient on healthy windows from the other five, and run everyone of the23fault classes recorded on the full grid (one specimen each); the class list is the benchmark’s own. The model-space vibration chart detects the held-out- condition fault with mean AUROC at least0.996(1.00on 22of23). Amplitude, lacking an invariance mechanism, is fragile:0.88mean,0.51on condition-sensitive faults. A foundation-model embedding is fragile too (0.75). But the methods thatdoremove the condition match the chart: a deepautoencoderat0.995andadomain-adversarialnetwork at0.999. The chart is therefore not uniquely accurate here. Its advantage is a0.010s closed-form fit against seconds of per-fold training, on the same condition-only label budget. This is the feasible side of the orbit boundary: the held-out (load, speed) lies in the span of the seen grid, and the fault’s transverse departure (Prop. 1) exceeds the residual elevation the quotient leaves on held-out healthy windows (median residuals: training5, held-out healthy26, faults116). The AUROC is thus a within-condition ranking, and a global threshold would not survive the shift. Paderborn shows both sides with a unit and a condition held out together (24 pairs, neither seen in fitting). On the three 1500rpm conditions, neartheseenorbit,thedynamicschartkeeps0.97(0.98with only the unit held out); at 900rpm, nearly as far from the

## 158 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:158:c92dd30e0dcf)
orbit as the faults, it falls to0.66(0.97), the confounding Prop. 2 predicts. Amplitude quantiles in the same geome- try give1.00and0.84(appendix,Joint Unit-by-Condition Hold-Out). These are rankings, not calibrated thresholds. The On-Orbit Cell: Impossibility and Physics-Anchored Typing Ontheothersideoftheboundarythedisplacementlandson the healthy family itself, where detection becomes provably impossible unless the condition is measured. Proposition 2(Impossibility and rescue; formal version Prop. A.4).Under the detection target above, let the fault law equal a healthy law at some admissible condition (for

## 159 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:159:957f6735dad7)
a mean shift this forcesλ⊥(df ) = 0). Ifcis unobserved,

## 160 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:160:33818e554e33)
every test of level at mostαover the whole healthy family

## 161 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:161:921b83419f28)
has power at mostα. Ifcis measured, the fault is detectable

## 162 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:162:0fd2f21fd7f6)
wheneverd f ̸= 0, with AUROChd(∥W df ∥2).

## 163 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:163:3d0a43b84b59)
The boundary is continuous: a fault law within total vari-

## 164 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:164:5451734a8e13)
ationεof the healthy family’s hull has power at mostα+ε

## 165 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:165:9fd65e52b392)
(Remark A.2). The constructed on-orbit ghost R4 (Table 1,

## 166 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:166:34b73e7f5e14)
ρ= 0.99) realizes this boundary. A fixed unit is different:

## 167 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:167:0b4faa834a32)
withafull-rankΣ U everydisplacementisexplainedbysome

## 168 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:168:11da5b255e25)
healthy unit, so it needs its own reference (see XJTU-SY). The typing sub-task meets a parallel collapse. How much direction-onlyclassinformationsurvivesdependsonthean- gles between theW df of different classes: when those di- rections collapse, the displacement carries no class signal beyonditsmagnitude,whichseverityvariationrendersunre- liable,andoursdoesnottypefromit.Typingisrecoveredon the feasible side by an order-domain mechanism whose null statistics, a sideband-pair bound and a

## 169 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:169:4ba002bdd74e)
√

## 170 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:170:6bf27bcfbb6f)
Maveraging gain, are stated in Prop. A.5 and realized in Alg. 2. Algorithm 2Anchor-set typing at a measured speed Require:records of a flagged unit; measured rpm; bearing geometry (here 6203: BPFO3.052, BPFI4.947orders) 1:bandpass resonance band; Hilbert envelope; decimate 2:perrecord,computetheenvelopespectrumontheorder

## 171 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:171:cf30c3a27008)
axiso=f /f r,f r the measured shaft rate; average over

## 172 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:172:097b6196ecdf)
records 3:E O ← P k pb(kBPFO);E I ← P k pb(kBPFI) +

## 173 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:173:13ec7cb77624)
min{pb(kBPFI+1),pb(kBPFI−1)}

## 174 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:174:d621075d58f4)
4:type←arg max(E O, EI ); margin←log 10 EI /EO Algorithm 2 acts in the cell where the class directions collapse. The measured condition comes first: dividing fre- quency by the shaft rate puts the envelope spectrum on an orderaxis, where the ball-pass frequencies become speed- invariant constants, so one anchor set serves every speed. Bearing physics supplies the rest: which orders to read, and how to read them robustly. At each anchor we score the en- velope line as its peak minus the local median background (pbin Alg. 2), integratepbover harmonics of the outer- and inner-race orders, type by the larger total, and report the log-energy gap as a margin. Two design choices protect that margin. An inner-race fault rides the rotating load zone and modulatesatshaftrate,soitstrueenergyappearsinsymmet- ricsidebands one order to either side; scoring the pair by its minimum(Prop. A.5) admits genuine two-sided modulation but blocks one-sided leakage. And because the line persists across records while the background fluctuates, averaging the spectra ofMrecords shrinks the background’s random excessas

## 175 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:175:4ba002bdd74e)
√

## 176 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:176:cf9793e3ca3e)
M(Prop.A.5),whichliftsborderlineunitsabove the noise. The margin then serves as an abstention score. Clustering does not recover the fault type: damaged win- dows clustered by residual direction give NMI≈0.01for every representation, as the class-direction diagnostic pre-

## 177 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:177:6de2ccf773df)
dicted (cos(OR,IR) = 0.97between the class means of the

## 178 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:178:75251b1c488d)
whitened residuals, pooled over conditions and units). Ev- eryrepresentationreflectsimpactsexcitingresonancesrather than which ring produces them. This direction collapse dic- tates what extra information is required. With Algorithm 2, using bearing geometry and measured speed but no fault labels, physics-anchored typing reaches 10/11 bearings on

## 179 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:179:abe0d9a433cc)
full records (outer race 5/5, inner race 5/6; 8/11 on short

## 180 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:180:190f005cb518)
windows). Over a 22-bearing single-mode (OR/IR) pool the least-confident case is the single error (KI16), so abstaining on it would give100%selective accuracy at95.5%cover- age, a post-hoc observation rather than a pre-set threshold. An un-anchored cage fault, out-of-taxonomy faults, and the documented-weak CWRU ball records all carry lower mar- gins than the single-mode faults (appendix,Selective Typing andAbstention).Neitherchoiceisredundant:one-sidedside- band scoring drops short-window typing to 7/11, and coher- entaveragingliftstwocoin-flipunits(the

## 181 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:181:4ba002bdd74e)
√

## 182 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:182:4ebb0d382e47)
MofProp.A.5). On CWRU, anchoring ball faults at2×BSF harmonics withpairedcage-frequencysidebandsextendstypingtothree

## 183 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:183:bf0bdc280f71)
classes: inner race 12/12, outer race 8/12, ball 4/12, the last

## 184 PDF p. 6: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p6:184:10db9fc57c9b)
at chance. All outer-race misses and the only ball successes

## 185 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:185:f22716527b7d)
fall on the 0.014in records, documented as lacking classical signaturesandcontaminatedbylooseness-inducedshaft-rate modulation (Smith and Randall 2015). The Calibration Boundary: Units Are the Currency What healthy data can and cannot supply splits cleanly, and the split prices deployment. Remark 4(What healthy data identifies; formal version Prop. A.7).Healthy multi-unit data identifies the condition orbit, the nuisance metric, the statistic, and its null law, but neveranewunit’srealizedoffset.Theensembledetectability of a given displacement is therefore learnable from healthy data, while a particular new unit’s false-positive rate is not. Proposition 3(Units are the currency; formal version Prop. A.8).Calibrating the population-averaged new-unit

## 186 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:186:7b5768223cf7)
false-positive rate to a targetαfromkhealthy units in-

## 187 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:187:49592643079b)
curs worst-case errorΩ(

## 188 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:188:148de9c5a7a4)
p

## 189 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:189:8a30c02be05a)
α/k)over unit-effect laws (for

## 190 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:190:fff5f8f483fd)
any number of windows per unit, even infinite), while in the infinite-windowidealtheper-unitempiricalmixturequantile attainsO( p

## 191 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:191:30ecb0ade86b)
log(1/δ)/k), the same rate inkat fixedα.

## 192 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:192:9502292d4285)
More windows sharpen estimation but cannot remove the unit-level floor; only more units bring it down. The bound concerns calibration accuracy, not false-positive control (a

## 193 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:193:6190b10be554)
rule that never alarms is off by exactlyα), and its upper half

## 194 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:194:4654e073a992)
covers an idealized rule, not the deployed one. Atk= 5and

## 195 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:195:91cb897bf33c)
α= 0.05the rate

## 196 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:196:148de9c5a7a4)
p

## 197 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:197:de3317ff509f)
α/kevaluates to0.1; the proposition

## 198 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:198:588c1b55fe75)
fixes this rate, not the magnitude (its universal constant is small), and a Monte Carlo audit (appendix,Calibration Au- dit)matchesbothparts:error∝k −1/2 (fittedslope−0.425), flat in window count (max/min1.15from25to1,600). TheGaussianidealizationisoptimistic,andtheappendix’s Calibration Auditreports by how much. Held-out units are heavier-tailed than Gaussian: the residual norm-square has

## 199 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:199:933164a80540)
var/mean3.8, againstχ 2’s2.0. So Prop. 1’s AUROC law

## 200 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:200:5d064ad07ca2)
is optimistic by+0.027on average, and the nominal-5%

## 201 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:201:4b134f92b3f2)
χ2 threshold realizes FPR0.541. A scaled-Fnull fittedin-

## 202 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:202:e4c3b6066ff7)
sampledoes no better (≈0.53), because each training unit’s offset is absorbed by a geometry fit on it. The heavy tail liesbetweenunits, and calibrating on pooled windows treats themasexchangeablewithanewunitandunder-covers:FPR 0.65at nominal5%. Hierarchical conformal prediction prescribes the remedy, treating the unit rather than the window as the exchangeable object (Dunn, Wasserman, and Ramdas 2023); Prop. 3 sup- plies the converse, a lower bound no calibration procedure escapes. The deployable threshold is therefore a unit-level cross-conformal quantile, with the geometry refit for each left-outunit.Holdingoutwholeunitsremovesthatoptimism:

## 203 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:203:2894999335fb)
atα= 0.05, FPR0.000at TPR0.921on the augmented

## 204 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:204:4e68d40227f0)
chart,against0.000/0.584forthedynamicschart(appendix,

## 205 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:205:9d012e72c118)
Conformal Calibration and theα-Sweep). The threshold is

## 206 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:206:6e8fd7e420af)
empirical, not guaranteed: it is conservative under bearing- wiseheld-outevaluation,itcarriesnofinite-samplecoverage guarantee,andnothingbeyondProp.3’sfloorisprovedabout it. XJTU-SY.Fifteenbearingsruntofailure(threeconditions ×five bearings) (Wang et al. 2020) probe incipient damage. Eachrunsatasinglecondition,sonoorbitistraced,andthe dataset isolates the per-unit target and Prop. 3’s calibration boundary. The population-level protocol fails first: with 3–4 training units per condition, nested thresholds inflate about tenfold on held-out offsets, while whitening compresses the amplitude direction early degradation moves along, so the orbit-centered alarm rarely fires (Props. A.7, 3). The fix is each unit’s own run-in history. Self-centering in whitened coordinates, with a pre-registered robust self-threshold (median+ 6MAD, three consecutive ex- ceedances), alarms 14 of 15 bearings, none inside the assumed-healthyrun-in(onsetisunannotated,soleadismea- sured to end of life), median lead70.8%of life. The field’s kurtosis rule reaches39.0%, with the chart ahead 11/15. Self-calibrated amplitude quantiles under the same rule are astatisticaltie(chartahead6/15,complementaryonsets),so self-calibration does most of the detection work here. The onemissisacagefailurethedynamics-onlyvariantcatches; across a threshold/run-in sensitivity grid (appendix,XJTU- SY Sensitivity Audit) alarms stay at 14–15 of 15. Anchor-set

## 207 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:207:20f540c876b2)
typing is 11/11 on single-mode bearings (8 outer, 3 inner)

## 208 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:208:a6544e434a64)
for every late-life window. Cage faults have no anchor: one abstains at near-zero margin, one is mislabeled; we report margins, not out-of-anchor rejection. Limitations The motor result is within-condition detection of induced faults at a held-out condition: one specimen per fault cannot showgeneralizationtounseenspecimens,andcross-machine evidence spans bearing and motor rigs. Run-to-failure bear- ings each run at one condition, so XJTU-SY tests the metric and per-unit boundary, not the quotient. The model assumes additiveconditionanduniteffects(per-conditionmetricsab- sorb their interaction only at seen conditions) and within-

## 209 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:209:a20c384424f7)
window stationarity. Theχ 2 law needs empirical-quantile

## 210 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:210:0aa601935d8d)
correction, andΣ U estimation from few units has no sharp

## 211 PDF p. 7: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p7:211:8e3bbf324c4e)
constant(Props.A.7,3).Typingneedsbearinggeometryand a measured speed; tachometer-free estimation is untested. Conclusion Thispaperaskedwhenmodelspacecanstripnuisancewith- outtasklabels.Theanswercomesdowntothreemeasurable quantities:transversedisplacement,angularclassseparation, and condition observability. Across four benchmarks, the phasediagramtheydrawmatchestheoutcomes:closed-form residuals suffice where the theory predicts feasibility, mea- sured conditions and physics anchors recover the predicted sub-tasks,andnomethodsurvivestheinfeasibleregime.We expect this diagnose-mechanize-audit procedure to apply in othersettingswherenuisanceratherthanlabelssetsthelimit, such as multi-site or multi-subject sensing. Acknowledgments This work was supported by the National Natural Science Foundation of China (Grant Nos. 62272462 and 62606525)

## 212 PDF p. 8: 0.991. An exactly affine-equivariant variant (Tyler scatter) (e1382c9601d0c93f:p8:212:f9bdcbf8c731)
and the Natural Science Foundation of Jiangsu Province for Distinguished Young Scholars (Grant No. BK20230045).
