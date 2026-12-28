// Loaded on every page of the partner portal: cookie banner and statistics.
import config from "../config/portal.json";

const DAY = 24 * 3600;

function readCookie(name) {
  const found = document.cookie.split("; ").find((c) => c.startsWith(`${name}=`));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : null;
}

function writeCookie(name, value, days) {
  document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${days * DAY}; Path=/; Secure; SameSite=Lax`;
}

function deleteCookie(name) {
  document.cookie = `${name}=; Max-Age=0; Path=/; Secure; SameSite=Lax`;
}

// ---------- Cookie choice ----------

function readChoice() {
  try {
    return JSON.parse(readCookie("pp_choice"));
  } catch {
    return null;
  }
}

function saveChoice(statistics) {
  const choice = { statistics, text: config.banner.text, at: Date.now() };
  writeCookie("pp_choice", JSON.stringify(choice), config.cookies.pp_choice.days);
  apply(choice);
}

// First visit, choice expired with its cookie, or text changed since the choice.
function bannerNeeded(choice) {
  return !choice || choice.text !== config.banner.text;
}

function showBanner() {
  const banner = document.querySelector("#cookie-banner");
  banner.hidden = false;
  banner.querySelector("[data-accept]").onclick = () => close(true);
  banner.querySelector("[data-reject]").onclick = () => close(false);
  banner.querySelector("[data-close]").onclick = () => close(false);
  function close(statistics) {
    saveChoice(statistics);
    banner.hidden = true;
  }
}

// ---------- Statistics ----------

function apply(choice) {
  if (choice && choice.statistics && choice.text === config.banner.text) {
    if (document.querySelector("#metrical")) return;
    const s = document.createElement("script");
    s.id = "metrical";
    s.src = config.statistics.script;
    s.async = true;
    s.dataset.record = String(config.statistics.recordPublicPages && document.body.dataset.area === "public");
    document.head.append(s);
    return;
  }
  // No valid consent: stop the script and delete its cookies.
  if (window.metrical) window.metrical.stop();
  deleteCookie("mt_vid");
  deleteCookie("mt_ses");
  deleteCookie("mt_rec");
}

// ---------- Start ----------

const choice = readChoice();
apply(choice);
if (bannerNeeded(choice)) showBanner();

document.querySelector("#cookie-choices").onclick = showBanner;
