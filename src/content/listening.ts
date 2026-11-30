import type { Level } from "@/lib/prefs";
import type { ListeningItem } from "@/lib/types";

/** Sentences for dictation, written for this app, six per level. */
const DICTATION: Record<Level, string[]> = {
  A1: [
    "I have a small dog.",
    "My sister is at school.",
    "We eat lunch at one o'clock.",
    "The coffee is very hot.",
    "Where is the bus stop?",
    "I like to read in the evening.",
  ],
  A2: [
    "Last weekend we visited my grandparents.",
    "Can you help me carry these bags?",
    "The museum opens at nine in the morning.",
    "She was tired because she worked late.",
    "I usually take the train to work.",
    "We need to buy milk and some eggs.",
  ],
  B1: [
    "I've been learning English for about two years.",
    "If it rains tomorrow, we'll stay at home.",
    "The meeting was cancelled at the last minute.",
    "He asked me whether I had finished the report.",
    "Most of my friends prefer living in the city.",
    "I'm looking forward to seeing you next month.",
  ],
  B2: [
    "Despite the heavy traffic, we managed to arrive on time.",
    "The company is planning to expand into new markets next year.",
    "I would have called you if I had known you were in town.",
    "Many people underestimate how long it takes to learn a language.",
    "The results of the survey were surprisingly positive.",
    "She has been working on that project since January.",
  ],
  C1: [
    "Had we known about the delay, we would have rearranged the schedule.",
    "The proposal was met with considerable scepticism from the board.",
    "It remains to be seen whether the new policy will be effective.",
    "His argument, while persuasive, overlooks several important factors.",
    "The findings shed light on a previously neglected area of research.",
    "Not only did she finish early, but she also helped her colleagues.",
  ],
  C2: [
    "The ramifications of the decision are unlikely to become apparent for years.",
    "Notwithstanding the committee's objections, the plan went ahead as scheduled.",
    "Her prose is characterised by an almost unsettling economy of expression.",
    "Such sweeping generalisations rarely withstand careful scrutiny.",
    "The negotiations were conducted against a backdrop of mutual distrust.",
    "Were it not for her intervention, the project would have collapsed entirely.",
  ],
};

/** Short passages for comprehension, written for this app, two per level. */
const COMPREHENSION: Record<Level, { title: string; text: string }[]> = {
  A1: [
    {
      title: "At the Market",
      text: "Hello, my name is Paula. Every Saturday I go to the market with my mother. We buy apples, bananas and tomatoes. My mother likes flowers, so she buys yellow flowers too. After the market, we drink orange juice in a small café.",
    },
    {
      title: "My New Friend",
      text: "This is Ben. He is my new friend. He is ten years old and he lives in a blue house near my school. Ben has two cats and one brother. We play football in the park after school.",
    },
  ],
  A2: [
    {
      title: "A Voice Message",
      text: "Hi Carla, it's Mark. I'm sorry, but I can't meet you at six today. My boss asked me to stay late at the office. Can we meet tomorrow at seven instead? We can go to that new Japanese restaurant on Main Street. Call me back when you can. Bye!",
    },
    {
      title: "Weekend Weather",
      text: "Good morning! Here is the weather for the weekend. On Saturday it will be sunny and warm, about twenty-five degrees, so it's a great day for the beach. But on Sunday it will be cloudy, and in the afternoon there will be some rain. Don't forget your umbrella!",
    },
  ],
  B1: [
    {
      title: "Train Announcement",
      text: "Attention please. The ten fifteen train to Manchester is delayed by approximately twenty minutes due to a signal problem. Passengers for Manchester should wait on platform four. We apologise for any inconvenience. The café on platform two is offering free tea and coffee to passengers on this service.",
    },
    {
      title: "Starting a New Hobby",
      text: "Last year I decided to start running. At first I could only run for five minutes before I had to stop. But I kept going three times a week, and slowly it got easier. Now I can run ten kilometres. The best part isn't the fitness, though. It's the time I spend alone, thinking and listening to podcasts.",
    },
  ],
  B2: [
    {
      title: "A Podcast Introduction",
      text: "Welcome back to the show. Today we're talking about why so many of us struggle to keep our new year's resolutions. Research suggests that the problem isn't a lack of willpower, but setting goals that are too vague. Instead of saying 'I'll exercise more', experts recommend something specific, like walking for twenty minutes after dinner.",
    },
    {
      title: "Job Interview Advice",
      text: "One of the most common mistakes candidates make in interviews is talking too much about their responsibilities and too little about their results. Interviewers want to know what difference you made. So rather than saying you managed a team, explain how your team improved sales or reduced costs, and give real numbers if you can.",
    },
  ],
  C1: [
    {
      title: "Urban Noise",
      text: "Noise pollution is often treated as a minor nuisance, yet a growing body of evidence links long-term exposure to traffic noise with sleep disturbance, stress and even cardiovascular disease. Some cities are responding by introducing quiet zones and lower speed limits, although critics argue these measures merely shift the problem elsewhere rather than solving it.",
    },
    {
      title: "The Value of Boredom",
      text: "We tend to see boredom as something to be eliminated, reaching for our phones the moment it appears. However, psychologists have found that periods of boredom can actually stimulate creativity. When the mind has nothing to focus on, it begins to wander, making unexpected connections that rarely occur when we are constantly entertained.",
    },
  ],
  C2: [
    {
      title: "On Expertise",
      text: "There is a curious paradox at the heart of expertise: the more one knows about a subject, the more acutely one becomes aware of the limits of that knowledge. Novices, by contrast, often display a confidence that is inversely proportional to their understanding, a phenomenon that has been documented across fields as diverse as medicine, finance and chess.",
    },
    {
      title: "Preserving Languages",
      text: "Linguists estimate that roughly half of the world's languages may cease to be spoken by the end of this century. Efforts to document them are under way, but recording a language is not the same as keeping it alive. Ultimately, a language survives only if parents choose to pass it on to their children, a decision shaped by economic and social pressures far beyond the reach of any archive.",
    },
  ],
};

export function dictationFor(level: Level): ListeningItem[] {
  return DICTATION[level].map((text, i) => ({ id: `d-${level.toLowerCase()}-${i + 1}`, level, title: `${i + 1}`, text }));
}

export function comprehensionFor(level: Level): ListeningItem[] {
  return COMPREHENSION[level].map((p, i) => ({ id: `c-${level.toLowerCase()}-${i + 1}`, level, ...p }));
}

export function findListeningItem(id: string): (ListeningItem & { mode: "dictation" | "comprehension" }) | null {
  for (const level of Object.keys(DICTATION) as Level[]) {
    const d = dictationFor(level).find((x) => x.id === id);
    if (d) return { ...d, mode: "dictation" };
    const c = comprehensionFor(level).find((x) => x.id === id);
    if (c) return { ...c, mode: "comprehension" };
  }
  return null;
}
