function jsonResponse(body, status = 200, requestId = "") {
  const headers = {
    "Content-Type": "application/json; charset=utf-8"
  };

  if (requestId) {
    headers["X-Request-ID"] = requestId;
  }

  return new Response(JSON.stringify(body), {
    status,
    headers
  });
}

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function normalizeText(value = "") {
  return String(value)
    .replace(/\r/g, "")
    .trim();
}

/* Avsenderen må ligge på et domene som er godkjent i Resend. Det finnes ingen
   innboks bak den, så svar fra kunden går til kontaktadressen. */
const SENDER = "Crêpe de la Crêpe <booking@crepedelacrepe.no>";
const CONTACT_EMAIL = "Crepedelacrepes@gmail.com";

function normalizeHeaderValue(value = "") {
  return String(value)
    .replace(/[\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function clamp(value, maxLength) {
  return normalizeText(value).slice(0, maxLength);
}

function pickFirst(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return value;
    }
  }
  return "";
}

function normalizePhoneForValidation(phone = "") {
  return String(phone).replace(/[^\d+]/g, "");
}

function normalizeSetup(value = "") {
  const raw = normalizeText(value).toLowerCase();

  if (!raw) return "";
  if (raw === "wagon" || raw === "crepe de la crepe wagon") return "Wagon";
  if (raw === "stand" || raw === "crepe de la crepe stand") return "Stand";
  if (
    raw === "pop-up" ||
    raw === "popup" ||
    raw === "pop up" ||
    raw === "crepe de la crepe pop-up" ||
    raw === "crepe de la crepe popup"
  ) {
    return "Pop-Up";
  }
  if (raw === "catering") return "Catering";
  if (raw === "vet ikke ennå" || raw === "vet ikke enda") return "Vet ikke ennå";

  return "";
}

function normalizeEventType(value = "") {
  const raw = normalizeText(value).toLowerCase();

  if (!raw) return "";
  if (raw === "festival" || raw === "festivaler") return "Festival";
  if (raw === "firmaarrangement" || raw === "firmaarrangementer") return "Firmaarrangement";
  if (raw === "bryllup") return "Bryllup";
  if (raw === "konfirmasjon") return "Konfirmasjon";
  if (raw === "privat arrangement" || raw === "private arrangementer") return "Privat arrangement";

  return "";
}

const MESSAGE_MAX_LENGTH = 1200;
const MESSAGE_MAX_LINKS = 2;

/* Tidsfelle: et menneske bruker mer enn fire sekunder på seks steg. */
const FORM_MIN_FILL_MS = 4000;
const FORM_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/* Klienten sender tidspunktet skjemaet ble åpnet. Alt som ikke er en
   troverdig, fersk måling slipper gjennom — feltet skal fange roboter,
   aldri en ekte kunde med feilstilt klokke eller en blokkert verdi. */
function isSuspiciouslyFast(openedAt) {
  const opened = Number(openedAt);

  if (!Number.isFinite(opened) || opened <= 0) return false;

  const elapsed = Date.now() - opened;

  if (!Number.isFinite(elapsed)) return false;
  if (elapsed < 0) return false;
  if (elapsed > FORM_MAX_AGE_MS) return false;

  return elapsed < FORM_MIN_FILL_MS;
}

function isValidEmail(email = "") {
  const normalized = String(email).trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(normalized) && normalized.length <= 150;
}

/* Teller lenker i en tekst. Én treff per lenke: «https://www.x.no» matcher
   på protokollen og sluker resten, så den telles som én og ikke to. */
function countLinks(value = "") {
  const matches = String(value).match(/(?:https?:\/\/|www\.)\S*/gi);
  return matches ? matches.length : 0;
}

/* Samme tegn gjentatt minst «runLength» ganger på rad. */
function hasCharacterRun(value = "", runLength = 5) {
  const pattern = new RegExp(`(.)\\1{${runLength - 1},}`, "u");
  return pattern.test(String(value));
}

/* Navn er vide av natur: titler, initialer, «&», og alfabeter langt utenfor
   det latinske. Derfor ingen liste over tillatte tegn — vi krever bare at
   det finnes ekte bokstaver, og avviser det som åpenbart ikke er et navn.
   Reglene her må være identiske med dem i book-oss.html (validateStep). */
function isValidName(name = "") {
  const trimmed = String(name).trim();

  if (trimmed.length < 2 || trimmed.length > 80) return false;

  /* Minst to bokstaver i et hvilket som helst alfabet. Stopper «12» og «--». */
  const letters = trimmed.match(/\p{L}/gu);
  if (!letters || letters.length < 2) return false;

  if (/http|www\./i.test(trimmed)) return false;
  if (hasCharacterRun(trimmed, 5)) return false;

  return true;
}

function isValidPhone(phone = "") {
  const normalized = normalizePhoneForValidation(phone);
  return /^\+\d{6,17}$/.test(normalized);
}

function isValidGuests(value = "") {
  if (!/^\d{1,6}$/.test(value)) return false;

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 999999;
}

function isValidLocation(value = "") {
  const trimmed = normalizeText(value);
  return trimmed.length >= 2 && trimmed.length <= 120;
}

function parseRealDate(value = "") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

function isPastDateString(value = "") {
  const date = parseRealDate(value);
  if (!date) return true;

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  return date.getTime() < todayUtc;
}

function isValidDateInput(value = "") {
  const normalized = normalizeText(value);
  if (!normalized) return false;

  const singleDatePattern = /^\d{4}-\d{2}-\d{2}$/;
  const rangePatternDash = /^(\d{4}-\d{2}-\d{2}) - (\d{4}-\d{2}-\d{2})$/;
  const rangePatternTil = /^(\d{4}-\d{2}-\d{2}) til (\d{4}-\d{2}-\d{2})$/i;

  if (singleDatePattern.test(normalized)) {
    const date = parseRealDate(normalized);
    if (!date) return false;
    if (isPastDateString(normalized)) return false;
    return true;
  }

  const rangeMatch = normalized.match(rangePatternDash) || normalized.match(rangePatternTil);
  if (!rangeMatch) return false;

  const from = rangeMatch[1];
  const to = rangeMatch[2];

  const fromDate = parseRealDate(from);
  const toDate = parseRealDate(to);

  if (!fromDate || !toDate) return false;
  if (to < from) return false;
  if (isPastDateString(from) || isPastDateString(to)) return false;

  return true;
}

/* Meldingen er valgfri og fri tekst. Vi stopper bare det som er åpenbart
   maskingenerert: for langt, spekket med lenker, eller ren gjentakelse.
   Ord som «test» eller en enkelt lenke til lokalet er helt legitimt.
   Reglene her må være identiske med dem i book-oss.html (validateStep). */
function looksLikeSpamMessage(message = "") {
  if (!message) return false;

  const text = String(message).trim();
  if (!text) return false;

  if (text.length > MESSAGE_MAX_LENGTH) return true;
  if (countLinks(text) > MESSAGE_MAX_LINKS) return true;
  if (/([a-zæøåà-öø-ÿ])\1{5,}/i.test(text)) return true;

  /* Samme tekstbit limt inn om og om igjen. */
  const repeatedChunkPattern = /(.{12,40}?)\1{2,}/i;
  if (repeatedChunkPattern.test(text.replace(/\s+/g, " "))) return true;

  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length >= 20) {
    const uniqueRatio = new Set(words).size / words.length;
    if (uniqueRatio < 0.35) return true;
  }

  return false;
}

function parseAllowedOrigins(raw = "") {
  if (!raw || typeof raw !== "string") return [];

  const origins = raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const unique = new Set();

  for (const origin of origins) {
    let parsed;

    try {
      parsed = new URL(origin);
    } catch {
      continue;
    }

    if (!parsed.protocol || !parsed.host) continue;
    if (parsed.username || parsed.password) continue;
    if (parsed.pathname !== "/" || parsed.search || parsed.hash) continue;

    unique.add(parsed.origin);
  }

  return Array.from(unique);
}

const DEFAULT_ALLOWED_ORIGINS = [
  "https://crepedelacrepe.no",
  "https://www.crepedelacrepe.no",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173"
];

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
// NOTE: In-memory limiter only. This is not a durable distributed production rate limiter.
const rateLimitStore = new Map();

function isRateLimited(ip = "") {
  const now = Date.now();

  for (const [storedIp, entry] of rateLimitStore.entries()) {
    if (!entry || now - entry.windowStart >= RATE_LIMIT_WINDOW_MS) {
      rateLimitStore.delete(storedIp);
    }
  }

  const key = ip || "unknown";
  const current = rateLimitStore.get(key);

  if (!current) {
    rateLimitStore.set(key, { count: 1, windowStart: now });
    return false;
  }

  if (now - current.windowStart >= RATE_LIMIT_WINDOW_MS) {
    rateLimitStore.set(key, { count: 1, windowStart: now });
    return false;
  }

  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    return true;
  }

  current.count += 1;
  rateLimitStore.set(key, current);
  return false;
}

function getClientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }

  return (
    request.headers.get("x-real-ip") ||
    request.headers.get("x-vercel-forwarded-for") ||
    request.headers.get("cf-connecting-ip") ||
    ""
  ).trim();
}

function logEvent(level, event, requestId, details = {}) {
  const payload = {
    level,
    event,
    requestId,
    ...details
  };

  if (level === "error") {
    console.error(JSON.stringify(payload));
  } else {
    console.warn(JSON.stringify(payload));
  }
}

export default {
  async fetch(request) {
    const requestId = crypto.randomUUID();
    const ip = getClientIp(request);

    if (request.method !== "POST") {
      return jsonResponse({ ok: false, error: "Method not allowed" }, 405, requestId);
    }

    try {
      const contentLength = Number(request.headers.get("content-length") || "0");
      if (Number.isFinite(contentLength) && contentLength > 20000) {
        return jsonResponse({ ok: false, error: "Forespørselen er for stor." }, 413, requestId);
      }

      const contentType = request.headers.get("content-type") || "";
      if (!contentType.toLowerCase().includes("application/json")) {
        logEvent("warn", "validation_failed", requestId, { reason: "invalid_content_type" });
        return jsonResponse({ ok: false, error: "Ugyldig innholdstype." }, 400, requestId);
      }

      const envAllowedOrigins = parseAllowedOrigins(process.env.ALLOWED_ORIGINS || "");
      const allowedOrigins = Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...envAllowedOrigins]));
      if (allowedOrigins.length === 0) {
        logEvent("error", "unexpected_failure", requestId, { reason: "missing_allowed_origins" });
        return jsonResponse({
          ok: false,
          error: "Noe gikk galt. Prøv igjen senere."
        }, 500, requestId);
      }

      const origin = request.headers.get("origin") || "";
      if (!origin) {
        logEvent("warn", "origin_failed", requestId, { reason: "origin_missing" });
        return jsonResponse({ ok: false, error: "Ugyldig origin." }, 403, requestId);
      }

      let originValue = "";
      try {
        const originUrl = new URL(origin);
        originValue = originUrl.origin;
      } catch {
        logEvent("warn", "origin_failed", requestId, { reason: "origin_malformed" });
        return jsonResponse({ ok: false, error: "Ugyldig origin." }, 403, requestId);
      }

      if (!allowedOrigins.includes(originValue)) {
        logEvent("warn", "origin_failed", requestId, { reason: "origin_not_allowed", origin: originValue });
        return jsonResponse({ ok: false, error: "Ugyldig origin." }, 403, requestId);
      }

      const secFetchSite = (request.headers.get("sec-fetch-site") || "").toLowerCase();
      if (secFetchSite === "cross-site") {
        logEvent("warn", "origin_failed", requestId, { reason: "cross_site_request" });
        return jsonResponse({ ok: false, error: "Ugyldig forespørsel." }, 403, requestId);
      }

      let data = {};
      try {
        data = await request.json();
      } catch {
        logEvent("warn", "validation_failed", requestId, { reason: "invalid_json" });
        return jsonResponse({ ok: false, error: "Ugyldig JSON-data." }, 400, requestId);
      }

      const honeypot = clamp(
        pickFirst(data.website, data.companyWebsite),
        200
      );

      if (honeypot) {
        return jsonResponse({ ok: true }, 200, requestId);
      }

      /* Samme stille avvisning som honeypot: roboten får «ok» og går
         videre i stedet for å justere seg og prøve på nytt. */
      if (isSuspiciouslyFast(pickFirst(data.formOpenedAt, data.openedAt))) {
        logEvent("warn", "timing_trap", requestId, { ip: ip || "unknown" });
        return jsonResponse({ ok: true }, 200, requestId);
      }

      if (isRateLimited(ip)) {
        logEvent("warn", "rate_limit", requestId, { ip: ip || "unknown" });
        return jsonResponse({
          ok: false,
          error: "For mange forespørsler. Prøv igjen senere."
        }, 429, requestId);
      }

      const navn = clamp(pickFirst(data.name, data.navn), 80);
      const firma = clamp(pickFirst(data.company, data.firma), 120);
      const epost = clamp(pickFirst(data.email, data.epost), 150).toLowerCase();
      const telefonRaw = clamp(pickFirst(data.phone, data.telefon), 30);
      const telefon = normalizeText(telefonRaw);
      const setup = normalizeSetup(clamp(pickFirst(data.setup, data.oppsett), 40));
      const type = normalizeEventType(clamp(data.type || "", 60));
      const dato = clamp(pickFirst(data.date, data.dato), 80);
      const sted = clamp(pickFirst(data.location, data.sted), 120);
      const gjester = clamp(pickFirst(data.guests, data.gjester), 6);
      const melding = clamp(pickFirst(data.message, data.melding), MESSAGE_MAX_LENGTH);

      if (!setup || !navn || !epost || !type || !dato || !sted || !gjester) {
        logEvent("warn", "validation_failed", requestId, { reason: "missing_required_fields" });
        return jsonResponse({
          ok: false,
          error: "Oppsett, navn, e-post, arrangementstype, dato, sted og antall gjester er påkrevd."
        }, 400, requestId);
      }

      if (!isValidName(navn)) {
        logEvent("warn", "validation_failed", requestId, { reason: "invalid_name" });
        return jsonResponse({ ok: false, error: "Ugyldig navn." }, 400, requestId);
      }

      if (!isValidEmail(epost)) {
        logEvent("warn", "validation_failed", requestId, { reason: "invalid_email" });
        return jsonResponse({ ok: false, error: "Ugyldig e-postadresse." }, 400, requestId);
      }

      /* Telefon er valgfritt. Er det oppgitt, må det være gyldig. */
      if (telefon && !isValidPhone(telefon)) {
        logEvent("warn", "validation_failed", requestId, { reason: "invalid_phone" });
        return jsonResponse({ ok: false, error: "Ugyldig telefonnummer." }, 400, requestId);
      }

      if (!isValidGuests(gjester)) {
        logEvent("warn", "validation_failed", requestId, { reason: "invalid_guests" });
        return jsonResponse({ ok: false, error: "Antall gjester må være et tall mellom 1 og 999999." }, 400, requestId);
      }

      /* Cateringkunder kan sende uten å ha bestemt datoen. */
      const dateUndecided = setup === "Catering" && dato === "Ikke bestemt ennå";

      if (!dateUndecided && !isValidDateInput(dato)) {
        logEvent("warn", "validation_failed", requestId, { reason: "invalid_date" });
        return jsonResponse({ ok: false, error: "Ugyldig dato." }, 400, requestId);
      }

      if (!isValidLocation(sted)) {
        logEvent("warn", "validation_failed", requestId, { reason: "invalid_location" });
        return jsonResponse({ ok: false, error: "Sted må være mellom 2 og 120 tegn." }, 400, requestId);
      }

      if (!setup) {
        logEvent("warn", "validation_failed", requestId, { reason: "invalid_setup" });
        return jsonResponse({ ok: false, error: "Ugyldig oppsett." }, 400, requestId);
      }

      if (!type) {
        logEvent("warn", "validation_failed", requestId, { reason: "invalid_event_type" });
        return jsonResponse({ ok: false, error: "Ugyldig arrangementstype." }, 400, requestId);
      }

      if (looksLikeSpamMessage(melding)) {
        logEvent("warn", "validation_failed", requestId, { reason: "message_flagged_as_spam" });
        return jsonResponse({
          ok: false,
          error: "Meldingen ser ugyldig ut. Skriv litt mer konkret om arrangementet."
        }, 400, requestId);
      }

      const resendApiKey = process.env.RESEND_API_KEY;
      /* Alle i listen får forespørselen. BOOKING_TO_EMAIL kan ha flere
         adresser med komma mellom, og kommer i tillegg til kontaktadressen. */
      const bookingToEmails = [CONTACT_EMAIL, ...(process.env.BOOKING_TO_EMAIL || "").split(",")]
        .map((address) => normalizeHeaderValue(address).trim())
        .filter((address, index, all) =>
          address && all.findIndex((other) => other.toLowerCase() === address.toLowerCase()) === index);

      if (!resendApiKey) {
        logEvent("error", "unexpected_failure", requestId, { reason: "missing_email_configuration" });
        return jsonResponse({
          ok: false,
          error: "Noe gikk galt. Prøv igjen senere."
        }, 500, requestId);
      }

      const safeNavn = escapeHtml(navn);
      const safeFirma = escapeHtml(firma);
      const safeEpost = escapeHtml(epost);
      const safeTelefon = escapeHtml(telefon);
      const safeSetup = escapeHtml(setup);
      const safeType = escapeHtml(type);
      const safeDato = escapeHtml(dato);
      const safeSted = escapeHtml(sted);
      const safeGjester = escapeHtml(gjester);
      const safeMelding = escapeHtml(melding).replace(/\n/g, "<br>");

      /* Cateringsiden har sitt eget skjema. E-posten skal vise forskjellen. */
      const requestKind = setup === "Catering" ? "cateringforespørsel" : "bookingforespørsel";

      const safeReplyTo = normalizeHeaderValue(epost);
      const safeSubjectName = normalizeHeaderValue(navn).slice(0, 60);

      const html = `
        <div style="font-family: Arial, Helvetica, sans-serif; color: #241711; line-height: 1.6;">
          <h2 style="margin: 0 0 16px;">Ny ${requestKind}</h2>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px; border: 1px solid #ddd;"><strong>${setup === "Catering" ? "Tjeneste" : "Oppsett"}</strong></td>
              <td style="padding: 8px; border: 1px solid #ddd;">${safeSetup}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #ddd;"><strong>Navn</strong></td>
              <td style="padding: 8px; border: 1px solid #ddd;">${safeNavn}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #ddd;"><strong>Firma / arrangør</strong></td>
              <td style="padding: 8px; border: 1px solid #ddd;">${safeFirma || "-"}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #ddd;"><strong>E-post</strong></td>
              <td style="padding: 8px; border: 1px solid #ddd;">${safeEpost}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #ddd;"><strong>Telefon</strong></td>
              <td style="padding: 8px; border: 1px solid #ddd;">${safeTelefon || "-"}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #ddd;"><strong>Type arrangement</strong></td>
              <td style="padding: 8px; border: 1px solid #ddd;">${safeType}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #ddd;"><strong>Dato</strong></td>
              <td style="padding: 8px; border: 1px solid #ddd;">${safeDato || "-"}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #ddd;"><strong>Sted</strong></td>
              <td style="padding: 8px; border: 1px solid #ddd;">${safeSted || "-"}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #ddd;"><strong>Antall gjester / forventet besøk</strong></td>
              <td style="padding: 8px; border: 1px solid #ddd;">${safeGjester || "-"}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #ddd;"><strong>Melding</strong></td>
              <td style="padding: 8px; border: 1px solid #ddd;">${safeMelding || "-"}</td>
            </tr>
          </table>
        </div>
      `;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);

      let resendResponse;
      let resendData;

      try {
        resendResponse = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            from: SENDER,
            to: bookingToEmails,
            reply_to: safeReplyTo,
            subject: `Ny ${requestKind} - ${safeSubjectName}`,
            html
          }),
          signal: controller.signal
        });

        resendData = await resendResponse.json();
      } finally {
        clearTimeout(timeout);
      }

      if (!resendResponse.ok) {
        logEvent("error", "resend_failed", requestId, {
          status: resendResponse.status,
          resendError: typeof resendData?.error === "string" ? resendData.error : "unknown"
        });
        return jsonResponse({
          ok: false,
          error: "Noe gikk galt. Prøv igjen senere."
        }, 500, requestId);
      }

      /* ── Kvittering til kunden ────────────────────────────────────────────
         Sendes først når forespørselen til oss er bekreftet levert. Hele
         blokken er «fire and forget»: feiler kvitteringen, skal kunden
         likevel få en vellykket innsending, for den e-posten som betyr noe
         har allerede kommet fram. Derfor egen try/catch som svelger alt. */
      try {
        const confirmationHtml = `
          <div style="font-family: Arial, Helvetica, sans-serif; color: #241711; line-height: 1.6; max-width: 560px;">
            <h2 style="margin: 0 0 8px; font-size: 20px;">Takk for forespørselen, ${safeNavn}!</h2>
            <p style="margin: 0 0 20px; color: #5c4a42;">
              Vi har mottatt forespørselen din og går gjennom detaljene. Vi tar kontakt på denne
              e-postadressen. Dette er kun en bekreftelse på at vi har fått den — den er ikke bindende for deg.
            </p>

            <h3 style="margin: 0 0 10px; font-size: 15px; color: #9f645b;">Dette sendte du inn</h3>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr>
                <td style="padding: 7px 0; border-bottom: 1px solid #eee; color: #7a675e;">${setup === "Catering" ? "Tjeneste" : "Oppsett"}</td>
                <td style="padding: 7px 0; border-bottom: 1px solid #eee;">${safeSetup}</td>
              </tr>
              <tr>
                <td style="padding: 7px 0; border-bottom: 1px solid #eee; color: #7a675e;">Type arrangement</td>
                <td style="padding: 7px 0; border-bottom: 1px solid #eee;">${safeType}</td>
              </tr>
              <tr>
                <td style="padding: 7px 0; border-bottom: 1px solid #eee; color: #7a675e;">Dato</td>
                <td style="padding: 7px 0; border-bottom: 1px solid #eee;">${safeDato || "-"}</td>
              </tr>
              <tr>
                <td style="padding: 7px 0; border-bottom: 1px solid #eee; color: #7a675e;">Sted</td>
                <td style="padding: 7px 0; border-bottom: 1px solid #eee;">${safeSted || "-"}</td>
              </tr>
              <tr>
                <td style="padding: 7px 0; border-bottom: 1px solid #eee; color: #7a675e;">Antall gjester</td>
                <td style="padding: 7px 0; border-bottom: 1px solid #eee;">${safeGjester || "-"}</td>
              </tr>
              ${safeMelding ? `<tr>
                <td style="padding: 7px 0; border-bottom: 1px solid #eee; color: #7a675e; vertical-align: top;">Melding</td>
                <td style="padding: 7px 0; border-bottom: 1px solid #eee;">${safeMelding}</td>
              </tr>` : ""}
            </table>

            <p style="margin: 22px 0 6px; color: #5c4a42;">
              Har du noe å legge til, kan du svare direkte på denne e-posten.
            </p>
            <p style="margin: 0; color: #7a675e; font-size: 13px;">
              Crêpe de la Crêpe · Oslo
            </p>
          </div>
        `;

        const confirmController = new AbortController();
        const confirmTimeout = setTimeout(() => confirmController.abort(), 5000);

        try {
          const confirmResponse = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              from: SENDER,
              to: [safeReplyTo],
              /* Svarer kunden på kvitteringen, skal svaret gå til oss. */
              reply_to: CONTACT_EMAIL,
              subject: "Vi har mottatt forespørselen din - Crêpe de la Crêpe",
              html: confirmationHtml
            }),
            signal: confirmController.signal
          });

          if (!confirmResponse.ok) {
            logEvent("warn", "confirmation_failed", requestId, { status: confirmResponse.status });
          }
        } finally {
          clearTimeout(confirmTimeout);
        }
      } catch (confirmationError) {
        /* Bevisst svelget. Forespørselen er allerede levert til oss. */
        logEvent("warn", "confirmation_failed", requestId, {
          errorName: confirmationError?.name || "Error"
        });
      }

      return jsonResponse({ ok: true }, 200, requestId);
    } catch (error) {
      logEvent("error", "unexpected_failure", requestId, {
        errorName: error?.name || "Error",
        errorMessage: error?.message || "unknown"
      });
      return jsonResponse({
        ok: false,
        error: "Noe gikk galt. Prøv igjen senere."
      }, 500, requestId);
    }
  }
};
