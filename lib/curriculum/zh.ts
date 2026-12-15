// Original beginner Mandarin teaching content; not yet native-speaker reviewed.
import type { LanguagePack } from './schema';

export const zh = {
  flag: { symbol: '🇨🇳', country: 'China' },
  "id": "zh",
  "name": "Mandarin",
  "nativeName": "普通话",
  "recognitionLocale": "zh-CN",
  "readingAid": {
    "name": "Hanyu Pinyin",
    "convention": "Simplified Chinese with Hanyu Pinyin and tone marks. Unmarked syllables have a neutral tone. 一 reflects common tone changes before the next syllable; other syllables retain citation tones, including third-tone pairs. Pinyin letters are not English sound spellings; listen to the coach for tones and sounds."
  },
  "framework": {
    "name": "CEFR A1 / ACTFL Novice",
    "url": "https://www.coe.int/en/web/common-european-framework-reference-languages",
    "note": "Beginner can-do objectives organize these original lessons; they do not assign proficiency or certify HSK alignment."
  },
  "lessons": {
    "greetings": {
      "taskTerms": [
        [
          0,
          1
        ],
        [
          2,
          3
        ],
        [
          4,
          5
        ]
      ],
      "vocabulary": [
        {
          "text": "你好",
          "reading": "Nǐ hǎo",
          "english": "Hello."
        },
        {
          "text": "早上好",
          "reading": "Zǎoshang hǎo",
          "english": "Good morning."
        },
        {
          "text": "我叫亚历克斯",
          "reading": "Wǒ jiào Yàlìkèsī",
          "english": "My name is Alex.",
          "accept": [
            "我叫"
          ],
          "nameSlot": {
            "text": "亚历克斯",
            "reading": "Yàlìkèsī",
            "english": "Alex"
          }
        },
        {
          "text": "你叫什么名字？",
          "reading": "Nǐ jiào shénme míngzi?",
          "english": "What is your name?"
        },
        {
          "text": "很高兴认识你",
          "reading": "Hěn gāoxìng rènshi nǐ",
          "english": "Nice to meet you."
        },
        {
          "text": "再见",
          "reading": "Zàijiàn",
          "english": "Goodbye."
        }
      ],
      "grammar": {
        "point": "我叫 + name",
        "explanation": "叫 introduces a name. Put the person first, then 叫 and the name. 什么名字 asks what name someone has.",
        "example": {
          "text": "我叫亚历克斯。你呢？",
          "reading": "Wǒ jiào Yàlìkèsī. Nǐ ne?",
          "english": "My name is Alex. And you?"
        }
      },
      "dialogue": [
        {
          "speaker": "coach",
          "text": "你好！我叫安娜。你叫什么名字？",
          "reading": "Nǐ hǎo! Wǒ jiào Ānnà. Nǐ jiào shénme míngzi?",
          "english": "Hello! My name is Anna. What is your name?"
        },
        {
          "speaker": "learner",
          "text": "我叫亚历克斯。很高兴认识你。",
          "reading": "Wǒ jiào Yàlìkèsī. Hěn gāoxìng rènshi nǐ.",
          "english": "My name is Alex. Nice to meet you."
        },
        {
          "speaker": "coach",
          "text": "我也很高兴认识你。",
          "reading": "Wǒ yě hěn gāoxìng rènshi nǐ.",
          "english": "Nice to meet you too."
        },
        {
          "speaker": "learner",
          "text": "再见！",
          "reading": "Zàijiàn!",
          "english": "Goodbye!"
        }
      ],
      "errors": [
        {
          "learner": "我叫是亚历克斯。",
          "corrected": "我叫亚历克斯。",
          "reading": "Wǒ jiào Yàlìkèsī.",
          "explanation": "叫 already introduces your name; do not add 是 after it."
        },
        {
          "learner": "你叫名字什么？",
          "corrected": "你叫什么名字？",
          "reading": "Nǐ jiào shénme míngzi?",
          "explanation": "什么 goes directly before 名字: 什么名字 means “what name”."
        }
      ]
    },
    "where-you-live": {
      "taskTerms": [
        [
          0
        ],
        [
          1,
          4
        ],
        [
          2,
          3
        ]
      ],
      "vocabulary": [
        {
          "text": "我住在芝加哥",
          "reading": "Wǒ zhù zài Zhījiāgē",
          "english": "I live in Chicago.",
          "accept": [
            "我住在"
          ]
        },
        {
          "text": "我来自波士顿",
          "reading": "Wǒ láizì Bōshìdùn",
          "english": "I am from Boston.",
          "accept": [
            "我来自"
          ]
        },
        {
          "text": "你来自哪里？",
          "reading": "Nǐ láizì nǎlǐ?",
          "english": "Where are you from?"
        },
        {
          "text": "你住在哪里？",
          "reading": "Nǐ zhù zài nǎlǐ?",
          "english": "Where do you live?"
        },
        {
          "text": "我来自美国",
          "reading": "Wǒ láizì Měiguó",
          "english": "I am from the United States."
        },
        {
          "text": "你呢？",
          "reading": "Nǐ ne?",
          "english": "And you?"
        }
      ],
      "grammar": {
        "point": "住在 + place",
        "explanation": "住在 introduces where someone lives. Put the place after 在. 哪里 takes the place of the location in a question.",
        "example": {
          "text": "我现在住在芝加哥。",
          "reading": "Wǒ xiànzài zhù zài Zhījiāgē.",
          "english": "I live in Chicago now."
        }
      },
      "dialogue": [
        {
          "speaker": "coach",
          "text": "你住在哪里？",
          "reading": "Nǐ zhù zài nǎlǐ?",
          "english": "Where do you live?"
        },
        {
          "speaker": "learner",
          "text": "我住在芝加哥。我来自波士顿。你呢？",
          "reading": "Wǒ zhù zài Zhījiāgē. Wǒ láizì Bōshìdùn. Nǐ ne?",
          "english": "I live in Chicago. I am from Boston. And you?"
        },
        {
          "speaker": "coach",
          "text": "我也住在芝加哥。",
          "reading": "Wǒ yě zhù zài Zhījiāgē.",
          "english": "I live in Chicago too."
        },
        {
          "speaker": "learner",
          "text": "你来自哪里？",
          "reading": "Nǐ láizì nǎlǐ?",
          "english": "Where are you from?"
        }
      ],
      "errors": [
        {
          "learner": "我住是芝加哥。",
          "corrected": "我住在芝加哥。",
          "reading": "Wǒ zhù zài Zhījiāgē.",
          "explanation": "Use 在 to introduce the place where you live, rather than 是."
        },
        {
          "learner": "你哪里来自？",
          "corrected": "你来自哪里？",
          "reading": "Nǐ láizì nǎlǐ?",
          "explanation": "Keep the question word in the position of the place: after 来自."
        }
      ]
    },
    "ordering": {
      "taskTerms": [
        [
          1
        ],
        [
          2,
          3
        ],
        [
          4
        ]
      ],
      "vocabulary": [
        {
          "text": "请问",
          "reading": "Qǐngwèn",
          "english": "Excuse me (to ask a question)."
        },
        {
          "text": "请给我一个三明治",
          "reading": "Qǐng gěi wǒ yí ge sānmíngzhì",
          "english": "A sandwich, please."
        },
        {
          "text": "请给我一杯咖啡",
          "reading": "Qǐng gěi wǒ yì bēi kāfēi",
          "english": "A coffee, please."
        },
        {
          "text": "请给我一杯水",
          "reading": "Qǐng gěi wǒ yì bēi shuǐ",
          "english": "A glass of water, please."
        },
        {
          "text": "请给我账单",
          "reading": "Qǐng gěi wǒ zhàngdān",
          "english": "The check, please."
        },
        {
          "text": "谢谢",
          "reading": "Xièxie",
          "english": "Thank you."
        }
      ],
      "grammar": {
        "point": "请给我 + quantity + item",
        "explanation": "请给我 makes a polite request: “please give me”. Use a measure word between the number and item: 一杯咖啡 is one cup of coffee; 一个三明治 is one sandwich.",
        "example": {
          "text": "请给我一杯咖啡和一个三明治。",
          "reading": "Qǐng gěi wǒ yì bēi kāfēi hé yí ge sānmíngzhì.",
          "english": "A coffee and a sandwich, please."
        }
      },
      "dialogue": [
        {
          "speaker": "coach",
          "text": "你好！你想要什么？",
          "reading": "Nǐ hǎo! Nǐ xiǎng yào shénme?",
          "english": "Hello! What would you like?"
        },
        {
          "speaker": "learner",
          "text": "请给我一个三明治和一杯咖啡。",
          "reading": "Qǐng gěi wǒ yí ge sānmíngzhì hé yì bēi kāfēi.",
          "english": "A sandwich and a coffee, please."
        },
        {
          "speaker": "coach",
          "text": "好的。还要别的吗？",
          "reading": "Hǎo de. Hái yào bié de ma?",
          "english": "Of course. Anything else?"
        },
        {
          "speaker": "learner",
          "text": "请给我一杯水。谢谢！",
          "reading": "Qǐng gěi wǒ yì bēi shuǐ. Xièxie!",
          "english": "A glass of water, please. Thank you!"
        }
      ],
      "errors": [
        {
          "learner": "请给我一咖啡。",
          "corrected": "请给我一杯咖啡。",
          "reading": "Qǐng gěi wǒ yì bēi kāfēi.",
          "explanation": "Add the measure word 杯 between 一 and 咖啡 when ordering a cup."
        },
        {
          "learner": "给我请账单。",
          "corrected": "请给我账单。",
          "reading": "Qǐng gěi wǒ zhàngdān.",
          "explanation": "Place 请 before the request 给我账单 to say “please”."
        }
      ]
    },
    "asking-for-help": {
      "taskTerms": [
        [
          1
        ],
        [
          2
        ],
        [
          3
        ]
      ],
      "vocabulary": [
        {
          "text": "不好意思",
          "reading": "Bù hǎoyìsi",
          "english": "Excuse me. / Sorry."
        },
        {
          "text": "我不明白",
          "reading": "Wǒ bù míngbai",
          "english": "I do not understand."
        },
        {
          "text": "请再说一遍",
          "reading": "Qǐng zài shuō yí biàn",
          "english": "Please say it again."
        },
        {
          "text": "请说慢一点",
          "reading": "Qǐng shuō màn yìdiǎn",
          "english": "Please speak a little more slowly."
        },
        {
          "text": "洗手间在哪里？",
          "reading": "Xǐshǒujiān zài nǎlǐ?",
          "english": "Where is the restroom?"
        },
        {
          "text": "非常感谢",
          "reading": "Fēicháng gǎnxiè",
          "english": "Thank you very much."
        }
      ],
      "grammar": {
        "point": "请 + action",
        "explanation": "Use 请 before an action for a polite request. 再 goes before 说 to ask someone to speak again; 慢一点 goes after 说 to ask for slower speech.",
        "example": {
          "text": "请再说一遍，说慢一点。",
          "reading": "Qǐng zài shuō yí biàn, shuō màn yìdiǎn.",
          "english": "Please say it again, a little more slowly."
        }
      },
      "dialogue": [
        {
          "speaker": "coach",
          "text": "洗手间在右边。",
          "reading": "Xǐshǒujiān zài yòubian.",
          "english": "The restroom is on the right."
        },
        {
          "speaker": "learner",
          "text": "不好意思，我不明白。请再说一遍。",
          "reading": "Bù hǎoyìsi, wǒ bù míngbai. Qǐng zài shuō yí biàn.",
          "english": "Sorry, I do not understand. Please say it again."
        },
        {
          "speaker": "coach",
          "text": "好的。洗手间在右边。",
          "reading": "Hǎo de. Xǐshǒujiān zài yòubian.",
          "english": "Of course. The restroom is on the right."
        },
        {
          "speaker": "learner",
          "text": "请说慢一点。非常感谢！",
          "reading": "Qǐng shuō màn yìdiǎn. Fēicháng gǎnxiè!",
          "english": "Please speak a little more slowly. Thank you very much!"
        }
      ],
      "errors": [
        {
          "learner": "请说再一遍。",
          "corrected": "请再说一遍。",
          "reading": "Qǐng zài shuō yí biàn.",
          "explanation": "再 goes before the verb 说 when asking someone to say something again."
        },
        {
          "learner": "洗手间哪里在？",
          "corrected": "洗手间在哪里？",
          "reading": "Xǐshǒujiān zài nǎlǐ?",
          "explanation": "在哪里 means “is where”; put 哪里 after 在."
        }
      ]
    }
  }
} as const satisfies LanguagePack;
