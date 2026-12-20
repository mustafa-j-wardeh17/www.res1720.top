import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { isRtl } from "@/i18n/routing";


export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "SMASHFIRE";


export const dynamic = "force-static"; // generate single time while building (not dynamic static)


const CREAM = "#F5E3CD";
const OX = "#4C0016";
const RED = "#EB1612";
const YOLK = "#FFD750";

/** The flame mark, inlined so the rasteriser needs no second request. */
const MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><circle cx="256" cy="256" r="256" fill="${CREAM}"/><g stroke="${OX}" stroke-width="21" stroke-linejoin="round" stroke-linecap="round"><path fill="${RED}" d="M262 92C274 148 306 180 328 208c20 26 28 52 26 80-4 38-36 62-74 64h-48c-38-2-70-26-74-64-3-30 8-56 26-76 6 38 30 60 54 62-24-42-16-118 24-182Z"/><rect x="132" y="320" width="248" height="66" rx="33" fill="#1B1B1B"/></g></svg>`;
const MARK_URI = `data:image/svg+xml;base64,${Buffer.from(MARK).toString("base64")}`;

export default async function OpengraphImage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.og" });
  const rtl = isRtl(locale);

  const font = (name: string) => readFile(join(process.cwd(), "assets/og", name)); // we use static files because ImageResponse don't support handling with net/font/google
  const [display, body] = await Promise.all([
    font(rtl ? "lalezar.ttf" : "modak.ttf"),
    font("baloo-800.ttf"),
  ]);

  const kicker = rtl ? t("kicker").replace(/\s*·\s*/g, " ") : t("kicker");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: rtl ? "row-reverse" : "row",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: CREAM,
          backgroundImage: `repeating-linear-gradient(45deg, rgba(249,24,20,0.09) 0 46px, rgba(0,0,0,0) 46px 92px)`,
          border: `16px solid ${OX}`,
          fontFamily: "Body",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
          }}
        >
          <div
            style={{
              display: "flex",
              background: OX,
              color: CREAM,
              borderRadius: 999,
              padding: "14px 28px",
              fontSize: 24,
              fontWeight: 800,
              // Never letter-space Arabic: it is a joined script, and the space
              // lands between letters of the same word.
              letterSpacing: rtl ? 0 : 4,
            }}
          >
            {kicker}
          </div>

          {/* The hero lockup: two display lines, red on a hard ink shadow. */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginTop: 30,
              fontFamily: "Display",
              fontSize: 148,
              lineHeight: rtl ? 1.05 : 0.84,
              color: RED,
              textShadow: `10px 11px 0 ${OX}`,
            }}
          >
            <div style={{ display: "flex" }}>{t("line1")}</div>
            <div style={{ display: "flex", color: YOLK }}>{t("line2")}</div>
          </div>

          <div
            style={{
              display: "flex",
              marginTop: 34,
              background: RED,
              color: "#FFFFFF",
              border: `6px solid ${OX}`,
              borderRadius: 999,
              padding: "16px 34px",
              fontSize: 27,
              fontWeight: 800,
              letterSpacing: rtl ? 0 : 3,
              boxShadow: `8px 9px 0 ${OX}`,
            }}
          >
            {t("cta")}
          </div>
        </div>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={MARK_URI} width={330} height={330} alt="" />
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Display", data: display, style: "normal", weight: 400 },
        { name: "Body", data: body, style: "normal", weight: 800 },
      ],
    },
  );
}
