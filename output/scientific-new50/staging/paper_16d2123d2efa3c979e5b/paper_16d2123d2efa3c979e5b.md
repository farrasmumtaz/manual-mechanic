# MA-BPTT: Scaling Multi-Agent Reinforcement Learning with Differentiable World Models

Authors: Chuye Hong; Qiayuan Liao; Koushil Sreenath
Source: https://manualmechanic.invalid/local-source/048f23ed985cf3b0b5af62ecd72c39e88ae5e6e317678ef26ea1fbc182da2bad
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (048f23ed985cf3b0:p1:1:6b304b248a57)
Abstract—Model-free multi-agent reinforcement learning (MARL) methods, such as multi-agent proximal policy optimiza- tion (MAPPO), learn from simulator rollouts and estimate each agent’s policy gradient from sampled returns. Multi-agent teams make both simulation and gradient estimation costly. Simulation slows down with more agents and with contact between them. Moreover, under team reward, each agent’s gradient estimate drowns in its teammates’ exploration noise. We present MA- BPTT, which learns a differentiable world model of one agent and composes copies of it into a model of the team. MA- BPTT then trains the team’s policies by backpropagation through time (BPTT) through the model’s autoregressive rollouts instead of through simulation. Imagination supplies data faster than simulation, and differentiation assigns credit: each agent receives the gradient of the team return with respect to its own action, free of its teammates’ exploration noise at any team size. We apply MA-BPTT to three tasks for teams of humanoid robots: in FORMATION, 2,000 agents spell text from local views; in COUNTERFLOW, two groups of 30 agents pass each other in opposite directions through one narrow opening, in full-body contact; in FOOTBALL, 13 defenders with separate policies divide the work by position without being told any roles. With the same team reward and less training time, MA-BPTT outperforms MAPPO on all three tasks: 93% vs. 1% of the text covered in

## 2 PDF p. 1: Abstract (048f23ed985cf3b0:p1:2:34e4b71a0f3d)
FORMATION, 73% vs. 0% of test worlds with all 60 through within 45 s in COUNTERFLOW, and 2.68 vs. 8.19 m conceded per play in FOOTBALL. In all three tasks, cooperation emerges from the team reward alone, suggesting that differentiable world models offer a new route to emergent cooperation in MARL. I. INTRODUCTION Agents in a team must each choose their own actions for an outcome that belongs to the whole team; a team reward specifies only that outcome, not who does what, so the division of work needs to emerge rather than be designed. Cooperative multi-agent reinforcement learning (MARL) learns such be- haviour almost entirely model-free, by value factorization [40], off-policy actor–critics [32, 39], or on-policy actor–critics, arXiv:2612.29267v1 [cs.RO] 17 Dec 2026

## 3 PDF p. 2: Abstract (048f23ed985cf3b0:p2:3:da795cf3e18d)
of which multi-agent and independent PPO (MAPPO [69], IPPO [43]) have become the standard baselines across bench-

## 4 PDF p. 2: Abstract (048f23ed985cf3b0:p2:4:804484dc56eb)
marks [7, 27, 38, 42]. For robot teams, from drone swarms

## 5 PDF p. 2: Abstract (048f23ed985cf3b0:p2:5:303555a55522)
to simulated humanoid soccer, model-free RL with massive simulation is also the usual tool, e.g., [5, 30]. These methods learn from simulator rollouts and estimate each agent’s policy gradient from sampled returns, and multi- agent teams make both simulation and gradient estimation costly. First,a model-free learner sees only simulated expe- rience, and an on-policy method needs fresh simulation for every gradient step. This cost grows with the number of agents. It grows faster when bodies touch, since contact-rich physics batches poorly on accelerators [17]. And it is multiplied when agents have separate policies, because each policy learns only from its own agents’ samples [9, 78]. Second,the gradient does not know who did what: a likelihood-ratio estimate [63] weights each agent’s sampled action by one advantage of the team return [44], and that advantage also changes with the random exploration of every teammate. The signal-to-noise ratio of each agent’scredit, the gradient of the team return with respect to its own action, therefore falls as1/

## 6 PDF p. 2: Abstract (048f23ed985cf3b0:p2:6:4ba002bdd74e)
√

## 7 PDF p. 2: Abstract (048f23ed985cf3b0:p2:7:38aeb1988970)
Nin a team ofNagents [26] (Sec. III-D). Both costs of multi-agent RL come from learning model- free from simulator samples, which suggests learning a dif- ferentiable model of the team instead: the policies then train on rollouts imagined by the model rather than simulated, and backpropagation through time (BPTT) through these rollouts computes each agent’s credit instead of estimating it. For a single agent, learned differentiable whole-body models have made this practical, from simulated characters [15, 67] to a humanoid robot [29]. For teams, model-based MARL uses learned models mainly as simulators that feed model-free

## 8 PDF p. 2: Abstract (048f23ed985cf3b0:p2:8:3c43da5686c2)
updates, and so keeps the estimated credit [11, 58, 62, 65, 73],

## 9 PDF p. 2: Abstract (048f23ed985cf3b0:p2:9:3e58b1211bb7)
while differentiable multi-agent training has used hand-written dynamics [36, 68]. A team is not just a larger agent: its world model must work for any team size, capture how agents see and push one another, and stay differentiable through all of it, so that each agent receives the gradient of the team return with respect to its own action. We present MA-BPTT, which trains multi- agent teams in the imagination of a learned, differentiable world model (Fig. 2). Each agent acts through a high-level policy that, at 10 Hz, drives the skills of a pretrained low-level controller at 50 Hz, so MA-BPTT learns a world model of a singleagent executing these skills, shared by all teammates, that predicts the agent’s motion, the effects of contact, and the outcome of a triggered catch or tackle. The agents perceive one another through these predictions, and the policies are optimized by BPTT through the model’s autoregressive team rollouts under the team reward, adding a critic of the imagined scene only where that reward lies beyond the horizon. Because the model is composed per agent, it serves any team size; because the composition is differentiable, each agent receives this gradient, with none of its teammates’ exploration noise. We apply MA-BPTT to three multi-agent humanoid tasks (Fig. 1), each built around one way in which multi-agent teams raise the two costs above, simulation and noisy credit. FORMATIONis an anonymous multi-agent path-finding prob-

## 10 PDF p. 2: Abstract (048f23ed985cf3b0:p2:10:1132fea431cf)
lem [54, 70] atscale: 2,000 Unitree G1 humanoids move to

## 11 PDF p. 2: Abstract (048f23ed985cf3b0:p2:11:d35303036910)
unassigned target locations to spell text, from 10 m local views, so each agent’s credit is buried under the exploration of 1,999 teammates. COUNTERFLOWis multi-agent path finding [46] in full-bodycontact: two groups of 30 agents pass each other through one 1.6 m opening, and contact slows GPU simulation by an order of magnitude. In FOOTBALL, 13 American- football defenders, each with its own separate policy and no shared parameters, find theirroles, so a model-free learner trains each defender only on its own samples. On all three tasks, MA-BPTT outperforms MAPPO with the same team reward and less training time, and cooperation emerges that nobody designed: rotating queues that feed the opening, and a defence that divides the work by position. Our contributions are: •We present MA-BPTT, which trains multi-agent policies by BPTT through a learned, differentiable team model instead of through simulation; the team model is com- posed from per-agent models, so one model serves any team size, here up to 2,000 humanoids, each with its full- body dynamics. •Differentiated credit: BPTT gives each agent the gradient of the team return with respect to its own action, including the action’s effect on its teammates’ futures, free of their exploration noise at any team size. •Emergent cooperation: in three multi-agent humanoid tasks, the agents learn to cooperate from the team reward alone, and MA-BPTT outperforms MAPPO by a wide margin with less training time. II. RELATEDWORK

## 12 PDF p. 2: Abstract (048f23ed985cf3b0:p2:12:5a759c0c4b14)
A. Multi-agent reinforcement learning Cooperative MARL usually trains with centralized infor- mation and executes decentralized policies, each acting on its own observation [1, 25]. Value-based methods such as VDN and QMIX learn per-agent utilities whose sum or monotonic mixture approximates the team value [40, 49]. Actor–critic methods train each agent’s policy with a critic that sees all agents, as in MADDPG, COMA and MAPPO [12, 32, 69], or only the agent’s own observation, as in IPPO [43]. Under one team reward, credit is assigned by difference rewards [64], counterfactual baselines [12], Shapley values [56, 57] or the value factorization itself, and the teammates’ exploration makes likelihood-ratio gradients noisier as the team grows [26, 32]. In model-free MARL, gradients reach an agent through a learned critic with respect to its own action [32, 39], or through messages [13, 48]. In backpropagation through agents [28], they also come from the agents after it, which condition on its action, but the return is still estimated from sampled rollouts. MA-BPTT instead differentiates the imagined dynamics and team reward, so each agent’s credit is the gradient of the team return, including its effect on its teammates’ futures (4). Large robot teams are usually coordinated by hand-designed

## 13 PDF p. 2: Abstract (048f23ed985cf3b0:p2:13:042a23fa52d9)
rules or centralized assignment and planning [2, 41, 54, 55],

## 14 PDF p. 3: Abstract (048f23ed985cf3b0:p3:14:6713606bdf74)
1 Collect in the simulator 2 Imagine (a) Forward: one policy step of the imagined team 3 Differentiate (b) Backward: credit by differentiation

## 15 PDF p. 3: Abstract (048f23ed985cf3b0:p3:15:e2711c585f0d)
πθ + exploration noise

## 16 PDF p. 3: Abstract (048f23ed985cf3b0:p3:16:2121279023ae)
transitions, team states B

## 17 PDF p. 3: Abstract (048f23ed985cf3b0:p3:17:7d1aeada0603)
fitfω

## 18 PDF p. 3: Abstract (048f23ed985cf3b0:p3:18:4eff44a4a7da)
ˆS0∼B simulated imagined trained frozen forward gradient

## 19 PDF p. 3: Abstract (048f23ed985cf3b0:p3:19:6333aeb7df7f)
fω: model of one agent

## 20 PDF p. 3: Abstract (048f23ed985cf3b0:p3:20:1eafbcbc4ef4)
×N ··· N copies, one batched call Agenti

## 21 PDF p. 3: Abstract (048f23ed985cf3b0:p3:21:a41b4e9ad769)
ˆSt ˆSt+1πθi κφ fω

## 22 PDF p. 3: Abstract (048f23ed985cf3b0:p3:22:dd4cb2a2bc81)
10 Hz oi ui ai xi ˆsi Gi ×5 at 50 Hz t←t + 1 i k j

## 23 PDF p. 3: Abstract (048f23ed985cf3b0:p3:23:3ac4b02b9ae9)
t = 0 t = 1 t =H

## 24 PDF p. 3: Abstract (048f23ed985cf3b0:p3:24:ebc9b4c031b3)
··· ··· ···

## 25 PDF p. 3: Abstract (048f23ed985cf3b0:p3:25:25c7a8f75b4c)
ˆr1 ˆrH··· Vψ ˆJ

## 26 PDF p. 3: Abstract (048f23ed985cf3b0:p3:26:5543f3e5a4df)
uj,0 credit of Agentj d ˆJ duj,0

## 27 PDF p. 3: Abstract (048f23ed985cf3b0:p3:27:a7858906e0fd)
= own future

## 28 PDF p. 3: Abstract (048f23ed985cf3b0:p3:28:5cfc507f1428)
+ teammates’ futures On-policy MARL (MAPPO) estimates one ˆAt for allN agents

## 29 PDF p. 3: Abstract (048f23ed985cf3b0:p3:29:17a383fb7fc7)
∇θJ≈∑

## 30 PDF p. 3: Abstract (048f23ed985cf3b0:p3:30:e3b98a4da31a)
t

## 31 PDF p. 3: Abstract (048f23ed985cf3b0:p3:31:be27c7179a61)
∑

## 32 PDF p. 3: Abstract (048f23ed985cf3b0:p3:32:0dafaf72000d)
i ˆAt∇θ logπθ(ui,t|oi,t)

## 33 PDF p. 3: Abstract (048f23ed985cf3b0:p3:33:9c70dba6a77f)
MA-BPTT differentiates each agent’s own credit

## 34 PDF p. 3: Abstract (048f23ed985cf3b0:p3:34:af7adf121716)
∇θ ˆJ =∑

## 35 PDF p. 3: Abstract (048f23ed985cf3b0:p3:35:e3b98a4da31a)
t

## 36 PDF p. 3: Abstract (048f23ed985cf3b0:p3:36:be27c7179a61)
∑

## 37 PDF p. 3: Abstract (048f23ed985cf3b0:p3:37:f17191ea8371)
j ( d ˆJ duj,t

## 38 PDF p. 3: Abstract (048f23ed985cf3b0:p3:38:67d33aa875dc)
)⊤∂θπθ(oj,t)

## 39 PDF p. 3: Abstract (048f23ed985cf3b0:p3:39:2ca6ca6980c6)
updatedπθ

## 40 PDF p. 3: Abstract (048f23ed985cf3b0:p3:40:85b64658d31e)
Fig. 2.MA-BPTT. (1) Collect:the simulator runs the policies with exploration noise and supplies team start states ˆS0 and transitions to fitf ω.(2) Imagine,

## 41 PDF p. 3: Abstract (048f23ed985cf3b0:p3:41:b2609df74a99)
(a) forward pass,one 0.1 s policy step of the imagined team: one learned model of a single agent,f ω, is copied for allNagents and runs as one batched

## 42 PDF p. 3: Abstract (048f23ed985cf3b0:p3:42:9ee8575127c8)
call; each policy acts once (10 Hz), then the controller andf ω loop five times (50 Hz); every input is computed from the predicted team state. Agenti’s policy

## 43 PDF p. 3: Abstract (048f23ed985cf3b0:p3:43:bac4bb87639a)
πθi maps its observationo i to an actionu i, the frozen controllerκ φ turnsu i and its controller inputx i (proprioception and rays) into joint targetsa i, and

## 44 PDF p. 3: Abstract (048f23ed985cf3b0:p3:44:13341884b36c)
fω predicts Agenti’s next state; where bodies touch, it also reads the contact geometryG i, the bodies of the other agents and obstacles near Agenti. Policies

## 45 PDF p. 3: Abstract (048f23ed985cf3b0:p3:45:8d7234afcde9)
can be shared (θ i =θ) or separate.(3) Differentiate, (b) backward pass:the gradient of the imagined return flows back in time and across agents. Each

## 46 PDF p. 3: Abstract (048f23ed985cf3b0:p3:46:cc52f3b5ce07)
agent’s credit is the derivative of the imagined return with respect to its action, through its own future and its teammates’; MAPPO instead weights every

## 47 PDF p. 3: Abstract (048f23ed985cf3b0:p3:47:891cfd9dadf8)
agent’s sampled action by one team advantage that also carries all teammates’ exploration noise. The contact geometryG i and the criticV ψ appear only in

## 48 PDF p. 3: Abstract (048f23ed985cf3b0:p3:48:c7a432f80039)
some tasks; flame: trained; snowflake: not changed by the policy update. and learned multi-robot systems, from swarms to humanoid football, have relied on model-free RL in simulation [5, 8, 20, 23, 30]. MA-BPTT learns such coordination for full-body humanoid teams from one team reward. B. World models and pathwise policy gradients Learning in a model, from Dyna [50] to Dreamer [21], lets an agent learn from imagined experience, and backpropagating the return through the model gives pathwise gradients, usually of lower variance than likelihood-ratio estimates [35]. They have been taken through learned models [10, 21, 22] and differentiable simulators [14, 66]. In differentiable simulators, stiff contact biases them, and long rollouts make them explode

## 49 PDF p. 3: Abstract (048f23ed985cf3b0:p3:49:ddaf492c54a5)
unless short horizons and a critic contain them [16, 34, 47, 66].

## 50 PDF p. 3: Abstract (048f23ed985cf3b0:p3:50:e1295b19af3d)
Learned models have carried them for simulated charac- ters [15, 67] and for a humanoid robot in SuperMimic [29], which trains a whole-body tracking policy by BPTT through one learned, differentiable world model of the robot. A learned model of a simulator can also carry them while the simulator still generates the rollouts [3]. All of these train a single agent; MA-BPTT composes copies of a one-agent model into a model of the team and trains many policies through it. C. Model-based and differentiable MARL Model-based MARL learns world models but uses them to train model-free learners or to plan [58]: MBPO-style soft

## 51 PDF p. 3: Abstract (048f23ed985cf3b0:p3:51:081f70d58548)
actor–critics [24, 62, 72], PPO [45] in local, latent or shared

## 52 PDF p. 3: Abstract (048f23ed985cf3b0:p3:52:91bf0bb54c27)
per-agent models [11, 65, 73], or planning with per-agent latent models on two real quadrupeds [77], for at most a few dozen agents. MAMBA does not backpropagate through its model, because these gradients hindered its performance [11]; in our physical model they outperform PPO (Sec. IV-D). Dif- ferentiable multi-agent learning backpropagates through hand- written dynamics instead: particle worlds [36], crowds [68], point-mass drones [74], point-mass and rigid-body surrogates of quadruped swarms whose rollouts still run in a simula- tor [75], and the grid of a numerical solver whose cells are agents trained by backpropagation through time and space (BPTTS) [60]. Learned models have been differentiated only as one model of the whole team, in simple tasks with few agents: MA-Dreamer [31] unrolls a global latent model of two soccer players, and SHAC++ [6] a transformer over all agents’ states in 2D point-mass tasks with up to five agents in its main experiments, whose attention grows quadratically with the team. MA-BPTT instead learns a full-body model of one agent and composes its copies into a team of any size, with every agent’s inputs and contact computed from the predicted states, and backpropagates the team’s return through the composition, without the simulator in the policy update. It thereby scales differentiable multi-agent learning to very large teams of humanoids, each with its full-body dynamics, rather than of reduced-order models such as point masses.

## 53 PDF p. 3: Abstract (048f23ed985cf3b0:p3:53:2c87cda43172)
III. MA-BPTT: MULTI-AGENTBACKPROPAGATION THROUGHTIME MA-BPTT trains the agents’ policies by BPTT through a learned, differentiable model of the team (Fig. 2): a forward pass imagines the team, and a backward pass gives each agent its credit.

## 54 PDF p. 4: Abstract (048f23ed985cf3b0:p4:54:da1d8b32b858)
A. Problem setting We study cooperative MARL, in whichNagents act on partial observations to maximize a shared team reward, possibly a sum of per-agent terms; formally, they form a de- centralized partially observable Markov decision process (Dec-

## 55 PDF p. 4: Abstract (048f23ed985cf3b0:p4:55:c6b61458ece0)
POMDP) [37]⟨N,S,{U i}, T, r,{Ωi},{O i}, γ⟩. The team

## 56 PDF p. 4: Abstract (048f23ed985cf3b0:p4:56:62e5a86cbbc2)
stateS= (s 1, . . . , sN )∈ Scollects the full-body states of

## 57 PDF p. 4: Abstract (048f23ed985cf3b0:p4:57:464c03de24a3)
the agentsi∈ N={1, . . . , N}, and Agentiobserves only

## 58 PDF p. 4: Abstract (048f23ed985cf3b0:p4:58:e1125fadeb08)
oi =O i(S)∈Ω i, its own body and its local view of the

## 59 PDF p. 4: Abstract (048f23ed985cf3b0:p4:59:f851d65019ce)
others. The agent’s actionu i ∈ Ui is produced by its policy

## 60 PDF p. 4: Abstract (048f23ed985cf3b0:p4:60:626baee7f22c)
πθi at 10 Hz and passed to a pretrained, frozen controllerκ φ

## 61 PDF p. 4: Abstract (048f23ed985cf3b0:p4:61:499425e94544)
(App. A), which turns it into joint targetsa i =κ φ(xi, ui)

## 62 PDF p. 4: Abstract (048f23ed985cf3b0:p4:62:00d7d024d999)
at 50 Hz from its controller inputx i, the agent’s proprio- ception and rays to nearby bodies. At each policy stept, the team transitionT(S t+1 |S t, Ut)takes the team action

## 63 PDF p. 4: Abstract (048f23ed985cf3b0:p4:63:92e1634d0ed9)
Ut = (u 1,t, . . . , uN,t)and runs every agent’s controllerκ φ

## 64 PDF p. 4: Abstract (048f23ed985cf3b0:p4:64:b648277ef86a)
and the physics forKcontrol steps (K= 5in our tasks); the

## 65 PDF p. 4: Abstract (048f23ed985cf3b0:p4:65:00ad5f803338)
team then receives the team rewardr t+1 =r(S t, Ut, St+1).

## 66 PDF p. 4: Abstract (048f23ed985cf3b0:p4:66:dc3755cb1db9)
Each agent’s policy maps its own observation to the action,

## 67 PDF p. 4: Abstract (048f23ed985cf3b0:p4:67:e4e12c467f6e)
ui,t =π θi (oi,t), where one policy can be used for a single

## 68 PDF p. 4: Abstract (048f23ed985cf3b0:p4:68:8350261d76c4)
agent, a group of agents, or the whole team (θ i =θ), and the

## 69 PDF p. 4: Abstract (048f23ed985cf3b0:p4:69:4e8920e31ff1)
team maximizesJ(θ) =E

## 70 PDF p. 4: Abstract (048f23ed985cf3b0:p4:70:7eba1014ec06)
[︁ ∑︁

## 71 PDF p. 4: Abstract (048f23ed985cf3b0:p4:71:fa7c753a3fe9)
t γtct rt+1

## 72 PDF p. 4: Abstract (048f23ed985cf3b0:p4:72:a68812955722)
]︁

## 73 PDF p. 4: Abstract (048f23ed985cf3b0:p4:73:517a843d2727)
, wherec t ∈[0,1]

## 74 PDF p. 4: Abstract (048f23ed985cf3b0:p4:74:b123aa055056)
is a soft survival weight that discounts rewards after an agent terminates (for a humanoid, when it falls). B. Forward pass: the team imagined with a model of one agent MA-BPTT learns no separate model of the team; its team model, (2) below, is assembled from copies of one differen- tiable model of a single agent [15, 29],

## 75 PDF p. 4: Abstract (048f23ed985cf3b0:p4:75:accb1f4d3c5b)
ˆsi,k+1 =f ω

## 76 PDF p. 4: Abstract (048f23ed985cf3b0:p4:76:9e859ee6962f)
(︁ˆsi,k, ai,k, ξi,G i,k

## 77 PDF p. 4: Abstract (048f23ed985cf3b0:p4:77:cd234c8154fd)
)︁ ,(1) which predicts the agent’s state at the next control step k+ 1(pose and velocity of its rigid bodies) from its current state ˆsi,k, the controller’s joint targetsa i,k, and its physical

## 78 PDF p. 4: Abstract (048f23ed985cf3b0:p4:78:57ec66f53119)
parametersξ i. It sees the other agents only through the contact

## 79 PDF p. 4: Abstract (048f23ed985cf3b0:p4:79:aad0a7733ac9)
geometryG i, the bodies of the other agents and obstacles near Agenti(not its own), placed by their predicted states,

## 80 PDF p. 4: Abstract (048f23ed985cf3b0:p4:80:0c077db3a78e)
which a contact branch off ω reads where bodies touch to

## 81 PDF p. 4: Abstract (048f23ed985cf3b0:p4:81:6c757b58a6fb)
predict the effect of contact ((8) in App. G); tasks trained without contact omit both.G i is not what the agent senses: the policy acts on its observationo i, and the controller on its inputx i, the agent’s proprioception and rays to nearby

## 82 PDF p. 4: Abstract (048f23ed985cf3b0:p4:82:d68bf553fb68)
bodies (App. A).f ω is pretrained once, before any task, on

## 83 PDF p. 4: Abstract (048f23ed985cf3b0:p4:83:bd4b374a2d67)
logged simulator transitions of the controllerκ φ, in multi-step

## 84 PDF p. 4: Abstract (048f23ed985cf3b0:p4:84:37cf5e65f636)
autoregressive windows so that it stays accurate on its own

## 85 PDF p. 4: Abstract (048f23ed985cf3b0:p4:85:393aa5f86239)
predictions (App. A). Training the policies never changesκ φ,

## 86 PDF p. 4: Abstract (048f23ed985cf3b0:p4:86:22cfd1f4c953)
and changesf ω only where a task refits part of it (Sec. III-E).

## 87 PDF p. 4: Abstract (048f23ed985cf3b0:p4:87:66a05e6ac22b)
The world model of the team isF ω, which consists ofN

## 88 PDF p. 4: Abstract (048f23ed985cf3b0:p4:88:ad679354d5a1)
copies of (1) that shareωand interact only through quantities

## 89 PDF p. 4: Abstract (048f23ed985cf3b0:p4:89:9085b2685873)
computed from thepredictedteam state ˆS= ( ˆs1, . . . ,ˆsN ):

## 90 PDF p. 4: Abstract (048f23ed985cf3b0:p4:90:8283705c7fc2)
each agent’s observationo i, controller inputx i, and contact geometryG i. The world model of the team is thus a differen- tiable map

## 91 PDF p. 4: Abstract (048f23ed985cf3b0:p4:91:eb4984b92cbd)
ˆSt+1 =F ω( ˆSt, Ut)(2)

## 92 PDF p. 4: Abstract (048f23ed985cf3b0:p4:92:380918b946a5)
=

## 93 PDF p. 4: Abstract (048f23ed985cf3b0:p4:93:8127bbca9f23)
⎧ ⎨

## 94 PDF p. 4: Abstract (048f23ed985cf3b0:p4:94:0c7dc6dbff6e)
⎩fω ◦ · · · ◦fω

## 95 PDF p. 4: Abstract (048f23ed985cf3b0:p4:95:742cfe3905a5)
⏞ ⏟⏟ ⏞ Ktimes (︂

## 96 PDF p. 4: Abstract (048f23ed985cf3b0:p4:96:2fa1875345d1)
ˆsi,t, κφ

## 97 PDF p. 4: Abstract (048f23ed985cf3b0:p4:97:4f9d9876d8e2)
(︂ xi( ˆSt), ui,t )︂

## 98 PDF p. 4: Abstract (048f23ed985cf3b0:p4:98:de060b95c2a2)
, ξi,G i( ˆSt)

## 99 PDF p. 4: Abstract (048f23ed985cf3b0:p4:99:6533dea3554c)
)︂ ⎫ ⎬ ⎭

## 100 PDF p. 4: Abstract (048f23ed985cf3b0:p4:100:dcdb7eee6f7a)
where the agent action at timetis given byu i,t =π θi (Oi( ˆSt))

## 101 PDF p. 4: Abstract (048f23ed985cf3b0:p4:101:7c5882df4bdd)
and the large braces indicate aggregation over theNagents; the action is held for theKcontrol stepskof policy stept, and xi andG i are recomputed from the predicted team state at each of them. From team states ˆS0 ∼ Brecorded in the simulator, MA-BPTT rolls (2) out forHpolicy steps and evaluates the

## 102 PDF p. 4: Abstract (048f23ed985cf3b0:p4:102:008fdb5bdc5b)
team reward on the imagined team,ˆr t+1 =r( ˆSt, Ut, ˆSt+1).

## 103 PDF p. 4: Abstract (048f23ed985cf3b0:p4:103:eae349b6bc92)
Each control step is one batched evaluation off ω for allN

## 104 PDF p. 4: Abstract (048f23ed985cf3b0:p4:104:56dc07f70087)
agents, at a fixed cost per agent however many bodies touch. GPU simulation (MuJoCo Warp [18]), in contrast, slows down by an order of magnitude per agent-step with contact in our measurements (Fig. 8). With separate policies, as in a team of distinct roles, each policy learns only from the data of its own agents, and all of them draw it from the one model, not from the simulator. Remark 1 (Skills):If agents act through skills, the running

## 105 PDF p. 4: Abstract (048f23ed985cf3b0:p4:105:1a60092451be)
skill plays the role ofκ φ, withf ω fit to it, and a skill that runs

## 106 PDF p. 4: Abstract (048f23ed985cf3b0:p4:106:8a960ddda1d8)
to completion once triggered is predicted by an outcome model of what it achieves, as in an option model [52]. FOOTBALL uses this (Sec. IV-C and App. H). C. Backward pass: credit by differentiation The policies maximize the imagined return, completed at the horizonHby a critic [21, 66],

## 107 PDF p. 4: Abstract (048f23ed985cf3b0:p4:107:ce8945ad4f1c)
ˆJ(θ) =E ˆS0∼B

## 108 PDF p. 4: Abstract (048f23ed985cf3b0:p4:108:49f1900ff2f0)
[︂ ∑︁H−1

## 109 PDF p. 4: Abstract (048f23ed985cf3b0:p4:109:af18c11472e2)
t=0 γtˆct ˆrt+1 +γ H ˆcH Vψ( ˆSH )

## 110 PDF p. 4: Abstract (048f23ed985cf3b0:p4:110:f5a1802d005f)
]︂ ,(3) whereˆct uses termination probabilities predicted from each agent’s state (App. A), so that terminations stay differentiable,

## 111 PDF p. 4: Abstract (048f23ed985cf3b0:p4:111:a6f3a68f9202)
and the criticV ψ of the imagined scene estimates the return

## 112 PDF p. 4: Abstract (048f23ed985cf3b0:p4:112:3bdee17e3b8b)
beyond the horizon; it is fit toλ-returns, the TD(λ) mixture of

## 113 PDF p. 4: Abstract (048f23ed985cf3b0:p4:113:70f453e456fa)
n-step returns that bootstrap onV ψ [51]. A task needs the

## 114 PDF p. 4: Abstract (048f23ed985cf3b0:p4:114:559a2b0caf14)
critic only when its reward depends on events beyond the Himagined steps, such as a bonus for passing the opening;

## 115 PDF p. 4: Abstract (048f23ed985cf3b0:p4:115:b72b99ff290e)
for a dense progress reward we setV ψ = 0. Since (2) is

## 116 PDF p. 4: Abstract (048f23ed985cf3b0:p4:116:6d98dc5f7d23)
differentiable, BPTT [61] computes the gradient of (3) in the model with one backward pass. The backward pass runs

## 117 PDF p. 4: Abstract (048f23ed985cf3b0:p4:117:0800119d57c1)
once, from ˆJatt=Hback tot= 0, through every step

## 118 PDF p. 4: Abstract (048f23ed985cf3b0:p4:118:b36bc56a2b8a)
of the imagined loop of (2): the model, the controllers, the observations, and the policies of all agents. Because every agent’s next state depends on its teammates’ states through its observation, controller input, and contact geometry, it carries gradient from one agent’s future states back to another agent’s earlier actions (Fig. 2b). The gradient that reaches Agentj’s action at timetis its credit, d ˆJ duj,t

## 119 PDF p. 4: Abstract (048f23ed985cf3b0:p4:119:380918b946a5)
=

## 120 PDF p. 4: Abstract (048f23ed985cf3b0:p4:120:6acb239a5588)
H∑︂

## 121 PDF p. 4: Abstract (048f23ed985cf3b0:p4:121:5092f7f492e2)
τ=t+1

## 122 PDF p. 4: Abstract (048f23ed985cf3b0:p4:122:186605a2a458)
[︂ ∂ ˆJ

## 123 PDF p. 4: Abstract (048f23ed985cf3b0:p4:123:af4b4d01f1a6)
∂ ˆsj,τ

## 124 PDF p. 4: Abstract (048f23ed985cf3b0:p4:124:ed6eead0c386)
dˆsj,τ

## 125 PDF p. 4: Abstract (048f23ed985cf3b0:p4:125:28247b2ab0a7)
duj,t⏞ ⏟⏟ ⏞ own future +

## 126 PDF p. 4: Abstract (048f23ed985cf3b0:p4:126:e95141861fed)
∑︂

## 127 PDF p. 4: Abstract (048f23ed985cf3b0:p4:127:1849e53166ef)
i̸=j

## 128 PDF p. 4: Abstract (048f23ed985cf3b0:p4:128:ba5eb36055da)
∂ ˆJ

## 129 PDF p. 4: Abstract (048f23ed985cf3b0:p4:129:29b757f3103f)
∂ ˆsi,τ

## 130 PDF p. 4: Abstract (048f23ed985cf3b0:p4:130:fed5e97c1b56)
dˆsi,τ

## 131 PDF p. 4: Abstract (048f23ed985cf3b0:p4:131:c12dca0f0acb)
duj,t ⏞ ⏟⏟ ⏞ teammates’ futures ]︂ ,(4)

## 132 PDF p. 5: Abstract (048f23ed985cf3b0:p5:132:d935025cecca)
whered ˆsi,τ /duj,t is the total derivative through this loop,

## 133 PDF p. 5: Abstract (048f23ed985cf3b0:p5:133:414934d3a46c)
including the teammates’ policies’ responses, and∂ ˆJ /∂ˆsi,τ

## 134 PDF p. 5: Abstract (048f23ed985cf3b0:p5:134:3b89c623db50)
collects the reward, survival, and (atτ=H) critic terms of

## 135 PDF p. 5: Abstract (048f23ed985cf3b0:p5:135:b0189639014a)
(3) that read Agenti’s state; reward terms that depend on actions directly, such as smoothness penalties, add their direct derivative. The first term tells Agentjhow its own future changes theteamreward; the second term tells Agentjhow its action changes its teammates’ futures (what they perceive, how they are pushed, and how they respond) and, through them, the team reward. Each policy is updated with Adam,

## 136 PDF p. 5: Abstract (048f23ed985cf3b0:p5:136:0725acb1221b)
θ←θ+α∇ θ ˆJ, where the gradient sums the credits of its

## 137 PDF p. 5: Abstract (048f23ed985cf3b0:p5:137:37b1f19929df)
agents, each multiplied by the sensitivity of the action to the

## 138 PDF p. 5: Abstract (048f23ed985cf3b0:p5:138:75cb69aaae47)
parameters,∂π θ(oj,t)/∂θ:

## 139 PDF p. 5: Abstract (048f23ed985cf3b0:p5:139:0806bbed7f0f)
∇θ ˆJ=

## 140 PDF p. 5: Abstract (048f23ed985cf3b0:p5:140:48124ec6edb6)
N∑︂

## 141 PDF p. 5: Abstract (048f23ed985cf3b0:p5:141:b2783091a3e9)
j=1

## 142 PDF p. 5: Abstract (048f23ed985cf3b0:p5:142:8fdadc1a47e2)
H−1∑︂

## 143 PDF p. 5: Abstract (048f23ed985cf3b0:p5:143:0eb4f782edc9)
t=0

## 144 PDF p. 5: Abstract (048f23ed985cf3b0:p5:144:532465dc301c)
(︂ d ˆJ duj,t

## 145 PDF p. 5: Abstract (048f23ed985cf3b0:p5:145:07349e864fed)
)︂⊤ ∂πθ(oj,t)

## 146 PDF p. 5: Abstract (048f23ed985cf3b0:p5:146:2d7c65e1f71f)
∂θ .(5)

## 147 PDF p. 5: Abstract (048f23ed985cf3b0:p5:147:78de2a2df95f)
A policy that acts for only some agents sums over those agents. D. Differentiated versus estimated credit On-policy MARL, such as MAPPO [69] and IPPO [43], estimates the gradient in (5) from sampled returns by the likelihood ratio (LR) [63]. With stochastic policiesu i,t ∼

## 148 PDF p. 5: Abstract (048f23ed985cf3b0:p5:148:0e875ee53bb0)
πθ(· |oi,t), MAPPO’s LR estimate is, before PPO’s clipping,

## 149 PDF p. 5: Abstract (048f23ed985cf3b0:p5:149:07495fb508a7)
ˆgLR =

## 150 PDF p. 5: Abstract (048f23ed985cf3b0:p5:150:e95141861fed)
∑︂

## 151 PDF p. 5: Abstract (048f23ed985cf3b0:p5:151:e3b98a4da31a)
t

## 152 PDF p. 5: Abstract (048f23ed985cf3b0:p5:152:48124ec6edb6)
N∑︂

## 153 PDF p. 5: Abstract (048f23ed985cf3b0:p5:153:3762bf925b6f)
i=1

## 154 PDF p. 5: Abstract (048f23ed985cf3b0:p5:154:324964ce096a)
ˆAt ∇θ logπ θ(ui,t |o i,t).(6)

## 155 PDF p. 5: Abstract (048f23ed985cf3b0:p5:155:fa26c954b920)
Every agent contributes its own term, at its own observation and sampled action, but allNterms are weighted by one advantage ˆAt of the team return [44]. To see what this estimates for Agentj, let it explore around its mean action,

## 156 PDF p. 5: Abstract (048f23ed985cf3b0:p5:156:4618b2d30c40)
uj =μ θ(oj) +σεj with independentε j ∼ N(0, Im), wherem

## 157 PDF p. 5: Abstract (048f23ed985cf3b0:p5:157:5cd4f6d87915)
is the dimension of the actionu j, and letg j =dR/du j be the

## 158 PDF p. 5: Abstract (048f23ed985cf3b0:p5:158:1fddcaf33de3)
gradient of the sampled team returnRwith respect to Agent j’s action, i.e., its credit, which (4) computes in the model.

## 159 PDF p. 5: Abstract (048f23ed985cf3b0:p5:159:b503e13bd96f)
Letb(S) =E[R|S]be a state-dependent baseline [19]. To

## 160 PDF p. 5: Abstract (048f23ed985cf3b0:p5:160:6930ccc54d7a)
first order inσ, Agentj’s share of (6) then estimatesg j by

## 161 PDF p. 5: Abstract (048f23ed985cf3b0:p5:161:6b86b273ff34)
1

## 162 PDF p. 5: Abstract (048f23ed985cf3b0:p5:162:8d748acd3f75)
σ εj

## 163 PDF p. 5: Abstract (048f23ed985cf3b0:p5:163:e8c74ad49c17)
(︁ R−b(S) )︁

## 164 PDF p. 5: Abstract (048f23ed985cf3b0:p5:164:08675409effa)
=g j + (εjε⊤

## 165 PDF p. 5: Abstract (048f23ed985cf3b0:p5:165:c432ab63f932)
j −I)g j +ε j

## 166 PDF p. 5: Abstract (048f23ed985cf3b0:p5:166:6eebfc3d2bf0)
∑︁

## 167 PDF p. 5: Abstract (048f23ed985cf3b0:p5:167:38de5806aabd)
i̸=j ε⊤

## 168 PDF p. 5: Abstract (048f23ed985cf3b0:p5:168:cca63d64dc64)
i gi.(7) The estimate is unbiased, but noisy in two ways. Its middle term is the agent’s own exploration: the likelihood ratio sees only the sampled return, not its slope, so even a lone agent’s

## 169 PDF p. 5: Abstract (048f23ed985cf3b0:p5:169:596085aac8ad)
sample recoversg j with signal-to-noise1/ √m+ 1. Its last

## 170 PDF p. 5: Abstract (048f23ed985cf3b0:p5:170:a3b6659adecc)
term, the teammates’ exploration, adds variancem ∑︁

## 171 PDF p. 5: Abstract (048f23ed985cf3b0:p5:171:debb2ca66e58)
i̸=j ∥gi∥2

## 172 PDF p. 5: Abstract (048f23ed985cf3b0:p5:172:8d2c820f2fe3)
that no state-dependent baseline removes [26]: for a team

## 173 PDF p. 5: Abstract (048f23ed985cf3b0:p5:173:bdc15ab9fc33)
reward that averagesNcomparable agents,∥g j∥=O(1/N)

## 174 PDF p. 5: Abstract (048f23ed985cf3b0:p5:174:54c34e24eceb)
while that term isO(1/

## 175 PDF p. 5: Abstract (048f23ed985cf3b0:p5:175:4ba002bdd74e)
√

## 176 PDF p. 5: Abstract (048f23ed985cf3b0:p5:176:f3b0bd3ec23a)
N), so each sampled team step resolves an agent’s credit with signal-to-noiseO(1/

## 177 PDF p. 5: Abstract (048f23ed985cf3b0:p5:177:4ba002bdd74e)
√

## 178 PDF p. 5: Abstract (048f23ed985cf3b0:p5:178:0598df47246d)
N) (App. E). Eq. (4) computesg j itself, the infinitesimal version of Agentj’s difference reward [64] (how much the team return would change if Agentjalone acted differently), for allN agents in one backward pass and free of both noise terms at anyN; its error is the model’s error instead, a bias that MA- BPTT keeps in check with a smooth model, bounded horizons, and refits on the policies’ own data. E. Training loop Training alternates three phases, in rounds or as concurrent

## 179 PDF p. 5: Abstract (048f23ed985cf3b0:p5:179:9c3944288cd8)
processes (Algorithm 1) [21, 29, 50]: the policies, with explo-

## 180 PDF p. 5: Abstract (048f23ed985cf3b0:p5:180:c1ff5e8a9bdf)
ration noise, collect simulator data into a bufferB; the model is fit toB; and the policies are improved by (5) on rollouts imagined from start states inB. The simulator thus only supplies data for the model and start states for imagination. Refitting the model on the policies’ own data and the critic are optional; we use them only where a task needs them (Sec. IV). The policies are trained from scratch with the team reward, with no imitation, rule-based initialization, or per- agent shaping. IV. RESULTS We evaluate MA-BPTT on three multi-agent humanoid tasks: FORMATION, in which 2,000 agents go to target lo- cations that spell text (Sec. IV-A); COUNTERFLOW, with 60 agents passing each other through one opening in full-body contact (Sec. IV-B); and FOOTBALL, in which 13 American- football defenders, each with its own separate policy, find their roles (Sec. IV-C); Sec. IV-D ablates differentiated credit and the gradients between agents. In all three tasks, the team’s agents are Unitree G1 humanoids, each simulated with all 29 actuated joints in MuJoCo [53]; their policies are decentralized, without communication, and trained from the team reward alone (one MAPPO baseline in Sec. IV-A also receives a per-agent reward). The baseline is MAPPO [69], the standard model-free baseline for cooperative MARL, with a centralized critic of the team state, the same simulator, observations, and reward, and as much or more training on the same GPU, an RTX 4090 in FORMATIONand an RTX 5090

## 181 PDF p. 5: Abstract (048f23ed985cf3b0:p5:181:4dcda6dbd384)
in the other tasks (App. B gives the settings, budgets, and hardware). Further baselines, including IPPO and MADDPG, are in App. C. Every result is measured in simulation, not in the imagination of the world model. A. Formation at scale: 2,000 humanoids 1) Task and Metric:2,000 agents start in rows above and below a two-line text and must fill its 2,000 target points, one per agent, within 150 s (App. F). Each agent walks with our pretrained locomotion controller, which steers around nearby agents (App. A), so training simulates the agents without contact between them; every test runs them in full-body contact, where an agent that falls stays down as an obstacle to the others. Although the task runs in simulation, each agent perceives only what its own sensors can: its nearest target points and neighbouring agents within 10 m (App. F); no agent receives a target assignment. The team reward is the per-step decrease of two distances between the agents and the text, the Chamfer distance [4] and an optimal-transport distance, minus hazard and smoothness penalties. The optimal-transport term asks for a theatre-like filling and enters only the reward, never an agent’s observations; without it, MA-BPTT still forms the text (App. F). The metric iscoverage, the fraction of target points with an agent within 0.3 m at the end of the test.

## 182 PDF p. 6: Abstract (048f23ed985cf3b0:p6:182:9d394f013d60)
0 0.5 1 1.5 2

## 183 PDF p. 6: Abstract (048f23ed985cf3b0:p6:183:fefd2e6418e1)
training wall-clock (h) 25 50 75 100coverage (%) 93% 14% 1% 2k 4k 8k agents stepped in parallel 100k 200k 500k 1M 2M agent-steps / s 7.7× 10.1×

## 184 PDF p. 6: Abstract (048f23ed985cf3b0:p6:184:80e6e578f521)
0 25 50 75 100

## 185 PDF p. 6: Abstract (048f23ed985cf3b0:p6:185:a2a1d22ccd48)
coverage (%)

## 186 PDF p. 6: Abstract (048f23ed985cf3b0:p6:186:7e20f6e70a91)
rows ±0.5 m

## 187 PDF p. 6: Abstract (048f23ed985cf3b0:p6:187:d0d736521631)
rows ±1 m

## 188 PDF p. 6: Abstract (048f23ed985cf3b0:p6:188:ff99f1fc43de)
rows ±2 m

## 189 PDF p. 6: Abstract (048f23ed985cf3b0:p6:189:03981cc1616b)
ring (unseen) GO BEARS 1k → SWARM|DREAM 2k 94% 94% 94% 91% 83% start layout trained 94% each text 150 s, no retraining (a) Coverage during training (b) Steps per second, RTX 4090 (c) Generalization (d) One policy, three texts start rows (zoomed out) SUPER|MIMIC 94% WORLD|MODEL 95% MULTI|AGENT 95% Fig. 3.FORMATIONwith 2,000 agents.(a) Coverage during training, each snapshot evaluated on a full episode in the training simulator; the value at the end of each curve is the final test (mean and range over three seeds). (b) Agent-steps per second on one RTX 4090: one world-model dynamics step against one simulator physics step (MuJoCo Warp, no contact), as in [29]. (c) Without retraining: perturbed and unseen starts, and policies trained on GO BEARS

## 190 PDF p. 6: Abstract (048f23ed985cf3b0:p6:190:6ed23725e0e1)
with 1,000 agents spelling SW ARM|DREAM with 2,000 (mean and range over three seeds). (d) One policy forms three texts in a row, 150 s each, each drawn

## 191 PDF p. 6: Abstract (048f23ed985cf3b0:p6:191:bf6fe5652d50)
a little smaller than the one before; amber: agents that started above the text, teal: below it. 2) Methods and Baselines:Because the agents do not touch in training, the pretrained one-agent world model is already accurate for this task: MA-BPTT keeps it frozen and trains without simulator data, except for 1 s of simulation that gives the agents a standing start with filled sensor histories. From

## 192 PDF p. 6: Abstract (048f23ed985cf3b0:p6:192:6a2f2f2d1ef1)
there it imagines whole episodes in pieces ofH= 5policy

## 193 PDF p. 6: Abstract (048f23ed985cf3b0:p6:193:bf42508c49d8)
steps (0.5 s), one piece per update, carrying each imagined episode across updates. The team reward is a dense per-step progress term, so the 5-step imagined return already points each agent toward the text, and no critic is needed (Sec. III-C). MAPPO uses our policy network as its actor and a cen- tralized critic that sees a grid map of the whole arena at 0.5 m resolution, with all agents and targets; it has the same observations and team reward. To make its simulation fast, each agent is simulated in its own MuJoCo Warp world, all in parallel on the GPU, and the agents’ views of one another are computed across these worlds; without contact between agents, this equals one world with all 2,000. MAPPO learns nothing with the team reward (below), so we also give it a privileged per-agentreward: the team reward split into each agent’s own terms (the shared Chamfer term plus its own optimal-transport, hazard, and smoothness terms). This is a hand-designed credit assignment that MA-BPTT does not need: for MA-BPTT, both rewards give the same gradient up to scale. Every method gets 2 h of training, with three seeds. 3) Results:MA-BPTT reaches a final coverage of 93% (93%–94% across seeds), and its training curves pass 90% after 30–40 min (Fig. 3a). With the same team reward, MAPPO reaches 1%. With the per-agent reward, MAPPO walks to the text but stalls at 14%. As discussed in Sec. III-D, MAPPO must estimate each agent’s credit from a return that also carries

## 194 PDF p. 6: Abstract (048f23ed985cf3b0:p6:194:638b81927528)
the exploration of the other 1,999 agents, while MA-BPTT computes it, so MA-BPTT’s agents keep moving until they stand on a target, a median 5 mm away, where MAPPO’s agents with the per-agent reward stall 0.60 m short. Every step MA-BPTT’s policy learns from is imagined: its update, backward pass included, processes 348 k agent-steps per second, 2.9×MAPPO’s 120 k on one RTX 4090, and the world model steps up to 10.1×more agents per second than a simulator without contact (Fig. 3b). Because each policy reads only local views, it transfers without retraining to perturbed and unseen starts (94% and 91% coverage) and to three texts in a row, and policies trained on GO BEARS with 1,000 agents spell SW ARM|DREAM with 2,000 (83%; Fig. 3c, d). B. Counterflow through an opening: full-body contact 1) Task and Metric:Two groups of 30 agents start on opposite sides of a long wall with a single 1.6 m opening and must swap sides, in full rigid-body contact; agents that fall stay down and block the way. The controller of FORMATION steers each agent around its neighbours, but in the opening the agents still push one another. Each agent perceives only range rays and its nearest neighbours within 6 m (App. G); the second group sees the scene rotated by180 ◦, so both groups run one policy. The team reward is each agent’s progress through the opening, a decaying bonus for passing, and fall and smoothness penalties, with no penalty for contact. A test

## 195 PDF p. 6: Abstract (048f23ed985cf3b0:p6:195:1b2c43cd4c8e)
world is completed within a time limit, 45 s or 60 s, if all 60

## 196 PDF p. 7: Abstract (048f23ed985cf3b0:p7:196:58987f3cbc81)
0 25 50 75

## 197 PDF p. 7: Abstract (048f23ed985cf3b0:p7:197:23fb4631f65d)
50 75 100worlds completed (%) 84% MA-BPTT 4 h 68% MA-BPTT 2 h 0% MAPPO 2 h, 8 h 2 m

## 198 PDF p. 7: Abstract (048f23ed985cf3b0:p7:198:1eed8a07b4c3)
0 20 40 60 80

## 199 PDF p. 7: Abstract (048f23ed985cf3b0:p7:199:292c1e47c626)
MA-BPTT 4 h yield (assigned turns) MA-BPTT 2 h MAPPO 8 h keep side lanes MAPPO 4 h rush 34.0 s 36.2 s 38.8 s 54.7 s 62.1 s 63.2 s 63.3 s 76.7 s

## 200 PDF p. 7: Abstract (048f23ed985cf3b0:p7:200:80e6e578f521)
0 25 50 75 100

## 201 PDF p. 7: Abstract (048f23ed985cf3b0:p7:201:331b8d3d0c55)
0.5 1.0 1.5 2.0throughput (agents/s) MA-BPTT 4 h MAPPO 8 h MAPPO 2 h rules MA-BPTT all 60 through, 35.0 s MAPPO 49/60 through at 60 s (b) Paths after 2 h of training 20 s3 s(a) Completion time (c) Two-way traffic (d) 50 vs 50, zero-shot median completion time (s) crossings met by an opposite one within 1 s (%) time limit (s)

## 202 PDF p. 7: Abstract (048f23ed985cf3b0:p7:202:6cabbc57f93e)
Fig. 4.COUNTERFLOW: 30 vs. 30 agents through a 1.6 m opening with full-body contact; hours are hours of training. (a) Median completion time

## 203 PDF p. 7: Abstract (048f23ed985cf3b0:p7:203:30c0a6607063)
of the completed test worlds (5 seeds×17 per learned row). (b) Paths in one unseen test world (darker is later; teal, amber: the two groups). (c) Two-way

## 204 PDF p. 7: Abstract (048f23ed985cf3b0:p7:204:1bcb3e186c76)
traffic against throughput, one marker per recorded world. (d) The 30 vs. 30 policies applied unchanged to 50 vs. 50 (5 seeds×10 worlds; dotted: 75 s).

## 205 PDF p. 7: Abstract (048f23ed985cf3b0:p7:205:a81fa936d6ea)
agents are 0.5 m past the wall by then; thecompletion timeis when the last one gets there. 2) Methods and Baselines:Because the agents push each other, the world model must also predict contact: a contact branch (8) reads the agent’s contact geometry, a point cloud of the neighbours’ bodies and the wall. Contact is harder to predict than walking, and a policy optimized through the model learns to exploit its errors, so MA-BPTT runs the concurrent loop of Sec. III-E: the contact branch, first fit on episodes of hand-written rules, is refit online on the team’s own data while the single-agent model stays frozen. Because the bonus for passing lies beyond the 1 s imagined horizon, the policy also learns with a scene critic, a CNN over a 0.5 m map of the imagined team; when the policy update alone trains for 2 h in the frozen initial model, the critic raises the test worlds completed within 45 s from none to 17 of 24 (App. G). MAPPO uses the same observations, team reward, map critic, and simulator (App. G); four hand-written rules serve as references: rush the opening, rush keeping to one side, single- file lanes, and a yield rule in which one group waits for the other. With this much contact, CPU simulation is the faster choice, so every run gets one RTX 5090 and the same five CPU cores (App. B). We evaluate MA-BPTT after 2 h and 4 h

## 206 PDF p. 7: Abstract (048f23ed985cf3b0:p7:206:de4c5ac7767f)
of training and MAPPO after 2, 4, and 8 h, 5 seeds each.

## 207 PDF p. 7: Abstract (048f23ed985cf3b0:p7:207:a2c183ded6ab)
3) Results:After 4 h of training, MA-BPTT gets all 60 agents through within 45 s in 93% of the 85 test worlds. Over the completed worlds, its median completion time is 34.0 s, faster than MAPPO after 8 h (54.7 s) and faster than every hand-written rule (Fig. 4a). This includes a yield rule that is told which group goes first, information no agent observes. After 2 h, MA-BPTT completes 73% of the test worlds within 45 s; MAPPO, even after 8 h of training, and every rule without assigned roles complete none, and the yield rule all. On the same GPU, MA-BPTT’s imagined update processes 6.7×MAPPO’s simulated agent-steps per second (Fig. 8), so two hours of imagination beat eight hours of simulation.

## 208 PDF p. 7: Abstract (048f23ed985cf3b0:p7:208:ab994d90d03a)
The 30 vs. 30 policies also apply unchanged to 50 vs. 50 agents

## 209 PDF p. 7: Abstract (048f23ed985cf3b0:p7:209:845cbd888fee)
(Fig. 4d): within 75 s, MA-BPTT gets all 100 through in 84% of the larger worlds after 4 h of training, and MAPPO in none even after 8 h. Emergence of cooperation.MA-BPTT gets there with a team strategy that nobody wrote down (Fig. 4b, c). Agents that cannot enter yet do not stand in line: they circulate beside the opening on their own side, a rotating queue that feeds the opening (Fig. 4b). The queues feed one of two opening protocols (Fig. 4c): in four of the five seeds each group keeps to its own half of the opening, so two single-file lanes cross in opposite directions at once; in the fifth the groups share one lane and take turns in blocks, a yield rule learned without assigned turns (the two leftmost MA-BPTT markers in Fig. 4c, beside the yield rule). Through either protocol the opening passes 1.95 agents per second after 4 h of training, more than any hand-written rule (Fig. 4c). MAPPO’s agents crowd the opening after 2 h of training (Fig. 4b); after 8 h they form lanes too, but their queues barely rotate and the opening passes only 1.18 agents per second (Fig. 4c). Nothing in the reward,

## 210 PDF p. 8: Abstract (048f23ed985cf3b0:p8:210:5313282b4d6d)
1 2 34 5 2.8 s after the start of the play 1 dives at the carrier, in order ball carrier defender's path, by position faded: poses at the start, 1.8 s

## 211 PDF p. 8: Abstract (048f23ed985cf3b0:p8:211:af230e73f432)
0 2 4 6 0 2 4 6 −1 0 1 −1 0 1 2

## 212 PDF p. 8: Abstract (048f23ed985cf3b0:p8:212:689bc8ff4442)
DL LB CB NB S per player, per 100 plays metres in the first 3 s interceptions tackles made moves up moves out (a) Per player and position, 13 vs. 13 (b) One play of MA-BPTT's defence against a run MAPPOMA-BPTT Fig. 5.FOOTBALL: each defender has its own separately trained policy.(a) Per player, by position (error bars: s.e.); movement in the first 3 s: up is toward the line of scrimmage, out toward the nearer sideline. (b) A 13 vs. 13 play; other offence players blurred. DL: linemen; LB: linebackers; CB: corners; NB: nickelbacks; S: safeties. observation, or architecture mentions lanes, sides, turns, or queues. Making room at the opening pays off for the agents behind, not for the agent that steps aside, so the strategy is rewarded only through each agent’s effect on its teammates (Sec. III-D), which MA-BPTT differentiates; cutting these gradients loses it (Sec. IV-D). C. Football defence: heterogeneous roles 1) Task and Metric:Thirteen learned defenders face a 13- player American-football offence that runs eight plays (six passes, two runs) of at most 8.9 s; its quarterback reads the defence, and the ball carrier runs for the goal line 15 m away (7 vs. 7 in App. H). Every defender is a simulated G1 with three learned skills, running, a jump-catch at the ball, and a dive-tackle at the carrier (App. I), and sees the whole field; every 0.1 s its policy chooses a velocity, a facing, and whether to trigger the catch or the tackle. Every defenderihas its own

## 213 PDF p. 8: Abstract (048f23ed985cf3b0:p8:213:fe0ba30d965f)
separate policyπ θi, with no shared parameters and no role

## 214 PDF p. 8: Abstract (048f23ed985cf3b0:p8:214:5ed1da13c928)
index. The team reward is−1/5per metre the offence gains, +3per interception,+0.5per breakup, and−3per touchdown (App. H). Both learners train in a faster game in which the offence players are not physically simulated; every test play is infull physical contact, with all players G1s in one MuJoCo world. The metric is the ground the offence gains per play (lower is better) over 1,024 test plays per seed. 2) Methods and Baselines:The policy selects skills, so

## 215 PDF p. 8: Abstract (048f23ed985cf3b0:p8:215:54ba97ebfda7)
fω is one model per skill, shared by all defenders (Remark

## 216 PDF p. 8: Abstract (048f23ed985cf3b0:p8:216:c40d2f337385)
0 50 100 150

## 217 PDF p. 8: Abstract (048f23ed985cf3b0:p8:217:aec5cd7fd7c4)
test time (s) 0.1 1 10distance to target (m)

## 218 PDF p. 8: Abstract (048f23ed985cf3b0:p8:218:80e6e578f521)
0 25 50 75 100

## 219 PDF p. 8: Abstract (048f23ed985cf3b0:p8:219:7e16061c3bb9)
crossing time (s) (a) FORMATION (b) COUNTERFLOW Fig. 6.Differentiated or estimated credit in the same world model. Three seeds per method, 2 h of training. (a) FORMATION: mean distance to the nearest target (line: seed mean; band: range). (b) COUNTERFLOW: mean crossing time, 100 s if not through (dots: worlds; bars: seed means). in Sec. III-B): a whole-body model of running, in place of

## 220 PDF p. 8: Abstract (048f23ed985cf3b0:p8:220:038fa93ff1b7)
the controllerκ φ, and outcome models that predict what a

## 221 PDF p. 8: Abstract (048f23ed985cf3b0:p8:221:b1831b642987)
triggered catch or tackle achieves from the geometry at the trigger. The rest of the play follows the rules of the game, which MA-BPTT executes differentiably, with triggers and outcomes as probabilities. The catch and tackle models are refit on each new batch of simulator plays, and a critic extends each update’s 1–2 s horizon (App. H). MAPPO trains one actor and one critic per defender in the same training game. Its actors see exactly what MA- BPTT’s policies see; to match what MA-BPTT knows about the offence in training through the game’s rules, its critics also see the full field state, including the receiver the quarterback means to throw to. At both team sizes we train 5 seeds of each method (App. B). 3) Results:With 13 defenders and 13 policies, MA-BPTT’s defence concedes 2.68 m per play and MAPPO’s 8.19 m, and every seed of MA-BPTT concedes less ground than MAPPO’s best (at most 3.24 m against at least 7.51 m). Defenders trained with MA-BPTT allow touchdowns on 3.7% of plays, against 15.7% for MAPPO (Table VI). A run of MA-BPTT trains in 1.9 h against MAPPO’s 6.8 h; its imagined update processes 6.7×MAPPO’s simulated defender-steps per second. Emergence of roles.No defender is told its role, yet the defence splits the work (Fig. 5a). The corners make most interceptions in both defences. When the running back carries the ball, MA-BPTT’s linemen dive at him first (80% of these carriers, MAPPO’s 43%). Both of MA-BPTT’s safeties move

## 222 PDF p. 8: Abstract (048f23ed985cf3b0:p8:222:6e65299efc99)
up toward the line and out toward their sidelines after the start of the play; MAPPO’s move far less (App. H). Fig. 5b shows one running play: three linemen dive first, and an outside linebacker and a nickelback close in from the side. As discussed in Sec. III-D, MA-BPTT gives each of the separate policies the gradient of the one shared return with respect to its own moves; because each defender has its own network, the defenders naturally learn to divide the work. D. Ablations To verify what the results depend on, we ablate two prop- erties of the credit in (4), one at a time: it is computed by differentiation rather than estimated, and it reaches each agent through its teammates’ futures as well as its own.

## 223 PDF p. 9: Abstract (048f23ed985cf3b0:p9:223:0bc8da5c468e)
TABLE I COUNTERFLOW WITH THE GRADIENTS BETWEEN AGENTS CUT:WORLDS COMPLETED AND MEDIAN COMPLETION TIME(RANGE OVER SEEDS). 2 h 4 h

## 224 PDF p. 9: Abstract (048f23ed985cf3b0:p9:224:1682ff76cf2c)
Variant 45 s 60 s 45 s 60 s median (s)

## 225 PDF p. 9: Abstract (048f23ed985cf3b0:p9:225:d2f4ac9361aa)
MA-BPTT, same three seeds 40/51 43/51 48/51 48/51 33.8–34.7

## 226 PDF p. 9: Abstract (048f23ed985cf3b0:p9:226:ff2bbbf532ed)
gradients between agents cut 0/51 32/51 0/51 46/51 53.8–56.5

## 227 PDF p. 9: Abstract (048f23ed985cf3b0:p9:227:c32aab2817cb)
Differentiated credit.Likelihood-ratio learners estimate the same credit from sampled returns (7). To remove only the differentiation, MAPPO-WM trains with MAPPO [69] on rollouts of the same frozen world model as MA-BPTT. It has the same policy network, observations, team reward, and starting states, and the critic described in App. C. It estimates each agent’s credit by the likelihood ratio, as in (7), from the returns of the same model’s rollouts. Both learners train only in the frozen model, without simulator data or model refits, so in COUNTERFLOW, MA-BPTT is weaker here than with its full loop in Sec. IV-B. In FORMATION, MAPPO-WM’s agents end 12–24 m from their nearest targets, about as far as they started (19.3 m), and cover 1–4% of them, while MA-BPTT’s end within 0.16 m and cover 91– 96% (Fig. 6a). In COUNTERFLOW, MAPPO-WM completes none of the 24 test worlds within 60 s, much as MAPPO after 2 h in the simulator, while MA-BPTT’s agents cross in 22– 27 s on average (Fig. 6b). MAPPO-WM processes 1.5×more imagined steps per second than MA-BPTT in that model, so the gap is not a lack of imagined data. Gradients between agents.To test whether the strategy needs the gradients between agents, we cut every gradient path from one agent’s action to its teammates inside MA- BPTT’s COUNTERFLOWloop while every forward value stays the same, so each agent’s credit comes only from its own future and its own value (App. C).

## 228 PDF p. 9: Abstract (048f23ed985cf3b0:p9:228:31178a3bb7dd)
The cut loses the strategy (Table I): no test world of any seed is completed within 45 s, even at matched updates (App. C), and the median completion time stays at 54–57 s against 34 s. V. CONCLUSION We presented MA-BPTT, which composes a learned, dif- ferentiable world model of one agent into a model of a team of any size and trains the agents’ policies by backpropagation through time in that model. The team practises in imagination instead of the simulator, and each agent’s credit is computed by differentiating the team’s return through its own and its teammates’ imagined futures, instead of estimated from sam- ples. In three tasks that strain model-free MARL in different ways, 2,000 agents spelling text, 60 agents passing through one opening in full-body contact, and up to 13 American- football defenders, each with its own separate policy, MA- BPTT learns from one team reward and outperforms its model- free baseline in less training time. In the same world model, a likelihood-ratio update falls far behind in FORMATIONand COUNTERFLOW, and in COUNTERFLOWcutting the gradients between agents loses the team’s strategy. Limitations.All results are in simulation: our teams of 14 to 2,000 humanoids are larger than most labs can gather, so physical tests remain a challenge. Dense contact with other agents, balls, and objects makes a good world model hard to learn, while a simulator handles it by construction; COUNTERFLOW, for example, would be much harder with

## 229 PDF p. 9: Abstract (048f23ed985cf3b0:p9:229:ec412df628f0)
many more agents or a controller that avoids other agents less well.
