import { MongoMemoryServer } from "mongodb-memory-server";
import { connectToDatabase, disconnectFromDatabase, dropTestDatabaseIfAllowed } from "./connect";

let mongod: MongoMemoryServer | null = null;

/** Boots an ephemeral in-memory MongoDB instance targeting `khabar_genz_test`. */
export async function startTestMongo(): Promise<string> {
  if (!mongod) {
    mongod = await MongoMemoryServer.create({
      instance: { dbName: "khabar_genz_test", launchTimeout: 45_000 },
    });
  }
  const baseUri = mongod.getUri().replace(/\/$/, "");
  const uri = `${baseUri}/khabar_genz_test`;
  process.env.MONGODB_URI = uri;
  process.env.MONGODB_DB = "khabar_genz_test";
  await connectToDatabase(uri);
  return uri;
}

export async function clearTestMongoCollections(): Promise<void> {
  await dropTestDatabaseIfAllowed();
}

export async function stopTestMongo(): Promise<void> {
  await disconnectFromDatabase();
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}
