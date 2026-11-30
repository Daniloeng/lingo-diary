import type { Level } from "@/lib/prefs";
import type { Question } from "@/lib/types";

/** Placement test: three original questions per level, easiest first. */
export const PLACEMENT: { level: Level; questions: Question[] }[] = [
  {
    level: "A1",
    questions: [
      { question: "She ___ a teacher.", options: ["am", "is", "are"], answer: 1 },
      { question: "I ___ coffee every morning.", options: ["drink", "drinks", "drinking"], answer: 0 },
      { question: "Which word is a colour?", options: ["table", "green", "happy"], answer: 1 },
    ],
  },
  {
    level: "A2",
    questions: [
      { question: "Yesterday we ___ to the cinema.", options: ["go", "goes", "went"], answer: 2 },
      { question: "This bag is ___ than that one.", options: ["heavier", "more heavy", "heaviest"], answer: 0 },
      { question: "There isn't ___ milk in the fridge.", options: ["some", "any", "many"], answer: 1 },
    ],
  },
  {
    level: "B1",
    questions: [
      { question: "I ___ here since 2020.", options: ["live", "am living", "have lived"], answer: 2 },
      { question: "If it rains, we ___ at home.", options: ["stay", "will stay", "would stay"], answer: 1 },
      { question: "She asked me where I ___.", options: ["lived", "do live", "am living"], answer: 0 },
    ],
  },
  {
    level: "B2",
    questions: [
      { question: "If I ___ more time, I would travel more.", options: ["have", "had", "would have"], answer: 1 },
      { question: "The report ___ by the manager yesterday.", options: ["was written", "wrote", "has written"], answer: 0 },
      { question: "He's used to ___ early.", options: ["get up", "getting up", "got up"], answer: 1 },
    ],
  },
  {
    level: "C1",
    questions: [
      { question: "___ had I arrived than the phone rang.", options: ["No sooner", "Hardly", "As soon"], answer: 0 },
      { question: "I'd rather you ___ tell anyone.", options: ["don't", "didn't", "won't"], answer: 1 },
      { question: "Her explanation didn't ___ with the facts.", options: ["tally", "match up to", "agree on"], answer: 0 },
    ],
  },
  {
    level: "C2",
    questions: [
      { question: "The minister's remarks were widely seen as ___ to the crisis.", options: ["tantamount", "germane", "akin"], answer: 1 },
      { question: "Were he ___ the truth, he would be furious.", options: ["to learn", "learning", "learned"], answer: 0 },
      { question: "Her ___ manner hid a fierce intelligence.", options: ["diffident", "diffuse", "deferent"], answer: 0 },
    ],
  },
];

export const PLACEMENT_QUESTIONS = PLACEMENT.flatMap((block) => block.questions.map((q) => ({ ...q, level: block.level })));

/**
 * The level is the highest one passed (2 of 3 right) with every easier level
 * also passed. Below A1 still gives A1.
 */
export function placementLevel(answers: (number | null)[]): Level {
  let result: Level = "A1";
  let offset = 0;
  for (const block of PLACEMENT) {
    const right = block.questions.filter((q, i) => answers[offset + i] === q.answer).length;
    offset += block.questions.length;
    if (right < 2) break;
    result = block.level;
  }
  return result;
}
