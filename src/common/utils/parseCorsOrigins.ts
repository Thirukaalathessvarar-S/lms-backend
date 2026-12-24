// Stops the server at startup on a mistake, because a wrong address would only
// show up later as a website that cannot reach the API
export function parseCorsOrigins(value: string | undefined): string[] {
  const origins = (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '');
  if (origins.length === 0) {
    throw new Error('CORS_ORIGINS is missing');
  }

  const wrongOrigin = origins.find((origin) => !isOrigin(origin));
  if (wrongOrigin) {
    throw new Error(
      `CORS_ORIGINS has a wrong address: ${wrongOrigin}. Use for example https://example.com, without a slash at the end`,
    );
  }

  return origins;
}

function isOrigin(text: string): boolean {
  return URL.canParse(text) && new URL(text).origin === text;
}
