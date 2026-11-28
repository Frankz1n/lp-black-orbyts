import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { LeadValues } from "./lead-schema";

export type StoredLead = LeadValues & {
  id: string;
  createdAt: string;
  source: "black-friday-lp";
};

const DATA_DIR = path.join(process.cwd(), "data");
const LEADS_FILE = path.join(DATA_DIR, "leads.json");

async function readLeads(): Promise<StoredLead[]> {
  try {
    const raw = await readFile(LEADS_FILE, "utf8");
    const parsed = JSON.parse(raw) as StoredLead[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveLead(lead: LeadValues): Promise<StoredLead> {
  await mkdir(DATA_DIR, { recursive: true });

  const stored: StoredLead = {
    ...lead,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    source: "black-friday-lp",
  };

  const leads = await readLeads();
  leads.unshift(stored);
  await writeFile(LEADS_FILE, JSON.stringify(leads, null, 2), "utf8");

  return stored;
}
