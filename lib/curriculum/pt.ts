// Brazilian Portuguese beginner pack (polite "você" throughout).
import type { LanguagePack } from './schema';

export const pt = {
  id: 'pt',
  flag: { symbol: '🇧🇷', country: 'Brazil' },
  name: 'Brazilian Portuguese',
  nativeName: 'Português do Brasil',
  pickerLabel: { nativeName: 'Português', name: 'Portuguese' },
  languageCode: 'pt-BR',
  framework: {
    name: 'CEFR A1 / ACTFL Novice',
    url: 'https://www.coe.int/en/web/common-european-framework-reference-languages',
    note: 'Objectives are organized against CEFR A1 and ACTFL Novice can-do descriptors; this organizes the lessons and does not rate the learner.',
  },
  lessons: {
    greetings: {
      taskTerms: [[0, 1], [2, 3], [4, 5]],
      vocabulary: [
        { text: 'Olá', english: 'Hello' },
        { text: 'Boa noite', english: 'Good evening' },
        { text: 'Meu nome é Alex', english: 'My name is Alex', accept: ['Meu nome é'], nameSlot: { text: 'Alex', english: 'Alex' } },
        { text: 'Qual é o seu nome?', english: 'What is your name?' },
        { text: 'Muito prazer', english: 'Nice to meet you' },
        { text: 'Tchau', english: 'Goodbye' },
      ],
      grammar: {
        point: 'Giving your name with ser',
        explanation: 'Use ser (é) with a possessive to give a name: meu nome é, seu nome é. The possessive agrees with nome, which is masculine.',
        example: { text: 'Meu nome é Alex', english: 'My name is Alex' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Olá. Qual é o seu nome?', english: 'Hello. What is your name?' },
        { speaker: 'learner', text: 'Meu nome é Alex. Muito prazer.', english: 'My name is Alex. Nice to meet you.' },
        { speaker: 'coach', text: 'Igualmente, Alex.', english: 'Likewise, Alex.' },
        { speaker: 'learner', text: 'Tchau.', english: 'Goodbye.' },
      ],
      errors: [
        { learner: 'Bom noite', corrected: 'Boa noite', explanation: 'Noite is feminine, so the greeting is boa, not bom.' },
        { learner: 'Qual é a seu nome?', corrected: 'Qual é o seu nome?', explanation: 'Nome is masculine, so the article is o, not a.' },
      ],
    },
    'where-you-live': {
      taskTerms: [[0], [1], [2]],
      vocabulary: [
        { text: 'Eu moro em Chicago', english: 'I live in Chicago', accept: ['Eu moro em'] },
        { text: 'Eu sou de Boston', english: 'I am from Boston', accept: ['Eu sou de'] },
        { text: 'De onde você é?', english: 'Where are you from?' },
        { text: 'Onde você mora?', english: 'Where do you live?' },
        { text: 'Eu gosto da cidade', english: 'I like the city' },
        { text: 'Eu moro perto daqui', english: 'I live near here' },
      ],
      grammar: {
        point: 'gostar de and contractions',
        explanation: 'Gostar is followed by de. Before a feminine noun with a, de + a becomes da.',
        example: { text: 'Eu gosto da cidade', english: 'I like the city' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Onde você mora?', english: 'Where do you live?' },
        { speaker: 'learner', text: 'Eu moro em Chicago. De onde você é?', english: 'I live in Chicago. Where are you from?' },
        { speaker: 'coach', text: 'Eu sou de Denver. E você?', english: 'I am from Denver. And you?' },
        { speaker: 'learner', text: 'Eu sou de Boston. Eu gosto da cidade.', english: 'I am from Boston. I like the city.' },
      ],
      errors: [
        { learner: 'Eu estou de Boston', corrected: 'Eu sou de Boston', explanation: 'Origin uses ser, not estar.' },
        { learner: 'Eu gosto a cidade', corrected: 'Eu gosto da cidade', explanation: 'Gostar needs de, which joins with a to make da.' },
      ],
    },
    ordering: {
      taskTerms: [[0], [1, 3], [4]],
      vocabulary: [
        { text: 'Eu queria um sanduíche', english: 'I would like a sandwich' },
        { text: 'Eu queria um café', english: 'I would like a coffee' },
        { text: 'O cardápio, por favor', english: 'The menu, please' },
        { text: 'Água, por favor', english: 'Water, please' },
        { text: 'A conta, por favor', english: 'The check, please' },
        { text: 'Muito obrigado', english: 'Thank you very much', accept: ['Muito obrigada'] },
      ],
      grammar: {
        point: 'Polite requests with queria',
        explanation: 'Eu queria means "I would like" and is softer than eu quero. Add por favor to be polite.',
        example: { text: 'Eu queria um café', english: 'I would like a coffee' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Boa tarde. O que vai ser?', english: 'Good afternoon. What will it be?' },
        { speaker: 'learner', text: 'Eu queria um sanduíche e um café, por favor.', english: 'I would like a sandwich and a coffee, please.' },
        { speaker: 'coach', text: 'Aqui está. Mais alguma coisa?', english: 'Here you are. Anything else?' },
        { speaker: 'learner', text: 'A conta, por favor. Muito obrigado.', english: 'The check, please. Thank you very much.' },
      ],
      errors: [
        { learner: 'Eu queria uma café', corrected: 'Eu queria um café', explanation: 'Café is masculine, so it takes um.' },
        { learner: 'Eu queria um água', corrected: 'Eu queria uma água', explanation: 'Água is feminine, so it takes uma.' },
      ],
    },
    'asking-for-help': {
      taskTerms: [[0], [1], [2]],
      vocabulary: [
        { text: 'Eu não entendo', english: 'I do not understand' },
        { text: 'Pode repetir, por favor?', english: 'Can you repeat that, please?' },
        { text: 'Mais devagar, por favor', english: 'More slowly, please' },
        { text: 'Com licença', english: 'Excuse me' },
        { text: 'Eu falo um pouco de português', english: 'I speak a little Portuguese' },
        { text: 'Obrigado pela ajuda', english: 'Thank you for your help', accept: ['Obrigada pela ajuda'] },
      ],
      grammar: {
        point: 'Polite requests with pode plus infinitive',
        explanation: 'Pode means "can you" and is followed by the basic form of the verb. The second verb never changes.',
        example: { text: 'Pode repetir, por favor?', english: 'Can you repeat that, please?' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Boa tarde. A sala de leitura fica no fundo, à direita.', english: 'Good afternoon. The reading room is at the back, on the right.' },
        { speaker: 'learner', text: 'Com licença, eu não entendo. Mais devagar, por favor.', english: 'Excuse me, I do not understand. More slowly, please.' },
        { speaker: 'coach', text: 'Claro. No fundo, à direita.', english: 'Of course. At the back, on the right.' },
        { speaker: 'learner', text: 'Obrigado pela ajuda.', english: 'Thank you for your help.' },
      ],
      errors: [
        { learner: 'Eu entendo não', corrected: 'Eu não entendo', explanation: 'Put não before the verb to negate it.' },
        { learner: 'Eu falo um pouco português', corrected: 'Eu falo um pouco de português', explanation: 'After um pouco, the language needs de.' },
      ],
    },
  },
} as const satisfies LanguagePack;
