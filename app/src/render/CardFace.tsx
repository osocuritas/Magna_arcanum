import { useEffect, useRef, useState } from "react";
import { darken, deepGold } from "../model/color.ts";
import { ARMOR_FOOTER, CANVAS_H, CANVAS_W, CARD_TITLE_PX, CIRCLE, EQUIPMENT_LOGO_LIFT, USAGE_MARKS, WEAPON_FOOTER, ancestryTitleOffset, imagePlacement, textBodyBelowFlag, textBodyTop, usageMarksInset, zoomImage } from "../model/geometry.ts";
import { resolveCard } from "../model/resolve.ts";
import type { Card, CardImage, LibrarySnapshot, TextBox } from "../model/types.ts";
import type { ArmorFace } from "../model/armor.ts";
import type { WeaponFace } from "../model/weapon.ts";
import { FLAG_FILES, STRESS_FILE, separatorBacking } from "../pieces/catalog.ts";
import { usePieces } from "../pieces/PieceStore.tsx";
import { sanitizeSvg } from "../pieces/parseSvg.ts";
import { recolorSvg } from "../pieces/recolor.ts";
import { RunsView } from "./RunsView.tsx";
import { asZones, zoneFrom, zoneMark, type ZoneId } from "./zones.ts";

interface CardFaceProps {
  card: Card;
  library: LibrarySnapshot;
  fontFamily: string;
  imageUrl: string | null;
  interactive?: boolean;
  highlight?: ZoneId | readonly ZoneId[] | null;
  warm?: ZoneId | readonly ZoneId[] | null;
  onZoneClick?: (zone: ZoneId) => void;
  onZoneHover?: (zone: ZoneId | null) => void;
  onImageChange?: (image: CardImage) => void;
  onOverflow?: (overflow: boolean) => void;
  onFill?: (ratio: number) => void;
  onFlagStep?: (delta: number) => void;
  onReady?: () => void;
}

function flagFill(file: string, primary: string, secondary: string): string {
  return file.includes("bandera 3") ? secondary : primary;
}

function FittedLine({ box, top, color, maxPx, text, fontFamily, zone, mark = "" }: { box: TextBox; top: number; color: string; maxPx: number; text: string; fontFamily: string; zone?: ZoneId; mark?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(maxPx);
  useEffect(() => {
    const title = ref.current;
    if (!title) return;
    let next = maxPx;
    title.style.fontSize = `${next}px`;
    while (next > 8 && title.scrollWidth > title.clientWidth + 1) {
      next -= 1;
      title.style.fontSize = `${next}px`;
    }
    setSize(next);
  }, [box.w, box.h, fontFamily, maxPx, text]);
  return (
    <div
      ref={ref}
      className={["card-title", mark].filter(Boolean).join(" ")}
      data-zone={zone}
      style={{ left: box.x, top: top + box.y, width: box.w, height: box.h, color, fontSize: size }}
    >
      {text}
    </div>
  );
}

export function CardFace({ card, library, fontFamily, imageUrl, interactive = false, highlight = null, warm = null, onZoneClick, onZoneHover, onImageChange, onOverflow, onFill, onFlagStep, onReady }: CardFaceProps) {
  const { pieces, paint, ready } = usePieces();
  const resolved = resolveCard(card, library);
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const painted = useRef(false);
  const gesture = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [natural, setNatural] = useState({ w: CANVAS_W, h: CANVAS_H });
  const [urls, setUrls] = useState<Record<string, string>>({});

  const shape = resolved.separator ? pieces.get(resolved.separator.shapeFile) : undefined;
  const scale = shape ? CANVAS_W / shape.viewBox.w : 1;
  const frameH = shape ? shape.viewBox.h * scale : 0;
  const separatorTop = resolved.separatorTop;
  const showImage = !resolved.noImage && !!imageUrl;
  const clipY = separatorTop + (resolved.separator?.clip ?? 0.5) * frameH;
  const padding = library.layout.textPadding;
  const bodyTop = textBodyBelowFlag(
    textBodyTop(separatorTop, frameH, padding.top, resolved.separator?.shapeFile),
    padding.top,
    resolved.noImage,
    resolved.showFlag,
  );
  const titleOffset = ancestryTitleOffset(padding.left, resolved.separator?.shapeFile);
  const bodyFloor = resolved.weapon
    ? WEAPON_FOOTER.height + WEAPON_FOOTER.insetBottom + WEAPON_FOOTER.gap
    : resolved.armor
      ? ARMOR_FOOTER.height + ARMOR_FOOTER.insetBottom + ARMOR_FOOTER.gap
      : padding.bottom;
  const bodyHeight = Math.max(0, CANVAS_H - bodyTop - bodyFloor);
  const hotZones = asZones(highlight);
  const warmZones = asZones(warm);
  const mark = (id: ZoneId) => zoneMark(id, hotZones, warmZones);
  const equipmentLogo = library.cardTypes.find((item) => item.id === card.typeId)?.identity === "tier";
  const typeLogoBox = equipmentLogo ? { ...library.layout.logo2, y: library.layout.logo2.y - EQUIPMENT_LOGO_LIFT } : library.layout.logo2;
  const gold = library.settings.gold;
  const primary = resolved.primary ?? gold;
  const secondary = resolved.secondary ?? darken(gold, library.settings.darken);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const jobs: Array<Promise<[string, string | null]>> = [];
    const request = (file: string, mode: "keep" | "fill" | "gradient", fill: string, borderPx: number, crop = false) => {
      jobs.push(
        paint(file, { mode, fill, secondary, borderPx, gold }, crop).then((url) => [file, url]),
      );
    };
    if (resolved.separator) {
      request(resolved.separator.shapeFile, "keep", gold, 0);
      const backing = separatorBacking(resolved.separator.shapeFile);
      if (backing) request(backing, "keep", "#ffffff", 0);
    }
    if (resolved.separator?.plateFile) {
      request(resolved.separator.plateFile, resolved.primary ? "gradient" : "keep", primary, 0);
    }
    if (resolved.showFlag) {
      for (const file of FLAG_FILES) request(file, "fill", flagFill(file, primary, secondary), library.settings.borderPx);
    }
    if (resolved.showCost) request(STRESS_FILE, "fill", resolved.textColor, 0, true);
    void Promise.all(jobs).then((entries) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const [file, url] of entries) if (url) next[file] = url;
      painted.current = true;
      setUrls(next);
    });
    return () => {
      cancelled = true;
      painted.current = false;
    };
  }, [gold, library.settings.borderPx, paint, primary, ready, resolved.plateText, resolved.primary, resolved.secondary, resolved.separator, resolved.showCost, resolved.showFlag, resolved.textColor, secondary]);

  useEffect(() => {
    if (!painted.current) return;
    painted.current = false;
    onReadyRef.current?.();
  }, [urls]);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    onOverflow?.(body.scrollHeight > body.clientHeight + 1);
    const blocks = [...body.querySelectorAll<HTMLElement>(".card-block")];
    const last = blocks.at(-1) ?? body.querySelector<HTMLElement>(".card-heading");
    const ratio = !body.clientHeight || !last ? 0 : (last.offsetTop + last.offsetHeight) / body.clientHeight;
    onFill?.(ratio);
  }, [bodyHeight, card.blocks, card.bodyFontSize, card.name, fontFamily, onFill, onOverflow]);

  useEffect(() => {
    const node = rootRef.current;
    if (!node || !interactive || !onImageChange) return;
    const onWheel = (event: WheelEvent) => {
      if (zoneFrom(event.target) === "flag" && onFlagStep) {
        event.preventDefault();
        onFlagStep(event.deltaY < 0 ? 1 : -1);
        return;
      }
      if (!showImage) return;
      event.preventDefault();
      const rect = node.getBoundingClientRect();
      const css = rect.width / CANVAS_W || 1;
      const px = (event.clientX - rect.left) / css;
      const py = (event.clientY - rect.top) / css;
      const next = zoomImage(natural.w, natural.h, card.image, event.deltaY < 0 ? 1.08 : 0.92, px, py);
      onImageChange({ ...card.image, ...next });
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [card.image, interactive, natural.h, natural.w, onFlagStep, onImageChange, showImage]);

  const placedImage = imageUrl
    ? imagePlacement(natural.w, natural.h, card.image.scale, card.image.offsetX, card.image.offsetY)
    : null;
  const innerRadius = Math.max(0, CIRCLE.r - library.settings.borderPx * 2);
  const backingFile = resolved.separator ? separatorBacking(resolved.separator.shapeFile) : null;
  const backing = backingFile ? pieces.get(backingFile) : undefined;
  const backingUrl = backingFile ? urls[backingFile] : undefined;
  const backingScale = backing ? CANVAS_W / backing.viewBox.w : 1;
  const backingPlace = backing?.image
    ? {
        left: backing.image.x * backingScale,
        top: separatorTop + backing.image.y * backingScale,
        width: backing.image.w * backingScale,
        height: backing.image.h * backingScale,
      }
    : null;
  const shapeUrl = resolved.separator ? urls[resolved.separator.shapeFile] : undefined;
  const plateUrl = resolved.separator?.plateFile ? urls[resolved.separator.plateFile] : undefined;
  const shapePlace = shape?.image
    ? {
        left: shape.image.x * scale,
        top: separatorTop + shape.image.y * scale,
        width: shape.image.w * scale,
        height: shape.image.h * scale,
      }
    : null;
  const plate = resolved.separator?.plateFile ? pieces.get(resolved.separator.plateFile) : undefined;
  const plateScale = plate ? CANVAS_W / plate.viewBox.w : 1;
  const platePlace = plate?.image
    ? {
        left: plate.image.x * plateScale,
        top: separatorTop + plate.image.y * plateScale,
        width: plate.image.w * plateScale,
        height: plate.image.h * plateScale,
      }
    : null;

  return (
    <div
      ref={rootRef}
      className={interactive ? "card-face is-interactive" : "card-face"}
      data-card-face
      style={{ fontFamily, fontSynthesis: "weight style" }}
      onPointerDown={(event) => {
        if (!interactive) return;
        gesture.current = { x: event.clientX, y: event.clientY, moved: false };
        const onMarks = event.target instanceof Element && !!event.target.closest("[data-zone='marks']");
        if (showImage && onImageChange && !onMarks) event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const current = gesture.current;
        if (!interactive || !current || (!current.moved && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 4)) {
          if (interactive) onZoneHover?.(zoneFrom(event.target));
          if (!interactive || !current) return;
          if (!current.moved) return;
        }
        current.moved = true;
        event.currentTarget.classList.add("is-dragging");
        if (!onImageChange || !showImage || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const css = rect.width / CANVAS_W || 1;
        onImageChange({
          ...card.image,
          offsetX: card.image.offsetX + event.movementX / css,
          offsetY: card.image.offsetY + event.movementY / css,
        });
      }}
      onPointerLeave={() => onZoneHover?.(null)}
      onPointerUp={(event) => {
        const current = gesture.current;
        gesture.current = null;
        event.currentTarget.classList.remove("is-dragging");
        if (!interactive || !current || current.moved || !onZoneClick) return;
        const zone = zoneFrom(event.target);
        if (zone) onZoneClick(zone);
      }}
    >
      {!resolved.noImage && (
        <div className={["card-photo", mark("image")].filter(Boolean).join(" ")} data-zone="image" style={{ height: Math.max(0, clipY) }}>
          {placedImage && imageUrl && (
            <img
              src={imageUrl}
              alt=""
              draggable={false}
              style={{ left: placedImage.left, top: placedImage.top, width: placedImage.width, height: placedImage.height }}
              onLoad={(event) => {
                setNatural({ w: event.currentTarget.naturalWidth, h: event.currentTarget.naturalHeight });
              }}
            />
          )}
        </div>
      )}
      {backingUrl && backingPlace && <img className="piece" src={backingUrl} alt="" style={backingPlace} />}
      {shapeUrl && shapePlace && <img className={["piece", mark("separator")].filter(Boolean).join(" ")} data-zone="separator" src={shapeUrl} alt="" style={shapePlace} />}
      {plateUrl && platePlace && <img className="piece" src={plateUrl} alt="" style={platePlace} />}
      {resolved.separator && (
        <FittedLine
          box={resolved.separator.textBox}
          top={separatorTop}
          color={resolved.textColor}
          maxPx={library.layout.titleMaxPx}
          text={resolved.plateText}
          fontFamily={fontFamily}
          zone="plate"
          mark={mark("plate")}
        />
      )}
      {resolved.separator?.secondText && (
        <FittedLine
          box={resolved.separator.secondText.box}
          top={separatorTop}
          color={resolved.textColor}
          maxPx={library.layout.titleMaxPx}
          text={resolved.secondPlateText}
          fontFamily={fontFamily}
          zone="secondText"
          mark={mark("secondText")}
        />
      )}
      <div
        ref={bodyRef}
        className="card-body"
        style={{
          left: padding.left,
          top: bodyTop,
          width: CANVAS_W - padding.left - padding.right - (resolved.showUsageMarks ? usageMarksInset(padding.right) : 0),
          height: bodyHeight,
          fontSize: card.bodyFontSize,
        }}
      >
        {card.name.trim() && (
          <div
            className={["card-heading", mark("heading")].filter(Boolean).join(" ")}
            data-zone="heading"
            style={{ fontSize: CARD_TITLE_PX, ...(titleOffset === null ? {} : { marginLeft: titleOffset, textAlign: "left" }) }}
          >
            {card.name}
          </div>
        )}
        {card.blocks.map((block, index) =>
          block.type === "feature" ? (
            <div className={["card-block", mark(`block-${index}`)].filter(Boolean).join(" ")} data-zone={`block-${index}`} key={index}>
              {block.title && <div className="feature-name">{block.title}</div>}
              <RunsView runs={block.body} />
            </div>
          ) : (
            <ul className={["card-block", mark(`block-${index}`)].filter(Boolean).join(" ")} data-zone={`block-${index}`} key={index}>
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>
                  <RunsView runs={item} />
                </li>
              ))}
            </ul>
          ),
        )}
      </div>
      {resolved.showFlag &&
        FLAG_FILES.map((file) => {
          const piece = pieces.get(file);
          const url = urls[file];
          if (!piece?.image || !url) return null;
          const pieceScale = CANVAS_W / piece.viewBox.w;
          return (
            <img
              key={file}
              className={["piece", mark("flag")].filter(Boolean).join(" ")}
              data-zone="flag"
              src={url}
              alt=""
              style={{
                left: piece.image.x * pieceScale,
                top: piece.image.y * pieceScale,
                width: piece.image.w * pieceScale,
                height: piece.image.h * pieceScale,
              }}
            />
          );
        })}
      {resolved.showFlag && resolved.bannerNumber !== null && (
        <FitSlot box={library.layout.logo1} color={resolved.textColor} text={String(resolved.bannerNumber)} mark={mark("flag")} />
      )}
      {resolved.showFlag && resolved.topLogo && <LogoSlot box={library.layout.logo1} markup={pieces.get(resolved.topLogo)?.text ?? ""} color={resolved.textColor} mark={mark("flag")} />}
      {resolved.showFlag && resolved.bottomLogo && (
        <LogoSlot box={typeLogoBox} markup={pieces.get(resolved.bottomLogo)?.text ?? ""} color={resolved.textColor} mark={mark("flag")} />
      )}
      {resolved.showCost && (
        <svg className="layer" viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}>
          <circle cx={CIRCLE.cx} cy={CIRCLE.cy} r={CIRCLE.r} fill={gold} />
          {library.settings.borderPx > 0 && (
            <circle cx={CIRCLE.cx} cy={CIRCLE.cy} r={CIRCLE.r - library.settings.borderPx} fill={secondary} />
          )}
          <circle cx={CIRCLE.cx} cy={CIRCLE.cy} r={innerRadius} fill={primary} />
        </svg>
      )}
      {resolved.showCost && resolved.stressCost !== null && (
        <div
          className="cost-mark"
          style={{
            left: CIRCLE.cx - innerRadius,
            top: CIRCLE.cy - innerRadius,
            width: innerRadius * 2,
            height: innerRadius * 2,
            color: resolved.textColor,
            fontSize: library.layout.costNumberPx,
          }}
        >
          <span>{resolved.stressCost}</span>
          {urls[STRESS_FILE] && <img src={urls[STRESS_FILE]} alt="" style={{ height: library.layout.costNumberPx * 0.85 }} />}
        </div>
      )}
      {interactive && resolved.showCost && (
        <div
          data-zone="cost"
          className={["zone-hit", mark("cost")].filter(Boolean).join(" ")}
          style={{ left: CIRCLE.cx - CIRCLE.r, top: CIRCLE.cy - CIRCLE.r, width: CIRCLE.r * 2, height: CIRCLE.r * 2 }}
        />
      )}
      {resolved.showUsageMarks && (
        <UsageColumn count={resolved.usageMarks} top={bodyTop} bottom={CANVAS_H - bodyFloor} gold={gold} mark={mark("marks")} />
      )}
      <svg className={["layer border-layer", mark("border")].filter(Boolean).join(" ")} data-zone="border" viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}>
        <rect x="2.5" y="2.5" width={CANVAS_W - 5} height={CANVAS_H - 5} rx="37.5" ry="37.5" fill="none" stroke={gold} strokeWidth="5" />
        {interactive && <rect className="border-hit" x="8" y="8" width={CANVAS_W - 16} height={CANVAS_H - 16} rx="32" ry="32" fill="none" stroke="transparent" strokeWidth="22" />}
      </svg>
      {resolved.weapon && <WeaponStrip weapon={resolved.weapon} gold={gold} mark={mark("weapon")} />}
      {resolved.armor && <ArmorStrip armor={resolved.armor} gold={gold} mark={mark("armor")} />}
    </div>
  );
}

function WeaponStrip({ weapon, gold, mark }: { weapon: WeaponFace; gold: string; mark: string }) {
  const cells = [
    ["Característica", weapon.trait],
    ["Rango", weapon.range],
    ["Daño", weapon.damage],
    ["Agarre", weapon.grip],
  ];
  return (
    <div
      className={["weapon-strip", mark].filter(Boolean).join(" ")}
      data-zone="weapon"
      style={{
        left: WEAPON_FOOTER.insetX,
        right: WEAPON_FOOTER.insetX,
        bottom: WEAPON_FOOTER.insetBottom,
        height: WEAPON_FOOTER.height,
        borderColor: gold,
      }}
    >
      {cells.map(([label, value]) => (
        <div className="weapon-cell" key={label}>
          <span className="weapon-label">{label}</span>
          <span className="weapon-value">{value}</span>
        </div>
      ))}
    </div>
  );
}

function ArmorStrip({ armor, gold, mark }: { armor: ArmorFace; gold: string; mark: string }) {
  const cells = [
    ["label", "1 herida"],
    ["value", String(armor.minor)],
    ["label", "2 heridas"],
    ["value", String(armor.major)],
    ["label", "3 heridas"],
  ] as const;
  return (
    <div
      className={["armor-strip", mark].filter(Boolean).join(" ")}
      data-zone="armor"
      style={{
        left: ARMOR_FOOTER.insetX,
        right: ARMOR_FOOTER.insetX,
        bottom: ARMOR_FOOTER.insetBottom,
        height: ARMOR_FOOTER.height,
        borderColor: gold,
      }}
    >
      {cells.map(([kind, text], index) => (
        <div className={kind === "value" ? "armor-value" : "armor-label"} key={index}>
          {text}
        </div>
      ))}
    </div>
  );
}

function diamondPoints(cx: number, cy: number, radius: number): string {
  return `${cx},${cy - radius} ${cx + radius},${cy} ${cx},${cy + radius} ${cx - radius},${cy}`;
}

function UsageColumn({ count, top, bottom, gold, mark }: { count: number; top: number; bottom: number; gold: string; mark: string }) {
  if (count <= 0) return null;
  const size = USAGE_MARKS.size;
  const room = Math.max(size, bottom - top);
  const gap = count <= 1 ? 0 : Math.min(USAGE_MARKS.gap, Math.max(0, (room - count * size) / (count - 1)));
  const step = size + gap;
  const height = count * size + (count - 1) * gap;
  const outer = size / 2 - 1;
  const core = outer - 6;
  const ink = deepGold(gold);
  return (
    <div
      className={["usage-marks", mark].filter(Boolean).join(" ")}
      data-zone="marks"
      style={{ left: CANVAS_W - USAGE_MARKS.right - size, top, width: size, height }}
    >
      <svg viewBox={`0 0 ${size} ${height}`} width={size} height={height} aria-hidden="true">
        {Array.from({ length: count }, (_, index) => {
          const cx = size / 2;
          const cy = size / 2 + index * step;
          return (
            <g key={index}>
              <polygon points={diamondPoints(cx, cy, outer)} fill={ink} />
              <polygon points={diamondPoints(cx, cy, core)} fill="#ffffff" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function slotStyle(box: { x: number; y: number; w: number; h: number }): { left: number; top: number; width: number; height: number } {
  return { left: box.x, top: box.y, width: box.w, height: box.h };
}

function FitSlot({ box, color, text, mark = "" }: { box: { x: number; y: number; w: number; h: number }; color: string; text: string; mark?: string }) {
  return (
    <div className={["fit-slot", mark].filter(Boolean).join(" ")} data-zone="flag" style={{ ...slotStyle(box), color, fontSize: Math.round(Math.min(box.w, box.h) * 0.72) }}>
      {text}
    </div>
  );
}

function LogoSlot({ box, markup, color, mark = "" }: { box: { x: number; y: number; w: number; h: number }; markup: string; color: string; mark?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) recolorSvg(ref.current, color);
  }, [color, markup]);
  return <div ref={ref} className={["logo-slot", mark].filter(Boolean).join(" ")} data-zone="flag" style={slotStyle(box)} dangerouslySetInnerHTML={{ __html: sanitizeSvg(markup) }} />;
}
