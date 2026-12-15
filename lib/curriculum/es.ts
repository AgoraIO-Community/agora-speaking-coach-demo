// Spanish beginner pack (formal "usted" throughout).
import type { LanguagePack } from './schema';

export const es = {
  flag: { symbol: '🇪🇸', country: 'Spain' },
  id: 'es',
  name: 'Spanish',
  nativeName: 'Español',
  recognitionLocale: 'es-ES',
  framework: {
    name: 'CEFR A1 / ACTFL Novice',
    url: 'https://www.coe.int/en/web/common-european-framework-reference-languages',
    note: 'Objectives are organized against CEFR A1 and ACTFL Novice can-do descriptors; this organizes the lessons and does not rate the learner.',
  },
  lessons: {
    greetings: {
      taskTerms: [[0, 1], [2, 3], [4, 5]],
      vocabulary: [
        { text: 'Hola', english: 'Hello' },
        { text: 'Buenas noches', english: 'Good evening' },
        { text: 'Me llamo Alex', english: 'My name is Alex', accept: ['Me llamo'], nameSlot: { text: 'Alex', english: 'Alex' } },
        { text: '¿Cómo se llama usted?', english: 'What is your name?' },
        { text: 'Mucho gusto', english: 'Nice to meet you' },
        { text: 'Adiós', english: 'Goodbye' },
      ],
      grammar: {
        point: 'Saying your name with llamarse',
        explanation: 'Use the reflexive verb llamarse, literally "to call oneself": me llamo, se llama. Do not add the verb ser.',
        example: { text: 'Me llamo Alex', english: 'My name is Alex' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Hola. ¿Cómo se llama usted?', english: 'Hello. What is your name?' },
        { speaker: 'learner', text: 'Me llamo Alex. Mucho gusto.', english: 'My name is Alex. Nice to meet you.' },
        { speaker: 'coach', text: 'Igualmente, Alex.', english: 'Likewise, Alex.' },
        { speaker: 'learner', text: 'Adiós.', english: 'Goodbye.' },
      ],
      errors: [
        { learner: 'Yo llamo Alex', corrected: 'Me llamo Alex', explanation: 'The verb is reflexive, so it needs me: me llamo.' },
        { learner: 'Buenos noches', corrected: 'Buenas noches', explanation: 'Noches is feminine, so the greeting is buenas, not buenos.' },
      ],
    },
    'where-you-live': {
      taskTerms: [[0], [1], [2]],
      vocabulary: [
        { text: 'Vivo en Chicago', english: 'I live in Chicago', accept: ['Vivo en'] },
        { text: 'Soy de Boston', english: 'I am from Boston', accept: ['Soy de'] },
        { text: '¿De dónde es usted?', english: 'Where are you from?' },
        { text: '¿Dónde vive usted?', english: 'Where do you live?' },
        { text: 'Me gusta la ciudad', english: 'I like the city' },
        { text: 'Vivo cerca de aquí', english: 'I live near here' },
      ],
      grammar: {
        point: 'Origin with ser de, home with vivir en',
        explanation: 'Use ser de for where you are from and vivir en for where you live. Do not use estar for origin.',
        example: { text: 'Soy de Boston', english: 'I am from Boston' },
      },
      dialogue: [
        { speaker: 'coach', text: '¿Dónde vive usted?', english: 'Where do you live?' },
        { speaker: 'learner', text: 'Vivo en Chicago. ¿De dónde es usted?', english: 'I live in Chicago. Where are you from?' },
        { speaker: 'coach', text: 'Soy de Denver. ¿Y usted?', english: 'I am from Denver. And you?' },
        { speaker: 'learner', text: 'Soy de Boston. Me gusta la ciudad.', english: 'I am from Boston. I like the city.' },
      ],
      errors: [
        { learner: 'Estoy de Boston', corrected: 'Soy de Boston', explanation: 'Origin uses ser, not estar.' },
        { learner: 'Soy vivo en Chicago', corrected: 'Vivo en Chicago', explanation: 'Vivir already means "to live", so no extra verb ser is needed.' },
      ],
    },
    ordering: {
      taskTerms: [[0], [1, 3], [4]],
      vocabulary: [
        { text: 'Quisiera un sándwich', english: 'I would like a sandwich' },
        { text: 'Quisiera un café', english: 'I would like a coffee' },
        { text: 'La carta, por favor', english: 'The menu, please' },
        { text: 'Agua, por favor', english: 'Water, please' },
        { text: 'La cuenta, por favor', english: 'The check, please' },
        { text: 'Muchas gracias', english: 'Thank you very much' },
      ],
      grammar: {
        point: 'Polite requests with quisiera',
        explanation: 'Quisiera means "I would like" and sounds softer than quiero. Add por favor to be polite.',
        example: { text: 'Quisiera un café', english: 'I would like a coffee' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Buenas tardes. ¿Qué desea?', english: 'Good afternoon. What would you like?' },
        { speaker: 'learner', text: 'Quisiera un sándwich y un café, por favor.', english: 'I would like a sandwich and a coffee, please.' },
        { speaker: 'coach', text: 'Aquí tiene. ¿Algo más?', english: 'Here you are. Anything else?' },
        { speaker: 'learner', text: 'La cuenta, por favor. Muchas gracias.', english: 'The check, please. Thank you very much.' },
      ],
      errors: [
        { learner: 'Quisiera una café', corrected: 'Quisiera un café', explanation: 'Café is masculine, so it takes un.' },
        { learner: 'Quiero la cuenta', corrected: 'La cuenta, por favor', explanation: 'Quiero sounds blunt to staff; ask politely with por favor.' },
      ],
    },
    'asking-for-help': {
      taskTerms: [[0], [1], [2]],
      vocabulary: [
        { text: 'No entiendo', english: 'I do not understand' },
        { text: '¿Puede repetir, por favor?', english: 'Can you repeat that, please?' },
        { text: 'Más despacio, por favor', english: 'More slowly, please' },
        { text: 'Disculpe', english: 'Excuse me' },
        { text: 'Hablo un poco de español', english: 'I speak a little Spanish' },
        { text: 'Gracias por su ayuda', english: 'Thank you for your help' },
      ],
      grammar: {
        point: 'Negation with no',
        explanation: 'Put no directly before the verb to make it negative. Nothing is added at the end.',
        example: { text: 'No entiendo', english: 'I do not understand' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Buenas tardes. La sala de lectura está al fondo, a la derecha.', english: 'Good afternoon. The reading room is at the back, on the right.' },
        { speaker: 'learner', text: 'Disculpe, no entiendo. Más despacio, por favor.', english: 'Excuse me, I do not understand. More slowly, please.' },
        { speaker: 'coach', text: 'Claro. Al fondo, a la derecha.', english: 'Of course. At the back, on the right.' },
        { speaker: 'learner', text: 'Gracias por su ayuda.', english: 'Thank you for your help.' },
      ],
      errors: [
        { learner: 'Hablo un poco español', corrected: 'Hablo un poco de español', explanation: 'After un poco, the language needs de.' },
        { learner: 'Yo no entender', corrected: 'No entiendo', explanation: 'Conjugate the verb: entender becomes entiendo for "I".' },
      ],
    },
  },
} as const satisfies LanguagePack;
