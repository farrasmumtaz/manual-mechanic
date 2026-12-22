# Can Multi-Agent Systems Synthesize Knowledge through Discussions? Analyzing Argumentative Reasoning in Distributed Knowledge Settings

Authors: Jana Grimm; Michael A. Hedderich; Barbara Plank
Source: https://manualmechanic.invalid/local-source/216b7a4aee263d849ba96a66ba2dd7ebce049a6e7bdc049c65877e330f0d0de7
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (216b7a4aee263d84:p1:1:5140e935d1e9)
Abstract Language model-based multi-agent systems (MAS) have recently demonstrated perfor- mance gains over single-agent systems on knowledge-intensive tasks. However, current evaluations mostly assess MAS in settings that do not require knowledge synthesis, as each agent has complete knowledge to solve a task. We aim to bridge the gap of knowledge syn- thesis evaluation by proposing communication games, where agents must distinguish and re- late their individual knowledge. Our approach realizes communication games by prompt-level discussions between agents. The results indi- cate that MAS with distributed knowledge do not consistently reach the performance of sin- gle agents holding complete knowledge. We investigate how deliberative discussions affect decision-making and hypothesize three factors to play a role: general argumentative reasoning, exploration of diverse solutions, and answer correctness. A manual analysis of the generated conversations shows that MAS already seem to use deliberative processes to some degree, by exchanging individual information, arguments, and potential solutions. To test our hypothe- sis, we systematically forward subsets of the conversation (e.g., arguments for correct solu- tions). The results under these manipulations suggest that only oracle information can help recover performance gains over single agents, while general argumentative reasoning and ex- ploration only slightly affect the performance. 1 Introduction

## 2 PDF p. 1: Abstract (216b7a4aee263d84:p1:2:662025f2d6bc)
Recent experiments on knowledge-intensive tasks demonstrate performance gains of language model- based multi-agent systems (MAS) over single agents when engaging in discussions (Du et al., 2024; Kaesberg et al., 2025; Shen et al., 2025). A commonly mentioned benefit of discussions is that agents can share diverse knowledge to improve decision-making (Tseng et al., 2024; Li et al., 2024; Ki et al., 2025; Chen et al., 2026a). However, in Book A A:Book A is a science fiction novel with a satirical view on the topic. Book B A:Book B does not contain science fiction components such as Book A. Book C A:Book C is a science fiction novel such as Book A. Thus, the book with a different genre isB. Task: Given three books, retrieve the book that is in a different genre than the other two.

## 3 PDF p. 1: Abstract (216b7a4aee263d84:p1:3:e00c3e6f37a9)
Figure 1:Illustration of a distributed knowledge set-

## 4 PDF p. 1: Abstract (216b7a4aee263d84:p1:4:ee698f31c907)
ting.In the example above, the agents are required to differentiate books based on their genres. In distributed knowledge settings, each agent holds a subset of the knowledge needed to solve the task (here: one book per agent). The discussion can be used to synthesize dispersed knowledge. most studies, the individual agents may have the complete knowledge to solve the task before in- teracting with other agents, which we refer to as complete knowledge settings.1 These settings can be distinguished fromdistributed knowledge set- tings, in which agents hold individual information that must be combined through discussions to solve a task, e.g., when collaboratively solving a task un- der restricted access to tools (Fig. 1, Li et al., 2026a; Chen et al., 2026b; Fagin et al., 1996; Xuan and Lesser, 2002; Arima, 2021; Shapira et al., 2026). MAS with distributed knowledge are required to performknowledge synthesis, which we refer to as the process of sharing and connecting dispersed knowledge into a coherent whole that is more than the sum of its parts (Sunstein, 2006; Xuan and Lesser, 2002; Dankulov et al., 2015). We aim to bridge the knowledge-synthesis gap of MAS evaluation in distributed knowledge set- 1Complete knowledge settings are illustrated in Fig. 5 in the Appendix. arXiv:2612.30367v1 [cs.MA] 18 Dec 2026

## 5 PDF p. 2: Abstract (216b7a4aee263d84:p2:5:c395eea86165)
tings by introducing two variants of a communi- cation game. Current communication games with distributed knowledge are not designed to study knowledge synthesis, e.g., Hanabi (Bard et al., 2020) evaluates Theory-of-Mind reasoning (Zhang et al., 2012). Thus, we propose two new commu- nication games, where each agent receives parts of the information needed to solve the tasks. The goal of the games is to collect and then connect or distinguish the distributed information pieces. In particular, we aim to answer the following ques- tion: RQ1: Can MAS synthesize distributed knowl- edge? To study RQ1, we implement a discussion between LMs through which they could solve the game via sequential prompting. Our results show that distributed knowledge can lead to a decrease in performance compared to a single agent with com- plete knowledge, highlighting the importance of studying MAS not only in complete but also in distributed knowledge settings. To better understand the performance decrease in distributed knowledge settings, we turn to the so- cial science theory ofdeliberation, which proposes that group members with the correct solution can convince others with arguments (Habermas, 1999; Sunstein, 2006; Chen et al., 2024). This form of deliberative decision-making could aid recovering performance gains, especially as we observe errors made under incomplete information, during a man- ual analysis of the generated conversations. Thus, we investigate the following question:

## 6 PDF p. 2: Abstract (216b7a4aee263d84:p2:6:961215a2ccc6)
RQ2: What kind of argumentative reasoning im- pacts multi-agent decisions? In particular, we examine how the factorsgeneral argumentative reasoning(F1),exploration(F2), andcorrectness(F3) affect deliberative decision- making. To test this, we systematically manipu- late the conversation history, e.g., by forwarding only arguments for gold label predictions. Our findings suggest that the evaluated MAS recover performance gains over single agents with com- plete knowledge only in an oracle setting (F3). In contrast, predictions are less affected by general argumentative reasoning or exploration. This is surprising, as the generated conversations could be perceived as deliberative decision-making, as a manual conversation analysis shows that MAS exchange arguments. However, the minimal effect of argumentative reasoning on the intermediate and final predictions suggests that deliberation could remain merely on the surface-level.2 2 Related Work

## 7 PDF p. 2: 2.1 Multi-Agent Systems (216b7a4aee263d84:p2:7:1f3ac8657bad)
2.1 Multi-Agent Systems Chen et al. (2026a) separate the field of MAS into multi-agent reinforcement learning (MARL) and LM-based MAS. One benefit of LMs is that they are highly generalizable, which makes LM-based MAS more adaptable than MARL to various en- vironments, tasks, and agents without any further training (Agashe et al., 2025; Chen et al., 2026a). Thus, LM-based MAS are becoming increasingly important, being incorporated into various applica- tions, such as autonomous driving (Wu et al., 2025), ethical decision-making (Feng et al., 2024; Kesh- mirian et al., 2025), and tool execution (Shapira et al., 2026). In addition, coordination via natural language enables the integration of humans into the decision-making process (Chen et al., 2026a). LM-based MAS can be designed in various ways, using different model mixtures, communication topologies, or final answer aggregators, such as final answer agents or statistical measures (Becker et al., 2025; Wang et al., 2025; Shen et al., 2025; Ki et al., 2025; Du et al., 2024, i.a.).

## 8 PDF p. 2: 2.2 Knowledge Synthesis (216b7a4aee263d84:p2:8:4043bdb3bc36)
2.2 Knowledge Synthesis Games are widely adopted as a method to em- pirically evaluate distributed MAS (Agashe et al.,

## 9 PDF p. 2: 2.2 Knowledge Synthesis (216b7a4aee263d84:p2:9:907e205f30e2)
2025; Riedl, 2026; Lan et al., 2024; Xu et al., 2023).

## 10 PDF p. 2: 2.2 Knowledge Synthesis (216b7a4aee263d84:p2:10:1b48f58e51f1)
However, the capabilities studied depend heavily on the game setup, e.g., Hanabi (Bard et al., 2020) evaluates Theory-of-Mind reasoning (Zhang et al., 2012). In some cases, these games require that none or only partial information is exchanged (Bard et al., 2020; Riedl, 2026; Agashe et al., 2025; Xu et al., 2023; Lan et al., 2024). Evaluation studies oninformation asymmetry also incorporate agents with diverse knowledge (Li et al., 2026a). However, while some works ana- lyze whether distributed information is shared, they neglect whether shared information is connected correctly (Li et al., 2026a; Feng et al., 2024). In ad- dition, some information asymmetry benchmarks introduce misleading shared information, making it unclear whether failures stem from misleading 2Code and data are published on https://github.com/mainlp/CollaborationLearning.

## 11 PDF p. 3: 2.2 Knowledge Synthesis (216b7a4aee263d84:p3:11:9acf2cd476de)
information or a lack of knowledge synthesis capa- bilities (Li et al., 2026b; Chen et al., 2026b). Shapira et al. (2026) report a study explicitly designed to measure knowledge transfer in MAS. In a case study, they demonstrate a positive exam- ple of how two agents in different environments with varying skills can use discussions to collabora- tively share knowledge and transfer it across their distributed environments. However, the design as a case study limits the scope to a single example, making the findings not generalizable. Most sim- ilar to our study, Zhang et al. (2026) introduce Silo-Bench, a benchmark with distributed coding tasks for the evaluation of knowledge synthesis.

## 12 PDF p. 3: 2.3 Conversation Analysis (216b7a4aee263d84:p3:12:c1cd6eeed336)
2.3 Conversation Analysis Several studies suggest that the content of MAS conversations may affect performance on reasoning tasks across the factors of general reasoning, solu- tion exploration, and prediction correctness (Kaes- berg et al., 2025; Shen et al., 2025; Weng et al., 2025; Du et al., 2024). For example, Du et al. (2024) show that removing reasoning tokens from the conversation can lead to a performance loss; Kaesberg et al. (2025) that critical reflection can en- hance output diversity; and Weng et al. (2025) that sharing a higher amount of correct hypotheses, i.e., intermediate predictions, can improve the perfor- mance. In addition to that, Chen et al. (2024) show that single-agent performance can decrease under incomplete information when basing predictions on incorrect information. However, a principled in- vestigation of the effects of general argumentative reasoning, exploration, and (oracle) correctness with distributed knowledge is still lacking. Similar to our approach, Lan et al. (2024) and Xu et al. (2023) manually analyze the conversation in communication games. However, as their focus lies in inter-agent dynamics, they identify which agent roles (e.g., leadership) emerge through the discussion, rather than which types of arguments are exchanged for knowledge synthesis. 3 Methodology

## 13 PDF p. 3: 3.1 Distributed Knowledge Setting (216b7a4aee263d84:p3:13:2b68e3bca740)
3.1 Distributed Knowledge Setting Criteria for knowledge synthesis evaluation We argue that the following criteria should be met to enable theevaluation of knowledge synthesisin distributed knowledge settings: (C1) Individual information: Each agent holds some unique information that is not known to the other agents before interacting, ensuring that the agents hold dispersed knowledge. (C2) Explicit boundaries: The individual infor- mation of one agent is distinguishable from that of other agents. This criterion allows to define clear knowledge boundaries. (C3) Related information: The information pieces are explicitly connected to each other. This enables measuring synthesis capabilities, going be- yond simply collecting information. Communication gamesBased on the defined criteria, we design two communication games in which agents receive unique information pieces (C1). Only the provided information pieces are distributed among agents, due to a self-play setup, i.e., all agents hold the same parametric knowledge (C2). All information pieces are connected in a predetermined way. This connection needs to be identified to win the game (C3). The goal of our first game,BookDiff, based on data from the CMU Book Summary Dataset (Bam- man and Smith, 2013), is to measure whether agents can differentiate distributed information pieces. In the game, we randomly assign one book title and its corresponding summary to each agent (C1&C2) and require them to identify the book in

## 14 PDF p. 3: 3.1 Distributed Knowledge Setting (216b7a4aee263d84:p3:14:fee4f59aa918)
the opposite genre (C3). For pre-processing, we map each book instance to two other instances: one of the same genre and one of a different genre. For our experiments, we select 1k samples from the created mappings as information sets. The second game,StoryCon, evaluates whether agents can make causal and temporal connections between distributed information pieces. Each agent receives one random sentence of a short story (C1&C2). The goal is to reconstruct the origi- nal order of sentences in the story (C3). We base this game on 1k samples from the ROCStories cor- pus (Mostafazadeh et al., 2016), which consists of crowdsourced short commonsense stories written by humans. Each story spans five sentences.3

## 15 PDF p. 3: 3.2 Multi-Agent System (216b7a4aee263d84:p3:15:af4701999cf9)
3.2 Multi-Agent System In this section, we describe the MAS setups. Fol- lowing Becker et al. (2025), we consider three main components of MAS: the incorporated agents, the discussion paradigm, and the decision protocol. 3In Appendix B, we show example instances for both data sources, describe the datasets and pre-processing method in detail, and analyze human performance on both tasks.

## 16 PDF p. 4: 3.2 Multi-Agent System (216b7a4aee263d84:p4:16:db68d33520fc)
AgentWe follow Wang et al.’s (2025) descrip- tion of agents by defining each agentAt at timestep t of a conversationC by its language model (baset), assigned role (rolet), and interaction history (statet). We define the state of the current conversation as a concatenation concat(C0, ..., Ct−1) of all previ- ous conversation answers generated by the agents. Furthermore, we replace the Tool t component in Wang et al.’s (2025) formalization with an individ- ual information component (informationt). In our definition, this component can theoretically con- tain any information, e.g., also tool results. The inf ormationcomponent is drawn from the set I, which contains the complete information needed to solve the overall tasks, e.g., all book titles with their summaries. Discussion paradigmFollowing prior work, the conversation is realized via zero-shot prompt- ing (Xu et al., 2023; Lan et al., 2024; Bal- taji et al., 2024). Each conversational answer

## 17 PDF p. 4: 3.2 Multi-Agent System (216b7a4aee263d84:p4:17:ef98a84bab8a)
Ot =A t(P sys

## 18 PDF p. 4: 3.2 Multi-Agent System (216b7a4aee263d84:p4:18:8ddc90a24f0e)
t , Pt) is generated based on a sys- tem promptP sys t and the current promptP t. Each agent receives the game description and rolet in the system prompt P sys t . The start prompt P0 includes the individual informationt and instructs agents to start the conversation. The intermediate prompts P0<t<max include the conversation history (statet), the agent’s assigned individual informationt, and instructions to continue the current discussion. While we show in additional experiments in Ap- pendix C.2 that applyinglayeredandstartopolo- gies can enhance performance by switching di- rectly from distributed to complete knowledge, both topologies hinder studying how knowledge synthesis unfolds when distributed information is accumulated across multiple turns. Instead, we apply achaintopology, i.e., sequential interactions. Decision protocolThe last prompted agent (Amax) is instructed to generate the final predic- tion in a specified output format (StoryCon: list of strings, BookDiff: book title in a different genre) based on the full conversation history statemax. We include a final-answer agent to ensure output for- mat correctness (see Appendix C.2).

## 19 PDF p. 4: 3.3 Setups (216b7a4aee263d84:p4:19:673610ca3eff)
3.3 Setups Each setup incorporates 3 agents (1 per book) for BookDiff and 5 agents (1 per sentence) for Sto- ryCon per conversation round. The maximum num- ber of rounds is set to 2, based on the intuition that agents could collect the information in the first round and discuss potential solutions in the second round. As an additional stopping criterion, agents can generate the wordSTOPafter the first discus- sion round, which triggers the final answer agent. We conduct the experiments with three open- weight models, two reasoning models Qwen3- 8B and Qwen3-32B (Yang et al., 2025) and one instruction-tuned model Llama-3.1-8B-Instruct (Llama3-8B; Grattafiori et al., 2024).4 We compare a basic MAS configuration (Base) and anImprovedsetup as outlined next. For Base, we use the same system prompt for each agent by removing role descriptions. The final answer agent does not receive the complete informationIbut only the conversation history. The Improved setup enhances the Base setup according to the findings of recent work (Du et al., 2024; Weng et al., 2025; Yu et al., 2025; Guo et al., 2025; Madaan et al., 2023; Cao et al., 2025). By comparing both setups, we can measure whether guidelines based on complete knowledge could be transferred to distributed knowledge settings. We follow Du et al. (2024) and incorporate role- playing, as they show that it can improve perfor- mance on knowledge tasks. As suggested by prior work, we instruct agents to critically reflect on the

## 20 PDF p. 4: 3.3 Setups (216b7a4aee263d84:p4:20:d6db73754e87)
suggestions of other agents and include acriticrole to strengthen the robustness of agents against error propagation (Weng et al., 2025; Yu et al., 2025; Guo et al., 2025; Madaan et al., 2023). We provide the final answer agent with the complete informa- tion I, as Cao et al. (2025) find that access to the original input can improve performance on multi- document summarization.

## 21 PDF p. 4: 3.4 Baselines (216b7a4aee263d84:p4:21:fd0e917897aa)
3.4 Baselines We compare the MAS setups against lower and upper bounds. The lower bound indicates perfor- mance when selecting a random sentence order or book title. Hence, if MAS outperform the lower baseline, this would suggest that LMs have some ability to connect dispersed knowledge. The upper bound consists of a single agent with complete information, which mirrors the final an- swer agent in the Improved setup without the con- versation history. This setup reflects the expected MAS performance for connecting distributed infor- mation pieces after perfectly collecting them. 4We describe the agency of the models based on the agent profiles introduced by Kasirzadeh and Gabriel (2025) in Ap- pendix C.1.

## 22 PDF p. 5: 3.4 Baselines (216b7a4aee263d84:p5:22:8c4b0d674c27)
BookDiff 40 60 80 100Llama-3.1-8B-Instruct 46.6 40.3 32.5 36.7 StoryCon 23.2 32.6 20.2 55.1 Base Improved Random Single BookDiff 0 20 40 60 80 100Qwen3-8B 31.8 47.9 32.5 33.7 StoryCon 47.7 63.5 20.2 73.4 BookDiff 0 20 40 60 80 100Qwen3-32B 55.6 56.0 32.5 43.1 StoryCon 56.2 62.1 20.2 82.2

## 23 PDF p. 5: 3.4 Baselines (216b7a4aee263d84:p5:23:813e280bac62)
Figure 2:MAS performance on knowledge synthesis.

## 24 PDF p. 5: 3.4 Baselines (216b7a4aee263d84:p5:24:2b5d7fda6045)
Average accuracy over three runs of MAS based on Llama3-8B, Qwen3-8B, and Qwen3-32B on StoryCon and BookDiff compared to a single agent and a random baseline. We report the numerical values of the standard deviation in Appendix G.1.

## 25 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:25:667ad27ce0f3)
3.5 Metrics Our primary metric is accuracy. For BookDiff, ac- curacy measures the fraction of instances for which MAS correctly identify a book as belonging to a different genre. For StoryCon, we report the macro- accuracy, i.e., the average accuracy of sentences in the correct position per instance. For the experiments in §5, we also report the micro-precision per conversational turn. To cal- culate micro precision, we divide the number of correct hypotheses in all model outputs at turn t by the total number of hypotheses at t. Appendix C provides a detailed description of our methodology. 4 Can Multi-Agent Systems Synthesize Dispersed Knowledge?

## 26 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:26:d471aac128ce)
Figure 2 shows that MAS with distributed knowl-

## 27 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:27:625aa3dd0c8e)
edge yield conflicting results. For StoryCon (right), the Base and Improved setups achieve lower per- formance than the single agent. Instead, for BookD- iff (left), the Base and Improved setups outperform the single-agent setup (except Qwen3-8B in Base). This is further supported by a paired bootstrap test

## 28 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:28:e562a502f58a)
with Bonferroni correction (α <0.00069; Efron

## 29 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:29:9d04811fe7f8)
and Tibshirani, 1994), which yields that the mean accuracy distribution of the single agent is sig- Qwen3-8B Qwen3-32BBookDiff StoryCon BookDiff

## 30 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:30:8aea9714c6d9)
Improved w/ all methods 46.50±1.2259.46±0.7356.00±0.17

## 31 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:31:9f9d68d23365)
w/o complete knowledge 46.93±0.5855.91±0.5355.90 ±0.50

## 32 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:32:17ca1f972041)
w/o role-playing 47.03±0.7060.55±0.8956.63±0.81

## 33 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:33:6e386bedd40b)
w/o critic role49.60±0.9859.35 ±0.6954.67 ±1.06

## 34 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:34:3c63634df26d)
w/o critical reflection 47.73±0.6454.44±1.3457.70±0.53

## 35 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:35:a0b7327ff4aa)
Base w/o complete knowledgew/o role-playingw/o critic rolew/o critical reflection

## 36 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:36:eae7df06b578)
35.00±0.7533.53±1.0155.60 ±0.60

## 37 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:37:57b78752296e)
Table 1:Ablation studyfor each method incorporated

## 38 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:38:dad11e461832)
in the Improved setup. We report the mean accuracy and standard deviation over three runs of Qwen3-8B and Qwen3-32B. The best performance per model is marked in bold and ablations that yield a lower performance than Improved are underlined. We describe the configuration for each setup in Appendix C.4. nificantly lower than that of the Base setups for Llama3-8B and Qwen3-32B, and of the Improved setups for Qwen3-8B and Qwen3-32B (see also Appendix G.2).5 Furthermore, the random baseline (grey bar) for BookDiff and StoryCon is outper- formed by both MAS setups and all models (except Qwen3-8B in Base for BookDiff). Our investiga- tion of the impact of argumentative reasoning on performance in §5 surfaces one potential explana- tion for these conflicting results, namely that there is a higher probability for BookDiff than for Sto- ryCon to randomly predict the gold label under incomplete information. The results also suggest that configuration im- provements could be transferred to some, but not all, distributed knowledge settings. The Improved setup outperforms the Base setup across models and tasks (except Llama3-8B on BookDiff). In

## 39 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:39:8abec5bc875d)
addition, in Table 1, we show that Improved can

## 40 PDF p. 5: 3.5 Metrics (216b7a4aee263d84:p5:40:72f2c635792b)
outperform Base also when ablating the complete knowledge of the final answer agent. However, the experimental results also indicate that configuration improvements alone are not suf- ficient for distributed knowledge, as the Improved setup does not match single-agent performance on StoryCon for all models (Fig. 2). In addition, not all ablations lead to a decrease in performance (Tab. 1). Other than current work suggests (Du et al., 2024; Riedl, 2026; Weng et al., 2025, i.a.), removing role descriptions or instructions to critically reflect on shared statements can improve the performance over the non-ablated Improved setup for BookDiff. This raises the question of whether other factors than configuration improvements, such as the con- 5Please note that we match the compute of the single agent and MAS setups for StoryCon (see Appendix C.5).

## 41 PDF p. 6: 3.5 Metrics (216b7a4aee263d84:p6:41:f9dde834dc48)
versation, might affect MAS decision-making in distributed settings. 5 Which Argumentative Reasons Impact Multi-Agent Decisions? In Section 4, we established that MAS in dis- tributed knowledge settings do not consistently show performance gains over single agents with complete knowledge. In addition, we showed that improvements for agent configurations can improve MAS performance for knowledge synthesis tasks, but have not yet recovered single-agent perfor- mance for StoryCon. In the social sciences, deliberation is proposed as a communication form that uses argumentation to reach collective decisions under dispersed knowl- edge. The intuition is that group members know- ing the correct solution can convince others via arguments (Habermas, 1999; Sunstein, 2006; Chen et al., 2024). As decisions under incomplete in- formation might introduce errors, we base our ex- perimental setup on deliberation theory, analyz- ing whether argumentative reasoning can aid dis- tributed MAS. We first conduct a manual analysis to examine whether deliberation could be present in the generated conversations and to identify poten- tial factors that could impact the decision-making, which serve as a qualitative inspiration for further quantitative analyses (§5.1). Then, we perform a quantitative study that analyses how varying factors of argumentative reasoning affect decision-making in MAS (§5.2-5.4).

## 42 PDF p. 6: 5.1 Conversation Analysis (216b7a4aee263d84:p6:42:13fe975e2477)
5.1 Conversation Analysis To investigate whether deliberation may be present in the generated conversations, one of the authors manually annotated 18 conversations (3 per model and task) derived from the Improved setup. To measure inter-annotator agreement, we collect an- notations for the generated conversations from a second hired annotator, using the identified labels from the first annotator. The annotations yield sub- stantial agreement with a second annotator (Co- hen’s Kappa: 0.72, Appendix E.3). As the example

## 43 PDF p. 6: 5.1 Conversation Analysis (216b7a4aee263d84:p6:43:29c678183bc7)
in Figure 3 shows, MAS conversations suggest that,

## 44 PDF p. 6: 5.1 Conversation Analysis (216b7a4aee263d84:p6:44:8f99934c4e4a)
to some degree, decisions may be based on deliber- ation, as they share the input information, hypothe- ses about possible task solutions, and arguments for hypotheses.6 Based on this, we hypothesize that the 6As shown in the detailed description of the manual analy- sis in Appendix E, we also find other components, e.g., general decision-making may be affected by three factors: general argumentative reasoning(F1),exploration (F2), andcorrectness(F3). General argumentative reasoning defines whether the model generates ar- guments to explain a stated hypothesis. Correctness describes whether a hypothesis matches the gold label or whether an argument refers to a gold label hypothesis. Exploration defines whether diverse solutions are considered by sharing contradictory arguments and hypotheses. In the following sections, we conduct a quanti- tative analysis that investigates the impact of each factor on the decision-making process in distributed knowledge settings. We change the output format of the previous experiments and require the agents in the Improved setup to create a structured JSON- like object that contains the information piece, rea- soning about the information, the model’s current prediction, and arguments for each possible label. Using these structured outputs, we manipulate the conversation history by including only parts of the generated output instate t+1.7

## 45 PDF p. 6: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p6:45:cff2feab3eb1)
5.2 General Argumentative Reasoning (F1) SetupThe factorgeneral argumentative reason- inginvestigates whether the exchange of arguments can affect MAS performance in distributed settings. This could improve performance as agents could “convince” other agents with arguments to correct potentially incorrect hypotheses. To examine this, we manipulate the conversation history as follows: Args: forwarding all arguments, no hypotheses Hypo: forwarding hypotheses, no arguments Full: forwarding hypotheses and arguments To ensure that the effect of argumentative reason- ing is measured onrelatinginformation pieces, rather than on sharing hallucinated information, we provide agents with the ground truth individual information of all prior agents. In addition, we introduce thecomplete knowledge boundary (CKB), i.e., the turn at which all individual infor- mation is shared, to analyze performance changes when shifting from distributed (before CKB) to complete knowledge (after CKB). The CKB is reached with the end of the first conversation round (BookDiff:t 2, StoryCon:t 4).8 reasoning about the individual information. 7An example is provided in Appendix F. 8Please note that this experimental design can introduce variations in the conversation length and the number of for- warded arguments across experimental comparisons. However, a Pearson correlation analysis yields that these effects are not

## 46 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:46:623bc5ca1f38)
Based on the summaries provided by the other players, I’d like to reflect on the suggestions made so far. The Critic initially suggested that "The Valley of Horses" by Jean M. Auel may belong to a different genre than the other two books due to its historical context and scientific aspects. [...] Meanwhile, the Novelist also suggested that "Double Act" by Jacqueline Wilson stands out in terms of genre from the other two, as it appears to be a Young Adult/Children’s novel [...] I’d like to build on the Novelist’s observation by noting that "Double Act" by Jacqueline Wilson seems to be the only book that doesn’t share a historical context with the other two books. supports rejects

## 47 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:47:9c6f5a4f7c2a)
Figure 3:Example of our conversational analysisfor an output at turntof Llama-3.1-8B-Instruct for BookDiff.

## 48 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:48:6d9cadeb2864)
We identify four types of statements: coordination (blue), hypotheses (orange), information (green), and arguments (purple). These statements might affect collective decisions based on the use of argumentative reasoning (orange vs. purple), the correctness of the proposed solutions (right), and the exploration of diverse solutions (left). Llama-3.1-8B-Instruct Qwen3-8B Qwen3-32B BookDiff StoryCon BookDiff StoryCon BookDiff StoryCon

## 49 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:49:5546789532f7)
Single 36.73*±1.3655.10*±0.3133.70*±0.5673.43*±0.5143.10*±0.3582.15*±1.05

## 50 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:50:0abd18ad242c)
F1 Hypo 39.10±0.1743.39±0.8241.03±0.9868.09*±0.2453.60±0.6172.26*±0.58

## 51 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:51:17bdc8f09b81)
Full40.70±0.2638.92±0.8441.00±0.6967.83±0.8053.13±0.7073.71±1.04

## 52 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:52:87abf6fbab30)
Args 38.27±1.3339.45±1.1944.03±0.6570.04±0.6655.07±1.1075.69±0.78

## 53 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:53:4ec9b4bc97e4)
F2 Reject40.00±1.0439.60±0.8445.17±0.8768.79±0.9556.33±0.9175.75±0.87

## 54 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:54:c4b2b72e242e)
Support 39.93±1.3337.44±0.5943.73±0.2368.23±0.9654.13±0.4774.79±1.17

## 55 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:55:864a6bcd0c19)
F3 Correct51.37±0.5775.45±0.4980.67±0.7081.45±0.7476.50±2.3693.78±0.29

## 56 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:56:569add66f6a6)
Incorrect 32.13*±1.4230.81*±0.5525.43*±0.4964.81*±1.5940.07*±1.1070.2*±1.55

## 57 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:57:1bdf6a7c76e2)
Table 2:Mean accuracy and standard devia-

## 58 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:58:efeb4b10b06c)
tion of MAS under manipulated conversationsfor three runs based on Llama-3.1-8B-Instruct, Qwen3- 8B, and Qwen3-32B. The stars indicate setups with a significantly lower accuracy than the compared setup according to a paired bootstrap test with Bonferroni correction (Hypo<Args, Support<Reject, Incorrect<Correct, Single<Correct). The best re- sults for each dataset and experiment set (separated by horizontal lines) are marked in bold.

## 59 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:59:5b3fec76ec6f)
FindingsThe results in Table 2 suggest that gen-

## 60 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:60:3b04919d907f)
eral argumentative reasoning may be beneficial for the reasoning models Qwen3-8B and Qwen3-32B to some degree, while having no or negative effects on the performance of the instruction-tuned model Llama3-8B. For Qwen3-8B and Qwen3-32B, the accuracy of Args is higher than that of Hypo and Full. In addition, a paired bootstrap test yields that the performance for both Qwen-models in the Hypo setup is significantly lower than for Args on StoryCon, but not on BookDiff. The intermediate precision for Qwen3-8B and Qwen3-32B suggests that both models could have stronger defeasible reasoning capabilities than Llama3-8B, i.e., per- forming reasoning about prior beliefs in light of new information (Fig. 4a; Koons, 2017; Rudinger et al., 2020). When more individual information is gathered (t:0→CKB), we observe an increase in performance for Qwen3-8B and Qwen3-32B but no performance changes for Llama3-8B on StoryCon. statistically significant (see Appendix G.4).

## 61 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:61:7134f6ff7a51)
0 1 2 3 4 5 6

## 62 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:62:22eb592ba843)
T urn in BookDiff 0 10 20 30 40 50 60 70 80 90 100Micro Precision Args Hypo Full Llama Qwen-8B Qwen-32B

## 63 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:63:3e05f13111f5)
0 1 2 3 4 5 6 7 8 910

## 64 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:64:8075eb70c7fa)
T urn in StoryCon (a) F1: Gen. argumentative reasoning

## 65 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:65:7134f6ff7a51)
0 1 2 3 4 5 6

## 66 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:66:e8e14f745e91)
T urn in BookDiff 0 10 20 30 40 50 60 70 80 90 100Micro PrecisionReject Support Reject Support

## 67 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:67:3e05f13111f5)
0 1 2 3 4 5 6 7 8 910

## 68 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:68:d40503ee172c)
T urn in StoryCon (b) F2: Exploration

## 69 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:69:7134f6ff7a51)
0 1 2 3 4 5 6

## 70 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:70:2b30b752a21b)
T urn in BookDiff 0 10 20 30 40 50 60 70 80 90 100Micro PrecisionCorrect Incorrect Correct Incorrect

## 71 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:71:3e05f13111f5)
0 1 2 3 4 5 6 7 8 910

## 72 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:72:c16db035e87d)
T urn in StoryCon (c) F3: Correctness

## 73 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:73:d0c44ba707b3)
Figure 4:Micro precision per conversational turnfor

## 74 PDF p. 7: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p7:74:34271256e302)
Llama-3.1-8B-Instruct, Qwen3-8B, and Qwen3-32B. The light-gray line marks the CKB, the dark-gray line the final answer agent. We report average micro preci- sion across three runs with a shaded error bar represent- ing the standard deviation. However, the defeasible reasoning capabilities of Qwen3-8B and Qwen3-32B might be affected by the conversation length, as performance for BookD- iff decreases again aftert 4. The results also suggest that general argumen- tative reasoning cannot aid recovering the perfor- mance gains over the single agent. For StoryCon,

## 75 PDF p. 8: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p8:75:0360581f0c7f)
the performance of Args does not reach the single agent for all models. Furthermore, forwarding ar- guments and hypotheses in the conversation (Full) yields the lowest accuracy among tasks and models (except for Llama3-8B on BookDiff and Qwen3-

## 76 PDF p. 8: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p8:76:542b62853c2c)
32B on StoryCon). In addition, Figure 4a shows

## 77 PDF p. 8: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p8:77:e0697676e78a)
that there are only small differences between the intermediate precision of Hypo, Full, and Args for all models on StoryCon. A potential explanation for the high performance at t0 in BookDiff for Llama3-8B and Qwen3-32B could be that the models only predict whether the first book is in a different genre. This is a binary choice, which increases the probability of making the correct prediction to 50%. In addition, the ini- tial prediction might reflect some form of model bias towards specific labels (Fei et al., 2023), which could also explain the performance differences be- tween Qwen3-8B to the other two models at t0. In addition, we find that the performance shifts for the

## 78 PDF p. 8: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p8:78:59215625fbe9)
final answer agent in Figure 4a might arise from

## 79 PDF p. 8: 5.2 General Argumentative Reasoning (F1) (216b7a4aee263d84:p8:79:10ad2cce4d10)
differences in the output format as discussed in detail in Appendix D.

## 80 PDF p. 8: 5.3 Exploration (F2) (216b7a4aee263d84:p8:80:6e143683a242)
5.3 Exploration (F2) SetupThe factorexplorationinvestigates whether argumentative reasoning about diverse solutions affects performance. This could improve performance in knowledge synthesis by generating arguments that contradict potentially incorrect hypotheses made under incomplete information. To measure the effect of exploration, we forward only the following arguments in statet: Reject: forwarding arguments against the last hypothesis Support: forwarding arguments for the last hypothesis

## 81 PDF p. 8: 5.3 Exploration (F2) (216b7a4aee263d84:p8:81:683bbc655b30)
FindingsThe results in Table 2 show that con-

## 82 PDF p. 8: 5.3 Exploration (F2) (216b7a4aee263d84:p8:82:4c271a641849)
tradictory arguments can have a slightly positive effect on the accuracy of all three models. However, a paired bootstrap test reveals that the performance of Support is not significantly lower than Reject. In addition, there are no apparent differences be- tween the intermediate precision of Support and Rejectper model for both tasks (Fig. 4b).

## 83 PDF p. 8: 5.4 Correctness (F3) (216b7a4aee263d84:p8:83:a536a6294a53)
5.4 Correctness (F3) SetupCorrectnessassesses whether arguments for incorrect predictions under incomplete infor- mation could adversely affect MAS performance in distributed settings. To measure the effect of oracle correctness, we forward arguments referring to correct or incorrect hypotheses based on gold labels: Correct: forwarding arguments for correct hypotheses Incorrect: forwarding arguments for incorrect hypotheses FindingsWe find that Llama3-8B, Qwen3-8B, and Qwen3-32B outperform the single-agent base- line on StoryCon only in the oracle Correct setup (Tab. 2). A paired bootstrap test yields that the single agent and the Incorrect setup reach a sig- nificantly lower accuracy than the Correct setup. The intermediate precision consistently rises before and after the CKB for all three models on StoryCon (Fig. 4c). For BookDiff, the Correct setup yields the highest final and intermediate performance (af- ter CKB) for all three models and setups. Ablation experiments in Appendix C.2 also show the highest performance for three different topology configura- tions of theCorrectsetup for Qwen3-32B. The results also suggest that agents do not fully converge on the shared arguments. The perfor- mance for the Incorrect setup is not zero, and the intermediate precision of the Incorrect setup remains stable for StoryCon. For BookDiff, the performance of the Correct setup decreases for Qwen3-8B and Llama3-8B from t3 and for Qwen3- 32B from t4 onward, even though the agents are

## 84 PDF p. 8: 5.4 Correctness (F3) (216b7a4aee263d84:p8:84:3af717cf8b30)
provided with oracle information. In conclusion, the experimental results indicate that distributed MAS recover performance gains over a full-information single agent baseline only with oracle-selected arguments, rather than with increased general argumentative reasoning or ex- plorations of diverse predictions. 6 Analysis The experimental results in §4-5 suggest that the performance gains of LM-based MAS over a full- information single agent for BookDiff can be recov- ered for StoryCon only when providing LMs with oracle-selected arguments. To investigate whether other factors could explain these performance dif- ferences between both games, we analyze human label variation, surface-level conversation differ- ences, such as length, and argument faithfulness. Human label variation:One potential reason for the performance differences could be that there is more than a single gold standard for ordering the stories in StoryCon, making it harder to predict the gold label provided by ROCStories (Mostafazadeh et al., 2016). However, a human study in Appendix B.4 contradicts this hypothesis, as (i) both tasks

## 85 PDF p. 9: 5.4 Correctness (F3) (216b7a4aee263d84:p9:85:98d209ea3a6c)
are solvable by humans, (ii) StoryCon (90.67%) yields a higher human performance than BookD- iff (82.00%), similar to the performance of single agents (Fig. 2), and (iii) StoryCon yields a higher inter-annotator agreement than BookDiff (Cohen’s Kappa: 84.83 for StoryCon, 57.83 for BookDiff). In addition, on 25 samples with perfect human ac- curacy, Qwen3-32B yields an accuracy of 71.2% (Tab. 5 in Appendix B.3), similar to the accuracy of 72.26% on samples with variation (Tab. 2). Surface-level conversation differences:An- other potential reason for the performance differ- ences could be that the generated conversations vary on the surface-level. Thus, we conduct a Pear- son correlation analysis with Bonferroni correction, testing the impact of the length of the final con- versation history, the percentage of conversations stopped early, the number of forwarded arguments, and the number of arguments containing gold la- bels on the final accuracy per task in Appendix G.4. The analysis suggests that there is no significant impact of these factors for both datasets, except for early stopping for Qwen3-8B on StoryCon. How- ever, in Appendix C.4, we show that ablating early stopping only leads to a slight improvement for the Base setup (+2.37 pp) and a slight decrease in performance for the Improved setup (-0.46 pp) Qwen3-8B on StoryCon. Argument faithfulness:Another potential ex- planation could be that LMs generate more faithful arguments for BookDiff than for StoryCon. To an-

## 86 PDF p. 9: 5.4 Correctness (F3) (216b7a4aee263d84:p9:86:f10bd8b6acfa)
alyze argument faithfulness, we assess whether a human annotator (one of the authors) can infer the supported labels when provided only with the argu- ments themselves on 100 arguments per game and model (see Appendix G.5). The results show no clear tendency for more faithful arguments for one of the games, as Qwen3-32B generates faithful ar- guments for both games (StoryCon: 89%, BookD- iff: 90%), Llama3-8B more faithful arguments for StoryCon (62%) than for BookDiff (48%) and Qwen3-8B less faithful arguments for StoryCon (71%), than for BookDiff (88%). Our extended analyses on human label varia- tion, surface-level conversation differences, and argument faithfulness yield no strong evidence that would explain the performance differences in §4-5. 7 Discussion and Future Work In our experiments, we shift the evaluation from complete to distributed knowledge settings and find that zero-shot prompted MAS seem to lack knowledge-synthesis capabilities, even for simple tasks such as ordering sentences. Analyzing the conversation reveals that, even though MAS seem to use deliberative decision-making,argumentative reasoningorexplorationcould affect MAS per- formance less than oraclecorrectness. Reliance on oracle correctness could affect the success of MAS in settings with distributed knowledge, e.g., when each agent has restricted access to different tools. This highlights the need to further investigate knowledge synthesis and deliberation in MAS.

## 87 PDF p. 9: 5.4 Correctness (F3) (216b7a4aee263d84:p9:87:b011e0a5f499)
Even though the performance of MAS with dis- tributed knowledge does not yet match that of a full-information single agent baseline for StoryCon, LM-based MAS could still be a valuable approach for knowledge synthesis tasks. As discussed in §5, deliberation could, in theory, provide a means to improve MAS performance on knowledge synthe- sis tasks. Reasoning models, such as Qwen3-8B and Qwen3-32B, could be a first step in this di- rection, as our experiments provide some evidence that argumentative reasoning could enhance final answer performance. Thus, we suggest that future developments of LM-based agents should actively improve argumentative reasoning capabilities. 8 Conclusion In this work, we evaluate knowledge synthesis in LM-based MAS. We introduce two communication games in which agents are required to connect or distinguish distributed information. We find that the performance of MAS with distributed knowl- edge does not consistently match that of a single agent with complete knowledge. To aid recovering the performance loss, we draw ondeliberationthe- ory for human groups. From a manual analysis of the generated conversations, we hypothesize that the factorsgeneral argumentative reasoning,ex- ploration, andcorrectnessmay influence decision- making in distributed knowledge settings. We test this hypothesis by manipulating the conversation history, showing that MAS performance is largely affected by guiding intermediate decisions with or-

## 88 PDF p. 9: 5.4 Correctness (F3) (216b7a4aee263d84:p9:88:82706ba23902)
acle information. In contrast, even though MAS seem to use deliberative discussions, argumenta- tive reasoning, and exploration only slightly affect the predictions. Inspired by deliberation theory, we propose that future work enhances the argu- mentative reasoning capabilities of LM-agents to overcome this issue.

## 89 PDF p. 10: 5.4 Correctness (F3) (216b7a4aee263d84:p10:89:d434fd3f3117)
Limitations In this work, we investigate knowledge synthesis in LM-based MAS. We evaluate one common ver- sion of zero-shot-prompted MAS. However, as the ablation study in §4 demonstrates, even small varia- tions between MAS configurations can lead to per- formance differences. Thus, we highly encourage future work to investigate knowledge synthesis and the effect of argumentative reasoning in other MAS configurations. Thus, we do not claim that the ob- served findings hold for every MAS setup. Instead, we aim to raise awareness of knowledge synthe- sis evaluation, propose a possible approach to this issue, discuss potential implications for MAS ap- plications, and provide a direction for future work. The proposed communication games measure knowledge synthesis end-to-end. This facilitates measuring performance when transforming dis- persed, individual information into related informa- tion units. While we estimate the expected perfor- mance for identifying the relations between infor- mation pieces for single agents, we do not analyze the single-agent performance for sharing dispersed information. However, this could also affect the performance, e.g., when agents share no or incor- rect information. Our manual analysis is conducted by one an- notator. We validate the identified categories by measuring inter-annotator agreement among two annotators and by labeling the same and held-out instances in a second iteration. However, the iden-

## 90 PDF p. 10: 5.4 Correctness (F3) (216b7a4aee263d84:p10:90:56fb613cf6fe)
tified categories are only one possible way to struc- ture and interpret the conversation. Xu et al. (2023) perform a similar conversation analysis through the lens of “social behaviors” leading to different labels for similar statements (coordination - leadership, contradictory arguments - confrontation, support- ing arguments - trust, hallucination - camouflage). Our quantitative conversation analysis is based on two assumptions that warrant further investiga- tion in future work. The first assumption is that the generated arguments are faithful to the hypotheses and impact the predictions generated by the models. However, the results of an argument faithfulness analysis in Appendix G.5 suggests that only 48% of the BookDiff arguments generated by Llama- 3.1-8B-Instruct could be considered as faithful. The second assumption is that the conversation affects the predictions. While we find that provid- ing agents with oracle information can increase the performance of LM-based MAS in distributed knowledge settings, other factors may lead to per- formance decreases, such as prompt formulation. Ethical considerations Given the efficacy and autonomy of agentic sys- tems, we consider MAS evaluation a crucial step towards more robust AI systems (Shapira et al., 2026; Kasirzadeh and Gabriel, 2025). Zhou et al. (2026) and Jiang et al. (2026) argue that agents introduce new security risks. This is even further amplified by the efficacy of agents, i.e., the impact

## 91 PDF p. 10: 5.4 Correctness (F3) (216b7a4aee263d84:p10:91:8e9bdb691a99)
of agentic systems on the environment (Shapira et al., 2026). In addition, MAS introduce failure modes that go beyond single agents, such as coordi- nation failures, polarization, and error propagation (Keshmirian et al., 2025; Agashe et al., 2025; Lin et al., 2025; Shen et al., 2025). With our work, we aim to add to the evaluation of failures by investi- gating whether the trust in current MAS applica- tions, in this case regarding knowledge synthesis capabilities, is well-calibrated. However, while we view knowledge synthesis as a beneficial capabil- ity of MAS, this could also introduce new security risks, e.g., when sharing confidential information (Shapira et al., 2026). We compare the evaluated MAS setups against a hard-to-beat baseline, a single agent with com- plete information, as a measure of the expected performance when perfectly aggregating dispersed information. We argue that strict evaluations are necessary for MAS as the increased cost calls for higher utility (Guo et al., 2025; Yu et al., 2025; Kaesberg et al., 2025). AI has been used for grammar correc- tion and for generating suggestions for po- tential prompt formulations. In addition, AI has generated code to improve the style of Figures 2 and 4, and to create the initial scripts of iaa.py, evaluate_ROCstories.py, and evaluate_BookDiff.py, which compute the

## 92 PDF p. 10: 5.4 Correctness (F3) (216b7a4aee263d84:p10:92:d11afb431429)
inter-annotator agreement in Table 16, and the ac-

## 93 PDF p. 10: 5.4 Correctness (F3) (216b7a4aee263d84:p10:93:cbec2f0bbcb7)
curacy for the human annotations reported in §B.4. The authors thoroughly checked and revised the generated code. The complete set of experiments was conducted in approximately 6,362 GPU hours on two clusters with a combined compute capacity of 12 A100, 4 H100, and 4 H200 NVIDIA GPUs.

## 94 PDF p. 11: 5.4 Correctness (F3) (216b7a4aee263d84:p11:94:9e4de4f68dff)
Acknowledgments We want to thank Monica, Mahdi, Shija, and Felicia for their insightful feedback. We grate- fully acknowledge the financial support for B.P. through the ERC Consolidator Grant DIALECT

## 95 PDF p. 11: 101043235. Finally, we acknowledge that the Fig- (216b7a4aee263d84:p11:95:2ec27bf081ee)
101043235. Finally, we acknowledge that the Fig- ures 1, 5 and 10 contain icons from OpenMoji (License: CC BY-SA 4.0).
