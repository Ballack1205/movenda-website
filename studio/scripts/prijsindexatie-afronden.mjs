// Run once after the indexation date (Site-instellingen → Prijzen → "Nieuwe
// prijzen gelden vanaf") has passed: the "nieuw …" values become the regular
// ones and the date is cleared, so Julie starts the next indexation from empty
// fields.
//
//   prijsitem   nieuwBedrag                → bedrag
//   teamlid     nieuwTariefKine/PtMpc/Performance → tariefKine/PtMpc/Performance
//   siteSettings prijzenInfo.nieuwBasishonorarium → basishonorarium
//               prijzenInfo.nieuwePrijzenVanaf    → removed
//
// Drafts are patched too, so publishing an old draft cannot bring a stale
// "nieuw" value back. Everything is one transaction.
//
// Usage:
//   npx sanity exec scripts/prijsindexatie-afronden.mjs --with-user-token -- [--dry-run]
//   SANITY_WRITE_TOKEN=... node scripts/prijsindexatie-afronden.mjs [--dry-run]
import { createClient } from "@sanity/client";
import { getCliClient } from "sanity/cli";

const dryRun = process.argv.includes("--dry-run");
const client = process.env.SANITY_WRITE_TOKEN
  ? createClient({
      projectId: "k73l2by8",
      dataset: "production",
      apiVersion: "2026-01-01",
      token: process.env.SANITY_WRITE_TOKEN,
      useCdn: false,
    })
  : getCliClient({ apiVersion: "2026-01-01" });

const TARIEVEN = {
  nieuwTariefKine: "tariefKine",
  nieuwTariefPtMpc: "tariefPtMpc",
  nieuwTariefPerformance: "tariefPerformance",
};

const vanaf = await client.fetch(`*[_id == "siteSettings"][0].prijzenInfo.nieuwePrijzenVanaf`);
const vandaag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date());
if (!vanaf) {
  console.log("No 'Nieuwe prijzen gelden vanaf' date set — nothing to do.");
  process.exit(0);
}
if (vandaag < vanaf) {
  console.error(`The new prices only apply from ${vanaf} (today is ${vandaag} in Belgium). Aborting.`);
  process.exit(1);
}

const tx = client.transaction();
const log = (...args) => console.log(dryRun ? "[dry-run]" : "", ...args);

const prijzen = await client.fetch(`*[_type == "prijsitem" && defined(nieuwBedrag)]{ _id, naam, bedrag, nieuwBedrag }`);
for (const p of prijzen) {
  log(`prijs ${p.naam} (${p._id}): €${p.bedrag ?? "-"} → €${p.nieuwBedrag}`);
  tx.patch(p._id, (patch) => patch.set({ bedrag: p.nieuwBedrag }).unset(["nieuwBedrag"]));
}

const velden = Object.keys(TARIEVEN);
const team = await client.fetch(
  `*[_type == "teamlid" && (${velden.map((v) => `defined(${v})`).join(" || ")})]{ _id, voornaam, ${[...velden, ...Object.values(TARIEVEN)].join(", ")} }`,
);
for (const lid of team) {
  const set = {};
  for (const [nieuw, oud] of Object.entries(TARIEVEN)) {
    if (typeof lid[nieuw] !== "number") continue;
    set[oud] = lid[nieuw];
    log(`teamlid ${lid.voornaam} (${lid._id}) ${oud}: €${lid[oud] ?? "-"} → €${lid[nieuw]}`);
  }
  tx.patch(lid._id, (patch) => (Object.keys(set).length ? patch.set(set) : patch).unset(velden));
}

const settingsIds = await client.fetch(`*[_id in ["siteSettings", "drafts.siteSettings"]]{ _id, prijzenInfo }`);
for (const s of settingsIds) {
  const info = s.prijzenInfo || {};
  const set = {};
  if (typeof info.nieuwBasishonorarium === "number") {
    set["prijzenInfo.basishonorarium"] = info.nieuwBasishonorarium;
    log(`${s._id} basishonorarium: €${info.basishonorarium ?? "-"} → €${info.nieuwBasishonorarium}`);
  }
  log(`${s._id}: clear nieuwePrijzenVanaf (${info.nieuwePrijzenVanaf ?? "-"})`);
  tx.patch(s._id, (patch) =>
    (Object.keys(set).length ? patch.set(set) : patch).unset([
      "prijzenInfo.nieuwBasishonorarium",
      "prijzenInfo.nieuwePrijzenVanaf",
    ]),
  );
}

if (!dryRun) await tx.commit();
console.log(
  `${dryRun ? "Dry run — nothing written." : "Done."} ${prijzen.length} prijzen, ${team.length} teamleden, ${settingsIds.length} site-instellingen.`,
);
