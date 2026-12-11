window.GameDataCharacters = [
  ...window.GameDataCharactersCore,
  ...window.GameDataCharactersExtra,
  ...(window.GameDataFutureCharacters || []),
  ...(window.GameDataNewCharacters || []),
  ...(window.GameDataRoman?.characters || []),
  ...(window.GameDataMuzan?.characters || []),
  ...(window.GameDataFusedGirl?.characters || []),
  ...(window.GameDataIvandi?.characters || []),
];
