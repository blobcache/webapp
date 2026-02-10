import { Client } from "./blobcache";

const BASE_URL = "http://localhost:8080";
const VOLUME = "demo-volume";
const KEY = "demo-key";

function getElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing element with id "${id}"`);
  }
  return el as T;
}

function main() {
  const client = new Client(BASE_URL);

  const textInput = getElement<HTMLTextAreaElement>("text-input");
  const readButton = getElement<HTMLButtonElement>("read-button");
  const writeButton = getElement<HTMLButtonElement>("write-button");

  readButton.addEventListener("click", async () => {
    const result = await client.readText(VOLUME, KEY);
    textInput.value = result.data;
  });

  writeButton.addEventListener("click", async () => {
    await client.writeText(VOLUME, KEY, textInput.value);
  });
}

document.addEventListener("DOMContentLoaded", main);
