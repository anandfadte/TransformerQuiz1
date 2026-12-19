export interface SeedOption {
  key: 'A' | 'B' | 'C' | 'D';
  text: string;
  isCorrect: boolean;
}

export interface SeedQuestion {
  code: string;
  questionType: 'mcq' | 'activity';
  activityType: string | null;
  topic: string;
  difficulty: 'Easy' | 'Beginner to Intermediate' | 'Intermediate';
  questionText: string;
  explanation: string;
  defaultTimerSeconds: number;
  visualType: string | null;
  activityConfig: Record<string, unknown> | null;
  options: SeedOption[];
}

export const SEED_QUESTIONS: SeedQuestion[] = [
  // LEVEL 1 – TRANSFORMER FUNDAMENTALS (Easy, Default 20s)
  {
    code: 'Q01',
    questionType: 'mcq',
    activityType: null,
    topic: 'Transformer Fundamentals',
    difficulty: 'Easy',
    questionText: 'Which mechanism is central to Transformer architecture?',
    explanation:
      'Attention helps the model determine which tokens are relevant to one another and combine information from those tokens.',
    defaultTimerSeconds: 20,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Attention', isCorrect: true },
      { key: 'B', text: 'Sorting', isCorrect: false },
      { key: 'C', text: 'Clustering', isCorrect: false },
      { key: 'D', text: 'Pooling', isCorrect: false },
    ],
  },
  {
    code: 'Q02',
    questionType: 'mcq',
    activityType: null,
    topic: 'Tokenization',
    difficulty: 'Easy',
    questionText: 'What is a token in Natural Language Processing?',
    explanation:
      'A token can be a word, part of a word, punctuation mark or another unit of text that a model processes.',
    defaultTimerSeconds: 20,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'A database', isCorrect: false },
      { key: 'B', text: 'A processing unit of text', isCorrect: true },
      { key: 'C', text: 'An entire machine learning model', isCorrect: false },
      { key: 'D', text: 'A learning rate', isCorrect: false },
    ],
  },
  {
    code: 'Q03',
    questionType: 'mcq',
    activityType: null,
    topic: 'Embeddings',
    difficulty: 'Easy',
    questionText: 'Which component converts tokens into numerical vectors?',
    explanation:
      'Embeddings convert tokens into numerical vectors that neural networks can process.',
    defaultTimerSeconds: 20,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Decoder', isCorrect: false },
      { key: 'B', text: 'Softmax', isCorrect: false },
      { key: 'C', text: 'Embedding layer', isCorrect: true },
      { key: 'D', text: 'Optimizer', isCorrect: false },
    ],
  },
  {
    code: 'Q04',
    questionType: 'mcq',
    activityType: null,
    topic: 'Positional Encoding',
    difficulty: 'Easy',
    questionText: 'Why is positional information required in Transformer architecture?',
    explanation:
      'Transformers require positional information to distinguish the order of words or tokens in a sequence.',
    defaultTimerSeconds: 20,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'To reduce internet usage', isCorrect: false },
      { key: 'B', text: 'To store training files', isCorrect: false },
      { key: 'C', text: 'To increase vocabulary size', isCorrect: false },
      { key: 'D', text: 'To represent the order of tokens', isCorrect: true },
    ],
  },
  {
    code: 'Q05',
    questionType: 'mcq',
    activityType: null,
    topic: 'Traditional Neural Networks',
    difficulty: 'Easy',
    questionText: 'Which traditional neural network architecture processes sequences recurrently?',
    explanation:
      'An RNN processes sequence elements using recurrent connections between successive time steps.',
    defaultTimerSeconds: 20,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Recurrent Neural Network', isCorrect: true },
      { key: 'B', text: 'K-means', isCorrect: false },
      { key: 'C', text: 'Decision Tree', isCorrect: false },
      { key: 'D', text: 'Random Forest', isCorrect: false },
    ],
  },
  {
    code: 'Q06',
    questionType: 'mcq',
    activityType: null,
    topic: 'Transformer History',
    difficulty: 'Easy',
    questionText: 'What was the original Transformer architecture primarily demonstrated on?',
    explanation:
      'The original Transformer architecture was introduced in the 2017 research paper "Attention Is All You Need" and demonstrated on machine translation tasks.',
    defaultTimerSeconds: 20,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Fraud detection', isCorrect: false },
      { key: 'B', text: 'Machine translation', isCorrect: true },
      { key: 'C', text: 'Image compression', isCorrect: false },
      { key: 'D', text: 'Database management', isCorrect: false },
    ],
  },
  {
    code: 'Q07',
    questionType: 'mcq',
    activityType: null,
    topic: 'Transformer Advantages',
    difficulty: 'Easy',
    questionText: 'What is a major advantage of Transformers during training?',
    explanation:
      'Unlike traditional recurrent networks, Transformers can process multiple sequence positions simultaneously during training.',
    defaultTimerSeconds: 20,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'They do not require training', isCorrect: false },
      { key: 'B', text: 'They do not perform numerical calculations', isCorrect: false },
      { key: 'C', text: 'They can process multiple sequence positions in parallel', isCorrect: true },
      { key: 'D', text: 'They do not require computer memory', isCorrect: false },
    ],
  },
  {
    code: 'Q08',
    questionType: 'mcq',
    activityType: null,
    topic: 'Transformer Applications',
    difficulty: 'Easy',
    questionText: 'Which architecture is used by GPT models?',
    explanation:
      'GPT models use a decoder-only Transformer architecture for autoregressive text generation.',
    defaultTimerSeconds: 20,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Decision Tree', isCorrect: false },
      { key: 'B', text: 'Convolutional Neural Network only', isCorrect: false },
      { key: 'C', text: 'Recurrent Neural Network only', isCorrect: false },
      { key: 'D', text: 'Transformer', isCorrect: true },
    ],
  },
  {
    code: 'Q09',
    questionType: 'mcq',
    activityType: null,
    topic: 'Natural Language Processing',
    difficulty: 'Easy',
    questionText: 'What does NLP stand for?',
    explanation:
      'NLP is a field of Artificial Intelligence that enables computers to process, understand and generate human language.',
    defaultTimerSeconds: 20,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Natural Language Processing', isCorrect: true },
      { key: 'B', text: 'Neural Learning Program', isCorrect: false },
      { key: 'C', text: 'Numeric Layer Processing', isCorrect: false },
      { key: 'D', text: 'Network Logic Platform', isCorrect: false },
    ],
  },
  {
    code: 'Q10',
    questionType: 'mcq',
    activityType: null,
    topic: 'Attention',
    difficulty: 'Easy',
    questionText: 'What does attention help a Transformer identify?',
    explanation:
      'Attention calculates weights that determine how much information from different tokens should contribute to a representation.',
    defaultTimerSeconds: 20,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'File size', isCorrect: false },
      { key: 'B', text: 'Relevant relationships between tokens', isCorrect: true },
      { key: 'C', text: 'CPU temperature', isCorrect: false },
      { key: 'D', text: 'Database records', isCorrect: false },
    ],
  },

  // LEVEL 2 – UNDERSTANDING TRANSFORMER COMPONENTS (Beginner to Intermediate, Default 30s)
  {
    code: 'Q11',
    questionType: 'mcq',
    activityType: null,
    topic: 'Encoder',
    difficulty: 'Beginner to Intermediate',
    questionText: 'What is the primary purpose of an encoder?',
    explanation:
      'The encoder processes input tokens and builds representations that incorporate information from their surrounding context.',
    defaultTimerSeconds: 30,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Generate passwords', isCorrect: false },
      { key: 'B', text: 'Delete tokens', isCorrect: false },
      { key: 'C', text: 'Build contextual representations of input tokens', isCorrect: true },
      { key: 'D', text: 'Store datasets', isCorrect: false },
    ],
  },
  {
    code: 'Q12',
    questionType: 'mcq',
    activityType: null,
    topic: 'Decoder',
    difficulty: 'Beginner to Intermediate',
    questionText: 'What is the primary purpose of a decoder in a generative Transformer?',
    explanation:
      'A generative decoder predicts output tokens, typically one token at a time during inference.',
    defaultTimerSeconds: 30,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Remove embeddings', isCorrect: false },
      { key: 'B', text: 'Compress images', isCorrect: false },
      { key: 'C', text: 'Sort numbers', isCorrect: false },
      { key: 'D', text: 'Generate output tokens', isCorrect: true },
    ],
  },
  {
    code: 'Q13',
    questionType: 'mcq',
    activityType: null,
    topic: 'Self-Attention',
    difficulty: 'Beginner to Intermediate',
    questionText: 'What is self-attention?',
    explanation:
      'Self-attention allows tokens within a sequence to exchange contextual information with other permitted tokens.',
    defaultTimerSeconds: 30,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Tokens attending to tokens within the same sequence', isCorrect: true },
      { key: 'B', text: 'Data cleaning', isCorrect: false },
      { key: 'C', text: 'Model testing', isCorrect: false },
      { key: 'D', text: 'File compression', isCorrect: false },
    ],
  },
  {
    code: 'Q14',
    questionType: 'mcq',
    activityType: null,
    topic: 'Query',
    difficulty: 'Beginner to Intermediate',
    questionText: 'What does Query represent in the attention mechanism?',
    explanation:
      'A Query represents the information a token is looking for when calculating its relevance to other tokens.',
    defaultTimerSeconds: 30,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Final prediction', isCorrect: false },
      { key: 'B', text: 'Information a token is seeking', isCorrect: true },
      { key: 'C', text: 'Number of neural network layers', isCorrect: false },
      { key: 'D', text: 'Vocabulary size', isCorrect: false },
    ],
  },
  {
    code: 'Q15',
    questionType: 'mcq',
    activityType: null,
    topic: 'Key',
    difficulty: 'Beginner to Intermediate',
    questionText: 'What does Key represent in the attention mechanism?',
    explanation: 'Keys are compared with Queries to calculate attention scores.',
    defaultTimerSeconds: 30,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Encryption password', isCorrect: false },
      { key: 'B', text: 'Learning rate', isCorrect: false },
      { key: 'C', text: 'Information used to determine relevance', isCorrect: true },
      { key: 'D', text: 'Final output sentence', isCorrect: false },
    ],
  },
  {
    code: 'Q16',
    questionType: 'mcq',
    activityType: null,
    topic: 'Value',
    difficulty: 'Beginner to Intermediate',
    questionText: 'What does Value represent in the attention mechanism?',
    explanation:
      'Value vectors contain information that is combined using the calculated attention weights.',
    defaultTimerSeconds: 30,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Number of training epochs', isCorrect: false },
      { key: 'B', text: 'Model loss percentage', isCorrect: false },
      { key: 'C', text: 'Token position', isCorrect: false },
      { key: 'D', text: 'Information being combined and passed forward', isCorrect: true },
    ],
  },
  {
    code: 'Q17',
    questionType: 'mcq',
    activityType: null,
    topic: 'Multi-Head Attention',
    difficulty: 'Beginner to Intermediate',
    questionText: 'Why does a Transformer use multi-head attention?',
    explanation:
      'Multiple attention heads allow the model to learn different types of relationships and contextual patterns simultaneously.',
    defaultTimerSeconds: 30,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'To learn different relationships in parallel', isCorrect: true },
      { key: 'B', text: 'To remove input tokens', isCorrect: false },
      { key: 'C', text: 'To reduce vocabulary to one word', isCorrect: false },
      { key: 'D', text: 'To avoid model training', isCorrect: false },
    ],
  },
  {
    code: 'Q18',
    questionType: 'mcq',
    activityType: null,
    topic: 'Softmax',
    difficulty: 'Beginner to Intermediate',
    questionText: 'What does Softmax do in the attention mechanism?',
    explanation:
      'Softmax converts permitted attention scores into non-negative weights whose sum is one.',
    defaultTimerSeconds: 30,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Deletes low-weight tokens', isCorrect: false },
      { key: 'B', text: 'Normalizes attention scores into weights', isCorrect: true },
      { key: 'C', text: 'Converts text into images', isCorrect: false },
      { key: 'D', text: 'Generates token embeddings', isCorrect: false },
    ],
  },
  {
    code: 'Q19',
    questionType: 'mcq',
    activityType: null,
    topic: 'Masked Attention',
    difficulty: 'Beginner to Intermediate',
    questionText: 'What is the purpose of masked self-attention in a GPT-style model?',
    explanation:
      'Causal masking prevents the model from accessing future tokens when predicting the next token.',
    defaultTimerSeconds: 30,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Hide all input tokens', isCorrect: false },
      { key: 'B', text: 'Remove punctuation', isCorrect: false },
      { key: 'C', text: 'Prevent access to future tokens', isCorrect: true },
      { key: 'D', text: 'Increase sentence length', isCorrect: false },
    ],
  },
  {
    code: 'Q20',
    questionType: 'mcq',
    activityType: null,
    topic: 'Feed-Forward Neural Network',
    difficulty: 'Beginner to Intermediate',
    questionText: 'What is the purpose of a feed-forward neural network inside a Transformer block?',
    explanation:
      'The feed-forward network applies nonlinear transformations independently to each token representation.',
    defaultTimerSeconds: 30,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Store the entire model', isCorrect: false },
      { key: 'B', text: 'Assign token IDs', isCorrect: false },
      { key: 'C', text: 'Download training data', isCorrect: false },
      { key: 'D', text: 'Further transform each token representation', isCorrect: true },
    ],
  },

  // LEVEL 3 – APPLICATION AND SCENARIO-BASED QUESTIONS (Intermediate, Default 45s)
  {
    code: 'Q21',
    questionType: 'mcq',
    activityType: null,
    topic: 'Contextual Understanding',
    difficulty: 'Intermediate',
    questionText:
      'Consider the sentence: "The cat drank milk because it was thirsty." Which word does "it" most likely refer to?',
    explanation:
      'Context helps identify the cat as the entity that was thirsty. Self-attention can help a model learn such relationships.',
    defaultTimerSeconds: 45,
    visualType: 'cat-it-attention',
    activityConfig: null,
    options: [
      { key: 'A', text: 'Cat', isCorrect: true },
      { key: 'B', text: 'Milk', isCorrect: false },
      { key: 'C', text: 'Drank', isCorrect: false },
      { key: 'D', text: 'Thirsty', isCorrect: false },
    ],
  },
  {
    code: 'Q22',
    questionType: 'mcq',
    activityType: null,
    topic: 'Positional Encoding',
    difficulty: 'Intermediate',
    questionText:
      'Which Transformer component helps distinguish "Dog bites man" from "Man bites dog"?',
    explanation:
      'Both sentences contain the same words, but their order changes the meaning. Positional information helps the model distinguish these sequences.',
    defaultTimerSeconds: 45,
    visualType: 'dog-bites-man-positions',
    activityConfig: null,
    options: [
      { key: 'A', text: 'Softmax', isCorrect: false },
      { key: 'B', text: 'Positional information', isCorrect: true },
      { key: 'C', text: 'Optimizer', isCorrect: false },
      { key: 'D', text: 'Dropout', isCorrect: false },
    ],
  },
  {
    code: 'Q23',
    questionType: 'mcq',
    activityType: null,
    topic: 'Decoder-Only Architecture',
    difficulty: 'Intermediate',
    questionText:
      'A chatbot generates its response token by token. Which architecture is commonly used?',
    explanation:
      'Decoder-only Transformers, such as GPT, are commonly used for autoregressive text generation.',
    defaultTimerSeconds: 45,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Decision Tree', isCorrect: false },
      { key: 'B', text: 'Convolutional Neural Network', isCorrect: false },
      { key: 'C', text: 'Decoder-only Transformer', isCorrect: true },
      { key: 'D', text: 'K-means', isCorrect: false },
    ],
  },
  {
    code: 'Q24',
    questionType: 'mcq',
    activityType: null,
    topic: 'Encoder-Only Architecture',
    difficulty: 'Intermediate',
    questionText: 'Which Transformer architecture is commonly associated with BERT?',
    explanation:
      'BERT uses Transformer encoder layers to build contextual representations of input tokens.',
    defaultTimerSeconds: 45,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Decoder-only', isCorrect: false },
      { key: 'B', text: 'Recurrent Neural Network', isCorrect: false },
      { key: 'C', text: 'Convolutional Neural Network', isCorrect: false },
      { key: 'D', text: 'Encoder-only', isCorrect: true },
    ],
  },
  {
    code: 'Q25',
    questionType: 'mcq',
    activityType: null,
    topic: 'Encoder-Decoder Architecture',
    difficulty: 'Intermediate',
    questionText:
      'Which architecture was used by the original Transformer for machine translation?',
    explanation:
      'The encoder processes the source sentence, while the decoder generates the translated output.',
    defaultTimerSeconds: 45,
    visualType: 'en-fr-translation',
    activityConfig: null,
    options: [
      { key: 'A', text: 'Encoder-decoder', isCorrect: true },
      { key: 'B', text: 'Encoder-only', isCorrect: false },
      { key: 'C', text: 'Decision Tree', isCorrect: false },
      { key: 'D', text: 'Recurrent Neural Network only', isCorrect: false },
    ],
  },
  {
    code: 'Q26',
    questionType: 'mcq',
    activityType: null,
    topic: 'Attention Weights',
    difficulty: 'Intermediate',
    questionText: 'What happens when a token receives a higher attention weight?',
    explanation:
      'Attention computes a weighted combination of Value vectors. A higher weight gives the corresponding Value vector a larger weighting coefficient.',
    defaultTimerSeconds: 45,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'It is deleted', isCorrect: false },
      {
        key: 'B',
        text: 'Its Value vector receives a larger weighting in the attention output',
        isCorrect: true,
      },
      { key: 'C', text: 'It stops model training', isCorrect: false },
      { key: 'D', text: 'It becomes a new machine learning model', isCorrect: false },
    ],
  },
  {
    code: 'Q27',
    questionType: 'mcq',
    activityType: null,
    topic: 'Residual Connections',
    difficulty: 'Intermediate',
    questionText: 'Why are residual connections useful in Transformer architecture?',
    explanation:
      'Residual connections provide alternative paths for information and gradients to flow through deep neural networks.',
    defaultTimerSeconds: 45,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'They delete unnecessary tokens', isCorrect: false },
      { key: 'B', text: 'They increase vocabulary size', isCorrect: false },
      { key: 'C', text: 'They support information flow and stable training', isCorrect: true },
      { key: 'D', text: 'They replace attention mechanisms', isCorrect: false },
    ],
  },
  {
    code: 'Q28',
    questionType: 'mcq',
    activityType: null,
    topic: 'Layer Normalization',
    difficulty: 'Intermediate',
    questionText: 'What is the purpose of layer normalization?',
    explanation:
      'Layer normalization helps control the scale of intermediate activations and supports stable model training.',
    defaultTimerSeconds: 45,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Translate sentences', isCorrect: false },
      { key: 'B', text: 'Count words', isCorrect: false },
      { key: 'C', text: 'Remove embeddings', isCorrect: false },
      { key: 'D', text: 'Help stabilize intermediate activations', isCorrect: true },
    ],
  },
  {
    code: 'Q29',
    questionType: 'mcq',
    activityType: null,
    topic: 'Contextual Embeddings',
    difficulty: 'Intermediate',
    questionText:
      'The word "bank" appears in "river bank" and "bank account." Which mechanism helps capture this contextual difference?',
    explanation:
      'Self-attention incorporates information from surrounding tokens, helping the model represent the same word differently depending on its context.',
    defaultTimerSeconds: 45,
    visualType: 'river-vs-account-bank',
    activityConfig: null,
    options: [
      { key: 'A', text: 'Self-attention', isCorrect: true },
      { key: 'B', text: 'Token counting', isCorrect: false },
      { key: 'C', text: 'Sorting', isCorrect: false },
      { key: 'D', text: 'File indexing', isCorrect: false },
    ],
  },
  {
    code: 'Q30',
    questionType: 'mcq',
    activityType: null,
    topic: 'Transformer Applications',
    difficulty: 'Intermediate',
    questionText: 'Which tasks can Transformers be applied to?',
    explanation:
      'Transformer architectures can be adapted to Natural Language Processing, Computer Vision, speech recognition, audio processing and multimodal AI.',
    defaultTimerSeconds: 45,
    visualType: null,
    activityConfig: null,
    options: [
      { key: 'A', text: 'Machine translation only', isCorrect: false },
      { key: 'B', text: 'Text, images, audio and multimodal tasks', isCorrect: true },
      { key: 'C', text: 'Classification only', isCorrect: false },
      { key: 'D', text: 'Text generation only', isCorrect: false },
    ],
  },

  // FIVE SPECIAL INTERACTIVE ACTIVITIES
  {
    code: 'ACT01',
    questionType: 'activity',
    activityType: 'attention-click',
    topic: 'Self-Attention',
    difficulty: 'Beginner to Intermediate',
    questionText:
      'Activity 01 — Identify the Attention Relationship: Click the token that "it" most likely refers to in: "The cat drank milk because it was thirsty."',
    explanation:
      'Context helps identify "cat" as the entity that was thirsty. Note: The displayed attention weights are synthetic teaching examples rather than actual model-generated weights.',
    defaultTimerSeconds: 45,
    visualType: 'activity-attention-click',
    activityConfig: {
      tokens: ['The', 'cat', 'drank', 'milk', 'because', 'it', 'was', 'thirsty'],
      highlightedIndex: 5,
      correctToken: 'cat',
      syntheticWeights: [
        { token: 'cat', weight: 0.58 },
        { token: 'milk', weight: 0.14 },
        { token: 'drank', weight: 0.11 },
        { token: 'thirsty', weight: 0.09 },
        { token: 'The', weight: 0.03 },
        { token: 'because', weight: 0.02 },
        { token: 'it', weight: 0.02 },
        { token: 'was', weight: 0.01 },
      ],
      syntheticNotice:
        'Synthetic teaching example: Illustrative attention weights for conceptual learning, not actual model-generated weights.',
    },
    options: [
      { key: 'A', text: 'Cat', isCorrect: true },
      { key: 'B', text: 'Milk', isCorrect: false },
      { key: 'C', text: 'Drank', isCorrect: false },
      { key: 'D', text: 'Thirsty', isCorrect: false },
    ],
  },
  {
    code: 'ACT02',
    questionType: 'activity',
    activityType: 'order-components',
    topic: 'Encoder',
    difficulty: 'Beginner to Intermediate',
    questionText:
      'Activity 02 — Arrange Transformer Components: Put the Transformer processing stages in the correct conceptual order.',
    explanation:
      'A Transformer block first encodes tokens with positional information, applies self-attention, passes representations through a feed-forward network, and produces output representations. Actual Transformer blocks also include residual connections and layer normalization around sublayers.',
    defaultTimerSeconds: 45,
    visualType: 'activity-order-components',
    activityConfig: {
      items: [
        'Token Embedding and Positional Information',
        'Self-Attention',
        'Feed-Forward Network',
        'Output Representation',
      ],
      correctOrder: [
        'Token Embedding and Positional Information',
        'Self-Attention',
        'Feed-Forward Network',
        'Output Representation',
      ],
      note: 'Actual Transformer blocks also contain residual connections and layer normalization.',
    },
    options: [
      {
        key: 'A',
        text: 'Token Embedding + Positional -> Self-Attention -> Feed-Forward -> Output Representation',
        isCorrect: true,
      },
      {
        key: 'B',
        text: 'Self-Attention -> Token Embedding -> Output Representation -> Feed-Forward',
        isCorrect: false,
      },
      {
        key: 'C',
        text: 'Feed-Forward -> Self-Attention -> Token Embedding -> Output Representation',
        isCorrect: false,
      },
      {
        key: 'D',
        text: 'Output Representation -> Feed-Forward -> Self-Attention -> Token Embedding',
        isCorrect: false,
      },
    ],
  },
  {
    code: 'ACT03',
    questionType: 'activity',
    activityType: 'qkv-match',
    topic: 'Query',
    difficulty: 'Beginner to Intermediate',
    questionText:
      'Activity 03 — Query, Key and Value Matching: Match each attention role to its library analogy description.',
    explanation:
      'In the library analogy, Query is what you are searching for, Key is the catalogue label used to judge relevance, and Value is the book content retrieved and combined using attention weights.',
    defaultTimerSeconds: 45,
    visualType: 'activity-qkv-match',
    activityConfig: {
      pairs: [
        { role: 'Query', description: 'Information you are searching for' },
        { role: 'Key', description: 'Catalogue information used to identify relevant books' },
        { role: 'Value', description: 'Actual information contained in the books' },
      ],
    },
    options: [
      {
        key: 'A',
        text: 'Query: Searching for | Key: Catalogue info | Value: Book content',
        isCorrect: true,
      },
      {
        key: 'B',
        text: 'Query: Book content | Key: Searching for | Value: Catalogue info',
        isCorrect: false,
      },
      {
        key: 'C',
        text: 'Query: Catalogue info | Key: Book content | Value: Searching for',
        isCorrect: false,
      },
      {
        key: 'D',
        text: 'Query: Book content | Key: Catalogue info | Value: Searching for',
        isCorrect: false,
      },
    ],
  },
  {
    code: 'ACT04',
    questionType: 'activity',
    activityType: 'attention-weight-bar',
    topic: 'Attention Weights',
    difficulty: 'Intermediate',
    questionText:
      'Activity 04 — Attention Weight Interpretation: Based on the illustrative weights (Cat: 60%, Milk: 20%, Drank: 15%, The: 5%), which token has the largest weighting coefficient in the attention output?',
    explanation:
      'Attention weights determine the weighting of corresponding Value vectors. With 60%, "Cat" contributes the largest share to the weighted output.',
    defaultTimerSeconds: 45,
    visualType: 'activity-attention-weight-bar',
    activityConfig: {
      bars: [
        { token: 'Cat', weight: 60, rawScore: 2.1 },
        { token: 'Milk', weight: 20, rawScore: 1.0 },
        { token: 'Drank', weight: 15, rawScore: 0.7 },
        { token: 'The', weight: 5, rawScore: -0.4 },
      ],
      correctToken: 'Cat',
      syntheticNotice:
        'Synthetic teaching example: Illustrative attention weights for understanding Softmax normalization.',
    },
    options: [
      { key: 'A', text: 'Cat (60%)', isCorrect: true },
      { key: 'B', text: 'Milk (20%)', isCorrect: false },
      { key: 'C', text: 'Drank (15%)', isCorrect: false },
      { key: 'D', text: 'The (5%)', isCorrect: false },
    ],
  },
  {
    code: 'ACT05',
    questionType: 'activity',
    activityType: 'architecture-match',
    topic: 'Encoder-Decoder Architecture',
    difficulty: 'Intermediate',
    questionText:
      'Activity 05 — Transformer Architecture Matching: Match BERT, GPT, and T5 to their Transformer architectures.',
    explanation:
      'BERT is Encoder-only (great for classification & understanding), GPT is Decoder-only (great for autoregressive text generation), and T5 is Encoder-decoder (great for sequence-to-sequence tasks like translation & summarization).',
    defaultTimerSeconds: 45,
    visualType: 'activity-architecture-match',
    activityConfig: {
      pairs: [
        {
          model: 'BERT',
          architecture: 'Encoder-only Transformer',
          useCase: 'Bidirectional text understanding, classification, and Q&A extraction',
        },
        {
          model: 'GPT',
          architecture: 'Decoder-only Transformer',
          useCase: 'Autoregressive text generation and conversational AI',
        },
        {
          model: 'T5',
          architecture: 'Encoder-decoder Transformer',
          useCase: 'Translation, summarization, and text-to-text transformation',
        },
      ],
    },
    options: [
      {
        key: 'A',
        text: 'BERT: Encoder-only | GPT: Decoder-only | T5: Encoder-decoder',
        isCorrect: true,
      },
      {
        key: 'B',
        text: 'BERT: Decoder-only | GPT: Encoder-only | T5: Encoder-decoder',
        isCorrect: false,
      },
      {
        key: 'C',
        text: 'BERT: Encoder-decoder | GPT: Decoder-only | T5: Encoder-only',
        isCorrect: false,
      },
      {
        key: 'D',
        text: 'BERT: Encoder-only | GPT: Encoder-decoder | T5: Decoder-only',
        isCorrect: false,
      },
    ],
  },
];
