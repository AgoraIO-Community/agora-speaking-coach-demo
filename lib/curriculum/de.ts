// German beginner pack (formal "Sie" throughout).
import type { LanguagePack } from './schema';

export const de = {
  flag: { symbol: '🇩🇪', country: 'Germany' },
  id: 'de',
  name: 'German',
  nativeName: 'Deutsch',
  recognitionLocale: 'de-DE',
  framework: {
    name: 'CEFR A1 / ACTFL Novice',
    url: 'https://www.coe.int/en/web/common-european-framework-reference-languages',
    note: 'Objectives are organized against CEFR A1 and ACTFL Novice can-do descriptors; this organizes the lessons and does not rate the learner.',
  },
  lessons: {
    greetings: {
      taskTerms: [[0, 1], [2, 3], [4, 5]],
      vocabulary: [
        { text: 'Hallo', english: 'Hello' },
        { text: 'Guten Abend', english: 'Good evening' },
        { text: 'Ich heiße Alex', english: 'My name is Alex', accept: ['Ich heiße'], nameSlot: { text: 'Alex', english: 'Alex' } },
        { text: 'Wie heißen Sie?', english: 'What is your name?' },
        { text: 'Freut mich', english: 'Nice to meet you' },
        { text: 'Auf Wiedersehen', english: 'Goodbye' },
      ],
      grammar: {
        point: 'Saying your name with heißen',
        explanation: 'Heißen means "to be called". The verb changes with the subject: ich heiße, Sie heißen. Capitalize the formal Sie.',
        example: { text: 'Ich heiße Alex', english: 'My name is Alex' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Hallo. Wie heißen Sie?', english: 'Hello. What is your name?' },
        { speaker: 'learner', text: 'Ich heiße Alex. Freut mich.', english: 'My name is Alex. Nice to meet you.' },
        { speaker: 'coach', text: 'Gleichfalls, Alex.', english: 'Likewise, Alex.' },
        { speaker: 'learner', text: 'Auf Wiedersehen.', english: 'Goodbye.' },
      ],
      errors: [
        { learner: 'Ich heisse Alex', corrected: 'Ich heiße Alex', explanation: 'Standard German writes heißen with ß after a long vowel sound.', spoken: false },
        { learner: 'wie heißen sie', corrected: 'Wie heißen Sie?', explanation: 'Capitalize the first word of a sentence and the formal Sie, and end a question with a question mark.', spoken: false },
      ],
    },
    'where-you-live': {
      taskTerms: [[0], [1], [2]],
      vocabulary: [
        { text: 'Ich wohne in Chicago', english: 'I live in Chicago', accept: ['Ich wohne in'] },
        { text: 'Ich komme aus Boston', english: 'I am from Boston', accept: ['Ich komme aus'] },
        { text: 'Woher kommen Sie?', english: 'Where are you from?' },
        { text: 'Wo wohnen Sie?', english: 'Where do you live?' },
        { text: 'Ich mag die Stadt', english: 'I like the city' },
        { text: 'Ich wohne in der Nähe', english: 'I live nearby' },
      ],
      grammar: {
        point: 'The verb comes second',
        explanation: 'In statements and in questions with a question word, the conjugated verb is the second element. The verb ending matches the subject.',
        example: { text: 'Woher kommen Sie?', english: 'Where are you from?' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Wo wohnen Sie?', english: 'Where do you live?' },
        { speaker: 'learner', text: 'Ich wohne in Chicago. Woher kommen Sie?', english: 'I live in Chicago. Where are you from?' },
        { speaker: 'coach', text: 'Ich komme aus Denver. Und Sie?', english: 'I am from Denver. And you?' },
        { speaker: 'learner', text: 'Ich komme aus Boston. Ich mag die Stadt.', english: 'I am from Boston. I like the city.' },
      ],
      errors: [
        { learner: 'Ich komme von Boston', corrected: 'Ich komme aus Boston', explanation: 'Use aus, not von, for the place you come from.' },
        { learner: 'Ich wohnen in Chicago', corrected: 'Ich wohne in Chicago', explanation: 'With ich the verb ends in -e, not -en.' },
      ],
    },
    ordering: {
      taskTerms: [[0], [1, 3], [4]],
      vocabulary: [
        { text: 'Ich möchte ein Sandwich', english: 'I would like a sandwich' },
        { text: 'Ich möchte einen Kaffee', english: 'I would like a coffee' },
        { text: 'Die Speisekarte, bitte', english: 'The menu, please' },
        { text: 'Wasser, bitte', english: 'Water, please' },
        { text: 'Die Rechnung, bitte', english: 'The check, please' },
        { text: 'Vielen Dank', english: 'Thank you very much' },
      ],
      grammar: {
        point: 'Ordering with möchte and the accusative',
        explanation: 'Ich möchte means "I would like". After it, masculine nouns take einen, while neuter and feminine nouns keep ein and eine.',
        example: { text: 'Ich möchte einen Kaffee', english: 'I would like a coffee' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Guten Tag. Was darf es sein?', english: 'Hello. What can I get you?' },
        { speaker: 'learner', text: 'Ich möchte ein Sandwich und einen Kaffee, bitte.', english: 'I would like a sandwich and a coffee, please.' },
        { speaker: 'coach', text: 'Bitte schön. Sonst noch etwas?', english: 'Here you go. Anything else?' },
        { speaker: 'learner', text: 'Die Rechnung, bitte. Vielen Dank.', english: 'The check, please. Thank you very much.' },
      ],
      errors: [
        { learner: 'Ich möchte ein Kaffee', corrected: 'Ich möchte einen Kaffee', explanation: 'Der Kaffee is masculine, so the object takes einen.' },
        { learner: 'Ich will einen Kaffee', corrected: 'Ich möchte einen Kaffee', explanation: 'Ich will means "I want" and sounds demanding; möchte is polite.' },
      ],
    },
    'asking-for-help': {
      taskTerms: [[0], [1], [2]],
      vocabulary: [
        { text: 'Ich verstehe nicht', english: 'I do not understand' },
        { text: 'Können Sie das bitte wiederholen?', english: 'Can you repeat that, please?' },
        { text: 'Langsamer, bitte', english: 'More slowly, please' },
        { text: 'Entschuldigung', english: 'Excuse me' },
        { text: 'Ich spreche ein bisschen Deutsch', english: 'I speak a little German' },
        { text: 'Danke für Ihre Hilfe', english: 'Thank you for your help' },
      ],
      grammar: {
        point: 'Modal verbs send the infinitive to the end',
        explanation: 'With können, the second verb stays in its basic form and goes to the end of the sentence.',
        example: { text: 'Können Sie das bitte wiederholen?', english: 'Can you repeat that, please?' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Guten Tag. Der Lesesaal ist hinten rechts.', english: 'Hello. The reading room is at the back on the right.' },
        { speaker: 'learner', text: 'Entschuldigung, ich verstehe nicht. Langsamer, bitte.', english: 'Excuse me, I do not understand. More slowly, please.' },
        { speaker: 'coach', text: 'Gern. Hinten rechts.', english: 'Gladly. At the back on the right.' },
        { speaker: 'learner', text: 'Danke für Ihre Hilfe.', english: 'Thank you for your help.' },
      ],
      errors: [
        { learner: 'Ich nicht verstehe', corrected: 'Ich verstehe nicht', explanation: 'The verb must stay in second position; nicht comes after it.' },
        { learner: 'Können Sie wiederholen das bitte?', corrected: 'Können Sie das bitte wiederholen?', explanation: 'The infinitive wiederholen goes to the end after a modal verb.' },
      ],
    },
  },
} as const satisfies LanguagePack;
