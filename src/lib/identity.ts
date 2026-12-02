// No accounts: each browser keeps a random island key in localStorage.

const CID_KEY = "oa.cid";
const NAME_KEY = "oa.name";

function randomHex(bytes: number) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function getCid(): string {
  let cid = localStorage.getItem(CID_KEY);
  if (!cid || !/^[a-f0-9]{32}$/.test(cid)) {
    cid = randomHex(16);
    localStorage.setItem(CID_KEY, cid);
  }
  return cid;
}

export function getName(): string {
  return localStorage.getItem(NAME_KEY) ?? "";
}

export function setName(name: string) {
  localStorage.setItem(NAME_KEY, name.trim().slice(0, 24));
}
