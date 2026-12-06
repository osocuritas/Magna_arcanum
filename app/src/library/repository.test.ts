import { describe, expect, it } from "vitest";
import { ARMOR_SEED, EQUIPMENT_SEED, SEED_IDS, seedEquipment } from "../model/seed.ts";
import { createMemoryClient, type LibraryClient } from "./memory.ts";
import { loadLibrary } from "./repository.ts";

const EQUIPMENT_NAMES = ["Arma", "Armadura", "Consumible", "Objeto"];

function oldType(partial: Record<string, unknown> = {}) {
  return {
    id: "viejo",
    name: "Viejo",
    separatorId: "sep",
    identity: "none",
    showFlag: false,
    showCost: false,
    textMode: "inherit",
    fixedText: "",
    ...partial,
  };
}

function oldCard(partial: Record<string, unknown> = {}) {
  return {
    id: "c1",
    name: "Poción",
    folderId: null,
    typeId: "viejo",
    domainId: null,
    classId: null,
    bannerNumber: null,
    stressCost: null,
    separatorTop: 10,
    bodyFontSize: 26,
    secondText: "",
    image: { file: null, scale: 1, offsetX: 0, offsetY: 0 },
    blocks: [],
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

describe("semilla de equipo", () => {
  it("la añade a una biblioteca ya creada y no la repone si se borra", async () => {
    const client = createMemoryClient();
    await client.writeText("card-types/viejo.json", JSON.stringify(oldType({ headerTop: 500 })));
    await client.writeText("cards/c1.json", JSON.stringify(oldCard({ usageMarks: 12 })));
    await client.writeText("cards/c2.json", JSON.stringify(oldCard({ id: "c2", name: "Hoja" })));

    const first = await loadLibrary(client);
    expect(first.snapshot.cardTypes.map((type) => type.name).sort()).toEqual(["Arma", "Armadura", "Consumible", "Objeto", "Viejo"]);
    expect(first.snapshot.cardTypes.find((type) => type.id === "viejo")).toMatchObject({
      noImage: false,
      headerTop: 200,
      usageMarks: false,
    });
    expect(first.snapshot.cardTypes.find((type) => type.name === "Consumible")?.usageMarks).toBe(true);
    expect(first.snapshot.cardTypes.find((type) => type.name === "Arma")?.noImage).toBe(true);
    expect(first.snapshot.cardTypes.find((type) => type.name === "Arma")?.profile).toBe("weapon");
    expect(first.snapshot.cardTypes.find((type) => type.id === "viejo")?.profile).toBe("none");
    expect(first.snapshot.cards.find((card) => card.id === "c1")?.weapon).toBeNull();
    expect(first.snapshot.cards.find((card) => card.id === "c1")?.armor).toBeNull();
    expect(first.snapshot.cardTypes.find((type) => type.name === "Armadura")?.profile).toBe("armor");
    expect(first.snapshot.cardTypes.find((type) => type.name === "Armadura")?.usageMarks).toBe(true);
    expect(first.snapshot.separators.some((item) => item.id === SEED_IDS.sepEquipment)).toBe(true);
    expect(first.snapshot.cards.find((card) => card.id === "c1")?.usageMarks).toBe(10);
    expect(first.snapshot.cards.find((card) => card.id === "c2")?.usageMarks).toBe(0);
    expect(await client.readText("seeds.json")).toContain(EQUIPMENT_SEED);

    await client.remove(`card-types/${SEED_IDS.typeConsumable}.json`);
    const second = await loadLibrary(client);
    expect(second.snapshot.cardTypes.some((type) => type.id === SEED_IDS.typeConsumable)).toBe(false);
    expect(second.snapshot.cardTypes.filter((type) => type.name === "Arma")).toHaveLength(1);
  });

  it("actualiza la armadura sembrada que aún no tiene límites", async () => {
    const client = createMemoryClient();
    await client.writeText("card-types/viejo.json", JSON.stringify(oldType()));
    await client.writeText("seeds.json", JSON.stringify({ applied: [EQUIPMENT_SEED] }));
    const stored = seedEquipment().types.find((type) => type.id === SEED_IDS.typeArmor);
    await client.writeText(`card-types/${SEED_IDS.typeArmor}.json`, JSON.stringify({ ...stored, profile: "none", usageMarks: false }));

    const loaded = await loadLibrary(client);
    const armor = loaded.snapshot.cardTypes.find((type) => type.id === SEED_IDS.typeArmor);
    expect(armor?.profile).toBe("armor");
    expect(armor?.usageMarks).toBe(true);
    expect(await client.readText("seeds.json")).toContain(ARMOR_SEED);

    await client.remove(`card-types/${SEED_IDS.typeArmor}.json`);
    const second = await loadLibrary(client);
    expect(second.snapshot.cardTypes.some((type) => type.id === SEED_IDS.typeArmor)).toBe(false);
  });

  it("carga una biblioteca precargada sin leer cada fichero", async () => {
    const files: Record<string, string> = {
      "card-types/viejo.json": JSON.stringify(oldType()),
    };
    let directReads = 0;
    const client: LibraryClient = {
      async preload() {
        return { texts: { ...files }, keys: Object.keys(files) };
      },
      async readText() {
        directReads += 1;
        return null;
      },
      async list() {
        directReads += 1;
        return [];
      },
      async readBytes() {
        return null;
      },
      async writeText(rel, content) {
        files[rel] = content;
      },
      async writeBytes() {},
      async remove(rel) {
        delete files[rel];
      },
    };

    const loaded = await loadLibrary(client);
    expect(directReads).toBe(0);
    expect(loaded.snapshot.cardTypes.map((type) => type.name).sort()).toEqual(["Arma", "Armadura", "Consumible", "Objeto", "Viejo"]);
    expect(files["seeds.json"]).toContain(EQUIPMENT_SEED);
  });

  it("no duplica un tipo que ya se llama Arma", async () => {
    const client = createMemoryClient();
    await client.writeText("card-types/propia.json", JSON.stringify(oldType({ id: "propia", name: "Arma" })));
    const loaded = await loadLibrary(client);
    const armas = loaded.snapshot.cardTypes.filter((type) => type.name === "Arma");
    expect(armas).toHaveLength(1);
    expect(armas[0]?.id).toBe("propia");
    expect(armas[0]?.profile).toBe("weapon");
    expect(loaded.snapshot.cardTypes.some((type) => type.id === SEED_IDS.typeConsumable)).toBe(true);
    expect(loaded.snapshot.cardTypes.some((type) => type.id === SEED_IDS.typeWeapon)).toBe(false);
  });

  it("marca la semilla en una biblioteca nueva sin duplicar", async () => {
    const client = createMemoryClient();
    const first = await loadLibrary(client);
    expect(first.snapshot.cardTypes.filter((type) => EQUIPMENT_NAMES.includes(type.name))).toHaveLength(4);
    expect(first.snapshot.cardTypes.filter((type) => type.name === "Arma")).toHaveLength(1);
    await client.remove(`card-types/${SEED_IDS.typeItem}.json`);
    const second = await loadLibrary(client);
    expect(second.snapshot.cardTypes.some((type) => type.id === SEED_IDS.typeItem)).toBe(false);
    expect(second.snapshot.cardTypes.filter((type) => type.name === "Arma")).toHaveLength(1);
  });
});
