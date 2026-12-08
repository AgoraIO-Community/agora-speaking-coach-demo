'use client';

import { ChevronDown } from 'lucide-react';
import { PRACTICE_LANGUAGES } from '@/lib/lessons';
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

const languageNames = PRACTICE_LANGUAGES.map(({ name }) => name).join(', ');

const questions = [
  {
    question: 'What is this?',
    answer:
      'A speaking coach for English-speaking learners. Choose a language, a level and a lesson, then talk with a coach that teaches toward that lesson’s objectives. The lesson content on screen is the same content the coach is given.',
  },
  {
    question: 'Which languages and levels are there?',
    answer: `${languageNames}. Each has the same beginner lessons, organized against public frameworks (CEFR and ACTFL can-do descriptors, plus the framework noted per language in the source). The lessons are placed against those descriptors; nobody is rated.`,
  },
  {
    question: 'How does the voice pipeline work?',
    answer:
      'Your browser joins an Agora RTC channel with a voice agent. Agora speech recognition, limited to English and your practice language, turns your speech into text; a text model writes the coach\'s English reply; Agora-managed text-to-speech reads it aloud. Practice-language words never go inside the English reply: the model sends them separately through a "speak" tool, so they are spoken on their own in that language and appear in the transcript in native script.',
  },
  {
    question: 'How do I change lesson?',
    answer:
      'Use Previous lesson, Next lesson or the lesson picker on screen. The coach follows the lesson shown, not a spoken request. Switching restarts the coach on the same call; the live transcript starts fresh and earlier turns are kept for your recap. Language and level are fixed for a session: end it and start again to change them.',
  },
  {
    question: 'How do the word cards work?',
    answer:
      'The six cards are the lesson’s new words. A card is “heard” when the coach says it and collected (“You said it”) when one of your finished turns contains it. “On your own” means you said it before the coach had just said it, and “Brought back” means you said it again in a later session. “The coach understood you” means the transcript had a close match, not the exact words. The transcript comes from the model’s own transcription, so a word can be missed; a missing mark is “not yet”, never a judgment.',
  },
  {
    question: 'What are the stars and the scene round?',
    answer:
      'Each lesson has three tasks; a star lights when you do one. A star marked “Coach’s read of your words” was lit from the meaning of what you said (when that optional check is enabled), not just from a card word. Light all three and “Play the scene” appears: the coach plays the lesson’s role in character, and finishing the tasks there earns a scene medal. Nothing you earn is ever taken away, and there is no countdown to lose it.',
  },
  {
    question: 'Can it score my pronunciation or level?',
    answer:
      'No. Feedback is based on recognized text, not on acoustic analysis. It does not score pronunciation, accent or fluency, and it does not assign a CEFR, JLPT, TOPIK or any other level. Stars, medals and badges count practice that happened; they are not scores.',
  },
  {
    question: 'What is in the written recap?',
    answer:
      'When you end a session: the lessons covered, which lesson expressions the transcript shows you saying, one strength and up to two things to work on that quote your actual words, and a suggested next lesson. With no recognized turns of yours there is not enough evidence for personal feedback. The recap itself is not saved; only the small progress facts described below are.',
  },
  {
    question: 'Can I try immersion?',
    answer:
      'Ask the coach for immersion and it will practice only in the target language. Say you do not understand, or ask for English, and it returns to English guidance.',
  },
  {
    question: 'How long does a session last?',
    answer:
      'Each session ends automatically after 10 minutes. From the recap you can practice the same lesson again or start the next one right away.',
  },
  {
    question: 'Is my progress saved?',
    answer:
      'Only small facts are saved in this browser: best stars, scene medals, which card words you have said, practice days and badges. Transcripts, quotes and feedback are never saved. If the server is configured to keep a copy, the setup screen says “Saved in this browser and on this server”. Use “Clear saved progress” on the setup screen to remove it.',
  },
  {
    question: 'Where is the developer guide?',
    answer: 'Open Build in the header, next to FAQ and Inspector, for setup steps and the source.',
  },
  {
    question: 'What if my microphone does not work?',
    answer: 'Check microphone permission, your selected input device and mute status, then end the session and start again.',
  },
];

export function ScenarioFaq() {
  return (
    <DialogContent className="demo-inspector demo-faq-drawer">
      <DialogHeader className="demo-faq-heading">
        <DialogTitle>Frequently asked questions</DialogTitle>
        <DialogDescription>How the coach works and what to expect.</DialogDescription>
      </DialogHeader>
      <div className="demo-faq-list">
        {questions.map(({ question, answer }) => (
          <details className="demo-faq-item" key={question}>
            <summary>
              <span>{question}</span>
              <ChevronDown className="demo-faq-chevron" size={16} aria-hidden="true" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </DialogContent>
  );
}
