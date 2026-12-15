// Japanese beginner pack: original teaching content for the shared skeleton, with Modified Hepburn readings.
import type { LanguagePack } from './schema';

export const ja = {
  flag: { symbol: '🇯🇵', country: 'Japan' },
  id: 'ja',
  name: 'Japanese',
  nativeName: '日本語',
  recognitionLocale: 'ja-JP',
  readingAid: {
    name: 'Modified Hepburn romaji',
    convention:
      'Modified Hepburn: long vowels with macrons (ō, ū; ei and ii written as spelled), particles は/を written wa/o, syllabic ん written n, small っ written as a doubled consonant (っち as tch), honorific -san joined with a hyphen, words separated by spaces, capitals at sentence start and for proper nouns.',
  },
  framework: {
    name: 'CEFR A1 / ACTFL Novice',
    url: 'https://www.coe.int/en/web/common-european-framework-reference-languages',
    note: 'Objectives are organized against CEFR A1 and ACTFL Novice can-do descriptors; this organizes lessons and does not rate the learner.',
  },
  lessons: {
    greetings: {
      taskTerms: [[0], [1, 2], [3, 4, 5]],
      vocabulary: [
        { text: 'こんにちは', reading: 'Konnichiwa', english: 'Hello / Good afternoon' },
        { text: 'アレックスです', reading: 'Arekkusu desu', english: 'I’m Alex.', nameSlot: { text: 'アレックス', reading: 'Arekkusu', english: 'Alex', frames: ['{name}です'] } },
        { text: 'お名前は何ですか', reading: 'Onamae wa nan desu ka', english: 'What is your name?', accept: ['お名前はなんですか'] },
        { text: 'はじめまして', reading: 'Hajimemashite', english: 'Nice to meet you (said at a first meeting).', accept: ['初めまして'] },
        { text: 'よろしくお願いします', reading: 'Yoroshiku onegai shimasu', english: 'I look forward to getting to know you.', accept: ['よろしくおねがいします', '宜しくお願いします'] },
        { text: 'では、また', reading: 'Dewa, mata', english: 'See you later.' },
      ],
      grammar: {
        point: 'は and です',
        explanation:
          'X は Y です means “X is Y”: は (pronounced wa) marks the topic and です makes the sentence polite. When the topic is obvious, such as 私は (“I”), it is usually dropped.',
        example: { text: '私はアレックスです。', reading: 'Watashi wa Arekkusu desu.', english: 'I am Alex.' },
      },
      dialogue: [
        { speaker: 'coach', text: 'こんにちは。田中です。お名前は何ですか。', reading: 'Konnichiwa. Tanaka desu. Onamae wa nan desu ka.', english: 'Hello. I’m Tanaka. What is your name?' },
        { speaker: 'learner', text: 'アレックスです。はじめまして。', reading: 'Arekkusu desu. Hajimemashite.', english: 'I’m Alex. Nice to meet you.' },
        { speaker: 'coach', text: 'はじめまして。よろしくお願いします。', reading: 'Hajimemashite. Yoroshiku onegai shimasu.', english: 'Nice to meet you. I look forward to getting to know you.' },
        { speaker: 'learner', text: 'こちらこそ、よろしくお願いします。では、また。', reading: 'Kochira koso, yoroshiku onegai shimasu. Dewa, mata.', english: 'Likewise. See you later.' },
      ],
      errors: [
        {
          learner: 'アレックスさんです。',
          corrected: 'アレックスです。',
          reading: 'Arekkusu desu.',
          explanation: 'さん is a courtesy title for other people; never attach it to your own name.',
        },
        {
          learner: 'さようなら。',
          corrected: 'では、また。',
          reading: 'Dewa, mata.',
          explanation: 'さようなら can sound final or distant for a neighbor you will see again; では、また is more natural.',
        },
      ],
    },
    'where-you-live': {
      taskTerms: [[0], [1, 4], [2]],
      vocabulary: [
        { text: 'シカゴに住んでいます', reading: 'Shikago ni sunde imasu', english: 'I live in Chicago.', accept: ['に住んでいます'] },
        { text: 'ボストン出身です', reading: 'Bosuton shusshin desu', english: 'I’m from Boston.', accept: ['出身です'] },
        { text: 'ご出身はどちらですか', reading: 'Goshusshin wa dochira desu ka', english: 'Where are you from?' },
        { text: 'どこに住んでいますか', reading: 'Doko ni sunde imasu ka', english: 'Where do you live?' },
        { text: 'アメリカ人です', reading: 'Amerikajin desu', english: 'I’m American.' },
        { text: 'そうですか', reading: 'Sō desu ka', english: 'I see. / Is that so?' },
      ],
      grammar: {
        point: 'に with 住んでいます',
        explanation:
          'The place where you live takes the particle に, and “live” is said with the ongoing form 住んでいます, not 住みます.',
        example: { text: '今、シカゴに住んでいます。', reading: 'Ima, Shikago ni sunde imasu.', english: 'I live in Chicago now.' },
      },
      dialogue: [
        { speaker: 'coach', text: 'こんにちは。アレックスさんは、どこに住んでいますか。', reading: 'Konnichiwa. Arekkusu-san wa, doko ni sunde imasu ka.', english: 'Hello. Alex, where do you live?' },
        { speaker: 'learner', text: 'シカゴに住んでいます。ボストン出身です。', reading: 'Shikago ni sunde imasu. Bosuton shusshin desu.', english: 'I live in Chicago. I’m from Boston.' },
        { speaker: 'coach', text: 'そうですか。私もシカゴに住んでいます。', reading: 'Sō desu ka. Watashi mo Shikago ni sunde imasu.', english: 'I see. I live in Chicago too.' },
        { speaker: 'learner', text: 'ご出身はどちらですか。', reading: 'Goshusshin wa dochira desu ka.', english: 'Where are you from?' },
      ],
      errors: [
        {
          learner: 'シカゴで住んでいます。',
          corrected: 'シカゴに住んでいます。',
          reading: 'Shikago ni sunde imasu.',
          explanation: '住む (“live”) marks the place with に, not で.',
        },
        {
          learner: 'ボストンから来ます。',
          corrected: 'ボストンから来ました。',
          reading: 'Bosuton kara kimashita.',
          explanation: '来ます means “will come”; to say where you are from, use the past 来ました or 出身です.',
        },
      ],
    },
    ordering: {
      taskTerms: [[1], [2, 3], [4]],
      vocabulary: [
        { text: 'すみません', reading: 'Sumimasen', english: 'Excuse me (to get attention).' },
        { text: 'サンドイッチをお願いします', reading: 'Sandoitchi o onegai shimasu', english: 'A sandwich, please.', accept: ['サンドイッチをおねがいします'] },
        { text: 'コーヒーをお願いします', reading: 'Kōhī o onegai shimasu', english: 'A coffee, please.', accept: ['コーヒーをおねがいします'] },
        { text: 'お水をください', reading: 'Omizu o kudasai', english: 'Water, please.', accept: ['お水を下さい'] },
        { text: 'お会計をお願いします', reading: 'Okaikei o onegai shimasu', english: 'The check, please.', accept: ['お会計をおねがいします'] },
        { text: 'ありがとうございます', reading: 'Arigatō gozaimasu', english: 'Thank you.' },
      ],
      grammar: {
        point: 'Noun + を + お願いします',
        explanation:
          'Put what you want before を (pronounced o) and finish with お願いします to request it politely. ください also works and is slightly more direct.',
        example: { text: 'コーヒーとサンドイッチをお願いします。', reading: 'Kōhī to sandoitchi o onegai shimasu.', english: 'A coffee and a sandwich, please.' },
      },
      dialogue: [
        { speaker: 'coach', text: 'いらっしゃいませ。ご注文はお決まりですか。', reading: 'Irasshaimase. Gochūmon wa okimari desu ka.', english: 'Welcome. Are you ready to order?' },
        { speaker: 'learner', text: 'サンドイッチをお願いします。それから、コーヒーをお願いします。', reading: 'Sandoitchi o onegai shimasu. Sorekara, kōhī o onegai shimasu.', english: 'A sandwich, please. And a coffee, please.' },
        { speaker: 'coach', text: 'サンドイッチとコーヒーですね。どうぞ。', reading: 'Sandoitchi to kōhī desu ne. Dōzo.', english: 'A sandwich and a coffee. Here you are.' },
        { speaker: 'learner', text: 'ありがとうございます。すみません、お会計をお願いします。', reading: 'Arigatō gozaimasu. Sumimasen, okaikei o onegai shimasu.', english: 'Thank you. Excuse me, the check, please.' },
      ],
      errors: [
        {
          learner: 'コーヒーが欲しいです。',
          corrected: 'コーヒーをお願いします。',
          reading: 'Kōhī o onegai shimasu.',
          explanation: '欲しいです states a desire and sounds childish or blunt when ordering; ask with お願いします.',
        },
        {
          learner: 'チェックをお願いします。',
          corrected: 'お会計をお願いします。',
          reading: 'Okaikei o onegai shimasu.',
          explanation: 'チェック means “checking”, not the bill; ask for お会計.',
        },
      ],
    },
    'asking-for-help': {
      taskTerms: [[1], [2], [3]],
      vocabulary: [
        { text: 'すみません', reading: 'Sumimasen', english: 'Excuse me. / Sorry.' },
        { text: 'わかりません', reading: 'Wakarimasen', english: 'I don’t understand.', accept: ['分かりません'] },
        { text: 'もう一度お願いします', reading: 'Mō ichido onegai shimasu', english: 'Once more, please.', accept: ['もう一度おねがいします'] },
        { text: 'もう少しゆっくりお願いします', reading: 'Mō sukoshi yukkuri onegai shimasu', english: 'A little more slowly, please.', accept: ['もう少しゆっくりおねがいします'] },
        { text: 'トイレはどこですか', reading: 'Toire wa doko desu ka', english: 'Where is the restroom?' },
        { text: 'ありがとうございました', reading: 'Arigatō gozaimashita', english: 'Thank you (for your help).' },
      ],
      grammar: {
        point: 'Verb て-form + ください',
        explanation:
          'The て-form of a verb plus ください makes a polite request, such as 話してください (“please speak”). With staff, an adverb plus お願いします is a shorter, softer option.',
        example: { text: 'ゆっくり話してください。', reading: 'Yukkuri hanashite kudasai.', english: 'Please speak slowly.' },
      },
      dialogue: [
        { speaker: 'coach', text: 'こんにちは。何かお探しですか。', reading: 'Konnichiwa. Nanika osagashi desu ka.', english: 'Hello. Are you looking for something?' },
        { speaker: 'learner', text: 'すみません、トイレはどこですか。', reading: 'Sumimasen, toire wa doko desu ka.', english: 'Excuse me, where is the restroom?' },
        { speaker: 'coach', text: 'トイレは二階の、エレベーターの右側にあります。', reading: 'Toire wa nikai no, erebētā no migigawa ni arimasu.', english: 'The restroom is on the second floor, to the right of the elevator.' },
        { speaker: 'learner', text: 'すみません、わかりません。もう少しゆっくりお願いします。', reading: 'Sumimasen, wakarimasen. Mō sukoshi yukkuri onegai shimasu.', english: 'Sorry, I don’t understand. A little more slowly, please.' },
      ],
      errors: [
        {
          learner: '知りません。',
          corrected: 'わかりません。',
          reading: 'Wakarimasen.',
          explanation: '知りません means “I don’t know (that fact)”; for “I don’t understand”, say わかりません.',
        },
        {
          learner: 'もう少しゆっくりしてください。',
          corrected: 'もう少しゆっくり話してください。',
          reading: 'Mō sukoshi yukkuri hanashite kudasai.',
          explanation: 'ゆっくりしてください means “take your time / relax”; add 話して (“speak”).',
        },
      ],
    },
  },
} as const satisfies LanguagePack;
