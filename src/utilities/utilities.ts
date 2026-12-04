export function arraysEqual(arr1: string[], arr2: string[]) {
  if (arr1.length !== arr2.length) return false;
  const sortedArr2 = arr2.sort();
  return arr1.sort().every((value, index) => value === sortedArr2[index]);
}

export function arrayContainsAny(arr1: string[], arr2: string[]) {
  for (const v of arr2) {
    if (arr1.includes(v)) {
      return true;
    }
  }
  
  return false;
}

// Photos used to be stored on S3 and data.json held just the file name. It now holds the full URL
// from the Order Office API, but a data.json cached before the switch still has file names.
// TODO: remove the fallback once every cached data.json has been refreshed and the bucket is gone.
const LEGACY_PHOTOS_BASE_URL = "https://triratna-directory-order-photos.s3.eu-west-2.amazonaws.com";

export function photoUrl(image: string): string;
export function photoUrl(image: string | null | undefined): string | undefined;
export function photoUrl(image: string | null | undefined) {
  if (!image) {
    return undefined;
  }
  return /^https?:\/\//.test(image) ? image : LEGACY_PHOTOS_BASE_URL + "/" + image;
}
