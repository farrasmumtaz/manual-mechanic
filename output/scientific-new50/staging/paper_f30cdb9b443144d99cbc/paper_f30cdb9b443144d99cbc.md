# Harness Matters: Code Execution versus Analytical Tools for Agentic Root Cause Analysis

Authors: Erik Johannes Husom; Arda Goknil; Merve Astekin; Hui Song
Source: https://manualmechanic.invalid/local-source/144f279dfe8470498c74464d97ced7bae7de3b3c5e96daa361073410c54f8967
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (144f279dfe847049:p1:1:a54f2a5c3dd1)
Abstract—Language-model (LM) agents are increasingly per- forming software-engineering tasks through external tools, yet their effectiveness also depends on the agent harness governing data access and execution. For root cause analysis (RCA), a key design choice is whether models analyse raw telemetry through code, or interpret structured evidence computed by existing tools or methods. This division of analytical work has received limited controlled evaluation. We investigate this choice using 47 fault-injection cases from three RCAEval microservice systems. Under a shared agent workflow, we compare three telemetry-access modes: no teleme- try, a persistent Python sandbox over raw data, and read-only tools exposing the metric ranking of the BARO method without stating the diagnosis it implies. A reimplementation of BARO, run without a language model, serves as the reference. We test 17 local models from seven families and 13 hosted OpenAI and Mistral models, evaluating accuracy and execution trajectories. Only one local model significantly improves with the sandbox over no telemetry, reaching 0.55 service accuracy, whereas the analysis tools significantly outperform the sandbox for 11 of 17 local models; the best reaches 0.66 versus the reference’s 0.40. Three of the four 2026 OpenAI models reach 0.84–0.86 with the sandbox, while none of the six Mistral models shows a significant difference between the two access strategies. High-performing

## 2 PDF p. 1: Abstract (144f279dfe847049:p1:2:b63e779e943b)
local models audit and selectively correct the supplied ranking, whereas one high-performing hosted model follows it despite performing better with independent analysis. These findings show that how a harness divides analytical work between model and tools changes accuracy, and that this division should be evaluated when building and benchmarking agentic systems. Index Terms—RCA, agentic software engineering, LLM, fault localisation, code execution, tool use, benchmarking, agent har- ness, AI agents I. INTRODUCTION Root cause analysis (RCA) is a core maintenance and DevOps task in distributed systems, requiring operators to identify the faulty service and fault type behind microser- vice degradation using extensive telemetry [1]–[3]. Language- model (LM) agents increasingly perform RCA through reason- ing, tool use, and code execution [4]–[8]. Their effectiveness depends on the model and also on theagent harness, mean- ing the loop, tools, execution environment, and data-access mechanisms that govern how the agent observes and acts. A key harness-design choice is how to divide analytical work between the model and the harness [8]. General-purpose code execution lets agents flexibly analyse raw telemetry [6], [9] but requires them to design analyses, generate executable code, recover from failures, and interpret results [9], [10]. Alternatively, specialised harness tools provide structured ev- idence, reducing the model’s burden while limiting analytical

## 3 PDF p. 1: Abstract (144f279dfe847049:p1:3:ad3d86c19858)
flexibility and potentially propagating methodological errors or

## 4 PDF p. 1: Abstract (144f279dfe847049:p1:4:6bd89191a433)
biases. RCA agents use both approaches [5]–[8], [11], [12],

## 5 PDF p. 1: Abstract (144f279dfe847049:p1:5:bc4707193812)
while broader studies show that their effectiveness depends on model behaviour and tool-feedback reliability [9], [10], [13]– [16]. Controlled evidence on how this division affects different models under a fixed agent workflow remains limited. Final accuracy alone cannot explain agent behaviour, be- cause identical scores may arise from independent telemetry analysis, from relaying an analytical method’s output, or from overriding it without inspecting supporting evidence. Failures may stem from model reasoning, tool invocation, code execution, orchestration, or harness defects. Rigorous evaluation therefore requires examining agent transcripts and harness behaviour alongside performance scores [17]–[20]. We consequently ask: •RQ1How accurately do LM agents identify the root-cause service under different telemetry-access modes, relative to uninformed guessing and a statistical RCA method? •RQ2How does the relative effectiveness of a code sandbox and analysis tools vary across models? •RQ3How do agents inspect, follow, and override structured statistical evidence, and how are these behaviours associated with correct and incorrect diagnoses? To answer these questions, we conduct a controlled empir- ical study using 47 fault-injection cases from three systems in RCAEval [2]. We hold the task, core prompt, candidate services, agent loop, answer mechanism, and turn budget fixed while varying only the telemetry-access mechanism and its in-

## 6 PDF p. 1: Abstract (144f279dfe847049:p1:6:a402bc6eb7c9)
structions. We compare three modes:none, in which the model receives no telemetry;code, in which it receives a persistent Python sandbox over the raw telemetry; andanalysis, in which it receives three read-only tools based on the metric ranking of BARO [1], a statistical RCA method. The tools expose that ranking without stating the diagnosis it implies, allowing us to distinguish agents that follow the ranking from those that inspect and correct it. Our reimplementation of BARO, run without a language model and called the BARO rule, serves as the reference. We evaluate 17 local models from seven families and 13 hosted models from OpenAI and Mistral. The results provide three main observations. First, without telemetry, models perform no better than a fixed guess; access arXiv:2612.24182v1 [cs.SE] 15 Dec 2026

## 7 PDF p. 2: Abstract (144f279dfe847049:p2:7:9ac51d6fafd3)
to telemetry can substantially improve service localisation, but the gain depends on how that telemetry is exposed. Second, the relative effectiveness of code and structured analysis varies substantially across models. Among the local models, only one significantly improves with the sandbox over no telemetry, whereas the analysis tools significantly outperform the sandbox for 11 of 17 models. Several higher-performing OpenAI models instead use the sandbox effectively, while none of the six Mistral models show a significant difference between the two access strategies. Neither parameter count nor release date alone explains this variation; two OpenAI models released in the same month differ by 0.51 in sandbox accuracy. Third, the highest-performing local models audit the structured evidence and selectively override the supplied ranking, while one high-performing hosted model performs better when analysing telemetry independently than when given the statistical ranking. Together, these observations show that the division of ana- lytical work between model and harness shapes what an agent can do and how its performance should be interpreted. Agentic software-engineering systems must therefore be evaluated as integrated combinations of models, tools, execution environ- ments, and orchestration. We make three contributions: •Controlled harness comparison.We compare 1) no telemetry, 2) sandboxed code execution, and 3) analysis tools while holding the remaining agent workflow fixed

## 8 PDF p. 2: Abstract (144f279dfe847049:p2:8:1552359d7494)
across 30 models and 47 fault-injection cases. •Model-dependent access effects.We show that structured analysis outperforms the sandbox for many local models, whereas several higher-performing OpenAI models reach their best accuracy with the sandbox, and one is significantly worse when given the ranking instead. •Trajectory-level evidence auditing.We distinguish relay- ing, correcting, following, and overriding statistical rank- ings, examining how evidence inspection and selective over- rides relate to diagnostic success and failure. The rest of the paper is structured as follows. Section II reviews related work. Section III presents the study design, and Section IV reports the empirical findings. Section V discusses their implications for agent-harness design and evaluation. Section VI addresses threats to validity, and Section VII concludes the paper. II. RELATEDWORK a) Agentic root cause analysis:Recent LM-based RCA systems access operational evidence through predefined telemetry tools [5], [7], executable diagnostic procedures [21], or detector- and log-derived evidence [4], [22]. Others support model-directed analysis through stateful execution environ- ments [6] or general-purpose coding harnesses [8], while EoG uses more deterministic investigation logic [23]. Although these architectures offer different ways to allocate analytical work, they also vary in models, prompts, workflows, tools, and control logic, obscuring the effect of this allocation. Our study

## 9 PDF p. 2: Abstract (144f279dfe847049:p2:9:8359febb7f1b)
isolates that effect by fixing the surrounding agent workflow. b) Statistical RCA and hybrid approaches:Statistical RCA detects telemetry anomalies [1], [24], while causal approaches localise failures through causal inference [25]– [27], whose effectiveness has also been critically assessed [28]. Hybrid systems combine LMs with statistical rankings and operational evidence [11] or predictions from trained mod- els [12], but mainly report overall performance and do not examine how agents use analytical evidence. Our analysis condition exposes BARO’s metric ranking without stating the decision it implies, allowing us to distinguish relaying, checking, correcting, and incorrectly following the supplied evidence. c) Code execution and structured tools:LM agents access external computation through tools or executable code. ReAct popularised the reasoning–action loop [13], while interpreter-based computation can improve numerical reasoning [14]. Executable code can outperform structured actions [9], but its benefits vary across models, particu- larly in time-series analysis [10]. Structured tools may fail silently [15] or provide misleading feedback that degrades performance [16]. While prior work mainly compares action formats or access to similar computational capabilities, we examine how analytical work is allocated, with models devis- ing analyses of raw telemetry incodemode and the harness supplying statistical evidence for agents to audit inanalysis mode.

## 10 PDF p. 2: Abstract (144f279dfe847049:p2:10:42d58404cd7f)
d) Model-dependent tool use and agent evaluation: Open models often lag behind commercial models on agent benchmarks [29], while small models struggle to coordi- nate reasoning, tool use, and summarisation [30]. Function- calling benchmarks assess tool competence [31], but model size poorly predicts it across families [32], and compression can affect agentic performance [33]. Evaluation design also matters, since simple baselines can rival sophisticated RCA methods [34], benchmark results may not generalise to oper- ational incidents [35], and aggregate scores obscure shortcuts, trajectory failures, and harness effects [17]–[20]. Process-level RCA studies identify incomplete exploration, misinterpreta- tion, and confusion between symptoms and causes [36], [37]. Unlike these studies, which characterise trajectory failures, we examine how controlled changes in harness-provided telemetry access shape agent behaviour. III. STUDYDESIGN A. Task and Benchmark We use RCAEval’s RE1 telemetry [2], collected by injecting a known fault into one service of a running microservice system. Across the three systems Online Boutique, Sock Shop, and Train Ticket, RE1 covers five fault types (CPU, memory, disk, network delay, and packet loss) and 375 cases (five repetitions of 75 service–fault combinations). Our evaluation uses a fixed stride-8 subset of 47 cases (every eighth in benchmark order): 16 each from Online Boutique and Sock Shop, and 15 from Train Ticket, with 9–10 per fault type.

## 11 PDF p. 2: Abstract (144f279dfe847049:p2:11:0d9c1d5f8dbe)
Section IV-E reports selection sensitivity.

## 12 PDF p. 3: Abstract (144f279dfe847049:p3:12:ed39d3297c6b)
Case: 47 RCAEval RE1 metrics, injection time, candidates none: no telemetry code: Python overdata.csv analysis:rank_anomalies, service_metrics, metric_series exactly one Agent loop: 15 turns, 4,096 tokens; onlysubmit_answer on the last turn Scorer: exact top-1 on the service service, fault type robust_ranking every metric, by largest robustz-score BARO rule no language model ranking decides Fig. 1. Study design. All modes share the case, core prompt, agent loop, and answer tool, differing only within the dashed box. Therobust_ranking function supplies both the evidence exposed byanalysistools and the BARO rule’s ranking. Relaying its top entry thus approximates the rule’s accuracy, and outperforming the rule requires overriding the ranking. Each case provides the multivariate metric time series and the known fault-injection timestamp. The agent must predict both theroot-cause serviceand thefault type. The candidate-service list comprises the service prefixes present in the telemetry, excluding host-address prefixes, and the five possible fault types are also provided; the correct labels are therefore always among the candidates. Cases contain

## 13 PDF p. 3: Abstract (144f279dfe847049:p3:13:fbdc3c10e19b)
721–4,201 time steps and 51–1,446 columns, including the

## 14 PDF p. 3: Abstract (144f279dfe847049:p3:14:192c89c35e0c)
timestamp. Predictions are scored by case-insensitive exact top-1 match, ignoring surrounding whitespace, quotes, and backticks. We report service and fault-type accuracy separately, prioritising service localisation. Uniform guessing yields expected accu- racies of 0.05 across case-specific service candidates (13–65 per case) and 0.20 across five fault types, making service localisation the more demanding task. RCAEval provides narrow and wide telemetry for Sock Shop and Train Ticket, and only wide telemetry for Online Boutique; we use the wide representation (51–60 columns

## 15 PDF p. 3: Abstract (144f279dfe847049:p3:15:c3f44c1b11ad)
for Online Boutique, 426–439 for Sock Shop, and 1,180–

## 16 PDF p. 3: Abstract (144f279dfe847049:p3:16:831f093f1ecd)
1,446 for Train Ticket), including container-, pod-, and host- level metrics absent from narrow tables. All telemetry-enabled conditions and the BARO rule use the same wide data, so the modes differ only in how that telemetry is accessed. B. Experimental Conditions Fig. 1 summarises the controlled study design, while Fig. 2 illustrates how the same RCA case is presented under each mode. All modes use the same core system prompt, RCA task, candidate-service list, fault-type vocabulary, agent loop, turn budget, and final-answer mechanism; the telemetry-access instructions and capabilities differ. We compare three modes: •none:the agent receives no telemetry and must answer from the task description and candidate labels alone. •code:the agent receives a persistent Python session with access to the case’s raw wide telemetry and can write Task, identical in every mode A fault was injected into the RE1-OB microservice system at unix timestamp

## 17 PDF p. 3: 1685202688. Identify which service was (144f279dfe847049:p3:17:de29c4da7671)
1685202688. Identify which service was the root cause and what kind of fault it was. Candidates(14):adservice,cartservice, checkoutservice, . . . Fault types:cpu,delay,disk,loss,mem Data:data.csv, 4,201 rows×51 columns, <service>_<metric> none— nothing further. The model answers from the description alone. code— a Python session overdata.csv. The model writes its own analysis, for example loading the file and comparing the windows either side of the timestamp. analysis— three read-only functions. A first call to rank_anomalies(5)returns: service metric score adservice cpu 927.7 redis mem 64.0 emailservice mem 34.0 adservice mem 8.5 adservice load 7.0 Answer, through the same tool in every mode submit_answer(

## 18 PDF p. 3: 1685202688. Identify which service was (144f279dfe847049:p3:18:113723852916)
root_cause_service="adservice",

## 19 PDF p. 3: 1685202688. Identify which service was (144f279dfe847049:p3:19:fd8ccfd27864)
fault_type="cpu",

## 20 PDF p. 3: 1685202688. Identify which service was (144f279dfe847049:p3:20:4bb8703ff29d)
explanation="...")

## 21 PDF p. 3: 1685202688. Identify which service was (144f279dfe847049:p3:21:2a2cffd22fe0)
Scored by exact match on the service. Ground truth: adservice/cpu. exactly one Fig. 2. Casere1-re1-ob-adservice-cpu-r1across modes. The task, candidates, fault types, and answer tool are identical; only the three middle panels differ. The actualrank_anomalies(5)output returns five metric rows, potentially from fewer services. Here the injected fault ranks first, making relaying effective; however, the top entry is wrong in 28 of 47 cases, motivating analysis of how agents handle incorrect rankings. and execute arbitrary Python analysis over that telemetry throughout the trajectory. •analysis:the agent receives no general-purpose code en- vironment, but can query three read-only analysis tools computed over the same telemetry,rank_anomalies, service_metrics, andmetric_series. The tools expose the BARO rule’s ranking and supporting statistics without stating its decision; Section III-C describes their statistical basis and outputs. Incodemode, each case is copied to a private workspace with a neutral filename to prevent answer leakage from RCAEval’s directory structure. The Python process runs un- der macOSsandbox-exec, blocking network access and reads outside the workspace, including benchmark paths and previous-run data. As Figs. 1 and 2 show, the modes differ in who performs the analysis. Incodemode the model designs and executes it, whereas inanalysismode the harness performs part of this work and leaves the model to audit and interpret the evidence.

## 22 PDF p. 4: 1685202688. Identify which service was (144f279dfe847049:p4:22:205b3b8d8ff9)
C. Statistical Reference and Structured Analysis Tools As the reference we reimplement BARO [1], following RCAEval’s implementation [2], and call the result, with its decision rule, theBARO rule; plain BARO refers to the published method. Using the known injection timestamp, each metric is scored over 300 pre- and post-injection samples by

## 23 PDF p. 4: 1685202688. Identify which service was (144f279dfe847049:p4:23:92f1a419968c)
its maximum post-injection robustz-score:max x∈Wpost (x−

## 24 PDF p. 4: 1685202688. Identify which service was (144f279dfe847049:p4:24:2f17dac5595b)
̃xpre)/IQRpre, where ̃x pre andIQR pre are computed be- fore injection; zero IQR is replaced by one. We drop *_latency-50and columns constant in either window, re- place missing values with zero, and convert*_memmetrics to megabytes. Metrics are ranked by descending score. The BARO rule selects the candidate service with the highest- ranked metric and infers fault type from that service’s highest-ranked informative metric, mapping CPU, memory, disk/filesystem, latency, and network-error indicators to CPU, memory, disk, delay, and packet loss, respectively. Theanalysiscondition exposes the same ranking, without the rule’s prediction, through three read- only tools:rank_anomalies(limit)returns up to 50 top-ranked service–metric–score triples; service_metrics(service)returns all metric scores for a service; andmetric_series(service, metric) returns pre- and post-injection median, IQR, minimum, and maximum. Tools can be queried repeatedly within the turn budget, and the ranking includes non-candidate services. The BARO rule and the agent start from the same ranking. The rule turns it into a decision by a fixed procedure, whereas the agent receives the ranking and supporting statistics as evidence to audit. The agent must independently select a candidate service and fault type, enabling us to distinguish trajectories that relay supplied evidence from those that in- spect, challenge, or correct it. D. Agent Harness and Execution Protocol

## 25 PDF p. 4: 1685202688. Identify which service was (144f279dfe847049:p4:25:ec0d10be935e)
All conditions share an agent harness and execution loop, limited to 15 turns and 4,096 output tokens per reply. The harness warns as the turn budget decreases and offers only the final-answer tool on the last turn or after two consecutive replies without tool calls, encouraging diagnosis before budget exhaustion. Tool calls and final answers follow uniform pars- ing rules before execution or scoring. Text in the supported

## 26 PDF p. 4: 1685202688. Identify which service was (144f279dfe847049:p4:26:e1719318e0ff)
name[ARGS]{...}format invokes a tool, while plain-text

## 27 PDF p. 4: 1685202688. Identify which service was (144f279dfe847049:p4:27:a45d136b91df)
JSON is accepted as a final answer only if it contains at least one field of the answer tool’s schema. For traceability, the harness records the parameters sent on each request, the responding API snapshot where applicable, the harness commit, execution host, and local-model digest. These records support reconstruction of individual trajectories and verification of the experimental configuration. E. Models and Experimental Runs We evaluate 30 models: 17 local models from seven families and 13 hosted OpenAI and Mistral models. The local set includes size ladders for Granite 4, Llama 3.2, Qwen 3.5, Qwen 3, and Ministral 3, enabling within-family TABLE I MODEL IDENTIFIERS AS RUN. THE17LOCALOLLAMA MODELS RUN ONCE PER CASE AND CONDITION,WITH SIZES AND QUANTISATION AS REPORTED BYOLLAMA. THE13 API-HOSTED MODELS RUN THREE TIMES PER CASE;THEIR SIZES AND QUANTISATION ARE UNPUBLISHED,AND THEIR RELEASE DATES APPEAR INTABLEII. HOSTED IDENTIFIERS ARE THOSE SENT TO EACHAPI,RESOLVED BY THE PROVIDERS IN SEPTEMBER–OCTOBER2026. †cogito:14b-v1-preview-qwen-q4_K_M IS POST-TRAINED FOR AGENTIC TOOL USE FROM THE SAME QWEN2.5-14BBASE ASqwen2.5:14b-instruct-q4_K_M. Family Tag Size Quant. Granite 4granite4:350m0.35B BF16 granite4:1b1.6B BF16 granite4:3b3.4B Q4 K M Llama 3.2llama3.2:1b1.2B Q8 0 llama3.23.2B Q4 K M Qwen 2.5qwen2.5:14b-instruct-q4_K_M14.8B Q4 K M cogito:14b-v1-preview-qwen -q4_K_M† 14.8B Q4 K M

## 28 PDF p. 4: 1685202688. Identify which service was (144f279dfe847049:p4:28:02cda269d66d)
Qwen 3.5qwen3.5:0.8b0.87B Q8 0

## 29 PDF p. 4: 1685202688. Identify which service was (144f279dfe847049:p4:29:b9f9e163989d)
qwen3.5:2b2.3B Q8 0 qwen3.5:4b4.7B Q4 K M qwen3.59.7B Q4 K M Qwen 3qwen3-4b-ctx32k4.0B Q4 K M qwen3:14b14.8B Q4 K M Ministral 3ministral-3:3b3.8B Q4 K M ministral-3:8b8.9B Q4 K M ministral-3:14b13.9B Q4 K M Mistral NeMomistral-nemo:12b-instruct-2407 -q4_K_M 12.2B Q4 K M OpenAI (API)gpt-4o-mini– – gpt-4.1-nano– – gpt-4.1-mini– – gpt-5.4-nano– – gpt-5.4-mini– – gpt-5.6-luna– – gpt-6-luna– – Mistral (API)codestral-latest– – ministral-3b-latest– – ministral-8b-latest– – ministral-14b-latest– – mistral-small-latest– – mistral-large-latest– – scale comparisons, and 12–15B models for approximate cross- family and post-training comparisons.qwen2.5:14band cogito:14bshare a base checkpoint but differ in post- training; a third model on that base, the code-specialised qwen2.5-coder:14b, was excluded after a pilot in which it emitted no parseable tool call. Table I lists the model identifiers as run, with local parameter counts and quantisation. Local models are served through Ollama 0.30.4 on an Apple M4 system with 24 GB of unified memory, with approximately 16 GiB available to the GPU. Each local model is run once per case and condition at temperature 0 with a 32k-token context. Default reasoning is disabled for Qwen 3 and Qwen 3.5; this configuration is recorded in the replication materials. The hosted set comprises seven OpenAI and six Mistral models spanning releases and price tiers, including code- specialised Codestral and three Ministral checkpoints also

## 30 PDF p. 4: 1685202688. Identify which service was (144f279dfe847049:p4:30:12e0816faf11)
evaluated locally at four-bit precision. Each hosted model runs three times per case and condition to capture API vari- ability. Differences in repetition, infrastructure, and metadata preclude controlled local–hosted comparisons. Hosted models

## 31 PDF p. 5: 1685202688. Identify which service was (144f279dfe847049:p5:31:2d9e37d54af6)
run at temperature 0 with at most 4,096 output tokens; gpt-5.6-lunaaccepts no temperature setting and runs at the provider default, andgpt-6-lunaruns with reasoning disabled, as its API requires for tool calls. Table II reports their release dates. F . Outcome Measures and Trajectory Coding We measure diagnostic performance using service (primary) and fault-type accuracy (Section III-A), and derive transcript- based behavioural measures to explain accuracy differences. Incode, we record sandbox use, call counts, traceback rates, final-answer fallback, and whether generated Python compares pre- and post-injection telemetry. We also measure input-token consumption in both telemetry-enabled conditions. Inanalysis, we count analysis-tool calls and classify each run’s prediction against the BARO rule (Section III-C). Arelay selects the rule’s correct top service; afixidentifies the true ser- vice when the rule is wrong;follows wrongrepeats its incorrect top service; and abad overridereplaces its correct prediction with an incorrect service. A different wrong service when the rule is also wrong is coded asother, and a missing service prediction asempty. Anoverrideselects a service other than the rule’s top choice and ischeckedif the agent first queries scores or summary statistics for its selected service. These run-level measures derive from recorded tool calls, outputs, and final answers, capturing ranking adherence, correction,

## 32 PDF p. 5: 1685202688. Identify which service was (144f279dfe847049:p5:32:3095d88e387d)
erroneous overrides, and targeted evidence inspection. G. Statistical Analysis We compare conditions using paired case-level outcomes within each model to account for case difficulty. For hosted models, correctness is averaged over three runs per case and condition. We report mean paired differences in service correctness with 95% percentile bootstrap confidence intervals from 10,000 resamples of the 47 case-level differences. We assess significance using two-sided exact sign tests on paired case-level outcomes, excluding ties, also for compar-

## 33 PDF p. 5: 1685202688. Identify which service was (144f279dfe847049:p5:33:18b8162880ee)
isons against the BARO rule. Holm’s correction [38] (α=

## 34 PDF p. 5: 1685202688. Identify which service was (144f279dfe847049:p5:34:2a9534f1b023)
0.05) is applied separately to each comparison family, code versus none and analysis versus code within each programme (local, OpenAI, Mistral), and analysis versus the BARO rule within the local programme; no correction pools comparison types or programmes. Unadjusted bootstrap intervals quantify effect magnitude and uncertainty; significance claims use Holm-corrected sign-testp-values. All inferential claims are therefore model-specific. Differ- ences in the magnitude or significance of contrasts across models are reported descriptively; we do not interpret them as evidence from a formal model-by-condition interaction test. H. Robustness and Reproducibility We assess stride-8 selection sensitivity by repeating the main service-accuracy comparisons on a second, disjoint subset, and the BARO rule on all eight. Results appear in Section IV-E. As an implementation sanity check, we eval- uate the BARO rule on RCAEval’s narrow telemetry using BARO’s Avg@5 metric [1]. Unlike the primary experiments using harder wide telemetry, this check uses narrow data where available; unlike the published BARO pipeline, the rule receives the benchmark injection timestamp. The anonymised replication package includes case lists, sensitivity subsets, prompts, harness and analysis-tool implementations, model configurations and available identifiers or digests, sandbox settings, raw trajectories, and scoring and statistical-analysis scripts. Only infrastructure failures are excluded; model- and

## 35 PDF p. 5: 1685202688. Identify which service was (144f279dfe847049:p5:35:8075b9ee4bf6)
tool-level failures in completed runs are retained. All exclu- sions and reasons are logged to enable reconstruction of the evaluated run set. IV. RESULTS We present the results by research question, examining diag- nostic accuracy (RQ1), model-dependent effects of telemetry access (RQ2), and agents’ use of statistical evidence (RQ3). Local and hosted models are analysed within their respective experimental programmes, without treating cross-group dif- ferences as controlled comparisons. We then assess statistical- reference validity and benchmark comparability, followed by sensitivity to case selection. A. RQ1: Diagnostic Accuracy Across Telemetry-Access Modes Table II and Fig. 3 report service accuracy across all 30 models and three telemetry-access modes. Without telemetry, local models achieved at most 0.15 accuracy, while hosted models reached at most 0.21. Uniform guessing among candi- date services yields approximately 0.05 expected accuracy. A retrospective upper bound for per-system constant predictions, obtained by selecting each system’s most frequently faulty service, is 0.234. All no-telemetry models score below this, consistent with expectations in the absence of telemetry. Telemetry access can substantially improve service locali- sation, but its benefits depend on the model and data access. Structured analysis yields the highest observed accuracy for 15 of 17 local models, led byqwen3.5:4b(0.66) andqwen3:14b

## 36 PDF p. 5: 1685202688. Identify which service was (144f279dfe847049:p5:36:11b16a9e4c67)
(0.60), compared with 0.40 for the BARO rule. The best local sandbox result is 0.55 (ministral-3:14b). Among hosted models, several OpenAI models reach 0.84–0.86 with code execution, while the highest analysis-mode accuracy is 0.77 (gpt-4.1-mini). Among hosted Mistral models, the maxi- mum accuracies are 0.54 with code and 0.52 with analysis. Section IV-B examines these model-dependent differences. Performance also varies by injected fault (Table III). For service localisation, local models using analysis tools average 0.42 on disk faults against the BARO rule’s 0.20, but 0.64 on memory faults against its 0.80. Fault-type identification gains less consistently from telemetry access. Mean local- model accuracy is 0.19 without telemetry, 0.16 with code, and 0.32 with analysis, against the rule’s 0.30 and a random baseline of 0.20. The analysis-mode gain is concentrated in memory faults (0.66 vs. 0.12 without telemetry), while disk (0.16) and packet loss (0.03) remain below random guessing. Section IV-C examines how statistical evidence relates to these errors.

## 37 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:37:bd871703a897)
TABLE II SERVICE ACCURACY OF30MODELS ACROSS THREE MODES,ALONGSIDE THE NON-LM BARORULE AND RANDOM GUESSING. HOSTED MODELS ARE ORDERED BY RELEASE AND THEN PRICE(SIZE PROXY). DIFFERENCE COLUMNS REPORT PAIRED CASE-LEVEL DIFFERENCES WITH95%BOOTSTRAP INTERVALS;pDENOTES TWO-SIDED EXACT SIGN TESTS. HOLM CORRECTION[38]IS APPLIED WITHIN EACH LOCAL OR HOSTED-PROVIDER BLOCK, REFLECTING SEPARATELY CONDUCTED EVALUATION PROGRAMMES. BOLD INDICATES EACH MODEL’S BEST MODE. Model Size Released none code analysis code−nonepanalysis−codep Local models, by family and size (one run per case)

## 38 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:38:274ccf7e5d15)
granite4:350m0.35B –0.110.04 0.06−0.06 [−0.15,+0.00]1+0.02 [+0.00,+0.06]1

## 39 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:39:02723f79be7b)
granite4:1b1.6B – 0.00 0.040.23+0.04 [+0.00,+0.11]1+0.19 [+0.06,+0.32]0.07

## 40 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:40:d15a079d89ac)
granite4:3b3.4B – 0.13 0.110.47−0.02 [−0.15,+0.11]1+0.36 [+0.19,+0.53]0.0024

## 41 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:41:db7380b0c353)
llama3.2:1b1.2B – 0.04 0.000.06−0.04 [−0.11,+0.00]1+0.06 [+0.00,+0.15]0.75

## 42 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:42:bca13a7ddac0)
llama3.23.2B – 0.09 0.040.34−0.04 [−0.15,+0.06]1+0.30 [+0.15,+0.45]0.01

## 43 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:43:54a470fa4e1b)
qwen2.5:14b14.8B – 0.13 0.110.34−0.02 [−0.13,+0.09]1+0.23 [+0.06,+0.40]0.096

## 44 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:44:b72679491af2)
cogito:14b14.8B – 0.06 0.020.51−0.04 [−0.13,+0.04]1+0.49 [+0.34,+0.64]<0.001

## 45 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:45:7edd8963e31b)
qwen3.5:0.8b0.87B – 0.00 0.000.40+0.00 [+0.00,+0.00]1+0.40 [+0.26,+0.55]<0.001

## 46 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:46:8b5734d14b51)
qwen3.5:2b2.3B – 0.00 0.000.40+0.00 [+0.00,+0.00]1+0.40 [+0.26,+0.55]<0.001

## 47 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:47:9ea09f7801fb)
qwen3.5:4b4.7B – 0.00 0.060.66+0.06 [+0.00,+0.15]1+0.60 [+0.45,+0.72]<0.001

## 48 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:48:adae5811e94d)
qwen3.59.7B – 0.13 0.170.47+0.04 [−0.09,+0.17]1+0.30 [+0.15,+0.45]0.01

## 49 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:49:c373777a2ee9)
qwen3-4b-ctx32k4.0B – 0.15 0.130.49−0.02 [−0.15,+0.11]1+0.36 [+0.19,+0.53]0.0044

## 50 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:50:9786352b69c5)
qwen3:14b14.8B – 0.06 0.230.60+0.17 [+0.06,+0.28]0.12+0.36 [+0.19,+0.53]0.0024

## 51 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:51:c114d2eeeb33)
ministral-3:3b3.8B – 0.06 0.040.53−0.02 [−0.11,+0.06]1+0.49 [+0.34,+0.64]<0.001

## 52 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:52:e6d536c43eff)
ministral-3:8b8.9B – 0.06 0.170.40+0.11 [+0.00,+0.21]1+0.23 [+0.04,+0.43]0.17

## 53 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:53:be7479877033)
ministral-3:14b13.9B – 0.090.550.49+0.47 [+0.32,+0.62]<0.001−0.06 [−0.26,+0.13]1

## 54 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:54:0c88d2471e76)
mistral-nemo:12b12.2B – 0.06 0.060.45+0.00 [−0.06,+0.06]1+0.38 [+0.23,+0.53]<0.001

## 55 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:55:1bf2c2c6e0f1)
OpenAI, by release then price (three repeats per case)

## 56 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:56:c95d70f666df)
gpt-4o-mini– Jul 2024 0.21 0.110.67−0.11 [−0.23,+0.01]0.45+0.56 [+0.42,+0.70]<0.001

## 57 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:57:b95897088131)
gpt-4.1-nano– Apr 2025 0.06 0.120.47+0.06 [−0.01,+0.13]0.18+0.35 [+0.23,+0.47]<0.001

## 58 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:58:f81da07cd22d)
gpt-4.1-mini– Apr 2025 0.15 0.630.77+0.48 [+0.35,+0.61]<0.001+0.13 [+0.01,+0.26]0.024

## 59 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:59:ccbe99d9c62c)
gpt-5.4-nano– Mar 2026 0.060.740.72+0.68 [+0.56,+0.79]<0.001−0.01 [−0.14,+0.11]1

## 60 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:60:dd33dfce26af)
gpt-5.4-mini– Mar 2026 0.100.840.52+0.74 [+0.62,+0.84]<0.001−0.32 [−0.45,−0.18]0.0046

## 61 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:61:eac9bf88ad3e)
gpt-5.6-luna– Jul 2026 0.070.840.74+0.77 [+0.67,+0.86]<0.001−0.09 [−0.21,+0.02]1

## 62 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:62:1097a24070d1)
gpt-6-luna– Sep 2026 0.010.860.72+0.84 [+0.75,+0.92]<0.001−0.13 [−0.26,−0.02]1

## 63 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:63:b83a34b44cbf)
Mistral, by release then price (three repeats per case)

## 64 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:64:53e545486d72)
codestral-latest– Aug 2025 0.11 0.180.46+0.06 [−0.03,+0.16]0.064+0.28 [+0.12,+0.45]0.21

## 65 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:65:429f3373d5de)
ministral-3b-latest– Dec 2025 0.06 0.210.50+0.15 [+0.08,+0.22]<0.001+0.29 [+0.13,+0.45]0.29

## 66 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:66:4aee6fa694b8)
ministral-8b-latest– Dec 2025 0.06 0.230.52+0.17 [+0.06,+0.28]0.0017+0.28 [+0.12,+0.45]0.29

## 67 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:67:197d2eec801c)
ministral-14b-latest– Dec 2025 0.080.540.43+0.46 [+0.35,+0.57]<0.001−0.11 [−0.26,+0.04]0.77

## 68 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:68:97a5d38f1758)
mistral-small-latest– Mar 2026 0.08 0.380.48+0.30 [+0.18,+0.41]<0.001+0.10 [−0.04,+0.23]1

## 69 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:69:095dc1fdb659)
mistral-large-latest– Jun 2026 0.08 0.400.45+0.32 [+0.21,+0.42]<0.001+0.06 [−0.09,+0.21]1

## 70 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:70:a41b67665b59)
BARO rule (no LM) – – 0.40 Random guess – – 0.05 Direct comparison with published BARO accuracies is limited by differences in scoring (exact top-1 versus Avg@5), telemetry representation for Sock Shop and Train Ticket, fault coverage, and use of the known injection timestamp. Section IV-D examines these differences. RQ1 Conclusion.Diagnostic accuracy varied by model and telemetry-access mode, and service localisation was poor without telemetry. For local models, analysis generally out- performed code, peaking at 0.66 accuracy versus the BARO rule’s 0.40, while few benefited from code. Hosted models reached 0.86 with code and 0.77 with analysis. Fault-type identification remained difficult and varied considerably by fault type. Local models averaged 0.32 with analysis, 0.16 with code, and 0.19 without telemetry. B. RQ2: Model-Dependent Effectiveness of Code and Struc- tured Analysis Table II reports paired case-level differences with unad- justed 95% bootstrap confidence intervals and Holm-adjusted exact sign-testp-values. Among 17 local models, only ministral-3:14bsignificantly improved with code over no

## 71 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:71:947d5de4d307)
telemetry, from 0.09 to 0.55 (+0.47[0.32, 0.62],p <0.001).

## 72 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:72:3fcdf29bc5d0)
Conversely, analysis significantly outperformed code for 11 models, with the largest gain forqwen3.5:4b, from 0.06

## 73 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:73:eee6ac292416)
to 0.66 (+0.60[0.45, 0.72],p <0.001). Among the 17

## 74 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:74:1ad403d3fc81)
local models in analysis mode, onlyqwen3.5:4bsignificantly outperformed the BARO rule in a separate paired comparison

## 75 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:75:1c7ea4657dd4)
after correction (+0.26[0.13, 0.38],p= 0.0073). This

## 76 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:76:c5ff5b6d5a17)
comparison can be reproduced using the case-level trajectories and statistical scripts in the anonymised replication package. Hosted models exhibited different patterns. Five of seven OpenAI models significantly improved with code over no telemetry, while three performed significantly better with anal- ysis than with code. Conversely,gpt-5.4-minideclined from

## 77 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:77:46b33ddb5d8f)
0.84 with code to 0.52 with analysis (−0.32[-0.45, -0.18],

## 78 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:78:3f378fd304c6)
p= 0.0046). Five of six Mistral models significantly benefited

## 79 PDF p. 6: 1685202688. Identify which service was (144f279dfe847049:p6:79:cfed46daa327)
from code over no telemetry, but none showed a significant difference between code and analysis. Release timing alone did not explain code-mode effectiveness:gpt-4.1-nanoand

## 80 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:80:6cd15154d4da)
granite4:350m granite4:1b granite4:3b llama3.2:1b llama3.2 qwen2.5:14b cogito:14b qwen3.5:0.8b qwen3.5:2b qwen3.5:4b qwen3.5 qwen3-4b-ctx32k qwen3:14b ministral-3:3b ministral-3:8b ministral-3:14b mistral-nemo:12b local modelsBARO rulechance

## 81 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:81:f591d36c2229)
0.0 0.2 0.4 0.6 0.8

## 82 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:82:717809a54b6b)
service accuracy (47 cases) gpt-4o-mini gpt-4.1-nano gpt-4.1-mini gpt-5.4-nano gpt-5.4-mini gpt-5.6-luna gpt-6-luna codestral-latest ministral-3b-latest ministral-8b-latest ministral-14b-latest mistral-small-latest mistral-large-latest hosted models none code analysis Fig. 3. Service accuracy of all models across three modes, alongside the non-LM BARO rule and random guessing. Panels share an axis but differ in ordering, with local models ordered by family and size and hosted models, whose sizes are unpublished, by provider, release, and price. Neither is ranked by accuracy. Local models run once per case, hosted models three times. gpt-4.1-mini, both released in April 2025, achieved code accuracies of 0.12 and 0.63, respectively (Table II). These tests establish within-model effects; differences across models and experimental programmes remain descriptive, without a formal model-by-condition interaction test. Execution trajectories reveal distinct limitations (Table IV). Two local Llama models never invoked the sandbox, while Qwen 3.5 models frequently exhausted their turn budgets. Among local models invoking the sandbox in every case, traceback rates ranged from 14% to 95% without consis- tently tracking accuracy. An approximate source-code heuristic also identified seven models generating pre-/post-injection comparisons in 81–94% of sandbox-using cases, yet their service accuracies remained between 0.02 and 0.23. This

## 83 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:83:73a26b9a0faa)
heuristic detects relevant comparison logic in generated code, not necessarily successful execution. Tool invocation, and even apparently appropriate analytical code, were therefore TABLE III SERVICE AND FAULT-TYPE ACCURACY BY INJECTED FAULT. EACH MODE REPORTS THE MEAN ACROSS17LOCAL MODELS,WITH MINIMUM AND MAXIMUM IN BRACKETS,ALONGSIDE THEBARORULE. THE UPPER AND LOWER BLOCKS SHOW SERVICE AND FAULT-TYPE ACCURACY, RESPECTIVELY. RANDOM FAULT-TYPE GUESSING YIELDS0.20. FaultnRule none code analysis Service named correctly

## 84 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:84:3bd830b653aa)
cpu 9 0.33 0.05 [.00–.11] 0.11 [.00–.56] 0.37 [.00–.67]

## 85 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:85:1361aef912bc)
mem 10 0.80 0.06 [.00–.20] 0.14 [.00–.70] 0.64 [.00–1.00]

## 86 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:86:165eddfbf67c)
disk 10 0.20 0.09 [.00–.20] 0.12 [.00–.90] 0.42 [.10–.80]

## 87 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:87:b43e6c78f7ec)
delay 9 0.44 0.07 [.00–.22] 0.08 [.00–.33] 0.32 [.00–.56]

## 88 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:88:d3e228c92db7)
loss 9 0.22 0.07 [.00–.22] 0.07 [.00–.33] 0.26 [.00–.44]

## 89 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:89:c8b1b7386de7)
Fault type named correctly

## 90 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:90:14eeb0f6a366)
cpu 9 0.22 0.37 [.00–1.00] 0.38 [.00–1.00] 0.27 [.00–.56]

## 91 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:91:7d256581fda8)
mem 10 0.70 0.12 [.00–.70] 0.11 [.00–.90] 0.66 [.00–1.00]

## 92 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:92:b2c2d9bc6964)
disk 10 0.00 0.03 [.00–.30] 0.02 [.00–.30] 0.16 [.00–.60]

## 93 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:93:4d3b7e2c67eb)
delay 9 0.56 0.39 [.00–1.00] 0.21 [.00–.67] 0.44 [.00–.78]

## 94 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:94:93d9fbb7e59e)
loss 9 0.00 0.08 [.00–.78] 0.08 [.00–.33] 0.03 [.00–.56]

## 95 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:95:c3379b0c2d1b)
TABLE IV PYTHON SANDBOX USAGE.nDENOTES RUNS(47PER LOCAL MODEL; 141 PER HOSTED MODEL,WITH THREE REPEATS PER CASE).Used:RUNS INVOKING THE SANDBOX;crashed:FRACTION OF CALLS PRODUCING PYTHON TRACEBACKS;forced:RUNS OFFERED ONLY THE ANSWER TOOL, ON THE LAST TURN OR AFTER TWO REPLIES WITHOUT A TOOL CALL; empty:ANSWERS NAMING NO SERVICE. ACCURACY IS REPORTED OVERALL AND FOR SANDBOX-USING RUNS. ModelnUsed Crashed Forced Empty Acc. Acc. used Local models

## 96 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:96:45ff96e1304d)
granite4:350m47 15 0% 0 26 0.04 0.00

## 97 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:97:4260ef5f26e6)
granite4:1b47 47 95% 0 1 0.04 0.04

## 98 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:98:9e4c27895d13)
granite4:3b47 47 51% 0 12 0.11 0.11

## 99 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:99:7ec66ae415d9)
llama3.2:1b47 0 – 0 0 0.00 –

## 100 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:100:0b4a3261a70e)
llama3.247 0 – 0 0 0.04 –

## 101 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:101:e3457dc6db37)
qwen2.5:14b47 47 87% 2 1 0.11 0.11

## 102 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:102:390e456776dc)
cogito:14b47 16 30% 14 17 0.02 0.06

## 103 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:103:954011075f4f)
qwen3.5:0.8b47 33 60% 35 7 0.00 0.00

## 104 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:104:a0f8ae7d91a2)
qwen3.5:2b47 30 62% 47 0 0.00 0.00

## 105 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:105:0fc613da2eab)
qwen3.5:4b47 47 35% 46 33 0.06 0.06

## 106 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:106:3f4709054a69)
qwen3.547 47 14% 38 4 0.17 0.17

## 107 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:107:eba9eb4e9c87)
qwen3-4b-ctx32k47 37 49% 4 11 0.13 0.16

## 108 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:108:f74430f55248)
qwen3:14b47 47 29% 0 0 0.23 0.23

## 109 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:109:107d7726a0f4)
ministral-3:3b47 47 47% 0 9 0.04 0.04

## 110 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:110:161cf0728caf)
ministral-3:8b47 46 34% 1 3 0.17 0.17

## 111 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:111:11995646a60f)
ministral-3:14b47 47 25% 0 0 0.55 0.55

## 112 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:112:e6c62ec6e5af)
mistral-nemo:12b47 15 8% 36 19 0.06 0.13

## 113 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:113:8b7d1a3187ab)
OpenAI

## 114 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:114:584d4c001a37)
gpt-4o-mini141 141 7% 0 0 0.11 0.11

## 115 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:115:9eefe44e7065)
gpt-4.1-nano141 141 39% 0 13 0.12 0.12

## 116 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:116:5269eb18c6be)
gpt-4.1-mini141 141 6% 0 0 0.63 0.63

## 117 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:117:5950cd26c892)
gpt-5.4-nano141 141 1% 0 0 0.74 0.74

## 118 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:118:93bd0c3b0ba8)
gpt-5.4-mini141 141 6% 0 0 0.84 0.84

## 119 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:119:c0ecc32c4a8a)
gpt-5.6-luna141 141 2% 0 0 0.84 0.84

## 120 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:120:02e1fd87f00b)
gpt-6-luna141 141 0% 0 0 0.86 0.86

## 121 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:121:0cb39762e6f1)
Mistral

## 122 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:122:e1ac2d295157)
codestral-latest141 141 23% 0 0 0.18 0.18

## 123 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:123:e50861d9d7a6)
ministral-3b-latest141 141 47% 9 1 0.21 0.21

## 124 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:124:8dcfe45c2f2d)
ministral-8b-latest141 141 29% 0 0 0.23 0.23

## 125 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:125:63ff1c5b34f3)
ministral-14b-latest141 141 18% 1 0 0.54 0.54

## 126 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:126:5b512e82b157)
mistral-small-latest141 141 6% 5 0 0.38 0.38

## 127 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:127:4c739ca2f50d)
mistral-large-latest141 141 26% 0 0 0.40 0.40

## 128 PDF p. 7: 1685202688. Identify which service was (144f279dfe847049:p7:128:89d8a86a0b06)
insufficient for reliable diagnosis. The same holds for fault- type identification, where code achieves a mean accuracy of 0.16 across local models, below both analysis (0.32) and no telemetry (0.19) (Table III). All hosted models invoked the sandbox in every run, al- though invocation alone did not ensure accuracy. For example,

## 129 PDF p. 8: 1685202688. Identify which service was (144f279dfe847049:p8:129:5701a1cb11e5)
only 7% ofgpt-4o-mini’s sandbox calls produced trace- backs, yet its code-mode accuracy was just 0.11 (Table IV). qwen2.5-coder:14b, a code-specialised model screened in 12 pilot runs on six cases, failed to emit parseable tool calls, while hosted Codestral achieved only 0.18 accuracy with code. For three related Ministral checkpoints, local quantised and hosted code accuracies were 0.04 versus 0.21 at 3B, 0.17 versus 0.23 at 8B, and 0.55 versus 0.54 at 14B. Because serving configurations also differ, these results do not isolate quantisation effects; together with variation among similarly sized models, they offer no simple explanation of sandbox effectiveness based on scale or coding specialisation. The analysis tools could also reduce input-token consump- tion:qwen3.5:4bused a median of 33,861 input tokens per case with analysis versus 112,007 with code (Table V), though this benefit was not universal. Trajectory inspection and code review also revealed 12 harness defects; all were repaired, and the affected runs repeated, before the reported results. One defect accepted any JSON object in a reply as the final answer, ending runs early; it had heldministral-3:14b’s code accuracy at 0.15, and after repair the model reached 0.55. RQ2 Conclusion.The effectiveness of telemetry-access modes varied across models. Local models (17): Code significantly outperformed none for only one model, while analysis significantly outperformed code for 11. Hosted

## 130 PDF p. 8: 1685202688. Identify which service was (144f279dfe847049:p8:130:0385c1f1268b)
OpenAI models (7): Code significantly outperformed none for five; analysis significantly outperformed code for three but underperformed for one. Hosted Mistral models (6): Code significantly outperformed none for five, with no significant differences between analysis and code. Overall, tool invocation and executable code alone did not ensure accurate diagnosis. C. RQ3: Evidence Inspection and Ranking Overrides Table V decomposes local analysis-mode predictions rel- ative to the BARO rule. The rule identifies the correct top service in 19 of 47 cases, including only one of 15 Train Ticket cases, although the correct service is among the ten highest-ranked candidate services in 44 cases. Fifteen of 17 local models invoked an analysis tool, but they often followed incorrect rankings without correcting them. Evidence inspection and its outcomes varied across models. qwen3.5:4bretained all 19 correct reference predictions and corrected 12 of 28 errors without displacing a correct prediction. All 14 overrides were preceded by queries for the selected service’s statistics, although two remained incorrect. Similarly,qwen3:14bcorrected nine errors and checked all 13 overrides. By contrast,llama3.2checked none of its 29 overrides, corrected only three errors, and displaced six correct predictions. Inspection alone was insufficient:qwen2.5:14b checked all 26 overrides, but 20 were incorrect, including nine that displaced correct predictions. These observations

## 131 PDF p. 8: 1685202688. Identify which service was (144f279dfe847049:p8:131:22d94779d1ab)
associate targeted inspection with successful corrections in some trajectories without establishing causality. A Train Ticket disk fault illustrates a successful override. The ranking favoured memory counters of database services because flat pre-injection values inflated their anomaly scores. ministral-3:3binspected their before-and-after statistics, identified stable values, and instead selected the faulty ts-auth-servicebased on increased filesystem writes. Analysis-mode fault-type predictions also exhibited a corre- sponding bias towards memory faults. Across the 15 local models using the analysis tools, memory was predicted in 61 of 150 model–case predictions for disk faults and 88 of 135 for packet-loss faults. This pattern is consistent with the fault-type errors reported in Section IV-A. Hosted trajectories reveal a similar distinction. Across three repetitions of 47 cases, the rule is correct in 57 of 141 runs and incorrect in 84. Hosted models retain nearly all correct refer- ence predictions but differ in their corrections.gpt-4.1-mini corrected 51 incorrect rankings, whereasgpt-5.4-minicor- rected only 17 and followed the incorrect ranking in 52 runs. The latter’s analysis accuracy fell to 0.52, compared with 0.84 using code, as reported in Section IV-B. RQ3 Conclusion.Exceeding the BARO rule (correct in 19/47 cases) required overriding its ranking. Locally, qwen3.5:4bcorrected 12 errors without rejecting correct

## 132 PDF p. 8: 1685202688. Identify which service was (144f279dfe847049:p8:132:e67d09dd4ecd)
rankings, while others made incorrect overrides despite inspection. For each hosted model, the rule erred in 84/141 runs:gpt-4.1-minicorrected 51, whereasgpt-5.4-mini corrected 17 and followed 52 incorrect rankings. Evidence inspection can therefore support corrections without ensur- ing accurate diagnosis. D. Reference Validation and Benchmark Comparability As an implementation sanity check, we evaluated the BARO rule across telemetry representations and scoring metrics. On the same 47 evaluation cases, it achieves 0.40 exact top-1 accuracy (19/47) with wide telemetry, increasing to 0.60 under BARO’s Avg@5 metric. Substituting narrow telemetry where

## 133 PDF p. 8: 1685202688. Identify which service was (144f279dfe847049:p8:133:25fac9c44248)
available raises top-1 accuracy to 0.77 (36/47). With narrow

## 134 PDF p. 8: 1685202688. Identify which service was (144f279dfe847049:p8:134:916903fe0ec3)
telemetry where available and Avg@5 scoring, it achieves 0.94, 0.95, and 0.84 on Online Boutique, Sock Shop, and Train Ticket, respectively, compared with the published BARO

## 135 PDF p. 8: 1685202688. Identify which service was (144f279dfe847049:p8:135:64a82f235a90)
results of 0.86, 0.95, and 0.81 [1]. Online Boutique provides

## 136 PDF p. 8: 1685202688. Identify which service was (144f279dfe847049:p8:136:c741c225f07d)
only wide telemetry; the width difference therefore concerns Sock Shop and Train Ticket. This comparison does not constitute an exact reproduction of BARO’s published evaluation. The evaluations differ in case selection and fault coverage, since the original BARO study considers CPU, memory, delay, and packet-loss faults, whereas our subset also includes disk faults. The BARO rule also receives the known injection timestamp, whereas the published pipeline estimates change points. These differences, together with the scoring and telemetry choices, preclude direct comparison of absolute accuracies. Nevertheless, both telemetry-enabled modes and the BARO rule use the same wide telemetry and cases, preserving within-study compara- bility.

## 137 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:137:a79ac399f1d4)
TABLE V ANALYSIS-MODE OUTCOMES RELATIVE TO THEBARORULE.Calls:MEAN CALLS TO THE THREE ANALYSIS TOOLS PER CASE,EXCLUDING THE ANSWER TOOL.Relays:FOLLOWS A CORRECT TOP SERVICE;fixes:CORRECTLY OVERRIDES AN INCORRECT TOP SERVICE;follows wrong:REPEATS AN INCORRECT TOP SERVICE;bad override:REJECTS A CORRECT TOP SERVICE;other:ANOTHER WRONG SERVICE WHEN THE TOP SERVICE IS ALSO WRONG;empty:NO SERVICE NAMED. ACCURACY EQUALS RELAYS PLUS FIXES.Checked:OVERRIDES PRECEDED BY QUERIES FOR THE SELECTED SERVICE’S SCORES OR STATISTICS.TT:CORRECT DIAGNOSES AMONG15 TRAINTICKET CASES.Tokens:MEDIAN INPUT TOKENS PER CASE USING ANALYSIS TOOLS VERSUS THEPYTHON SANDBOX. Model Calls Relays Fixes Follows wrong Bad override Other Empty Checked TT Tokens (tools / sandbox)

## 138 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:138:73a2155ae47d)
granite4:350m0.0 1 2 0 11 26 7 0/39 0 813 / 1,360

## 139 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:139:db1a6daea3f8)
granite4:1b3.5 7 4 7 2 5 22 11/11 0 6,531 / 6,796

## 140 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:140:397050be5698)
granite4:3b3.5 19 3 21 0 4 0 6/7 2 5,644 / 3,742

## 141 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:141:76ab1397bc34)
llama3.2:1b0.0 1 2 0 17 26 1 0/45 0 1,693 / 645

## 142 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:142:7bda2f39083a)
llama3.21.4 13 3 5 6 20 0 0/29 0 2,404 / 928

## 143 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:143:94bb56d9d237)
qwen2.5:14b16.2 10 6 11 9 11 0 26/26 2 4,572 / 633

## 144 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:144:ef02ce865dd5)
cogito:14b10.5 18 6 18 1 4 0 11/11 4 20,830 / 1,908

## 145 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:145:2db36499ee2d)
qwen3.5:0.8b3.2 17 2 17 2 8 1 4/12 1 6,050 / 23,868

## 146 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:146:ec06e3c0e685)
qwen3.5:2b4.4 17 2 22 2 4 0 5/8 2 9,136 / 49,962

## 147 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:147:a82f816c7474)
qwen3.5:4b10.5 19 12 14 0 2 0 14/14 8 33,861 / 112,007

## 148 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:148:43109cd6d245)
qwen3.56.9 18 4 23 1 1 0 6/6 2 14,492 / 120,479

## 149 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:149:85e812e7c8a3)
qwen3-4b-ctx32k4.9 15 8 14 2 4 4 14/14 6 9,712 / 15,844

## 150 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:150:8a02ee22fbfe)
qwen3:14b5.8 19 9 15 0 4 0 13/13 6 9,866 / 4,960

## 151 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:151:aac6bafac415)
ministral-3:3b5.9 18 7 20 1 1 0 9/9 5 6,025 / 22,241

## 152 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:152:b9dfa9406ddc)
ministral-3:8b1.3 17 2 20 1 0 7 0/3 2 1,594 / 14,222

## 153 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:153:6c990e20cf1d)
ministral-3:14b3.4 19 4 20 0 4 0 8/8 2 5,398 / 14,859

## 154 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:154:664c95d89b6a)
mistral-nemo:12b3.6 15 6 15 3 6 2 12/15 5 4,713 / 3,121

## 155 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:155:f70b3894dc4d)
BARO rule – 19 – 28 – – – – 1 – E. Subset Sensitivity To assess sensitivity to case selection, we use the fact that starting a stride of 8 at each of the first eight cases yields eight disjoint subsets that partition RE1. The primary subset starts at the first case (offset 0), and we repeated the evaluation on offset 3, which shares no case with it. Together, the subsets cover all 75 service–fault combinations in RCAEval RE1, but only 94 of its 375 cases. As a reference check, the BARO rule achieves 0.404 accuracy on the primary subset and 0.392 across all 375 cases, ranging from 0.340 to 0.447 across the eight disjoint subsets. This variation motivates testing whether the model-specific findings persist under alternative case selection. We re-evaluated 20 models, all 17 local models and three hosted models chosen because they represent findings that are most exposed to case selection (gpt-5.4-mini,gpt-6-luna, andministral-14b-latest). Across model–mode combi- nations, accuracy changed by 0.025 on average between sub- sets, and the highest-accuracy mode remained unchanged for

## 156 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:156:c1c2e12f1261)
19 of 20 models. Among these 20 models, all 16 contrasts that

## 157 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:157:a7cf8ae03d81)
were significant on the primary subset retained their direction and Holm-adjusted significance on the disjoint subset. The sole change in mode preference concernedministral-3:14b, for which code led on the primary subset (0.55 versus 0.49 for analysis), whereas analysis narrowly led on the second (0.49 versus 0.47). Neither difference was significant, while the code-over-none gain persisted (+0.47 and +0.38, respectively). The service-accuracy contrasts thus withstand this change in case selection. V. DISCUSSION Allocation of analytical responsibility.The comparison be- tween code and analysis is a comparison of where analytical work is performed. In code mode, agents are responsible for formulating investigations over high-dimensional telemetry, executing them, recovering from failures, and interpreting results. In analysis mode, the harness performs a fixed sta- tistical computation, leaving agents to assess its relevance and select a diagnosis. Although prior work reports benefits from executable actions [9], our findings show that greater analytical flexibility alone does not ensure accurate diagnosis under the evaluated harness configurations. Invoking a sandbox or generating plausible analytical code does not establish successful execution or correct interpretation of the resulting evidence. Conversely, harness-computed statistics can make telemetry accessible to models that struggle with independent analysis, while constraining the analytical methods available

## 158 PDF p. 9: 1685202688. Identify which service was (144f279dfe847049:p9:158:cda108883e19)
to them. Harness design should therefore match analytical responsibility to demonstrated model capabilities, since neither autonomy nor precomputation suits every model. Evidence reliability and ranking dependence.The reliability of harness-computed evidence depends partly on the assump- tions of the underlying statistical method. BARO-derived tools rank anomalous metrics, but a high anomaly score does not necessarily identify the faulty service. Scoring artefacts can distort these rankings, while telemetry representation also affects the BARO rule. Although analysis mode does not state the rule’s decision, agents can still inherit its errors by treating the ranking as authoritative. The observed trajectories separate accessing evidence from interpreting it correctly, since some inspected overrides correct misleading rankings

## 159 PDF p. 10: 1685202688. Identify which service was (144f279dfe847049:p10:159:1b5047af3d15)
while others remain incorrect. Queries for supporting statistics show that evidence was requested; they do not show that it was interpreted correctly or independently verified. These find- ings motivate auditable interfaces exposing the scoring basis, supporting measurements, and competing service hypotheses, allowing agents to question rankings. Whether additional ev- idence checks or alternative presentations improve diagnostic accuracy requires further evaluation. Implications for agent-harness design and evaluation. Agent evaluations should treat the complete model–harness configuration as the unit of comparison, accounting for its analytical tools, execution environment, control logic, and answer protocol. Model characteristics or successful tool in- vocation alone cannot establish diagnostic competence, as ex- ecution traces may reveal failed calls, exhausted turn budgets, ineffective analytical code, or repeated reliance on rankings without inspecting supporting statistics. Evaluations should therefore combine diagnostic outcomes with trajectory-level measures and distinguish service localisation from fault-type identification, since improvements in one do not necessarily extend to the other. Harness correctness requires testing tool- call handling, execution control, and answer parsing, supported by trajectory auditing and reproducible configuration records. The identified and repaired harness defects illustrate how in-

## 160 PDF p. 10: 1685202688. Identify which service was (144f279dfe847049:p10:160:6c667b5e61f2)
frastructure failures can distort measured performance without revealing their causes in aggregate accuracy scores. A promis- ing direction is to adaptively combine structured evidence with independent code-based investigation when rankings are inconclusive or inconsistent. Such hybrid strategies remain untested and require evaluation of their diagnostic benefits, reliability, and computational costs. VI. THREATS TOVALIDITY Construct validity.We primarily measure diagnostic accu- racy through exact top-1 service matching, which does not capture the quality of explanations or operational usefulness of diagnoses. Trajectory measures also only approximate agent behaviour. Querying supporting statistics does not establish that they informed a prediction, and detecting pre-/post- injection comparisons in generated code does not guarantee successful execution or interpretation. We use these measures descriptively and draw no causal conclusions from them. Internal validity.The experimental conditions share cases, core prompts, turn budgets, and answer protocols, but differ in telemetry-access instructions, capabilities, and analytical re- sponsibility. Analysis mode exposes BARO-derived rankings, whereas code mode requires models to construct their own analyses. Observed differences therefore reflect these complete harness configurations and cannot be attributed to the tool interface alone. A common turn budget may also constrain

## 161 PDF p. 10: 1685202688. Identify which service was (144f279dfe847049:p10:161:7b8fbcd5bf9e)
code and analysis differently because they require different sequences of analytical actions. The BARO rule’s scoring arte- facts may further influence analysis-mode predictions. Twelve harness defects were identified and repaired, and the affected runs repeated, before the reported results. Although execution traces and configuration records support auditing, undetected implementation errors remain possible. Conclusion validity.The primary evaluation uses 47 cases, with one run per case for local models and three for hosted models. Unadjusted bootstrap intervals quantify uncertainty, while paired exact sign tests with Holm correction control multiple testing; estimates nevertheless remain sensitive to case selection and execution variability. A disjoint-subset evaluation reproduced the direction and significance of 16 con- trasts among 20 re-evaluated models, without independently validating all fault-type and trajectory findings. Cross-model differences are also descriptive; no formal model-by-condition interaction tests were conducted. External validity.The study uses injected faults from three RCAEval RE1 microservice systems, with known injection timestamps, candidate services, and fault types. Results may differ under naturally occurring incidents, other telemetry sources, or alternative statistical references. Local models are constrained by hardware, quantisation, and serving configu- rations, while hosted models use different infrastructures and

## 162 PDF p. 10: 1685202688. Identify which service was (144f279dfe847049:p10:162:9e77a64ef7dd)
repetition protocols. Consequently, local–hosted comparisons are not controlled, and the findings generalise only cautiously beyond the evaluated models, benchmark, and harness. VII. CONCLUSION This study shows that how analytical work is divided between language models and their harnesses substantially affects microservice root cause analysis. Among 17 local models, only one significantly benefited from code execution over no telemetry, whereas the analysis tools significantly outperformed code execution for 11 models. The best local model achieved 0.66 service accuracy against the BARO rule’s

## 163 PDF p. 10: 0.40. Conversely, three of the four 2026 OpenAI models (144f279dfe847049:p10:163:e18831a6c62f)
0.40. Conversely, three of the four 2026 OpenAI models reached 0.84–0.86 with code execution, while none of the six hosted Mistral models showed a significant difference between the two approaches. In a disjoint-subset evaluation of 20 models, all 16 contrasts that were significant for those models retained their direction and statistical significance. Trajectory analysis showed that some agents inspected and corrected erroneous statistical rankings, while others followed misleading evidence. One hosted model’s accuracy dropped significantly from 0.84 with code execution to 0.52 with the analysis tools. Harness design is therefore part of what an agent evaluation measures, and model–harness configurations should be assessed through both diagnostic outcomes and execution trajectories, since model characteristics alone are not enough to select them. While limited to one benchmark, harness, and statistical reference, this study motivates evaluat- ing alternative tasks and evidence mechanisms and developing predictors of effective model–harness configurations.
