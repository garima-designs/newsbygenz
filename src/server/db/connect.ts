import mongoose, { type Mongoose } from "mongoose";

interface MongooseCache {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
  uri: string | null;
}

declare global {
  var __kbgMongooseCache: MongooseCache | undefined;
}

const cache: MongooseCache = globalThis.__kbgMongooseCache ?? {
  conn: null,
  promise: null,
  uri: null,
};

if (!globalThis.__kbgMongooseCache) {
  globalThis.__kbgMongooseCache = cache;
}

/** Extracts database name cleanly from a MongoDB URI without logging credentials. */
export function extractDbNameFromUri(uri: string): string {
  try {
    const normalized = uri
      .replace(/^mongodb\+srv:\/\//, "https://")
      .replace(/^mongodb:\/\//, "http://");
    const url = new URL(normalized);
    return url.pathname.replace(/^\//, "").trim();
  } catch {
    return "";
  }
}

/** Resolves effective target DB name from MONGODB_DB or MONGODB_URI path. */
export function getEffectiveDbName(uri: string | undefined = process.env.MONGODB_URI): string {
  const explicit = process.env.MONGODB_DB?.trim();
  if (explicit) return explicit;
  if (!uri) return "";
  return extractDbNameFromUri(uri);
}

/** Guard for CLI/seed scripts: refuses to touch any database not ending in `_dev` or `_test`. */
export function assertSafeScriptDatabase(dbName: string): void {
  if (!dbName || (!dbName.endsWith("_dev") && !dbName.endsWith("_test"))) {
    throw new Error(
      `Refusing to run database script on "${dbName || "(unset)"}". Database name must end with _dev or _test.`
    );
  }
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI?.trim());
}

/**
 * Returns the cached Mongoose connection, safe across Next.js hot reloads.
 * Throws a clean error when MONGODB_URI is absent or connection fails.
 */
export async function connectToDatabase(uriOverride?: string): Promise<Mongoose> {
  const uri = (uriOverride ?? process.env.MONGODB_URI ?? "").trim();
  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  const dbName = process.env.MONGODB_DB?.trim() || undefined;

  if (cache.conn && cache.uri === uri && mongoose.connection.readyState === 1) {
    if (!dbName || mongoose.connection.name === dbName) {
      return cache.conn;
    }
  }

  if (cache.uri !== uri && cache.conn) {
    await mongoose.disconnect();
    cache.conn = null;
    cache.promise = null;
  }

  if (!cache.promise) {
    cache.uri = uri;
    cache.promise = mongoose
      .connect(uri, {
        dbName,
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 10000,
        maxPoolSize: 10,
      })
      .catch((error: unknown) => {
        cache.promise = null;
        cache.conn = null;
        const message =
          error instanceof Error ? error.message : "Unable to connect to MongoDB server.";
        throw new Error(`MongoDB connection failed: ${message}`);
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}

export async function disconnectFromDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  cache.conn = null;
  cache.promise = null;
  cache.uri = null;
}

/** Drops current database ONLY when its name ends with `_test`. */
export async function dropTestDatabaseIfAllowed(): Promise<void> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return;
  }
  const dbName = mongoose.connection.name;
  if (!dbName.endsWith("_test")) {
    throw new Error(`Refusing dropDatabase on non-test database "${dbName}".`);
  }
  await mongoose.connection.db.dropDatabase();
}
