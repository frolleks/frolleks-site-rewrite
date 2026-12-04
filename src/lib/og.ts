import { readFile } from "node:fs/promises";
import { join } from "node:path";
import satori from "satori";
import sharp from "sharp";

const WIDTH = 1200;
const HEIGHT = 630;

// Keep in sync with src/styles/global.css
const BACKGROUND = "#0a0a0a"; // neutral-950
const FOREGROUND = "#ffffff";
const MUTED = "#d4d4d4"; // neutral-300
const ACCENT = "rgb(184, 212, 219)";

const root = process.cwd();
const fontFile = (pkg: string, file: string) =>
  readFile(join(root, "node_modules/@fontsource", pkg, "files", file));

let assets:
  | Promise<{
      fonts: Parameters<typeof satori>[1]["fonts"];
      pfp: string;
    }>
  | undefined;

const loadAssets = () =>
  (assets ??= (async () => {
    const [display, serif, serifItalic, serifBold, pfp] = await Promise.all([
      fontFile("dm-serif-display", "dm-serif-display-latin-400-normal.woff"),
      fontFile("libre-baskerville", "libre-baskerville-latin-400-normal.woff"),
      fontFile("libre-baskerville", "libre-baskerville-latin-400-italic.woff"),
      fontFile("libre-baskerville", "libre-baskerville-latin-700-normal.woff"),
      sharp(join(root, "src/assets/pfp.jpg"))
        .resize(320, 320)
        .jpeg()
        .toBuffer(),
    ]);
    return {
      fonts: [
        {
          name: "DM Serif Display",
          data: display,
          weight: 400,
          style: "normal",
        },
        {
          name: "Libre Baskerville",
          data: serif,
          weight: 400,
          style: "normal",
        },
        {
          name: "Libre Baskerville",
          data: serifItalic,
          weight: 400,
          style: "italic",
        },
        {
          name: "Libre Baskerville",
          data: serifBold,
          weight: 700,
          style: "normal",
        },
      ],
      pfp: `data:image/jpeg;base64,${pfp.toString("base64")}`,
    };
  })());

type Node = { type: string; props: Record<string, unknown> };

const h = (
  type: string,
  style: Record<string, unknown>,
  children?: unknown,
  props: Record<string, unknown> = {},
): Node => ({ type, props: { ...props, style, children } });

/**
 * Splits a Markdown line into word spans so it wraps, keeping `~text~`
 * struck through like on the site. The right margin stands in for the
 * spaces we split on; inside a struck phrase the space stays in the span so
 * the strike line runs continuously.
 */
const inline = (source: string): Node[] =>
  source
    .split(/(~~?[^~]+?~~?)/g)
    .filter(Boolean)
    .flatMap((part) => {
      const struck = /^~~?([^~]+?)~~?$/.exec(part);
      const words = (struck?.[1] ?? part).trim().split(/\s+/).filter(Boolean);
      return words.map((word, i) => {
        const last = i === words.length - 1;
        return struck
          ? h(
              "span",
              {
                textDecoration: "line-through",
                whiteSpace: "pre",
                marginRight: last ? "0.25em" : 0,
              },
              last ? word : `${word} `,
            )
          : h("span", { marginRight: "0.25em" }, word);
      });
    });

export async function renderOgImage({
  title,
  description,
}: {
  title: string;
  description: string;
}): Promise<Buffer> {
  const { fonts, pfp } = await loadAssets();

  const tree = h(
    "div",
    {
      width: WIDTH,
      height: HEIGHT,
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      padding: 72,
      backgroundColor: BACKGROUND,
      color: FOREGROUND,
      fontFamily: "Libre Baskerville",
    },
    [
      h("div", { display: "flex", justifyContent: "flex-end" }, [
        h("img", { width: 160, height: 160, objectFit: "cover" }, undefined, {
          src: pfp,
          width: 160,
          height: 160,
        }),
      ]),
      h(
        "div",
        {
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          width: "100%",
        },
        [
          h(
            "div",
            {
              display: "flex",
              backgroundColor: ACCENT,
              color: "#000",
              fontWeight: 700,
              fontSize: 28,
              padding: "2px 14px",
            },
            "blog",
          ),
          h(
            "div",
            {
              display: "flex",
              flexWrap: "wrap",
              width: "100%",
              marginTop: 28,
              fontFamily: "DM Serif Display",
              fontSize: title.length > 40 ? 68 : 84,
              lineHeight: 1.1,
            },
            inline(title),
          ),
          h(
            "div",
            {
              display: "flex",
              flexWrap: "wrap",
              width: "100%",
              marginTop: 24,
              fontStyle: "italic",
              fontSize: 30,
              lineHeight: 1.5,
              color: MUTED,
            },
            inline(description),
          ),
        ],
      ),
    ],
  );

  const svg = await satori(tree as Parameters<typeof satori>[0], {
    width: WIDTH,
    height: HEIGHT,
    fonts,
  });
  return sharp(Buffer.from(svg)).png().toBuffer();
}
