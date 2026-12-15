// Modern Greek beginner pack: original teaching content for the shared skeleton, with ELOT 743-style transcription.
import type { LanguagePack } from './schema';

export const el = {
  flag: { symbol: '🇬🇷', country: 'Greece' },
  id: 'el',
  name: 'Greek',
  nativeName: 'Ελληνικά',
  recognitionLocale: 'el-GR',
  pronunciationNote: 'th as in thin; dh as in this; kh as in loch; gh is a soft, voiced sound at the back of the mouth. Greek vowels stay short and pure.',
  readingAid: {
    name: 'ELOT 743 / ISO 843-style transcription, stress accents kept',
    convention:
      'ELOT 743 / ISO 843-style transcription with the monotonic stress accent kept on the vowel: η, ι, υ → i, i, y; ω → o; ου → ou; χ → ch; θ → th; αυ/ευ → av/ev, or af/ef before voiceless consonants; γγ → ng, γχ → nch; μπ → b at the start of a word, mp inside; ντ → nt; the Greek question mark ; is written ?.',
  },
  framework: {
    name: 'CEFR A1 / ACTFL Novice',
    url: 'https://www.coe.int/en/web/common-european-framework-reference-languages',
    note: 'Objectives are organized against CEFR A1 and ACTFL Novice can-do descriptors; this organizes lessons and does not rate the learner.',
  },
  lessons: {
    greetings: {
      taskTerms: [[0, 1], [2, 3], [4, 5]],
      vocabulary: [
        { text: 'Γεια σας', reading: 'Geia sas', pronunciation: 'yah sahs', english: 'Hello / Goodbye (polite).' },
        { text: 'Καλημέρα', reading: 'Kaliméra', pronunciation: 'kah-lee-MEH-rah', english: 'Good morning.' },
        { text: 'Με λένε Άλεξ', reading: 'Me léne Álex', pronunciation: 'meh LEH-neh Alex', english: 'My name is Alex.', accept: ['Με λένε'], nameSlot: { text: 'Άλεξ', reading: 'Álex', english: 'Alex' } },
        { text: 'Πώς σας λένε;', reading: 'Pós sas léne?', pronunciation: 'pohs sahs LEH-neh?', english: 'What is your name? (polite)' },
        { text: 'Χαίρω πολύ', reading: 'Chaíro polý', pronunciation: 'HEH-roh poh-LEE', english: 'Nice to meet you.' },
        { text: 'Τα λέμε', reading: 'Ta léme', pronunciation: 'tah LEH-meh', english: 'See you.' },
      ],
      grammar: {
        point: 'Polite plural σας',
        explanation:
          'With adults you do not know, use the plural σας (“you, formal”) instead of σου: Γεια σας, Πώς σας λένε; Keep Γεια σου for friends and children.',
        example: { text: 'Γεια σας, πώς σας λένε;', reading: 'Geia sas, pós sas léne?', english: 'Hello, what is your name?' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Καλημέρα! Με λένε Ελένη. Πώς σας λένε;', reading: 'Kaliméra! Me léne Eléni. Pós sas léne?', english: 'Good morning! My name is Eleni. What is your name?' },
        { speaker: 'learner', text: 'Καλημέρα! Με λένε Άλεξ. Χαίρω πολύ.', reading: 'Kaliméra! Me léne Álex. Chaíro polý.', english: 'Good morning! My name is Alex. Nice to meet you.' },
        { speaker: 'coach', text: 'Επίσης, Άλεξ. Καλή σας μέρα!', reading: 'Epísis, Álex. Kalí sas méra!', english: 'Likewise, Alex. Have a nice day!' },
        { speaker: 'learner', text: 'Ευχαριστώ, επίσης! Τα λέμε!', reading: 'Efcharistó, epísis! Ta léme!', english: 'Thank you, you too! See you!' },
      ],
      errors: [
        {
          learner: 'Γεια σου!',
          corrected: 'Γεια σας!',
          reading: 'Geia sas!',
          explanation: 'Γεια σου is informal; with a neighbor you have just met, use the polite plural Γεια σας.',
        },
        {
          learner: 'Τι είναι το όνομά σας;',
          corrected: 'Πώς σας λένε;',
          reading: 'Pós sas léne?',
          explanation: '“Τι είναι το όνομά σας” copies English word for word; Greeks ask Πώς σας λένε; (lit. “How do they call you?”).',
        },
      ],
    },
    'where-you-live': {
      taskTerms: [[0], [1], [2]],
      vocabulary: [
        { text: 'Μένω στο Σικάγο', reading: 'Méno sto Sikágo', pronunciation: 'MEH-noh stoh see-KAH-ghoh', english: 'I live in Chicago.', accept: ['Μένω στο', 'Μένω στη', 'Μένω στην', 'Μένω στον'] },
        { text: 'Είμαι από τη Βοστώνη', reading: 'Eímai apó ti Vostóni', pronunciation: 'EE-meh ah-POH tee voh-STOH-nee', english: 'I’m from Boston.', accept: ['Είμαι από'] },
        { text: 'Από πού είστε;', reading: 'Apó poú eíste?', pronunciation: 'ah-POH poo EE-steh?', english: 'Where are you from? (polite)' },
        { text: 'Πού μένετε;', reading: 'Poú ménete?', pronunciation: 'poo MEH-neh-teh?', english: 'Where do you live? (polite)' },
        { text: 'Κι εσείς;', reading: 'Ki eseís?', pronunciation: 'kee eh-SEES?', english: 'And you? (polite)' },
        { text: 'Αλήθεια;', reading: 'Alítheia?', pronunciation: 'ah-LEE-thee-ah?', english: 'Really?' },
      ],
      grammar: {
        point: 'σε + article = στο / στη',
        explanation:
          'Cities take an article, and σε (“in”) merges with it: στο Σικάγο (neuter), στη Βοστώνη (feminine). After από the article stays separate: από τη Βοστώνη.',
        example: { text: 'Είμαι από τη Βοστώνη, αλλά μένω στο Σικάγο.', reading: 'Eímai apó ti Vostóni, allá méno sto Sikágo.', english: 'I’m from Boston, but I live in Chicago.' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Γεια σας! Πού μένετε;', reading: 'Geia sas! Poú ménete?', english: 'Hello! Where do you live?' },
        { speaker: 'learner', text: 'Μένω στο Σικάγο. Είμαι από τη Βοστώνη.', reading: 'Méno sto Sikágo. Eímai apó ti Vostóni.', english: 'I live in Chicago. I’m from Boston.' },
        { speaker: 'coach', text: 'Αλήθεια; Κι εγώ μένω στο Σικάγο.', reading: 'Alítheia? Ki egó méno sto Sikágo.', english: 'Really? I live in Chicago too.' },
        { speaker: 'learner', text: 'Από πού είστε;', reading: 'Apó poú eíste?', english: 'Where are you from?' },
      ],
      errors: [
        {
          learner: 'Μένω σε Σικάγο.',
          corrected: 'Μένω στο Σικάγο.',
          reading: 'Méno sto Sikágo.',
          explanation: 'City names take the article, so σε + το becomes στο.',
        },
        {
          learner: 'Πού είστε από;',
          corrected: 'Από πού είστε;',
          reading: 'Apó poú eíste?',
          explanation: 'Greek does not leave από at the end as English does with “from”; it goes before πού.',
        },
      ],
    },
    ordering: {
      taskTerms: [[1], [2, 3], [4]],
      vocabulary: [
        { text: 'Συγγνώμη', reading: 'Syngnómi', pronunciation: 'see-GHNOH-mee', english: 'Excuse me.', accept: ['Συγνώμη'] },
        { text: 'Ένα σάντουιτς, παρακαλώ', reading: 'Éna sántouits, parakaló', pronunciation: 'EH-nah SAHN-doo-eets, pah-rah-kah-LOH', english: 'A sandwich, please.' },
        { text: 'Έναν καφέ, παρακαλώ', reading: 'Énan kafé, parakaló', pronunciation: 'EH-nahn kah-FEH, pah-rah-kah-LOH', english: 'A coffee, please.' },
        { text: 'Ένα νερό, παρακαλώ', reading: 'Éna neró, parakaló', pronunciation: 'EH-nah neh-ROH, pah-rah-kah-LOH', english: 'A water, please.' },
        { text: 'Τον λογαριασμό, παρακαλώ', reading: 'Ton logariasmó, parakaló', pronunciation: 'tohn loh-ghah-ree-ah-ZMOH, pah-rah-kah-LOH', english: 'The check, please.' },
        { text: 'Ευχαριστώ πολύ', reading: 'Efcharistó polý', pronunciation: 'ef-khah-ree-STOH poh-LEE', english: 'Thank you very much.' },
      ],
      grammar: {
        point: 'Θα ήθελα + accusative',
        explanation:
          'Θα ήθελα (“I would like”) is a polite way to order. The item is in the accusative: έναν καφέ (masculine), ένα σάντουιτς (neuter).',
        example: { text: 'Θα ήθελα έναν καφέ, παρακαλώ.', reading: 'Tha íthela énan kafé, parakaló.', english: 'I would like a coffee, please.' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Γεια σας! Τι θα πάρετε;', reading: 'Geia sas! Ti tha párete?', english: 'Hello! What will you have?' },
        { speaker: 'learner', text: 'Ένα σάντουιτς και έναν καφέ, παρακαλώ.', reading: 'Éna sántouits kai énan kafé, parakaló.', english: 'A sandwich and a coffee, please.' },
        { speaker: 'coach', text: 'Αμέσως. Ορίστε.', reading: 'Amésos. Oríste.', english: 'Right away. Here you are.' },
        { speaker: 'learner', text: 'Ευχαριστώ πολύ. Τον λογαριασμό, παρακαλώ.', reading: 'Efcharistó polý. Ton logariasmó, parakaló.', english: 'Thank you very much. The check, please.' },
      ],
      errors: [
        {
          learner: 'Ένας καφές, παρακαλώ.',
          corrected: 'Έναν καφέ, παρακαλώ.',
          reading: 'Énan kafé, parakaló.',
          explanation: 'What you order is the object, so it goes in the accusative: έναν καφέ.',
        },
        {
          learner: 'Το τσεκ, παρακαλώ.',
          corrected: 'Τον λογαριασμό, παρακαλώ.',
          reading: 'Ton logariasmó, parakaló.',
          explanation: 'The bill is ο λογαριασμός; “check” is not used for it in Greek.',
        },
      ],
    },
    'asking-for-help': {
      taskTerms: [[1], [2], [3]],
      vocabulary: [
        { text: 'Με συγχωρείτε', reading: 'Me synchoreíte', pronunciation: 'meh seen-khoh-REE-teh', english: 'Excuse me (polite).' },
        { text: 'Δεν καταλαβαίνω', reading: 'Den katalavaíno', pronunciation: 'dhen kah-tah-lah-VEH-noh', english: 'I don’t understand.' },
        { text: 'Μπορείτε να το επαναλάβετε;', reading: 'Boreíte na to epanalávete?', pronunciation: 'boh-REE-teh nah toh eh-pah-nah-LAH-veh-teh?', english: 'Could you repeat that?' },
        { text: 'Πιο αργά, παρακαλώ', reading: 'Pio argá, parakaló', pronunciation: 'pyoh ahr-GHAH, pah-rah-kah-LOH', english: 'More slowly, please.' },
        { text: 'Πού είναι η τουαλέτα;', reading: 'Poú eínai i toualéta?', pronunciation: 'poo EE-neh ee too-ah-LEH-tah?', english: 'Where is the restroom?' },
        { text: 'Σας ευχαριστώ πολύ', reading: 'Sas efcharistó polý', pronunciation: 'sahs ef-khah-ree-STOH poh-LEE', english: 'Thank you very much (polite).' },
      ],
      grammar: {
        point: 'Μπορείτε να…; (polite request)',
        explanation:
          'Μπορείτε (“can you”, polite plural) + να + verb asks a favor politely. The polite verb ending is -ετε/-είτε.',
        example: { text: 'Μπορείτε να μιλήσετε πιο αργά;', reading: 'Boreíte na milísete pio argá?', english: 'Could you speak more slowly?' },
      },
      dialogue: [
        { speaker: 'coach', text: 'Καλημέρα. Μπορώ να σας βοηθήσω;', reading: 'Kaliméra. Boró na sas voithíso?', english: 'Good morning. Can I help you?' },
        { speaker: 'learner', text: 'Με συγχωρείτε, πού είναι η τουαλέτα;', reading: 'Me synchoreíte, poú eínai i toualéta?', english: 'Excuse me, where is the restroom?' },
        { speaker: 'coach', text: 'Είναι δεξιά, δίπλα στο ασανσέρ.', reading: 'Eínai dexiá, dípla sto asansér.', english: 'It’s on the right, next to the elevator.' },
        { speaker: 'learner', text: 'Συγγνώμη, δεν καταλαβαίνω. Πιο αργά, παρακαλώ.', reading: 'Syngnómi, den katalavaíno. Pio argá, parakaló.', english: 'Sorry, I don’t understand. More slowly, please.' },
      ],
      errors: [
        {
          learner: 'Δεν ξέρω.',
          corrected: 'Δεν καταλαβαίνω.',
          reading: 'Den katalavaíno.',
          explanation: 'Δεν ξέρω means “I don’t know”; for “I don’t understand”, say Δεν καταλαβαίνω.',
        },
        {
          learner: 'Μπορείς να επαναλάβεις;',
          corrected: 'Μπορείτε να το επαναλάβετε;',
          reading: 'Boreíte na to epanalávete?',
          explanation: 'Use the polite plural with library staff: μπορείτε, επαναλάβετε.',
        },
      ],
    },
  },
} as const satisfies LanguagePack;
