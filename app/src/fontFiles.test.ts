import { describe, expect, it } from "vitest";
import { classifyFontFiles } from "./fontFiles.ts";

describe("clasificar archivos de fuente", () => {
  it("reconoce regular, negrita, cursiva y negrita cursiva", () => {
    const guess = classifyFontFiles([
      "Alegreya-BoldItalic.ttf",
      "Alegreya-Italic.otf",
      "Alegreya-Regular.ttf",
      "Alegreya-Bold.ttf",
    ]);
    expect(guess.family).toBe("Alegreya");
    expect(guess.roles).toEqual({
      regular: "Alegreya-Regular.ttf",
      bold: "Alegreya-Bold.ttf",
      italic: "Alegreya-Italic.otf",
      boldItalic: "Alegreya-BoldItalic.ttf",
    });
    expect(guess.ambiguous).toEqual([]);
  });

  it("un solo archivo sin estilo se queda como regular", () => {
    expect(classifyFontFiles(["MyFont.otf"])).toEqual({
      family: "MyFont",
      roles: { regular: "MyFont.otf" },
      ambiguous: [],
    });
  });

  it("BoldOblique es negrita cursiva y Black queda sin clasificar", () => {
    const oblique = classifyFontFiles(["Foo-BoldOblique.otf"]);
    expect(oblique.roles.boldItalic).toBe("Foo-BoldOblique.otf");
    expect(oblique.family).toBe("Foo");
    const black = classifyFontFiles(["Unknown-Black.ttf", "Unknown-Extra.otf"]);
    expect(black.roles.regular).toBe("Unknown-Black.ttf");
    expect(black.ambiguous).toEqual(["Unknown-Extra.otf"]);
    expect(black.family).toBe("Unknown Black");
  });
});
