import type { Locale } from "@/lib/i18n/dictionaries";
import type { Level } from "@/lib/prefs";

/**
 * Pictures for the "Describe images" activity. They are original
 * illustrations made for this app (scripts/describe-scenes.mjs), so they are
 * free to use. `details` is what the picture really shows: the AI uses it as
 * the reference for checking that the description matches the picture.
 */
export type DescribeScene = {
  id: string;
  image: string;
  title: Record<Locale, string>;
  alt: Record<Locale, string>;
  details: string;
};

export const SCENES: DescribeScene[] = [
  {
    id: "kitchen",
    image: "/images/describe/kitchen.jpg",
    title: { pt: "Café da manhã em casa", en: "Breakfast at home" },
    alt: {
      pt: "Cozinha de manhã: uma mulher frita ovos no fogão, um menino lê à mesa e um gato laranja está no chão.",
      en: "A kitchen in the morning: a woman fries eggs on the stove, a boy reads at the table and an orange cat is on the floor.",
    },
    details:
      "A kitchen in the morning. The clock on the wall shows seven o'clock and the sun is shining through the window. " +
      "On the right, a woman with dark hair in a bun, wearing a red top and a white apron, stands by the counter; two eggs are frying in a pan on the stove and there is steam. " +
      "On the left, a boy in a green T-shirt sits on a small stool and reads an orange book. " +
      "On the table there is an empty plate, a glass of milk or water and a box of cereal or juice. " +
      "An orange cat is lying on the floor near the table.",
  },
  {
    id: "park",
    image: "/images/describe/park.jpg",
    title: { pt: "Um dia no parque", en: "A day in the park" },
    alt: {
      pt: "Parque ensolarado: um homem passeia com o cachorro, uma menina empina pipa e um senhor lê jornal no banco.",
      en: "A sunny park: a man walks his dog, a girl flies a kite and an old man reads a newspaper on a bench.",
    },
    details:
      "A sunny day in a park with green grass, two trees, a few white clouds and a path. " +
      "On the left, a man in a blue shirt and brown trousers is walking a brown dog on a red lead. " +
      "In the middle, a girl with long dark hair, a yellow top and a pink skirt is flying a red kite high in the sky. " +
      "On the right, a bald old man in a purple jumper sits on a wooden bench and reads a newspaper.",
  },
  {
    id: "beach",
    image: "/images/describe/beach.jpg",
    title: { pt: "Na praia", en: "At the beach" },
    alt: {
      pt: "Praia: duas crianças fazem um castelo de areia, uma mulher lê sob um guarda-sol e há um veleiro no mar.",
      en: "A beach: two children build a sandcastle, a woman reads under an umbrella and there is a sailboat at sea.",
    },
    details:
      "A hot sunny day at the beach. The sea is blue and there is a small sailboat with red and white sails. Two seagulls fly in the sky. " +
      "Two children are building a sandcastle with a little red flag on top: a boy in an orange T-shirt and a girl in a purple dress. " +
      "There is a yellow bucket and a red spade on the sand. " +
      "On the right, a woman with long red hair, wearing a yellow top and sunglasses on her head, sits on a green towel under a red and white beach umbrella and reads a blue book.",
  },
  {
    id: "market",
    image: "/images/describe/market.jpg",
    title: { pt: "Na feira", en: "At the market" },
    alt: {
      pt: "Barraca de frutas na feira: um vendedor atende, uma cliente com cesta paga e um menino segura uma banana.",
      en: "A fruit stall at a market: a seller serves, a customer with a basket pays and a boy holds a banana.",
    },
    details:
      "A fruit stall at an outdoor market with a green and white striped roof. " +
      "Behind the counter, a seller in a yellow shirt and a green apron is serving. " +
      "There are boxes of red apples (£1), lemons (£2), oranges (£1.50) and green apples or limes (£3); the prices are on white signs. " +
      "On the right, a woman with long hair, a blue jumper and a dark skirt is paying with a note and carries a basket with fruit. " +
      "On the left, a small boy in a red T-shirt holds up a banana.",
  },
  {
    id: "rain",
    image: "/images/describe/rain.jpg",
    title: { pt: "Chuva no ponto de ônibus", en: "Rain at the bus stop" },
    alt: {
      pt: "Rua da cidade num dia de chuva: uma mulher com guarda-chuva espera no ponto, um ônibus vermelho chega e um homem se cobre com jornal.",
      en: "A city street on a rainy day: a woman with an umbrella waits at the stop, a red bus arrives and a man covers his head with a newspaper.",
    },
    details:
      "A rainy day in a city street with grey buildings and lit windows. " +
      "A woman in a yellow coat holds a purple umbrella and waits at a blue bus stop sign. " +
      "A red bus, number 12, is arriving at the stop. " +
      "On the left, a man in a green top has no umbrella; he holds a newspaper over his head to keep dry. " +
      "There is a puddle on the road and it is raining hard.",
  },
  {
    id: "office",
    image: "/images/describe/office.jpg",
    title: { pt: "Reunião no escritório", en: "An office meeting" },
    alt: {
      pt: "Reunião: um homem apresenta um gráfico que sobe na tela, uma colega levanta a mão e outra escuta.",
      en: "A meeting: a man presents a rising chart on a screen, a colleague raises his hand and another listens.",
    },
    details:
      "A meeting in a bright office. On the wall there is a screen with a bar chart; the bars and the red line go up, so the results are getting better. " +
      "A man in a white shirt and red tie stands in the middle and points at the chart. " +
      "On the left, a man in a blue shirt sits at the table and raises his hand to ask a question. " +
      "On the right, a woman with blonde hair and a pink top sits and listens. " +
      "On the long wooden table there is a laptop, some papers and two cups of coffee. There is a plant in the corner and a window.",
  },
  {
    id: "party",
    image: "/images/describe/party.jpg",
    title: { pt: "Festa de aniversário", en: "A birthday party" },
    alt: {
      pt: "Festa de aniversário com bolo de sete velas, balões e presentes; crianças comemoram e um pai tira foto.",
      en: "A birthday party with a seven-candle cake, balloons and presents; children celebrate and a dad takes a photo.",
    },
    details:
      "A birthday party. A white sign says HAPPY BIRTHDAY and there are coloured flags and four balloons (red, blue, yellow and purple). " +
      "On the table there is a pink cake with seven candles and two presents, one green and one blue. " +
      "The birthday girl wears a pink dress and a yellow party hat. " +
      "A boy in an orange T-shirt has both arms up because he is excited, and a blond boy in a green T-shirt is waving. " +
      "On the right, a man, probably a parent, takes a photo with a camera.",
  },
  {
    id: "camping",
    image: "/images/describe/camping.jpg",
    title: { pt: "Acampamento à noite", en: "Camping at night" },
    alt: {
      pt: "Acampamento à noite: barraca laranja, fogueira, um homem toca violão e uma mulher assa marshmallow perto de um lago.",
      en: "Camping at night: an orange tent, a campfire, a man plays the guitar and a woman toasts a marshmallow near a lake.",
    },
    details:
      "A camping trip at night. The sky is dark blue with many stars and a crescent moon; there are mountains and pine trees. " +
      "There is an orange tent on the grass and a small lake on the right. " +
      "In the middle there is a campfire. " +
      "A man in a red top sits on a log and plays the guitar. " +
      "A woman with long dark hair in a blue top sits on another log and toasts a marshmallow on a stick over the fire.",
  },
];

/** What to write at each level, and how many words to aim for. */
export const TASKS: Record<Level, { minWords: number; pt: string; en: string }> = {
  A1: {
    minWords: 15,
    pt: "Escreva 3 a 5 frases simples: quem você vê, o que há na imagem, cores e lugares. Ex.: “There is a cat. The cat is orange.”",
    en: "Write 3 to 5 simple sentences: who you see, what is in the picture, colours and places. E.g. “There is a cat. The cat is orange.”",
  },
  A2: {
    minWords: 30,
    pt: "Descreva as pessoas e o que elas estão fazendo agora (present continuous) e onde as coisas estão.",
    en: "Describe the people and what they are doing now (present continuous) and where things are.",
  },
  B1: {
    minWords: 60,
    pt: "Descreva a cena em um parágrafo: lugar, pessoas, ações e como elas parecem se sentir. Use conectivos (and, but, because, while).",
    en: "Describe the scene in one paragraph: place, people, actions and how they seem to feel. Use linking words (and, but, because, while).",
  },
  B2: {
    minWords: 90,
    pt: "Descreva a cena e diga o que provavelmente aconteceu antes e o que vai acontecer depois (might, must, probably).",
    en: "Describe the scene and say what probably happened before and what will happen next (might, must, probably).",
  },
  C1: {
    minWords: 120,
    pt: "Descreva a cena com detalhes e interprete o clima e a relação entre as pessoas, justificando com o que você vê.",
    en: "Describe the scene in detail and interpret the mood and the relationships between the people, backing it up with what you see.",
  },
  C2: {
    minWords: 150,
    pt: "Escreva uma descrição rica e bem organizada, como num texto literário ou jornalístico, com vocabulário preciso e variado.",
    en: "Write a rich, well-organised description, as in a literary or journalistic piece, with precise and varied vocabulary.",
  },
};

export const findScene = (id: string) => SCENES.find((s) => s.id === id) ?? null;
