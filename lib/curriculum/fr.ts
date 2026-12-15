// French beginner pack (formal "vous" throughout).
import type { LanguagePack } from './schema';

export const fr = {
  flag: { symbol: '🇫🇷', country: 'France' },
  id: 'fr',
  name: 'French',
  nativeName: 'Français',
  recognitionLocale: 'fr-FR',
  framework: {
    name: 'CEFR A1 / ACTFL Novice',
    url: 'https://www.coe.int/en/web/common-european-framework-reference-languages',
    note: 'Objectives are organized against CEFR A1 and ACTFL Novice can-do descriptors; this organizes the lessons and does not rate the learner.',
  },
  lessons: {
    greetings: {
      taskTerms: [[0, 1], [2, 3], [4, 5]],
      vocabulary: [
        { text: 'Bonjour', english: 'Hello' },
        { text: 'Bonsoir', english: 'Good evening' },
        { text: "Je m'appelle Alex", english: 'My name is Alex', accept: ["Je m'appelle"], nameSlot: { text: 'Alex', english: 'Alex' } },
        { text: 'Comment vous appelez-vous ?', english: 'What is your name?' },
        { text: 'Enchanté', english: 'Nice to meet you', accept: ['Enchantée'] },
        { text: 'Au revoir', english: 'Goodbye' },
      ],
      grammar: {
        point: 'Saying your name with s\'appeler',
        explanation: 'Use the reflexive verb s\'appeler, literally "to call oneself": je m\'appelle, vous vous appelez. Do not use être.',
        example: { text: "Je m'appelle Alex", english: 'My name is Alex' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Bonjour. Comment vous appelez-vous ?', english: 'Hello. What is your name?' },
        { speaker: 'learner', text: "Je m'appelle Alex. Enchanté.", english: 'My name is Alex. Nice to meet you.' },
        { speaker: 'coach', text: 'Moi de même, Alex.', english: 'Likewise, Alex.' },
        { speaker: 'learner', text: 'Au revoir.', english: 'Goodbye.' },
      ],
      errors: [
        { learner: 'Je suis appelé Alex', corrected: "Je m'appelle Alex", explanation: 'To give your name use the reflexive verb s\'appeler, not être plus a participle.' },
        { learner: 'Comment tu t\'appelles ?', corrected: 'Comment vous appelez-vous ?', explanation: 'With a stranger or staff, use the formal vous rather than tu.' },
      ],
    },
    'where-you-live': {
      taskTerms: [[0], [1], [2]],
      vocabulary: [
        { text: "J'habite à Chicago", english: 'I live in Chicago', accept: ["J'habite à"] },
        { text: 'Je suis de Boston', english: 'I am from Boston', accept: ['Je suis de'] },
        { text: "D'où êtes-vous ?", english: 'Where are you from?' },
        { text: 'Où habitez-vous ?', english: 'Where do you live?' },
        { text: "J'aime la ville", english: 'I like the city' },
        { text: "J'habite près d'ici", english: 'I live near here' },
      ],
      grammar: {
        point: 'Cities take à',
        explanation: 'Use à before a city name to say where you live. English "in" does not become en here.',
        example: { text: "J'habite à Chicago", english: 'I live in Chicago' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Où habitez-vous ?', english: 'Where do you live?' },
        { speaker: 'learner', text: "J'habite à Chicago. D'où êtes-vous ?", english: 'I live in Chicago. Where are you from?' },
        { speaker: 'coach', text: 'Je suis de Denver. Et vous ?', english: 'I am from Denver. And you?' },
        { speaker: 'learner', text: "Je suis de Boston. J'aime la ville.", english: 'I am from Boston. I like the city.' },
      ],
      errors: [
        { learner: "J'habite en Chicago", corrected: "J'habite à Chicago", explanation: 'Cities use à; en is for feminine countries and some regions.' },
        { learner: 'Où vous habitez ?', corrected: 'Où habitez-vous ?', explanation: 'In a formal question, invert the verb and vous after the question word.' },
      ],
    },
    ordering: {
      taskTerms: [[0], [1, 3], [4]],
      vocabulary: [
        { text: 'Je voudrais un sandwich', english: 'I would like a sandwich' },
        { text: 'Je voudrais un café', english: 'I would like a coffee' },
        { text: "La carte, s'il vous plaît", english: 'The menu, please' },
        { text: "De l'eau, s'il vous plaît", english: 'Some water, please' },
        { text: "L'addition, s'il vous plaît", english: 'The check, please' },
        { text: 'Merci beaucoup', english: 'Thank you very much' },
      ],
      grammar: {
        point: 'Polite requests with je voudrais',
        explanation: 'Je voudrais means "I would like" and is the polite way to order. Je veux sounds too direct.',
        example: { text: 'Je voudrais un café', english: 'I would like a coffee' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Bonjour. Vous désirez ?', english: 'Hello. What would you like?' },
        { speaker: 'learner', text: "Je voudrais un sandwich et un café, s'il vous plaît.", english: 'I would like a sandwich and a coffee, please.' },
        { speaker: 'coach', text: 'Voilà. Autre chose ?', english: 'Here you are. Anything else?' },
        { speaker: 'learner', text: "L'addition, s'il vous plaît. Merci beaucoup.", english: 'The check, please. Thank you very much.' },
      ],
      errors: [
        { learner: 'Je veux un café', corrected: 'Je voudrais un café', explanation: 'Je veux sounds blunt when ordering; je voudrais is polite.' },
        { learner: 'Je voudrais une sandwich', corrected: 'Je voudrais un sandwich', explanation: 'Sandwich is masculine, so it takes un.' },
      ],
    },
    'asking-for-help': {
      taskTerms: [[0], [1], [2]],
      vocabulary: [
        { text: 'Je ne comprends pas', english: 'I do not understand' },
        { text: "Pouvez-vous répéter, s'il vous plaît ?", english: 'Can you repeat that, please?' },
        { text: "Plus lentement, s'il vous plaît", english: 'More slowly, please' },
        { text: 'Excusez-moi', english: 'Excuse me' },
        { text: 'Je parle un peu français', english: 'I speak a little French' },
        { text: 'Merci pour votre aide', english: 'Thank you for your help' },
      ],
      grammar: {
        point: 'Negation with ne … pas',
        explanation: 'Wrap ne and pas around the conjugated verb. Both parts are needed in careful speech.',
        example: { text: 'Je ne comprends pas', english: 'I do not understand' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Bonjour. La salle de lecture est au fond, à droite.', english: 'Hello. The reading room is at the back, on the right.' },
        { speaker: 'learner', text: "Excusez-moi, je ne comprends pas. Plus lentement, s'il vous plaît.", english: 'Excuse me, I do not understand. More slowly, please.' },
        { speaker: 'coach', text: 'Bien sûr. Au fond, à droite.', english: 'Of course. At the back, on the right.' },
        { speaker: 'learner', text: 'Merci pour votre aide.', english: 'Thank you for your help.' },
      ],
      errors: [
        { learner: 'Je ne comprends', corrected: 'Je ne comprends pas', explanation: 'Ne needs its partner pas to make the negative.' },
        { learner: 'Je parle un peu de français', corrected: 'Je parle un peu français', explanation: 'With a language name, un peu is not followed by de.' },
      ],
    },
  },
} as const satisfies LanguagePack;
