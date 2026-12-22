# An Integrated Deep Learning Method towards Fault Diagnosis of Hydraulic Axial Piston Pump

Authors: Shengnan Tang; Shouqi Yuan; Yong Zhu; Guangpeng Li
Source: https://doi.org/10.3390/s20226576
License: CC-BY-4.0
Changes: Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.

## 1 PDF p. 1: Abstract (12f7f8618e2bb106:p1:1:db4dbd084970)
Abstract: A hydraulic axial piston pump is the essential component of a hydraulic transmission system and plays a key role in modern industry. Considering varying working conditions and the implicity of frequent faults, it is di fficult to accurately monitor the machinery faults in the actual operating process by using current fault diagnosis methods. Hence, it is urgent and significant to investigate effective and precise fault diagnosis approaches for pumps. Owing to the advantages of intelligent fault diagnosis methods in big data processing, methods based on deep learning have accomplished admirable performance for fault diagnosis of rotating machinery. The prevailing convolutional neural network (CNN) displays desirable automatic learning ability. Therefore, an integrated intelligent fault diagnosis method is proposed based on CNN and continuous wavelet transform (CWT), combining the feature extraction and classification. Firstly, CWT is used to convert the raw vibration signals into time-frequency representations and achieve the extraction of image features. Secondly, a new framework of deep CNN is established via designing the convolutional layers and sub-sampling layers. The learning process and results are visualized by t-distributed stochastic neighbor embedding (t-SNE). The results of the experiment present a higher classification accuracy compared with other models. It is demonstrated that the proposed approach is effective and

## 2 PDF p. 1: Abstract (12f7f8618e2bb106:p1:2:946e6a74c3a8)
stable for fault diagnosis of a hydraulic axial piston pump. Keywords: convolutional neural network; continuous wavelet transform; intelligent fault diagnosis; hydraulic axial piston pump

## 3 PDF p. 1: 1. Introduction (12f7f8618e2bb106:p1:3:96c12780daa7)
1. Introduction Owing to the advantages of fast response, high power density and high stability, hydraulic transmission systems play a critical role in industry [ 1–3]. The hydraulic axial piston pump is considered the critical power source of the hydraulic transmission system, and it is meaningful to ensure its stable operation. On account of the severe conditions of high temperature, high pressure and heavy working load, the incident and unexpected faults may lead to enormous economic losses and potential safety impacts [4–6]. Therefore, it is significant and valuable to exploit the e ffective and accurate fault diagnosis methods for the stability and reliability of the system. In light of fault diagnosis in hydraulic axial piston pumps, numerous studies have been emphasized conventional methods [7,8]. Traditional fault diagnosis methods are mainly based on the analysis of the mechanism, characteristic frequency or the extraction of fault feature. In consideration of the fuzzy fault characteristics and complex structure of the pump, it is difficult to use traditional subjective manual diagnosis methods to exactly achieve its fault diagnosis. Sensors 2020, 20, 6576; doi:10.3390/s20226576 www.mdpi.com /journal/sensors

## 4 PDF p. 2: 1. Introduction (12f7f8618e2bb106:p2:4:7442be6acc84)
With the development of artificial intelligence, intelligent fault diagnosis technologies have aroused increasing attention of researchers [9–11]. Intelligent diagnosis methods present the powerful processing capability for mechanical big data, which no longer rely on professional knowledge and diagnostic experience, as was previously the case. It is worth pointing out that machine learning based diagnostic methods are viewed as the typical representative. Amar et al. constructed a neural network model based on a vibration spectrum for bearing fault diagnosis [12]. As one of classical and popular machine learning methods, support vector machine (SVM) has been employed to achieve the non-linear classification [13–15]. Moreover, SVM based methods were employed to investigate the fault diagnosis of rotating machinery [16,17]. Contrastive analysis was performed by Han et al., primarily on random forest, annual neural networks, and SVM for fault diagnosis in rotating machinery [18]. Due to the limitations of traditional machine learning in feature extraction and model training, deep learning (DL) based technology motivates the investigation of intelligent fault diagnosis [19–21]. As one of the e ffective and precise DL methods, convolutional neural network (CNN) has been regarded as a potential tool for machinery fault diagnosis. The characteristics of weight sharing and down-sampling means that CNN outperforms other deep network models. To analyze the fault type

## 5 PDF p. 2: 1. Introduction (12f7f8618e2bb106:p2:5:8757e92c4d88)
and severity, a LiftingNet framework was developed, and the varying rotating speed and operation environment were taken into account [ 22]. Liang et al. used wavelet transform to accomplish the transformation of signal into images, and established CNN for fault classification [ 23]. By introducing a simplified shallow information fusion, a new CNN model was employed for fault diagnosis towards the high-speed train axle-box bearing [24]. The training time of the network was effectively reduced and the diagnostic performance was promoted in the meantime. By combining Hilbert–Huang transform (HHT) and CNN, Gao et al. developed a novel approach for fault diagnosis of micro-electromechanical system inertial sensors [25]. The proposed method presents remarkable performance in comparison to modern methods. In order to figure out the imbalanced distribution of machinery data, Lei et al. carried out a deep normalized CNN for bearing fault diagnosis [26]. Based on LeNet-5, new diagnostic methods were developed for the fault diagnosis of pumps, the ability of CNN in image processing was admirably demonstrated in the form of predicted fault classification results [21,27]. By integrating CNN and recurrent neural network, Shenfield et al. constructed a novel deep model for the fault detection and distinction of bearing [28]. Motivated by transfer learning, a new method called deep convolution domain-adversarial transfer learning was developed for fault diagnosis of rolling bearings [ 29].

## 6 PDF p. 2: 1. Introduction (12f7f8618e2bb106:p2:6:7a5e5fa30e13)
Based on the transfer learning model of ResNet-50, a multi-scale deep model was constructed for bearing fault diagnosis, enhancing the robustness and generalizability of the model [30]. Moreover, the proposed model was compared with many other models, SVM, CNN, CNN with maximum mean discrepancy (MMD) and so on. The advantage of the established model was fully proved. Inspired by the analysis of the single signals, Ye et al. constructed a new model based on deep neural network, employing the feature fusion on the signals from multi-channel sensors [31]. In contrast with other intelligent methods with signals from a single sensor, including the Back-Propagation neural network and SVM, the proposed method was demonstrated to be more effective and accurate for fault diagnosis. Using continuous wavelet transform (CWT) as a preprocessing method, a CNN was employed for bearing fault diagnosis [32]. To solve the problem of insu fficient fault data, a combined intelligent approach was developed based on CNN, nonlinear auto-regression neural network and CWT. The performance was verified by two imbalanced datasets, including bearing and gear [ 33]. By integrating CNN and an extreme learning machine, Chen et al. developed a novel method for fault diagnosis of gearboxes and motor bearings, using CWT for the conversion of raw signal [34]. As a prevailing dimension reduction algorithm in machine learning, t-distributed stochastic neighbor embedding

## 7 PDF p. 2: 1. Introduction (12f7f8618e2bb106:p2:7:39a7f287bfa9)
(t-SNE) has been employed for the visualization of the feature learned by the CNN model [ 35–37]. Although many studies based on DL methods have achieved some successful results for fault diagnosis of bearing and gearing, the research on pumps are still insufficient, especially for hydraulic axial piston pumps. Furthermore, owing to the complex structure and the difficulty in acquiring the fault data, it is a great challenge to accomplish the precise fault diagnosis of a hydraulic axial piston pump.

## 8 PDF p. 3: 1. Introduction (12f7f8618e2bb106:p3:8:c2f23b9c811e)
In this paper, three key contributions are made in the following: (1) Known as one of the most widely-used rotating machinery in many fields, fault diagnosis of hydraulic axial piston pumps is considered to be necessary and significant in engineering applications. Moreover, the present intelligent fault diagnosis methods are mainly focused on the bearing, gearing and gearbox, the research on hydraulic axial piston pumps is lacking. (2) In consideration of the superiority of wavelet transform in nonlinear signal processing, CWT is integrated into the approach to achieve the transformation of the time-frequency representations from raw vibration signals. (3) The limitations of traditional diagnostic methods and common intelligent fault diagnosis approaches are effectively overcome, the proposed diagnosis method will provide an important concept for exploring the new diagnostic methods. Therefore, this research puts emphasis on the intelligent fault diagnosis methods of the hydraulic axial piston pump. Firstly, basic theory of CNN is briefly introduced in Section 2. In Section 3, in order to reduce the difficulty of feature extraction, CWT is selected for preprocessing of raw vibration signals. In light of the superiority of CNN in the feature learning, a new CNN model is employed for fault diagnosis of the pump. In Section 4, the diagnostic performance of the proposed method is validated

## 9 PDF p. 3: 1. Introduction (12f7f8618e2bb106:p3:9:9fd17b43ea6e)
by the experiments, and the effectiveness of the model is displayed by confusion matrix and t-SNE. Furthermore, the comparisons are performed with different CNN based models.

## 10 PDF p. 3: 2. Basic Algorithm Theory (12f7f8618e2bb106:p3:10:ff7c820f3680)
2. Basic Algorithm Theory

## 11 PDF p. 3: 2.1. Brief Introduction to Convolutional Neural Network (12f7f8618e2bb106:p3:11:7c6875fef5e6)
2.1. Brief Introduction to Convolutional Neural Network In light of the diverse fault classification methods and the nonlinear characteristics of machinery big data, deep learning based technology aroused the concern of researchers in the fault diagnosis field [38–40]. As one of the prevailing and effective representatives, CNN presents a powerful automatic learning capability for useful and distinguished features, compensating for the deficiencies of the fully connected feedforward neural network in multiple parameters and local invariance. Generally, typical CNN structure is composed of different layers, involving a data input layer, convolution layer, ReLU (Rectified Linear Unit) layer called the activation layer, a pooling layer and a fully connected layer. The structural layers can be used to complete the feature extraction and final classification. CNN shows superiority over other DNN methods owing to three main traits: involving local connection, weights sharing and down-sampling. Therefore, a reduction in network parameters needing to be optimized can be achieved, and the bottleneck of overfitting can be resolved to a certain extent during feature learning [41,42]. Compared to the structures of other deep learning models, convolution layer and subsampling layer are distinct for the CNN models. In terms of the local receptive field in the convolutional layer, the size is the same as the convolutional kernels. Convolutional kernel is also named filters and is

## 12 PDF p. 3: 2.1. Brief Introduction to Convolutional Neural Network (12f7f8618e2bb106:p3:12:16a57ac623df)
considered to be a local window. In a local window, two layers of adjacent neurons are connected to each other [43,44]. Convolutional kernel can be viewed as a linear time-invariant system, the feature map of the next layer can be calculated by: xl

## 13 PDF p. 3: 2.1. Brief Introduction to Convolutional Neural Network (12f7f8618e2bb106:p3:13:17d6f655c5a2)
j = f (

## 14 PDF p. 3: 2.1. Brief Introduction to Convolutional Neural Network (12f7f8618e2bb106:p3:14:be27c7179a61)
∑

## 15 PDF p. 3: 2.1. Brief Introduction to Convolutional Neural Network (12f7f8618e2bb106:p3:15:d3bdaac713d0)
i∈M j

## 16 PDF p. 3: 2.1. Brief Introduction to Convolutional Neural Network (12f7f8618e2bb106:p3:16:950fda0e19c0)
xl−1 i × kl j + bl j) (1) where, (×) denotes the operation of the convolution. x represents the input of the network. kj denotes convolutional kernel. Then, the convolution of the kernel is performed on the input data. b is the bias and is introduced during the process. Ultimately, the activation function f could be employed for obtaining output nonlinear features. The pooling layer is also called the sub-sampling layer, and can further reduce the number of parameters on the basis of local connection. Furthermore, it can enhance the generalization ability of model.

## 17 PDF p. 4: 2.1. Brief Introduction to Convolutional Neural Network (12f7f8618e2bb106:p4:17:a69fd3dd4409)
The process of the pooling operation can be expressed by, al

## 18 PDF p. 4: 2.1. Brief Introduction to Convolutional Neural Network (12f7f8618e2bb106:p4:18:06dba30decf8)
j−s = f (wl

## 19 PDF p. 4: 2.1. Brief Introduction to Convolutional Neural Network (12f7f8618e2bb106:p4:19:51be7581c659)
jdown(Ml−1 j ) + bl j) (2) Among them, down(·) means the calculation of the maximum or the mean values in regard to the convolved features. In the function, f , M j, wl j, and bl j represent the feature map, weight and the bias, respectively. As for the fully connected layer, a softmax regression model can be considered as effective and accurate in conducting multiclass classification.

## 20 PDF p. 4: 2.2. Basic Principle of Continuous Wavelet T ransform (12f7f8618e2bb106:p4:20:ab1aa97350bc)
2.2. Basic Principle of Continuous Wavelet T ransform With regard to the basic theory of WT, the relative studies can provide some references [ 45]. The mother wavelet can be presented as follows,

## 21 PDF p. 4: 2.2. Basic Principle of Continuous Wavelet T ransform (12f7f8618e2bb106:p4:21:eeda29148d39)
ψu,s(t) = 1√s

## 22 PDF p. 4: 2.2. Basic Principle of Continuous Wavelet T ransform (12f7f8618e2bb106:p4:22:dd39469269e1)
ψ( t− u

## 23 PDF p. 4: 2.2. Basic Principle of Continuous Wavelet T ransform (12f7f8618e2bb106:p4:23:1347ad82a03f)
s ) (3)

## 24 PDF p. 4: 2.2. Basic Principle of Continuous Wavelet T ransform (12f7f8618e2bb106:p4:24:866d04994839)
Among them,ψu,s represents the wavelet dictionary, which is generated by a single wavelet;s and

## 25 PDF p. 4: 2.2. Basic Principle of Continuous Wavelet T ransform (12f7f8618e2bb106:p4:25:ae8ed344b749)
u are two variables, respectively; the parameter s denotes the scale; u denotes the translation and u∈ R,

## 26 PDF p. 4: 2.2. Basic Principle of Continuous Wavelet T ransform (12f7f8618e2bb106:p4:26:9de0aebc6106)
which is employed to control the translation of the wavelet function. The WT can be accordingly calculated by,

## 27 PDF p. 4: 2.2. Basic Principle of Continuous Wavelet T ransform (12f7f8618e2bb106:p4:27:818c22ca36fd)
W f (u, s) = ⟨ f ,ψu,s

## 28 PDF p. 4: 2.2. Basic Principle of Continuous Wavelet T ransform (12f7f8618e2bb106:p4:28:4501e6db78f1)
⟩ = 1√s

## 29 PDF p. 4: 2.2. Basic Principle of Continuous Wavelet T ransform (12f7f8618e2bb106:p4:29:19d6d859064a)
∫

## 30 PDF p. 4: 2.2. Basic Principle of Continuous Wavelet T ransform (12f7f8618e2bb106:p4:30:278ede409a94)
x(t)ψ( t− u

## 31 PDF p. 4: 2.2. Basic Principle of Continuous Wavelet T ransform (12f7f8618e2bb106:p4:31:e02830ed3d8b)
s )dt (4) Owing to the advantages in processing nonstationary signal, CWT was carried out to accomplish the image transformation for the fault data of the hydraulic axial piston pump in each condition. Compared with regular wavelets, ComplexMorlet presents good resolution in the time-domain and frequency-domain. Hence, ComplexMorlet is selected as the wavelet basis function.

## 32 PDF p. 4: 3. Proposed Intelligent Fault Diagnosis Method (12f7f8618e2bb106:p4:32:a92ed118ed36)
3. Proposed Intelligent Fault Diagnosis Method

## 33 PDF p. 4: 3.1. Data Description (12f7f8618e2bb106:p4:33:831dd1bf4fb4)
3.1. Data Description The experiments were performed on a hydraulic axial piston pump test platform, as shown in

## 34 PDF p. 4: 3.1. Data Description (12f7f8618e2bb106:p4:34:58bce13d5b79)
Figure 1. The test bench was primarily composed of a motor, a pump and an acceleration sensor et al.

## 35 PDF p. 4: 3.1. Data Description (12f7f8618e2bb106:p4:35:e27cd060092d)
The object of this test was a swash-plate axial piston pump with seven plungers. The rated speed of the pump was 1470 r/min, which means the corresponding rotary frequency was 24.5 Hz. In regard to the data acquisition equipment, a multi-function data acquisition card is provided by National Instruments (NI) Company (Austin, TX, USA). The model number of the equipment is USB-6221. The fault vibration signals are acquired from the data acquisition system. As for each condition, the sampling frequency was set to 10 kHz.

## 36 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:36:e3cd35235911)
Sensors 2020, 20, x FOR PEER REVIEW 4 of 19

## 37 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:37:fa7ac21e4277)
1(( ) )ll l l js j j j fd o w naw M b −

## 38 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:38:9d69e61cf1d1)
− =+ (2)

## 39 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:39:ce84b2036960)
Among them, ()down ⋅ means the calculation of the maximum or the mean values in regard to the convolved features. In the function, f , jM , l jw , and l jb represent the feature map, weight and the bias, respectively. As for the fully connected layer, a softmax regression model can be considered as effective and accurate in conducting multiclass classification.

## 40 PDF p. 5: 2.2. Basic Principle of Continuous Wavelet Transform (12f7f8618e2bb106:p5:40:08d6a8238443)
2.2. Basic Principle of Continuous Wavelet Transform With regard to the basic theory of WT, the relative studies can provide some references [45]. The mother wavelet can be presented as follows, 1

## 41 PDF p. 5: 2.2. Basic Principle of Continuous Wavelet Transform (12f7f8618e2bb106:p5:41:6247d2c3f112)
, () = ( )us

## 42 PDF p. 5: 2.2. Basic Principle of Continuous Wavelet Transform (12f7f8618e2bb106:p5:42:03389db89d23)
tu ss

## 43 PDF p. 5: 2.2. Basic Principle of Continuous Wavelet Transform (12f7f8618e2bb106:p5:43:8b135d4c9e5d)
ψψ −t (3)

## 44 PDF p. 5: 2.2. Basic Principle of Continuous Wavelet Transform (12f7f8618e2bb106:p5:44:6e5dffdcf9d1)
Among them, ψ ,us represents the wavelet dictionary, whic h is generated by a single wavelet;

## 45 PDF p. 5: 2.2. Basic Principle of Continuous Wavelet Transform (12f7f8618e2bb106:p5:45:5f69db4bc3f6)
s and u are two variables, respectively; the parameter s denotes the scale; u denotes the

## 46 PDF p. 5: 2.2. Basic Principle of Continuous Wavelet Transform (12f7f8618e2bb106:p5:46:7754a8ccbe37)
translation and uR∈ , which is employed to control the translation of the wavelet function.

## 47 PDF p. 5: 2.2. Basic Principle of Continuous Wavelet Transform (12f7f8618e2bb106:p5:47:0a1b43541fc4)
The WT can be accordingly calculated by, ()1 ,(,) , ( )fu s tuWu s f x t d t ss

## 48 PDF p. 5: 2.2. Basic Principle of Continuous Wavelet Transform (12f7f8618e2bb106:p5:48:efb8c316b46e)
ψψ −==  (4)

## 49 PDF p. 5: 2.2. Basic Principle of Continuous Wavelet Transform (12f7f8618e2bb106:p5:49:bfc73eddee3a)
Owing to the advantages in processing nonstationary signal, CWT was carried out to accomplish the image transformation for the fault data of th e hydraulic axial piston pump in each condition. Compared with regular wavelets, ComplexMorlet presents good resolution in the time-domain and frequency-domain. Hence, ComplexMorlet is selected as the wavelet basis function.

## 50 PDF p. 5: 3. Proposed Intelligent Fault Diagnosis Method (12f7f8618e2bb106:p5:50:a92ed118ed36)
3. Proposed Intelligent Fault Diagnosis Method

## 51 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:51:b417a85a23a7)
3.1. Data Description The experiments were performed on a hydraulic ax ial piston pump test platform, as shown in

## 52 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:52:e5ec8388cc98)
Figure 1. The test bench was primarily composed of a motor, a pump and an acceleration sensor et

## 53 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:53:be7e4a0b6759)
al. The object of this test was a swash-plate axial piston pump with seven plungers. The rated speed of the pump was 1470 r/min, which means the corresponding rotary frequency was 24.5 Hz. In regard to the data acquisition equipment, a multi-function data acquisition card is provided by National Instruments (NI) Company (Austin, TX, USA). The model number of the equipment is USB-6221. The fault vibration signals are acquired from the data acquisition system. As for each condition, the sampling frequency was set to 10 kHz.

## 54 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:54:47fee6fa6f62)
Figure 1. The test system for fault experiment.

## 55 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:55:7971d26796a8)
Vibration sensor Motor Pump Inlet pipeline Outlet pipeline

## 56 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:56:47fee6fa6f62)
Figure 1. The test system for fault experiment.

## 57 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:57:8eeb07571293)
During the experiments, five different health conditions were simulated, mainly including normal and faulty states. The obtained data were employed for the following fault diagnosis to demonstrate the classification of the CNN model. The index names represent the index corresponding to the name of the fault category. Specifically, it is a processing step on the input data before feeding it to the neural

## 58 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:58:1f51e7145000)
network. The specific descriptions of the five conditions are expressed in Table 1.

## 59 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:59:b5e21cb4dc25)
Table 1. The health conditions and type labels of hydraulic axial piston pump.

## 60 PDF p. 5: 3.1. Data Description (12f7f8618e2bb106:p5:60:d8c48a9e182a)
Health Condition Description Index Names Type Labels Normal no fault in hydraulic pump zc 0 Faulty swash plate wear xp 1 loose slipper failure sx 2 slipper wear hx 3 central spring wear th 4

## 61 PDF p. 5: 3.2. Data Preprocessing (12f7f8618e2bb106:p5:61:ec7fad68bffd)
3.2. Data Preprocessing In common fault diagnosis methods, data preprocessing technologies are usually used to achieve feature extraction by complex steps [46]. Combining signal acquisition, feature extraction and fault classification, intelligent techniques could be considered as a potent direction in developing novel fault classification methods [47]. However, the requirements for data input should be eligible for the training of deep network models, especially, image/graph inputs are requested for methods such as 2D CNN. In addition to CWT, there are many other processing methods for transforming the signals into images, including short time Fourier transform (STFT), S-transform (ST), discrete wavelet transformation (DWT) and cyclic spectral coherence (CSCoh). STFT uses a fixed window function and is usually used to analyze piecewise stationary signals or quasi-stationary signals. However, the frequency and time resolution cannot be taken into account in the meantime [ 48]. DWT is a discretization to the scale and translation of basic wavelet and generally refers to two-scale wavelet transform. Compared with CWT, DWT resolves the problem of calculated quantity [ 49]. As the inheritance and development of WT and STFT, ST eliminates the selection of window function and enhances the deficiency of fixed window width. Moreover, the features extracted by ST are not sensitive to noise [50]. Compared to conventional cyclostationary analysis, CSCoh can e ffectively overcome

## 62 PDF p. 5: 3.2. Data Preprocessing (12f7f8618e2bb106:p5:62:975d1994dde0)
noise interference and obtain the potential fault information via the analysis of the relationship between the spectral frequency and cyclic frequency [51].

## 63 PDF p. 5: 3.2. Data Preprocessing (12f7f8618e2bb106:p5:63:84e71b5de56e)
From Figure 2, with regard to each fault type, the acquired raw time series are firstly divided into

## 64 PDF p. 5: 3.2. Data Preprocessing (12f7f8618e2bb106:p5:64:f26394119acb)
various data segments. Each segment involves 1024 sampling points. Then on account of the input requirements of diverse models, different preprocessing methods can be employed to the following steps. The amount of one dimensional (1D) data can be increased by data augmentation for expending

## 65 PDF p. 6: 3.2. Data Preprocessing (12f7f8618e2bb106:p6:65:c70c93a72d03)
the training datasets. As for the models of two dimensional (2D) input, the segments should be converted into 2D images or matrixes through time-frequency analysis methods, including STFT, ST, CWT and CSCoh [ 52–55]. Furthermore, the obtained 2D images are taken as the input of the established CNN model. Deep models can include CNN, deep belief networks (DBN), recurrent neural networks (RNN), and generative adversarial networks (GAN). CNN is selected in this work. Through the training and testing of the network, the outputs present the performance of the model, including the training loss and the classification accuracy.

## 66 PDF p. 6: 3.2. Data Preprocessing (12f7f8618e2bb106:p6:66:6085dedd1cc6)
Sensors 2020, 20, x FOR PEER REVIEW 6 of 19

## 67 PDF p. 6: 3.2. Data Preprocessing (12f7f8618e2bb106:p6:67:6e124c11680a)
Figure 2. Flowchart of fault data preprocessing. CWT: continuous wavelet transform; DWT: discrete

## 68 PDF p. 6: 3.2. Data Preprocessing (12f7f8618e2bb106:p6:68:bf652aebeae5)
wavelet transformation; CSCoh: cyclic spectral coherence; STFT: short time Fourier transform; ST: S- transform; CNN: convolutional neural network; DB N: deep belief networks; RNN: recurrent neural networks; GAN: generative adversarial networks.

## 69 PDF p. 6: 3.3. Proposed Intelligent Method (12f7f8618e2bb106:p6:69:af95a904a70c)
3.3. Proposed Intelligent Method In view of the excellent performance of the popular CNN model in image identification and classification, a new intelligent method based on the CNN model is proposed for fault diagnosis of the hydraulic pump. Firstly, the vibration signal is acquired as raw data. Secondly, the vibration signals are transformed into time-frequency images for the establishment of training and testing datasets. Then, a CNN model is constructed and trai ned with the training datasets obtained above. Finally, the testing datasets are employed to test and validate the classification performance. Hence, the intelligent fault diagnosis is accomplished for hydraulic axial piston pump. It is composed of five varying convolutional layers (Conv), three sub-sampling layers and three

## 70 PDF p. 6: 3.3. Proposed Intelligent Method (12f7f8618e2bb106:p6:70:980efb72c025)
fully-connected layers (Figure 3).

## 71 PDF p. 6: 3.3. Proposed Intelligent Method (12f7f8618e2bb106:p6:71:34b587bc2f61)
Maxpooling is used to reduce the dimension of fe atures and overfitting of the model. The size of the pooling area is 3 × 3 for each pooling layer. In order to inhibit overfitting and gradient vanishing of the model, the operation of dropout is taken into account. Namely, the dropout layer is introduced during the fully connected layers. Owin g to the five different fault types for hydraulic axial piston pump, the output of the network is set as five. During the classification step, the Softmax function is employed to convert the prediction results of the model into the exponential function, to ensure the non-negative probability. Moreover, it can guarantee that the sum of the probabilities of each prediction is equal to one. In order to obtain the optimized structural parameters of CNN, the gradient descent algorithm can be employed. It can be understood that the parameters of the network will be updated according to the gradient information from the back-propaga tion. Then the value of the cross-entropy loss function will be reduced and finally, the learning of the network will be accelerated. Adam is a typical and effective optimization algorithm proposed by Kingma and Ba [56]. Adam integrates Momentum with the RMSprop algorithm, adopting Momentum and an adaptive learning rate to accelerate the convergence speed. Moreover, Adam presents superi ority in processing non-stationary objectives and problems with noisy and/or sparse gradients.

## 72 PDF p. 6: 3.3. Proposed Intelligent Method (12f7f8618e2bb106:p6:72:6e124c11680a)
Figure 2. Flowchart of fault data preprocessing. CWT: continuous wavelet transform; DWT: discrete

## 73 PDF p. 6: 3.3. Proposed Intelligent Method (12f7f8618e2bb106:p6:73:858d5790f8e6)
wavelet transformation; CSCoh: cyclic spectral coherence; STFT: short time Fourier transform; ST: S-transform; CNN: convolutional neural network; DBN: deep belief networks; RNN: recurrent neural networks; GAN: generative adversarial networks.

## 74 PDF p. 6: 3.3. Proposed Intelligent Method (12f7f8618e2bb106:p6:74:e1292843cdeb)
3.3. Proposed Intelligent Method In view of the excellent performance of the popular CNN model in image identification and classification, a new intelligent method based on the CNN model is proposed for fault diagnosis of the hydraulic pump. Firstly, the vibration signal is acquired as raw data. Secondly, the vibration signals are transformed into time-frequency images for the establishment of training and testing datasets. Then, a CNN model is constructed and trained with the training datasets obtained above. Finally, the testing datasets are employed to test and validate the classification performance. Hence, the intelligent fault diagnosis is accomplished for hydraulic axial piston pump. It is composed of five varying convolutional layers (Conv), three sub-sampling layers and three

## 75 PDF p. 6: 3.3. Proposed Intelligent Method (12f7f8618e2bb106:p6:75:980efb72c025)
fully-connected layers (Figure 3).

## 76 PDF p. 7: 3.3. Proposed Intelligent Method (12f7f8618e2bb106:p7:76:fe5070b47a5a)
Sensors 2020, 20, x FOR PEER REVIEW 7 of 19

## 77 PDF p. 7: 3.3. Proposed Intelligent Method (12f7f8618e2bb106:p7:77:06a7a3c1e16c)
Figure 3. The framwork of the proposed CNN model.

## 78 PDF p. 7: 4. Validation of Proposed CNN Model (12f7f8618e2bb106:p7:78:79109995fab0)
4. Validation of Proposed CNN Model

## 79 PDF p. 7: 4.1. Input Data Description (12f7f8618e2bb106:p7:79:4d5335132de4)
4.1. Input Data Description In the operation process of equipment, mechanical faults may lead to various signals, including impact, environmental noise and other features. It is of great difficulty to classify diverse fault types only from 1D time-domain/freque ncy-domain analyses. Therefore, 2D time-frequency analysis is considered to be more effective for processing nonlinear signals. CWT is selected as the preprocessing method for this research. During the CWT operation, ComplexMorlet is chosen as the wavelet basis function. The bandwidth and center frequency are both three, and the length of the scale sequence used in wavelet transform is 256. The time-frequency images

## 80 PDF p. 7: 4.1. Input Data Description (12f7f8618e2bb106:p7:80:35783e550f78)
of five conditions are displayed in Figure 4. The images of different fault types are similar to a certain

## 81 PDF p. 7: 4.1. Input Data Description (12f7f8618e2bb106:p7:81:18f305045596)
degree. It can be found that there was some distinction in changing fault types. The frequency varied with time as depicted in representations under va rious states. However, it is hard to distinguish various fault types based on experience and diagnostic knowledge. It just provides sufficient space for automatic feature learning of the following established deep CNN model. It could demonstrate the mining capability of the implied characteristics from such similar representations. (a) Normal condition (b) Slipper failure

## 82 PDF p. 7: 4.1. Input Data Description (12f7f8618e2bb106:p7:82:06a7a3c1e16c)
Figure 3. The framwork of the proposed CNN model.

## 83 PDF p. 7: 4.1. Input Data Description (12f7f8618e2bb106:p7:83:f8baf73ab04a)
Maxpooling is used to reduce the dimension of features and overfitting of the model. The size of the pooling area is 3× 3 for each pooling layer. In order to inhibit overfitting and gradient vanishing of the model, the operation of dropout is taken into account. Namely, the dropout layer is introduced during the fully connected layers. Owing to the five di fferent fault types for hydraulic axial piston pump, the output of the network is set as five. During the classification step, the Softmax function is employed to convert the prediction results of the model into the exponential function, to ensure the non-negative probability. Moreover, it can guarantee that the sum of the probabilities of each prediction is equal to one. In order to obtain the optimized structural parameters of CNN, the gradient descent algorithm can be employed. It can be understood that the parameters of the network will be updated according to the gradient information from the back-propagation. Then the value of the cross-entropy loss function will be reduced and finally, the learning of the network will be accelerated. Adam is a typical and effective optimization algorithm proposed by Kingma and Ba [56]. Adam integrates Momentum with the RMSprop algorithm, adopting Momentum and an adaptive learning rate to accelerate the convergence speed. Moreover, Adam presents superiority in processing non-stationary objectives and problems with noisy and/or sparse gradients.

## 84 PDF p. 7: 4. Validation of Proposed CNN Model (12f7f8618e2bb106:p7:84:79109995fab0)
4. Validation of Proposed CNN Model

## 85 PDF p. 7: 4.1. Input Data Description (12f7f8618e2bb106:p7:85:d8f4f477bfe5)
4.1. Input Data Description In the operation process of equipment, mechanical faults may lead to various signals, including impact, environmental noise and other features. It is of great difficulty to classify diverse fault types only from 1D time-domain /frequency-domain analyses. Therefore, 2D time-frequency analysis is considered to be more effective for processing nonlinear signals. CWT is selected as the preprocessing method for this research. During the CWT operation, ComplexMorlet is chosen as the wavelet basis function. The bandwidth and center frequency are both three, and the length of the scale sequence used in wavelet transform is 256. The time-frequency

## 86 PDF p. 7: 4.1. Input Data Description (12f7f8618e2bb106:p7:86:2dcc75a5ed50)
images of five conditions are displayed in Figure 4. The images of di fferent fault types are similar to a

## 87 PDF p. 7: 4.1. Input Data Description (12f7f8618e2bb106:p7:87:f807a1adaccc)
certain degree. It can be found that there was some distinction in changing fault types. The frequency varied with time as depicted in representations under various states. However, it is hard to distinguish various fault types based on experience and diagnostic knowledge. It just provides sufficient space for automatic feature learning of the following established deep CNN model. It could demonstrate the mining capability of the implied characteristics from such similar representations.

## 88 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:88:fe5070b47a5a)
Sensors 2020, 20, x FOR PEER REVIEW 7 of 19

## 89 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:89:06a7a3c1e16c)
Figure 3. The framwork of the proposed CNN model.

## 90 PDF p. 8: 4. Validation of Proposed CNN Model (12f7f8618e2bb106:p8:90:79109995fab0)
4. Validation of Proposed CNN Model

## 91 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:91:4d5335132de4)
4.1. Input Data Description In the operation process of equipment, mechanical faults may lead to various signals, including impact, environmental noise and other features. It is of great difficulty to classify diverse fault types only from 1D time-domain/freque ncy-domain analyses. Therefore, 2D time-frequency analysis is considered to be more effective for processing nonlinear signals. CWT is selected as the preprocessing method for this research. During the CWT operation, ComplexMorlet is chosen as the wavelet basis function. The bandwidth and center frequency are both three, and the length of the scale sequence used in wavelet transform is 256. The time-frequency images

## 92 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:92:35783e550f78)
of five conditions are displayed in Figure 4. The images of different fault types are similar to a certain

## 93 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:93:18f305045596)
degree. It can be found that there was some distinction in changing fault types. The frequency varied with time as depicted in representations under va rious states. However, it is hard to distinguish various fault types based on experience and diagnostic knowledge. It just provides sufficient space for automatic feature learning of the following established deep CNN model. It could demonstrate the mining capability of the implied characteristics from such similar representations. (a) Normal condition (b) Slipper failure

## 94 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:94:7ccc5b7bad0d)
Sensors 2020, 20, x FOR PEER REVIEW 8 of 19

## 95 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:95:761a9d55ad36)
(c) Loose slipper failure (d) Swash plate wear (e) Central spring wear

## 96 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:96:336bac876f82)
Figure 4. Time-frequency image representations under 5 conditions.

## 97 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:97:28b9cf125993)
In the obtained samples, there was a total of 6000 time-frequency images, and each type of fault involved 1200 images. Before inputting into the C NN model, the strategies of data transform were used for the adjustment of raw image size. The image size was transformed into the same size of 224 × 224. The random horizontal flip was carried out on the samples in the training dataset. The samples were randomly divided into a training dataset and testing dataset in the ratio of 7:3. Namely, there were 840 training samples and 360 testing samples under each fault category, respectively. The

## 98 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:98:5602f79b6bad)
detailed data are described in Table 2. Furthermor e, in order to validate the diagnosis performance

## 99 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:99:c6a5d7380dc6)
of the model and effectively avoid overfitting, only the training samples were used for updating the weights and bias of the model in the training process. The network model has never been exposed to the test samples.

## 100 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:100:190503e52fda)
Table 2. The number and label configuration of datasets for hydraulic axial piston pump under 5

## 101 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:101:86c224a4137d)
conditions. Fault Type Fault Description Time-Frequency Image Train Dataset Test Dataset Type Labels hx slipper wear 840 360 0 sx loose slipper failure 840 360 1 th central spring wear 840 360 2

## 102 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:102:336bac876f82)
Figure 4. Time-frequency image representations under 5 conditions.

## 103 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:103:a9ad93677ee3)
In the obtained samples, there was a total of 6000 time-frequency images, and each type of fault involved 1200 images. Before inputting into the CNN model, the strategies of data transform were used for the adjustment of raw image size. The image size was transformed into the same size of 224× 224. The random horizontal flip was carried out on the samples in the training dataset. The samples were randomly divided into a training dataset and testing dataset in the ratio of 7:3. Namely, there were 840 training samples and 360 testing samples under each fault category, respectively. The detailed data

## 104 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:104:173e0e13db2d)
are described in Table 2. Furthermore, in order to validate the diagnosis performance of the model and

## 105 PDF p. 8: 4.1. Input Data Description (12f7f8618e2bb106:p8:105:29637118eb2b)
effectively avoid overfitting, only the training samples were used for updating the weights and bias of the model in the training process. The network model has never been exposed to the test samples.

## 106 PDF p. 9: 4.1. Input Data Description (12f7f8618e2bb106:p9:106:4d39aca88704)
Table 2. The number and label configuration of datasets for hydraulic axial piston pump under

## 107 PDF p. 9: 4.1. Input Data Description (12f7f8618e2bb106:p9:107:d7689dbb9d26)
5 conditions. Fault Type Fault Description Time-Frequency Image Train Dataset Test Dataset Type Labels hx slipper wear

## 108 PDF p. 9: 4.1. Input Data Description (12f7f8618e2bb106:p9:108:9485bcc68d01)
Sensors 2020, 20, x FOR PEER REVIEW 9 of 19

## 109 PDF p. 9: 4.1. Input Data Description (12f7f8618e2bb106:p9:109:190503e52fda)
Table 2. The number and label configuration of datasets for hydraulic axial piston pump under 5

## 110 PDF p. 9: 4.1. Input Data Description (12f7f8618e2bb106:p9:110:07a79cd70b08)
conditions. Fault Type Fault Description Time-Frequency Image Train Dataset Test Dataset Type Labels hx slipper wear 840 360 0 sx loose slipper failure 840 360 1 th central spring wear 840 360 2 xp swash plate wear 840 360 3 zc no fault in hydraulic pump 840 360 4 total - - 4200 1800 -

## 111 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:111:5c370c58a2c0)
4.2. Parameter Selection for the Proposed Model In consideration of the great influence on the classification performance, some critical parameters were analyzed and discussed, including epoch, batch size, and the number and size of the convolutional kernel. The suitable network model will be established via the optimization of the parameters above. Small epochs will result in the undesired effect of fitting towards the model. If a big epoch is selected, the cl assification accuracy may be enhanced, but it will bring about a higher time cost. Therefore, it is vital to choose an appropriate epoch for the construction of the model. In order to study the convergence process of the network model, we set the epoch as 100 and repeated the trials 10 times. The average results were recorded as the final diagnostic accuracy. As depicted in Figures 5−6, the initial training loss was more than one. It gradually decreased with the increase in the epoch. At the beginning, the classification accuracy was lower than 80%. It increased gradually with the increase in the epoch contrary to the training loss . When the epoch was over 15, the testing accuracy was more than 94%. When the epoch was more than 30, the testing accuracy reached over 96%. With the further increase s in training epochs, the loss value tend ed to be a small value and remained stable. Meanwhile, the classification accuracy slightly fluctuated, indicating that

## 112 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:112:6b8996465811)
the CNN model has been trained to converge . Hence, the training epoch was chosen as 30 in the following research studies. 840 360 0 sx loose slipper failure

## 113 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:113:9485bcc68d01)
Sensors 2020, 20, x FOR PEER REVIEW 9 of 19

## 114 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:114:190503e52fda)
Table 2. The number and label configuration of datasets for hydraulic axial piston pump under 5

## 115 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:115:07a79cd70b08)
conditions. Fault Type Fault Description Time-Frequency Image Train Dataset Test Dataset Type Labels hx slipper wear 840 360 0 sx loose slipper failure 840 360 1 th central spring wear 840 360 2 xp swash plate wear 840 360 3 zc no fault in hydraulic pump 840 360 4 total - - 4200 1800 -

## 116 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:116:5c370c58a2c0)
4.2. Parameter Selection for the Proposed Model In consideration of the great influence on the classification performance, some critical parameters were analyzed and discussed, including epoch, batch size, and the number and size of the convolutional kernel. The suitable network model will be established via the optimization of the parameters above. Small epochs will result in the undesired effect of fitting towards the model. If a big epoch is selected, the cl assification accuracy may be enhanced, but it will bring about a higher time cost. Therefore, it is vital to choose an appropriate epoch for the construction of the model. In order to study the convergence process of the network model, we set the epoch as 100 and repeated the trials 10 times. The average results were recorded as the final diagnostic accuracy. As depicted in Figures 5−6, the initial training loss was more than one. It gradually decreased with the increase in the epoch. At the beginning, the classification accuracy was lower than 80%. It increased gradually with the increase in the epoch contrary to the training loss . When the epoch was over 15, the testing accuracy was more than 94%. When the epoch was more than 30, the testing accuracy reached over 96%. With the further increase s in training epochs, the loss value tend ed to be a small value and remained stable. Meanwhile, the classification accuracy slightly fluctuated, indicating that

## 117 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:117:869d3ca5e01b)
the CNN model has been trained to converge . Hence, the training epoch was chosen as 30 in the following research studies. 840 360 1 th central spring wear

## 118 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:118:9485bcc68d01)
Sensors 2020, 20, x FOR PEER REVIEW 9 of 19

## 119 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:119:190503e52fda)
Table 2. The number and label configuration of datasets for hydraulic axial piston pump under 5

## 120 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:120:07a79cd70b08)
conditions. Fault Type Fault Description Time-Frequency Image Train Dataset Test Dataset Type Labels hx slipper wear 840 360 0 sx loose slipper failure 840 360 1 th central spring wear 840 360 2 xp swash plate wear 840 360 3 zc no fault in hydraulic pump 840 360 4 total - - 4200 1800 -

## 121 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:121:5c370c58a2c0)
4.2. Parameter Selection for the Proposed Model In consideration of the great influence on the classification performance, some critical parameters were analyzed and discussed, including epoch, batch size, and the number and size of the convolutional kernel. The suitable network model will be established via the optimization of the parameters above. Small epochs will result in the undesired effect of fitting towards the model. If a big epoch is selected, the cl assification accuracy may be enhanced, but it will bring about a higher time cost. Therefore, it is vital to choose an appropriate epoch for the construction of the model. In order to study the convergence process of the network model, we set the epoch as 100 and repeated the trials 10 times. The average results were recorded as the final diagnostic accuracy. As depicted in Figures 5−6, the initial training loss was more than one. It gradually decreased with the increase in the epoch. At the beginning, the classification accuracy was lower than 80%. It increased gradually with the increase in the epoch contrary to the training loss . When the epoch was over 15, the testing accuracy was more than 94%. When the epoch was more than 30, the testing accuracy reached over 96%. With the further increase s in training epochs, the loss value tend ed to be a small value and remained stable. Meanwhile, the classification accuracy slightly fluctuated, indicating that

## 122 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:122:b4872ab59314)
the CNN model has been trained to converge . Hence, the training epoch was chosen as 30 in the following research studies. 840 360 2 xp swash plate wear

## 123 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:123:9485bcc68d01)
Sensors 2020, 20, x FOR PEER REVIEW 9 of 19

## 124 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:124:190503e52fda)
Table 2. The number and label configuration of datasets for hydraulic axial piston pump under 5

## 125 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:125:07a79cd70b08)
conditions. Fault Type Fault Description Time-Frequency Image Train Dataset Test Dataset Type Labels hx slipper wear 840 360 0 sx loose slipper failure 840 360 1 th central spring wear 840 360 2 xp swash plate wear 840 360 3 zc no fault in hydraulic pump 840 360 4 total - - 4200 1800 -

## 126 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:126:5c370c58a2c0)
4.2. Parameter Selection for the Proposed Model In consideration of the great influence on the classification performance, some critical parameters were analyzed and discussed, including epoch, batch size, and the number and size of the convolutional kernel. The suitable network model will be established via the optimization of the parameters above. Small epochs will result in the undesired effect of fitting towards the model. If a big epoch is selected, the cl assification accuracy may be enhanced, but it will bring about a higher time cost. Therefore, it is vital to choose an appropriate epoch for the construction of the model. In order to study the convergence process of the network model, we set the epoch as 100 and repeated the trials 10 times. The average results were recorded as the final diagnostic accuracy. As depicted in Figures 5−6, the initial training loss was more than one. It gradually decreased with the increase in the epoch. At the beginning, the classification accuracy was lower than 80%. It increased gradually with the increase in the epoch contrary to the training loss . When the epoch was over 15, the testing accuracy was more than 94%. When the epoch was more than 30, the testing accuracy reached over 96%. With the further increase s in training epochs, the loss value tend ed to be a small value and remained stable. Meanwhile, the classification accuracy slightly fluctuated, indicating that

## 127 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:127:e25d2d20fa59)
the CNN model has been trained to converge . Hence, the training epoch was chosen as 30 in the following research studies. 840 360 3 zc no fault in hydraulic pump

## 128 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:128:9485bcc68d01)
Sensors 2020, 20, x FOR PEER REVIEW 9 of 19

## 129 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:129:190503e52fda)
Table 2. The number and label configuration of datasets for hydraulic axial piston pump under 5

## 130 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:130:07a79cd70b08)
conditions. Fault Type Fault Description Time-Frequency Image Train Dataset Test Dataset Type Labels hx slipper wear 840 360 0 sx loose slipper failure 840 360 1 th central spring wear 840 360 2 xp swash plate wear 840 360 3 zc no fault in hydraulic pump 840 360 4 total - - 4200 1800 -

## 131 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:131:5c370c58a2c0)
4.2. Parameter Selection for the Proposed Model In consideration of the great influence on the classification performance, some critical parameters were analyzed and discussed, including epoch, batch size, and the number and size of the convolutional kernel. The suitable network model will be established via the optimization of the parameters above. Small epochs will result in the undesired effect of fitting towards the model. If a big epoch is selected, the cl assification accuracy may be enhanced, but it will bring about a higher time cost. Therefore, it is vital to choose an appropriate epoch for the construction of the model. In order to study the convergence process of the network model, we set the epoch as 100 and repeated the trials 10 times. The average results were recorded as the final diagnostic accuracy. As depicted in Figures 5−6, the initial training loss was more than one. It gradually decreased with the increase in the epoch. At the beginning, the classification accuracy was lower than 80%. It increased gradually with the increase in the epoch contrary to the training loss . When the epoch was over 15, the testing accuracy was more than 94%. When the epoch was more than 30, the testing accuracy reached over 96%. With the further increase s in training epochs, the loss value tend ed to be a small value and remained stable. Meanwhile, the classification accuracy slightly fluctuated, indicating that

## 132 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:132:328c3566d1dc)
the CNN model has been trained to converge . Hence, the training epoch was chosen as 30 in the following research studies. 840 360 4 total - - 4200 1800 -

## 133 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:133:2e34ab802015)
4.2. Parameter Selection for the Proposed Model In consideration of the great influence on the classification performance, some critical parameters were analyzed and discussed, including epoch, batch size, and the number and size of the convolutional kernel. The suitable network model will be established via the optimization of the parameters above. Small epochs will result in the undesired e ffect of fitting towards the model. If a big epoch is selected, the classification accuracy may be enhanced, but it will bring about a higher time cost. Therefore, it is vital to choose an appropriate epoch for the construction of the model. In order to study the convergence process of the network model, we set the epoch as 100 and repeated the trials 10 times. The average results were recorded as the final diagnostic accuracy. As depicted in Figures 5 and 6, the initial training loss was more than one. It gradually decreased with the increase in the epoch. At the beginning, the classification accuracy was lower than 80%. It increased gradually with the increase in the epoch contrary to the training loss. When the epoch was over 15, the testing accuracy was more than 94%. When the epoch was more than 30, the testing accuracy reached over 96%. With the further increases in training epochs, the loss value tended to be a small value and remained stable. Meanwhile, the classification accuracy slightly fluctuated, indicating

## 134 PDF p. 9: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p9:134:8e3f35d8d8d8)
that the CNN model has been trained to converge. Hence, the training epoch was chosen as 30 in the following research studies.

## 135 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:135:9485bcc68d01)
Sensors 2020, 20, x FOR PEER REVIEW 9 of 19

## 136 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:136:045b617cd317)
xp swash plate wear 840 360 3 zc no fault in hydraulic pump 840 360 4 total - - 4200 1800 -

## 137 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:137:bac1f6e341df)
4.2. Parameter Selection for the Proposed Model In consideration of the great influence on th e classification performance, some critical parameters were analyzed and discussed, including epoch, batch size, and the number and size of the convolutional kernel. The suitable network model will be established via the optimization of the parameters above. Small epochs will result in the undesired effect of fitting towards the model. If a big epoch is selected, the classification accuracy may be enhanc ed, but it will bring about a higher time cost. Therefore, it is vital to choose an appropriate epoch for the construction of the model. In order to study the convergence process of the network model, we set the epoch as 100 and repeated the trials 10 times. The average results were recorded as the final diagnostic accuracy. As depicted in Figures 5−6, the initial training loss was more than one. It gradually decreased with the increase in the epoch. At the beginning, the classification accuracy was lower than 80%. It increased gradually with the increase in the epoch contrary to the training loss. When the epoch was over 15, the testing accuracy was more than 94%. When the epoch was more than 30, the testing accuracy reached over 96%. With the further increases in trai ning epochs, the loss value tended to be a small value and remained stable. Meanwhile, the classification accuracy slightly fluctuated, indicating that

## 138 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:138:ac9dbab0f06e)
the CNN model has been trained to converge. Hence, the training epoch was chosen as 30 in the following research studies.

## 139 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:139:4c80d4a85bc2)
Figure 5. The tendency of the relationship between the training loss and epoch.

## 140 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:140:426cf8e31448)
0 20 40 60 80 1000

## 141 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:141:f10683868c6d)
0.2 0.4 0.6 0.8 1 Epochs Loss

## 142 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:142:4c80d4a85bc2)
Figure 5. The tendency of the relationship between the training loss and epoch.

## 143 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:143:f2529eb2923c)
Sensors 2020, 20, x FOR PEER REVIEW 10 of 19

## 144 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:144:2eb6b204336c)
Figure 6. The tendency of the relationship between the classification accuracy and epoch.

## 145 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:145:86636b4cca54)
Large batch size may lead to a faster convergence speed of the network model. Then, the training time can be reduced, and the training curve of the model will be smoother, which can improve the stability of the model. However, with the increase in batch size, the number of adjustment weights and offset will be reduced, and the performance of the model will be reduced, resulting in a reduction in the generalization ability of the model. The smaller batch size is favorable for improving the effect of classification, but it will bring about a higher computation cost. If the batch size is smaller than the number of categories in the datasets, the model wi ll not converge. Therefore, proper batch size is necessary for the selection of the parameters of the model. In this research, the batch size was selected in the light of multiple factors, involving the sensitivity of graphics processing unit (GPU) to the value of 2 n, eight multiples. The batch size is divisible by the total number of training sample s. In consideration of computational time and classification accuracy, the batch was chosen as 56. To inhibit overfitting of the model, the operation of dropout was conducted among the FC layers. The models with and without dropout layers were investigated to explore the effect on the classification accuracy. As can be s e e n f r o m F i g u r e 7 , t h e m o d e l without dropout layers presents

## 146 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:146:54a9ab172ee0)
remarkable fluctuation in 10 trials. Moreover, the accuracy is less than that of the proposed CNN model. It can be demonstrated th at the proposed CNN model is stable, and the design of dropout layers enhances the performance of the model.

## 147 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:147:c8982a933e58)
0 20 40 60 80 10055

## 148 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:148:54fa3350f646)
60 65 70 75 80 85 90 95 100 Epochs Accuracy (%) Train samples Test samples

## 149 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:149:2eb6b204336c)
Figure 6. The tendency of the relationship between the classification accuracy and epoch.

## 150 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:150:ab1dfec56f0f)
Large batch size may lead to a faster convergence speed of the network model. Then, the training time can be reduced, and the training curve of the model will be smoother, which can improve the stability of the model. However, with the increase in batch size, the number of adjustment weights and offset will be reduced, and the performance of the model will be reduced, resulting in a reduction in the generalization ability of the model. The smaller batch size is favorable for improving the e ffect of classification, but it will bring about a higher computation cost. If the batch size is smaller than the number of categories in the datasets, the model will not converge. Therefore, proper batch size is necessary for the selection of the parameters of the model. In this research, the batch size was selected in the light of multiple factors, involving the sensitivity of graphics processing unit (GPU) to the value of 2n, eight multiples. The batch size is divisible by the total number of training samples. In consideration of computational time and classification accuracy, the batch was chosen as 56. To inhibit overfitting of the model, the operation of dropout was conducted among the FC layers. The models with and without dropout layers were investigated to explore the effect on the classification

## 151 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:151:440cfe7a6787)
accuracy. As can be seen from Figure 7, the model without dropout layers presents remarkable

## 152 PDF p. 10: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p10:152:f216a179a952)
fluctuation in 10 trials. Moreover, the accuracy is less than that of the proposed CNN model. It can be

## 153 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:153:ce4c494e77dd)
demonstrated that the proposed CNN model is stable, and the design of dropout layers enhances the performance of the model.

## 154 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:154:b49a8a95754a)
Sensors 2020, 20, x FOR PEER REVIEW 11 of 19

## 155 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:155:febf7c990029)
Figure 7. The testing accuracy with and without dropout layers for 10 trials.

## 156 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:156:c263bd3705a4)
In order to probe the influence of the pooling layer on the classification performance of the CNN

## 157 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:157:020c513471ff)
model, the average pooling was employed for comparisons. As shown in Figure 8, the classification

## 158 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:158:33af6afc467e)
accuracy of the model with average pooling is lower than 98%, which is inferior to that with the maxpooling operation. Therefore, the operation of maxpooling was selected to achieve the reduction in the dimension of the data.

## 159 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:159:39aaedfe0630)
Figure 8. The testing accuracy with average pooling and maxpooling.

## 160 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:160:d47f376e76b1)
0.955 0.960 0.965 0.970 0.975 0.980 0.985 123456789 1 0

## 161 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:161:04f445bc8b3b)
Proposed CNN 0.983 0.983 0.984 0.982 0.982 0.982 0.984 0.983 0.981 0.981

## 162 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:162:9eaadd610bd3)
No dropout 0.975 0.976 0.971 0.977 0.974 0.967 0.977 0.965 0.978 0.979

## 163 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:163:835bdf5e545e)
Accuracy 0.960 0.965 0.970 0.975 0.980 0.985 123456789 1 0

## 164 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:164:04f445bc8b3b)
Proposed CNN 0.983 0.983 0.984 0.982 0.982 0.982 0.984 0.983 0.981 0.981

## 165 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:165:d8d3bf882a24)
Avg 0.9767 0.9744 0.9789 0.9717 0.9789 0.9711 0.9772 0.9744 0.9739 0.9739

## 166 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:166:ac991dd3c2d9)
Accuracy

## 167 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:167:febf7c990029)
Figure 7. The testing accuracy with and without dropout layers for 10 trials.

## 168 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:168:c263bd3705a4)
In order to probe the influence of the pooling layer on the classification performance of the CNN

## 169 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:169:020c513471ff)
model, the average pooling was employed for comparisons. As shown in Figure 8, the classification

## 170 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:170:33af6afc467e)
accuracy of the model with average pooling is lower than 98%, which is inferior to that with the maxpooling operation. Therefore, the operation of maxpooling was selected to achieve the reduction in the dimension of the data.

## 171 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:171:b49a8a95754a)
Sensors 2020, 20, x FOR PEER REVIEW 11 of 19

## 172 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:172:febf7c990029)
Figure 7. The testing accuracy with and without dropout layers for 10 trials.

## 173 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:173:c263bd3705a4)
In order to probe the influence of the pooling layer on the classification performance of the CNN

## 174 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:174:020c513471ff)
model, the average pooling was employed for comparisons. As shown in Figure 8, the classification

## 175 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:175:33af6afc467e)
accuracy of the model with average pooling is lower than 98%, which is inferior to that with the maxpooling operation. Therefore, the operation of maxpooling was selected to achieve the reduction in the dimension of the data.

## 176 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:176:39aaedfe0630)
Figure 8. The testing accuracy with average pooling and maxpooling.

## 177 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:177:d47f376e76b1)
0.955 0.960 0.965 0.970 0.975 0.980 0.985 123456789 1 0

## 178 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:178:04f445bc8b3b)
Proposed CNN 0.983 0.983 0.984 0.982 0.982 0.982 0.984 0.983 0.981 0.981

## 179 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:179:9eaadd610bd3)
No dropout 0.975 0.976 0.971 0.977 0.974 0.967 0.977 0.965 0.978 0.979

## 180 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:180:835bdf5e545e)
Accuracy 0.960 0.965 0.970 0.975 0.980 0.985 123456789 1 0

## 181 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:181:04f445bc8b3b)
Proposed CNN 0.983 0.983 0.984 0.982 0.982 0.982 0.984 0.983 0.981 0.981

## 182 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:182:d8d3bf882a24)
Avg 0.9767 0.9744 0.9789 0.9717 0.9789 0.9711 0.9772 0.9744 0.9739 0.9739

## 183 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:183:ac991dd3c2d9)
Accuracy

## 184 PDF p. 11: 4.2. Parameter Selection for the Proposed Model (12f7f8618e2bb106:p11:184:39aaedfe0630)
Figure 8. The testing accuracy with average pooling and maxpooling.

## 185 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:185:63807747d1b4)
4.3. Performance Validation of the Proposed Model To validate the reliability and stability of the proposed model, 10 repeated trials were conducted through adopting the optimized training and structural parameters. The maximum pooling method was employed to the dimension reduction in features to be learned. Adam optimizer was used for the optimization of the model, and the original learning rate was set as 0.0002.

## 186 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:186:5cc803b99739)
As shown in Figure 9, the difference between testing and training accuracy is not very obvious,

## 187 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:187:c020c337ec9d)
and the average testing accuracy of the 10 trials all exceeded 98%. Therefore, the effectiveness of the parameters can be demonstrated for the proposed model.

## 188 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:188:bfa740593451)
Sensors 2020, 20, x FOR PEER REVIEW 12 of 19

## 189 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:189:63807747d1b4)
4.3. Performance Validation of the Proposed Model To validate the reliability and stability of the proposed model, 10 repeated trials were conducted through adopting the optimized training and structural parameters. The maximum pooling method was employed to the dimension reduction in features to be learned. Adam optimizer was used for the optimization of the model, and the original learning rate was set as 0.0002.

## 190 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:190:5cc803b99739)
As shown in Figure 9, the difference between testing and training accuracy is not very obvious,

## 191 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:191:c020c337ec9d)
and the average testing accuracy of the 10 trials all exceeded 98%. Therefore, the effectiveness of the parameters can be demonstrated for the proposed model.

## 192 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:192:52396f3be3e6)
Figure 9. The accuracy curve of the training and testing samples in the proposed method.

## 193 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:193:bb0c5572011f)
As one of the visualization tools in artificial intelligence, a confusion matrix is employed for precision evaluation of classification, especially in the process of supervised learning. In order to analyze and discuss the misclassification of the model, a confusion matrix was used for simply and intuitively presenting the statistical classification and misclassification result of each fault type. The proposed model showed a favorable diagnosis accuracy for the non-linear and non-stationary signals.

## 194 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:194:f59531da70f9)
The accuracy reached 100% in the condition of xp and zc (Figure 10). The misclassification was

## 195 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:195:bd580625b158)
primarily concentrated in the conditions of th and sx, 24 samples in the condition of th are misclassified into sx and one sample is misclassified into hx. The potential reasons could be that the hidden features in the image of sx and hx are similar for CNN, and it is hard to distinguish some of the learned information.

## 196 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:196:1c07e9def0c1)
Figure 10. The confusion matrix of the testing samples in the fifth trial.

## 197 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:197:399058df2249)
1 2 3 4 5 6 7 8 9 1092

## 198 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:198:cd4199db4469)
93 94 95 96 97 98 99 100 The number of trials Accuracy (%) Test samples Train samples

## 199 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:199:52396f3be3e6)
Figure 9. The accuracy curve of the training and testing samples in the proposed method.

## 200 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:200:5362f3382551)
As one of the visualization tools in artificial intelligence, a confusion matrix is employed for precision evaluation of classification, especially in the process of supervised learning. In order to analyze and discuss the misclassification of the model, a confusion matrix was used for simply and intuitively presenting the statistical classification and misclassification result of each fault type. The proposed model showed a favorable diagnosis accuracy for the non-linear and non-stationary

## 201 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:201:b3aea8015558)
signals. The accuracy reached 100% in the condition of xp and zc (Figure 10). The misclassification

## 202 PDF p. 12: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p12:202:28b64b9c808c)
was primarily concentrated in the conditions of th and sx, 24 samples in the condition of th are misclassified into sx and one sample is misclassified into hx. The potential reasons could be that the hidden features in the image of sx and hx are similar for CNN, and it is hard to distinguish some of the learned information.

## 203 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:203:bfa740593451)
Sensors 2020, 20, x FOR PEER REVIEW 12 of 19

## 204 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:204:63807747d1b4)
4.3. Performance Validation of the Proposed Model To validate the reliability and stability of the proposed model, 10 repeated trials were conducted through adopting the optimized training and structural parameters. The maximum pooling method was employed to the dimension reduction in features to be learned. Adam optimizer was used for the optimization of the model, and the original learning rate was set as 0.0002.

## 205 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:205:5cc803b99739)
As shown in Figure 9, the difference between testing and training accuracy is not very obvious,

## 206 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:206:c020c337ec9d)
and the average testing accuracy of the 10 trials all exceeded 98%. Therefore, the effectiveness of the parameters can be demonstrated for the proposed model.

## 207 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:207:52396f3be3e6)
Figure 9. The accuracy curve of the training and testing samples in the proposed method.

## 208 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:208:bb0c5572011f)
As one of the visualization tools in artificial intelligence, a confusion matrix is employed for precision evaluation of classification, especially in the process of supervised learning. In order to analyze and discuss the misclassification of the model, a confusion matrix was used for simply and intuitively presenting the statistical classification and misclassification result of each fault type. The proposed model showed a favorable diagnosis accuracy for the non-linear and non-stationary signals.

## 209 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:209:f59531da70f9)
The accuracy reached 100% in the condition of xp and zc (Figure 10). The misclassification was

## 210 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:210:bd580625b158)
primarily concentrated in the conditions of th and sx, 24 samples in the condition of th are misclassified into sx and one sample is misclassified into hx. The potential reasons could be that the hidden features in the image of sx and hx are similar for CNN, and it is hard to distinguish some of the learned information.

## 211 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:211:1c07e9def0c1)
Figure 10. The confusion matrix of the testing samples in the fifth trial.

## 212 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:212:399058df2249)
1 2 3 4 5 6 7 8 9 1092

## 213 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:213:cd4199db4469)
93 94 95 96 97 98 99 100 The number of trials Accuracy (%) Test samples Train samples

## 214 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:214:1c07e9def0c1)
Figure 10. The confusion matrix of the testing samples in the fifth trial.

## 215 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:215:37fd6562e644)
In allusion to the complicated and unintelligible internal operations of CNN, it is of great significance to uncover the mysterious mask to reveal the potential automatic learning process. The visualization of feature learning results was conducted to demonstrate the performance of the model. The feature extraction of major layers were selected to observe the e ffectiveness of the model,

## 216 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:216:4c799984ccf9)
involving five convolutional layers (Conv 1, Conv 2, Conv 3, Conv 4, Conv 5) and three fully connected

## 217 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:217:e975e10421ee)
layers (FC 1, FC 2, FC 3). Meanwhile, the results of raw input data are taken for comparisons. As a powerful nonlinear dimension reduction algorithm, t-SNE is employed to reduce the high-dimensional feature representations to two dimensions [57]. The visualization results represent the first two dimensions of the features obtained from t-SNE. Each point denotes a testing sample. The horizontal and vertical axes display the dimensions of t-SNE. It is worth pointing out that the values of each axis express the results after dimension reduction via t-SNE. It can be found that the useful features of the testing datasets are e ffectively extracted and represented. From early Conv layers to the final FC layers, the features of di fferent fault categories

## 218 PDF p. 13: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p13:218:beea0c5dc7a5)
present an increasingly clear classification, as can be seen from Figure 11.

## 219 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:219:724fa5dc74b5)
Sensors 2020, 20, x FOR PEER REVIEW 13 of 19

## 220 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:220:b3aaf845e813)
In allusion to the complicated and unintelligible internal operations of CNN, it is of great significance to uncover the mysterious mask to re veal the potential automatic learning process. The visualization of feature learning results was conducted to demonstrate the performance of the model. The feature extraction of major layers were sele cted to observe the effectiveness of the model,

## 221 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:221:c2d00705c68f)
involving five convolutional layers (Conv 1, Conv 2, Conv 3, Conv 4, Conv 5) and three fully

## 222 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:222:78365bddc08b)
connected layers (FC 1, FC 2, FC 3). Meanwhile, the results of raw input data are taken for comparisons. As a powerful nonlinear dimension reduction algorithm, t-SNE is employed to reduce the high-dimensional feature representations to two dimensions [57]. The visualization results represent the first two dimensions of the features obtained from t-SNE. Each point denotes a testing sample. The horizontal and vertical axes display the dimensions of t-SNE. It is worth pointing out that the values of each axis express the results after dimension reduction via t-SNE. It can be found that the useful features of the testing datasets are effectively extracted and represented. From early Conv layers to the final FC layers, the features of different fault categories present an

## 223 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:223:8a7b8c4b59b5)
increasingly clear classification, as can be seen from Figure 11.

## 224 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:224:e6c8358809d8)
In consideration of raw input, the distributions of the five fault types are almost uniform, which indicates that it is hard to identify the specific ty pes at this stage. After convolutional operation, the features of some fault types start to cluster together. As a whole, overlay phenomena of fault features in the previous layers are apparent. Especially, there is an obvious overlap of various features in the first two layers. As shown in Conv 1, the features of most fault types are scattered points, only the features in the condition of zc present clear clustering; moreover, serious overlays are observed in the features of the four fault types. The features of th e other two conditions begin to cluster in Conv 2, xp and hx, respectively; nevertheless, the representations of sx and th are mixed with each other and it is hard to distinguish either of the two types. In view of the FC layers, some crossover areas can be found in the condition of both sx and th, which indicates that misclassification between the two types of faults may occur with this method. However, th e feature representations of different fault types become very discriminative, and th e features of the same fault types are clustered into the same region. It can be indicated that the low-hierarchical features are converted into high-hierarchical ones through different network layers and the fault classification performance can be enhanced.

## 225 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:225:691feec7d111)
-30 -20 -10 0 10 20-40

## 226 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:226:fb590a32a652)
-30 -20 -10 0 10 20 30 Raw input

## 227 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:227:e21a94ec0a13)
-50 0 50-40

## 228 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:228:796d56b6fa16)
-30 -20 -10 0 10 20 30 40 Conv1

## 229 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:229:4c7bef3b4237)
-40 -30 -20 -10 0 10 20 30 40-60

## 230 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:230:533e306769cf)
-40 -20 0 20 40 Conv 2

## 231 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:231:e84c81ebfc35)
-60 -40 -20 0 20 40 60-40

## 232 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:232:297056172381)
-20 0 20 40 Conv 3

## 233 PDF p. 14: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p14:233:35e10bc08938)
Figure 11. Cont.

## 234 PDF p. 15: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p15:234:2113766dbc3e)
Sensors 2020, 20, x FOR PEER REVIEW 14 of 19

## 235 PDF p. 15: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p15:235:a4ec3344aa6d)
Figure 11. Visualization of different layers via t-SNE: fe ature representations for the raw input, five

## 236 PDF p. 15: 4.3. Performance Validation of the Proposed Model (12f7f8618e2bb106:p15:236:55c540249877)
convolutional layers and the last fully connected layer, respectively.

## 237 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:237:d61414d19bba)
4.4. Contrastive Analysis In order to further explore the diagnostic pe rformance of the proposed CNN, different CNN models were employed for comparisons, including Traditional LeNet 5 (T-LeNet 5), Improved LeNet 5 (I-LeNet 5), the CNN containing three convolut ional layers (CNN-3), the CNN containing four convolutional layers (CNN-4), and Traditional AlexNet (T-AlexNet).

## 238 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:238:e66e54bcf5a1)
From Figure 12, it can be seen that the conver gence effect of the proposed CNN is better than

## 239 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:239:8e81d60488b0)
that of other models. During the early stages of feature learning, the CNN models based on LeNet 5 present a lower accuracy. When it reaches over 10 epochs, the accuracy of the proposed CNN is more than 96%, but it is lower than 90% for the LeNet 5 based diagnostic method.

## 240 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:240:cf82b76bce7a)
-60 -40 -20 0 20 40 60-60

## 241 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:241:eb6ffd1d3280)
-40 -20 0 20 40 Conv 4

## 242 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:242:e84c81ebfc35)
-60 -40 -20 0 20 40 60-40

## 243 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:243:56e961953eaf)
-20 0 20 40 60 Conv 5

## 244 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:244:ff07370b4c77)
-80 -60 -40 -20 0 20 40 60 80-60

## 245 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:245:fe0078f1a87b)
-40 -20 0 20 40 60 FC 1

## 246 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:246:a01b8e7e8381)
-100 -50 0 50 100-60

## 247 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:247:c5cbaaa98aa8)
-40 -20 0 20 40 60 80 FC 2

## 248 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:248:ff07370b4c77)
-80 -60 -40 -20 0 20 40 60 80-60

## 249 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:249:64abf3bfc656)
-40 -20 0 20 40 60 FC 3

## 250 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:250:16a8f85a8764)
Figure 11. Visualization of di fferent layers via t-SNE: feature representations for the raw input,

## 251 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:251:2e6a3c726c5e)
five convolutional layers and the last fully connected layer, respectively. In consideration of raw input, the distributions of the five fault types are almost uniform, which indicates that it is hard to identify the specific types at this stage. After convolutional operation, the features of some fault types start to cluster together. As a whole, overlay phenomena of fault features in the previous layers are apparent. Especially, there is an obvious overlap of various features in the first two layers. As shown in Conv 1, the features of most fault types are scattered points, only the features in the condition of zc present clear clustering; moreover, serious overlays are observed in the features of the four fault types. The features of the other two conditions begin to cluster in Conv 2, xp and hx, respectively; nevertheless, the representations of sx and th are mixed with each other and it is hard to distinguish either of the two types. In view of the FC layers, some crossover areas can be found in the condition of both sx and th, which indicates that misclassification between the two types of faults may occur with this method. However, the feature representations of di fferent fault types become very discriminative, and the features of the same fault types are clustered into the same region. It can be indicated that the low-hierarchical features are converted into high-hierarchical ones through

## 252 PDF p. 15: 4.4. Contrastive Analysis (12f7f8618e2bb106:p15:252:38a0a991be25)
different network layers and the fault classification performance can be enhanced.

## 253 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:253:87f65745c270)
4.4. Contrastive Analysis In order to further explore the diagnostic performance of the proposed CNN, di fferent CNN models were employed for comparisons, including Traditional LeNet 5 (T-LeNet 5), Improved LeNet 5 (I-LeNet 5), the CNN containing three convolutional layers (CNN-3), the CNN containing four convolutional layers (CNN-4), and Traditional AlexNet (T-AlexNet).

## 254 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:254:2ac539a36dbe)
From Figure 12, it can be seen that the convergence e ffect of the proposed CNN is better than

## 255 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:255:8e81d60488b0)
that of other models. During the early stages of feature learning, the CNN models based on LeNet 5 present a lower accuracy. When it reaches over 10 epochs, the accuracy of the proposed CNN is more than 96%, but it is lower than 90% for the LeNet 5 based diagnostic method.

## 256 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:256:7af7976fb7cf)
Sensors 2020, 20, x FOR PEER REVIEW 15 of 19

## 257 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:257:eada4a0cfc3b)
Figure 12. The curve of testing accuracy for different CNN models.

## 258 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:258:3916aa1d5d6b)
As can be seen from Table 3, the average accuracy of the proposed CNN reached 98.44% and the

## 259 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:259:f35a96976675)
lower standard deviation (STD) was only 0.001171. The classification accuracy of Traditional LeNet 5 was only 95.22%, which was obviously inferior to the proposed model and to the other models. The proposed model outperformed the other models, indicating a higher average accuracy and a lower STD. It can be implied that the proposed CNN displayed good classification performance and stability for hydraulic pump faults.

## 260 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:260:21d2a60cef1a)
Table 3. The number and label configuration of datasets for hydraulic axial piston pump under 5

## 261 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:261:cdb8c74726f4)
conditions. CNN Models Average Accuracy (%) STD T-LeNet 5 95.22 0.007472 I-LeNet 5 96.36 0.001172 CNN-3 96.70 0.004603 CNN-4 96.20 0.008946 T-AlexNet 95.87 0.003608 Proposed CNN 98.44 0.001171 For the purpose of observing the classification effectiveness of each different fault type,

## 262 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:262:26cd771b1fe5)
respectively, the same models were used for contrastive analysis. From Figure 13, it can be seen that

## 263 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:263:af79f2d80fa0)
no obvious difference was obtained considering th e classification effect on the three conditions, including zc, xp and hx. However, as for the conditions of sx and th, the proposed CNN model was a slightly superior to the other CNN models. The distinction of the two types of faults will be considered as the emphasis of following research.

## 264 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:264:1cb7262601b4)
0 5 10 15 20 25 3020

## 265 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:265:76093aab0829)
30 40 50 60 70 80 90 100 Epochs Accuracy (%) Proposed CNN T-LeNet 5 I-LeNet 5 CNN-3 CNN-4 T-AlexNet

## 266 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:266:eada4a0cfc3b)
Figure 12. The curve of testing accuracy for different CNN models.

## 267 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:267:3916aa1d5d6b)
As can be seen from Table 3, the average accuracy of the proposed CNN reached 98.44% and the

## 268 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:268:f35a96976675)
lower standard deviation (STD) was only 0.001171. The classification accuracy of Traditional LeNet 5 was only 95.22%, which was obviously inferior to the proposed model and to the other models. The proposed model outperformed the other models, indicating a higher average accuracy and a lower STD. It can be implied that the proposed CNN displayed good classification performance and stability for hydraulic pump faults.

## 269 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:269:9bd67dcee5d0)
Table 3. The number and label configuration of datasets for hydraulic axial piston pump under

## 270 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:270:e23c05ae0588)
5 conditions. CNN Models Average Accuracy (%) STD T-LeNet 5 95.22 0.007472 I-LeNet 5 96.36 0.001172 CNN-3 96.70 0.004603 CNN-4 96.20 0.008946 T-AlexNet 95.87 0.003608 Proposed CNN 98.44 0.001171 For the purpose of observing the classification effectiveness of each different fault type, respectively,

## 271 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:271:f2fd9607734e)
the same models were used for contrastive analysis. From Figure 13, it can be seen that no obvious

## 272 PDF p. 16: 4.4. Contrastive Analysis (12f7f8618e2bb106:p16:272:e6b13b6a0885)
difference was obtained considering the classification e ffect on the three conditions, including zc, xp and hx. However, as for the conditions of sx and th, the proposed CNN model was a slightly superior to the other CNN models. The distinction of the two types of faults will be considered as the emphasis of following research.

## 273 PDF p. 17: 4.4. Contrastive Analysis (12f7f8618e2bb106:p17:273:371161d8379e)
Sensors 2020, 20, x FOR PEER REVIEW 16 of 19

## 274 PDF p. 17: 4.4. Contrastive Analysis (12f7f8618e2bb106:p17:274:243c7b9949ea)
Figure 13. The curve of testing accuracy for different CNN models.

## 275 PDF p. 17: 5. Conclusions (12f7f8618e2bb106:p17:275:6f57a80e40ee)
5. Conclusions In this paper, an integrated deep learning method was constructed on the basis of CNN for fault diagnosis in a hydraulic axial piston pump. Th e diagnostic performance was validated by the experiments on the hydraulic pump testing platform. In consideration of the deficiencies in directly using raw vibration signals for feature extraction, CWT was employed to convert time series signals into time-frequency images. The converted images could provide more useful feature information to be used for the deep model. In light of the remarkable superiority in image classification, CNN is established for feature extraction and fault classification. Adam is used for parameter optimization of the model. Moreover, the dropout strategy is designed in the fully connected layers. The effectiveness and feasibility of the proposed method is demonstrated by the fault experiment. The faults of the hydraulic pump test rig include hx, sx, xp, th and zc. The highest accuracy of 100% can be achieved in the health condition of zc and xp. The average accuracy can reach up to 98.44%, which is superior to that of other CNN models. The stability of the model is demonstrated by the results of the repeated trials . Furthermore, the effectiveness of the model is demonstrated by t-SNE, and the features afte r dimension reduction represent the learning consequence of CNN. It can be indicated that the proposed model presents the desirable visualized

## 276 PDF p. 17: 5. Conclusions (12f7f8618e2bb106:p17:276:0b1ecea4d7d8)
classification performance for different fault types in a hydraulic axial piston pump. Therefore, the proposed model can automatically learn the useful fault features from a visually similar time- frequency representation. The proposed CNN model effectively overcomes the exiting shortcomings of conventional methods in terms of complex feature extraction and severe dependence on diagnostic knowledge and experience. Although the model is not desirable for the fault type of th, the classification performance of the model presents an advantage compared with other methods. In future research, different search algorithms will be exploited for the optimization o f t h e m o d e l , s u c h a s r a n d o m s e a r c h a n d g r i d search. In addition, enhancement of the input data will be taken into account. The conversion from raw signals to images will be accomplished through other data preprocessing methods for promoting the performance of the network model. 0.8400 0.8600 0.8800 0.9000 0.9200 0.9400 0.9600 0.9800 1.0000 Proposed CNN T-LeNet 5 I-LeNet5 CNN-3 CNN-4 T-AlexNet

## 277 PDF p. 17: 5. Conclusions (12f7f8618e2bb106:p17:277:7815d742c999)
hx 0.9944 0.9978 0.9972 0.9917 0.9944 0.9806

## 278 PDF p. 17: 5. Conclusions (12f7f8618e2bb106:p17:278:d7cc664c72dd)
sx 0.9861 0.9111 0.9250 0.9111 0.9167 0.9889

## 279 PDF p. 17: 5. Conclusions (12f7f8618e2bb106:p17:279:0148a5d5fa3a)
th 0.9306 0.9028 0.9139 0.9333 0.9194 0.9056

## 280 PDF p. 17: 5. Conclusions (12f7f8618e2bb106:p17:280:3d1f2cff3354)
xp 1.0000 0.9944 0.9972 0.9861 0.9917 0.9972

## 281 PDF p. 17: 5. Conclusions (12f7f8618e2bb106:p17:281:41f6e18ef2c0)
zc 1.0000 0.9917 0.9944 0.9889 0.9806 1.0000

## 282 PDF p. 17: 5. Conclusions (12f7f8618e2bb106:p17:282:9a472bd9eefc)
Testing accuracy

## 283 PDF p. 17: 5. Conclusions (12f7f8618e2bb106:p17:283:243c7b9949ea)
Figure 13. The curve of testing accuracy for different CNN models.

## 284 PDF p. 17: 5. Conclusions (12f7f8618e2bb106:p17:284:dbfa76a8d111)
5. Conclusions In this paper, an integrated deep learning method was constructed on the basis of CNN for fault diagnosis in a hydraulic axial piston pump. The diagnostic performance was validated by the experiments on the hydraulic pump testing platform. In consideration of the deficiencies in directly using raw vibration signals for feature extraction, CWT was employed to convert time series signals into time-frequency images. The converted images could provide more useful feature information to be used for the deep model. In light of the remarkable superiority in image classification, CNN is established for feature extraction and fault classification. Adam is used for parameter optimization of the model. Moreover, the dropout strategy is designed in the fully connected layers. The effectiveness and feasibility of the proposed method is demonstrated by the fault experiment. The faults of the hydraulic pump test rig include hx, sx, xp, th and zc. The highest accuracy of 100% can be achieved in the health condition of zc and xp. The average accuracy can reach up to 98.44%, which is superior to that of other CNN models. The stability of the model is demonstrated by the results of the repeated trials. Furthermore, the e ffectiveness of the model is demonstrated by t-SNE, and the features after dimension reduction represent the learning consequence of CNN. It can be indicated that the proposed model presents the desirable visualized classification performance for different fault

## 285 PDF p. 17: 5. Conclusions (12f7f8618e2bb106:p17:285:86323006f4d1)
types in a hydraulic axial piston pump. Therefore, the proposed model can automatically learn the useful fault features from a visually similar time-frequency representation. The proposed CNN model effectively overcomes the exiting shortcomings of conventional methods in terms of complex feature extraction and severe dependence on diagnostic knowledge and experience. Although the model is not desirable for the fault type of th, the classification performance of the model presents an advantage compared with other methods. In future research, different search algorithms will be exploited for the optimization of the model, such as random search and grid search. In addition, enhancement of the input data will be taken into account. The conversion from raw signals to images will be accomplished through other data preprocessing methods for promoting the performance of the network model. Author Contributions: Conceptualization, S.T.; methodology, S.T. and G.L.; investigation, S.T.; writing—original draft preparation, S.T.; writing—review and editing, Y.Z.; supervision, S.Y. All authors have read and agreed to the published version of the manuscript.

## 286 PDF p. 18: 5. Conclusions (12f7f8618e2bb106:p18:286:d8e5bb09954a)
Funding: This work is supported by National Natural Science Foundation of China under grant 51779107 and grant 51805214, National Key Research and Development Program of China (No. 2019YFB2005204), and in part by China Postdoctoral Science Foundation under grant 2019M651722, Postdoctoral Science Foundation of Zhejiang Province (No. ZJ2020090), Ningbo Natural Science Foundation (No. 202003N4034), and Open Foundation of the State Key Laboratory of Fluid Power and Mechatronic Systems (No. GZKF-201905), Natural Science Foundation of Jiangsu Province under grant BK20170548 and the Youth Talent Development Program of Jiangsu University. Conflicts of Interest: The authors declare no conflict of interest.
