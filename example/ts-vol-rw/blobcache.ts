export type Handle = string;
export type OID = string;
export type CID = string;
export type PeerID = string;
export type ActionSet = number;

export type Endpoint = {
  peer: PeerID;
  ip_port: string;
};

export type LinkToken = {
  target: OID;
  rights: ActionSet;
  secret: string;
};

export type TxParams = {
  modify?: boolean;
  gcBlobs?: boolean;
  gcLinks?: boolean;
};

export type TxInfo = Record<string, unknown>;
export type VolumeSpec = Record<string, unknown>;
export type VolumeInfo = Record<string, unknown>;

export type GetOpts = {
  salt?: CID;
  skipVerify?: boolean;
};

export type PostOpts = {
  salt?: CID;
};

export type ClientOptions = {
  baseUrl: string;
  fetch?: typeof fetch;
};

type WireTxParams = {
  Modify?: boolean;
  GCBlobs?: boolean;
  GCLinks?: boolean;
};

export class Client {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(baseUrlOrOptions: string | ClientOptions) {
    const options =
      typeof baseUrlOrOptions === "string"
        ? { baseUrl: baseUrlOrOptions }
        : baseUrlOrOptions;

    this.baseUrl = normalizeBaseUrl(options.baseUrl);
    this.fetchImpl = options.fetch ?? fetch.bind(globalThis);
  }

  async endpoint(): Promise<Endpoint> {
    const resp = await this.requestJson<{ endpoint: Endpoint }>(
      "POST",
      "/Endpoint",
      {},
    );
    return resp.endpoint;
  }

  async inspectHandle(handle: Handle): Promise<Record<string, unknown>> {
    const resp = await this.requestJson<{ info: Record<string, unknown> }>(
      "POST",
      "/InspectHandle",
      { handle },
    );
    return resp.info;
  }

  async drop(handle: Handle): Promise<void> {
    const { secret } = parseHandle(handle);
    await this.requestJson("POST", "/Drop", { handle }, { "X-Secret": secret });
  }

  async keepAlive(handles: Handle[]): Promise<void> {
    await this.requestJson("POST", "/KeepAlive", { handles });
  }

  async share(handle: Handle, peer: PeerID, mask: ActionSet): Promise<Handle> {
    const resp = await this.requestJson<{ handle: Handle }>("POST", "/Share", {
      handle,
      peer,
      mask,
    });
    return resp.handle;
  }

  async openFrom(
    base: Handle,
    token: LinkToken,
    mask: ActionSet,
  ): Promise<{ handle: Handle; info: VolumeInfo }> {
    return this.requestJson("POST", "/OpenFrom", { base, token, mask });
  }

  async openFiat(
    target: OID,
    mask: ActionSet,
  ): Promise<{ handle: Handle; info: VolumeInfo }> {
    return this.requestJson("POST", "/OpenFiat", { target, mask });
  }

  async createVolume(host: Endpoint | null, spec: VolumeSpec): Promise<Handle> {
    const resp = await this.requestJson<{ handle: Handle }>(
      "POST",
      "/volume/",
      {
        host: host ?? undefined,
        spec,
      },
    );
    return resp.handle;
  }

  async cloneVolume(volume: Handle): Promise<Handle> {
    const resp = await this.requestJson<{ clone: Handle }>(
      "POST",
      "/volume/Clone",
      { volume },
    );
    return resp.clone;
  }

  async inspectVolume(handle: Handle): Promise<VolumeInfo> {
    const { oid, secret } = parseHandle(handle);
    return this.requestJson<VolumeInfo>(
      "GET",
      `/volume/${oid}.Inspect`,
      undefined,
      { "X-Secret": secret },
    );
  }

  async beginTx(volume: Handle, params: TxParams): Promise<Handle> {
    const { secret } = parseHandle(volume);
    const resp = await this.requestJson<{ handle: Handle }>(
      "POST",
      "/tx/",
      { volume, params: toWireTxParams(params) },
      { "X-Secret": secret },
    );
    return resp.handle;
  }

  async inspectTx(tx: Handle): Promise<TxInfo> {
    const { oid, secret } = parseHandle(tx);
    const resp = await this.requestJson<{ info: TxInfo }>(
      "POST",
      `/tx/${oid}.Inspect`,
      { tx },
      { "X-Secret": secret },
    );
    return resp.info;
  }

  async commit(tx: Handle): Promise<void> {
    const { oid, secret } = parseHandle(tx);
    await this.requestJson(
      "POST",
      `/tx/${oid}.Commit`,
      {},
      { "X-Secret": secret },
    );
  }

  async abort(tx: Handle): Promise<void> {
    const { oid, secret } = parseHandle(tx);
    await this.requestJson(
      "POST",
      `/tx/${oid}.Abort`,
      {},
      { "X-Secret": secret },
    );
  }

  async save(
    tx: Handle,
    root: Uint8Array | ArrayBuffer | string,
  ): Promise<void> {
    const { oid, secret } = parseHandle(tx);
    const data = toUint8Array(root);
    await this.requestJson(
      "POST",
      `/tx/${oid}.Save`,
      { root: bytesToBase64(data) },
      { "X-Secret": secret },
    );
  }

  async load(tx: Handle): Promise<Uint8Array> {
    const { oid, secret } = parseHandle(tx);
    const resp = await this.requestJson<{ root: string }>(
      "POST",
      `/tx/${oid}.Load`,
      {},
      { "X-Secret": secret },
    );
    return base64ToBytes(resp.root);
  }

  async post(
    tx: Handle,
    data: Uint8Array | ArrayBuffer | string,
    opts: PostOpts = {},
  ): Promise<Uint8Array> {
    const { oid, secret } = parseHandle(tx);
    const headers: Record<string, string> = {
      "X-Secret": secret,
    };
    if (opts.salt) {
      headers["X-Salt"] = opts.salt;
    }
    return this.requestBytes(
      "POST",
      `/tx/${oid}.Post`,
      toArrayBufferBody(data),
      headers,
    );
  }

  async get(tx: Handle, cid: CID, opts: GetOpts = {}): Promise<Uint8Array> {
    const { oid, secret } = parseHandle(tx);
    const body = { cid, salt: opts.salt };
    return this.requestBytes("POST", `/tx/${oid}.Get`, JSON.stringify(body), {
      "Content-Type": "application/json",
      "X-Secret": secret,
    });
  }

  async exists(tx: Handle, cids: CID[]): Promise<boolean[]> {
    const { oid, secret } = parseHandle(tx);
    const resp = await this.requestJson<{ exists: boolean[] }>(
      "POST",
      `/tx/${oid}.Exists`,
      { cids },
      { "X-Secret": secret },
    );
    return resp.exists;
  }

  async delete(tx: Handle, cids: CID[]): Promise<void> {
    const { oid, secret } = parseHandle(tx);
    await this.requestJson(
      "POST",
      `/tx/${oid}.Delete`,
      { cids },
      { "X-Secret": secret },
    );
  }

  async addFrom(tx: Handle, srcs: Handle[], cids: CID[]): Promise<boolean[]> {
    const { oid, secret } = parseHandle(tx);
    const resp = await this.requestJson<{ added: boolean[] }>(
      "POST",
      `/tx/${oid}.AddFrom`,
      { srcs, cids },
      { "X-Secret": secret },
    );
    return resp.added;
  }

  async visit(tx: Handle, cids: CID[]): Promise<void> {
    const { oid, secret } = parseHandle(tx);
    await this.requestJson(
      "POST",
      `/tx/${oid}.Visit`,
      { cids },
      { "X-Secret": secret },
    );
  }

  async isVisited(tx: Handle, cids: CID[]): Promise<boolean[]> {
    const { oid, secret } = parseHandle(tx);
    const resp = await this.requestJson<{ visited: boolean[] }>(
      "POST",
      `/tx/${oid}.IsVisited`,
      { cids },
      { "X-Secret": secret },
    );
    return resp.visited;
  }

  async link(tx: Handle, target: Handle, mask: ActionSet): Promise<LinkToken> {
    const { oid, secret } = parseHandle(tx);
    const resp = await this.requestJson<{ token: LinkToken }>(
      "POST",
      `/tx/${oid}.Link`,
      { target, mask },
      { "X-Secret": secret },
    );
    return resp.token;
  }

  async unlink(tx: Handle, targets: LinkToken[]): Promise<void> {
    const { oid, secret } = parseHandle(tx);
    await this.requestJson(
      "POST",
      `/tx/${oid}.Unlink`,
      { targets },
      { "X-Secret": secret },
    );
  }

  async visitLinks(tx: Handle, targets: LinkToken[]): Promise<void> {
    const { oid, secret } = parseHandle(tx);
    await this.requestJson(
      "POST",
      `/tx/${oid}.VisitLinks`,
      { targets },
      { "X-Secret": secret },
    );
  }

  private async requestJson<T>(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<T> {
    const init: RequestInit = {
      method,
      headers: {
        ...headers,
      },
    };

    if (body !== undefined) {
      init.headers = {
        "Content-Type": "application/json",
        ...headers,
      };
      init.body = JSON.stringify(body);
    }

    const resp = await this.fetchImpl(this.baseUrl + path, init);
    await assertOk(resp);

    if (resp.status === 204) {
      return undefined as T;
    }

    const text = await resp.text();
    return text ? (JSON.parse(text) as T) : (undefined as T);
  }

  private async requestBytes(
    method: string,
    path: string,
    body?: BodyInit | ArrayBuffer | Uint8Array | null,
    headers: Record<string, string> = {},
  ): Promise<Uint8Array> {
    const requestBody =
      body instanceof Uint8Array || body instanceof ArrayBuffer
        ? toArrayBufferBody(body)
        : body;
    const init: RequestInit = {
      method,
      headers,
      body: requestBody,
    };
    const resp = await this.fetchImpl(this.baseUrl + path, init);
    await assertOk(resp);
    const buf = await resp.arrayBuffer();
    return new Uint8Array(buf);
  }
}

function normalizeBaseUrl(input: string): string {
  let base = input.trim();
  if (base.startsWith("tcp://")) {
    base = "http://" + base.slice("tcp://".length);
  } else if (!base.startsWith("http://") && !base.startsWith("https://")) {
    base = "http://" + base;
  }
  return base.replace(/\/+$/, "");
}

function parseHandle(handle: Handle): { oid: OID; secret: string } {
  const parts = handle.split(".");
  if (parts.length !== 2) {
    throw new Error(`Invalid handle format: "${handle}"`);
  }
  const [oid, secret] = parts;
  if (!oid || !secret) {
    throw new Error(`Invalid handle format: "${handle}"`);
  }
  return { oid, secret };
}

function toWireTxParams(params: TxParams): WireTxParams {
  const wire: WireTxParams = {};
  if (params.modify !== undefined) wire.Modify = params.modify;
  if (params.gcBlobs !== undefined) wire.GCBlobs = params.gcBlobs;
  if (params.gcLinks !== undefined) wire.GCLinks = params.gcLinks;
  return wire;
}

function toArrayBufferBody(data: Uint8Array | ArrayBuffer | string): BodyInit {
  if (typeof data === "string") {
    return data;
  }
  const view = data instanceof Uint8Array ? data : new Uint8Array(data);
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  return copy.buffer;
}

function toUint8Array(data: Uint8Array | ArrayBuffer | string): Uint8Array {
  if (data instanceof Uint8Array) {
    return data;
  }
  if (data instanceof ArrayBuffer) {
    return new Uint8Array(data);
  }
  return new TextEncoder().encode(data);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function assertOk(resp: Response): Promise<void> {
  if (resp.ok) {
    return;
  }
  const text = await resp.text().catch(() => "");
  const message = text ? `: ${text}` : "";
  throw new Error(`Request failed with status ${resp.status}${message}`);
}
