import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { gzipSync } from "node:zlib";

const s3 = new S3Client({ region: "eu-west-2" });

export const handler = async (event) => {
  const response = await s3.send(new GetObjectCommand({
    Bucket: process.env.DATA_S3_BUCKET,
    Key: "data.json",
  }));

  const str = await response.Body.transformToString();

  // The data is several MB and API Gateway doesn't compress responses itself, so on a slow
  // connection the download could take over a minute and fail partway through
  // (TRIRATNA-DIRECTORY-K). Every browser asks for gzip, and unpacks it without the app knowing.
  if (acceptsGzip(event)) {
    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Encoding": "gzip",
        "Vary": "Accept-Encoding",
      },
      isBase64Encoded: true,
      body: gzipSync(str).toString("base64"),
    };
  }

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: str
  }
};

// Header names may arrive in any case
export function acceptsGzip(event) {
  const header = Object.entries(event.headers ?? {}).find(
    ([name]) => name.toLowerCase() === "accept-encoding"
  )?.[1];
  return /\bgzip\b/i.test(header ?? "");
}
