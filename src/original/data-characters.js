window.GameDataCharacters = [
  ...window.GameDataCharactersCore,
  ...window.GameDataCharactersExtra,
  ...(window.GameDataFutureCharacters || []),
  ...(window.GameDataNewCharacters || []),
  ...(window.GameDataDargalis?.characters || []),
  ...(window.GameDataVirtualDragonSword?.characters || []),
  ...(window.GameDataChelsea?.characters || []),
  ...(window.GameDataEmil?.characters || []),
  ...(window.GameDataRoman?.characters || []),
  ...(window.GameDataMuzan?.characters || []),
  ...(window.GameDataFusedGirl?.characters || []),
  ...(window.GameDataIvandi?.characters || []),
];
