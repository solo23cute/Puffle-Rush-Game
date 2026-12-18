const PL = {
  theme: {
    auto: 'Dopasuj do poziomu', sakura: 'Pastelowe niebo', mint: 'Mięta i krem',
    ocean: 'Błękit oceanu', sunset: 'Liliowy sorbet', midnight: 'Północ',
    mono: 'Atrament i papier', candy: 'Cukierkowy pop', storybook: 'Baśniowa opowieść',
    meadow: 'Piknik na łące', lavender: 'Lawendowy sen', peach: 'Brzoskwiniowy napój',
    arcade: 'Kosmiczna arkada',
  },
  themeNote: {
    auto: 'Dopasowuje kolory do aktualnego poziomu.', sakura: 'Cukierkowy róż i błękit nieba, miękkie jak chmura.',
    mint: 'Chłodna zieleń i kremowe tło.', ocean: 'Głębokie odcienie morza i biel.',
    sunset: 'Lilia i brzoskwinia jak zamkowe chmury.', midnight: 'Ciemna śliwka i lawendowe litery.',
    mono: 'Szary tusz na czystym papierze.', candy: 'Truskawkowy róż, brzoskwinia i wanilia.',
    storybook: 'Ciepły papier, różane drewno i delikatne złoto.',
    meadow: 'Świeża zieleń liści i słoneczny krem.', lavender: 'Marzycielski fiolet i delikatny liliowy.',
    peach: 'Morela, koral i ciepła lemoniada.',
    arcade: 'Elektryczny turkus i fiolet na tle kosmicznej ciemności.',
  },
  font: {
    fredoka: 'Fredoka', clean: 'Czytelna', serif: 'Baśniowa', mono: 'Maszynowa',
  },
};

export function localizeStyleCopy(language, kind, id, fallback) {
  if (language !== 'pl') return fallback;
  return PL[kind]?.[id] || fallback;
}
