// Drops the fields that were not sent, so they cannot overwrite older values
export function pickDefined<Fields extends object>(
  fields: Fields,
): Partial<Fields> {
  const definedFields: Partial<Fields> = {};
  for (const key in fields) {
    if (fields[key] !== undefined) {
      definedFields[key] = fields[key];
    }
  }

  return definedFields;
}
