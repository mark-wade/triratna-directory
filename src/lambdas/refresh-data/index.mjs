import { S3Client, GetObjectCommand, PutObjectCommand, NoSuchKey } from "@aws-sdk/client-s3";

const s3 = new S3Client({ region: "eu-west-2" });

export const handler = async (event) => {
  const augmentations = await readJsonFromS3("augmentations.json");

  const raw = await getDataFromMaitrijala();

  // If the API stops giving out photo URLs (e.g. its PHOTO_URL_SECRET isn't set), every photo would
  // silently disappear from the Directory. Failing keeps the previous data.json, photos included.
  if (!raw.data.some((om) => om.photo)) {
    throw new Error("The Order Office API returned no photo URLs, so data.json was not updated");
  }
  const data = {
    orderMembers: augmentations,
    locations: await readJsonFromS3("locations.json")
  };

  for (const om of raw.data) {
    if (om.name === "NameWithheld") {
      continue;
    }

    // The API gives a full URL that changes whenever the photo does, or null if the member has no
    // photo or has opted out of the Directory
    om.image = om.photo ?? null;
    delete om.photo;

    // Dealias locations
    om.events = om.events.map(event => {
      if (event.privatePreceptor === "NameWithheld") {
        event.privatePreceptor = null;
      }
      if (event.publicPreceptor === "NameWithheld") {
        event.publicPreceptor = null;
      }
      if (event.location) {
        if (event.location === "null") {
          event.location = null;
        } else {
          for (const [locKey, locValue] of Object.entries(data.locations)) {
            if (locValue.aliases && locValue.aliases.includes(event.location)) {
              event.location = locKey;
              return event;
            }
          }
        }
      }
      return event;
    });
    const orderMember = {
      ...om,
      ...augmentations[om.id] ?? {}
    };

    data.orderMembers[om.id] = om.orderDirectoryConsent === false
      ? redactOrderMember(orderMember)
      : orderMember;

    // Add any missing locations
    for (const event of data.orderMembers[om.id].events) {
      if (
        event.type === "ordained" &&
        event.location &&
        !data.locations.hasOwnProperty(event.location)
      ) {
        data.locations[event.location] = {
          name: event.location,
          type: "unknown"
        };
      }
    }
  }

  // Geocode where each order member lives, to the town rather than their exact address. Where
  // Google knows the neighbourhood their postcode is in, they're placed there instead, so that big
  // cities don't show as one huge cluster in the middle.
  const geocodes = await readJsonFromS3("geocodes.json", {});
  const areas = await readJsonFromS3("areas.json", {});
  const orderMembers = Object.values(data.orderMembers);
  await geocodePlaces([...new Set(orderMembers.map(getPlace).filter(Boolean))], geocodes);
  await geocodeAreas([...new Set(orderMembers.map(getAreaQuery).filter(Boolean))], areas);
  for (const orderMember of orderMembers) {
    const place = getPlace(orderMember);
    const areaQuery = getAreaQuery(orderMember);
    orderMember.location = chooseLocation(
      place ? geocodes[place] ?? null : null,
      areaQuery ? areas[areaQuery] ?? null : null,
      isLondon(orderMember)
    );
  }

  await writeJsonToS3("geocodes.json", geocodes);
  await writeJsonToS3("areas.json", areas);
  await writeJsonToS3("data.json", data);

  return;
};

export function getPlace(orderMember) {
  const address = orderMember.contact?.address;
  if (orderMember.orderDirectoryConsent === false || !address?.city?.trim()) {
    return null;
  }
  return [address.city, address.state, address.country]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
}

// The postcode with the town, so the neighbourhood can be looked up without sending Google the
// member's street address
export function getAreaQuery(orderMember) {
  const place = getPlace(orderMember);
  const postcode = orderMember.contact?.address?.postcode?.trim().toUpperCase().replace(/\s+/g, " ");
  return place && postcode ? `${postcode}, ${place}` : null;
}

// London is so big that members there without a neighbourhood go to their borough instead. Outside
// London the equivalent is the whole council district, which would pull people out of their
// villages and into the nearest town, so elsewhere they stay at the town.
export function isLondon(orderMember) {
  return orderMember.contact?.address?.city?.trim().toLowerCase() === "london";
}

// A postcode that doesn't belong to the town someone gave (a typo, or an old address half updated)
// could put them anywhere, so an area further than this from their town is ignored
const MAX_AREA_DISTANCE_KM = 50;

export function chooseLocation(town, area, london) {
  if (!town) {
    return null;
  }
  const candidate = area?.neighbourhood ?? (london ? area?.borough : null);
  if (!candidate || distanceKm(town, candidate) > MAX_AREA_DISTANCE_KM) {
    return town;
  }
  return { lat: candidate.lat, lng: candidate.lng };
}

function distanceKm(a, b) {
  const toRadians = (degrees) => degrees * Math.PI / 180;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// Looks up any places not already in the cache, adding them to it. Places Google can't find are
// cached as null so they aren't looked up every time, but other failures are retried next run
export async function geocodePlaces(places, geocodes) {
  await lookUpUncached(places, geocodes, async (place) => {
    const response = await callGeocodingApi({ address: place });
    return response.status === "OK" ? response.results[0].geometry.location : null;
  });
}

// Finds the neighbourhood (and in London, the borough) each postcode is in, caching them the same
// way as places. The postcode is geocoded first, then that point is reverse geocoded, because
// Google only names the neighbourhood when going from a point to an address.
export async function geocodeAreas(areaQueries, areas) {
  await lookUpUncached(areaQueries, areas, async (areaQuery) => {
    const postcode = await callGeocodingApi({ address: areaQuery });
    // Google falls back to the town for postcodes it doesn't recognise, and the town's neighbourhood
    // would be the one in the middle, which is the cluster this is trying to break up
    if (postcode.status !== "OK" || !postcode.results[0].types.includes("postal_code")) {
      return null;
    }
    const { lat, lng } = postcode.results[0].geometry.location;
    const response = await callGeocodingApi({
      latlng: `${lat},${lng}`,
      result_type: "neighborhood|sublocality|administrative_area_level_3",
    });
    const results = response.status === "OK" ? response.results : [];
    const neighbourhood = results.find((result) =>
      result.types.includes("neighborhood") || result.types.includes("sublocality")
    );
    const borough = results.find((result) =>
      result.types.includes("administrative_area_level_3") &&
      result.address_components.some((component) => component.long_name === "Greater London")
    );
    return {
      neighbourhood: neighbourhood ? toArea(neighbourhood) : null,
      borough: borough ? toArea(borough) : null,
    };
  });
}

function toArea(result) {
  return { name: result.address_components[0].long_name, ...result.geometry.location };
}

// Calls lookUp for each key that isn't in the cache yet, 10 at a time, caching what it returns
async function lookUpUncached(keys, cache, lookUp) {
  const uncached = keys.filter((key) => !cache.hasOwnProperty(key));
  for (let i = 0; i < uncached.length; i += 10) {
    await Promise.all(uncached.slice(i, i + 10).map(async (key) => {
      try {
        cache[key] = await lookUp(key);
      } catch (error) {
        console.error(`Failed to geocode "${key}"`, error);
      }
    }));
  }
}

// Resolves with the response when it's OK or there are no results, and throws for anything else so
// the lookup is retried next run
async function callGeocodingApi(params) {
  const url = "https://maps.googleapis.com/maps/api/geocode/json?" + new URLSearchParams({
    ...params,
    key: process.env.GOOGLE_MAPS_SERVER_SIDE_KEY,
  });
  const response = await (await fetch(url)).json();
  if (response.status !== "OK" && response.status !== "ZERO_RESULTS") {
    throw new Error(`${response.status} ${response.error_message ?? ""}`);
  }
  return response;
}

export function redactOrderMember(orderMember) {
  return {
    name: orderMember.name,
    orderDirectoryConsent: false,
    gender: null,
    area: null,
    status: orderMember.status,
    image: null,
    events: orderMember.events
      .filter((event) => ["ordained", "died", "resigned", "removed"].includes(event.type))
      .map((event) => ({
        type: event.type,
        date: event.date ? event.date.slice(0, 4) + "-01-01" : undefined,
        ...(event.type === "ordained" ? {
          privatePreceptor: event.privatePreceptor,
          publicPreceptor: event.publicPreceptor,
          location: null,
        } : {}),
      })),
  };
}

async function getDataFromMaitrijala() {
  const tokenResponse = await fetch(process.env.ORDER_OFFICE_API_URL + "/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      username: process.env.ORDER_OFFICE_API_USERNAME,
      password: process.env.ORDER_OFFICE_API_PASSWORD,
    }),
  });
  const token = await tokenResponse.json();

  const dataResponse = await fetch(process.env.ORDER_OFFICE_API_URL + "/order-members", {
    method: "GET",
    headers: {
      "Authorization": "Bearer " + token.token,
    },
  });
  return await dataResponse.json();
}

async function readJsonFromS3(key, defaultValue) {
  let response;
  try {
    response = await s3.send(new GetObjectCommand({
      Bucket: process.env.DATA_S3_BUCKET,
      Key: key,
    }));
  } catch (error) {
    if (error instanceof NoSuchKey && defaultValue !== undefined) {
      return defaultValue;
    }
    throw error;
  }
  const str = await response.Body.transformToString();
  return JSON.parse(str);
}

async function writeJsonToS3(key, data) {
  await s3.send(new PutObjectCommand({
    Bucket: process.env.DATA_S3_BUCKET,
    Key: key,
    Body: JSON.stringify(data),
  }));
}