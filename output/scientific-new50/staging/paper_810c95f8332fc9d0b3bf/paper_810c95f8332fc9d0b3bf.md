# PKET: A Transformer with Photonic Kernel Self-Attention for Rotating Machinery Fault Diagnosis

Authors: Ren-Xin Zhao
Source: https://manualmechanic.invalid/local-source/d7870262c1c64a56844e1f41b2dd80e9e1df2f34d1303136ba2b53737381c0e8
License: Not evaluated: local research policy
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (d7870262c1c64a56:p1:1:02cdc35e5e5a)
Abstract— Rotating-machinery fault diagnosis is challenged by interference and noise that mask weak fault signatures, speed-dependent changes that increase intra-class variability, and differing operating conditions between training and test data that can induce distribution shifts. To address this prob- lem, a Photonic Kernel Self-Attention Mechanism (PKSAM) is proposed and incorporated into a Transformer encoder to construct a Photonic Kernel Enhanced Transformer (PKET). PKSAM uses a shared query/key projection and a trainable photonic feature map. The photonic kernel self-attention score is the photonic query-key inner product, with the return-event probability defining each scalar kernel value; the pairwise values form a kernel Gram matrix that is positive semidefinite under exact kernel probabilities. PKSAM row-normalizes the kernel Gram matrix to produce nonnegative attention weights and ap- plies them to value vectors for aggregation. Five experiments on CWRU, JNU, MFPT, SEU, and UConn comprise a parameter- matched comparison, a held-out operating-condition evalu- ation, a noise-robustness evaluation under additive signal noise and photonic phase perturbation, different proportions of labeled training groups, and component ablations. In the parameter-matched comparison, PKET achieves the highest

## 2 PDF p. 1: Abstract (d7870262c1c64a56:p1:2:c07e845beea7)
average macro-F1 of 0.9284 ± 0.0689, whereas the quantum

## 3 PDF p. 1: Abstract (d7870262c1c64a56:p1:3:51288ce22bba)
self-attention baseline obtains a higher average macro-F1 in

## 4 PDF p. 1: Abstract (d7870262c1c64a56:p1:4:8ad8d7b0f1d6)
the held-out operating-condition evaluation, 0.6433 ± 0.2728

## 5 PDF p. 1: Abstract (d7870262c1c64a56:p1:5:47d92d1090a1)
versus 0.6191 ± 0.3198 for PKET. PKET also achieves the

## 6 PDF p. 1: Abstract (d7870262c1c64a56:p1:6:e68a3acb2bf0)
highest macro-F1 at signal-to-noise ratios of 20 dB and 10 dB and across proportions of labeled training groups from 10% to 100%. These results demonstrate that PKSAM provides a new research and practical approach for fault diagnosis of rotating machinery. Index Terms— machine learning, photonic machine learning, photonic kernel method, photonic kernel self-attention mecha- nism, rotating machinery fault diagnosis I. I NTRODUCTION V IBRATION-based fault diagnosis of rotating ma- chinery aims to identify machine conditions from measured vibration signals. However, these signals contain not only fault-related responses but also signal compo- nents originating from other mechanical components and disturbances introduced along the transmission paths [1]. For example, in compound bearing faults, interference from gear meshing components and noise may mask weak bearing fault frequencies [2], [3]. Under variable-speed operating conditions, this masking effect may become more pronounced due to speed-dependent shifts in bearing Ren-Xin Zhao is with the School of Computer Science, Xiangtan University (e-mail: rxz@alu.hdu.edu.cn). characteristic frequencies [4]–[6], spectral overlap, and amplitude modulation [7]. When interference and speed variations alter the signal characteristics associated with the same fault, intra-class variability increases, while the discriminability between different fault conditions may decrease [8]. More specifically, when the operating

## 7 PDF p. 1: Abstract (d7870262c1c64a56:p1:7:0fa955a22078)
conditions represented by the training and test data differ, these variations can induce distribution shifts, thereby challenging the generalization capability of diagnostic models under previously unseen operating conditions [9], [10]. Under variable-speed conditions, directly training a transfer learning model, such as ResNet-50, on raw signals may result in a training accuracy of less than 60%, as the inputs remain affected by speed variations [11]. In contrast, correcting the amplitude modulation caused by rotational speed changes improves the diagnostic accuracy by 34.7% [12]. Therefore, how to retain weak features related to faults and reduce their sensitivity to changes in operating conditions has become an urgent issue in fault diagnosis [13]. The solutions to the above challenges can be roughly divided into three technical routes. First, the target- free causal-gated domain-generalization method alleviates distribution shifts under unknown operating conditions by learning stable fault representations across operating domains [14], [15]. Second, the Teager energy operator- informed shrinkage residual network emphasizes impul- sive fault-related components and suppresses background noise, helping preserve weak fault signatures under low signal-to-noise conditions [16]. Third, the synergy-driven time-frequency adversarial network characterizes fault characteristic frequencies by jointly exploiting temporal and spectral information under variable-speed conditions

## 8 PDF p. 1: Abstract (d7870262c1c64a56:p1:8:ce917b5de96f)
[17]. However, the above three technical approaches still require trainable pairwise criteria to distinguish fault- related differences from those caused by speed and noise, as well as a long-range context aggregation mechanism between input-related signal segments. These two require- ments can be met by the Photonic Kernel Method (PKM) and the Transformer, respectively. On the one hand, PKM provides a trainable photonic criterion for distinguishing the above differences. First, PKM encodes vibration features containing fault response and background interference into photonic states, and transforms the differences between the two sets of features arXiv:2612.13788v1 [cs.LG] 8 Dec 2026

## 9 PDF p. 2: Abstract (d7870262c1c64a56:p2:9:4a1acc0ad271)
2 IEEE TRANSACTIONS ON INDUSTRIAL INFORMATICS into continuous similarity through photonic-state overlap, so that the subtle differences carried by weak fault responses can participate in pairwise comparisons [18]– [20]. Secondly, PKM can adjust the sensitivity of the aforementioned similarity to feature differences by regulat- ing photonic coding parameters, providing an adjustable scale for comparing amplitude and spectral differences caused by both speed modulation and fault variations [21]. Thirdly, PKM can train the adjustable similarity using fault diagnosis targets, making the adjustment of the com- parison scale constrained by fault category information, providing a categorical basis for identifying similar faults under changing operating conditions and distinguishing different fault states [22]. Therefore, PKM combines mea- surable similarity between photonic states, an adjustable comparison scale, and fault category constraints, providing clear pairwise criteria for evaluating the consistency and separability of fault features under changes in speed and disturbance. On the other hand, Transformer provides a direct way to establish a long-range context aggregation mechanism between input-related signal segments [23]. First, the Transformer establishes the correlation between vibration signal segments at different locations through self-attention, enabling fault responses that are far apart to participate in the diagnosis together, supplementing

## 10 PDF p. 2: Abstract (d7870262c1c64a56:p2:10:86331772c7fa)
the limited fault information in local signal segments [24]. Second, the Transformer adjusts the weights of the above cross-segment correlations according to the current input, so that the contribution of different signal segments to the diagnostic results can be adjusted with the changes in vibration characteristics caused by rotational speed and disturbance [25]. Third, the Transformer aggregates the information of each signal segment based on these correlation weights, and jointly represents the local fault mode with the global time features, providing contex- tual support for the identification of weak faults in the background of noise [26], [27]. Therefore, the Transformer combines cross-segment correlation, input-related weight allocation and global information aggregation to provide a long-range contextual mechanism for integrating fault information scattered in different signal segments under changes in rotational speed and disturbance [28]. Inspired by the above two aspects, it is easy to consider the following questions: 1) Can PKM be integrated with the self-attention mechanism of Transformer to construct a new model that combines pairwise discrimination and long- range information aggregation capabilities? 2) What is the mechanism by which this novel attention mechanism is integrated into Transformer? 3) How are the fault diagnosis performance, general- ization to held-out operating conditions and noise robustness of the new model?

## 11 PDF p. 2: Abstract (d7870262c1c64a56:p2:11:1cc4b810c0d4)
To address these questions, the main contributions are summarized as follows. • The Photonic Kernel Self-Attention Score (PKSAS) computes photonic query-key inner products, yield- ing kernel values that form a positive-semidefinite kernel Gram matrix under exact probabilities; the Photonic Kernel Self-Attention Mechanism (PKSAM) row-normalizes this matrix into attention weights and applies them to value vectors. • The Photonic Kernel Enhanced Transformer (PKET) integrates PKSAM into a Transformer encoder for rotating-machinery fault diagnosis. • Five experiments include a parameter-matched com- parison with classical and quantum Transformer base- lines, a held-out operating-condition evaluation, a noise-robustness evaluation, tests across proportions of labeled training groups, component ablations, and GPU simulation time on CWRU [29], JNU [30], MFPT [31], SEU [32], and UConn [33]. The remainder of this paper is organized as follows. Section II presents the mathematical principles of the Transformer and the foundations of PKM. Section III formulates PKSAM and presents the PKET architecture. Section IV describes the datasets and experimental set- tings and analyzes the results of the five experiments. Section V concludes the paper. II. P RELIMINARIES A. Transformer First, the Transformer represents an input sample as n ordered tokens. Its embedding layer maps token i to

## 12 PDF p. 2: Abstract (d7870262c1c64a56:p2:12:cb241270341d)
a content vector Ei ∈ Rd, and positional encoding Pi is

## 13 PDF p. 2: Abstract (d7870262c1c64a56:p2:13:ceaaf7459be0)
added to retain token order, producing the input sequence

## 14 PDF p. 2: Abstract (d7870262c1c64a56:p2:14:68aa526522ae)
In = (X1, . . . , Xn), (1)

## 15 PDF p. 2: Abstract (d7870262c1c64a56:p2:15:71a43363497e)
where Xi = Ei +Pi ∈ Rd. Second, for each head h, learned

## 16 PDF p. 2: Abstract (d7870262c1c64a56:p2:16:5cba6a8cba80)
projections form the query q(h)

## 17 PDF p. 2: Abstract (d7870262c1c64a56:p2:17:9ceb4d9e1b43)
i = W (h)

## 18 PDF p. 2: Abstract (d7870262c1c64a56:p2:18:b418bbcb7f3c)
Q Xi at destination i and the key k(h)

## 19 PDF p. 2: Abstract (d7870262c1c64a56:p2:19:9bfcbbe1cf63)
j = W (h)

## 20 PDF p. 2: Abstract (d7870262c1c64a56:p2:20:e057295186d2)
K Xj at source j, with W (h) Q , W (h)

## 21 PDF p. 2: Abstract (d7870262c1c64a56:p2:21:65c90c69b8fd)
K ∈

## 22 PDF p. 2: Abstract (d7870262c1c64a56:p2:22:a9168bfbfc43)
Rdk×d. Let Q(h), K(h) ∈ Rn×dk stack these query and

## 23 PDF p. 2: Abstract (d7870262c1c64a56:p2:23:664801d10ad4)
key vectors row-wise. Their pairwise scaled dot products form the score matrix, where s(h)

## 24 PDF p. 2: Abstract (d7870262c1c64a56:p2:24:331815261de5)
ij = S(h)

## 25 PDF p. 2: Abstract (d7870262c1c64a56:p2:25:1972c53fa16c)
ij measures the

## 26 PDF p. 2: Abstract (d7870262c1c64a56:p2:26:281014a57d8a)
compatibility of destination i with source j and √dk

## 27 PDF p. 2: Abstract (d7870262c1c64a56:p2:27:59d56258a8c2)
controls its scale, computed as S(h) = Q(h)(K (h))T/√dk

## 28 PDF p. 2: Abstract (d7870262c1c64a56:p2:28:78627fa555b2)
[34]. Third, each source token is projected to a value V (h)

## 29 PDF p. 2: Abstract (d7870262c1c64a56:p2:29:9bfcbbe1cf63)
j = W (h)

## 30 PDF p. 2: Abstract (d7870262c1c64a56:p2:30:32ac5d327a34)
V Xj using W (h)

## 31 PDF p. 2: Abstract (d7870262c1c64a56:p2:31:e52341b0b54c)
V ∈ Rdv×d; stacking these row-

## 32 PDF p. 2: Abstract (d7870262c1c64a56:p2:32:6890db7fcbe5)
wise gives V (h) ∈ Rn×dv . Using these scaled scores, row-

## 33 PDF p. 2: Abstract (d7870262c1c64a56:p2:33:476d298c9f9f)
wise softmax converts them into source weights, which multiply the value matrix. Concatenating the resulting

## 34 PDF p. 2: Abstract (d7870262c1c64a56:p2:34:e482270626d5)
head sequences over h = 1 , . . . , H and applying W O ∈

## 35 PDF p. 2: Abstract (d7870262c1c64a56:p2:35:2176e955116e)
Rd×Hd v gives the Multi-Head Attention (MHA) output sequence:

## 36 PDF p. 2: Abstract (d7870262c1c64a56:p2:36:560e60775348)
MHA(In) = Concat h[softmaxrow(S(h))V (h)](W O)T, (2)

## 37 PDF p. 2: Abstract (d7870262c1c64a56:p2:37:8b27d3eb1fae)
where H is the number of heads and dv is the value width. Therefore, the attention sublayer maps the input sequence to n context vectors, each combining information from all source positions according to its destination- specific weights. The Transformer encoder adds these outputs to the input and applies layer normalization, then applies a Feed-Forward Network (FFN) independently to each token and again performs residual addition and

## 38 PDF p. 3: Abstract (d7870262c1c64a56:p3:38:8e309ea0c69a)
R. ZHAO: PHOTONIC KERNEL SELF-ATTENTION FOR F AULT DIAGNOSIS 3

## 39 PDF p. 3: Abstract (d7870262c1c64a56:p3:39:a3ac5d010036)
layer normalization. The residual operation is R(H, Z) =

## 40 PDF p. 3: Abstract (d7870262c1c64a56:p3:40:fb8d2f70f960)
LayerNorm(H + Z), giving H (1) = R(In, MHA(In)). The

## 41 PDF p. 3: Abstract (d7870262c1c64a56:p3:41:ee2d43b013c1)
FFN expands each token from width d to dff , applies

## 42 PDF p. 3: Abstract (d7870262c1c64a56:p3:42:7fcacf71ed3b)
ReLU, and projects it back, FFN(u) = W2 ReLU(W1u +

## 43 PDF p. 3: Abstract (d7870262c1c64a56:p3:43:3278cfd2d8f0)
b1) + b2, where W1 ∈ Rdff ×d, W2 ∈ Rd×dff , and b1, b2

## 44 PDF p. 3: Abstract (d7870262c1c64a56:p3:44:8c6b9676978a)
are learned parameters. The block output is H (2) =

## 45 PDF p. 3: Abstract (d7870262c1c64a56:p3:45:0dd13bb3a61a)
R(H (1), FFN(H (1))); the resulting n tokens retain width d and proceed to the next encoder layer or task-specific output mapping. This separation between pairwise score construction and value aggregation provides a basis for introducing photonic kernel similarities into the attention mechanism. B. Photonic Kernel Method

## 46 PDF p. 3: Abstract (d7870262c1c64a56:p3:46:4b8041b97b5c)
Let |s⟩ = |s1, . . . , sm⟩ be a fixed, normalized m-

## 47 PDF p. 3: Abstract (d7870262c1c64a56:p3:47:dc00f971a300)
mode Fock input, with sr ∈ N0. A feature vector

## 48 PDF p. 3: Abstract (d7870262c1c64a56:p3:48:389f878af8e6)
x ∈ Rd is encoded by the unitary feature map as

## 49 PDF p. 3: Abstract (d7870262c1c64a56:p3:49:bcd038972bc7)
|φθ(x)⟩ = Uθ(x)|s⟩. The corresponding photonic projector

## 50 PDF p. 3: Abstract (d7870262c1c64a56:p3:50:8f1ee4091735)
is ρθ(x) = |φθ(x)⟩⟨φθ(x)|. To compare x and y, the

## 51 PDF p. 3: Abstract (d7870262c1c64a56:p3:51:fca22953f8da)
circuit applies the feature map for x, followed by the ad- joint feature map for y. Photon-Number-Resolving (PNR) detection at every output mode returns an occupation

## 52 PDF p. 3: Abstract (d7870262c1c64a56:p3:52:6b1e99c6a5e6)
vector t. The event t = s is the return event, and its

## 53 PDF p. 3: Abstract (d7870262c1c64a56:p3:53:569628b70638)
probability is the scalar kernel value (the photonic fidelity kernel) for the pair:

## 54 PDF p. 3: Abstract (d7870262c1c64a56:p3:54:63da28b872ef)
kθ(x, y) = |⟨s|U †

## 55 PDF p. 3: Abstract (d7870262c1c64a56:p3:55:22da62b139c2)
θ(y)Uθ(x)|s⟩|2, (3)

## 56 PDF p. 3: Abstract (d7870262c1c64a56:p3:56:771e9a6358dd)
where Uθ is the trainable photonic feature map. For m

## 57 PDF p. 3: Abstract (d7870262c1c64a56:p3:57:f660a6dbd069)
modes, a Phase Shifter (PS) on mode r is P Sr(φ) =

## 58 PDF p. 3: Abstract (d7870262c1c64a56:p3:58:73ce485a89b3)
exp(iφˆnr), where ˆnr = ˆa†

## 59 PDF p. 3: Abstract (d7870262c1c64a56:p3:59:0884d17ef2c5)
rˆar. A Beam Splitter (BS) coupling modes r and r + 1 is denoted by BSr. Let

## 60 PDF p. 3: Abstract (d7870262c1c64a56:p3:60:c29d7f38da76)
αx

## 61 PDF p. 3: Abstract (d7870262c1c64a56:p3:61:924915316be9)
lr = φlr(x) and αy

## 62 PDF p. 3: Abstract (d7870262c1c64a56:p3:62:ab5a847a73f9)
lr = φlr(y), and define Pl(x) =Qm

## 63 PDF p. 3: Abstract (d7870262c1c64a56:p3:63:7fcfd2c87fe1)
r=1 P Sr(αx

## 64 PDF p. 3: Abstract (d7870262c1c64a56:p3:64:6cc367349a23)
lr) and Bl = BS (l)

## 65 PDF p. 3: Abstract (d7870262c1c64a56:p3:65:93bb6faf3557)
m−1 · · · BS (l) 2 BS (l) 1 , where BS (l) r denotes the BS on modes r and r + 1 in layer

## 66 PDF p. 3: Abstract (d7870262c1c64a56:p3:66:af7aa158175b)
l. The feature map is Uθ(x) = B2P2(x)B1P1(x). Thus,

## 67 PDF p. 3: Abstract (d7870262c1c64a56:p3:67:304498114810)
each BS sequence couples neighboring pairs in the order

## 68 PDF p. 3: Abstract (d7870262c1c64a56:p3:68:c3169bc37049)
(1, 2), (2, 3), . . . ,(m−1, m), and each additional mode adds

## 69 PDF p. 3: Abstract (d7870262c1c64a56:p3:69:7ff76272b2a3)
one neighboring pair. As shown in Fig. 1, the x-dependent gates act first, and the y-dependent adjoint gates then act in reverse order. The gate symbols are listed in Tab. I. For finite-shot measurements, each kernel value is estimated by the relative frequency of the return event. For N encoded

## 70 PDF p. 3: Abstract (d7870262c1c64a56:p3:70:19d1ca4ca92a)
samples, let K be their kernel Gram matrix and ρa their

## 71 PDF p. 3: Abstract (d7870262c1c64a56:p3:71:1e049c9851d3)
projectors. By (3), K is the kernel Gram matrix under the Hilbert-Schmidt inner product; therefore, for every

## 72 PDF p. 3: Abstract (d7870262c1c64a56:p3:72:9f01ad73539c)
c ∈ CN , c†Kc = ∥ P

## 73 PDF p. 3: Abstract (d7870262c1c64a56:p3:73:7c539b45ba85)
a caρa∥2

## 74 PDF p. 3: Abstract (d7870262c1c64a56:p3:74:09b39f7d327e)
F ≥ 0, so the exact kernel

## 75 PDF p. 3: Abstract (d7870262c1c64a56:p3:75:53d6cd062b97)
Gram matrix is positive semidefinite. The return-event probability therefore supplies the scalar kernel value used by PKSAS for each query-key pair in the following section. III. P HOTONIC KERNEL ENHANCED TRANSFORMER This section presents the principle of PKSAM and describes the PKET architecture. A. Photonic Kernel Self-Attention Mechanism Definition 1 (Photonic Kernel Self-Attention Score): For each head h, a shared trainable query/key projection TABLE I PHOTONIC GATES USED IN THE PAIRWISE KERNEL CIRCUIT . Photonic Gate Mathematical Symbol Graphical Symbol

## 76 PDF p. 3: Abstract (d7870262c1c64a56:p3:76:7184abc30f27)
PS P Sr(φ) P S

## 77 PDF p. 3: Abstract (d7870262c1c64a56:p3:77:bcd765a2fd00)
BS BSr BS W (h)

## 78 PDF p. 3: Abstract (d7870262c1c64a56:p3:78:cf7ae3c85934)
Φ ∈ Rdk×d maps token Xi to query q(h)

## 79 PDF p. 3: Abstract (d7870262c1c64a56:p3:79:9ceb4d9e1b43)
i = W (h)

## 80 PDF p. 3: Abstract (d7870262c1c64a56:p3:80:7f33163995f8)
Φ Xi

## 81 PDF p. 3: Abstract (d7870262c1c64a56:p3:81:722c966e0bc2)
and key k(h)

## 82 PDF p. 3: Abstract (d7870262c1c64a56:p3:82:9ceb4d9e1b43)
i = W (h)

## 83 PDF p. 3: Abstract (d7870262c1c64a56:p3:83:9a544395ba44)
Φ Xi. Let θh denote the photonic

## 84 PDF p. 3: Abstract (d7870262c1c64a56:p3:84:792149844045)
parameters for head h, and let ρ(h)

## 85 PDF p. 3: Abstract (d7870262c1c64a56:p3:85:18ef1fcec8b2)
i and ρ(h)

## 86 PDF p. 3: Abstract (d7870262c1c64a56:p3:86:44c17e795ef1)
j be the projectors associated with the photonic encodings of query q(h) i and key k(h) j , respectively. The PKSAS between destination query i and source key j is their photonic Hilbert-Schmidt inner product:

## 87 PDF p. 3: Abstract (d7870262c1c64a56:p3:87:77c1c46ad106)
κ(h)

## 88 PDF p. 3: Abstract (d7870262c1c64a56:p3:88:c794d5690ab1)
ij = ⟨ρ(h)

## 89 PDF p. 3: Abstract (d7870262c1c64a56:p3:89:85bbfd526dcf)
i , ρ(h)

## 90 PDF p. 3: Abstract (d7870262c1c64a56:p3:90:f29b7da31d10)
j ⟩HS = Tr(ρ(h)

## 91 PDF p. 3: Abstract (d7870262c1c64a56:p3:91:bcc3fba197ad)
i ρ(h)

## 92 PDF p. 3: Abstract (d7870262c1c64a56:p3:92:e98653ed273a)
j ). (4)

## 93 PDF p. 3: Abstract (d7870262c1c64a56:p3:93:4e54df86262c)
The scalar κ(h)

## 94 PDF p. 3: Abstract (d7870262c1c64a56:p3:94:2120e5d26ec3)
ij is the kernel value (equivalently, the return-event probability under (3), with the query and key as its two inputs). Collecting all pairwise kernel

## 95 PDF p. 3: Abstract (d7870262c1c64a56:p3:95:fbae177712ac)
values forms the kernel Gram matrix G(h) = [ κ(h)

## 96 PDF p. 3: Abstract (d7870262c1c64a56:p3:96:a113912b2f8b)
ij ]n

## 97 PDF p. 3: Abstract (d7870262c1c64a56:p3:97:8911f5739ec8)
i,j=1.

## 98 PDF p. 3: Abstract (d7870262c1c64a56:p3:98:678814e99bdf)
The corresponding projectors induce the squared Hilbert- Schmidt distance:

## 99 PDF p. 3: Abstract (d7870262c1c64a56:p3:99:96d201e8006f)
∥ρ(h)

## 100 PDF p. 3: Abstract (d7870262c1c64a56:p3:100:b2734df606ad)
i − ρ(h)

## 101 PDF p. 3: Abstract (d7870262c1c64a56:p3:101:d3a3729dd5a2)
j ∥2

## 102 PDF p. 3: Abstract (d7870262c1c64a56:p3:102:d789a500d141)
F = 2(1 − κ(h)

## 103 PDF p. 3: Abstract (d7870262c1c64a56:p3:103:ac2e141bf287)
ij ), (5) The distance lies in [0,

## 104 PDF p. 3: Abstract (d7870262c1c64a56:p3:104:4ba002bdd74e)
√

## 105 PDF p. 3: Abstract (d7870262c1c64a56:p3:105:6ebd8d1bebba)
2] and vanishes exactly when the encoded states represent the same ray. This geometric comparison requires no separate trainable distance func- tion. Definition 2 (Photonic Kernel Self-Attention Mechanism): Given the kernel Gram matrix from Definition 1, PKSAM row-normalizes each row to obtain attention weights. For each head h, let r(h)

## 106 PDF p. 3: Abstract (d7870262c1c64a56:p3:106:47cb3f6d0511)
i = Pn

## 107 PDF p. 3: Abstract (d7870262c1c64a56:p3:107:1fc67942bbbc)
j=1 κ(h)

## 108 PDF p. 3: Abstract (d7870262c1c64a56:p3:108:475ac239dfe9)
ij be the row sum; then A(h)

## 109 PDF p. 3: Abstract (d7870262c1c64a56:p3:109:fbee06cb6d9e)
ij =

## 110 PDF p. 3: Abstract (d7870262c1c64a56:p3:110:77c1c46ad106)
κ(h)

## 111 PDF p. 3: Abstract (d7870262c1c64a56:p3:111:7adc823e49e0)
ij r(h) i , (6) For each source token j, the value projection is V (h)

## 112 PDF p. 3: Abstract (d7870262c1c64a56:p3:112:476e2622be22)
j =

## 113 PDF p. 3: Abstract (d7870262c1c64a56:p3:113:9fcfe122d9b0)
W (h) V Xj, where W (h)

## 114 PDF p. 3: Abstract (d7870262c1c64a56:p3:114:1afdcafa7178)
V ∈ Rdv×d. PKSAM applies the

## 115 PDF p. 3: Abstract (d7870262c1c64a56:p3:115:97016a5f8d93)
attention weights to these value vectors and sums over source tokens: o(h)

## 116 PDF p. 3: Abstract (d7870262c1c64a56:p3:116:10325ccc62ce)
i =

## 117 PDF p. 3: Abstract (d7870262c1c64a56:p3:117:2f1122e84492)
nX

## 118 PDF p. 3: Abstract (d7870262c1c64a56:p3:118:b2783091a3e9)
j=1

## 119 PDF p. 3: Abstract (d7870262c1c64a56:p3:119:ce1af5822670)
A(h) ij V (h) j . (7) Thus, PKSAS defines the scalar query-key similarity, whereas PKSAM includes its row normalization and the weighted value aggregation. The query-key photonic circuit is illustrated in Fig. 2. Theorem 1 (Kernel and normalization properties): Assume exact fidelity-kernel probabilities and unmasked self-attention, so every token, including itself, is included in each row. For a fixed head h, define the kernel

## 120 PDF p. 3: Abstract (d7870262c1c64a56:p3:120:c9ac1e87dba9)
Gram matrix G(h) = [ κ(h)

## 121 PDF p. 3: Abstract (d7870262c1c64a56:p3:121:a113912b2f8b)
ij ]n

## 122 PDF p. 3: Abstract (d7870262c1c64a56:p3:122:65b704c91adb)
i,j=1 and attention weights

## 123 PDF p. 3: Abstract (d7870262c1c64a56:p3:123:72b205920a29)
A(h) = [A(h)

## 124 PDF p. 3: Abstract (d7870262c1c64a56:p3:124:a113912b2f8b)
ij ]n

## 125 PDF p. 3: Abstract (d7870262c1c64a56:p3:125:859b1b71c5f2)
i,j=1. The kernel Gram matrix is symmetric

## 126 PDF p. 3: Abstract (d7870262c1c64a56:p3:126:1c1ba3d8528b)
positive semidefinite, with G(h)

## 127 PDF p. 3: Abstract (d7870262c1c64a56:p3:127:85c454ec4341)
ii = 1 and 0 ≤ κ(h)

## 128 PDF p. 3: Abstract (d7870262c1c64a56:p3:128:d91c77612f6a)
ij ≤ 1.

## 129 PDF p. 3: Abstract (d7870262c1c64a56:p3:129:c66c5be843fc)
Its row sums satisfy 1 ≤ r(h)

## 130 PDF p. 3: Abstract (d7870262c1c64a56:p3:130:60c30295893d)
i ≤ n. Consequently, A(h) is

## 131 PDF p. 4: Abstract (d7870262c1c64a56:p4:131:1c3eb3246355)
4 IEEE TRANSACTIONS ON INDUSTRIAL INFORMATICS · · · · · · · · · · · · |s1⟩ P S BS P S BS BS† P S† BS† P S† |s2⟩ P S BS P S BS BS† P S† BS† P S† |s3⟩ P S P S P S† P S† ... |sm−2⟩ P S P S P S† P S† |sm−1⟩ P S BS P S BS BS† P S† BS† P S† |sm⟩ P S P S P S† P S† Fig. 1. The photonic fidelity-kernel circuit for m modes. Each Bl applies adjacent-mode gates in the order BS (l) 1 , BS (l) 2 , . . . , BS (l) m−1. The diagram shows the first two and final adjacent pairs, with intervening modes and gates abbreviated by ellipses. The x-dependent feature map is followed by the y-dependent adjoint in reverse gate order. PNR detection is performed at every output mode, and the return-event probability is given by (3). Fig. 2. Integrated PKSAM workflow. The shared projection maps input tokens to queries and keys, whose photonic feature states are compared by the fidelity kernel. Each return-event probability is a kernel value; together, these values form the kernel Gram matrix, which is row-normalized into attention weights for value aggregation.

## 132 PDF p. 4: Abstract (d7870262c1c64a56:p4:132:9e29239d5afc)
nonnegative and row-stochastic, with 1/n ≤ A(h)

## 133 PDF p. 4: Abstract (d7870262c1c64a56:p4:133:77ed9717c727)
ii ≤ 1 and

## 134 PDF p. 4: Abstract (d7870262c1c64a56:p4:134:fd05a5df536c)
0 ≤ A(h)

## 135 PDF p. 4: Abstract (d7870262c1c64a56:p4:135:1ef50c6003c0)
ij ≤ 1/2 for i ̸= j. If D(h) = diag( r(h)

## 136 PDF p. 4: Abstract (d7870262c1c64a56:p4:136:88d9b312fdc1)
1 , . . . , r(h) n ), then A(h) is similar to the symmetric positive-semidefinite matrix D(h)−1/2G(h)D(h)−1/2; hence all eigenvalues of A(h) are real and lie in [0, 1]. In addition, A(h) is reversible

## 137 PDF p. 4: Abstract (d7870262c1c64a56:p4:137:6e10d6b44169)
with stationary distribution π(h)

## 138 PDF p. 4: Abstract (d7870262c1c64a56:p4:138:202b47590952)
i = r(h)

## 139 PDF p. 4: Abstract (d7870262c1c64a56:p4:139:1379bbdf1d31)
i / Pn

## 140 PDF p. 4: Abstract (d7870262c1c64a56:p4:140:b7fb92c0caee)
k=1 r(h)

## 141 PDF p. 4: Abstract (d7870262c1c64a56:p4:141:7e784f8bf7b5)
k , which need not be unique if the matrix is reducible. The guarantees above apply to exact kernel probabilities; independently sampled finite-shot estimates need not pre- serve symmetry or positive semidefiniteness. Proof. With the shared query/key projection, (3) gives G(h) as the kernel Gram matrix of the encoded tokens under the Hilbert-Schmidt inner product, hence it is posi- tive semidefinite. The normalized states give unit diagonal, and the kernel values lie in [0, 1]. If the feature map is non- injective, (5) can assign zero separation to distinct tokens.

## 142 PDF p. 4: Abstract (d7870262c1c64a56:p4:142:56ec1c60f10c)
The diagonal kernel value therefore gives 1 ≤ r(h)

## 143 PDF p. 4: Abstract (d7870262c1c64a56:p4:143:8a5a8da7c924)
i ≤ n. By

## 144 PDF p. 4: Abstract (d7870262c1c64a56:p4:144:34695f6c4154)
(6), the attention weights A(h) are nonnegative with unit row sums; the diagonal bounds follow from A(h)

## 145 PDF p. 4: Abstract (d7870262c1c64a56:p4:145:391cccfda09f)
ii = 1/r(h)

## 146 PDF p. 4: Abstract (d7870262c1c64a56:p4:146:2cb70a8a6028)
i ,

## 147 PDF p. 4: Abstract (d7870262c1c64a56:p4:147:f5cd3524a6e1)
while for i ̸= j, A(h)

## 148 PDF p. 4: Abstract (d7870262c1c64a56:p4:148:dddc27c7195a)
ij ≤ κ(h)

## 149 PDF p. 4: Abstract (d7870262c1c64a56:p4:149:6be43a469e77)
ij /(1 + κ(h)

## 150 PDF p. 4: Abstract (d7870262c1c64a56:p4:150:67e48ce992ba)
ij ) ≤ 1/2. Finally,

## 151 PDF p. 4: Abstract (d7870262c1c64a56:p4:151:d0b381827cb4)
A(h) = ( D(h))−1G(h), and its symmetric similar matrix

## 152 PDF p. 4: Abstract (d7870262c1c64a56:p4:152:8efd97140a36)
is (D(h))1/2A(h)(D(h))−1/2 = D(h)−1/2G(h)D(h)−1/2. Let

## 153 PDF p. 4: Abstract (d7870262c1c64a56:p4:153:73d5145e8684)
Z (h) = Pn

## 154 PDF p. 4: Abstract (d7870262c1c64a56:p4:154:b7fb92c0caee)
k=1 r(h)

## 155 PDF p. 4: Abstract (d7870262c1c64a56:p4:155:43ae4db257d9)
k . Symmetry of G(h) gives the detailed-

## 156 PDF p. 4: Abstract (d7870262c1c64a56:p4:156:10f968e7cc06)
balance identity π(h)

## 157 PDF p. 4: Abstract (d7870262c1c64a56:p4:157:c66a3c6058e0)
i A(h)

## 158 PDF p. 4: Abstract (d7870262c1c64a56:p4:158:9e3657500bb7)
ij = G(h)

## 159 PDF p. 4: Abstract (d7870262c1c64a56:p4:159:431f22095e2a)
ij /Z(h) = G(h)

## 160 PDF p. 4: Abstract (d7870262c1c64a56:p4:160:fc86798db688)
ji /Z(h) =

## 161 PDF p. 4: Abstract (d7870262c1c64a56:p4:161:12000ac5209f)
π(h)

## 162 PDF p. 4: Abstract (d7870262c1c64a56:p4:162:5039d7311aa1)
j A(h)

## 163 PDF p. 4: Abstract (d7870262c1c64a56:p4:163:14bcb46fba02)
ji , so π(h) is stationary. The right-hand side is

## 164 PDF p. 4: Abstract (d7870262c1c64a56:p4:164:e3054cd45701)
positive semidefinite by congruence, so the eigenvalues of A(h) are real and nonnegative. Row-stochasticity gives

## 165 PDF p. 4: Abstract (d7870262c1c64a56:p4:165:dfd365c08255)
∥A(h)∥∞ = 1 , and hence |λ| ≤ 1 for every eigenvalue,

## 166 PDF p. 4: Abstract (d7870262c1c64a56:p4:166:c11086b7f5d1)
proving the stated interval. □ Corollary 2 (Bounded value aggregation): By (7), for each head and destination token, the output lies in the

## 167 PDF p. 4: Abstract (d7870262c1c64a56:p4:167:63f807e5b3ac)
convex hull of {V (h)

## 168 PDF p. 4: Abstract (d7870262c1c64a56:p4:168:1fc97871a5cc)
j : 1 ≤ j ≤ n} and satisfies ∥o(h)

## 169 PDF p. 4: Abstract (d7870262c1c64a56:p4:169:577961c50858)
i ∥2 ≤

## 170 PDF p. 5: Abstract (d7870262c1c64a56:p5:170:d0609d0ac9a2)
R. ZHAO: PHOTONIC KERNEL SELF-ATTENTION FOR F AULT DIAGNOSIS 5

## 171 PDF p. 5: Abstract (d7870262c1c64a56:p5:171:0339fcba0155)
max1≤j≤n ∥V (h)

## 172 PDF p. 5: Abstract (d7870262c1c64a56:p5:172:7c6c8a5d42dc)
j ∥2. Proof. Theorem 1 gives nonnegative attention weights whose sum is one. Hence the head output is a convex combination of the value vectors, and the norm bound follows from the triangle inequality. □ The exact-probability guarantees above distinguish the kernel geometry from finite-shot estimation. Suppose that each unordered pair i < j is measured with N independent

## 173 PDF p. 5: Abstract (d7870262c1c64a56:p5:173:f898b5a693c2)
circuit shots, that bκ(h)

## 174 PDF p. 5: Abstract (d7870262c1c64a56:p5:174:3471818a9de4)
ij is the empirical frequency of the

## 175 PDF p. 5: Abstract (d7870262c1c64a56:p5:175:21b32284fcff)
return event, that bκ(h)

## 176 PDF p. 5: Abstract (d7870262c1c64a56:p5:176:5fbcd185809f)
ji = bκ(h)

## 177 PDF p. 5: Abstract (d7870262c1c64a56:p5:177:e5d280e5b3ea)
ij , and that bκ(h)

## 178 PDF p. 5: Abstract (d7870262c1c64a56:p5:178:af31a567cfbc)
ii = 1 . The

## 179 PDF p. 5: Abstract (d7870262c1c64a56:p5:179:c71ee12070df)
symmetrized estimate is bounded entrywise and retains the unit diagonal. Theorem 3 (Finite-shot error bounds): For a fixed head h, define the pairwise estimation error by ∆(h)

## 180 PDF p. 5: Abstract (d7870262c1c64a56:p5:180:4702641b44de)
ij := bκ(h)

## 181 PDF p. 5: Abstract (d7870262c1c64a56:p5:181:74ac727f5579)
ij − κ(h)

## 182 PDF p. 5: Abstract (d7870262c1c64a56:p5:182:c4e8ba0dbf27)
ij . For n ≥ 2 and

## 183 PDF p. 5: Abstract (d7870262c1c64a56:p5:183:02a1f3e3c059)
any ε > 0, the empirical kernel values satisfy

## 184 PDF p. 5: Abstract (d7870262c1c64a56:p5:184:58783155ad8a)
Pr (∃ i < j : |∆(h)

## 185 PDF p. 5: Abstract (d7870262c1c64a56:p5:185:82a975c69376)
ij | ≥ ε) ≤ n(n − 1) exp(−2N ε2).

## 186 PDF p. 5: Abstract (d7870262c1c64a56:p5:186:8f73a93e1bcf)
On the event that all pairwise errors are at most ε,

## 187 PDF p. 5: Abstract (d7870262c1c64a56:p5:187:c8bb12711dac)
define br(h)

## 188 PDF p. 5: Abstract (d7870262c1c64a56:p5:188:ef43a4ab30c6)
i = P

## 189 PDF p. 5: Abstract (d7870262c1c64a56:p5:189:1d17ae38245d)
j bκ(h)

## 190 PDF p. 5: Abstract (d7870262c1c64a56:p5:190:99b63f34030c)
ij and bA(h)

## 191 PDF p. 5: Abstract (d7870262c1c64a56:p5:191:e6f51f48a502)
ij = bκ(h)

## 192 PDF p. 5: Abstract (d7870262c1c64a56:p5:192:1621d00e7f33)
ij /br(h) i . Then maxi,j | bA(h) ij − A(h)

## 193 PDF p. 5: Abstract (d7870262c1c64a56:p5:193:9b47b14f282b)
ij | ≤ min{nε, 1}.

## 194 PDF p. 5: Abstract (d7870262c1c64a56:p5:194:9dabcdc5dd4b)
Proof. Each off-diagonal estimate is the mean of N

## 195 PDF p. 5: Abstract (d7870262c1c64a56:p5:195:c35805e85615)
independent Bernoulli variables with mean κ(h)

## 196 PDF p. 5: Abstract (d7870262c1c64a56:p5:196:a20ba769b7f0)
ij . The concentration inequality in [35] bounds the error proba-

## 197 PDF p. 5: Abstract (d7870262c1c64a56:p5:197:5f394bfefcba)
bility for one unordered pair by 2 exp(−2N ε2). There are

## 198 PDF p. 5: Abstract (d7870262c1c64a56:p5:198:de244d40939e)
n(n − 1)/2 such pairs, so the union bound gives the stated concentration bound. On the stated event, the exact and estimated row sums are both at least one because their diagonal entries equal one, and |br(h) i − r(h)

## 199 PDF p. 5: Abstract (d7870262c1c64a56:p5:199:c116acc264d7)
i | ≤ (n − 1)ε. For

## 200 PDF p. 5: Abstract (d7870262c1c64a56:p5:200:299f4cfbf30f)
any i, j, using 0 ≤ bκ(h)

## 201 PDF p. 5: Abstract (d7870262c1c64a56:p5:201:6574e9d7c1aa)
ij ≤ 1 and r(h)

## 202 PDF p. 5: Abstract (d7870262c1c64a56:p5:202:5d015bc6d39d)
i , br(h)

## 203 PDF p. 5: Abstract (d7870262c1c64a56:p5:203:ee37b0623712)
i ≥ 1 gives | bA(h)

## 204 PDF p. 5: Abstract (d7870262c1c64a56:p5:204:27b037bc9c99)
ij − A(h)

## 205 PDF p. 5: Abstract (d7870262c1c64a56:p5:205:cb47032b2f38)
ij | ≤ | bκ(h)

## 206 PDF p. 5: Abstract (d7870262c1c64a56:p5:206:42051c2f23ec)
ij −κ(h)

## 207 PDF p. 5: Abstract (d7870262c1c64a56:p5:207:259e2083cda1)
ij |/r(h)

## 208 PDF p. 5: Abstract (d7870262c1c64a56:p5:208:6dfd6cb718f8)
i +bκ(h)

## 209 PDF p. 5: Abstract (d7870262c1c64a56:p5:209:ad9bf0a67afe)
ij |r(h) i −br(h) i |/(r(h) i br(h) i ). Since |br(h) i − r(h)

## 210 PDF p. 5: Abstract (d7870262c1c64a56:p5:210:afcb0c6a0c0e)
i | ≤ (n − 1)ε, this is at most ε + (n − 1)ε = nε.

## 211 PDF p. 5: Abstract (d7870262c1c64a56:p5:211:a406a1539aa2)
Both attention-weight matrices are row-stochastic, so their entries differ by at most one; combined with this estimate, this gives the stated attention-error bound. □ Regardless of positive semidefiniteness, the symmetrized empirical kernel Gram matrix remains nonnegative with a unit diagonal, so its row-normalized attention weights are row-stochastic and the convex-hull bound in Corollary 2 continues to hold for the estimated attention weights. For PKET, each softmax-weighted head product in (2) is replaced by (7). B. Photonic Kernel Enhanced Transformer PKET adopts the Transformer encoder and replaces its self-attention sublayer with PKSAM, as shown in Fig. 3. First, let the model input consist of m features. The embedding layer maps each feature to a d-dimensional representation and prepends a trainable class token xcls to the sequence, yielding the embedding sequence

## 212 PDF p. 5: Abstract (d7870262c1c64a56:p5:212:28c55146d0b6)
raw_X = ( xcls, x1, . . . , xm), where n = m + 1. Next, let

## 213 PDF p. 5: Abstract (d7870262c1c64a56:p5:213:3e382dfed4ba)
p = (p1, . . . , pn) denote the positional encoding sequence.

## 214 PDF p. 5: Abstract (d7870262c1c64a56:p5:214:9f60b2b128be)
Applying (1) to the embeddings in raw_X and the positions in p yields the model input sequence, with X1 corresponding to the class token. The resulting sequence is processed by PKSAM with

## 215 PDF p. 5: Abstract (d7870262c1c64a56:p5:215:46269e87ce6f)
H heads and equal head and value widths, dh = dv =

## 216 PDF p. 5: Abstract (d7870262c1c64a56:p5:216:9c00d798b842)
Fig. 3. Transformer encoder architecture of PKET for rotating- machinery fault classification. d/H. Each head uses the shared query/key projection defined in Definition 1 and the value projection defined in Definition 2; its photonic parameters are independent across heads and shared across token pairs within each head. The kernel values are computed using (3), and collecting them gives the kernel Gram matrix. Equation (6) produces the attention weights, and (7) aggregates the value vectors into the head output. The head outputs are concatenated and projected as in (2). The resulting

## 217 PDF p. 5: Abstract (d7870262c1c64a56:p5:217:a3baf5b5d034)
sequence is denoted by o1 = (o1,1, . . . , o1,n). The first add

## 218 PDF p. 5: Abstract (d7870262c1c64a56:p5:218:ed94af7cc815)
& norm module in Fig. 3 adds o1 to In and applies layer

## 219 PDF p. 5: Abstract (d7870262c1c64a56:p5:219:fc64c204bbeb)
normalization, producing o2 = (o2,1, . . . , o2,n).

## 220 PDF p. 5: Abstract (d7870262c1c64a56:p5:220:6cedfd37523a)
Next, the position-wise FFN described above indepen-

## 221 PDF p. 5: Abstract (d7870262c1c64a56:p5:221:c6c1f44e9fce)
dently processes each o2,i, producing o3 = (o3,1, . . . , o3,n).

## 222 PDF p. 5: Abstract (d7870262c1c64a56:p5:222:b11f38b6d9fe)
The second add & norm module adds o3 to o2 and applies layer normalization, producing o4. Finally, the first vector in o4, corresponding to the class token, is extracted and denoted by hcls. The linear & softmax module in Fig. 3 maps hcls to the C-dimensional class space through a linear transformation and then

## 223 PDF p. 5: Abstract (d7870262c1c64a56:p5:223:cef76ad99470)
applies softmax to obtain the output probabilities bp =

## 224 PDF p. 5: Abstract (d7870262c1c64a56:p5:224:3f28b78f5ef3)
softmax(Wchcls + bc). Here, Wc ∈ RC×d and bc ∈ RC

## 225 PDF p. 5: Abstract (d7870262c1c64a56:p5:225:b53fe125f4a5)
are the weight matrix and bias of the linear classifier, respectively. The cth component bpc of bp represents the predicted probability that the input belongs to class c.

## 226 PDF p. 5: Abstract (d7870262c1c64a56:p5:226:de41281a39a4)
The final predicted class is by = arg maxc bpc.

## 227 PDF p. 5: Abstract (d7870262c1c64a56:p5:227:9434af4796d8)
IV. E XPERIMENTS PKET is evaluated on PyTorch, MerLin, and Deep- Quantum [36] for rotating machinery fault diagnosis using CWRU, JNU, MFPT, SEU, and UConn. The evaluation comprises five experiments.

## 228 PDF p. 6: Abstract (d7870262c1c64a56:p6:228:b559488299a5)
6 IEEE TRANSACTIONS ON INDUSTRIAL INFORMATICS • Experiment 1. PKET is evaluated in a parameter- matched comparison with three classical Transform- ers and three quantum Transformers under the same data partition and training settings. • Experiment 2. The held-out operating-condition eval- uation reserves one complete operating condition for testing. • Experiment 3. Noise robustness is evaluated under additive signal noise and photonic phase perturbation during inference. • Experiment 4. Performance is evaluated at five pro- portions of labeled training groups. • Experiment 5. The photonic fidelity term, PKSAS component, and precision setting are evaluated by controlled ablation. A. Datasets and Experimental Settings 1) Datasets : CWRU contains 2,862 windows from four bearing conditions and four loads. JNU contains 4,800 windows from four bearing conditions and three speeds. MFPT contains 3,202 windows from three bearing condi- tions and seven operating conditions. SEU contains 4,000 windows from five drivetrain conditions and two speed- load settings. UConn contains 936 samples from nine gear conditions. Each signal is divided into nonoverlapping 1,024-point windows and standardized by the mean and standard deviation of each window. The windows are divided by temporal groups into training, validation, and test sets with approximate proportions of 60%, 20%, and 20%. All classical and quantum models use the same five

## 229 PDF p. 6: Abstract (d7870262c1c64a56:p6:229:3343cf749341)
random seeds, 11, 23, 47, 71, and 101. Experiment 2

## 230 PDF p. 6: Abstract (d7870262c1c64a56:p6:230:5e83c356e3e1)
reserves CWRU load 3, JNU 800 r/min, MFPT condition 7, and SEU condition 30 Hz-2 V for testing. UConn is not used in Experiment 2 because it has one published operating condition. 2) Experimental Settings : The shared training settings are listed in Tab. II. All models use the same windows, data partitions, random seeds, batch size, fixed 50-epoch budget, optimizer, learning rate schedule, and evaluation metrics. Early stopping is not used, and the parameters obtained at epoch 50 are used for testing. The primary metric is macro-F1. Accuracy, balanced accuracy, macro- AUROC, parameter count, training time, and GPU simu- lation time are also recorded. Every mean and sample standard deviation is calculated from the five random seeds. The parameter-matched model settings are listed in Tab. III. All models use a 32-dimensional embedding, a one-layer Transformer encoder, four heads, and the same normalization and classifier. The FFN dimensions are adjusted to keep the trainable parameter difference within

## 231 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:231:e47c6f41ce9b)
100. The maximum difference is 38 parameters. PKET

## 232 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:232:fe4c61240939)
uses five photonic modes and the input state [1, 0, 1, 0, 1].

## 233 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:233:6ad487b93e4d)
The three quantum Transformers use four qubits. B. Experiment 1: Parameter-Matched Transformer Comparison In this parameter-matched comparison, PKET is com- pared with the six Transformer models in Tab. III under TABLE II EXPERIMENTAL SETTINGS . Item Setting Datasets CWRU, JNU, MFPT, SEU, and UConn Input Length and Patch Length 1,024 and 128 Training, Validation, and Test Partition Approximately 60%, 20%, and 20% by temporal group

## 234 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:234:3db0a5c15a9b)
Random Seeds 11, 23, 47, 71, and 101 for every model

## 235 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:235:a2eedd23000a)
Training Epochs 50 for every model Batch Size 16 Learning Rate 5.00 × 10−4 with cosine decay Optimizer and Weight Decay AdamW and 1.00 × 10−3 Embedding Dimension 32 Transformer Depth and Heads 1 and 4 Gradient Clip Norm 0.50 Photonic Modes and Input State

## 236 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:236:c23d632159f8)
Five and [1, 0, 1, 0, 1]

## 237 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:237:71ee4cb1e7c3)
Quantum Wires Four Execution Device NVIDIA L4 GPU with float32 the same input, data partition, random seeds, optimizer, and fixed 50-epoch training budget. Tab. IV reports the exact macro-F1 results, and Fig. 4 shows the validation- accuracy histories. (1) A verage performance. PKET ob-

## 238 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:238:9a5836ae30f4)
tains the highest macro-F1 of 0.9284 ± 0.0689, compared

## 239 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:239:b28017949e64)
with 0.8998±0.0851 for QSAM-1D and 0.8984±0.0878 for

## 240 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:240:8757427cfed6)
the Softmax Transformer. (2) Dataset-level performance. PKET obtains the highest macro-F1 on CWRU, JNU, MFPT, and SEU and ties for the highest result on UConn. Its dataset-level means are 1.0000, 0.8343, 0.9171, 0.8907, and 1.0000, respectively. (3) Training behavior. The validation-accuracy histories stabilize within the com- mon 50-epoch budget. At epoch 50, the mean validation accuracies of PKET on CWRU, JNU, MFPT, SEU, and

## 241 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:241:51f34c939a43)
UConn are 1.0000, 0.8115, 0.9078, 0.8738, and 1.0000,

## 242 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:242:5dcc3a303f7b)
giving the highest or tied-highest result on each dataset. (4) Statistical result. Paired Wilcoxon tests with Holm correction give adjusted p values below 1.38 × 10−4 for all six comparisons. C. Experiment 2: Held-Out Operating-Condition Evaluation In this held-out operating-condition evaluation, one operating condition from CWRU, JNU, MFPT, and SEU is reserved exclusively for testing, and all comparison models use the same source-condition training samples and held-out target-condition test samples. Tab. V reports the exact results. (1) Dataset-level performance. PKET obtains the highest macro-F1 on CWRU and JNU, with

## 243 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:243:aba749ea691e)
0.9992 ± 0.0019 and 0.8414 ± 0.0150, respectively, and

## 244 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:244:f80e96b07915)
obtains 0.3600 and 0.2760 on MFPT and SEU. (2) A verage

## 245 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:245:b36dce90b943)
performance. PKET obtains 0.6191 ± 0.3198, exceeding

## 246 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:246:04257155ae6b)
five of the six comparison models, while QSAM-1D ob-

## 247 PDF p. 6: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p6:247:d46b606ec080)
tains 0.6433 ± 0.2728. (3) Relative advantage. A veraged

## 248 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:248:a8900b775731)
R. ZHAO: PHOTONIC KERNEL SELF-ATTENTION FOR F AULT DIAGNOSIS 7 TABLE III PARAMETER -MATCHED MODEL CONFIGURATIONS FOR EXPERIMENT 1. Model Attention Mapping FFN Dimension Four-Class Parameters Parameter Difference

## 249 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:249:e7c72a20b969)
Softmax Transformer Scaled dot-product mapping 50 12,214 −26

## 250 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:250:5c8f479d899a)
Linear Transformer Positive linear mapping 50 12,214 −26

## 251 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:251:072aa4c62ba6)
TST-1D Class-token softmax mapping 50 12,278 +38

## 252 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:252:ae79cbe7c946)
HQViT-1D Quantum token mapping 46 12,258 +18

## 253 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:253:1e5d7c5de788)
Quixer-1D Quantum polynomial mapping 46 12,261 +21

## 254 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:254:c99fd5fbf87a)
QSAM-1D Quantum query-key-value mapping 90 12,270 +30

## 255 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:255:5cf588bd7897)
PKET PKSAM mapping 64 12,240 0

## 256 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:256:31ccd490d20e)
TABLE IV

## 257 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:257:93db5a065dcb)
MACRO -F1 IN EXPERIMENT 1, MEAN ± STANDARD DEVIATION .

## 258 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:258:18fb26aef7f6)
Model CWRU JNU MFPT SEU UConn Overall

## 259 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:259:2eff458955be)
Softmax Transformer 0.9699 ± 0.0111 0 .7702 ± 0.0140 0 .9070 ± 0.0306 0 .8472 ± 0.0477 0 .9979 ± 0.0047 0 .8984 ± 0.0878

## 260 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:260:532ea6649d14)
Linear Transformer 0.9823 ± 0.0049 0 .7866 ± 0.0185 0 .9078 ± 0.0369 0 .7761 ± 0.0465 0 .9989 ± 0.0024 0 .8903 ± 0.0995

## 261 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:261:438e0f9ad8be)
TST-1D 0.9839 ± 0.0091 0 .7563 ± 0.0248 0 .8869 ± 0.0232 0 .7699 ± 0.0441 1.0000 ± 0.0000 0.8794 ± 0.1073

## 262 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:262:6efe58f18826)
HQViT-1D 0.9749 ± 0.0093 0 .6074 ± 0.0186 0 .8290 ± 0.0271 0 .6567 ± 0.0644 0 .9853 ± 0.0163 0 .8106 ± 0.1629

## 263 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:263:e896d3456e7a)
Quixer-1D 0.9677 ± 0.0155 0 .6205 ± 0.0172 0 .8204 ± 0.0295 0 .6314 ± 0.0655 0 .9820 ± 0.0148 0 .8044 ± 0.1626

## 264 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:264:ba5d1b76e11b)
QSAM-1D 0.9824 ± 0.0092 0 .8003 ± 0.0188 0 .8788 ± 0.0422 0 .8375 ± 0.0487 1.0000 ± 0.0000 0.8998 ± 0.0851

## 265 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:265:fdc5fd2f5c61)
PKET 1.0000 ± 0.0000 0 .8343 ± 0.0210 0 .9171 ± 0.0404 0 .8907 ± 0.0242 1 .0000 ± 0.0000 0 .9284 ± 0.0689

## 266 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:266:af7963d3e6e0)
Fig. 4. Validation-accuracy histories over 50 epochs. Lines and shaded regions denote the mean and standard deviation across five random seeds. across the four datasets, the differences between PKET and HQViT-1D, Quixer-1D, Linear Transformer, Softmax

## 267 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:267:f6736df08e63)
Transformer, and TST-1D are +6.97, +6.89, +4.09, +3.86,

## 268 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:268:dfc6b6ffa617)
and +2.59 percentage points, respectively, while the differ- ence relative to QSAM-1D is −2.41 percentage points. (4) Cross-dataset variation. The standard deviations of these relative gains across datasets range from 4.48 to 12.44 percentage points, indicating that the magnitude of the relative gain depends on the held-out operating condition. D. Experiment 3: Noise-Robustness Evaluation For the noise-robustness evaluation, the models trained in Experiment 1 are evaluated without retraining under additive signal noise at Signal-to-Noise Ratios (SNRs) of

## 269 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:269:b44b3de7faff)
20 dB, 10 dB, 0 dB, and −5 dB. PKET is additionally

## 270 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:270:4bff0cb5b5bc)
evaluated under photonic phase perturbation at phase-

## 271 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:271:0c1970ae2dad)
perturbation levels of 0.00, 0.02, 0.05, and 0.10. Tab.

## 272 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:272:6f6f1a7880d1)
VI reports the exact additive-noise results, and Fig. 5 shows the phase-perturbation results. (1) Moderate-SNR performance. PKET obtains the highest macro-F1 at

## 273 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:273:1fc360a1316a)
SNRs of 20 dB and 10 dB, with 0.9197 ± 0.0802 and

## 274 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:274:c0d8677d215f)
0.8558 ± 0.1651, respectively. (2) Low-SNR performance.

## 275 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:275:3ac217f0c6fa)
At SNRs of 0 dB and −5 dB, PKET retains macro-F1

## 276 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:276:65ab6377a197)
values of 0.5264 ± 0.2729 and 0.3563 ± 0.2287, with greater

## 277 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:277:bdadcb7269ac)
cross-dataset dispersion than at the two higher SNRs. (3) Photonic phase perturbation. CWRU and UConn remain at 1.0000 across all four phase-perturbation levels. From level 0.00 to 0.10, the macro-F1 values change from 0.8343 to 0.8327 on JNU, from 0.9171 to 0.9137 on MFPT, and from 0.8907 to 0.8883 on SEU. The largest dataset-level decrease across the tested phase-perturbation levels is 0.0033. E. Experiment 4: Proportion of Labeled Training Groups In this experiment, the proportion of labeled training

## 278 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:278:bff70c41727d)
groups is set to 5%, 10%, 25%, 50%, or 100%, while the

## 279 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:279:692915067518)
validation and test sets remain fixed. Tab. VII reports the exact results across proportions, and Fig. 6 compares the gains from 5% to 100%. (1) Label efficiency. PKET obtains

## 280 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:280:565e77f553d5)
macro-F1 values of 0.6257, 0.6783, 0.8091, 0.8804, and

## 281 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:281:9231f6b6a143)
0.9284 as this proportion increases, and gives the highest

## 282 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:282:e35ce9bf109c)
result from 10% to 100%. (2) Performance at 5%. At a

## 283 PDF p. 7: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p7:283:611ce62f5f22)
5% proportion of labeled training groups, PKET obtains

## 284 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:284:7768dc1df177)
8 IEEE TRANSACTIONS ON INDUSTRIAL INFORMATICS TABLE V

## 285 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:285:cd5dc7f56528)
MACRO -F1 IN THE HELD -OUT OPERATING -CONDITION EVALUATION , MEAN ± STANDARD DEVIATION .

## 286 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:286:807101069a0d)
Model CWRU JNU MFPT SEU Overall

## 287 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:287:859708d64eff)
Softmax Transformer 0.9673 ± 0.0197 0 .7780 ± 0.0092 0 .3902 ± 0.0318 0 .1867 ± 0.0621 0 .5806 ± 0.3180

## 288 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:288:4d7bdcae9bfb)
Linear Transformer 0.9854 ± 0.0098 0 .8034 ± 0.0187 0.4060 ± 0.0134 0.1179 ± 0.0389 0 .5782 ± 0.3478

## 289 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:289:e8d92f71d6f1)
TST-1D 0.9709 ± 0.0107 0 .7717 ± 0.0208 0 .3962 ± 0.0410 0 .2343 ± 0.0616 0 .5933 ± 0.3022

## 290 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:290:f6d6d9963de8)
HQViT-1D 0.9475 ± 0.0307 0 .5925 ± 0.0443 0 .3933 ± 0.0807 0 .2646 ± 0.0995 0 .5495 ± 0.2720

## 291 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:291:a67039ebbbb1)
Quixer-1D 0.9636 ± 0.0173 0 .6068 ± 0.0304 0 .3773 ± 0.0798 0 .2531 ± 0.1093 0 .5502 ± 0.2847

## 292 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:292:11a3553f12e0)
QSAM-1D 0.9807 ± 0.0090 0 .8127 ± 0.0138 0 .3581 ± 0.0499 0.4215 ± 0.0965 0 .6433 ± 0.2728

## 293 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:293:134ea14bf575)
PKET 0.9992 ± 0.0019 0 .8414 ± 0.0150 0.3600 ± 0.0691 0 .2760 ± 0.0858 0 .6191 ± 0.3198

## 294 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:294:d87bd474972d)
TABLE VI

## 295 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:295:99d1ad4bd6ee)
MACRO -F1 UNDER ADDITIVE SIGNAL NOISE AT DIFFERENT SNR S, MEAN ± STANDARD DEVIATION .

## 296 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:296:f1b9a477410c)
Model SNR of 20 dB SNR of 10 dB SNR of 0 dB SNR of −5 dB

## 297 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:297:28643216fc4f)
Softmax Transformer 0.8934 ± 0.0930 0 .8370 ± 0.1595 0 .5513 ± 0.2666 0 .3631 ± 0.2344

## 298 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:298:fb5f12e76525)
Linear Transformer 0.8838 ± 0.1062 0 .8243 ± 0.1746 0 .5438 ± 0.2561 0 .3594 ± 0.2318

## 299 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:299:112eeca4646a)
TST-1D 0.8703 ± 0.1142 0 .8073 ± 0.1800 0.6058 ± 0.2453 0 .4352 ± 0.2039

## 300 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:300:0551004506c0)
HQViT-1D 0.8053 ± 0.1643 0 .7399 ± 0.1922 0 .2623 ± 0.0944 0 .1475 ± 0.0487

## 301 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:301:0a2c8b7b10e8)
Quixer-1D 0.8006 ± 0.1635 0 .7289 ± 0.1881 0 .2489 ± 0.0817 0 .1443 ± 0.0445

## 302 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:302:b152b05e293b)
QSAM-1D 0.8953 ± 0.0893 0 .8340 ± 0.1614 0 .5423 ± 0.2364 0 .3610 ± 0.2346

## 303 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:303:b66ea2755241)
PKET 0.9197 ± 0.0802 0 .8558 ± 0.1651 0.5264 ± 0.2729 0 .3563 ± 0.2287

## 304 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:304:cc64d14ee35e)
Fig. 5. Dataset-level PKET macro-F1 under photonic phase perturbation at different phase-perturbation levels. Lines and shaded regions denote the mean and standard deviation across five random seeds.

## 305 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:305:7bc4432a83d5)
0.6257 ± 0.2015; its mean across all five proportions is

## 306 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:306:416df8144b63)
0.7844, compared with 0.7597 for the strongest comparison model across the same proportions. (3) Performance gain. As the proportion of labeled training groups increases from 5% to 100%, the macro-F1 gain for PKET is 30.27 percentage points. The corresponding gains are 32.38 for QSAM-1D, 30.41 for the Softmax Transformer, 28.56 for the Linear Transformer, 25.52 for HQViT-1D, 25.23 for Quixer-1D, and 23.28 for TST-1D. These gains show substantial variation across datasets, as indicated by the standard-deviation error bars. (4) Stability. The standard deviation of PKET decreases from 0.2015 at a 5% proportion to 0.0689 at a 100% proportion. F. Experiment 5: Ablation and Graphics Processing Unit Simulation Time Test In this experiment, the complete PKET is compared with four variants that use isotropic precision, remove the PKSAS component, remove the photonic fidelity term, Fig. 6. Macro-F1 gain as the proportion of labeled training groups increases from 5% to 100%, averaged across five datasets. Error bars denote the standard deviation across datasets. or replace PKSAM with softmax attention. All variants use the same data partition, random seeds, and fixed 50-epoch training budget. Fig. 7 and Tab. VIII show the following results. (1) Dataset-level ablation. PKET

## 307 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:307:6d7d1a1e1747)
obtains macro-F1 values of 1.0000, 0.8343, 0.9171, 0.8907,

## 308 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:308:dbc99f1f2f52)
and 1.0000 on CWRU, JNU, MFPT, SEU, and UConn. Isotropic precision closely matches PKET, while removing PKSAS or the photonic fidelity term reduces performance on JNU, MFPT, and SEU but not on CWRU or UConn. Replacing PKSAM with softmax attention gives lower means on all five datasets, with decreases of 3.01, 6.41,

## 309 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:309:f071f3fe463f)
1.01, 4.35, and 0.21 percentage points, respectively. (2)

## 310 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:310:93e061bccf7e)
Component contribution. The overall macro-F1 of PKET

## 311 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:311:c7f945bfcaea)
is 0.9284 ± 0.0689, compared with 0.9238 ± 0.0728 without

## 312 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:312:45ceb6f4db5e)
the PKSAS component, 0.9214 ± 0.0761 without the

## 313 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:313:342db7ce29a1)
photonic fidelity term, and 0.8984 ± 0.0878 with softmax

## 314 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:314:751072643240)
replacement. Isotropic precision gives 0.9291 ± 0.0679. (3)

## 315 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:315:9ba412b2c285)
Statistical result. The Holm-adjusted p values reported in Tab. VIII are 0.0309 without the PKSAS component,

## 316 PDF p. 8: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p8:316:999187499b95)
0.0081 without the photonic fidelity term, and 1.84 × 10−4

## 317 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:317:989ccb068791)
R. ZHAO: PHOTONIC KERNEL SELF-ATTENTION FOR F AULT DIAGNOSIS 9 TABLE VII MACRO -F1 AT DIFFERENT PROPORTIONS OF LABELED TRAINING GROUPS .

## 318 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:318:d5c44fd01751)
Model 5% 10% 25% 50% 100%

## 319 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:319:10da56ff6b22)
Softmax Transformer 0.5943 ± 0.2157 0 .6224 ± 0.2257 0 .7503 ± 0.1734 0 .8344 ± 0.1316 0 .8984 ± 0.0878

## 320 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:320:cd6b062ff9cb)
Linear Transformer 0.6047 ± 0.2058 0 .6426 ± 0.2187 0 .7590 ± 0.1732 0 .8297 ± 0.1415 0 .8903 ± 0.0995

## 321 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:321:7c220d938223)
TST-1D 0.6466 ± 0.1829 0.6753 ± 0.2014 0 .7733 ± 0.1689 0 .8240 ± 0.1435 0 .8794 ± 0.1073

## 322 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:322:49a6cccabff5)
HQViT-1D 0.5554 ± 0.1714 0 .6067 ± 0.2060 0 .6864 ± 0.2001 0 .7555 ± 0.1930 0 .8106 ± 0.1629

## 323 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:323:02cf41fa83a8)
Quixer-1D 0.5521 ± 0.1678 0 .5979 ± 0.2008 0 .6868 ± 0.1978 0 .7544 ± 0.1899 0 .8044 ± 0.1626

## 324 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:324:3da7d5ef2dbb)
QSAM-1D 0.5760 ± 0.2361 0 .6211 ± 0.2616 0 .7145 ± 0.2055 0 .7998 ± 0.1588 0 .8998 ± 0.0851

## 325 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:325:e29c058775f5)
PKET 0.6257 ± 0.2015 0.6783 ± 0.2352 0 .8091 ± 0.1649 0 .8804 ± 0.1101 0 .9284 ± 0.0689

## 326 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:326:9b68bafc771a)
with softmax replacement, whereas the value for isotropic precision is 0.7451. (4) GPU simulation time. PKET requires 6.9684 ms per sample, compared with 0.0772 ms per sample for softmax replacement. Fig. 7. Dataset-level ablation macro-F1, reported as the mean and standard deviation across five random seeds. V. C ONCLUSION PKET integrates PKSAM into a Transformer encoder for rotating-machinery fault diagnosis under interference, noise, and changing operating conditions. Under exact kernel probabilities, its kernel Gram matrix is posi- tive semidefinite, and its attention weights aggregate value vectors within their convex hull. Five experiments on CWRU, JNU, MFPT, SEU, and UConn include a parameter-matched comparison and evaluate held-out op- erating conditions, noise robustness under additive signal noise and photonic phase perturbation, proportions of labeled training groups, and component ablations. PKET

## 327 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:327:6ec3104f6fc1)
achieves the highest average macro-F1 of 0.9284 ± 0.0689

## 328 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:328:fa87a320494d)
in the parameter-matched comparison, while QSAM-1D performs better in the held-out operating-condition eval-

## 329 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:329:9ace521bef24)
uation, with 0.6433±0.2728 compared with 0.6191±0.3198

## 330 PDF p. 9: 100. The maximum difference is 38 parameters. PKET (d7870262c1c64a56:p9:330:07c551e028af)
for PKET. PKET also achieves the highest macro-F1 under additive signal noise at SNRs of 20 dB and 10 dB and across proportions of labeled training groups from 10% to 100%; the largest dataset-level macro-F1 decrease across phase-perturbation levels under photonic phase perturbation is 0.0033. Replacing PKSAM with softmax attention lowers the mean macro-F1 on all five datasets.
