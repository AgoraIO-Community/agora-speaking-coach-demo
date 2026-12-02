import type { LevelOutline } from './schema';

// Lesson order. A language pack must provide content for every ID here.
export const LESSON_IDS = ['greetings', 'where-you-live', 'ordering', 'asking-for-help'] as const;

// Shared English side of the curriculum. Settings are fictional and U.S.-based.
export const LEVELS = [
  {
    id: 'beginner',
    title: 'Beginner',
    alignment: 'Organized against CEFR A1 and ACTFL Novice can-do descriptors. This places lessons, not learners.',
    units: [
      {
        id: 'meeting-people',
        title: 'Meeting people',
        lessons: [
          {
            id: 'greetings',
            title: 'Greet someone and give your name',
            objectives: ['I can greet someone and say goodbye.', 'I can say my name and ask for someone’s name.'],
            setting: 'You meet a new neighbor outside your apartment building in Boston. Use a fictional name.',
            role: 'a new neighbor outside the apartment building in Boston',
            prompts: ['Greet your neighbor.', 'Say your name and ask for theirs.', 'Say it is nice to meet them, then say goodbye.'],
          },
          {
            id: 'where-you-live',
            title: 'Say where you live and where you are from',
            objectives: ['I can say where I live.', 'I can say where I am from and ask someone the same.'],
            setting: 'You chat with a classmate before a community class in Chicago. Use fictional details.',
            role: 'a classmate before a community class in Chicago',
            prompts: ['Say which city you live in.', 'Say where you are from.', 'Ask your classmate where they are from.'],
          },
        ],
      },
      {
        id: 'everyday-needs',
        title: 'Everyday needs',
        lessons: [
          {
            id: 'ordering',
            title: 'Order food and a drink politely',
            objectives: ['I can order a simple meal and a drink.', 'I can say please and thank you when ordering.'],
            setting: 'You order at a fictional café in Seattle. No real order is placed.',
            role: 'the server at a fictional café in Seattle',
            prompts: ['Order one thing to eat.', 'Order one thing to drink.', 'Ask for the check and say thank you.'],
          },
          {
            id: 'asking-for-help',
            title: 'Ask for help and repetition',
            objectives: ['I can say I do not understand.', 'I can ask someone to repeat or speak slowly.'],
            setting: 'You ask a staff member for directions at a fictional library in Denver.',
            role: 'a staff member at the information desk of a fictional library in Denver',
            prompts: ['Say that you do not understand.', 'Ask the person to repeat.', 'Ask the person to speak more slowly, then thank them.'],
          },
        ],
      },
    ],
  },
] as const satisfies readonly LevelOutline[];
