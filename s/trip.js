// Opens a trip shared by web link: https://tripglass.app/s/#<id>.<key>
// The key never leaves this page; the server only returns the locked copy.
"use strict";

const API = "https://api.tripglass.app/v1/share/";
const root = document.getElementById("trip");

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (name === "class") node.className = value; else node.setAttribute(name, value);
  }
  for (const child of children) if (child != null && child !== false) node.append(child);
  return node;
}

function fromBase64URL(text) {
  const base = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  return Uint8Array.from(atob(base), (c) => c.charCodeAt(0));
}

function problem(title, text) {
  root.dataset.shown = "";
  root.replaceChildren(el("section", { class: "error" }, el("h1", {}, title), el("p", {}, text)));
  document.title = title;
}

const clock = (date, zone) => new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: zone }).format(date);
const dayKey = (date, zone) => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: zone }).format(date);
const dayTitle = (key) => new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(key + "T12:00:00Z"));
const zoneName = (date, zone) => new Intl.DateTimeFormat(undefined, { timeZone: zone, timeZoneName: "short" }).formatToParts(date).find((p) => p.type === "timeZoneName")?.value ?? zone;

function when(stop) {
  if (stop.allDay) return "All day";
  const start = new Date(stop.start);
  let text = clock(start, stop.zone);
  if (stop.end) {
    const end = new Date(stop.end);
    const endZone = stop.endZone || stop.zone;
    text += " – " + clock(end, endZone);
    if (dayKey(end, endZone) !== dayKey(start, stop.zone)) {
      text += " " + new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: endZone }).format(end);
    }
  }
  return text;
}

function placeLink(stop) {
  if (!stop.place) return null;
  if (stop.latitude == null) return el("p", { class: "where" }, stop.place);
  const url = `https://maps.apple.com/?q=${encodeURIComponent(stop.place)}&ll=${stop.latitude},${stop.longitude}`;
  return el("p", { class: "where" }, el("a", { href: url, rel: "noopener noreferrer" }, stop.place));
}

function render(trip, updated) {
  document.title = trip.name + " · Tripglass";
  const now = new Date();
  const stops = trip.stops.map((s) => ({ ...s, startDate: new Date(s.start), endDate: s.end ? new Date(s.end) : null }));
  const current = stops.filter((s) => s.startDate <= now && (s.endDate ? s.endDate >= now : now - s.startDate < 2 * 3600e3)).pop();
  const next = stops.find((s) => s.startDate > now);

  const children = [];
  const dates = `${dayTitle(trip.firstDay)} – ${dayTitle(trip.lastDay)}`;
  children.push(el("h1", {}, trip.name));
  children.push(el("p", { class: "updated" }, dates + (trip.travellers.length ? " · " + trip.travellers.join(", ") : "")));

  if (current || next) {
    const box = el("section", { class: "glass now" });
    if (current) box.append(el("p", { class: "label" }, "Now"), el("p", { class: "what" }, `${current.kindName}: ${current.title}`), placeLink(current) ?? "");
    if (next) {
      const sameDay = dayKey(next.startDate, next.zone) === dayKey(now, next.zone);
      const day = sameDay ? "" : new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: next.zone }).format(next.startDate) + ", ";
      const zone = next.allDay ? "" : ` (${zoneName(next.startDate, next.zone)})`;
      box.append(el("p", { class: "label" }, "Next"), el("p", { class: "what" }, `${day}${day ? when(next).replace(/^All day$/, "all day") : when(next)}${zone} · ${next.kindName}: ${next.title}`), placeLink(next) ?? "");
    }
    children.push(box);
  }

  const days = new Map();
  for (const stop of stops) {
    const key = dayKey(stop.startDate, stop.zone || trip.zone);
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(stop);
  }
  for (const [key, list] of days) {
    const section = el("section", { class: "glass day" }, el("h2", {}, dayTitle(key)));
    for (const stop of list) {
      section.append(el("div", { class: "stop" },
        el("div", { class: "time" }, when(stop)),
        el("div", {},
          el("p", { class: "kind" }, stop.kindName, stop.status ? el("span", { class: "status" }, stop.status) : null),
          el("p", { class: "title" }, stop.title),
          stop.subtitle ? el("p", { class: "sub" }, stop.subtitle) : null,
          placeLink(stop))));
    }
    children.push(section);
  }
  if (!stops.length) children.push(el("section", { class: "glass" }, el("p", {}, "Nothing is planned yet.")));

  if (trip.emergency) {
    const e = trip.emergency;
    children.push(el("section", { class: "glass" },
      el("h2", {}, `Emergency in ${e.country}`),
      el("p", {}, el("a", { class: "call", href: "tel:" + e.main }, e.main), e.services.join(" · "))));
  }
  children.push(el("p", { class: "updated" }, "Times are local to each place. Updated " +
    new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(updated) + "."));
  root.replaceChildren(...children);
  root.dataset.shown = "1";
}

async function open() {
  const [id, key] = location.hash.slice(1).split(".");
  if (!id || !key) return problem("This link is incomplete", "Ask the traveller to send the whole link again.");
  // On a refresh, a passing network problem keeps the trip on screen.
  const refreshing = root.dataset.shown === "1";
  let response;
  try {
    response = await fetch(API + encodeURIComponent(id), { cache: "no-store", referrerPolicy: "no-referrer" });
  } catch {
    if (refreshing) return;
    return problem("Can't reach Tripglass", "Check your connection and reload the page.");
  }
  if (response.status === 404) return problem("This trip isn't shared any more", "The traveller turned the link off, or the trip ended more than a week ago.");
  if (!response.ok) return refreshing ? undefined : problem("Something went wrong", "Reload the page in a minute.");
  try {
    const sealed = new Uint8Array(await response.arrayBuffer());
    const cryptoKey = await crypto.subtle.importKey("raw", fromBase64URL(key), "AES-GCM", false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: sealed.slice(0, 12) }, cryptoKey, sealed.slice(12));
    const updated = new Date(response.headers.get("x-updated") ?? Date.now());
    render(JSON.parse(new TextDecoder().decode(plain)), updated);
  } catch {
    problem("This link doesn't open the trip", "Part of the link may be missing. Ask the traveller to send it again.");
  }
}

open();
window.addEventListener("hashchange", open);
setInterval(open, 5 * 60 * 1000);
