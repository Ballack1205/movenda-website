import { BillIcon } from "@sanity/icons";
import { defineField, defineType } from "sanity";
import { EN_FIELDSET } from "./helpers";
import { verplicht } from "./regels";

// Which section of /prijzen a price appears in follows from the category alone —
// no name matching. "Kickboxing — 10 lessen" under Groepslessen lands in that
// table and in the memberships on /groepslessen, whatever the name says.
export const PRIJS_CATEGORIEEN = [
  { title: "Kinesitherapie", value: "kine" },
  { title: "Training & Coaching (Performance Centre)", value: "training" },
  { title: "Groepslessen (ook op /groepslessen)", value: "mpc-groep" },
  { title: "Screening & data", value: "screening" },
] as const;

export default defineType({
  name: "prijsitem",
  title: "Prijs",
  type: "document",
  icon: BillIcon,
  description: "Eén rij in een prijstabel. De categorie bepaalt op welke pagina de prijs staat.",
  fieldsets: [EN_FIELDSET],
  fields: [
    defineField({ name: "naam", title: "Behandeling / formule (NL)", type: "string", validation: verplicht }),
    defineField({
      name: "naamEn",
      title: "Behandeling / formule (EN)",
      type: "string",
      fieldset: "en",
      description: "Voor de Engelse site. Leeg = toont de Nederlandse naam.",
    }),
    defineField({
      name: "categorie",
      title: "Categorie (bepaalt op welke pagina en in welke tabel de prijs staat)",
      type: "string",
      options: { list: [...PRIJS_CATEGORIEEN] },
      validation: verplicht,
    }),
    defineField({ name: "bedrag", title: "Bedrag (€)", type: "number", validation: verplicht }),
    defineField({
      name: "nieuwBedrag",
      title: "Nieuw bedrag na indexatie (€)",
      type: "number",
      description:
        "Optioneel. Vanaf de datum in Site-instellingen → Prijzen → 'Nieuwe prijzen gelden vanaf' toont de website dit bedrag. Leeg = de prijs verandert niet.",
    }),
    defineField({ name: "eenheid", title: "Eenheid (bv. '30 min')", type: "string" }),
    defineField({ name: "vanaf", title: "\"Vanaf\"-prijs (kan variëren per therapeut)", type: "boolean", initialValue: true }),
    defineField({ name: "opAanvraag", title: "Prijs op aanvraag (negeert bedrag)", type: "boolean", initialValue: false }),
    defineField({
      name: "notitie",
      title: "Publieke noot (NL)",
      type: "string",
      description:
        "Kleine tekst onder de naam, bv. 'incl. opvolging' of 'HIIT, Full Body, Core'. Niet nodig: 'ex BTW' of 'enkel op afspraak' — dat staat al boven de Performance Centre-prijzen. Interne opmerkingen horen hieronder.",
    }),
    defineField({
      name: "notitieEn",
      title: "Publieke noot (EN)",
      type: "string",
      fieldset: "en",
      description: "Leeg = toont de Nederlandse noot.",
    }),
    defineField({
      name: "interneNotitie",
      title: "Interne notitie",
      type: "text",
      rows: 2,
      description: "Alleen zichtbaar in Sanity; wordt nooit naar de publieke website gestuurd.",
    }),
    defineField({ name: "volgorde", title: "Volgorde", type: "number", initialValue: 0 }),
  ],
  orderings: [
    { title: "Categorie, volgorde", name: "categorieVolgorde", by: [{ field: "categorie", direction: "asc" }, { field: "volgorde", direction: "asc" }] },
    { title: "Volgorde", name: "volgordeAsc", by: [{ field: "volgorde", direction: "asc" }] },
  ],
  preview: {
    select: { title: "naam", categorie: "categorie", bedrag: "bedrag", nieuwBedrag: "nieuwBedrag", opAanvraag: "opAanvraag" },
    prepare({ title, categorie, bedrag, nieuwBedrag, opAanvraag }) {
      const cat = PRIJS_CATEGORIEEN.find((c) => c.value === categorie)?.title.split(" — ")[0] || categorie;
      const prijs = typeof nieuwBedrag === "number" ? `€${bedrag} → €${nieuwBedrag}` : `€${bedrag}`;
      return { title, subtitle: `${cat} — ${opAanvraag ? "op aanvraag" : prijs}` };
    },
  },
});
