export type ReadResult = {
  data: string;
};

export type WriteResult = {
  ok: boolean;
};

export class Client {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  async readText(_volume: string, _key: string): Promise<ReadResult> {
    // TODO: implement Blobcache API call using this.baseUrl.
    // Placeholder: return empty string.
    return { data: "" };
  }

  async writeText(
    _volume: string,
    _key: string,
    _data: string,
  ): Promise<WriteResult> {
    // TODO: implement Blobcache API call using this.baseUrl.
    // Placeholder: return success.
    return { ok: true };
  }
}
