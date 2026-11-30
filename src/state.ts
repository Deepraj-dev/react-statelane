export type Data = null | boolean | number | string | readonly Data[] | { readonly [key: string]: Data };

export function readOwnField<Values extends object, Key extends keyof Values>(
  values: Values,
  key: Key,
): Values[Key] {
  // An absent optional field must never read through Object.prototype.
  return Object.hasOwn(values, key) ? values[key] : undefined as Values[Key];
}

function readProperty(descriptor: PropertyDescriptor | undefined): unknown {
  if (!descriptor?.enumerable || !("value" in descriptor)) {
    throw new TypeError("State must contain enumerable data properties");
  }
  return descriptor.value;
}

export function stateEntries(input: unknown): [string, unknown][] {
  if (typeof input !== "object" || input === null) {
    throw new TypeError("Expected a plain state object");
  }
  const prototype = Object.getPrototypeOf(input);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError("Expected a plain state object");
  }
  return Reflect.ownKeys(input).map((key) => {
    if (typeof key !== "string") throw new TypeError("State cannot contain symbol keys");
    return [key, readProperty(Object.getOwnPropertyDescriptor(input, key))];
  });
}

export function createStateCopier() {
  const owned = new WeakSet<object>();

  function copy(input: unknown, ancestors: Set<object>): Data {
    if (input === null || typeof input === "string" || typeof input === "boolean") return input;
    if (typeof input === "number" && Number.isFinite(input)) return input === 0 ? 0 : input;
    if (typeof input !== "object" || input === null) {
      throw new TypeError("State values must be JSON data");
    }
    if (owned.has(input)) return input as Data;
    if (ancestors.has(input)) throw new TypeError("State cannot contain cycles");

    ancestors.add(input);
    let result: Data;
    try {
      if (Array.isArray(input)) {
        if (Object.getPrototypeOf(input) !== Array.prototype ||
            Reflect.ownKeys(input).length !== input.length + 1) {
          throw new TypeError("State arrays must be dense arrays without custom properties");
        }
        result = Object.freeze(Array.from({ length: input.length }, (_, index) => {
          return copy(readProperty(Object.getOwnPropertyDescriptor(input, index)), ancestors);
        }));
      } else {
        result = Object.freeze(Object.fromEntries(stateEntries(input).map(([key, value]) => {
          return [key, copy(value, ancestors)];
        })));
      }
    } finally {
      ancestors.delete(input);
    }
    owned.add(result);
    return result;
  }

  return function copyEntries(input: object): [string, Data][] {
    const ancestors = new Set([input]);
    return stateEntries(input).map(([key, value]) => [key, copy(value, ancestors)]);
  };
}
