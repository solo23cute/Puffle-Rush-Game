const COPY = {
  en: {
    language: 'Language', languageHint: 'Choose the language used in the game settings.',
    english: 'English', polish: 'Polski', appearanceHint: 'Change the colours of every panel, button and letter in the game, and pick the font you read best. Applies straight away and is saved.',
    puffleColor: 'Puffle colour', ownColors: 'Own colours', pickColor: 'Pick any colour',
    colorPicture: 'Colour from a picture', dyePuffle: 'Dyes the whole Puffle, including the swirl, flame or crown on its head. Colours you pick or take from a picture are kept here as colour skins. A Puffle wearing a picture skin keeps its picture.',
    skinPicture: 'Skin from a picture', skinName: 'Skin name', myPuffle: 'My Puffle',
    choosePicture: 'Choose a picture', pictureSkinHint: 'The picture is wrapped around a 3D Puffle. Once chosen, every character can wear it. Saved on this device, as many as it has room for.',
    panelColors: 'Panel colours', font: 'Font',
    commonEgg: 'Common Egg', rareEgg: 'Rare Egg', epicEgg: 'Epic Egg', legendaryEgg: 'Legendary Egg',
    commonPool: 'Common and uncommon Puffles · Candy Crew', rarePool: 'Rare and epic Puffles · Candy Crew', epicPool: 'Epic and legendary Puffles · Candy Crew', legendaryPool: 'Legendary and higher Puffles · Candy Crew',
    runEggHint: 'Run the floating paths to find eggs. Hatch them here for a new Puffle, or earn a coin bonus when one you own appears again.', eggsReady: 'ready', hatchEgg: 'HATCH EGG', allEggs: 'All 100 Eggs · one per realm',
    midnightHint: 'Midnight also darkens the panels and lights the letters, so nothing is pink on black unless you choose it.',
  },
  pl: {
    language: 'Język', languageHint: 'Wybierz język używany w ustawieniach gry.',
    english: 'English', polish: 'Polski', appearanceHint: 'Zmień kolory paneli, przycisków i napisów w grze oraz wybierz czytelną czcionkę. Zmiany są zapisywane automatycznie.',
    puffleColor: 'Kolor Puffle', ownColors: 'Własne kolory', pickColor: 'Wybierz dowolny kolor',
    colorPicture: 'Kolor ze zdjęcia', dyePuffle: 'Zmień kolor całego Puffle, także zawijasa, płomienia lub korony na głowie. Wybrane kolory i kolory pobrane ze zdjęć są zapisywane jako skórki.',
    skinPicture: 'Skórka ze zdjęcia', skinName: 'Nazwa skórki', myPuffle: 'Mój Puffle',
    choosePicture: 'Wybierz zdjęcie', pictureSkinHint: 'Zdjęcie zostanie nałożone na model 3D Puffle. Po wybraniu każdy bohater może je nosić. Skórka jest zapisana na tym urządzeniu.',
    panelColors: 'Kolory paneli', font: 'Czcionka',
    commonEgg: 'Zwykłe jajko', rareEgg: 'Rzadkie jajko', epicEgg: 'Epickie jajko', legendaryEgg: 'Legendarne jajko',
    commonPool: 'Zwykłe i niepospolite Puffle · Candy Crew', rarePool: 'Rzadkie i epickie Puffle · Candy Crew', epicPool: 'Epickie i legendarne Puffle · Candy Crew', legendaryPool: 'Legendarne i wyższe Puffle · Candy Crew',
    runEggHint: 'Biegaj po unoszących się ścieżkach, aby znaleźć jajka. Wykluj z nich nowe Puffle lub otrzymaj bonus monet za duplikat.', eggsReady: 'gotowe', hatchEgg: 'WYKLuj JAJKO', allEggs: 'Wszystkie 100 jajek · po jednym na krainę',
    midnightHint: 'Motyw Północny przyciemnia panele i rozjaśnia napisy. Różowy tekst na czarnym tle pojawi się tylko wtedy, gdy go wybierzesz.',
  },
};
export function normalizeLanguage(value) {
  return value === 'pl' ? 'pl' : 'en';
}
export function translate(language, key) {
  const lang = normalizeLanguage(language);
  return COPY[lang][key] ?? COPY.en[key] ?? key;
}
