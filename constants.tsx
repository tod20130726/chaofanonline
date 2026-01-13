// 赛季逻辑工具函数
export const getSeasonInfo = (date: Date = new Date()) => {
  const month = date.getMonth(); // 0-11
  const year = date.getFullYear();

  // S1: 4月(3) - 9月(8)
  // S2: 10月(9) - 3月(2)
  const isS1 = month >= 3 && month <= 8;

  // 当前赛季
  const currentSeason = isS1 ? `${year} S1` : `${month <= 2 ? year - 1 : year} S2`;
  const currentRange = isS1 ? '4月1日 - 9月30日' : '10月1日 - 3月31日';

  // 上一个赛季
  let previousSeason = "";
  let previousRange = "";
  if (isS1) {
    previousSeason = `${year - 1} S2`;
    previousRange = '10月1日 - 3月31日';
  } else {
    previousSeason = `${month <= 2 ? year - 1 : year} S1`;
    previousRange = '4月1日 - 9月30日';
  }

  return { currentSeason, currentRange, previousSeason, previousRange };
};
