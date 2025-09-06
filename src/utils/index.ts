import "@std/dotenv/load";

export const range = (start: number, end: number): number[] =>
  Array.from({ length: end - start + 1 }, (_, i) => start + i);

export const partition = <T>(
  array: T[],
  predicate: (item: T) => boolean,
): [T[], T[]] => {
  return array.reduce<[T[], T[]]>(
    ([pass, fail], elem) => {
      return predicate(elem)
        ? [[...pass, elem], fail]
        : [pass, [...fail, elem]];
    },
    [[], []],
  );
};

export function groupBy<T, K extends string | number | symbol>(
  array: T[],
  keyGetter: (item: T) => K,
): Record<K, T[]> {
  return array.reduce((result, currentItem) => {
    const key = keyGetter(currentItem);
    if (!Object.prototype.hasOwnProperty.call(result, key)) {
      result[key] = [];
    }
    result[key].push(currentItem);
    return result;
  }, {} as Record<K, T[]>);
}

export function isSameDateAndHour(
  timestamp1: string,
  timestamp2: string,
): boolean {
  const date1 = new Date(timestamp1);
  const date2 = new Date(timestamp2);

  const diffInMilliseconds = Math.abs(date1.getTime() - date2.getTime());
  const diffInMinutes = diffInMilliseconds / (1000 * 60);

  return diffInMinutes <= 5;
}

export const kanaOnlyRegex =
  /^[あアかカさサたタなナはハまマやヤらラわワいイきキしシちチにニひヒみミりリゐヰうウくクすスつツぬヌふフむムゆユるルえエけケせセてテねネへヘめメれレゑヱおオこコそソとトのノほホもモよヨろロをヲんン]+$/;

export async function fetchAllData<T>(initialUrl: string): Promise<T[]> {
  let url = initialUrl;

  const allData: T[] = [];

  const headers = {
    "Wanikani-Revision": "20170710",
    "Content-Type": "application/json",
    Authorization: `Bearer ${Deno.env.get("WANIKANI_API_KEY")}`,
  };

  while (url) {
    const response = await fetch(url, { headers });
    const json = await response.json();

    if (json.data) {
      allData.push(...json.data);
    }

    url = json.pages?.next_url || null; // Update the URL to the next page
  }

  return allData;
}
