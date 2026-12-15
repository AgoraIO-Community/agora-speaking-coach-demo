// Hindi beginner pack: original teaching content for the shared skeleton, with IAST-based readings.
import type { LanguagePack } from './schema';

export const hi = {
  flag: { symbol: '🇮🇳', country: 'India' },
  id: 'hi',
  name: 'Hindi',
  nativeName: 'हिन्दी',
  recognitionLocale: 'hi-IN',
  readingAid: {
    name: 'IAST-based romanization (Hindi pronunciation)',
    convention:
      'IAST letters (ā ī ū, retroflex ṭ ḍ ṇ, ś ṣ, c for च, ch for छ) with the silent inherent vowel dropped as in spoken Hindi (नाम → nām); nasal vowels marked with a tilde (हूँ → hū̃, मैं → maĩ); anusvara before a consonant written as the matching nasal (मिलेंगे → mileṅge); nukta letters ज़ z, फ़ f, ख़ ḵh, ड़ ṛ, ढ़ ṛh; ऑ written ô; capitals at sentence start and for names.',
  },
  framework: {
    name: 'CEFR A1 / ACTFL Novice',
    url: 'https://www.coe.int/en/web/common-european-framework-reference-languages',
    note: 'Objectives are organized against CEFR A1 and ACTFL Novice can-do descriptors; this organizes lessons and does not rate the learner.',
  },
  lessons: {
    greetings: {
      taskTerms: [[0], [1, 2], [3, 5]],
      vocabulary: [
        { text: 'नमस्ते', reading: 'Namaste', english: 'Hello / Goodbye.' },
        { text: 'मेरा नाम एलेक्स है', reading: 'Merā nām Eleks hai', english: 'My name is Alex.', accept: ['मेरा नाम'], nameSlot: { text: 'एलेक्स', reading: 'Eleks', english: 'Alex' } },
        { text: 'आपका नाम क्या है?', reading: 'Āpkā nām kyā hai?', english: 'What is your name? (polite)' },
        { text: 'आपसे मिलकर ख़ुशी हुई', reading: 'Āpse milkar ḵhuśī huī', english: 'Nice to meet you.' },
        { text: 'मुझे भी', reading: 'Mujhe bhī', english: 'Me too. / Likewise.' },
        { text: 'फिर मिलेंगे', reading: 'Phir mileṅge', english: 'See you again. (lit. We will meet again.)' },
      ],
      grammar: {
        point: 'हूँ / है / हैं (“am / is / are”)',
        explanation:
          'The verb comes at the end: मैं … हूँ (I am), यह/नाम … है (it is), आप … हैं (you are, polite). These forms do not change for the speaker’s gender.',
        example: { text: 'मैं एलेक्स हूँ।', reading: 'Maĩ Eleks hū̃.', english: 'I am Alex.' },
      },
      dialogue: [
        { speaker: 'coach', text: 'नमस्ते! मेरा नाम प्रिया है। आपका नाम क्या है?', reading: 'Namaste! Merā nām Priyā hai. Āpkā nām kyā hai?', english: 'Hello! My name is Priya. What is your name?' },
        { speaker: 'learner', text: 'नमस्ते! मेरा नाम एलेक्स है। आपसे मिलकर ख़ुशी हुई।', reading: 'Namaste! Merā nām Eleks hai. Āpse milkar ḵhuśī huī.', english: 'Hello! My name is Alex. Nice to meet you.' },
        { speaker: 'coach', text: 'मुझे भी आपसे मिलकर ख़ुशी हुई।', reading: 'Mujhe bhī āpse milkar ḵhuśī huī.', english: 'I’m happy to meet you too.' },
        { speaker: 'learner', text: 'धन्यवाद! फिर मिलेंगे। नमस्ते!', reading: 'Dhanyavād! Phir mileṅge. Namaste!', english: 'Thank you! See you again. Goodbye!' },
      ],
      errors: [
        {
          learner: 'मेरा नाम है एलेक्स।',
          corrected: 'मेरा नाम एलेक्स है।',
          reading: 'Merā nām Eleks hai.',
          explanation: 'Hindi puts the verb है at the end of the sentence.',
        },
        {
          learner: 'तुम्हारा नाम क्या है?',
          corrected: 'आपका नाम क्या है?',
          reading: 'Āpkā nām kyā hai?',
          explanation: 'तुम is familiar; with a neighbor you have just met, use the polite आप (आपका).',
        },
      ],
    },
    'where-you-live': {
      taskTerms: [[0], [1], [2]],
      vocabulary: [
        { text: 'मेरा घर शिकागो में है', reading: 'Merā ghar Śikāgo mẽ hai', english: 'I live in Chicago. (lit. My home is in Chicago.)', accept: ['मेरा घर'] },
        { text: 'मैं बोस्टन से हूँ', reading: 'Maĩ Bosṭan se hū̃', english: 'I’m from Boston.', accept: ['से हूँ', 'से हूं'] },
        { text: 'आप कहाँ से हैं?', reading: 'Āp kahā̃ se haĩ?', english: 'Where are you from? (polite)', accept: ['आप कहां से हैं?'] },
        { text: 'आपका घर कहाँ है?', reading: 'Āpkā ghar kahā̃ hai?', english: 'Where do you live? (lit. Where is your home?)', accept: ['आपका घर कहां है?'] },
        { text: 'और आप?', reading: 'Aur āp?', english: 'And you?' },
        { text: 'अच्छा!', reading: 'Acchā!', english: 'Oh, I see!' },
      ],
      grammar: {
        point: 'Gendered verb forms: रहता हूँ / रहती हूँ',
        explanation:
          '“I live” changes with the speaker’s gender: a man says रहता हूँ and a woman says रहती हूँ. मेरा घर … में है (“my home is in …”) works for everyone.',
        example: { text: 'मैं शिकागो में रहता हूँ।', reading: 'Maĩ Śikāgo mẽ rahtā hū̃.', english: 'I live in Chicago. (male speaker; a female speaker says रहती हूँ)' },
      },
      dialogue: [
        { speaker: 'coach', text: 'नमस्ते! आपका घर कहाँ है?', reading: 'Namaste! Āpkā ghar kahā̃ hai?', english: 'Hello! Where do you live?' },
        { speaker: 'learner', text: 'मेरा घर शिकागो में है। मैं बोस्टन से हूँ।', reading: 'Merā ghar Śikāgo mẽ hai. Maĩ Bosṭan se hū̃.', english: 'I live in Chicago. I’m from Boston.' },
        { speaker: 'coach', text: 'अच्छा! मेरा घर भी शिकागो में है।', reading: 'Acchā! Merā ghar bhī Śikāgo mẽ hai.', english: 'Oh, I see! I live in Chicago too.' },
        { speaker: 'learner', text: 'आप कहाँ से हैं?', reading: 'Āp kahā̃ se haĩ?', english: 'Where are you from?' },
      ],
      errors: [
        {
          learner: 'मैं बोस्टन से है।',
          corrected: 'मैं बोस्टन से हूँ।',
          reading: 'Maĩ Bosṭan se hū̃.',
          explanation: 'मैं (“I”) always takes हूँ, not है.',
        },
        {
          learner: 'मेरा घर में शिकागो है।',
          corrected: 'मेरा घर शिकागो में है।',
          reading: 'Merā ghar Śikāgo mẽ hai.',
          explanation: 'में (“in”) is a postposition: it comes after the place, not before it.',
        },
      ],
    },
    ordering: {
      taskTerms: [[1], [2, 3], [4]],
      vocabulary: [
        { text: 'सुनिए', reading: 'Sunie', english: 'Excuse me (to get attention).' },
        { text: 'एक सैंडविच दीजिए', reading: 'Ek saiṇḍvic dījie', english: 'A sandwich, please.' },
        { text: 'एक कॉफ़ी दीजिए', reading: 'Ek kôfī dījie', english: 'A coffee, please.' },
        { text: 'थोड़ा पानी दीजिए', reading: 'Thoṛā pānī dījie', english: 'Some water, please.' },
        { text: 'बिल दीजिए', reading: 'Bil dījie', english: 'The check, please.' },
        { text: 'धन्यवाद', reading: 'Dhanyavād', english: 'Thank you.' },
      ],
      grammar: {
        point: 'मुझे … चाहिए (“I need / I’d like”)',
        explanation:
          'Literally “to me … is needed”, this polite pattern does not change for the speaker’s gender. दीजिए (“please give”) is the polite आप form of देना.',
        example: { text: 'मुझे एक कॉफ़ी चाहिए।', reading: 'Mujhe ek kôfī cāhie.', english: 'I’d like a coffee.' },
      },
      dialogue: [
        { speaker: 'coach', text: 'जी, बताइए, आपको क्या चाहिए?', reading: 'Jī, batāie, āpko kyā cāhie?', english: 'Yes, tell me, what would you like?' },
        { speaker: 'learner', text: 'एक सैंडविच दीजिए। और एक कॉफ़ी भी दीजिए।', reading: 'Ek saiṇḍvic dījie. Aur ek kôfī bhī dījie.', english: 'A sandwich, please. And a coffee too, please.' },
        { speaker: 'coach', text: 'ज़रूर। यह लीजिए।', reading: 'Zarūr. Yah lījie.', english: 'Of course. Here you are.' },
        { speaker: 'learner', text: 'धन्यवाद! सुनिए, बिल दीजिए।', reading: 'Dhanyavād! Sunie, bil dījie.', english: 'Thank you! Excuse me, the check, please.' },
      ],
      errors: [
        {
          learner: 'मुझे एक कॉफ़ी चाहता हूँ।',
          corrected: 'मुझे एक कॉफ़ी चाहिए।',
          reading: 'Mujhe ek kôfī cāhie.',
          explanation: 'मुझे pairs with चाहिए; चाहता हूँ needs मैं and changes with gender.',
        },
        {
          learner: 'एक कॉफ़ी दो।',
          corrected: 'एक कॉफ़ी दीजिए।',
          reading: 'Ek kôfī dījie.',
          explanation: 'दो is the familiar तुम command; use दीजिए with café staff.',
        },
      ],
    },
    'asking-for-help': {
      taskTerms: [[1], [2], [3]],
      vocabulary: [
        { text: 'माफ़ कीजिए', reading: 'Māf kījie', english: 'Excuse me. / Sorry.' },
        { text: 'मुझे समझ नहीं आया', reading: 'Mujhe samajh nahī̃ āyā', english: 'I didn’t understand.' },
        { text: 'फिर से बोलिए', reading: 'Phir se bolie', english: 'Please say that again.' },
        { text: 'थोड़ा धीरे बोलिए', reading: 'Thoṛā dhīre bolie', english: 'Please speak a little more slowly.' },
        { text: 'टॉयलेट कहाँ है?', reading: 'Ṭôyleṭ kahā̃ hai?', english: 'Where is the restroom?', accept: ['टॉयलेट कहां है?'] },
        { text: 'बहुत धन्यवाद', reading: 'Bahut dhanyavād', english: 'Thank you very much.' },
      ],
      grammar: {
        point: 'Polite requests with -इए',
        explanation:
          'Adding -इए to a verb stem makes a polite आप request: बोलिए (please speak), बताइए (please tell). It is the same for every speaker.',
        example: { text: 'एक बार फिर से बताइए।', reading: 'Ek bār phir se batāie.', english: 'Please tell me once more.' },
      },
      dialogue: [
        { speaker: 'coach', text: 'जी, बताइए, क्या मदद चाहिए?', reading: 'Jī, batāie, kyā madad cāhie?', english: 'Yes, how can I help?' },
        { speaker: 'learner', text: 'माफ़ कीजिए, टॉयलेट कहाँ है?', reading: 'Māf kījie, ṭôyleṭ kahā̃ hai?', english: 'Excuse me, where is the restroom?' },
        { speaker: 'coach', text: 'सीधे जाइए, फिर लिफ़्ट के पास दाईं तरफ़ है।', reading: 'Sīdhe jāie, phir lifṭ ke pās dāī̃ taraf hai.', english: 'Go straight; then it’s on the right, near the elevator.' },
        { speaker: 'learner', text: 'माफ़ कीजिए, मुझे समझ नहीं आया। थोड़ा धीरे बोलिए।', reading: 'Māf kījie, mujhe samajh nahī̃ āyā. Thoṛā dhīre bolie.', english: 'Sorry, I didn’t understand. Please speak a little more slowly.' },
      ],
      errors: [
        {
          learner: 'मैं नहीं समझता।',
          corrected: 'मुझे समझ नहीं आया।',
          reading: 'Mujhe samajh nahī̃ āyā.',
          explanation: 'मुझे समझ नहीं आया is the natural way to say you didn’t follow, and it is the same for every speaker.',
        },
        {
          learner: 'धीरे बोलो।',
          corrected: 'थोड़ा धीरे बोलिए।',
          reading: 'Thoṛā dhīre bolie.',
          explanation: 'बोलो is the familiar तुम form; use बोलिए with library staff.',
        },
      ],
    },
  },
} as const satisfies LanguagePack;
