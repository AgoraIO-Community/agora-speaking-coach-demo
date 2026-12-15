// Korean beginner pack: original teaching content for the shared skeleton, with Revised Romanization readings.
import type { LanguagePack } from './schema';

export const ko = {
  flag: { symbol: '🇰🇷', country: 'South Korea' },
  id: 'ko',
  name: 'Korean',
  nativeName: '한국어',
  recognitionLocale: 'ko-KR',
  readingAid: {
    name: 'Revised Romanization of Korean',
    convention:
      'Revised Romanization of Korean (2000), applied to standard pronunciation as the system prescribes: liaison and nasal assimilation are reflected within a word (이름이 → ireumi, 감사합니다 → gamsahamnida), tensification is not marked, word spacing follows the Hangul, capitals at sentence start and for names.',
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
        { text: '안녕하세요', reading: 'Annyeonghaseyo', english: 'Hello.' },
        { text: '저는 알렉스예요', reading: 'Jeoneun Allekseuyeyo', english: 'I’m Alex.', nameSlot: { displayFrame: '제 이름은 {name}입니다', readingFrame: 'Je ireumeun {name}imnida', text: '알렉스', reading: 'Allekseu', english: 'Alex', frames: ['저는 {name:open}예요', '저는 {name:closed}이에요'] } },
        { text: '성함이 어떻게 되세요?', reading: 'Seonghami eotteoke doeseyo?', english: 'May I ask your name? (polite)' },
        { text: '만나서 반갑습니다', reading: 'Mannaseo bangapseumnida', english: 'Nice to meet you.' },
        { text: '또 봬요', reading: 'Tto bwaeyo', english: 'See you again.' },
        { text: '안녕히 가세요', reading: 'Annyeonghi gaseyo', english: 'Goodbye (to someone who is leaving).' },
      ],
      grammar: {
        point: '이에요 / 예요 (“to be”)',
        explanation:
          'Use 예요 after a word ending in a vowel (알렉스예요) and 이에요 after a consonant (학생이에요). Both are polite, everyday forms.',
        example: { text: '제 이름은 알렉스예요.', reading: 'Je ireumeun Allekseuyeyo.', english: 'My name is Alex.' },
      },
      dialogue: [
        { speaker: 'coach', text: '안녕하세요! 저는 김민지예요. 성함이 어떻게 되세요?', reading: 'Annyeonghaseyo! Jeoneun Gim Minjiyeyo. Seonghami eotteoke doeseyo?', english: 'Hello! I’m Kim Minji. May I ask your name?' },
        { speaker: 'learner', text: '안녕하세요. 저는 알렉스예요. 만나서 반갑습니다.', reading: 'Annyeonghaseyo. Jeoneun Allekseuyeyo. Mannaseo bangapseumnida.', english: 'Hello. I’m Alex. Nice to meet you.' },
        { speaker: 'coach', text: '저도 반갑습니다. 앞으로 잘 부탁드려요.', reading: 'Jeodo bangapseumnida. Apeuro jal butakdeuryeoyo.', english: 'Nice to meet you too. I look forward to being neighbors.' },
        { speaker: 'learner', text: '네, 또 봬요. 안녕히 가세요.', reading: 'Ne, tto bwaeyo. Annyeonghi gaseyo.', english: 'Yes, see you again. Goodbye.' },
      ],
      errors: [
        {
          learner: '안녕히 계세요.',
          corrected: '안녕히 가세요.',
          reading: 'Annyeonghi gaseyo.',
          explanation: 'Your neighbor is walking away: say 안녕히 가세요 to someone who is leaving and 안녕히 계세요 to someone who stays.',
        },
        {
          learner: '저는 알렉스이에요.',
          corrected: '저는 알렉스예요.',
          reading: 'Jeoneun Allekseuyeyo.',
          explanation: '알렉스 ends in a vowel, so it takes 예요, not 이에요.',
        },
      ],
    },
    'where-you-live': {
      taskTerms: [[0], [1, 4], [2]],
      vocabulary: [
        { text: '시카고에 살아요', reading: 'Sikagoe sarayo', english: 'I live in Chicago.', accept: ['살아요'] },
        { text: '보스턴에서 왔어요', reading: 'Boseuteoneseo wasseoyo', english: 'I’m from Boston. (lit. I came from Boston.)', accept: ['왔어요'] },
        { text: '어디에서 오셨어요?', reading: 'Eodieseo osyeosseoyo?', english: 'Where are you from? (polite)' },
        { text: '어디에 사세요?', reading: 'Eodie saseyo?', english: 'Where do you live? (polite)' },
        { text: '미국 사람이에요', reading: 'Miguk saramieyo', english: 'I’m American.' },
        { text: '아, 그래요?', reading: 'A, geuraeyo?', english: 'Oh, really?' },
      ],
      grammar: {
        point: '에 (in, to) vs 에서 (from)',
        explanation:
          'Use 에 for the city you live in with 살아요 (에서 is also heard here). Use 에서 with 왔어요 to say where you come from.',
        example: { text: '저는 시카고에 살아요.', reading: 'Jeoneun Sikagoe sarayo.', english: 'I live in Chicago.' },
      },
      dialogue: [
        { speaker: 'coach', text: '알렉스 씨는 어디에 사세요?', reading: 'Allekseu ssineun eodie saseyo?', english: 'Alex, where do you live?' },
        { speaker: 'learner', text: '저는 시카고에 살아요. 보스턴에서 왔어요.', reading: 'Jeoneun Sikagoe sarayo. Boseuteoneseo wasseoyo.', english: 'I live in Chicago. I’m from Boston.' },
        { speaker: 'coach', text: '아, 그래요? 저도 시카고에 살아요.', reading: 'A, geuraeyo? Jeodo Sikagoe sarayo.', english: 'Oh, really? I live in Chicago too.' },
        { speaker: 'learner', text: '어디에서 오셨어요?', reading: 'Eodieseo osyeosseoyo?', english: 'Where are you from?' },
      ],
      errors: [
        {
          learner: '보스턴에 왔어요.',
          corrected: '보스턴에서 왔어요.',
          reading: 'Boseuteoneseo wasseoyo.',
          explanation: '에 marks a destination (“came to Boston”); “from” needs 에서.',
        },
        {
          learner: '저는 미국이에요.',
          corrected: '저는 미국 사람이에요.',
          reading: 'Jeoneun Miguk saramieyo.',
          explanation: '미국 is the country; add 사람 (“person”) to say “I am American.”',
        },
      ],
    },
    ordering: {
      taskTerms: [[1], [2, 3], [4]],
      vocabulary: [
        { text: '저기요', reading: 'Jeogiyo', english: 'Excuse me (to call staff).' },
        { text: '샌드위치 하나 주세요', reading: 'Saendeuwichi hana juseyo', english: 'One sandwich, please.' },
        { text: '커피 한 잔 주세요', reading: 'Keopi han jan juseyo', english: 'One coffee, please.' },
        { text: '물 좀 주세요', reading: 'Mul jom juseyo', english: 'Some water, please.' },
        { text: '계산해 주세요', reading: 'Gyesanhae juseyo', english: 'The check, please. (lit. Please ring me up.)' },
        { text: '감사합니다', reading: 'Gamsahamnida', english: 'Thank you.' },
      ],
      grammar: {
        point: 'Noun + number/counter + 주세요',
        explanation:
          '주세요 means “please give me.” Count items with 하나, 둘 and cups with 잔, using the short forms 한, 두 before a counter.',
        example: { text: '커피 두 잔 주세요.', reading: 'Keopi du jan juseyo.', english: 'Two coffees, please.' },
      },
      dialogue: [
        { speaker: 'coach', text: '어서 오세요. 주문하시겠어요?', reading: 'Eoseo oseyo. Jumunhasigesseoyo?', english: 'Welcome. Would you like to order?' },
        { speaker: 'learner', text: '샌드위치 하나 주세요. 그리고 커피 한 잔 주세요.', reading: 'Saendeuwichi hana juseyo. Geurigo keopi han jan juseyo.', english: 'One sandwich, please. And one coffee, please.' },
        { speaker: 'coach', text: '네, 여기 있습니다.', reading: 'Ne, yeogi itseumnida.', english: 'Sure, here you are.' },
        { speaker: 'learner', text: '감사합니다. 계산해 주세요.', reading: 'Gamsahamnida. Gyesanhae juseyo.', english: 'Thank you. The check, please.' },
      ],
      errors: [
        {
          learner: '커피 하나 잔 주세요.',
          corrected: '커피 한 잔 주세요.',
          reading: 'Keopi han jan juseyo.',
          explanation: '하나 shortens to 한 before a counter such as 잔.',
        },
        {
          learner: '저는 커피를 원해요.',
          corrected: '커피 한 잔 주세요.',
          reading: 'Keopi han jan juseyo.',
          explanation: '원해요 is a word-for-word “I want” and sounds stiff when ordering; use 주세요.',
        },
      ],
    },
    'asking-for-help': {
      taskTerms: [[1], [2], [3]],
      vocabulary: [
        { text: '실례합니다', reading: 'Sillyehamnida', english: 'Excuse me.' },
        { text: '이해가 안 돼요', reading: 'Ihaega an dwaeyo', english: 'I don’t understand.' },
        { text: '다시 한번 말씀해 주세요', reading: 'Dasi hanbeon malsseumhae juseyo', english: 'Please say that once more.' },
        { text: '좀 더 천천히 말씀해 주세요', reading: 'Jom deo cheoncheonhi malsseumhae juseyo', english: 'Please speak a little more slowly.' },
        { text: '화장실이 어디예요?', reading: 'Hwajangsiri eodiyeyo?', english: 'Where is the restroom?' },
        { text: '정말 감사합니다', reading: 'Jeongmal gamsahamnida', english: 'Thank you very much.' },
      ],
      grammar: {
        point: 'Verb + 아/어 주세요 (please do … for me)',
        explanation:
          'Verb stem + 아/어 주세요 asks someone to do something for you. With staff, use the honorific verb 말씀하다 (“to speak”), as in 말씀해 주세요.',
        example: { text: '다시 말씀해 주시겠어요?', reading: 'Dasi malsseumhae jusigesseoyo?', english: 'Could you say that again?' },
      },
      dialogue: [
        { speaker: 'coach', text: '안녕하세요. 무엇을 도와드릴까요?', reading: 'Annyeonghaseyo. Mueoseul dowadeurilkkayo?', english: 'Hello. How can I help you?' },
        { speaker: 'learner', text: '실례합니다. 화장실이 어디예요?', reading: 'Sillyehamnida. Hwajangsiri eodiyeyo?', english: 'Excuse me. Where is the restroom?' },
        { speaker: 'coach', text: '화장실은 이 층 엘리베이터 오른쪽에 있어요.', reading: 'Hwajangsireun i cheung ellibeiteo oreunjjoge isseoyo.', english: 'The restroom is on this floor, to the right of the elevator.' },
        { speaker: 'learner', text: '죄송해요, 이해가 안 돼요. 좀 더 천천히 말씀해 주세요.', reading: 'Joesonghaeyo, ihaega an dwaeyo. Jom deo cheoncheonhi malsseumhae juseyo.', english: 'Sorry, I don’t understand. Please speak a little more slowly.' },
      ],
      errors: [
        {
          learner: '몰라요.',
          corrected: '이해가 안 돼요.',
          reading: 'Ihaega an dwaeyo.',
          explanation: '몰라요 means “I don’t know” and can sound curt; to say you did not understand, use 이해가 안 돼요.',
        },
        {
          learner: '천천히 말하세요.',
          corrected: '천천히 말씀해 주세요.',
          reading: 'Cheoncheonhi malsseumhae juseyo.',
          explanation: '말하세요 sounds like an instruction; 말씀해 주세요 politely asks a favor.',
        },
      ],
    },
  },
} as const satisfies LanguagePack;
