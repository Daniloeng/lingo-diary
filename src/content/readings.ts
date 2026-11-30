import type { Level } from "@/lib/prefs";
import type { Reading } from "@/lib/types";

/**
 * Starter library: original short texts written for this app, two or more
 * per CEFR level. The AI can add more for each user (see /api/readings/generate).
 */
export const LIBRARY: Reading[] = [
  {
    id: "a1-my-morning",
    level: "A1",
    kind: "text",
    title: "My Morning",
    body: `My name is Lucas. I am twenty-five years old. I live in a small flat with my cat, Mimi.

I get up at seven o'clock every day. First, I drink a glass of water. Then I take a shower and get dressed. I like blue shirts.

For breakfast, I eat bread with cheese and I drink coffee. Mimi eats her food too. She is always hungry!

At eight o'clock, I walk to the bus stop. The bus is often late, but I am happy. I listen to music and look at the people in the street.`,
    questions: [
      { question: "What time does Lucas get up?", options: ["At six o'clock", "At seven o'clock", "At eight o'clock"], answer: 1 },
      { question: "Who is Mimi?", options: ["His sister", "His friend", "His cat"], answer: 2 },
    ],
  },
  {
    id: "a1-the-park",
    level: "A1",
    kind: "article",
    title: "A Park in the City",
    body: `Many cities have a big park. People go to the park to relax.

In the morning, some people run or walk with their dogs. Children play on the grass. Old men sit on the benches and read the newspaper.

At lunchtime, workers eat sandwiches under the trees. In the afternoon, families have picnics. There is often a small café with ice cream.

Parks are good for the city. Trees make the air clean, and birds live there. A park is a green and quiet place in a busy city.`,
    questions: [
      { question: "What do children do in the park?", options: ["They play on the grass", "They read the newspaper", "They work"], answer: 0 },
      { question: "Why are parks good for the city?", options: ["They are big", "Trees make the air clean", "They have shops"], answer: 1 },
    ],
  },
  {
    id: "a2-new-job",
    level: "A2",
    kind: "text",
    title: "The First Day at Work",
    body: `Last Monday was Ana's first day at her new job. She was very nervous, so she woke up early and left home at half past seven.

The office was in a tall building near the river. A man called Tom met her at the door. He showed her the kitchen, the meeting rooms and her desk. Her desk was next to a big window.

In the morning, Ana learned how to use the computer system. It was difficult at first, but her colleagues were friendly and helpful. At lunch, they went to a small Italian restaurant together.

When Ana got home in the evening, she was tired but happy. "I think I'm going to like this job," she told her mother on the phone.`,
    questions: [
      { question: "Why did Ana wake up early?", options: ["She was nervous", "She was hungry", "Her alarm was broken"], answer: 0 },
      { question: "Where did Ana have lunch?", options: ["At her desk", "At home", "In an Italian restaurant"], answer: 2 },
    ],
  },
  {
    id: "a2-healthy-sleep",
    level: "A2",
    kind: "article",
    title: "Why Sleep Is Important",
    body: `Most adults need seven to nine hours of sleep every night. But many people sleep less than that, because they work late or use their phones in bed.

When we sleep, our body rests and our brain organises the things we learned during the day. That is why students remember more after a good night's sleep.

If you don't sleep enough, you can feel tired, sad or angry. It is also more difficult to concentrate at school or at work.

Here are some simple tips: go to bed at the same time every night, don't drink coffee in the evening, and put your phone away one hour before you sleep.`,
    questions: [
      { question: "How many hours of sleep do most adults need?", options: ["Five to six", "Seven to nine", "Ten to twelve"], answer: 1 },
      { question: "Which is one of the tips in the article?", options: ["Drink coffee in the evening", "Use your phone in bed", "Go to bed at the same time"], answer: 2 },
    ],
  },
  {
    id: "b1-morning-commute",
    level: "B1",
    kind: "text",
    title: "The Morning Commute",
    body: `Every morning, Maria takes the train to work. The commute is long, but she likes it. She reads a book, listens to music, or simply looks out of the window.

Some days the train is crowded and she feels overwhelmed, but most days it is her quiet time. She has noticed that the same people take the train every day: a student who always falls asleep, a man who does crosswords, and an elderly woman who knits colourful scarves.

One day, the elderly woman sat next to Maria and started a conversation. Her name was Rose, and she had been taking the same train for forty years. "I used to work in the city," she said, "but now I just enjoy the journey."

Since then, Maria and Rose have talked almost every morning. Maria has realised that a commute doesn't have to be wasted time. Sometimes it is where the best conversations happen.`,
    questions: [
      { question: "How does Maria usually feel on the train?", options: ["Bored", "It is her quiet time", "Always overwhelmed"], answer: 1 },
      { question: "What has Maria realised?", options: ["Commutes are a waste of time", "She should drive to work", "Good conversations can happen on the commute"], answer: 2 },
    ],
  },
  {
    id: "b1-remote-work",
    level: "B1",
    kind: "article",
    title: "Working From Home: Pros and Cons",
    body: `In the last few years, millions of people have started working from home, at least a few days a week. For many of them, it has changed the way they live.

The advantages are clear. People save time and money because they don't have to travel to the office. They can organise their day more freely, and many say they are more productive without the noise of an open-plan office.

However, working from home also has disadvantages. Some people feel lonely and miss chatting with their colleagues. Others find it hard to stop working in the evening, because their office is also their living room.

Experts suggest a few habits: have a fixed place to work, take regular breaks, and turn off notifications at the end of the day. Many companies now prefer a hybrid model, which mixes days at home with days in the office.`,
    questions: [
      { question: "What is one advantage of working from home?", options: ["Saving travel time", "Meeting colleagues more", "Working in an open-plan office"], answer: 0 },
      { question: "What is a hybrid model?", options: ["Working only at home", "Mixing days at home and in the office", "Working at night"], answer: 1 },
    ],
  },
  {
    id: "b1-lighthouse-1",
    level: "B1",
    kind: "book",
    title: "The Lighthouse Keeper · Chapter 1",
    body: `Elias had lived alone in the lighthouse for eleven years. Every evening, just before sunset, he climbed the hundred and twelve steps to the top and lit the great lamp.

The island was small and rocky. A supply boat came once a month with food, letters and newspapers that were already old. Elias didn't mind. He liked the silence, the wind and the sound of the waves against the rocks.

One stormy night in October, while he was checking the lamp, he saw a small light moving on the sea. At first he thought it was a reflection. Then he looked again through his telescope. It was a boat, and it was heading straight for the rocks.

Elias ran down the stairs, took his old coat and his torch, and hurried towards the shore. The rain was so heavy that he could hardly see. Somewhere in the darkness, someone was shouting for help.`,
    questions: [
      { question: "How often did the supply boat come?", options: ["Every week", "Once a month", "Once a year"], answer: 1 },
      { question: "What did Elias see on the stormy night?", options: ["A whale", "A boat heading for the rocks", "A plane"], answer: 1 },
    ],
  },
  {
    id: "b1-lighthouse-2",
    level: "B1",
    kind: "book",
    title: "The Lighthouse Keeper · Chapter 2",
    body: `When Elias reached the shore, the boat had already hit the rocks. In the light of his torch he saw a young woman holding on to a piece of wood.

He threw her a rope and pulled with all his strength. After a few minutes that felt like hours, she was lying on the sand, cold and shaking, but alive.

Back in the lighthouse, Elias made a fire and gave her dry clothes and a cup of hot tea. She told him her name was Nora. She was a scientist studying seabirds, and her engine had stopped in the storm.

"You saved my life," she said quietly. Elias didn't know what to answer. For eleven years he had spoken to no one but the supply boat captain. Outside, the storm was getting weaker, and the great lamp kept turning, as it did every night.`,
    questions: [
      { question: "Who was Nora?", options: ["A fisherman", "A scientist studying seabirds", "The boat captain"], answer: 1 },
      { question: "Why did Nora's boat have problems?", options: ["Her engine stopped in the storm", "She was lost", "She had no fuel"], answer: 0 },
    ],
  },
  {
    id: "b2-digital-detox",
    level: "B2",
    kind: "text",
    title: "A Week Without a Smartphone",
    body: `When my editor suggested I spend a week without my smartphone, I laughed. I rely on it for everything: maps, messages, banking, even the alarm that wakes me up. But curiosity got the better of me, and I locked it in a drawer on a Sunday evening.

The first two days were genuinely uncomfortable. I kept reaching for my pocket, a reflex I hadn't noticed before. I had to print a map to visit a friend, and I arrived twenty minutes late after taking a wrong turn.

By Wednesday, something had shifted. I was reading on the bus instead of scrolling, and I noticed details in my neighbourhood I had walked past for years without seeing. Conversations felt less fragmented because I wasn't constantly checking notifications.

When the week ended, I didn't throw my phone away. But I did delete several apps and set it to grey-scale mode. The experiment taught me that the problem wasn't the device itself, but the way I had allowed it to fill every empty moment.`,
    questions: [
      { question: "How did the writer feel during the first two days?", options: ["Relaxed", "Uncomfortable", "Excited"], answer: 1 },
      { question: "What did the writer conclude?", options: ["Smartphones should be banned", "The problem was how the phone filled every empty moment", "Paper maps are better"], answer: 1 },
    ],
  },
  {
    id: "b2-urban-gardens",
    level: "B2",
    kind: "article",
    title: "The Rise of Urban Gardens",
    body: `From abandoned car parks in Detroit to rooftops in São Paulo, urban gardens are transforming unused spaces into green, productive areas. What started as a grassroots movement has gradually been embraced by city councils around the world.

Supporters argue that the benefits go far beyond fresh vegetables. Community gardens bring together neighbours who might otherwise never meet, and studies suggest they can reduce stress and even lower crime rates in some areas.

There are environmental advantages as well. Plants absorb rainwater, which helps prevent flooding, and green roofs can significantly reduce the temperature of buildings during heatwaves.

Critics, however, point out that urban gardens cannot replace traditional agriculture and that soil in former industrial areas may be contaminated. For this reason, many projects use raised beds filled with clean soil. Despite these challenges, the movement shows no sign of slowing down.`,
    questions: [
      { question: "According to the article, what is a social benefit of community gardens?", options: ["They bring neighbours together", "They replace supermarkets", "They create jobs in factories"], answer: 0 },
      { question: "Why do many projects use raised beds?", options: ["They look nicer", "The soil may be contaminated", "They need less water"], answer: 1 },
    ],
  },
  {
    id: "c1-memory",
    level: "C1",
    kind: "article",
    title: "How Reliable Is Your Memory?",
    body: `We tend to think of memory as a kind of video recording: an accurate archive we can replay at will. Decades of psychological research, however, paint a far less reassuring picture. Every time we recall an event, we reconstruct it, and in doing so we may subtly alter it.

In a series of now-famous experiments, participants who watched footage of a car accident gave different estimates of the cars' speed depending on the wording of the question. Those asked how fast the cars were going when they "smashed" into each other recalled higher speeds, and some even remembered broken glass that had never been there.

These findings have profound implications, not least for the legal system, where eyewitness testimony has historically carried enormous weight. Many wrongful convictions have later been overturned on the basis of DNA evidence, revealing how confidently witnesses can misremember.

None of this means our memories are worthless. Rather, it suggests we should hold them with a degree of humility, recognising that the past we remember is, to some extent, a story we keep rewriting.`,
    questions: [
      { question: "What does research suggest about memory?", options: ["It works like a video recording", "We reconstruct memories each time we recall them", "It improves with age"], answer: 1 },
      { question: "Why is this relevant to the legal system?", options: ["Eyewitness testimony can be unreliable", "Judges forget evidence", "DNA tests are expensive"], answer: 0 },
    ],
  },
  {
    id: "c1-letter",
    level: "C1",
    kind: "text",
    title: "The Unsent Letter",
    body: `Clearing out her late grandfather's study, Helena came across an envelope tucked inside a battered dictionary. It was addressed in his neat, slanted handwriting to someone called Ingrid, at an address in Gothenburg, but it had never been posted.

She hesitated before opening it. The letter, dated 1962, was short and painfully formal, as though every sentence had been weighed several times. He apologised for "the misunderstanding at the station" and wrote that he would understand if she chose not to reply.

Helena had never heard the name Ingrid. Her grandfather had been a reserved man who rarely spoke about his youth, and the family had always assumed there was little to tell.

That evening she searched online and, almost to her surprise, found an Ingrid with the same surname, now ninety-one, still living in Sweden. For a long time she stared at the screen, wondering whether some stories are better left unfinished, or whether this one had simply been waiting sixty years for an ending.`,
    questions: [
      { question: "Where did Helena find the letter?", options: ["In a drawer", "Inside a dictionary", "At the station"], answer: 1 },
      { question: "What is Helena unsure about at the end?", options: ["Whether to contact Ingrid", "Whether to sell the house", "Whether the letter is real"], answer: 0 },
    ],
  },
  {
    id: "c2-attention",
    level: "C2",
    kind: "article",
    title: "The Economics of Attention",
    body: `In an era of informational abundance, it is not information that is scarce but the attention required to process it. This observation, made decades before the advent of social media, has proved remarkably prescient: entire industries now compete, with ever-increasing sophistication, for a resource that is finite and, crucially, non-renewable within any given day.

The business models of many digital platforms depend on maximising engagement, a metric that rewards content capable of provoking strong emotional responses. Outrage, novelty and uncertainty are particularly effective at capturing attention, which goes some way towards explaining why online discourse so often feels polarised and frenetic.

Some commentators frame this as a straightforward question of individual willpower, urging users to cultivate better habits. Others contend that such advice places an unreasonable burden on individuals who are pitted against teams of engineers optimising for the very behaviours they are trying to resist.

Whatever one's view, it seems clear that attention has become a contested political and ethical terrain. How societies choose to regulate, or decline to regulate, its extraction may shape public life as profoundly as debates over natural resources did in previous centuries.`,
    questions: [
      { question: "According to the article, what is truly scarce today?", options: ["Information", "Attention", "Technology"], answer: 1 },
      { question: "What do critics of the 'willpower' view argue?", options: ["Users are pitted against engineers optimising for engagement", "Willpower is easy to develop", "Platforms should be free"], answer: 0 },
    ],
  },
  {
    id: "c2-translation",
    level: "C2",
    kind: "text",
    title: "Lost in Translation",
    body: `For years, Tomás had translated other people's novels with scrupulous fidelity, agonising over whether a particular adjective in Portuguese conveyed quite the same shade of melancholy as its English counterpart. He prided himself on being invisible, a pane of glass through which readers could glimpse the original.

It was only when he began writing fiction of his own that he realised how much of himself had seeped into those translations all along. Certain rhythms, a fondness for long, meandering sentences punctuated by abrupt fragments, recurred in his work with an insistence he could no longer attribute to the authors he had served.

The discovery unsettled him. Had he been betraying those writers, smuggling his own voice into their mouths? Or was translation always, inevitably, a collaboration, a negotiation between two sensibilities rather than a faithful transfer from one language to another?

He came to suspect the latter. Perhaps the ideal of the invisible translator was itself a kind of fiction, and a more honest practice would acknowledge the second author quietly at work between the lines.`,
    questions: [
      { question: "How did Tomás originally see his role as a translator?", options: ["As a co-author", "As an invisible pane of glass", "As an editor"], answer: 1 },
      { question: "What did Tomás come to suspect?", options: ["Translation is a collaboration between two sensibilities", "He should stop translating", "Portuguese cannot be translated"], answer: 0 },
    ],
  },
];

/** Dictionary keys for the name of each kind of reading. */
export const KIND_LABEL = { text: "kindText", article: "kindArticle", book: "kindBook" } as const;

const WORDS_PER_MINUTE = 150;

export function readingMinutes(body: string) {
  return Math.max(1, Math.ceil(body.split(/\s+/).filter(Boolean).length / WORDS_PER_MINUTE));
}

export function libraryFor(level: Level) {
  return LIBRARY.filter((r) => r.level === level).map((r) => ({ ...r, minutes: readingMinutes(r.body) }));
}

export function findLibraryReading(id: string) {
  const r = LIBRARY.find((x) => x.id === id);
  return r ? { ...r, minutes: readingMinutes(r.body) } : null;
}
