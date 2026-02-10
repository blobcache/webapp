import { Client } from "./blobcache";

function getApiBaseUrl(): string {
  return new URL("/api/", window.location.origin).toString();
}

function getElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing element with id "${id}"`);
  }
  return el as T;
}

async function readText(client: Client, volumeHandle: string): Promise<string> {
  const tx = await client.beginTx(volumeHandle, { modify: false });
  try {
    const data = await client.load(tx);
    return new TextDecoder().decode(data);
  } finally {
    await client.abort(tx);
  }
}

async function writeText(
  client: Client,
  volumeHandle: string,
  text: string,
): Promise<void> {
  const tx = await client.beginTx(volumeHandle, { modify: true });
  try {
    await client.save(tx, new TextEncoder().encode(text));
    await client.commit(tx);
  } catch (err) {
    await client.abort(tx);
    throw err;
  }
}

function getHandleFromInput(input: HTMLInputElement): string {
  const handle = input.value.trim();
  if (!handle) {
    throw new Error("Volume handle is required.");
  }
  return handle;
}

async function createInitialVolume(client: Client): Promise<string> {
  const spec = {
    local: {
      schema: { name: "" },
      hash_algo: "blake3-256",
      max_size: 1 << 21,
      salted: false,
    },
  };
  return client.createVolume(null, spec);
}

async function main() {
  const client = new Client(getApiBaseUrl());

  const handleInput = getElement<HTMLInputElement>("volume-handle");
  const textInput = getElement<HTMLTextAreaElement>("text-input");
  const readButton = getElement<HTMLButtonElement>("read-button");
  const writeButton = getElement<HTMLButtonElement>("write-button");

  try {
    handleInput.value = await createInitialVolume(client);
  } catch (err) {
    console.error("Failed to create volume", err);
  }

  readButton.addEventListener("click", async () => {
    const handle = getHandleFromInput(handleInput);
    const value = await readText(client, handle);
    textInput.value = value;
  });

  writeButton.addEventListener("click", async () => {
    const handle = getHandleFromInput(handleInput);
    await writeText(client, handle, textInput.value);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  void main();
});
