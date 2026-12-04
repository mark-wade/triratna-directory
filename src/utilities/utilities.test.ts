import { photoUrl } from "./utilities";

describe("photoUrl", () => {
  test("uses a full URL from the Order Office API as it is", () => {
    const url = "https://order-office-api.thebuddhistcentre.com/photos/123-abc.jpg";
    expect(photoUrl(url)).toBe(url);
  });

  test("turns a file name cached from before the switch into an S3 URL", () => {
    expect(photoUrl("0b1c.jpg")).toBe(
      "https://triratna-directory-order-photos.s3.eu-west-2.amazonaws.com/0b1c.jpg"
    );
  });

  test("gives nothing for a member without a photo", () => {
    expect(photoUrl(null)).toBeUndefined();
    expect(photoUrl(undefined)).toBeUndefined();
  });
});
